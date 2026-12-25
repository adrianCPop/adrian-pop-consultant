// Host tests for include/ais_rx.h. Run test/run.sh. No radio is involved: the
// tests build the signal a transmitter would put on air and feed it back.
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include "../include/ais_rx.h"

static int failures = 0;
static int checks = 0;

#define CHECK(cond)                                                     \
  do {                                                                  \
    checks++;                                                           \
    if (!(cond)) {                                                      \
      failures++;                                                       \
      std::printf("FAIL %s:%d  %s\n", __FILE__, __LINE__, #cond);       \
    }                                                                   \
  } while (0)

typedef std::vector<bool> Bits;

// ---- the transmitter side, used only here ---------------------------------

// The 64 characters of AIVDM payload armouring, in order of value.
static const char kArmor[] = "0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVW`abcdefghijklmnopqrstuvw";

// AIVDM payload characters to message bits (ITU order).
static Bits dearmor(const std::string& payload, int fill) {
  Bits bits;
  for (char c : payload) {
    int v = int(std::strchr(kArmor, c) - kArmor);
    for (int b = 5; b >= 0; b--) bits.push_back((v >> b) & 1);
  }
  bits.resize(bits.size() - fill);
  return bits;
}

// Message bits to the bits on air: each byte least significant bit first,
// then the CRC, complemented, low bit first.
static Bits onAir(const Bits& message) {
  Bits air;
  for (size_t i = 0; i < message.size(); i += 8)
    for (int b = 7; b >= 0; b--) air.push_back(i + b < message.size() ? message[i + b] : false);
  uint16_t crc = 0xFFFF;
  for (bool bit : air) crc = ((crc ^ uint16_t(bit)) & 1) ? (crc >> 1) ^ 0x8408 : crc >> 1;
  crc = ~crc;
  for (int b = 0; b < 16; b++) air.push_back((crc >> b) & 1);
  return air;
}

static void flag(Bits& out) {
  const bool f[] = {0, 1, 1, 1, 1, 1, 1, 0};
  out.insert(out.end(), f, f + 8);
}

// Training sequence, flag, stuffed data, flag, as bits before NRZI.
static Bits hdlc(const Bits& air) {
  Bits out;
  for (int i = 0; i < 24; i++) out.push_back(i & 1);
  flag(out);
  int ones = 0;
  for (bool bit : air) {
    out.push_back(bit);
    ones = bit ? ones + 1 : 0;
    if (ones == 5) {
      out.push_back(false);
      ones = 0;
    }
  }
  flag(out);
  for (int i = 0; i < 24; i++) out.push_back(false);  // ramp down
  return out;
}

// NRZI: a zero changes the level, a one keeps it.
static Bits nrzi(const Bits& bits, bool start = false) {
  Bits levels;
  bool level = start;
  for (bool bit : bits) {
    if (!bit) level = !level;
    levels.push_back(level);
  }
  return levels;
}

static Bits transmit(const Bits& message, bool start = false) { return nrzi(hdlc(onAir(message)), start); }

// ---- helpers ---------------------------------------------------------------

struct Received {
  std::vector<std::string> sentences;
  std::vector<ais::Frame> frames;
};

static void feed(ais::HdlcDecoder& d, const Bits& levels, Received& got, char channel = 'A', uint8_t seq = 0) {
  for (bool level : levels) {
    if (!d.pushLevel(level)) continue;
    char text[400];
    size_t n = ais::toAivdm(d.frame(), channel, seq, text, sizeof text);
    got.sentences.push_back(std::string(text, n));
    got.frames.push_back(d.frame());
  }
}

static uint32_t rngState = 2463534242u;
static uint32_t rng() {  // xorshift32
  rngState ^= rngState << 13;
  rngState ^= rngState >> 17;
  rngState ^= rngState << 5;
  return rngState >> 4;
}

static Bits randomMessage(int bits, int type) {
  Bits m;
  for (int b = 5; b >= 0; b--) m.push_back((type >> b) & 1);
  while (int(m.size()) < bits) m.push_back(rng() & 1);
  return m;
}

static Bits messageOf(const ais::Frame& f) {
  Bits m;
  for (uint16_t n = 0; n < f.dataBits; n++) m.push_back(ais::field(f, n, 1));
  return m;
}

// ---- tests -----------------------------------------------------------------

static void crcCheckValue() {
  // CRC-16/X-25 of "123456789" is 0x906E in every catalogue of CRCs.
  const uint8_t text[] = "123456789";
  CHECK(uint16_t(~ais::crcRegister(text, 72)) == 0x906E);
}

static void knownPositionReport() {
  // Sample sentence from the gpsd AIVDM documentation: type 1, MMSI 477553000.
  Bits message = dearmor("177KQJ5000G?tO`K>RA1wUbN0TKH", 0);
  CHECK(message.size() == 168);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got, 'B');
  CHECK(got.sentences.size() == 1);
  if (got.sentences.size() == 1) {
    CHECK(got.sentences[0] == "!AIVDM,1,1,,B,177KQJ5000G?tO`K>RA1wUbN0TKH,0*5C\r\n");
    CHECK(ais::messageType(got.frames[0]) == 1);
    CHECK(ais::mmsi(got.frames[0]) == 477553000u);
  }
  CHECK(d.good == 1);
  CHECK(d.badCrc == 0);
}

static void polarityDoesNotMatter() {
  Bits message = dearmor("177KQJ5000G?tO`K>RA1wUbN0TKH", 0);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message, true), got, 'B');
  CHECK(got.sentences.size() == 1);
}

static void stuffingRoundTrip() {
  // All ones after the type: every fifth bit on air is a stuffed zero.
  Bits message;
  for (int b = 5; b >= 0; b--) message.push_back((1 >> b) & 1);
  while (message.size() < 168) message.push_back(true);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got);
  CHECK(got.frames.size() == 1);
  if (got.frames.size() == 1) CHECK(messageOf(got.frames[0]) == message);
}

static void randomMessagesOfEveryLength() {
  const int cases[][2] = {{40, 14}, {64, 26}, {72, 10}, {96, 27}, {160, 24}, {168, 1},
                          {312, 19}, {424, 5}, {1008, 8}, {1064, 26}};  // bits, type
  for (auto& one : cases) {
    for (int round = 0; round < 40; round++) {
      Bits message = randomMessage(one[0], one[1]);
      ais::HdlcDecoder d;
      Received got;
      feed(d, transmit(message, rng() & 1), got);
      CHECK(got.frames.size() == 1);
      if (got.frames.size() == 1) CHECK(messageOf(got.frames[0]) == message);
    }
  }
}

static void oneWrongBitIsRefused() {
  Bits message = dearmor("177KQJ5000G?tO`K>RA1wUbN0TKH", 0);
  Bits air = onAir(message);
  air[57] = !air[57];
  ais::HdlcDecoder d;
  Received got;
  feed(d, nrzi(hdlc(air)), got);
  CHECK(got.frames.empty());
  CHECK(d.badCrc == 1);
  CHECK(d.good == 0);
}

static void framesInARow() {
  Bits levels;
  std::vector<Bits> messages;
  bool level = false;
  const int types[] = {1, 2, 3, 4, 18};
  for (int i = 0; i < 5; i++) {
    messages.push_back(randomMessage(168, types[i]));
    Bits one = transmit(messages.back(), level);
    levels.insert(levels.end(), one.begin(), one.end());
    level = one.back();
    for (int n = 0; n < 300; n++) levels.push_back(rng() & 1);  // noise between slots
  }
  ais::HdlcDecoder d;
  Received got;
  feed(d, levels, got);
  CHECK(got.frames.size() == 5);
  for (size_t i = 0; i < got.frames.size() && i < 5; i++) CHECK(messageOf(got.frames[i]) == messages[i]);
}

static void noiseGivesNoFrames() {
  ais::HdlcDecoder d;
  Received got;
  Bits noise;
  for (int i = 0; i < 2000000; i++) noise.push_back(rng() & 1);
  feed(d, noise, got);
  CHECK(got.frames.empty());
  CHECK(d.flags > 1000);  // noise is full of flags; the CRC keeps them out
}

static void tooLongIsDropped() {
  Bits message = randomMessage(1400, 8);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got);
  CHECK(got.frames.empty());
  CHECK(d.aborts == 1);
  // and the decoder still works afterwards
  feed(d, transmit(randomMessage(168, 1)), got);
  CHECK(got.frames.size() == 1);
}

// Frames with a right CRC that are still not messages: counted, not passed on.
static void rightCrcWrongShape() {
  struct Case {
    int bits, type;
  };
  const Case cases[] = {
      {1200, 26},  // longer than any message, but short enough to reach the check
      {1072, 26},  // one byte too long
      {170, 1},    // not whole bytes
      {170, 8},    // the same for a type that may have any length
      {168, 0},    // no such type
      {168, 28},
      {168, 63},
      {160, 1},    // a position report is 168 bits, never 160
      {168, 5},    // static data is 424
      {72, 19},
  };
  for (const Case& c : cases) {
    Bits message = randomMessage(c.bits, c.type);
    Bits air;
    // not onAir(): that pads to whole bytes
    for (size_t i = 0; i < message.size(); i += 8)
      for (int b = 7; b >= 0; b--)
        if (i + b < message.size()) air.push_back(message[i + b]);
    uint16_t crc = 0xFFFF;
    for (bool bit : air) crc = ((crc ^ uint16_t(bit)) & 1) ? (crc >> 1) ^ 0x8408 : crc >> 1;
    crc = ~crc;
    for (int b = 0; b < 16; b++) air.push_back((crc >> b) & 1);
    ais::HdlcDecoder d;
    Received got;
    feed(d, nrzi(hdlc(air)), got);
    CHECK(got.frames.empty());
    CHECK(d.refused == 1);
    CHECK(d.good == 0 && d.badCrc == 0);
  }
}

static void tooShortIsNotCounted() {
  // 32 data bits with a right CRC: shorter than any message
  Bits message = randomMessage(32, 14);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got);
  CHECK(got.frames.empty());
  CHECK(d.good == 0 && d.badCrc == 0 && d.refused == 0);
}

// Exactly seven ones in a row end a frame, and what follows is nobody's
// until the next flag.
static void sevenOnesAbort() {
  Bits message = randomMessage(168, 1);
  Bits stream = hdlc(onAir(message));
  Bits body(stream.begin() + 32, stream.end() - 32);  // stuffed data and CRC, no flags
  Bits broken;
  flag(broken);
  broken.insert(broken.end(), body.begin(), body.begin() + 100);
  broken.push_back(false);
  for (int i = 0; i < 7; i++) broken.push_back(true);
  broken.push_back(false);
  // a whole good frame, but with no flag in front of it
  broken.insert(broken.end(), body.begin(), body.end());
  flag(broken);
  ais::HdlcDecoder d;
  Received got;
  feed(d, nrzi(broken), got);
  CHECK(got.frames.empty());
  CHECK(d.aborts == 1);
  CHECK(d.good == 0 && d.badCrc == 0);
  // the closing flag above opens the next frame
  Bits next = body;
  flag(next);
  next.push_back(false);
  Bits levels = nrzi(broken);
  Bits more = nrzi(next, levels.back());
  feed(d, more, got);
  CHECK(got.frames.size() == 1);
}

// "badcrc" in the status line means: looked like a message and was damaged.
static void badCrcCountsOnlyWhatLooksLikeAMessage() {
  struct Case {
    int airBits;
    uint32_t expected;
  };
  // 184 = 168 + CRC. The others are not whole bytes, or longer than any message.
  const Case cases[] = {{184, 1}, {187, 0}, {1096, 0}, {1080, 1}};
  for (const Case& c : cases) {
    Bits air;
    for (int i = 0; i < c.airBits; i++) air.push_back(rng() & 1);
    ais::HdlcDecoder d;
    Received got;
    feed(d, nrzi(hdlc(air)), got);
    CHECK(got.frames.empty());
    CHECK(d.badCrc == c.expected);
    CHECK(d.refused == 0);
  }
}

static void everyArmorCharacter() {
  // type 8, then filler up to a 6-bit boundary, then the 64 values in order
  Bits message;
  for (int b = 5; b >= 0; b--) message.push_back((8 >> b) & 1);
  for (int v = 0; v < 64; v++)
    for (int b = 5; b >= 0; b--) message.push_back((v >> b) & 1);
  while (message.size() % 8) message.push_back(false);  // 390 -> 392 bits
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got);
  CHECK(got.sentences.size() == 1);
  if (got.sentences.size() != 1) return;
  std::string text = got.sentences[0];
  std::string all;
  size_t at = 0;
  while ((at = text.find("!AIVDM,", at)) != std::string::npos) {
    size_t from = text.find(',', text.find(',', text.find(',', text.find(',', at + 7) + 1) + 1) + 1) + 1;
    all += text.substr(from, text.find(',', from) - from);
    at = from;
  }
  CHECK(all.size() == 66);
  CHECK(all.substr(0, 1) == "8");
  CHECK(all.substr(1, 64) == kArmor);
}

static void exactBufferFits() {
  Bits message = dearmor("177KQJ5000G?tO`K>RA1wUbN0TKH", 0);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got, 'B');
  CHECK(got.frames.size() == 1);
  if (got.frames.size() != 1) return;
  // 49 characters, no room for a terminator: the address sanitizer watches the end
  std::vector<char> exact(49);
  CHECK(ais::toAivdm(got.frames[0], 'B', 0, exact.data(), exact.size()) == 49);
  CHECK(std::string(exact.data(), 49) == "!AIVDM,1,1,,B,177KQJ5000G?tO`K>RA1wUbN0TKH,0*5C\r\n");
  std::vector<char> small(48);
  CHECK(ais::toAivdm(got.frames[0], 'B', 0, small.data(), small.size()) == 0);
}

static bool checksumRight(const std::string& s);

static void longMessageInFourSentences() {
  const int cases[][2] = {{1008, 3}, {1064, 4}};  // bits, sentences
  for (auto& one : cases) {
    Bits message = randomMessage(one[0], one[0] == 1008 ? 8 : 26);
    ais::HdlcDecoder d;
    Received got;
    feed(d, transmit(message), got, 'A', 7);
    CHECK(got.sentences.size() == 1);
    if (got.sentences.size() != 1) continue;
    std::string text = got.sentences[0], payload;
    int parts = 0, fill = -1;
    size_t at = 0, end;
    while ((end = text.find("\r\n", at)) != std::string::npos) {
      std::string line = text.substr(at, end - at);
      parts++;
      char head[24];
      std::snprintf(head, sizeof head, "!AIVDM,%d,%d,7,A,", one[1], parts);
      CHECK(line.rfind(head, 0) == 0);
      CHECK(line.size() <= 80);
      CHECK(checksumRight(line));
      size_t comma = line.find(',', 15);
      payload += line.substr(15, comma - 15);
      fill = line[comma + 1] - '0';
      if (parts < one[1]) CHECK(fill == 0);
      at = end + 2;
    }
    CHECK(parts == one[1]);
    CHECK(fill == int(payload.size() * 6 - one[0]));
    CHECK(dearmor(payload, fill) == message);
  }
}

static bool checksumRight(const std::string& s) {
  size_t star = s.find('*');
  if (s.empty() || s[0] != '!' || star == std::string::npos) return false;
  uint8_t sum = 0;
  for (size_t i = 1; i < star; i++) sum ^= uint8_t(s[i]);
  char want[3];
  std::snprintf(want, sizeof want, "%02X", sum);
  return s.substr(star + 1, 2) == want;
}

static void staticDataInTwoSentences() {
  // Type 5 has 424 bits: 71 characters, more than one sentence holds.
  Bits message = randomMessage(424, 5);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got, 'A', 3);
  CHECK(got.sentences.size() == 1);
  if (got.sentences.size() != 1) return;
  std::string text = got.sentences[0];
  size_t cut = text.find("\r\n");
  std::string first = text.substr(0, cut), second = text.substr(cut + 2);
  second = second.substr(0, second.find("\r\n"));
  CHECK(first.rfind("!AIVDM,2,1,3,A,", 0) == 0);
  CHECK(second.rfind("!AIVDM,2,2,3,A,", 0) == 0);
  CHECK(first.size() <= 80 && second.size() <= 80);
  CHECK(checksumRight(first) && checksumRight(second));
  std::string p1 = first.substr(15, first.find(',', 15) - 15);
  std::string p2 = second.substr(15, second.find(',', 15) - 15);
  CHECK(p1.size() == 56 && p2.size() == 15);
  CHECK(first[first.find('*') - 1] == '0');
  CHECK(second[second.find('*') - 1] == '2');
  CHECK(dearmor(p1 + p2, 2) == message);
}

static void smallBufferIsRefused() {
  Bits message = randomMessage(424, 5);
  ais::HdlcDecoder d;
  Received got;
  feed(d, transmit(message), got);
  char tiny[40];
  CHECK(got.frames.size() == 1);
  if (got.frames.size() == 1) CHECK(ais::toAivdm(got.frames[0], 'A', 0, tiny, sizeof tiny) == 0);
}

// Levels as a waveform: edge times in microseconds, then back to levels
// through EdgeClock.
struct Line {
  double ppm = 0;      // the sender's clock against ours
  int jitterUs = 0;    // each edge early or late by up to this much
  int skewUs = 0;      // rising edges late and falling edges early by half of this
  int spikes = 0;      // one bit in that many has a 15 us spike in its middle
  int chatter = 0;     // one edge in that many bounces once before it settles
  int noiseEdges = 0;  // that many edges at random times before the message, as a radio gives with no signal
};

static Bits throughEdgeClock(Bits levels, const Line& line) {
  // two closing edges, so that the last run is reported
  levels.push_back(!levels.back());
  levels.push_back(!levels.back());
  const double bitUs = 1e6 / 9600.0 * (1.0 + line.ppm * 1e-6);
  ais::EdgeClock clock;
  clock.start(0, false);
  Bits out;
  bool now = false;
  double t = 1000;
  auto edge = [&](uint32_t at, bool to) {
    bool runLevel = false;
    uint8_t n = clock.edge(at, to, &runLevel);
    for (uint8_t k = 0; k < n; k++) out.push_back(runLevel);
  };
  for (int i = 0; i < line.noiseEdges; i++) {
    t += 30 + rng() % 400;
    now = !now;
    edge(uint32_t(t), now);
  }
  if (line.noiseEdges) t += 300;
  for (size_t i = 0; i < levels.size(); i++) {
    if (levels[i] != now) {
      int jitter = line.jitterUs ? int(rng() % (2 * line.jitterUs + 1)) - line.jitterUs : 0;
      int skew = levels[i] ? line.skewUs / 2 : -line.skewUs / 2;
      uint32_t at = uint32_t(t + jitter + skew);
      if (line.chatter && rng() % line.chatter == 0) {  // there, back after 8 us, there again
        edge(at, levels[i]);
        edge(at + 8, now);
        at += 16;
      }
      edge(at, levels[i]);
      now = levels[i];
    }
    if (line.spikes && rng() % line.spikes == 0) {
      uint32_t at = uint32_t(t + 30 + rng() % 50);
      edge(at, !now);
      edge(at + 15, now);
    }
    t += bitUs;
  }
  return out;
}

// How many of 100 random position reports come through such a line.
static int decodedThrough(const Line& line) {
  int ok = 0;
  for (int round = 0; round < 100; round++) {
    Bits message = randomMessage(168, 1);
    ais::HdlcDecoder d;
    Received got;
    feed(d, throughEdgeClock(transmit(message), line), got);
    if (got.frames.size() == 1 && messageOf(got.frames[0]) == message) ok++;
  }
  return ok;
}

static void edgeClockDecodes() {
  const double offsets[] = {0, 50, -50, 2000, -2000, 20000, -20000};
  for (double ppm : offsets) {
    Line line;
    line.ppm = ppm;
    line.jitterUs = 15;
    CHECK(decodedThrough(line) == 100);
  }
}

static void edgeClockIgnoresSpikesAndChatter() {
  Line spiky;
  spiky.jitterUs = 5;
  spiky.spikes = 6;
  CHECK(decodedThrough(spiky) == 100);
  Line bouncing;
  bouncing.jitterUs = 5;
  bouncing.chatter = 4;
  CHECK(decodedThrough(bouncing) == 100);
}

// A receiver that is off frequency slices the signal off centre: one level
// comes out longer and the other shorter. Without the skew estimate none of
// these messages comes through.
static void edgeClockStandsSkew() {
  const int skews[] = {40, -40, 20, -20};
  for (int skew : skews) {
    Line line;
    line.skewUs = skew;
    line.jitterUs = 10;
    CHECK(decodedThrough(line) >= 90);
  }
  Line jittery;
  jittery.jitterUs = 20;
  CHECK(decodedThrough(jittery) >= 97);
}

// Between two ships the radio gives noise, and the clock must not carry
// anything over from it into the next message.
static void edgeClockAfterNoise() {
  Line line;
  line.noiseEdges = 500;
  line.jitterUs = 10;
  CHECK(decodedThrough(line) >= 97);
  line.skewUs = 30;
  CHECK(decodedThrough(line) >= 90);
  line.skewUs = -30;
  CHECK(decodedThrough(line) >= 90);
}

static void edgeClockEdgeCases() {
  ais::EdgeClock clock;
  bool runLevel = true;
  // an interrupt that finds the pin where it was changes nothing
  CHECK(clock.edge(100, false, &runLevel) == 0);
  CHECK(!clock.pending);
  // a long silence is cut to kMaxRun bits
  CHECK(clock.edge(5000000, true, &runLevel) == 0);
  CHECK(clock.edge(5000200, false, &runLevel) == ais::EdgeClock::kMaxRun);
  CHECK(runLevel == false);
  // while an edge waits, a call that finds the line still away changes nothing
  CHECK(clock.edge(5000300, false, &runLevel) == 0);
  CHECK(clock.pending && clock.pendingUs == 5000200);
  // the run that began at 5000000 lasted 200 us: two bits of the high level
  CHECK(clock.edge(5000513, true, &runLevel) == 2);
  CHECK(runLevel == true);
  // a spike: away and back within kMinPulseUs leaves no trace
  ais::EdgeClock spiky;
  CHECK(spiky.edge(1000, true, &runLevel) == 0);
  CHECK(spiky.edge(1010, false, &runLevel) == 0);
  CHECK(!spiky.pending && spiky.level == false);
  // a pulse of 40 us is too long for a spike and too short for a bit: the
  // level changes, no bit is reported, and the clock does not jump to it
  ais::EdgeClock narrow;
  narrow.start(1000, false);
  CHECK(narrow.edge(1417, true, &runLevel) == 0);
  CHECK(narrow.edge(1467, false, &runLevel) == 4);  // 417 us of low
  CHECK(narrow.edge(1787, true, &runLevel) == 0);   // the 50 us pulse: no bit
  CHECK(runLevel == true);
  // the pulse and the 320 us after it make 370 us: four bits, not three
  CHECK(narrow.edge(1891, false, &runLevel) == 4);
  CHECK(runLevel == false);
  // the microsecond counter wraps after 71 minutes
  ais::EdgeClock late;
  late.start(0xFFFFFF00u, false);
  CHECK(late.edge(0xFFFFFF00u + 313, true, &runLevel) == 0);
  CHECK(late.edge(0xFFFFFF00u + 417, false, &runLevel) == 3);
  // a silence longer than the 44 s after which the fine time wraps
  ais::EdgeClock asleep;
  asleep.start(1000, false);
  // 44 739 347 us times 96 wraps round to just over one bit
  CHECK(asleep.edge(44740347u, true, &runLevel) == 0);
  CHECK(asleep.edge(44740451u, false, &runLevel) == ais::EdgeClock::kMaxRun);
  CHECK(asleep.edge(44740555u, true, &runLevel) == 1);
}

int main() {
  crcCheckValue();
  knownPositionReport();
  polarityDoesNotMatter();
  stuffingRoundTrip();
  randomMessagesOfEveryLength();
  oneWrongBitIsRefused();
  framesInARow();
  noiseGivesNoFrames();
  tooLongIsDropped();
  rightCrcWrongShape();
  tooShortIsNotCounted();
  sevenOnesAbort();
  badCrcCountsOnlyWhatLooksLikeAMessage();
  everyArmorCharacter();
  exactBufferFits();
  longMessageInFourSentences();
  staticDataInTwoSentences();
  smallBufferIsRefused();
  edgeClockDecodes();
  edgeClockIgnoresSpikesAndChatter();
  edgeClockStandsSkew();
  edgeClockAfterNoise();
  edgeClockEdgeCases();
  std::printf("%d checks, %d failed\n", checks, failures);
  return failures ? 1 : 0;
}
