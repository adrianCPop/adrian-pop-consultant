# SX1276 AIS receive test

A bench test that answers one question: can a HopeRF RFM98PW-169S2 receive AIS? Its chip (HopeRF calls it RF98) follows the register map of the Semtech SX1276, and the Semtech datasheet is what this program was written from. I found no published project that receives AIS with this chip, so the result is new either way.

**Receive only.** The module holds a 0.5 W amplifier and the AIS channels are safety channels. This program never enters a transmit mode. Do not load transmit examples on a module tuned to 162 MHz.

**State:** the decoder passes its host tests. The program builds with PlatformIO for both boards in `platformio.ini` (2026-12-25: PlatformIO 6.2.0, espressif32 9.0.0; no warnings from its own files with `-Wall -Wextra`; 300 kB for the D1 Mini, 319 kB for the S3). It has never run on hardware. Its register values were checked against the datasheet by a second reader.

## Wiring

Pin numbers of the module are from the HopeRF datasheet (RFM95PW/RFM98PW, rev. 1.1). The ESP32 pins are the defaults in `src/main.cpp`, for a WeMos D1 Mini ESP32.

| Module pin | Name | Goes to |
|---|---|---|
| 1 | ANT | antenna, 50 Ω, 156-162 MHz |
| 2, 16, 17 | GND | GND |
| 5 | VCC | 5 V (5.0-6.0 V, never above 6 V) |
| 7 | DIO1/DCLK | GPIO22 |
| 8 | DIO2/DATA | GPIO21 |
| 9 | 3.3V | **leave open** (it is an output) |
| 10 | MISO | GPIO19 |
| 11 | MOSI | GPIO18 |
| 12 | SCK | GPIO23 |
| 13 | NSS | GPIO16 |
| 14 | RESET | GPIO17 |
| 3, 4, 6, 15 | DIO3, DIO4, DIO0, DIO5 | not used |

SCK and MOSI are **not** on the usual SPI pins of this board (18 and 23): they sit where the Si4463 control receiver of the test plan has them, so the same wires serve both modules. Wire by the table, not by the board's pin labels.

The data pins of the module take 3.3 V at most, which is what an ESP32 gives. Measure the 5 V pin of your ESP32 board first: many give 4.6-4.8 V over USB, below the 5.0 V the module asks for. If so, feed the module from a separate 5 V supply with a common ground.

Two things protect against a transmission by accident, and one protects the module:

- Put a resistor of 10 to 100 kΩ between NSS (pin 13) and the 3.3 V of the ESP32. While the ESP32 restarts or is being programmed its pins float, and NSS held high means the module ignores whatever appears on the other lines.
- Never power the module without an antenna or a 50 Ω load on pin 1.
- The receiver input stands +10 dBm at most. A VHF radio or an AIS transponder transmitting a metre or two from the test antenna can exceed that. Keep the test antenna well away from the boat's own, or do not transmit while it is connected.

The module has no pin for switching the antenna between receive and transmit, so it must do that by itself. Neither datasheet says how.

## Build and run

```
pio run -e d1mini -t upload
pio device monitor
```

`-e s3` builds for an ESP32-S3-DevKitC-1 with the pins listed in `platformio.ini`.

Every received message is printed as an `!AIVDM` sentence, followed by a comment line with its type, MMSI and signal peak. Every 10 seconds a status line follows:

```
# t 120s  quiet -118 dBm  min -121  max -74  bursts 14 (+1 long, 2 other)  flags 380  good 9  badcrc 17  refused 0  freq error +850 Hz (11 bursts)
```

- **bursts**: times the signal stayed 10 dB above the quiet level for about one AIS slot (15-40 ms); *long* is 40-150 ms, a message of several slots; *other* is anything shorter or longer, so not AIS. Bursts without good messages mean the radio hears ships but the bits are not recovered.
- **flags** and **badcrc**: with no signal at all, noise alone gives about 375 flags and 15 badcrc per line (measured on the host with random bits). Only a `badcrc` clearly above that says that messages arrive damaged.
- **good**: messages with a right checksum and a length that their type can have. Random bits gave none in the equivalent of 43 hours.
- **refused**: right checksum, impossible length. Noise gives one every hour or two.
- **freq error**: the chip's own estimate of how far off the carrier is, read at the start of each burst that turned out to be AIS-sized, and averaged. A steady value of several hundred hertz or more is the crystal of the module: correct it with `+` and `-`. One reading alone means little.
- **LOST**: bits dropped because the loop was too slow. Should never appear.

The dBm figures are the chip's own and were not checked against a calibrated source.

One channel is listened to at a time. Ships alternate between A and B, so about half of every ship's messages are not heard, by design: compare with a reference receiver on the same channel only.

Commands, one character each:

| Key | Effect |
|---|---|
| `a` `b` | channel A (161.975 MHz) or B (162.025 MHz) |
| `s` | bit synchroniser on or off |
| `w` | next bandwidth: 10.4, 12.5, 15.6, 20.8, 25 kHz |
| `+` `-` `0` | tune 244 Hz up or down, or back to the channel |
| `g` | next gain, G1 (highest) to G6 |
| `e` | sample the data on the other clock edge |
| `m` | list the ships heard (24 at most) and start counting again |
| `d` | read the registers back |
| `?` | list the commands |

Every key that changes a setting also starts the counters again.

## What to try, in order

1. **Does the module hear 162 MHz?** Watch `bursts` and `max` near a port. Bursts in step with passing ships: the front end works at 162 MHz.
2. **Bit synchroniser on** (the start-up setting). Look for `good`. The known risk: the datasheet asks for a 0101 preamble and AIS, after NRZI, looks like 0011.
3. **Bit synchroniser off** (`s`). The clock is rebuilt from the edges of the raw data. This way is sensitive to the receiver being off frequency: on the host it stood a pulse-width error of 40 µs and failed at 60 µs, which may correspond to an offset of little more than 1 kHz (an estimate, not measured). **Bring `freq error` within a few hundred hertz before judging it.**
4. In each case try the bandwidths (`w`) and correct the frequency error (`+`, `-`).

A single `!AIVDM` line is not yet proof. Proof is the same MMSI several times, at the pace a ship reports (every 2 to 10 s under way), or the same ship on a reference receiver or a ship-tracking site.

The receiver gain is fixed by hand and there is no automatic frequency control: both need a trigger per packet, which continuous mode does not give without more work. A ship a few hundred metres away may overload the receiver at G1; step the gain down with `g`.

## Tests

```
sh test/run.sh
```

runs the decoder on the host: NRZI, flags, bit stuffing, CRC, message lengths, AIVDM text and the clock recovery from edges, against signals built the way a transmitter builds them. One of them is a sentence from the gpsd AIVDM documentation; the rest are built by the tests' own transmitter, so the order of bits on air is checked against that one sentence and against the usual HDLC convention, not against a recording. No test involves a radio, and nothing in `src/main.cpp` is tested.
