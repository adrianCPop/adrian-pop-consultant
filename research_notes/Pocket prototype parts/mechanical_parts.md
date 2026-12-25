# Mechanical and electrical fact sheet: small parts

Collected 2026-12-25. Dimensions in mm. (search) = taken from a search summary, page not opened.

## 1. Bourns PEC11R-4215F-S0024 encoder
Source: Bourns datasheet rev. 04/26, drawing "PEC11R-4xxxF-Sxxxx": https://www.bourns.com/docs/Product-Datasheets/PEC11R.pdf

Part number: 4 = PC pins rear facing (shaft perpendicular to PCB); 2 = 24 detents; 15 = 15.0 shaft; F = metal flatted shaft; S = push switch; 0024 = 24 pulses per turn.

| Item | Value |
|---|---|
| Body | 12.5 wide x 13.4 high; 14.0 across tabs; 6.5 deep behind mounting surface (plus 3.7 at the rear for tabs/terminals) |
| Shaft | dia 6.0 ±0.1; L = 15 from mounting surface; chamfer 0.5 |
| Flat (D) | length F = 7; thickness across flat 4.5 +0/-0.05 |
| Bushing | threaded M7 x 0.75; length LB = 5 |
| Nut / washer | nut 10.0 x 2.0 thick; washer OD 12.0, ID 7.1, 0.5 thick; torque max 10.2 kgf-cm |
| Encoder pins | A, C, B in one row, 2.5 pitch (A to B = 5.0), row 7.5 from shaft axis |
| Switch pins | 1 and 2, 5.0 apart, 7.0 from axis on the opposite side |
| Mounting tabs | 2 slots 2.6 x 1.8 (+0.2/-0), 13.2 apart, on the axis line |
| PCB holes | dia 1.0 +0.1, 5 places; terminals 0.8 wide |
| Output | 2-bit quadrature, 10 mA @ 5 VDC |
| Switch | SPST momentary; travel 0.5 ±0.3; 10 mA @ 5 VDC; force 610 ±306 gf |
| Filter (datasheet) | per channel: 10 k pull-up to 5 VDC, 10 k series, 0.01 uF to ground; C to ground |

Panel hole: not found. Anti-rotation lug: none drawn.

## 2. ATGM336H-5N GNSS breakout
Sources: https://www.electrodragon.com/?p=43098 , https://www.open-electronics.org/?p=56695 , https://www.tinytronics.nl/en/communication-and-signals/wireless/gps/modules/atgm336h-gps-module , module manual (ATGM336H-5NR32-G, Chinese) https://atta.szlcsc.com/upload/public/pdf/source/20250708/3330908BDB26D768E21E99213B1CB994.pdf

| Item | Value |
|---|---|
| Breakout PCB | 13.1 x 15.7 (Electrodragon, Open-Electronics); another board 16.2 x 13.8 x 5.3 (TinyTronics) |
| Bare module | 10.1 x 9.7 x 2.1 (manual) |
| Header | 5 pins: 5V/VCC, GND, TXD, RXD, PPS (Electrodragon order) |
| Supply | 3.3 to 5 V (Open-Electronics); 5 V (TinyTronics). Bare module 2.7 to 3.6 V |
| Logic | 3.3 V (TinyTronics) |
| UART | 9600 default, 8N1; range 4800 to 115200 (manual) |
| Current | under 25 mA @ 3.3 V (Electrodragon); under 26 mA (manual) |
| PPS | yes; rising edge aligned to UTC |
| Antenna | IPEX / U.FL; active ceramic antenna included; fed 3.3 V |

## 3. Protected 21700 cell and holder
| Cell | Diameter x length |
|---|---|
| Bare Samsung INR21700-50E | max 21.25 x 70.80 (search; https://shop.aceongroup.com/cdn/shop/files/RLII-CSI-1618_Samsung_50E_DATASHEET.pdf) |
| Keeppower P2150R, protected | 21.6 x 74.5 ±0.2, 70 g (https://www.keeppower.com/?p=10896) |
| Other protected button tops (search) | XTAR 21 x 74.6; Acebeam about 74.8; Fenix ARB-L21-5000 V2 21.5 x 76 |

Protected button-top range: dia 21.0 to 21.6, length 74.5 to 76.

Holder: Keystone 1121 (through-hole pins, coil spring), https://www.keyelco.com/userAssets/file/K75p30.pdf : 82.2 long x 23.1 wide x 21.6 high; cell envelope drawn 74.0; pins 76.3 apart, holes 1.3; pegs 55.2 x 18.0. Keystone 1122 = SMT version (91.2 over tabs). Protected-cell fit: not stated; the 74.0 envelope is shorter than 74.5 to 76 cells.
Dimensions not found: Eagle Plastic Devices BHC-21700; MYOUNG BH-21700-B1BJ001.

## 4. SMA female bulkhead for RG316
Sources: Samtec SMA-J-C-XX-ST-BH1S https://suddendocs.samtec.com/prints/sma-j-c-xx-st-bh1s-mkt.pdf ; Fairview FMCN1278 https://www.fairviewmicrowave.com/images/productPDF/FMCN1278.pdf ; L-com RG316 https://l-com.com/Images/Downloadables/2D/RG316-1K_2D.pdf

| Item | Samtec | Fairview |
|---|---|---|
| Thread | not stated | 1/4-36 UNS-2A |
| Threaded length | 12.60 | 11.43 |
| Overall length | 21.60 | 22.86 |
| Behind the thread | 9.0, plus ferrule 9.5 long, dia 3.9 | 11.43 |
| Panel cut-out | dia 6.60, D flat at 6.10 (flat 2.80 from centre) | dia 6.35 min, 5.97 min across flat |
| Max panel | 3.80 | 3.56 |
| Hex nut | 8.00 across flats x 2.00 thick | 5/16 in (7.94) hex |
| Lock washer | dia 10.15 x 0.50 | supplied |

RG316: jacket dia 2.49; minimum bend radius 13 (L-com).

## 5. Two-way 0 degree 50 ohm splitter at 162 MHz
Sources: https://www.minicircuits.com/pdfs/ADP-2-1W+.pdf , https://www.minicircuits.com/pdfs/SBTC-2-10+.pdf , https://www.minicircuits.com/pdfs/SCP-2-1+.pdf

| Part | Range | Size | Loss near 160 MHz (incl. 3 dB split) | Isolation |
|---|---|---|---|---|
| ADP-2-1W+ (CD636) | 1 to 650 MHz | 7.87 x 5.59 x 4.11, 0.25 g | 3.26 @150, 3.31 @200 | 32 dB @150 |
| SBTC-2-10+ (AT790) | 5 to 1000 MHz | 3.81 x 3.81 x 3.81, 0.10 g | 3.29/3.18 @100, 3.34/3.24 @200 | 28 to 30 dB |
| SCP-2-1+ (YY101) | 0.1 to 400 MHz | 19.05 x 9.65 x 5.08, 1.6 g | 3.30 @160 | 28.7 dB @160 |

Fallback, resistive splitter (general practice, no datasheet): three 16.7 ohm resistors in a star; 6 dB loss per path, 6 dB isolation.

## 6. Boost module, Li-ion to 5 V
| Board | Size | Input | Quiescent | Switching |
|---|---|---|---|---|
| Pololu U1V10F5 (https://www.pololu.com/product/2564/specs) | 8.9 x 11.4 x 2.5 | 0.5 to 5.5 V | under 1 mA | not stated |
| Pololu U3V16F5 (https://www.pololu.com/product/4941) | 13.1 x 8.1 x 3 | 2.7 V start, to 16 V | under 1 mA no load | about 1.2 MHz at heavy load, lower in power-save |
| Adafruit MiniBoost TPS61023 (https://www.adafruit.com/product/4654) | 17.8 x 11.3 x 5.6 | 2 to 5 V | IC: 0.9 uA VIN + 20 uA VOUT typ | 1 MHz, auto PFM at light load; output 5.2 V |

Output ripple: not stated for any board.

## 8. 3 x 12 thread-forming screws for plastic
Sources: https://westfieldfasteners.co.uk/Standards/ThreadForming-PhilPan30.html , https://www.trfastenings.com/Knowledge-Base/Fasteners-for-Plastic/Plas-Tech-30-installation-guide

| Material | Pilot hole | Boss outer dia | Engagement |
|---|---|---|---|
| ABS | 2.40 (0.80 d) | 6.0 | 6.0 |
| PET | 2.25 (0.75 d) | 5.55 | 5.1 |
| PC | 2.55 (0.85 d) | 7.5 | 6.6 |

Pan head, 3.0 size: head dia 5.3, height 2.0. Chamfer the hole entry to the thread major diameter.

## Not found / uncertain
- Encoder: panel hole; anti-rotation lug; meaning of the 3.7 rear dimension is my reading of the drawing.
- GNSS breakout: PCB thickness, header pitch, regulator (5 V supply on a 3.6 V max module implies one), antenna size, cable length. Manual read is for the -5NR32-G, not the -5N-31.
- 21700: flat-top protected lengths; a holder stated to accept protected cells; a holder with leads.
- SMA: thread size on the Samtec print; washer on the Fairview print.
- SBTC-2-10+: which of A/B/C is height (all 3.81).
- Boost boards: ripple; U1V10F5 switching frequency.
- Screws: PETG and 3D-printed values (tables are for moulded plastics).
