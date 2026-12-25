# PCB variant — sourced part facts

Read on 2026-12-25 from the documents linked below. "Calc" = my arithmetic from a sourced formula.
"NOT CONFIRMED" = I could not read it in a source. Prices are what jlcpcb.com showed on 2026-12-25
(not logged in, USD, site default destination United States).

## 1. TI TPS61023 boost converter

Source: datasheet SLVSF14B (Sept 2019, rev. Aug 2020), https://www.ti.com/lit/ds/symlink/tps61023.pdf

| Fact | Value | Where |
|---|---|---|
| Input range | 0.5–5.5 V; needs ≥1.8 V to start (UVLO rising 1.7 typ / 1.8 max) | p.1; §6.5 p.5; §7.3.1 |
| Output setting range | 2.2–5.5 V; OVP 5.5 min / 5.7 typ / 6.0 max | §6.3 p.4; §6.5 |
| Switch current limit (valley) | 2.7 A min / 3.7 A typ (VIN 3.6 V, VOUT 5 V) | §6.5 "ILIM_SW" |
| FB reference | 595 mV typ (580–610) in PWM; 601 mV typ in PFM | §6.5 "VREF" |
| Shutdown disconnect | Yes: "True disconnection between input and output during shutdown"; shutdown current 0.1 µA typ | p.1 Features; §7.3.2 |
| EN thresholds | high: ≥1.2 V guaranteed (VEN_H max 1.2 V); low: 0.35 min / 0.42 typ / 0.45 max → ≤0.35 V is off | §6.5 "Logic interface" |
| Inductor | 1 µH nominal (effective 0.37–2.9 µH). Examples: XEL4030-102ME, 74438357010, HBME042A-1R0MS (all 1 µH, Isat ≥7 A) | §6.3; Table 8-2 p.14 |
| Capacitors, Li-ion → 5 V | CIN 10 µF; COUT 2 × 22 µF (effective COUT must be 4–1000 µF, CIN ≥1 µF) | Fig. 8-1 p.12; §6.3 |
| Package | SOT563 (DRL), 6 pins, 1.2 × 1.6 mm. Orderable: TPS61023DRLR. 1 MHz switching; pass-through when VIN > VOUT | p.1 |

Pinout (Fig. 5-1 top view, p.3): 1 FB, 2 EN, 3 VIN on one side; 4 GND, 5 SW, 6 VOUT on the other
(6 VOUT is opposite 1 FB, 4 GND opposite 3 VIN).

Divider (Eq. 4, p.13): R1 = (VOUT / VREF − 1) × R2, R1 from VOUT to FB, R2 from FB to GND.
Datasheet asks for R2 < 300 kΩ. Datasheet 5 V example: R1 732 k, R2 100 k.

For about 5.2 V (calc, VREF 595 mV; range in brackets is VREF 580–610 mV):
- R1 232 k (E96) + R2 30 k → 5.196 V (5.07–5.33)
- R1 768 k (E96) + R2 100 k → 5.165 V (5.03–5.30)
- R1 300 k + R2 39 k (both E24) → 5.172 V (5.04–5.30). All three stay below the 5.5 V OVP minimum.

Max output current at 3.0 V in / 5 V out:
- Datasheet statement: "can output 5 V and 1.5 A from a single-cell Li-ion battery", design table input 2.7–4.35 V (§8.2, Table 8-1, p.12).
- Calc with Eq. 1 and Eq. 2 (p.9), L 1 µH, 1 MHz, η 90 %: about 1.8 A at the 2.7 A minimum limit, about 2.4 A at the 3.7 A typical limit.
- A typical curve of maximum output current versus input voltage: NOT CONFIRMED (none found in the datasheet text).

## 2. Espressif ESP32-S3-MINI-1 and ESP32-S3-WROOM-1

Sources:
- MINI-1 datasheet v1.7, https://documentation.espressif.com/esp32-s3-mini-1_mini-1u_datasheet_en.pdf
- WROOM-1 datasheet v1.8, https://documentation.espressif.com/esp32-s3-wroom-1_wroom-1u_datasheet_en.pdf
- Hardware Design Guidelines, PCB layout: https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32s3/pcb-layout-design.html
- Hardware Design Guidelines, schematic checklist: https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32s3/schematic-checklist.html
  (this page answered once through the fetch tool's summary and then returned HTTP 500; the quotes from it below are from that summary, not from my own read of the page)

| Fact | MINI-1 | WROOM-1 | Where |
|---|---|---|---|
| Body | 15.4 × 20.5 × 2.4 mm | 18.0 × 25.5 × 3.1 mm | Table 1-1; Fig. 10-1 p.42 |
| Pads | 65: 60 edge pads 0.4 × 0.8 mm at 0.85 mm pitch (15 per side), 4 corner GND 0.8 × 0.8, centre GND pad | 41: 40 pads 0.9 × 1.5 mm (land) at 1.27 mm pitch (14 left, 12 bottom, 14 right) + EPAD | Fig. 11-1 p.45 |
| Antenna area on the module | top 5.05 mm of the body | top 6 mm of the body | Fig. 11-1 |
| Supply | 3.0–3.6 V (3.3 typ), abs max 3.6 V | same | Table 6-1, 6-2 |
| Supply current capability | ≥0.5 A from the external supply | same | Table 6-2 "IVDD" |
| Flash / PSRAM | -N8: 8 MB, none; -N4R2: 4 MB + 2 MB | -N8: 8 MB, none | Table 1-1 |

Pin numbering, top view. MINI-1 (Fig. 3-1 p.10): 1–15 down the left side, 16–30 along the bottom left→right,
31–45 up the right side, 46–60 along the top (all GND), 61 centre pad, 62–65 corners. WROOM-1 (Fig. 11-1):
1–14 down the left side, 15–26 along the bottom left→right, 27–40 up the right side, 41 EPAD.

Module pin numbers (Table 3-1, p.11–12 in both datasheets):

| Signal | MINI-1 | WROOM-1 | Signal | MINI-1 | WROOM-1 |
|---|---|---|---|---|---|
| GND | 1, 2, 42, 43, 46–65 | 1, 40, 41 (EPAD) | GPIO9 | 13 | 17 |
| 3V3 | 3 | 2 | GPIO10 | 14 | 18 |
| EN | 45 | 3 | GPIO11 | 15 | 19 |
| GPIO0 (strap) | 4 | 27 | GPIO12 | 16 | 20 |
| GPIO1 | 5 | 39 | GPIO13 | 17 | 21 |
| GPIO2 | 6 | 38 | GPIO14 | 18 | 22 |
| GPIO3 (strap) | 7 | 15 | GPIO19 = USB_D− | 23 | 13 |
| GPIO4 | 8 | 4 | GPIO20 = USB_D+ | 24 | 14 |
| GPIO5 | 9 | 5 | GPIO43 = U0TXD (TXD0) | 39 | 37 |
| GPIO6 | 10 | 6 | GPIO44 = U0RXD (RXD0) | 40 | 36 |
| GPIO7 | 11 | 7 | GPIO45 (strap) | 41 | 26 |
| GPIO8 | 12 | 12 | GPIO46 (strap) | 44 | 16 |

Notes from Table 3-1: MINI-1 IO26 (pin 26) is used by PSRAM on -N4R2. WROOM-1 IO35/36/37 are used on octal-PSRAM versions (R8, R16V), not on -N8.

Minimum external circuit (Fig. 9-1 "Peripheral Schematics", p.41, same in both datasheets):
- 3V3: C1 22 µF + C3 0.1 µF to GND.
- EN: pull-up R1 to 3V3 and C2 to GND, values "TBD" in the figure; the note under it says "usually R = 10 kΩ and C = 1 µF". Reset button SW1 to GND with C8 0.1 µF, through R7 0 Ω. "Do not leave the EN pin floating" (Table 3-1).
- GPIO0: 2-pin "Boot Option" jumper to GND. UART0 (TXD0/RXD0) and JTAG (IO39–IO42) headers.
- USB: GPIO19/GPIO20 through 0 Ω series resistors (R4, R6), with C5/C6 to GND marked TBD.

Strapping pins (Table 4-1, 4-3, 4-4, 4-5, p.13–16):

| Pin | Default at reset | Meaning |
|---|---|---|
| GPIO0 | weak pull-up (1) | 1 = SPI boot (normal). 0 together with GPIO46 = 0 → download boot (UART0 or USB) |
| GPIO46 | weak pull-down (0) | must be 0 for download boot; any value for normal boot |
| GPIO45 | weak pull-down (0) | 0 = VDD_SPI 3.3 V, 1 = 1.8 V (when eFuse does not force it). So it must not be pulled high at reset on these modules (my reading of Table 4-4) |
| GPIO3 | floating, no internal pull | JTAG source select, only read if eFuse STRAP_JTAG_SEL = 1; by default ignored (USB Serial/JTAG is the JTAG source) |

Schematic checklist (via summary, see above): "It is recommended to place a pull-up resistor at the GPIO0 pin"; do not put a large capacitor on GPIO0; a 499 Ω series resistor on U0TXD is recommended; an ESD diode plus ≥10 µF at the power entry.

Antenna placement (PCB layout page, "General Principles of PCB Layout for Modules"):
- "place the module's on-board PCB antenna outside the base board, and the feed point of the antenna close to the edge of the base board".
- If the antenna cannot overhang: feed point as close to the board edge as possible, and cut the base board away on both sides of the antenna and under it. Do not put the module in the middle of the board with a hollowed-out window.
- Ground copper and dense ground vias on the base board near the antenna.
- In the housing: "A clearance of at least 15 mm is recommended in all directions."
- The exact keep-out drawing dimensions (a figure on that page): NOT CONFIRMED, the figure was not readable as text.

## 3. HopeRF RFM98PW / RFM95PW (35.4 × 18 mm)

Sources: "RFM98PW/RFM95PW REV1.1" spec, read from a distributor copy
https://robu.in/wp-content/uploads/2022/01/RFM95PW_RFM98PW-REV1.1.pdf (HopeRF's own page
https://www.hoperf.com/modules/lora/RFM95PW.html gives 35.4 × 18 × 3.85 mm, VDD 5–6 V, Rx 13 mA, but its PDF link is a script).

| Fact | Value | Where |
|---|---|---|
| Size | 35.4 × 18 × 3.85 mm | §2, §7 Fig. 3 |
| Supply | recommended 5.0–6.0 V; absolute max 6 V (the pin table says "5.0-6.4V", the two disagree) | §6 p.3; §4 |
| Logic levels | digital inputs max 3.3 V + 0.3 V; pin 9 is a 3.3 V output "For MCU VCC" | §6; §4 |
| RX current | 13 mA typ / 15 mA max, same for all bands | §6 "DC characteristic" p.4 |
| Sleep current | 5 µA typ / 12 µA max | same |
| RX range, 169 MHz version | 159–175 MHz (so 162 MHz is inside) | §6 p.4 |

Pin list (§4 table, p.2): 1 ANT, 2 GND, 3 DIO3, 4 DIO4, 5 VCC, 6 DIO0, 7 DIO1/DCLK, 8 DIO2/DATA,
9 3.3V (output), 10 MISO, 11 MOSI, 12 SCK, 13 NSS, 14 RESET, 15 DIO5, 16 GND, 17 GND (large pad under the module, "connected to the GND network of the main board for heat radiation").

Positions, top view (shield up, text upright; Fig. 1): pins 1–8 on the right short edge, pin 1 at the bottom, 8 at the top.
Pins 9–16 on the left short edge, 9 at the top, 16 at the bottom. Pin-1 circle on the shield is at the bottom right.

Footprint, read from the raster drawing Fig. 3 (small print, check against a real module before ordering):
- 16 castellated edge pads, 8 on each 18 mm edge, pitch 2.0 mm; first pad centre 2.0 mm from the long edge (8 pads span 14 mm).
- Pad on the module about 1.2 mm wide (along the edge) × 1.2 mm long (inward); castellation radius 0.4 mm.
- Rows are on the two short edges, so row to row = 35.4 mm edge to edge. Shield can 31.2 × 16.4 mm, 2.1 mm in from each short edge.
- Bottom GND pad 17: 11.5 × 4.7 mm; its near side is 8.8 mm from the pin 1–8 edge and 4.9 mm from the long edge beside pins 8 and 9.
- Recommended land pattern: NOT CONFIRMED (the spec publishes only the module drawing).
- RX current split by FSK versus LoRa mode: NOT CONFIRMED (one figure only).

## 4. ATGM336H-5N31 GNSS module

Sources: "ATGM336H-5N User Manual" v1.2 (2016-07-15), Hangzhou Zhongke Microelectronics, as hosted by LCSC:
https://atta.szlcsc.com/upload/public/pdf/source/20161226/1482720799860.pdf (Chinese). The maker's own site was not fetched.
-5N31 = GPS + BDS, AT6558 chip (§5.2–5.3, p.17–18).

| Fact | Value | Where |
|---|---|---|
| Size | 10.1 × 9.7 × 2.4 mm | §2.1 p.8 |
| Pads | 18, 9 per long (10.1 mm) side | §2.2–2.3 p.9 |
| Supply | 2.7–3.6 V (3.3 typ); pin table says 3.3 V ±10 %, 100 mA | §2.5 p.11; §2.4 |
| Current | < 25 mA continuous at 3.3 V; peak 100 mA (antenna not included) | §1.3; §2.5 |
| VBAT (backup) | 1.5–3.6 V, 10 µA, "to ensure hot start". The manual does not say whether it may be left open | §2.4–2.5 |
| Active antenna supply | pin 14 VCC_RF outputs 3.3 V "can power the antenna"; short-circuit limit 50 mA; antenna gain 15–30 dB | §2.4, §2.5 |
| Active antenna circuit | L1 47 nH from VCC_RF (14) to RF_IN (11); antenna on RF_IN; C1 10 µF on VCC; 3 V cell on VBAT | §2.7.1 p.13 |
| Passive antenna | add an LNA (AT2659 shown) ahead of RF_IN | §2.7.2 |
| UART default | 9600 bps, 8N1 (range 4800–115200); NMEA0183; 1 Hz | §2.6 p.12 |
| Other notes | supply ripple < 50 mVpp; ground fill under the module; 50 Ω to RF_IN; antenna open/short/OK reported as $GPTXT | §2.8 |

Pinout (§2.4, p.10): 1 GND, 2 TXD, 3 RXD, 4 1PPS, 5 ON/OFF (low = off), 6 VBAT, 7 NC, 8 VCC, 9 nRESET (low = reset, leave open if unused),
10 GND, 11 RF_IN, 12 GND, 13 NC, 14 VCC_RF, 15 reserved (open), 16 SDA (open), 17 SCL (open), 18 reserved (open).
Top view (§2.3): pins 1–9 up the right side (1 at the bottom), 10–18 down the left side (10 at the top).

Footprint (§2.1 table and §2.2 "PCB layout", p.8–9): pitch 1.1 mm; first pad centre 0.65 mm from the 9.7 mm edge;
land pad 0.8 mm × about 1.8 mm, drawn half outside the module outline (0.9 mm outside, 0.9 mm inside); outline 9.7 × 10.1 mm.
The 1.8 mm length is my reading of the drawing (0.9 mm dimension + symmetric inner half), not a printed number.

## 5. USB-C receptacle as a device port, and ESP32-S3 USB

- CC resistors: Rd 5.1 kΩ to GND on each of CC1 and CC2. "The UFP must expose Rd-pull down resistors on both CC1 and CC2"; ±20 % is enough when the device does not read the source's current capability (±10 % if it does). Source: ST AN5225 rev 7, Table 6 (p.10) and §10.1 / Fig. 10 "Legacy device using USB Type-C receptacle" (p.19), https://www.st.com/resource/en/application_note/an5225-usb-typec-and-power-delivery-technology-stmicroelectronics.pdf
- Same figure: the two D+ pins and the two D− pins of the receptacle are tied together close to the connector.
- ESP32-S3 native USB: GPIO19 = D−, GPIO20 = D+ (Table 3-1). Datasheet Fig. 9-1 shows 0 Ω series resistors and unvalued capacitors to GND. Schematic checklist (via summary): "reserve series resistors (initial value can be 22/33 Ω) and capacitors to ground", placed near the chip, capacitors unpopulated at first.
- Layout (PCB layout page, "USB"): 90 Ω differential ±10 %, equal length, continuous ground reference under the pair, few vias.
- USB-specific ESD recommendation from Espressif: NOT CONFIRMED (none found; only an ESD diode at the power entry is mentioned).

## 6. Lumped-element Wilkinson divider, 2-way, 50 Ω, 162 MHz

Source: Microwaves101, "Lumped Element Wilkinson Splitters", https://www.microwaves101.com/encyclopedias/lumped-element-wilkinson-splitters
- Each quarter-wave line of impedance Zc is replaced by a pi network: series L, shunt C at both ends, with "ωL=Z0, so that ωC=1/Z0".
- For the divider the arms are 70.7 Ω: "Each line can be replaced by a pi-network with XL=70.7 Ohms and BC=1/70.7 Siemens ... (Two capacitors at port 1 are merged into an equivalent capacitor with two times larger capacitance.)" Isolation resistor "2xZ0".

Formulas: L = √2·Z0 / (2πf); C = 1 / (2πf·√2·Z0); common-port capacitor = 2C; R = 2·Z0 between the two outputs.

Calc at 162 MHz, Z0 50 Ω:

| Part | Exact | Nearest standard |
|---|---|---|
| Series L, one per arm (2 total) | 69.5 nH | 68 nH (E12) |
| Shunt C at each output (2 total) | 13.9 pF | 13 pF (E24) or 15 pF (E12) |
| Shunt C at the common port (1) | 27.8 pF | 27 pF (E12) |
| Isolation resistor between outputs | 100 Ω | 100 Ω |

Check (calc): 68 nH with 13 pF centres near 169 MHz (arm 72 Ω); 68 nH with 15 pF near 158 MHz (arm 67 Ω). 162 MHz sits between the two.
A textbook page for the same formulas: NOT CONFIRMED (not looked up; Microwaves101 only).

## 7. JLCPCB (jlcpcb.com, 2026-12-25)

Bare PCB, instant quote https://cart.jlcpcb.com/quote, 66 × 80 mm, 5 pcs, 1.6 mm, green, FR-4, single design, defaults otherwise:
- 2 layers: $2.00 ("Special Offer", list price shown struck through $4.00); default finish on the page was OSP; build 2 days.
- 4 layers: $8.00 ("Special Offer"); default finish HASL (with lead), 1 oz outer / 0.5 oz inner; build 3–4 days. Choosing stackup JLC04161H-7628 with no impedance requirement left it at $8.00.
- Shipping estimate shown: $25.68 UPS Express Saver (DDP), to the site's default destination (United States). Shipping and tax to Romania: NOT CONFIRMED.

Assembly fees, "PCB Assembly Cost" help page, last updated Oct 22, 2026, https://jlcpcb.com/help/article/pcb-assembly-price

| Fee | Economic PCBA | Standard PCBA |
|---|---|---|
| Setup | $8.18 | $25.56 single side / $51.12 double side |
| Stencil | $1.53 | $8.21 single side / $16.42 double side |
| SMT joints | $0.0016 per joint | $0.0016 per joint |
| Manual (hand) joints | $0.0164 per joint + $3.58 labour per order | same |
| Feeder loading | $3.07 per Extended part; Basic free | $1.53 for every part, Basic and Extended |
| Other | — | handling fee ≥ $14.93, fixtures 2 × $8.21, packing $0.50+ |

- "Per unique part number" is not written out on the price page; it says the fee is for extended components "that require extra feeder setup". The FAQ page says "$3 per extended component".
- Basic and "Promotional Extended" parts (1586 listed) "qualify for $0 Feeder Loading Fees in Economic PCBA": https://jlcpcb.com/parts/basic_parts

Economic versus Standard, https://jlcpcb.com/capabilities/pcb-assembly-capabilities
- Economic: "Single sided placement"; 2, 4 or 6 layers; 0.8–1.6 mm; 2–50 pcs (minimum 2); board 10 × 10 to 470 × 500 mm; smallest package 0402; standard stackup only; no castellated holes; finish HASL or ENIG (OSP not in the Economic table); edge rails and fiducials not needed.
- Standard: single and double sided; 2–80 000 pcs; single board 70 × 70 mm minimum (a 66 × 80 mm board is under this, so it would need rails or a panel); edge rails and fiducials "Necessary".

Parts library, searched at https://jlcpcb.com/parts/componentSearch (stock and unit price at 1 pc as shown):

| Part | JLCPCB / LCSC # | Type | Stock | Price |
|---|---|---|---|---|
| TPS61023DRLR | C919459 | Extended | 4 133 | $0.29 |
| ESP32-S3-MINI-1-N8 | C2913206 | Extended | 13 408 | $4.70 |
| ESP32-S3-MINI-1-N4R2 | C3013941 | Extended | 7 690 | $5.00 |
| ESP32-S3-WROOM-1-N8 | C2913198 | Extended | 4 468 | $4.38 |
| ATGM336H-5N31 | C90770 | Extended | 12 229 | $3.22 |
| AP2112K-3.3TRG1 (Diodes, 600 mA) | C51118 | Extended | 48 909 | $0.17 |
| AMS1117-3.3 (1 A, SOT-223, dropout 1.1 V at 800 mA) | C6186 | Basic | 835 140 | $0.20 |
| XC6206P332MR-G (200 mA only) | C5446 | Basic | 949 507 | $0.13 |
| TYPE-C-31-M-12 (16-pin USB-C) | C165948 | Extended | 194 834 | $0.19 |
| SM12B-SRSS-TB(LF)(SN) (JST SH 12-pin, horizontal) | C160411 | Extended | 5 748 | $0.68 |
| S2B-PH-SM4-TB(LF)(SN) (JST PH 2-pin SMD) | C295747 | Extended | 0, pre-order, est. 9 days, min 56 | $0.16 |
| XY-S2B-PH-SM4-TB (clone of the above, XYECONN) | C54582899 | Extended | 1 406 | $0.05 |
| U.FL-R-SMT-1(80) (Hirose) | C88374 | Extended | 195 133 | $0.10 |
| RFM98PW-169S2 | none ("0 Found") | — | — | — |
| RFM98PW-433S2 | C46962385 | Extended, pre-order only | 0 | — |
| RFM95PW | C7503372, C9900092396 | listed as "Consign Part" only | 0 | — |

- Basic 3.3 V LDOs found in the Basic list: AMS1117-3.3, XC6206P332MR-G, HT7533-1 (100 mA). No Basic 500–600 mA low-dropout part was found; ME6211C33M5G-N (C82942, 500 mA) and RT9013-33GB (C47773) are Extended.

Parts JLCPCB does not stock:
- Global sourcing: JLCPCB buys from distributors into your private library; review 1–3 business days, purchasing "Normally it's 9-20 business days" (another page says 9–15 days); possible 3–30 % duty on modules; parts are not shipped out to you. https://jlcpcb.com/help/article/how-to-use-jlcpcb-global-sourcing-parts-service (updated Sep 09, 2026)
- Pre-order: for library parts with no stock; usable only after they reach the warehouse. https://jlcpcb.com/help/article/pcba-parts-sourcing-instruction
- Consigned parts: you send your own parts to their stock and select them from "My Parts". https://jlcpcb.com/help/article/how-to-use-my-own-parts-for-pcb-assembly-order
- Leave unpopulated: "Do Not Place" / unselected lines "will be left unpopulated by default"; production waits until pre-ordered, sourced or consigned parts have all arrived. https://jlcpcb.com/help/article/component-matching-guidelines-for-pcba-orders
- Consignment fees, shipping address, attrition quantities: NOT CONFIRMED (not on the pages read).
- A PCBA quote for this board (needs a Gerber upload): NOT CONFIRMED; totals must be built from the fee table.

## 8. 50 Ω trace width

Source: JLCPCB impedance calculator, https://jlcpcb.com/pcb-impedance-calculator (run 2026-12-25; 1.6 mm, 1 oz outer, 50 Ω, "Single Ended (Non coplanar)", signal L1, reference L2).

- 4-layer JLC04161H-7628 ("Standard", finished 1.59 mm ±10 %): trace width 14.12 mil = 0.359 mm.
  Stackup shown: L1 0.035 mm; prepreg 7628 RC 49 % 0.2104 mm; L2 0.0152 mm; core 1.065 mm; L3 0.0152 mm; prepreg 0.2104 mm; L4 0.035 mm.
  (The calculator opens on JLC04161H-3313A, which gives 13.57 mil; that is a different, "Special" stackup.)
- 2-layer 1.6 mm (JLC0216A): the page drew an empty result, but its own calculation reply gave W = 105.97 mil = 2.69 mm for 50.1 Ω (coated microstrip, L1 over L2). Treat as the site's number, unverified on screen.
- Coplanar with ground: 2-layer (8 mil gap tried) returned nothing, 4-layer not obtained. NOT CONFIRMED.

## Could not confirm

1. TPS61023: a typical curve of maximum output current versus VIN (only the 5 V / 1.5 A statement and the Eq. 1 calculation).
2. ESP32-S3: exact keep-out dimensions from Espressif's keep-out figure; schematic-checklist quotes come from a tool summary (the page then returned HTTP 500).
3. Espressif USB-specific ESD recommendation for D+/D−.
4. RFM98PW: recommended land pattern (not published); pad sizes are read from a low-resolution drawing; RX current per mode (FSK versus LoRa); the document is a distributor copy of HopeRF rev 1.1; VCC max 6.0 V versus "6.4 V" conflict inside the document.
5. ATGM336H: whether VBAT may be left unconnected; land pad length (1.8 mm) is inferred from the drawing; the maker's own site was not read (LCSC-hosted manual).
6. USB Type-C specification text itself (ST application note used instead).
7. Wilkinson formulas in a textbook (Microwaves101 only).
8. JLCPCB: "per unique part" wording of the extended fee; shipping, VAT and duty to Romania; consignment fees and attrition; a real PCBA quote; RFM98PW-169S2 is not in the library at all.
9. 50 Ω coplanar widths (2-layer and 4-layer); the 2-layer microstrip width comes from the calculator's network reply, not its screen.
