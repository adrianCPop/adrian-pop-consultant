# Hardware feasibility and real component cost: handheld AIS receiver ("Pocket") and NMEA 2000 Wi-Fi adapter ("Link")

Research date: 2026-12-25. All prices were seen on that date through search results or fetched pages unless another date is given. Exchange rate used: 1 EUR ≈ 1.07 USD (so 1 USD ≈ 0.935 EUR), from [exchangerate.guru, 18 Dec 2026](https://exchangerate.guru/eur/usd/); the month started near 1.085–1.09 ([Pound Sterling Live](https://www.poundsterlinglive.com/data/currencies/eur-pairs/EURUSD-exchange-rate/history/2026)). Prices are ex-VAT/IGIC and ex-shipping unless stated.

Reading guide: "Cited Findings" are things a source says. "Inferences" are my own reasoning or arithmetic and are not proven. Where a datasheet PDF could not be parsed by the fetch tool, I extracted its text locally and quote the numbers from that text.

---

## 1. Can an SX1276 / RFM98PW-169S2 module receive AIS? What is "N540AS-169M"?

### Takeaway
On paper the SX1276 can tune 162 MHz and demodulate 9600 baud GMSK, and the RFM98PW-169S2 is specified for 159–175 MHz receive, but I found no published working SX127x AIS receiver, and two datasheet conditions (bit synchroniser wants a 0x55/0xAA preamble; demodulator is "most efficient" at modulation index 0.5–10, AIS sits exactly at 0.5) make it an unproven, bench-test-first choice. The listed "alternative" N540AS-169M is a Si4463 module, and Si446x is the chip family every proven low-cost AIS receiver uses, so the alternative is the safer part, not the reference.

### Cited Findings
AIS physical layer (what the radio must do)
- Channels AIS 1 = 161.975 MHz, AIS 2 = 162.025 MHz; bit rate 9 600 bit/s ±50 ppm; training sequence 24 bits; transmit BT ≈ 0.4, receive BT ≈ 0.5; modulation index ≈ 0.5; data encoding NRZI — [ITU-R M.1371-6 (02/2026), Table of physical-layer parameters](https://www.itu.int/dms_pubrec/itu-r/rec/m/R-REC-M.1371-6-202602-I!!PDF-E.pdf)
- "The NRZI waveform is … specified as giving a change in the level when a zero (0) is encountered in the bit stream"; forward error correction is not used — [ITU-R M.1371-6 §A2-2.6/2.7](https://www.itu.int/dms_pubrec/itu-r/rec/m/R-REC-M.1371-6-202602-I!!PDF-E.pdf)
- Training sequence is alternating 0s and 1s (0101…), 24 bits, and "this bit pattern is modified due to the NRZI mode"; start flag is HDLC 0x7E; bit stuffing inserts a 0 after five consecutive 1s — [ITU-R M.1371-6 §A2-3.2.2](https://www.itu.int/dms_pubrec/itu-r/rec/m/R-REC-M.1371-6-202602-I!!PDF-E.pdf)
- Minimum receiver requirements (Table 7): sensitivity 20% PER at –107 dBm; adjacent channel selectivity 70 dB; co-channel 10 dB; carrier frequency error of transmitters ±500 Hz (3 ppm) — [ITU-R M.1371-6](https://www.itu.int/dms_pubrec/itu-r/rec/m/R-REC-M.1371-6-202602-I!!PDF-E.pdf)

SX1276 chip (Semtech datasheet Rev. 7, May 2020)
- Synthesiser range Band 3 = 137–175 MHz (SX1276/77/78; 160 MHz upper limit applies only to SX1279), so 162 MHz is covered — [SX1276 datasheet, Table 7](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)
- "The FSK demodulator … is designed to demodulate FSK, GFSK, MSK and GMSK modulated signals. It is most efficient when the modulation index of the signal is greater than 0.5 and below 10" — [SX1276 datasheet §2.1.3.1](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)
- Frequency deviation programmable 0.6–200 kHz; bit-rate accuracy 250 ppm — [SX1276 datasheet, Table 7](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)
- Bit synchroniser conditions: "A preamble (0x55 or 0xAA) of at least 12 bits is required for synchronization"; at least one edge every 16 bits; bit-rate error below 6.5% — [SX1276 datasheet §2.1.3.3](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)
- Continuous mode: with the bit synchroniser enabled, cleaned data and clock come out on DIO2/DATA and DIO1/DCLK; with it disabled the raw demodulator output is on DATA and there is no DCLK; Semtech recommends always enabling the bit synchroniser in continuous mode — [SX1276 datasheet §4.2.x continuous mode](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)
- FSK sensitivity (0.1% BER, RxBw 10 kHz single-side, bit sync on), Bands 2&3: –117 dBm (shared RX/TX path) / –119 dBm (split path) at 4.8 kb/s, FDA 5 kHz; –108 / –110 dBm at 38.4 kb/s, FDA 20 kHz; –121 / –123 dBm at 1.2 kb/s. No 9.6 kb/s row is given — [SX1276 datasheet, Table 8](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)
- Adjacent channel rejection at ±25 kHz: 60 dB in Band 3 (test condition FDA 5 kHz, 4.8 kb/s); blocking ±1 MHz 71 dB, ±2 MHz 72 dB (Bands 2&3) — [SX1276 datasheet, Table 8](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)
- Available single-side channel filter settings include 10.4, 12.5 and 20.8 kHz; RX current 12.0 mA in Bands 2&3 — [SX1276 datasheet, Tables 6 and 40](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)

RFM98PW-169S2 module (HopeRF datasheet REV 1.1)
- RX and TX frequency range of the 169 MHz variant: 159–175 MHz; output +27 dBm at 169 MHz; RX current 13 mA typ; FSK sensitivity listed only as –117 dBm (FDA 35 kHz, 0.6 kb/s) — [RFM95PW/RFM98PW datasheet](https://robu.in/wp-content/uploads/2022/01/RFM95PW_RFM98PW-REV1.1.pdf)
- Supply: pin 5 VCC "5.0–6.4 V" (recommended 5.0–6.0 V); the module outputs 3.3 V on pin 9; digital inputs max 3.3 V + 0.3 V — [RFM95PW/RFM98PW datasheet](https://robu.in/wp-content/uploads/2022/01/RFM95PW_RFM98PW-REV1.1.pdf)
- Package 35.4 × 18 × 3.85 mm; DIO1/DCLK and DIO2/DATA are brought out — [RFM95PW/RFM98PW datasheet](https://robu.in/wp-content/uploads/2022/01/RFM95PW_RFM98PW-REV1.1.pdf)

Published SX127x work
- Two searches found no SX1276/SX1278 AIS receiver project. The closest published work is a RadioLib user who "roughly" demodulated AFSK1200 AX.25 with an ESP32 and SX1276 in direct mode — [RadioLib discussion #393](https://github.com/jgromes/RadioLib/discussions/393); the decode chain needed for HDLC (software PLL, NRZI decode, flag detect, bit unstuffing, FCS) is described in [RadioLib issue #569](https://github.com/jgromes/RadioLib/issues/569)
- ESPHome's SX127x documentation notes that in continuous mode data on DIO2 must be synchronised to the bit clock on DIO1 — [ESPHome SX127x component](https://esphome.io/components/sx127x/)

N540AS-169M
- A spec sheet hosted on Scribd describes the N540AS family as a "small, low-cost FSK transceiver module" based on the Silicon Labs Si4463, SPI interface, bands 169 / 433 / 868 MHz (160–175 MHz for the 169M), +20 dBm (100 mW). The manufacturer is not named on that page — [N540AS Si4463 Module 20 dBm (Scribd)](https://www.scribd.com/document/635374325/N540AS-SI4463-Module-20dBm)

### Inferences
- On-air AIS preamble is not 0x55/0xAA. With NRZI (level change on 0), the data pattern 0101… becomes a level pattern 1100 1100…, i.e. each level lasts two bit periods. The SX1276 bit synchroniser is documented only for a one-bit-alternating preamble; whether it locks reliably on a two-bit-alternating pattern within 24 bits is not documented. This is the single biggest technical unknown of the SX1276 route and needs a bench test with a signal generator or a live AIS signal before any PCB is designed.
- The "edge every 16 bits" condition is met by AIS: NRZI plus bit stuffing guarantees a transition at least every 7 bits (the 0x7E flag is the worst case).
- AIS modulation index (0.5, deviation ±2.4 kHz) sits at the lower edge of the SX1276 demodulator's "most efficient" range, so real sensitivity is likely a few dB worse than the datasheet rows, which were measured at index ≈ 2 (5 kHz deviation at 4.8 kb/s).
- Interpolating Table 8, chip-level sensitivity near 9.6 kb/s would be roughly –112 to –115 dBm at 0.1% BER under ideal deviation; with index 0.5, the module's TX/RX switch loss and the splitter (section 3) the figure at the antenna connector is plausibly –105 to –109 dBm, i.e. at or slightly below the –107 dBm ITU minimum. This is an estimate, not a measurement.
- SX1276 adjacent-channel rejection (60 dB) is below the 70 dB AIS requirement, but the two AIS channels are 50 kHz apart and strong adjacent-channel traffic is rare at sea; this matters less than sensitivity.
- A fallback on SX1276 is to disable the bit synchroniser, take the raw demodulator output on DIO2 and do clock recovery in the MCU by oversampling (for example 8× = 76.8 kHz). That is more firmware and is also unproven for AIS.
- The RFM98PW is a poor mechanical and electrical fit for a receive-only handheld even if it demodulates: it carries a +27 dBm power amplifier that is never used, needs a 5.0–6.4 V rail (a boost converter from a single Li-ion cell, which is another switching noise source next to the receiver), and two of them occupy 2 × 35.4 × 18 mm, leaving almost no room for a splitter and shield on a 46 × 44 mm carrier.
- Crystal accuracy matters: AIS transmitters are within ±500 Hz, but an uncompensated ±10–20 ppm module crystal is ±1.6–3.2 kHz at 162 MHz, a large fraction of the ±2.4 kHz deviation. Proven designs either use a TCXO or calibrate the offset.

### Gaps
- No bench evidence exists (that I could find) for SX127x receiving AIS; the claim "can receive" remains theoretical.
- The RFM98PW datasheet has no block diagram or crystal tolerance, so RX path loss through the PA/switch and frequency error are unknown.
- The N540AS manufacturer, crystal type (TCXO or not) and price were not found; only the Scribd sheet exists in search results.

---

## 2. What do proven low-cost AIS receivers use? Is a Si446x module or a dual-channel chip safer? Is a second MCU needed?

### Takeaway
Every proven low-cost design found uses Silicon Labs EZRadioPRO chips (Si4362/Si4460/Si4463/Si4467), one chip per channel for true dual-channel reception, driven by a single small MCU; an open-source ESP32 project already runs one or two Si4463 modules from one ESP32. A second MCU is therefore not required, and switching the radio to Si4463 modules removes the main technical risk.

### Cited Findings
- dAISy (open source, CC BY-SA): Si4362 EZRadioPRO receiver plus TI MSP430G2553; "integrated radio, no need for external radio with discriminator tap"; original version hops between channel A and B; decodes per ITU-R M.1371 (NRZI decoding, bit de-stuffing, CRC) and outputs AIVDM over serial; the repo contains a Silicon Labs WDS direct-RX radio configuration — [astuder/dAISy on GitHub](https://github.com/astuder/dAISy)
- dAISy 2+ "has two radios, which by default are configured to listen on channel A and B respectively"; it has an integrated band-pass filter; the manual states "dAISy 2+ is not the most sensitive AIS receiver out there" and "the main weakness of dAISy, and other low-cost and SDR-based AIS receivers, is susceptibility to radio noise"; normal noise floor reading is –120 to –100 dBm — [Wegmatt dAISy 2+ manual (PDF)](https://www.hisse-et-oh.com/store/medias/sailing/618/508/470/original/61850847040dbf164ecc9b11.pdf)
- The maker states the two-channel dAISy 2+ receives about 40% more messages than the single-channel hopping model with comparable range, has lower range and slower target acquisition than conventional dual-channel receivers, but outperforms USB-stick receivers — [The Pi Hut dAISy 2+ listing](https://thepihut.com/collections/adafruit-kits-projects/products/daisy-2-dual-channel-ais-receiver-with-nmea-0183-output); [The Pi Hut dAISy HAT listing](https://thepihut.com/products/daisy-hat-ais-receiver-for-the-raspberry-pi)
- dAISy retail prices at a UK reseller: dAISy 2+ £113.90, dAISy HAT £75.90 — [The Pi Hut](https://thepihut.com/collections/adafruit-kits-projects/products/daisy-2-dual-channel-ais-receiver-with-nmea-0183-output). The maker's Tindie store shows about 2,848 orders since May 2015 — [Tindie store](https://www.tindie.com/stores/astuder/reviews/)
- MAIANA open-source Class B transponder: "The core design is based on two Silicon Labs 'EZRadio Pro' series ICs"; current kits use Si4460; one STM32L4 (L432KBU6) runs both radios, chosen because "the 80MHz clock allows the SPI bus to operate at exactly 10MHz"; 4-layer board 24 × 84 mm; GNSS Quectel L76L; draws about 45 mA from 12 V in receive; an unprovisioned unit "will simply run as a 2 channel AIS + GNSS receiver" — [peterantypas/maiana on GitHub](https://github.com/peterantypas/maiana)
- MAIANA base kit price €209.00 ex-tax at OpenMarine (Barcelona), listed as discontinued and replaced by a "MAIANA Blue" kit; sold as R&D kit with transmit disabled by default — [OpenMarine shop](https://shop.openmarine.net/home/15-maiana-ais-base-kit.html)
- An open-source ESP32 project, "Low cost single/twin channel AIS receiver using the ESP32 and one or two Si4463 radio modules", uses NiceRF RF4463PRO-150 / RF4463F30-150 modules (about $6 each on AliExpress per the author), "supports one or two radio modules monitoring both AIS channels (detects 2nd module automatically)", radio configuration generated with Silicon Labs WDS, radio draws under 13 mA in RX; the author reports a 45 cm whip "seems to work OK up to around 3 miles" and warns that "the ESP32 WiFi antenna … should be kept away from the radio board and aerial"; the 150 MHz module variants are required because higher-band variants have unsuitable matching — [HoverClub/AIS-receiver-WiFI-collisiion-prediction](https://github.com/HoverClub/AIS-receiver-WiFI-collisiion-prediction)
- Si4362/Si446x features relevant to AIS: synthesiser band 142–175 MHz; supported modulations include GFSK and GMSK; channel filter 1.1–850 kHz; "In RX Direct mode, the RX Data and RX Clock can be programmed for direct (real-time) output to GPIO pins"; preamble detection can be skipped and an asynchronous demodulator is available; default 30 MHz crystal, TCXO input supported — [Si4362 datasheet (LCSC copy)](https://atta.szlcsc.com/upload/public/pdf/source/20211206/790E06EC622E17BA26288210F05256FE.pdf)
- Si446x sensitivity rows (BER < 0.1%, GFSK BT 0.5): –126 dBm at 500 bps, –110 dBm at 40 kbps, –106 dBm at 100 kbps (family table, specified in the 450–470 MHz band) — [Si4464/63/61/60 datasheet](https://www.silabs.com/documents/public/data-sheets/Si4464-63-61-60.pdf); LCSC lists Si4463-C2A-GM as 142 MHz–1.05 GHz, –129 dBm best-case, about 10.9 mA RX, 1.8–3.8 V — [LCSC C430223](https://www.lcsc.com/product-detail/C430223.html)
- Quark-elec budget receivers: QK-A022 dual channel listed $89.69 (out of stock, A024 recommended instead); QK-A021 single channel $57.59 (retired); a user review reports about 5 nm with a 10 m mast on the A021; the A023 is listed with sensitivity "up to -104 dBm@30% PER" — [Quark-elec A022](https://www.quark-elec.com/product/qk-a022-dual-channel-ais-receiver/); [Tindie A021 listing](https://tindie.com/products/quarkelec/a021-ais-receiver-dongle-shipboatmarine); [Tindie A023 listing](https://www.tindie.com/products/quarkelec/qk-a023-shipboatmarine-ais-wireless-receiver)
- Commercial reference points: Weatherdock easyTRX2 lists RX sensitivity –107 dBm at 20% message error rate; Icom IC-M510E lists AIS sensitivity –114 dBm typical at 20% PER — [Weatherdock manual](https://www.manualslib.de/manual/14171/Weatherdock-Easytrx2.html?page=117); [Icom IC-M510E manual](https://www.manualslib.com/manual/3431210/Icom-Ic-M510e.html?page=115)
- AIS-catcher is open-source dual-channel AIS receiver software for SDR hardware (RTL-SDR and others) — [jvde-github/AIS-catcher](https://github.com/jvde-github/ais-catcher)
- Other ESP32/Si446x attempts are unfinished: AIShling (Si4463 + Pro Micro) is described by its author as currently nonfunctional; cmbahadir/AIS-Receiver (ESP32 + Si4464) is "under construction" — [going-digital/AIShling](https://github.com/going-digital/AIShling); [cmbahadir/AIS-Receiver](https://github.com/cmbahadir/AIS-Receiver)

### Inferences
- A second MCU (ESP32-S3-Zero) is not needed for decoding. Proven precedents run two radios, NRZI/HDLC decoding and more on an MSP430-class or STM32L4-class MCU; an ESP32-S3 has far more capacity. The real constraint is timing: two 9600 Hz bit clocks must be captured without loss while Wi-Fi and the display are active. Capturing with a hardware peripheral (SPI slave or I2S/RMT clocked by the radio's RX clock) instead of per-bit GPIO interrupts avoids jitter from the Wi-Fi stack. Dropping the second MCU saves about €5–7.5 and roughly 40–50 mA.
- The strongest low-risk radio choice for Pocket is two Si4463 modules in the 150–170 MHz variant (RF4463PRO-150 class, or the N540AS-169M) because working open firmware and WDS configurations for AIS exist for exactly this chip (dAISy, MAIANA, HoverClub). They run from 3.3 V directly and are smaller than RFM98PW.
- Chip-level sensitivity of Si446x and SX1276 near 9.6 kb/s is similar on paper (about –112 to –116 dBm by interpolation), so the case for Si446x is proven firmware and flexible preamble/clock handling, not raw sensitivity.
- Even proven Si446x designs are openly described as less sensitive than conventional AIS receivers, so the product should be positioned as short-range awareness, not as a navigation-grade receiver.
- An RTL-SDR plus AIS-catcher is the most sensitive cheap option but needs a Linux-class host and several watts, which does not fit a battery handheld built on an ESP32.

### Gaps
- No measured dBm sensitivity was found for dAISy, MAIANA or the ESP32 Si4463 project.
- I did not find the Si446x datasheet row for 9.6 kb/s; the 9.6 kb/s figure is interpolated.
- Single-chip dual-channel AIS receiver ICs (for example dedicated AIS baseband processors used in commercial units) were not researched; no source was collected.
- Whether HopeRF RFM26W (Si4463) is sold in a 150–170 MHz matched variant was not confirmed; only RFM26W-433S2 pricing was found.
- The HoverClub repository shows 9 commits and no stars, so "works up to around 3 miles" is a single author's claim.

---

## 3. Splitter loss, realistic range at 2 m antenna height, and desense from the ESP32, LCD and regulators

### Takeaway
A two-way splitter costs about 3.5 dB (3 dB split plus about 0.5 dB excess), which I estimate reduces range against weak yacht transmitters by roughly 15–20%; geometry limits a 2 m high handheld to about 14 nm against large ships and about 7–12 nm against yachts regardless of receiver quality. Self-generated noise from the display, switching regulators and Wi-Fi a few centimetres from the antenna is likely the larger real-world problem and is the documented weak point of all low-cost AIS receivers.

### Cited Findings
- Mini-Circuits ZFSC-2-1 (5–500 MHz two-way splitter): insertion loss 0.3 dB typical above the 3 dB split per the datasheet; DigiKey lists 0.6 dB; isolation 25 dB min — [Mini-Circuits ZFSC-2-1 datasheet](https://www.minicircuits.com/pdfs/ZFSC-2-1.pdf); [DigiKey ZFSC-2-1](https://www.digikey.co.uk/en/products/detail/mini-circuits/ZFSC-2-1/21727684)
- Surface-mount ADP-2-1W+ (1–650 MHz): insertion loss 0.5 dB above 3 dB, isolation 20 dB min — [DigiKey ADP-2-1W](https://www.digikey.co.uk/en/products/detail/mini-circuits/ADP-2-1W/13680589)
- Rule of thumb for VHF radio horizon: distance in nautical miles ≈ 1.23 × √(antenna height in feet), and the two stations' horizon distances add — [Raymarine forum](https://forum.raymarine.com/printthread.php?tid=7013)
- An RTCM-based analysis assumes 10 m antennas and 2 W and gives a normal Class B detection range of 28 km (15 nm) — [RTCM SC101 AIS receiver blocking paper](https://public.3.basecamp.com/p/M6YjNbNaSKZbfPYe9TMeAv3Q/upload/download/2023-SC101-0331%20AIS%20receiver%20blocking%20Rev3.pdf); NATO's shipping centre gives Class B "ranges of up to 10 nautical miles" — [NATO Shipping Centre AIS overview](https://shipping.nato.int/nsc/Operations/news/2021/ais-automatic-identification-system-overview)
- AIS transmit power: Class A nominal 12.5 W (high) / 1 W (low) — [ITU-R M.1371-6 §A2-2.12.2](https://www.itu.int/dms_pubrec/itu-r/rec/m/R-REC-M.1371-6-202602-I!!PDF-E.pdf); MAIANA Class B outputs just over 2 W with claimed range over 20 nm from a masthead and 10+ nm from a pushpit (to shore/ship receivers) — [MAIANA GitHub](https://github.com/peterantypas/maiana)
- "The short VHF 'rubber duck' antennas are cheap and will work at short distance … the more broadband the antenna, the worse the reception quality"; "the most important factor is the height of the antenna above sea-level" — [dAISy 2+ manual §6](https://www.hisse-et-oh.com/store/medias/sailing/618/508/470/original/61850847040dbf164ecc9b11.pdf)
- "To minimize interference, place the antenna away from sources of electromagnetic noise like computers, monitors, switching power supplies, wireless routers" — [dAISy 2+ manual §6.3](https://www.hisse-et-oh.com/store/medias/sailing/618/508/470/original/61850847040dbf164ecc9b11.pdf)
- A user on the OpenMarine forum found AIS range "change quite significantly depending on the power source"; a TPS40057-based 12 V→5 V converter performed much worse than an LM2596S-based one, and a linear regulator was suggested as the best option — [OpenMarine forum thread 1368](https://forum.openmarine.net/showthread.php?tid=1368)
- The ESP32 + Si4463 project warns to keep the ESP32 Wi-Fi antenna away from the radio board and aerial, and recommends 100 µF on the 3.3 V rail or a separate 3.3 V regulator for the radios — [HoverClub project](https://github.com/HoverClub/AIS-receiver-WiFI-collisiion-prediction)

### Inferences
- Geometric limit for an antenna 2 m above the water (6.6 ft → 3.2 nm own horizon): against a ship antenna at 25–30 m (about 11–12 nm) the line-of-sight limit is about 14–15 nm; against a yacht masthead at 15 m (about 8.6 nm) about 12 nm; against a yacht pushpit antenna at 3 m (about 3.9 nm) about 7 nm. Sitting in a cockpit with the device at 1 m cuts own horizon to about 2.2 nm.
- Signal-level estimate with the plane-earth model (loss = 40·log d − 20·log(h1·h2)), valid at these distances over sea: a 2 W Class B yacht with a masthead antenna at 15 m delivers roughly –100 dBm to a 2 m high receiver with a –3 dBi rubber duck at 10 km (5.4 nm) and roughly –111 dBm at 20 km (10.8 nm). A 12.5 W Class A ship with a 30 m antenna delivers roughly –102 dBm at 26 km (14 nm). So large ships are horizon-limited, while yachts are sensitivity-limited at about 6–9 nm for a receiver with –105 to –108 dBm effective sensitivity.
- In the plane-earth regime range scales with the fourth root of the link budget, so 3.5 dB of splitter loss costs about 18% of range against weak targets (33% if free-space applied). Removing it would require one antenna per receiver, an LNA ahead of the splitter (which adds noise-floor and overload trade-offs), or a single channel-hopping receiver that loses messages instead (dAISy data: two channels receive about 40% more messages).
- Likely noise mechanisms inside a handheld: harmonics of the LCD SPI clock (40 or 80 MHz have harmonics at 160 MHz, 2 MHz from the AIS channels), the 40 MHz ESP32 crystal's fourth harmonic, backlight PWM, and broadband hash from buck/boost converters. Wi-Fi's 2.4 GHz carrier itself is far out of band (SX1276 blocking is above 70 dB at ≥1 MHz offset), so the issue is broadband digital noise coupling into an antenna that sits centimetres from the display. Desense of several dB up to 20 dB is plausible and must be measured as an RSSI noise-floor reading with display, Wi-Fi and charger toggled. A shield can over the radios does not help if the noise enters through the antenna.
- Design mitigations (standard practice, not specific to a source): linear post-regulation for the radio rail, a SAW or LC band-pass filter at 162 MHz, slew-rate limiting and spread of the LCD clock, antenna at the top end away from the display, and a ground-plane counterpoise sized for a quarter wave (about 46 cm at 162 MHz, which a 148 mm case cannot provide, so rubber-duck efficiency will be poor).

### Gaps
- No measured desense data for an ESP32-S3 with an SPI LCD next to a 162 MHz receiver was found.
- No measured field range for a handheld AIS receiver with a rubber duck at deck level was found; the range figures above are calculated.
- Rubber-duck gain at 162 MHz on a small handheld ground plane (I assumed –3 dBi) is unsourced.

---

## 4. Display brightness and sunlight readability; capacitive touch when wet; alternatives and prices

### Takeaway
Waveshare does not publish a brightness figure for the ESP32-S3-Touch-LCD-2.8, and a standard small IPS panel should be assumed not readable in direct sun; panels sold as sunlight readable are specified around 900–1000 cd/m² and cost about $18–21 at quantity 1 for the bare 2.8" module. Capacitive touch is documented to misread water as touches, so the encoder (or buttons) must be able to do everything.

### Cited Findings
- Waveshare ESP32-S3-Touch-LCD-2.8: 2.8" IPS, 240 × 320, ST7789 over SPI, 262K colours; 5-point capacitive touch over I2C (CST328 on V1, CST3530 on V2); ESP32-S3R8 with 16 MB flash and 8 MB PSRAM; QMI8658 IMU, PCF85063 RTC, PCM5101 audio DAC and speaker amplifier, TF slot, MX1.25 battery header with charge manager, ME6217C33 LDO (800 mA max). Brightness, viewing angle and power consumption are not listed — [Waveshare docs](https://docs.waveshare.com/ESP32-S3-Touch-LCD-2.8); [Waveshare product page](https://www.waveshare.com/esp32-s3-touch-lcd-2.8.htm)
- "V1 version has been discontinued. Shipments have switched to the V2 version as of June 5, 2026" — [Waveshare docs](https://docs.waveshare.com/ESP32-S3-Touch-LCD-2.8)
- For comparison, Waveshare publishes 620 cd/m² for a different board (ESP32-C5-LCD-2.73), showing that it lists brightness when it is a selling point — [Waveshare ESP32-C5-LCD-2.73](https://www.waveshare.com/ESP32-C5-LCD-2.73.htm)
- Sunlight-readable 2.8" IPS, 240 × 320, 1000 cd/m², SPI, ST7789VI: Orient Display AFY240320A0-2.8INTH at $18.97–20.17 (quantity 1, shown out of stock); a 900-nit version with capacitive touch panel also exists — [Orient Display](https://orientdisplay.com/store/afy240320a0-2-8inth/); [Orient Display 2.8" list](https://orientdisplay.com/diagonal-size/2-8/)
- Newhaven NHD-2.8-240320AF-CSXP-F sunlight-readable 2.8" IPS at $18.45 (quantity 1) — [Newhaven Display](https://www.newhavendisplay.com/nhd28240320afcsxpf-p-9634.html)
- Crystalfontz CFAF240320J0-028TN 2.8" IPS: $20.90 at 1, $17.53 at 1000 — [Crystalfontz](https://crystalfontz.com/product/cfaf240320j0028tn)
- Sharp memory LCD LS027B7DH01 (2.7", 400 × 240, monochrome reflective, no backlight): DigiKey $30.59 at 1, about $20.00 at 400; LCSC $17.72 at 1; Future $19.42 at 400+; LS027B7DH01A $17.22 at 400+ (Future); manufacturer lead time 28 weeks — [DigiKey LS027B7DH01](https://www.digikey.com/en/products/detail/sharp-microelectronics/LS027B7DH01/5054066); [LCSC C17492463](https://www.lcsc.com/product-detail/C17492463.html); [Future Electronics](https://www.futureelectronics.com/p/semiconductors--lcd-display-solutions--displays--active-matrix-tft-displays/ls027b7dh01-sharp-9121030)
- Water on capacitive sensors "can also create changes to the electric field and capacitance similar to the changes causes by the human body" — [TI TIDUE90, liquid influence on capacitive touch sensing](https://ti.com/document-viewer/lit/html/TIDUE90/liquid-influence-on-capacitive-touch-sensing-t5367504-4)
- A rugged-handheld maker says the touchscreen can tell small droplets from a finger but "it becomes more difficult as more water accumulates on the display", and recommends a reduced-sensitivity profile and hardware keys — [Juniper Systems support article](https://junipersys.com/support/article/11267)

### Inferences
- With no published figure, plan on the Waveshare panel being in the ordinary 250–450 cd/m² class: usable in shade or under a sprayhood, washed out in direct Canary Islands sun, and worse behind any added protective window with an air gap. This should be checked with a lux/luminance meter on the actual V2 board before committing.
- A reflective memory LCD is the technically best match for a cockpit device (readable in full sun, microamp-level static power, no backlight noise), at the cost of monochrome, a custom board (no cheap ESP32 dev board carries it), a 28-week lead time and $17–30 for the panel alone.
- Moving to a 1000-nit IPS roughly doubles to triples backlight power and means abandoning the all-in-one Waveshare board, which changes the BOM structure (see section 8).
- Salt spray leaves a conductive film when wet, which is worse than rain for capacitive touch. A UI that works fully from encoder plus one or two buttons, with touch as an optional extra (or disabled at sea), is the safe design.

### Gaps
- Actual luminance of the Waveshare 2.8" V2 panel is unknown (not published; no third-party measurement found).
- Prices for transflective colour TFTs and e-paper modules of this size were not collected.
- Volume (100/1000) prices for the 1000-nit panels were not found apart from Crystalfontz.

---

## 5. Waterproofing: printed PETG, encoder shaft, USB-C and SMA openings; known fixes

### Takeaway
The enclosure concept as specified (FDM PETG, unsealed PEC11R shaft, open USB-C and SMA) is splash-vulnerable at four points and heat-vulnerable in the sun; each has a known fix, but the fixes add roughly €5–40 per unit depending on how far towards real IP67 the product goes.

### Cited Findings
- FDM watertightness depends mainly on print settings; Prusa recommends four perimeters and 60%+ infill, and warns "when it comes to lids, covers and moving parts, there is a high chance of failure"; thin walls make epoxy coatings crack — [Prusa blog, watertight 3D printing part 2](https://blog.prusa3d.com/watertight-3d-printing-part-2_53638/)
- Thicker walls reduce porosity; higher nozzle temperature improves layer adhesion and reduces inter-layer gaps; sanding then epoxy coating is the common sealing method — [Xometry, 3D printing water resistance](https://xometry.eu/en/3d-printing-water-resistance/); [All3DP, waterproof 3D prints](https://all3dp.com/2/waterproof-3d-print-pla/)
- PETG glass transition about 75–80 °C versus ASA about 100–105 °C; ASA has inherent UV resistance while PETG yellows and embrittles over time (single filament-vendor source) — [QIDI, ASA vs PETG in direct sunlight](https://qidi3d.com/blogs/print-lab/asa-vs-petg-filament-direct-sunlight)
- IP-rated rotary encoders exist but cost far more than open ones: Newark's IP68 rotary encoder filter shows about $26 to $178 per unit, while open encoders with switch on LCSC are about $0.80–1.80 — [Newark IP68 rotary encoders](https://www.newark.com/c/sensors-transducers/sensors/motion-sensors-position-sensors/rotary-encoders?ip-rating=ip68); [LCSC SM Switch SDCR-10S datasheet listing](https://www.lcsc.com/datasheet/lcsc_datasheet_2110270130_SM-Switch-SDCR-10S_C2689158.pdf)
- AS5600 magnetic angle sensor (contactless, can read a magnet through a closed wall): LCSC AS5600-ASOT $1.05 at 1, $0.71 at 100, $0.65 at 1000; one LCSC snapshot marks it not recommended for new designs — [LCSC C499458](https://www.lcsc.com/product-detail/C499458.html)
- IP67 USB-C receptacles: Kycon KUSB67X $5.85 at 1 (DigiKey), about £2.22 at 2,400; GCT USB4715-GF-A shown at $1.26 on one DigiKey page and $12.89 on another (conflicting snapshots) — [DigiKey Kycon KUSB67X](https://www.digikey.co.uk/en/products/detail/kycon-inc/KUSB67X-SMT-CS-B30TR/17884499); [DigiKey GCT IP67 USB-C highlight](https://www.digikey.hk/en/product-highlight/g/gct/usb-type-c-connectors-for-ip67-charging)
- IP67 SMA bulkhead jack to U.FL cable assembly, Amphenol RF 336319-12-0250: $31.21 at quantity 1 — [DigiKey](https://www.digikey.com.br/en/products/detail/amphenol-rf/336319-12-0250/5418025)
- MAIANA reports conformal coating with silicone spray "has no appreciable detuning effect on the GNSS" and uses a high-UV PVC case — [MAIANA GitHub](https://github.com/peterantypas/maiana); [OpenMarine shop](https://shop.openmarine.net/home/15-maiana-ais-base-kit.html)
- MJF/SLS nylon parts reach roughly 80–95% of injection-moulded PA12 strength; JLC3DP suggests 1.5–2.5 mm enclosure walls — [enhancepd](https://enhancepd.com/?p=40939); [JLC3DP MJF for production parts](https://jlc3dp.com/blog/mjf-for-production-parts)

### Inferences
- A dark PETG case left on a cockpit seat in summer sun can approach PETG's softening range, so warping of the gasket land (and loss of seal) is a realistic failure; ASA, MJF PA12 or injection-moulded ASA/PC are the usual answers. No source gave measured in-sun case temperatures.
- The Bourns PEC11R is a general-purpose open-frame encoder; I did not find an IP rating for it, so the shaft is a direct water path onto the PCB. Options, cheapest first: (a) a silicone shaft boot or O-ring on the bushing (splash-proof only), (b) a knob with an embedded diametric magnet turning outside a closed wall with an AS5600 inside (about €1 sensor plus magnet, no penetration at all; push function then needs a separate sealed tact switch or a magnetic detent), (c) a sealed IP67/68 encoder at $26+.
- Wireless (Qi) charging or magnetic pogo pins remove the USB-C opening; otherwise an IP67 receptacle with a gasket or a tethered silicone plug is needed. Note that IP67 USB-C connectors are sealed only when the surrounding housing seal is designed for them.
- A standard SMA bulkhead with an O-ring under the flange and a rubber-duck antenna with a base seal is splash-tight when the antenna is fitted; the open centre of an SMA jack is not waterproof without the antenna attached.
- A pragmatic path for the first 100 units is to put the electronics in an off-the-shelf IP67 polycarbonate enclosure with a clear lid or to add a compressed silicone cord gasket and conformal coating, and to sell it as "splash resistant" rather than IP67 unless a sample passes an immersion test.

### Gaps
- No price was collected for off-the-shelf IP67 handheld enclosures of about 90 × 148 × 42 mm, gaskets, O-rings, conformal coating or shaft boots.
- No independent UV/heat ageing data for PETG enclosures was found; the ASA comparison is from one vendor blog.
- PEC11R ingress rating was not checked against the Bourns datasheet itself.

---

## 6. Expected battery life from a 5000 mAh 21700

### Takeaway
No measured consumption figure exists for this board, so battery life can only be estimated: roughly 12–18 hours with display and Wi-Fi on continuously, and around 25–35 hours with Wi-Fi off and the backlight dimmed. This is an inference to be replaced by a bench measurement.

### Cited Findings
- Radio receive current: SX1276 12.0 mA in Bands 2&3; RFM98PW module 13 mA typ, 15 mA max — [SX1276 datasheet](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf); [RFM98PW datasheet](https://robu.in/wp-content/uploads/2022/01/RFM95PW_RFM98PW-REV1.1.pdf)
- Si4463 receive current about 10.9 mA; the ESP32 + Si4463 project reports under 13 mA per radio in RX — [LCSC C430223](https://www.lcsc.com/product-detail/C430223.html); [HoverClub project](https://github.com/HoverClub/AIS-receiver-WiFI-collisiion-prediction)
- The Waveshare board's 3.3 V LDO is rated 800 mA maximum; Waveshare publishes no consumption figures — [Waveshare docs](https://docs.waveshare.com/ESP32-S3-Touch-LCD-2.8)
- Reference: MAIANA (two radios + GNSS + STM32) draws about 45 mA from 12 V in receive, i.e. about 0.54 W — [MAIANA GitHub](https://github.com/peterantypas/maiana)
- Protected 21700 cells are sold at 5000 mAh nominal (Keeppower, XTAR, 10 A rated) — [NKON Keeppower 21700 5000 mAh protected](https://www.nkon.nl/en/keeppower-21700-5000mah-10a-protected-li-ion-battery.html)

### Inferences
- Load estimate at 3.3 V (typical values from memory of Espressif and module datasheets, to be verified): ESP32-S3 with Wi-Fi associated or in AP mode 80–130 mA average; 2.8" backlight at full brightness 60–100 mA; GNSS module about 25 mA; two radios about 26 mA; second ESP32-S3-Zero 30–50 mA; audio amplifier and other board peripherals 5–15 mA. Total about 230–350 mA, i.e. 0.75–1.15 W.
- Energy: 5000 mAh × 3.6 V ≈ 18 Wh nominal; with LDO/boost losses and protection cut-off use about 14–15 Wh. That gives about 12–18 h at full load. With Wi-Fi off, backlight at 30% and no second MCU (about 120–160 mA) the result is about 25–35 h.
- The on-board linear LDO wastes roughly 10–20% of battery energy (drop from about 3.7 V to 3.3 V). The RFM98PW's 5 V requirement adds a boost converter and further loss; Si4463 modules avoid it.
- A 1000-nit backlight would cut display-on runtime by a third or more.
- Charging: the charge current of the Waveshare board's charger is not published; typical dev-board chargers deliver 0.5–1 A, which means 5–10 hours for a 5000 mAh cell.

### Gaps
- Measured current of the Waveshare ESP32-S3-Touch-LCD-2.8 (backlight, Wi-Fi) was not found; ESP32-S3 datasheet current tables could not be retrieved in this session.
- Charger IC and charge current on the Waveshare board are unknown.

---

## 7. Link: ADM3055E, power from the backbone, ESP32-C3 TWAI, libraries, certification, connectors

### Takeaway
An ESP32-C3 with its TWAI controller in listen-only mode and the open-source NMEA2000 library is a workable, well-trodden design; the ADM3055E works electrically but is an expensive and awkward choice for a device powered only from the backbone, where a plain CAN transceiver is accepted practice. An uncertified device can be found on the market but may not use the NMEA 2000 name or logo as a claim; the wording used by others is "compatible", which NMEA-certified vendors criticise.

### Cited Findings
- ADM3055E: 5 kV rms signal- and power-isolated CAN FD transceiver, supply 4.5–5.5 V, up to 12 Mbps, SOIC-20, status "production" — [Analog Devices ADM3055E](https://www.analog.com/en/products/adm3055e.html); [LCSC C658105](https://www.lcsc.com/product-detail/C658105.html)
- NMEA 2000 devices must operate from 9 to 16 V DC; network load is expressed as LEN where 1 LEN = 50 mA, rounded up; devices needing more than 1 A (20 LEN) must use a separate, isolated supply; maximum drop cable length 6 m — [Maretron knowledge base on LEN](https://www.maretron.com/wp-content/phpkbv95/print.php?id=464); [Garmin NMEA 2000 glossary](https://www8.garmin.com/manuals/webhelp/GUID-1415AAD0-FE63-42A6-8F8D-DB713D616122/EN-US/GUID-9C47C97C-88A2-4EC6-9846-9B6937C3ACA7.html)
- Hat Labs' guidance: a board "powered via the NMEA 2000 network, no external connections" is OK; a network-powered board with a galvanic connection to other equipment is not, unless that connection is isolated — [Hat Labs, powering devices through the NMEA 2000 network](https://docs.hatlabs.fi/nmea2000/powering_devices/)
- ESP32-C3 TWAI has a listen-only mode: "This mode will prevent the TWAI controller from influencing the bus"; it does not transmit or acknowledge and is suited to bus monitoring — [ESP-IDF TWAI documentation for ESP32-C3](https://docs.espressif.com/projects/esp-idf/en/v5.0.4/esp32c3/api-reference/peripherals/twai.html)
- ttlappalainen's NMEA2000_esp32 is the ESP32 wrapper for the NMEA2000 library; a TWAI-based fork exists because "the original library was not supported by newer ESP32 C3" — [ttlappalainen/NMEA2000_esp32](https://github.com/ttlappalainen/NMEA2000_esp32); [mosvov/NMEA2000_esp32_c3](https://github.com/mosvov/NMEA2000_esp32_c3)
- NMEA: "any device providing a NMEA 2000 interface must pass the self-certification test before that product may claim that it offers NMEA 2000" — [NMEA 2000 page](https://web.nmea.org/External/WCPages/WCWebContent/webcontentpage.aspx?ContentID=391)
- "NMEA 2000" is a registered trademark; devices that are not certified may not legally use the trademark in their advertising — [Wikipedia, NMEA 2000](https://en.wikipedia.org/wiki/NMEA_2000)
- Actisense: "All products that read and or transmit NMEA 2000 information must be certified by NMEA"; phrases such as "NMEA 2000 compatible" or "works with NMEA 2000" are "often used to sidestep the truth: they are not certified" — [Actisense, certified vs compatible](https://actisense.com/news/certified-vs-compatible-nmea-2000-devices/)
- Cost indications: NMEA manufacturer membership level 1 (1–10 employees) $825 per year — [NMEA member benefits](https://www.nmea.org/member-benefits-c.html); a 2012 Panbo estimate put joining NMEA, buying the documentation and certifying a first product at about $6,000 — [Panbo, the N2K WiFi gateway issue](https://panbo.com/the-n2k-wifi-gateway-issue-is-nmea-stifling-innovation/)
- Connector and cable retail prices: Maretron Micro-C T-connector €29.75 (raymarine.ee); Actisense A2K-T-MFF £24.97; used Maretron tee about €12.05 on eBay — [raymarine.ee](https://raymarine.ee/en/product/nmea-2000-t-connector/); [Actisense](https://actisense.com/?p=2665); [eBay.de](https://www.ebay.de/itm/406054491304)
- 1 m drop cables: generic on eBay about €16.93; Digital Yacht €32.95 (sale) to €38.95; Maretron €36.00 — [eBay.de marine4parts](https://www.ebay.de/itm/155113482783); [stock4less](https://stock4less.com/en-eu/products/digital-yacht-nmea-2000-1m-drop-cable-zdign21m); [raymarine.ee](https://raymarine.ee/en/product/nmea2000-micro-c-cable-1m/)
- Field-attachable Micro-C male plug (Amphenol LTW): NZ$34.32 and A$31.91 ex-GST at DigiKey; a 2019 forum post mentions generic field-termination connectors at $10 each — [DigiKey NZ](https://www.digikey.co.nz/en/products/detail/amphenol-ltw/HPC-05BMMB-SL7001/20371862); [Sailboatowners forum](https://forums.sailboatowners.com/threads/nmea2000-micro-c-connector-prices.1249937905/)
- B&G Micro-C backbone starter kit (3 tees, 2 terminators and cables) €90.00 ex-VAT — [B&G](https://www.bandg.com/en-eu/bg/type/spares-and-accessories/cables-and-connectors/micro-c-backbone-kit)

### Inferences
- ADM3055E fit: it is powered with 5 V on the logic side and generates the isolated bus-side supply itself. In Link the only power source is the bus side (NET-S 12 V), so using it means a 12 V→5 V converter referenced to the bus, then an isolation barrier that separates the MCU from the very supply that feeds it. Isolation buys nothing when the device has no other galvanic connection (Wi-Fi only), which is the case Hat Labs lists as acceptable. A non-isolated 3.3 V CAN transceiver (SN65HVD23x or TJA1051T/3 class) plus a wide-input buck regulator and input protection (reverse polarity, TVS for load dump) is the conventional and far cheaper design. Keep the ADM3055E only if a USB data port that can be plugged into a grounded laptop while on the bus is planned; even then the isolated domain must be arranged around the real power source.
- Current draw: an ESP32-C3 with Wi-Fi active averages roughly 80–100 mA at 3.3 V with peaks above 300 mA; through an 85%-efficient buck from 12 V that is about 30–40 mA average, so LEN 1 is plausible on average but transmit peaks must be buffered with bulk capacitance, and the LEN should be declared as 2 if peaks cannot be kept under 50 mA at 9 V.
- Listen-only means no address claim, no product information PGN and no ACKs. This is electrically the least intrusive option and works on any bus that has at least two other active nodes, but the device will not appear in device lists on chartplotters, and it cannot request PGNs that are only sent on demand.
- Selling uncertified: no source found states that sale is illegal; the restrictions found concern claiming or advertising NMEA 2000 conformity and using the trademark. Existing small vendors and open-hardware boards sell with "compatible" wording. This is a trademark and reputation question (and a support risk if a customer's network misbehaves), not a radio-law question; it deserves a short legal check before launch. A listen-only device has the weakest risk profile because it cannot disturb the bus.
- The product should end in a moulded Micro-C male pigtail or a panel connector so the customer needs only a tee (about €25–30 retail, or the generic equivalents) and no cutting of cables.

### Gaps
- I could not confirm from the NMEA 2000 standard text itself (it is paywalled) whether isolation is mandatory for network-powered nodes; the statement rests on vendor guidance.
- Current NMEA certification fees, the price of the standard and of the certification tool were not found (figures above are 2012 or undated).
- No OEM/wholesale price for Micro-C pigtails or tees (AliExpress, Amphenol LTW in volume) was collected.
- Prices for non-isolated CAN transceivers and wide-input buck regulators were not collected.

---

## 8. Current prices per part at quantity 1, 100 and 1000, and realistic totals for Pocket and Link

### Takeaway
At quantity 1 the Pocket as specified costs about €105–145 in parts with a self-printed case (up to about €200 with IP67 connectors and a service-printed nylon case), about €90–100 per unit at 100 with a self-printed case, and about €85–120 at 1000 including a share of mould tooling, while it is built from development boards. €75 is not realistic for this architecture; it becomes borderline at 100 units only after dropping the second MCU and swapping to Si4463 modules, and comfortable only with a custom single board at about 1000 units, before enclosure tooling. Link costs about €38–74 in parts at quantity 1 without the tee (the NMEA 2000 connector is the largest single item) and can fall to roughly €11–25 at 100–1000 with a non-isolated transceiver.

### Cited Findings
Main boards
- Waveshare ESP32-S3-Touch-LCD-2.8 (SKU 27690, with touch): $25.99; page range $19.99–25.99 where the lower figure is the no-touch ESP32-S3-LCD-2.8 (SKU 30223); no volume tiers published ("Discount for Large Quantity" badge only) — [Waveshare product page](https://www.waveshare.com/esp32-s3-touch-lcd-2.8.htm)
- Waveshare ESP32-S3-Zero: $5.49–7.99 depending on memory and header options; ESP32-C3-Zero: $3.49–4.49; no tiers published — [Waveshare ESP32-S3-Zero](https://www.waveshare.com/product/esp32-s3-zero.htm); [Waveshare MCU tools list](https://www.waveshare.com/product/mcu-tools.htm?dir=asc&p=2)
- ESP32-C3-MINI-1-H4 module: $2.97 at 1, $2.15 at 1,300+ (LCSC C2934569); -H4X $2.93 at 1, $2.09 at 1,300+ (JLCPCB parts) — [LCSC C2934569](https://www.lcsc.com/product-image/C2934569.html); [JLCPCB C41349510](https://jlcpcb.com/partdetail/ESP32-C3-MINI-1-H4X/C41349510)

Radios
- RFM98PW-169S2: TME €11.36 (from 3 pcs), €9.78 (from 10 pcs); TME US site $13.10 at 1, $12.21 at 3, $10.51 at 10; 44 in stock; no 100/1000 tier shown — [TME EU](https://www.tme.eu/gb/details/rfm98pw-169s2/rf-modules/hope-microelectronics/); [TME US](https://www.tme.com/us/en-us/details/rfm98pw-169s2/rf-modules/hope-microelectronics/). Electrokit Sweden 139 SEK including 25% VAT — [Electrokit](https://www.electrokit.com/en/rfm98pw-169s2-169mhz-transceiver)
- RFM26W-433S2 (Si4463, 433 MHz matching): TME €4.43 at 1, €4.23 at 5, €3.66 at 25, €2.89 at 80 — [TME](https://www.tme.eu/gb/details/rfm26w-433s2/rf-modules/hope-microelectronics/)
- NiceRF RF4463PRO: $4.90 at 1, $4.78 at 10 (915 MHz variant, LCSC C3001528); RF4463PRO-470 $6.21 at 1; RF4463F30-433 (1 W) $9.78 at 1, $9.53 at 10; the 150 MHz variants are "~$6 ea" on AliExpress per the ESP32 AIS project author — [LCSC C3001528](https://www.lcsc.com/product-image/C3001528.html); [LCSC RF4463F30-433](https://www.lcsc.com/product-detail/C5356658.html); [HoverClub project](https://github.com/HoverClub/AIS-receiver-WiFI-collisiion-prediction)
- Bare Si4463-C2A-GM: RS Sweden 368.26 SEK ex-VAT for a pack of five (about 73.7 SEK each) — [RS Sweden](https://se.rs-online.com/web/p/rf-ics/8659868)

GNSS, encoder, battery, antenna, splitter
- ATGM336H-5N31 (LCSC C90770): about $3.21 at 1, $1.946 at 1,000; -5N71: $3.24 at 1, $1.97 at 1,000 — [LCSC C90770](https://www.lcsc.com/product-image/C90770.html); [LCSC C2940946](https://www.lcsc.com/product-image/C2940946.html)
- Bourns PEC11R-4215F-S0024 (LCSC C143790): $2.61 at 1, $2.20 at 10, $1.57–1.68 at 100, $1.40–1.51 at 1,000 (snapshots differ); TME $2.10 at 1, $1.73 at 10 — [LCSC C143790](https://www.lcsc.com/product-detail/C143790.html); [TME](https://www.tme.com/il/en/details/pec11r-4215f-s0024/incremental-type-encoders/bourns/)
- Keeppower 21700 5000 mAh protected, 10 A: €9.75 / €8.06 (two prices shown, presumably with and without VAT), 10+ €9.45 / €7.81; page dated 16-05-2025 — [NKON](https://www.nkon.nl/en/keeppower-21700-5000mah-10a-protected-li-ion-battery.html). Nitecore NL2150 5000 mAh €17.34–23.59 — [Knives and Tools](https://knivesandtools.com/en/pt/-nitecore-nl2150-21700-li-ion-battery-5000-mah-XX-41299.htm)
- 136–174 MHz rubber duck antennas: Pasternack PEANRBD1035 (2 dBi, SMA female) $14.19 at 1–24; L-com LCANRBD1035 $14.79 at 1–24; L-com SMA-male versions LCANRBD1025/1019 exist (price not shown) — [Pasternack](https://www.pasternack.com/2-dbi-rubber-duck-antenna-136-174-mhz-sma-female-connector-peanrbd1035-p.aspx); [L-com](https://www.l-com.com/136-174-mhz-rubber-duck-antenna-2-dbi-gain-sma-female-connector-vertical-polarization-lcanrbd1035); [L-com LCANRBD1025](https://www.l-com.com/136-174-mhz-rubber-duck-antenna-2.15-dbi-gain-sma-male-connector-vertical-polarization-lcanrbd1025). Generic NA-771-type 144/430 MHz whip with SMA male €4.26 on eBay.de (amateur dual-band, not tuned for 162 MHz) — [eBay.de](https://www.ebay.de/itm/395846262466)
- Splitters: Mini-Circuits ZFSC-2-1+ (SMA, 5–500 MHz) $79.60 at 1, $63.34 at 10; surface-mount ADP-2-1W+ £15.00 at 1 (DigiKey UK), $7.65 on Octopart (quantity not stated); ADP-2-1+ $11.08 at 1 (LCSC) — [DigiKey ZFSC-2-1](https://www.digikey.co.uk/en/products/detail/mini-circuits/ZFSC-2-1/21727684); [DigiKey ADP-2-1W](https://www.digikey.co.uk/en/products/detail/mini-circuits/ADP-2-1W/13680589); [Octopart ADP-2-1W+](https://octopart.com/part/mini-circuits/ADP-2-1W+); [LCSC ADP-2-1+](https://www.lcsc.com/product-detail/C2683460.html)

Link parts
- ADM3055EBRIZ: DigiKey $17.08 at 1, $13.55 at 10, $12.49 at 31 (567 in stock; another DigiKey page shows a 39-week lead time); DigiKey UK £12.40 at 1; LCSC ADM3055EBRIZ-RL $9.25–9.59 at 1 and $6.10–6.33 at 100+ in two snapshots, $17.47 at 1 in a third; Element14 Malaysia RM62.77 at 1, RM39.91 at 527+ (back-order) — [DigiKey](https://www.digikey.co.uk/en/products/detail/analog-devices-inc/ADM3055EBRIZ/9607400); [LCSC C658105](https://www.lcsc.com/product-detail/C658105.html); [element14](https://my.element14.com/analog-devices/adm3055ebriz/transceiver-12mbps-1tx-rx-5v-soic/dp/4031578)
- NMEA 2000 tee, drop cable and field connector prices: see section 7.

PCB, assembly, enclosure
- JLCPCB assembly setup fee: $8 (Economic PCBA, single-sided placement only) or $25 single-side / $50 double-side (Standard PCBA); FR4 prices were adjusted on 26 June 2026 and again in August 2026; the only worked 4-layer example found is from March 2024 (100 × 100 mm, 100 pieces: $70.60 boards, $106.30 total charge) — [JLCPCB assembly price help](https://jlcpcb.com/help/article/40-pcb-assembly-price); [JLCPCB price adjustment August 2026](https://jlcpcb.com/news/jlcpcb-fr4-pcb-price-adjustment-august2026); [JLCPCB 4-layer discount post](https://jlcpcb.com/blog/special-discount-on-quality-4-layers-pcbs)
- JLC3DP MJF PA12: $0.275/g (reduced from $0.35/g) in a December 2025 price table; PA12-HP nylon "starting price $1.00", 72 h build, updated 30 July 2026 — [JLC3DP pricing blog](https://jlc3dp.com/blog/drastic-material-price-cuts-and-adjusted-post-processing-service-fees); [JLC3DP PA12 HP Nylon](https://jlc3dp.com/help/article/pa12-hp-nylon)
- Worked examples from a product-development vendor blog: a 42 g ABS housing costs $0.62 per part from a $26,000 two-cavity steel tool, or $0.85 from an $8,000 aluminium bridge tool, versus about $22 per part in MJF nylon at quantity 100; a 180 g enclosure costs $68 printed at quantity 100 versus $1.15 moulded with a $38,000 tool; MJF price falls only about 25% from 100 to 1,000 units — [enhancepd](https://enhancepd.com/?p=40939)
- Xometry: tooling for a mid-level order of about 1,000–2,000 small parts can cost up to $10,000 — [Xometry injection molding cost](https://www.xometry.com/resources/injection-molding/injection-molding-cost/)
- Sealed connectors, AS5600 and sunlight-readable displays: see sections 4 and 5.

Import into the Canary Islands
- Imports with a total value of €150 or less need no DUA and pay no IGIC (except alcohol, perfume, tobacco); above €150 IGIC applies (7% general rate) — [Gobierno de Canarias, Modelo 040](https://www3.gobiernodecanarias.org/tributos/atc/w/modelo-040-1); [OMIC Las Palmas guide (PDF)](https://www.laspalmasgc.es/export/sites/laspalmasgc/.galleries/documentos-omic/Impuestos-compras-online_con-sello.pdf)
- Since 1 July 2026 an EU customs duty of €3 per product category applies to non-EU parcels up to €150, also in the Canaries, while the IGIC exemption continues — [Correos](https://www.correos.es/es/es/atencion-al-cliente/informacion-aduanera/arancel-para-envios-de-bajo-valor-en-la-ue); [Diario de Avisos](https://diariodeavisos.elespanol.com/canariasenred/paquetes-tasa-3-euros-ue-temu-shein-aliexpress-julio-2026/)
- A November 2026 press report mentions an additional €2 customs handling charge per parcel — [Diario de Avisos](https://diariodeavisos.elespanol.com/canariasenred/entro-en-vigor-hoy-lo-que-pagas-de-mas-ahora-por-cada-paquete-de-shein-y-temu/)

### Inferences
All totals below are my arithmetic on the cited prices at 1 EUR = 1.07 USD. Items marked (est.) have no sourced price and are engineering estimates.

Pocket, as specified (Waveshare touch board + S3-Zero + 2 × RFM98PW-169S2)

| Item | Qty 1 (EUR) | Qty 100 (EUR) | Qty 1000 (EUR) | Basis |
|---|---|---|---|---|
| Waveshare ESP32-S3-Touch-LCD-2.8 | 24.3 | 24.3 | 24.3 | list $25.99; no volume tier published |
| Waveshare ESP32-S3-Zero | 5.1–7.5 | 5.1 | 5.1 | list $5.49–7.99; no tier |
| 2 × RFM98PW-169S2 | 24.5 | 19.6 | 19.6 | $13.10 at 1; €9.78 at 10+; no higher tier found |
| ATGM336H-5N31 | 3.0 | 2.4 (est.) | 1.8 | LCSC $3.21 / $1.946 |
| GNSS antenna | 2–4 (est.) | 1.5 (est.) | 1 (est.) | not sourced |
| PEC11R encoder | 2.4 | 1.5 | 1.35 | LCSC |
| Knob | 1 (est.) | 0.5 (est.) | 0.3 (est.) | not sourced |
| Protected 21700 5000 mAh | 8.1 | 7.8 | 7.8 | NKON ex-VAT, May 2025 page |
| 162 MHz rubber duck antenna | 13.3 (4.3 generic) | 8 (est.) | 5 (est.) | L-com/Pasternack $14.19–14.79; OEM price not sourced |
| Splitter | 7.1–14 | 0.5 (est., lumped Wilkinson) or 7 | 0.5 (est.) | ADP-2-1W+ $7.65 to £15 |
| SMA bulkhead + RG316 pigtail | 2–3 (est.) or 29 (IP67 Amphenol) | 2 (est.) | 1.5 (est.) | Amphenol $31.21; generic not sourced |
| RF carrier PCB, 4-layer, assembled, with shield can | 12–20 (est.) | 4–6 (est.) | 2.5–4 (est.) | JLCPCB setup $25–50 spread over 5 prototypes; no quote obtained |
| 5 V boost for RFM98PW, battery holder, wiring | 4–6 (est.) | 3 (est.) | 2.5 (est.) | not sourced |
| IP67 USB-C receptacle | 1.2–5.5 | 3 (est.) | 2.4 | GCT $1.26 (conflicting), Kycon $5.85; £2.22 at 2,400 |
| Enclosure | 3 (est., own FDM, about 120 g filament) or 24–30 (MJF, about 95–118 g at $0.275/g) | 3 (own FDM) or 25–60 (MJF service) | 8.5–37 tooling share + about 1–2 per part (moulded) | JLC3DP per-gram price; enhancepd tooling $8k–38k |
| Gasket, window, screws, coating | 3–5 (est.) | 2.5 (est.) | 2 (est.) | not sourced |
| Total, self-printed case | about 105–145 | about 90–100 | n/a (own printing does not scale) | |
| Total, service-made case | about 130–200 | about 110–150 | about 85–120 including tooling share | |

- Verdict on €75: not realistic for the specified architecture at any quantity found, because three purchased boards/modules alone (Waveshare display board, S3-Zero, two RFM98PW) cost €49–56 before antenna, battery, splitter, carrier PCB, connectors and case. Shipping, the €3 per category duty on small parcels or 7% IGIC on consolidated orders above €150, and failed prototype spins come on top.
- A cost-reduced Pocket (my estimate, low confidence): drop the S3-Zero (−€5), replace 2 × RFM98PW with 2 × Si4463 150–170 MHz modules at about €4.5–5.6 each (−€10 to −€15 and no boost converter), use a lumped-element Wilkinson on the carrier PCB (−€6), keep the Waveshare board. That gives roughly €80–110 at quantity 1 and €72–83 at 100 with a self-printed case, which is where the €75 target becomes borderline, but with a display that is not sunlight readable and a case that is not sealed.
- A sunlight-readable, sealed Pocket moves the other way: a 1000-nit 2.8" IPS module at about €17–19.5 replaces part of a €24 all-in-one board but then needs a custom ESP32-S3 main board; add IP67 connectors and a moulded or nylon case, and parts cost is plausibly €90–130 at 100 units. No quote backs this figure.
- At 1000 units a fully custom design (one PCB with ESP32-S3 module, two Si4463 ICs with TCXO, GNSS, bare LCD) could plausibly reach €45–65 in electronics, but that requires RF design, EMC work and tooling whose non-recurring cost (several thousand to tens of thousands of euros) dominates at that volume.

Link (ESP32-C3 + CAN transceiver, powered from the backbone)

| Item | Qty 1 (EUR) | Qty 100 (EUR) | Qty 1000 (EUR) | Basis |
|---|---|---|---|---|
| ESP32-C3 board or module | 3.3–4.2 (C3-Zero) | 2.6 (est., module) | 2.0 | Waveshare $3.49–4.49; LCSC $2.97 → $2.15 at 1,300+ |
| ADM3055E | 8.6–16.0 | 5.7–5.9 | 5.7 or lower (not found) | LCSC $9.25 / DigiKey $17.08; LCSC $6.10–6.33 at 100+ |
| (alternative: non-isolated transceiver) | 0.5–1.5 (est.) | 0.5 (est.) | 0.4 (est.) | not sourced |
| 12 V→3.3/5 V buck, protection, passives | 2–3 (est.) | 1.5 (est.) | 1.2 (est.) | not sourced |
| PCB + assembly | 5–10 (est.) | 2–3 (est.) | 1.5–2 (est.) | setup fee spread; no quote |
| Micro-C connection (field plug or 1 m drop cable) | 16.9–36 | 8–15 (est., OEM) | 5–10 (est., OEM) | eBay €16.93; Digital Yacht €32.95; Maretron €36 |
| Small potted or printed case | 2–5 (est.) | 2 (est.) | 1 (est.) | not sourced |
| Total with ADM3055E, without tee | about 38–74 | about 22–30 | about 17–22 | |
| Total with plain transceiver, without tee | about 30–60 | about 17–24 | about 11–17 | |
| Tee, if bundled | +25–30 retail | +10–15 (est.) | +6–10 (est.) | Maretron €29.75; Actisense £24.97 |

- For Link the connector and cable cost more than all the electronics; sourcing an OEM Micro-C pigtail is the main cost lever, and the isolated transceiver is the second.
- For a Canary Islands builder, keeping each supplier order at or below €150 avoids IGIC and DUA paperwork but now attracts the €3 per category duty on non-EU parcels; consolidated production orders above €150 pay 7% IGIC plus the carrier's customs handling fee. Lithium cells are dangerous goods for air freight, so battery sourcing to the islands may be slower or costlier than the NKON list price suggests.

### Gaps
- No live instant quote was obtained from JLCPCB or PCBWay for the 4-layer RF carrier or for the Link board; all PCB/assembly figures are estimates built from published setup fees.
- No 100- or 1000-piece prices were found for the Waveshare boards, RFM98PW-169S2, N540AS-169M, the 150 MHz Si4463 modules, rubber-duck antennas, SMA pigtails, battery holders or Micro-C pigtails; AliExpress listings could not be read by the tools used.
- The NKON battery price page is dated May 2025; whether NKON or similar EU shops ship lithium cells to the Canary Islands, and at what cost, was not checked.
- Shipping costs from Waveshare, LCSC, TME, DigiKey and Mouser to the Canary Islands and the carriers' DUA handling fees were not collected.
- GBP, SEK, NZD and AUD prices are reported in their original currency because no exchange rate for them was sourced.
- Regulatory cost for selling in the EU (CE marking under the Radio Equipment Directive for a product containing receivers and Wi-Fi, battery transport tests) was outside the stated questions and was not researched, but it is a real cost on top of the parts.
