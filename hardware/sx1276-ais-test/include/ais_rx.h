// AIS link layer for a receive-only bench test. Plain C++, no Arduino, so the
// same code runs in the host tests (test/host_test.cpp) and on the ESP32.
//
// Chain: line level -> NRZI -> HDLC (flags, bit stuffing) -> CRC -> AIVDM text.
// Reference: ITU-R M.1371, link layer. Nothing here can transmit.
#pragma once

#include <stddef.h>
#include <stdint.h>

#ifndef AIS_HOT
#define AIS_HOT inline __attribute__((always_inline))
#endif

namespace ais {

// The longest message (type 26) has 1064 bits; the shortest (a type 14 or 25
// with almost nothing in it) has 40.
const uint16_t kMaxDataBits = 1064;
const uint16_t kMinDataBits = 40;
// Room for a frame somewhat longer than any real one, its CRC and the seven
// bits of the closing flag that arrive before the flag is recognised.
const uint16_t kBufferBits = 1208 + 16 + 8;
// What is left in the register after a frame and its own CRC went through it.
const uint16_t kCrcResidue = 0xF0B8;

// CRC-16 as HDLC uses it (reflected 0x1021, start 0xFFFF). `bytes` holds the
// bits in the order they were on air, first bit in bit 0 of byte 0.
inline uint16_t crcRegister(const uint8_t* bytes, uint16_t nbits) {
  uint16_t crc = 0xFFFF;
  for (uint16_t i = 0; i < nbits; i++) {
    uint16_t bit = (bytes[i >> 3] >> (i & 7)) & 1;
    crc = ((crc ^ bit) & 1) ? (crc >> 1) ^ 0x8408 : crc >> 1;
  }
  return crc;
}

// How long a message of each type can be, in bits. Noise that happens to pass
// the CRC (once in 65536 tries) nearly always fails here. Fixed lengths are
// exact; the others are the ranges of the message tables, taken wide.
inline bool lengthFitsType(uint8_t type, uint16_t bits) {
  static const uint16_t range[28][2] = {
      {0, 0},     {168, 168}, {168, 168}, {168, 168},  {168, 168}, {424, 424}, {88, 1008},
      {72, 168},  {56, 1008}, {168, 168}, {72, 72},    {168, 168}, {72, 1008}, {72, 168},
      {40, 1008}, {88, 160},  {96, 144},  {80, 816},   {168, 168}, {312, 312}, {72, 160},
      {272, 360}, {168, 168}, {160, 160}, {160, 168},  {40, 168},  {64, 1064}, {96, 168}};
  return type >= 1 && type <= 27 && bits >= range[type][0] && bits <= range[type][1];
}

struct Frame {
  uint8_t bytes[(kMaxDataBits + 7) / 8];
  uint16_t dataBits;  // without the CRC
};

// A field of the message, in the bit order the ITU tables use (bit 0 first,
// most significant bit of each field first). At most 32 bits.
inline uint32_t field(const Frame& f, uint16_t first, uint8_t length) {
  uint32_t value = 0;
  for (uint16_t n = first; n < first + length; n++) {
    uint8_t bit = n < f.dataBits ? (f.bytes[n >> 3] >> (7 - (n & 7))) & 1 : 0;
    value = (value << 1) | bit;
  }
  return value;
}

inline uint8_t messageType(const Frame& f) { return field(f, 0, 6); }
inline uint32_t mmsi(const Frame& f) { return field(f, 8, 30); }

class HdlcDecoder {
 public:
  uint32_t flags = 0;    // 0x7E seen; noise is full of them
  uint32_t good = 0;     // frames with a right CRC and a length their type allows
  uint32_t badCrc = 0;   // whole bytes between two flags, 40 to 1064 bits, CRC wrong
  uint32_t refused = 0;  // CRC right, but not whole bytes or a length the type cannot have
  uint32_t aborts = 0;   // frames cut by seven ones in a row or by overflow

  // One received bit as a line level, before NRZI decoding. Polarity does not
  // matter. True when frame() holds a new good frame.
  bool pushLevel(bool level) {
    bool bit = level == previous_;  // NRZI: no change is a one
    previous_ = level;
    if (bit) {
      if (ones_ < 255) ones_++;
      if (ones_ > 6) {
        if (inFrame_) aborts++;
        inFrame_ = false;
      } else if (inFrame_) {
        add(true);
      }
      return false;
    }
    uint8_t ones = ones_;
    ones_ = 0;
    if (ones == 5) return false;  // stuffed zero: not data
    if (ones == 6) {              // the closing zero of a flag
      flags++;
      bool ok = inFrame_ && finish();
      inFrame_ = true;
      length_ = 0;
      return ok;
    }
    if (inFrame_) add(false);
    return false;
  }

  const Frame& frame() const { return frame_; }

 private:
  void add(bool bit) {
    if (length_ >= kBufferBits) {
      aborts++;
      inFrame_ = false;
      return;
    }
    if ((length_ & 7) == 0) buffer_[length_ >> 3] = 0;
    if (bit) buffer_[length_ >> 3] |= 1 << (length_ & 7);
    length_++;
  }

  // The buffer ends with the first seven bits of the closing flag.
  bool finish() {
    int bits = int(length_) - 7;
    if (bits < kMinDataBits + 16) return false;  // two flags close together: noise, not counted
    bool wholeBytes = bits % 8 == 0;
    bool plausible = wholeBytes && bits <= kMaxDataBits + 16;
    if (crcRegister(buffer_, bits) != kCrcResidue) {
      if (plausible) badCrc++;
      return false;
    }
    uint16_t dataBits = bits - 16;
    uint8_t type = (buffer_[0] >> 2) & 0x3F;  // first six message bits
    if (!plausible || !lengthFitsType(type, dataBits)) {
      refused++;
      return false;
    }
    frame_.dataBits = dataBits;
    for (uint16_t i = 0; i < dataBits / 8; i++) frame_.bytes[i] = buffer_[i];
    good++;
    return true;
  }

  uint8_t buffer_[(kBufferBits + 7) / 8] = {0};
  Frame frame_ = {{0}, 0};
  uint16_t length_ = 0;
  uint8_t ones_ = 0;
  bool previous_ = false;
  bool inFrame_ = false;
};

// Writes the frame as one or more "!AIVDM" sentences, each ended by CR LF.
// `sequence` (0-9) marks the parts of one message. Returns the text length,
// or 0 when `capacity` is too small.
inline size_t toAivdm(const Frame& f, char channel, uint8_t sequence, char* out, size_t capacity) {
  const uint16_t perSentence = 56;
  uint16_t symbols = (f.dataBits + 5) / 6;
  uint8_t fill = symbols * 6 - f.dataBits;
  uint8_t parts = (symbols + perSentence - 1) / perSentence;
  size_t used = 0;
  for (uint8_t part = 0; part < parts; part++) {
    uint16_t from = part * perSentence;
    uint16_t count = symbols - from < perSentence ? symbols - from : perSentence;
    // head 14 or 15 characters, then the payload, then ",f*hh" and CR LF
    size_t length = (parts > 1 ? 15 : 14) + count + 7;
    if (used + length > capacity) return 0;
    char* start = out + used;
    char* p = start;
    const char head[] = "!AIVDM,";
    for (const char* h = head; *h; h++) *p++ = *h;
    *p++ = '0' + parts;
    *p++ = ',';
    *p++ = '1' + part;
    *p++ = ',';
    if (parts > 1) *p++ = '0' + sequence % 10;
    *p++ = ',';
    *p++ = channel;
    *p++ = ',';
    for (uint16_t s = from; s < from + count; s++) {
      uint8_t six = field(f, s * 6, 6);
      *p++ = six < 40 ? six + 48 : six + 56;
    }
    *p++ = ',';
    *p++ = '0' + (part == parts - 1 ? fill : 0);
    uint8_t sum = 0;
    for (char* c = start + 1; c < p; c++) sum ^= uint8_t(*c);
    const char hex[] = "0123456789ABCDEF";
    *p++ = '*';
    *p++ = hex[sum >> 4];
    *p++ = hex[sum & 15];
    *p++ = '\r';
    *p++ = '\n';
    used = p - out;
  }
  if (used < capacity) out[used] = 0;
  return used;
}

// Clock recovery from edge times, for the raw demodulator output (bit
// synchroniser off). Call edge() at every change of the DATA pin with the
// time and the level read after the change. It returns how many bits the
// line carried at `*runLevel`; push that many levels into the decoder.
//
// Each run between two edges is measured and rounded to whole bits, so there
// is no clock that could lock in the wrong place. A receiver that is off
// frequency slices the signal off centre: every high comes out shorter and
// every low longer by the same amount, or the reverse. That amount, `skew`,
// is learnt from what is left over after rounding and taken out again. It can
// only be told apart up to half a bit, so it is kept well inside that, and it
// is forgotten at every run that cannot be part of a frame, as noise between
// two transmissions gives all the time.
//
// An edge is believed only when the next one comes: if the line is back
// within kMinPulseUs the pair was a spike and both are dropped. So a run is
// reported one edge late, which costs nothing on a line that never rests.
struct EdgeClock {
  static const uint32_t kMaxRun = 16;
  static const uint32_t kMinPulseUs = 25;
  static const uint32_t kSilenceUs = 200000;
  static const int32_t kBit = 10000;       // one bit in units of 1/96 us (104.17 us)
  static const int32_t kMaxSkew = 4200;    // 44 us

  uint32_t runStartUs = 0;  // when the line took its present level
  uint32_t pendingUs = 0;   // an edge away from that level, not yet believed
  int32_t skew = 0;         // lows are this much too long and highs too short, in 1/96 us
  bool level = false;
  bool pending = false;

  void start(uint32_t nowUs, bool now) {
    runStartUs = nowUs;
    level = now;
    pending = false;
    skew = 0;
  }

  AIS_HOT uint8_t edge(uint32_t nowUs, bool now, bool* runLevel) {
    if (!pending) {
      if (now == level) return 0;  // the pin went back before it was read
      pending = true;
      pendingUs = nowUs;
      return 0;
    }
    if (now != level) return 0;  // same: a pair of edges was missed
    if (nowUs - pendingUs < kMinPulseUs) {
      pending = false;  // a spike
      return 0;
    }
    // Believe the pending edge: the run at `level` ended there.
    uint32_t elapsed = pendingUs - runStartUs;
    int32_t bits;
    if (elapsed > kSilenceUs) {
      bits = kMaxRun;
      skew = 0;
    } else {
      int32_t length = int32_t(elapsed * 96u) + (level ? skew : -skew);
      if (length < 0) length = 0;
      bits = (length + kBit / 2) / kBit;
      // A run within a frame is one to seven bits long: learn from those only.
      if (bits >= 1 && bits <= 7) {
        int32_t left = length - bits * kBit;
        skew += (level ? -left : left) / 16;
        if (skew > kMaxSkew) skew = kMaxSkew;
        if (skew < -kMaxSkew) skew = -kMaxSkew;
      } else {
        skew = 0;
      }
      if (bits > int32_t(kMaxRun)) bits = kMaxRun;
    }
    *runLevel = level;
    level = !level;
    if (bits) runStartUs = pendingUs;  // a run too short for a bit is given to the next one
    pendingUs = nowUs;                 // this edge leaves the new level in its turn
    return uint8_t(bits);
  }
};

}  // namespace ais
