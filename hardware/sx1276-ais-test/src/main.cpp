// Bench test: can an SX1276 (HopeRF RFM98PW-169S2) receive AIS?
//
// RECEIVE ONLY. The module holds a 0.5 W amplifier and the AIS channels are
// safety channels: this program never puts the chip into a transmit mode, and
// setMode() refuses to. Do not add one.
//
// The chip runs in FSK continuous mode at 9600 bit/s. Two ways to get bits:
//   sync on   DIO1 gives a recovered clock, DIO2 the data (datasheet 2.1.12.3)
//   sync off  DIO2 gives the raw demodulator output, the clock is rebuilt
//             here from the edge times (ais::EdgeClock)
// Register facts are from the Semtech SX1276/77/78/79 datasheet, rev. 7.
// Nothing in this file has been run on hardware yet.

#include <Arduino.h>
#include <SPI.h>

#include "ais_rx.h"

// ---- wiring (defaults: WeMos D1 Mini ESP32; override with -D in platformio.ini)
// SCK and MOSI are not on the board's usual SPI pins (18 and 23): they sit
// where the Si4463 control receiver of the test plan has them, so the same
// wires serve both modules.
#ifndef PIN_SCK
#define PIN_SCK 23  // module pin 12, SCK
#endif
#ifndef PIN_MISO
#define PIN_MISO 19  // module pin 10, MISO
#endif
#ifndef PIN_MOSI
#define PIN_MOSI 18  // module pin 11, MOSI
#endif
#ifndef PIN_NSS
#define PIN_NSS 16
#endif
#ifndef PIN_RESET
#define PIN_RESET 17
#endif
#ifndef PIN_DCLK
#define PIN_DCLK 22  // module pin 7, DIO1/DCLK
#endif
#ifndef PIN_DATA
#define PIN_DATA 21  // module pin 8, DIO2/DATA
#endif

// ---- SX1276 registers, FSK/OOK mode
enum : uint8_t {
  REG_OP_MODE = 0x01,
  REG_BITRATE_MSB = 0x02,
  REG_BITRATE_LSB = 0x03,
  REG_FDEV_MSB = 0x04,
  REG_FDEV_LSB = 0x05,
  REG_FRF_MSB = 0x06,
  REG_PA_CONFIG = 0x09,
  REG_LNA = 0x0C,
  REG_RX_CONFIG = 0x0D,
  REG_RSSI_CONFIG = 0x0E,
  REG_RSSI_VALUE = 0x11,
  REG_RX_BW = 0x12,
  REG_AFC_BW = 0x13,
  REG_OOK_PEAK = 0x14,
  REG_FEI_MSB = 0x1D,
  REG_FEI_LSB = 0x1E,
  REG_PREAMBLE_DETECT = 0x1F,
  REG_OSC = 0x24,
  REG_SYNC_CONFIG = 0x27,
  REG_PACKET_CONFIG1 = 0x30,
  REG_PACKET_CONFIG2 = 0x31,
  REG_IMAGE_CAL = 0x3B,
  REG_DIO_MAPPING1 = 0x40,
  REG_DIO_MAPPING2 = 0x41,
  REG_VERSION = 0x42,
  REG_BITRATE_FRAC = 0x5D,
};

// RegOpMode: FSK, low-frequency band (137-175 MHz is band 3), plus the mode.
const uint8_t MODE_SLEEP = 0x08;
const uint8_t MODE_STANDBY = 0x09;
const uint8_t MODE_RX = 0x0D;

const uint32_t FXOSC = 32000000;
const uint32_t CHANNEL_A = 161975000;
const uint32_t CHANNEL_B = 162025000;
const float FSTEP = 61.035f;      // FXOSC / 2^19, in Hz
const int32_t TUNE_STEPS = 4;     // one press of + or - : 244 Hz

struct Bandwidth {
  uint8_t code;  // RegRxBw: mantissa in bits 4-3, exponent in bits 2-0
  const char* name;
};
// Single-side bandwidths, datasheet table 40.
const Bandwidth BANDWIDTHS[] = {{0x15, "10.4k"}, {0x0D, "12.5k"}, {0x05, "15.6k"}, {0x14, "20.8k"}, {0x0C, "25.0k"}};

// ---- state
static char channel = 'A';
static int32_t offsetSteps = 0;  // in synthesiser steps
static uint8_t bandwidth = 1;
static uint8_t gain = 1;  // G1, the highest
static bool bitSync = true;
static bool clockRising = true;

static ais::HdlcDecoder decoder;
static ais::EdgeClock edgeClock;
// What the decoder had counted at the last report.
static uint32_t reportedFlags = 0, reportedGood = 0, reportedBad = 0, reportedRefused = 0;
static bool attached = false;

// Levels from the interrupt to the loop.
const uint16_t RING = 8192;
static volatile uint8_t ring[RING];
static volatile uint16_t ringHead = 0;
static volatile uint16_t ringTail = 0;
static volatile uint32_t ringLost = 0;

static void IRAM_ATTR pushLevel(bool level) {
  uint16_t next = (ringHead + 1) & (RING - 1);
  if (next == ringTail) {
    ringLost = ringLost + 1;
    return;
  }
  ring[ringHead] = level;
  ringHead = next;
}

static void IRAM_ATTR onClock() { pushLevel(digitalRead(PIN_DATA)); }

static void IRAM_ATTR onDataEdge() {
  bool runLevel = false;
  uint8_t bits = edgeClock.edge(micros(), digitalRead(PIN_DATA), &runLevel);
  for (uint8_t i = 0; i < bits; i++) pushLevel(runLevel);
}

// ---- SPI
static const SPISettings spiSettings(1000000, MSBFIRST, SPI_MODE0);

static uint8_t readReg(uint8_t reg) {
  SPI.beginTransaction(spiSettings);
  digitalWrite(PIN_NSS, LOW);
  SPI.transfer(reg & 0x7F);
  uint8_t value = SPI.transfer(0);
  digitalWrite(PIN_NSS, HIGH);
  SPI.endTransaction();
  return value;
}

static void writeReg(uint8_t reg, uint8_t value) {
  SPI.beginTransaction(spiSettings);
  digitalWrite(PIN_NSS, LOW);
  SPI.transfer(reg | 0x80);
  SPI.transfer(value);
  digitalWrite(PIN_NSS, HIGH);
  SPI.endTransaction();
}

// The only place the mode is written. Transmit modes are refused.
static void setMode(uint8_t mode) {
  if (mode != MODE_SLEEP && mode != MODE_STANDBY && mode != MODE_RX) return;
  writeReg(REG_OP_MODE, mode);
}

static uint32_t channelFrf() { return (uint64_t(channel == 'A' ? CHANNEL_A : CHANNEL_B) << 19) / FXOSC; }
static int32_t offsetHz() { return int32_t(offsetSteps * FSTEP); }
static uint32_t tunedHz() { return (channel == 'A' ? CHANNEL_A : CHANNEL_B) + offsetHz(); }

static void detach() {
  if (!attached) return;
  detachInterrupt(digitalPinToInterrupt(PIN_DCLK));
  detachInterrupt(digitalPinToInterrupt(PIN_DATA));
  attached = false;
}

static void attach() {
  if (bitSync) {
    attachInterrupt(digitalPinToInterrupt(PIN_DCLK), onClock, clockRising ? RISING : FALLING);
  } else {
    edgeClock.start(micros(), digitalRead(PIN_DATA));
    attachInterrupt(digitalPinToInterrupt(PIN_DATA), onDataEdge, CHANGE);
  }
  attached = true;
}

static void resetSignalStats();

static void configure() {
  detach();
  setMode(MODE_SLEEP);
  delay(10);
  setMode(MODE_STANDBY);
  delay(2);

  // 32 MHz / (3333 + 5/16) = 9600.06 bit/s
  writeReg(REG_BITRATE_MSB, 0x0D);
  writeReg(REG_BITRATE_LSB, 0x05);
  writeReg(REG_BITRATE_FRAC, 0x05);
  // 39 * 61.035 Hz = 2380 Hz; AIS is 2400 Hz
  writeReg(REG_FDEV_MSB, 0x00);
  writeReg(REG_FDEV_LSB, 0x27);

  uint32_t frf = channelFrf() + offsetSteps;
  writeReg(REG_FRF_MSB, frf >> 16);
  writeReg(REG_FRF_MSB + 1, frf >> 8);
  writeReg(REG_FRF_MSB + 2, frf);

  // The chip puts a 1 MHz clock on DIO5 after reset. Its 162nd harmonic is
  // 162.000 MHz, between the two channels. 0x07: clock output off.
  writeReg(REG_OSC, 0x07);
  // Image and RSSI calibration: the one done at reset holds for 434 MHz only
  // (datasheet 2.1.3.8). Bit 6 starts one for the frequency just set, bit 5
  // reads 1 while it runs (about 10 ms). Bit 7 stays 0, so the chip never
  // starts one by itself in the middle of a message.
  writeReg(REG_IMAGE_CAL, 0x42);
  uint32_t calStart = millis();
  while ((readReg(REG_IMAGE_CAL) & 0x20) && millis() - calStart < 100) delay(1);
  if (readReg(REG_IMAGE_CAL) & 0x20) Serial.print("# warning: the image calibration did not finish\r\n");

  writeReg(REG_PA_CONFIG, 0x00);                // lowest power, in case of a mistake elsewhere
  writeReg(REG_LNA, gain << 5);                 // gain chosen by hand
  writeReg(REG_RX_CONFIG, 0x00);                // no AGC, no AFC, no trigger (table 24, first row)
  writeReg(REG_RSSI_CONFIG, 0x02);              // 8 samples
  writeReg(REG_RX_BW, BANDWIDTHS[bandwidth].code);
  writeReg(REG_AFC_BW, BANDWIDTHS[bandwidth].code);
  writeReg(REG_OOK_PEAK, bitSync ? 0x28 : 0x08);  // bit 5: bit synchroniser
  writeReg(REG_PREAMBLE_DETECT, 0x00);
  writeReg(REG_SYNC_CONFIG, 0x00);              // no sync word, no automatic restart
  writeReg(REG_PACKET_CONFIG1, 0x00);
  writeReg(REG_PACKET_CONFIG2, 0x00);           // bit 6 clear: continuous mode
  writeReg(REG_DIO_MAPPING1, 0x00);             // DIO1 = Dclk, DIO2 = Data (table 29)
  writeReg(REG_DIO_MAPPING2, 0x00);

  setMode(MODE_RX);
  delay(5);
  decoder = ais::HdlcDecoder();
  reportedFlags = reportedGood = reportedBad = reportedRefused = 0;
  resetSignalStats();
  noInterrupts();
  ringTail = ringHead;
  interrupts();
  attach();
}

static bool resetChip() {
  pinMode(PIN_RESET, OUTPUT);
  digitalWrite(PIN_RESET, LOW);
  delay(1);  // at least 100 us
  pinMode(PIN_RESET, INPUT);
  delay(10);  // at least 5 ms
  return readReg(REG_VERSION) == 0x12;
}

// ---- signal level, bursts and frequency error
static float rssiFloor = -120;
static bool floorKnown = false;
static float rssiMax = -200;
static float rssiMin = 0;
static float rssiNow = -200;
// A burst is the level staying 10 dB above the quiet level. One slot is
// 26.7 ms and a message may take up to five.
static uint32_t bursts = 0;       // 15 to 40 ms: one slot
static uint32_t longBursts = 0;   // 40 to 150 ms: a message of several slots
static uint32_t otherBursts = 0;  // shorter or longer: not AIS
static uint32_t burstStartMs = 0;
static uint32_t burstEndMs = 0;
static bool inBurst = false;
static bool feiTaken = false;
static int32_t feiHeld = 0;
static int32_t feiSum = 0;
static uint32_t feiCount = 0;
static float lastBurstPeak = -200;
static float burstPeak = -200;

static void resetSignalStats() {
  floorKnown = false;
  inBurst = false;
  bursts = longBursts = otherBursts = 0;
  feiSum = 0;
  feiCount = 0;
  rssiMax = -200;
  rssiMin = 0;
  lastBurstPeak = -200;
  burstEndMs = 0;
}

static void endBurst(uint32_t length) {
  inBurst = false;
  lastBurstPeak = burstPeak;
  burstEndMs = millis();
  bool slot = length >= 15 && length <= 40;
  bool slots = length > 40 && length <= 150;
  if (slot) bursts++;
  else if (slots) longBursts++;
  else otherBursts++;
  // the frequency error counts only if the burst turned out to be AIS-sized
  if ((slot || slots) && feiTaken) {
    feiSum += feiHeld;
    feiCount++;
  }
}

static void sampleSignal() {
  static uint32_t lastMs = 0;
  uint32_t now = millis();
  if (now == lastMs) return;
  lastMs = now;

  float rssi = -0.5f * readReg(REG_RSSI_VALUE);
  rssiNow = rssi;
  if (rssi > rssiMax) rssiMax = rssi;
  if (rssi < rssiMin) rssiMin = rssi;
  if (!floorKnown) {  // the first reading after a change of settings
    rssiFloor = rssi;
    floorKnown = true;
    return;
  }

  bool above = rssi > rssiFloor + 10;
  if (!above) rssiFloor += (rssi - rssiFloor) * 0.01f;  // slow average of the quiet level
  if (above && !inBurst) {
    inBurst = true;
    feiTaken = false;
    burstStartMs = now;
    burstPeak = rssi;
  } else if (above) {
    if (rssi > burstPeak) burstPeak = rssi;
    // The chip's frequency error reading holds only during the training
    // sequence, the first 3 ms of a slot, so it is taken once, as early as
    // the level has stayed up for a second sample. MSB first: reading it
    // latches the LSB.
    if (!feiTaken) {
      feiTaken = true;
      uint8_t msb = readReg(REG_FEI_MSB);
      uint8_t lsb = readReg(REG_FEI_LSB);
      feiHeld = int32_t(int16_t((msb << 8) | lsb) * FSTEP);
    }
    if (now - burstStartMs > 2000) {  // not a burst: the quiet level moved up
      endBurst(now - burstStartMs);
      rssiFloor = rssi;
    }
  } else if (inBurst) {
    endBurst(now - burstStartMs);
  }
}

// ---- which ships were heard
struct Heard {
  uint32_t mmsi;
  uint16_t messages;
  uint16_t positions;  // types 1, 2, 3, 18
};
static Heard heard[24];
static uint8_t heardCount = 0;
static uint32_t heardBeyond = 0;  // messages of ships that did not fit in the table
static uint32_t heardSinceMs = 0;

static void note(uint32_t mmsi, uint8_t type) {
  uint8_t i = 0;
  while (i < heardCount && heard[i].mmsi != mmsi) i++;
  if (i == heardCount) {
    if (heardCount == sizeof heard / sizeof heard[0]) {
      heardBeyond++;
      return;
    }
    heard[heardCount++] = {mmsi, 0, 0};
  }
  heard[i].messages++;
  if (type <= 3 || type == 18) heard[i].positions++;
}

static void printHeard() {
  Serial.printf("# heard in the last %lu s:\r\n", (unsigned long)((millis() - heardSinceMs) / 1000));
  for (uint8_t i = 0; i < heardCount; i++)
    Serial.printf("#   mmsi %09lu  messages %u  positions %u\r\n", (unsigned long)heard[i].mmsi, heard[i].messages,
                  heard[i].positions);
  if (heardBeyond) Serial.printf("#   and %lu messages from other ships\r\n", (unsigned long)heardBeyond);
  heardCount = 0;
  heardBeyond = 0;
  heardSinceMs = millis();
}

// ---- output
static uint8_t sequence = 0;

static void onFrame() {
  const ais::Frame& f = decoder.frame();
  char text[400];
  if (ais::toAivdm(f, channel, sequence, text, sizeof text)) Serial.print(text);
  if (f.dataBits > 336) sequence = (sequence + 1) % 10;
  uint8_t type = ais::messageType(f);
  uint32_t mmsi = ais::mmsi(f);
  note(mmsi, type);
  // The level of this message's own burst, if one was seen around it. A
  // message from a signal less than 10 dB above the quiet level has none.
  if (inBurst || (burstEndMs && millis() - burstEndMs < 50))
    Serial.printf("# type %u mmsi %09lu peak %.0f dBm\r\n", type, (unsigned long)mmsi,
                  inBurst ? burstPeak : lastBurstPeak);
  else
    Serial.printf("# type %u mmsi %09lu weak, level now %.0f dBm\r\n", type, (unsigned long)mmsi, rssiNow);
}

static void printSettings() {
  Serial.printf("# channel %c  %lu Hz (offset %+ld)  bw %s  gain G%u  sync %s  clock edge %s\r\n", channel,
                (unsigned long)tunedHz(), (long)offsetHz(), BANDWIDTHS[bandwidth].name, gain, bitSync ? "on" : "off",
                clockRising ? "rising" : "falling");
}

static void report() {
  static uint32_t lastMs = 0;
  uint32_t now = millis();
  if (now - lastMs < 10000) return;
  lastMs = now;
  Serial.printf("# t %lus  quiet %.0f dBm  min %.0f  max %.0f  bursts %lu (+%lu long, %lu other)  flags %lu  good %lu"
                "  badcrc %lu  refused %lu",
                (unsigned long)(now / 1000), rssiFloor, rssiMin, rssiMax, (unsigned long)bursts,
                (unsigned long)longBursts, (unsigned long)otherBursts, (unsigned long)(decoder.flags - reportedFlags),
                (unsigned long)(decoder.good - reportedGood), (unsigned long)(decoder.badCrc - reportedBad),
                (unsigned long)(decoder.refused - reportedRefused));
  if (feiCount) Serial.printf("  freq error %+ld Hz (%lu bursts)", (long)(feiSum / int32_t(feiCount)), (unsigned long)feiCount);
  if (ringLost) Serial.printf("  LOST %lu bits", (unsigned long)ringLost);
  Serial.print("\r\n");
  reportedFlags = decoder.flags;
  reportedGood = decoder.good;
  reportedBad = decoder.badCrc;
  reportedRefused = decoder.refused;
  bursts = longBursts = otherBursts = 0;
  feiSum = 0;
  feiCount = 0;
  rssiMax = -200;
  rssiMin = 0;
  ringLost = 0;
}

static void help() {
  Serial.print(
      "# a b   channel A (161.975) or B (162.025)\r\n"
      "# s     bit synchroniser on/off (off: clock rebuilt from edges)\r\n"
      "# w     next bandwidth\r\n"
      "# + -   tune 244 Hz up or down; 0 back to the channel\r\n"
      "# g     next gain (G1 highest ... G6)\r\n"
      "# e     sample data on the other clock edge\r\n"
      "# m     list the ships heard, then start counting again\r\n"
      "# d     read the registers back\r\n"
      "# ?     this list\r\n");
}

static void dumpRegisters() {
  const uint8_t regs[] = {REG_OP_MODE,  REG_BITRATE_MSB, REG_BITRATE_LSB, REG_FDEV_MSB,      REG_FDEV_LSB,
                          0x06,         0x07,            0x08,            REG_PA_CONFIG,     REG_LNA,
                          REG_RX_CONFIG, REG_RX_BW,      REG_OOK_PEAK,    REG_PACKET_CONFIG2, REG_DIO_MAPPING1,
                          REG_OSC,      REG_IMAGE_CAL,   REG_VERSION,     REG_BITRATE_FRAC};
  Serial.print("#");
  for (uint8_t reg : regs) Serial.printf(" %02X=%02X", reg, readReg(reg));
  Serial.print("\r\n");
}

static void command(char c) {
  switch (c) {
    case 'a': channel = 'A'; break;
    case 'b': channel = 'B'; break;
    case 's': bitSync = !bitSync; break;
    case 'w': bandwidth = (bandwidth + 1) % (sizeof BANDWIDTHS / sizeof BANDWIDTHS[0]); break;
    case '+': offsetSteps += TUNE_STEPS; break;
    case '-': offsetSteps -= TUNE_STEPS; break;
    case '0': offsetSteps = 0; break;
    case 'g': gain = gain % 6 + 1; break;
    case 'e': clockRising = !clockRising; break;
    case 'm': printHeard(); return;
    case 'd': dumpRegisters(); return;
    case '?': help(); return;
    default: return;
  }
  configure();
  printSettings();
}

void setup() {
  // First of all: the module must not see anything on its SPI bus that it
  // could take for a command.
  pinMode(PIN_NSS, OUTPUT);
  digitalWrite(PIN_NSS, HIGH);
  Serial.begin(115200);
  delay(500);
  pinMode(PIN_DCLK, INPUT);
  pinMode(PIN_DATA, INPUT);
  SPI.begin(PIN_SCK, PIN_MISO, PIN_MOSI, PIN_NSS);

  Serial.print("\r\n# SX1276 AIS receive test. Receive only.\r\n");
  while (!resetChip()) {
    Serial.printf("# no SX1276: version register reads %02X, expected 12. Check power and SPI wiring.\r\n",
                  readReg(REG_VERSION));
    delay(2000);
  }
  configure();
  printSettings();
  help();
  heardSinceMs = millis();
}

void loop() {
  uint16_t head = ringHead;
  while (ringTail != head) {
    bool level = ring[ringTail];
    ringTail = (ringTail + 1) & (RING - 1);
    if (decoder.pushLevel(level)) onFrame();
  }
  sampleSignal();
  report();
  while (Serial.available()) command(Serial.read());
}
