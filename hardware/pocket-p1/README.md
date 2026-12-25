# Pocket P1: wiring, enclosure and how it goes together

P1 is the first prototype meant to be powered: a hand-held AIS receiver with GPS, a 2.8" touch display and one dial. P0 was the unpowered fit check. This folder holds the wiring sheets, the enclosure as a parametric model, and pictures of the whole thing assembled.

**State: a design on paper.** Nothing here has been printed, wired or powered. The enclosure opens in OpenSCAD without errors and the printer files in `case/stl/` come from it; they have not been through a slicer or a printer. Dimensions of the bought parts come from the manufacturers' drawings where one exists; the ones I had to estimate are listed under "To measure before printing". The radio is receive only, experimental, and not a certified navigation aid.

| Folder | What is in it |
|---|---|
| `schematic/` | three wiring sheets, PNG and SVG |
| `case/pocket_p1.scad` | the enclosure, for OpenSCAD (`pocket_p1_pcb_variant.scad` for the ordered board) |
| `case/stl/` | the five printed parts as STL files, plus the shell of the ordered-board variant. Written and checked by `cad/export_stl.py` |
| `renders/` | pictures of the prototype |
| `pcb/` | study of the variant with one ordered board: placement and two wiring sheets |
| `cad/` | the description everything above is generated from (`python3 cad/build.py`) |

## What changed against the parts list, and why

Four facts from the datasheets shaped the design.

1. **The display board has four free pins** (GPIO 15, 18, 43, 44). Two receivers need eleven. So the ESP32-S3-Zero from the parts list is not optional: it reads both radios and the GNSS module and sends one serial stream to the display board.
2. **On battery the display board gives no 5 V** (its VBus pin is the USB input). The RFM98PW needs 5.0 to 6.0 V. So a small boost module is added, switched on by the display board's 3.3 V.
3. **The display board's USB-C port points down, into the enclosure.** A short USB-C extension lead brings it to a socket in the left wall. Charging and programming go through the board's own port; no separate charger is needed.
4. **The dial's threaded bushing is 5 mm long**, so the panel it goes through can be 2.5 mm thick at most. The front plate is 2.5 mm.

## Wiring

Sheets: [power](schematic/1_power.png), [radio side](schematic/2_radio.png), [display board and dial](schematic/3_display_and_dial.png).

Reference names: U1 display board (Waveshare ESP32-S3-Touch-LCD-2.8), U2 radio processor (Waveshare ESP32-S3-Zero), U3 boost module, U4 and U5 radios (HopeRF RFM98PW-169S2, channel A and B), U6 GNSS module (ATGM336H-5N breakout), SW1 dial (Bourns PEC11R-4215F-S0024), SPL1 splitter, J2 SMA jack, BT1 cell.

### Power

| From | To | Note |
|---|---|---|
| BT1 + | F1 fuse 3 A | fuse next to the cell |
| F1 | U1 J1 pin 1 (BAT+) | net VBAT; check the + mark on the board |
| F1 | U3 VIN | net VBAT |
| U1 J8 pin 6 (3V3) | U3 EN | net 3V3_D; R3 1.5 kΩ from EN to ground (low on purpose, see R18 below) |
| U3 VOUT (5.0-5.5 V) | D3, Schottky diode 1 A, then U2 pad 5V | net 5V. That pad is also the USB power pin of U2's own socket; D3 keeps a USB lead plugged in there from feeding U3 and the cell |
| U3 VOUT | L1 ferrite bead | |
| L1 | U4 pin 5, U5 pin 5 | net 5V_RF; C1 47 µF to ground after L1; 10 µF and 100 nF at each radio |
| U2 pad 3V3 (an output) | U6 VCC, R1, R2 | net 3V3_Z |
| Ground | BT1 –, U1 J1 pin 2 and J8 pin 5, U2 GND, U3 GND, U4 and U5 pins 2, 16, 17, U6 GND, SW1 C and SW 2, J2 shell | one common ground |

U3 runs only while the display board is on. On a USB lead the display board runs whether or not its button was pressed, so the radio side then runs too, also while charging.

There is no hard off switch in P1: the cell sits inside the closed enclosure. Switching off is the display board's own button. A slide switch in the VBAT lead is worth adding; no place is drawn for it yet.

If U2 is powered from its own USB socket while the display board is off, the radios have no supply. The firmware has to leave their lines floating until a radio answers.

### Radio side (U2)

| U2 pad | Goes to | Signal |
|---|---|---|
| GP12 | U4 pin 12, U5 pin 12 | SCK |
| GP11 | U4 pin 11, U5 pin 11 | MOSI |
| GP13 | U4 pin 10, U5 pin 10 | MISO |
| GP10 | U4 pin 13 | NSS_A, R1 47 kΩ to 3V3_Z |
| GP8 | U4 pin 14 | RESET_A |
| GP1 | U4 pin 7 (DIO1) | DCLK_A |
| GP2 | U4 pin 8 (DIO2) | DATA_A |
| GP9 | U5 pin 13 | NSS_B, R2 47 kΩ to 3V3_Z |
| GP7 | U5 pin 14 | RESET_B |
| GP4 | U5 pin 7 (DIO1) | DCLK_B |
| GP5 | U5 pin 8 (DIO2) | DATA_B |
| GP6 | U6 TXD | GNSS sentences, 9600 baud |
| GP14 (inner pad) | U6 PPS | optional |
| TX (GP43) | R18 22 kΩ, then U1 J8 pin 10 (IO44) | the serial stream to the display, 115200 baud |
| RX (GP44) | – | spare |

Radio pins 3, 4, 6, 15 (DIO3, DIO4, DIO0, DIO5) and pin 9 (a 3.3 V output) stay open. U6 RXD is not connected.

Why R18 and R3 have these values: when the display board switches off, U2 is still running for a moment and its TX line idles high. Through the input of the dead display processor that line can lift 3V3_D, which is the boost's EN pin, and the radio side would then keep itself on. With 22 kΩ in the line and 1.5 kΩ from EN to ground, EN stays below 0.3 V (the TPS61023 is off below 0.35 V), so the boost does switch off. This is arithmetic, not a measurement: check on the bench that the radio side goes dark when the display board is switched off. GP3 and GP45 of U2 are strapping pins and are not used.

Antenna: J2 → RG316 → SPL1 port S; SPL1 port 1 → U4 pin 1; SPL1 port 2 → U5 pin 1. The splitter (Mini-Circuits ADP-2-1W+ or SBTC-2-10+) costs each receiver about 3.3 dB.

### Display board (U1) and dial (SW1)

| U1 J8 pin | Goes to | Note |
|---|---|---|
| 12 (IO15) | SW1 A | through R4 1 kΩ; R6 10 kΩ from A to 3V3_D; C4 47 nF from IO15 to ground |
| 11 (IO18) | SW1 B | through R5 1 kΩ; R7 10 kΩ from B to 3V3_D; C5 47 nF from IO18 to ground |
| 9 (IO43) | SW1 SW 1 | low when the dial is pressed; internal pull-up |
| 10 (IO44) | U2 TX, through R18 | serial in |
| 6 (3V3) | R6, R7, U3 EN | net 3V3_D |
| 1, 5 (GND) | ground | |
| 2, 3, 4, 7, 8 | – | VBus, USB data and the board's I2C bus: not used |

SW1 C and SW 2 go to ground. Bourns suggests 10 kΩ in series and 10 nF. Here the series resistor is 1 kΩ and the capacitor 47 nF, because the board's schematic shows its own 10 kΩ pull-ups on IO15 and IO18: with 10 kΩ in series a closed contact would then pull the pin only to half the supply, and the dial would not count. IO43 and IO44 are the board's UART0, so the firmware must log over USB. On battery the firmware must hold IO7 high or the board switches off when BAT_PWR is released.

## Enclosure

90 × 148 × 42.4 mm, the outline of the P0 study, in five printed parts.

| Part | Size | Plastic | Print |
|---|---|---|---|
| shell | 90 × 148 × 39.9 | 91.6 cm³ | back face on the bed |
| front_plate | 90 × 148 × 2.5, ribs 2.5 more | 25.2 cm³ | outer face on the bed |
| bridge | 84 × 74.5 × 2 | 8.8 cm³ | flat |
| knob | 20 dia × 13.5 | 3.3 cm³ | upside down |
| power_pin | 3.6 dia × 20, flange 6 dia | 0.2 cm³ | lying down, with support under the shaft |

The volumes are those of the STL files: 129 cm³ in all, about 160 g of PETG if printed solid, less with infill.

What the OpenSCAD check covers (OpenSCAD 2026.12.25, `python3 cad/export_stl.py`, about six minutes): each file is one closed body with no zero-area triangles, and it is the shape the collision check ran on. "The same shape" is tested on a lattice of points 0.2 to 0.3 mm apart, along all three axes: no point is inside one shape and outside the other by more than 0.05 mm, and the two surfaces are nowhere more than 0.04 mm apart. That 0.04 mm is the rounded edges, which OpenSCAD writes as polygons lying just inside the true curve. A difference thinner than about 0.3 mm could slip between the lattice points.

`python3 cad/export_stl.py selftest` shows that the check refuses a bridge with one standoff hole left out. The script refuses to export when the `.scad` files are older than `pocket.py`: run `build.py` first.

What it does not cover: overhangs, bridges and supports. Those show up in the slicer. Three of the files (both shells and the knob) come out with slightly different triangles on every export, for the same solid, so git will show them as changed after each run.

The numbers on the pictures:

| No. | What |
|---|---|
| 1 | shell |
| 2 | front plate |
| 3 | bridge: the plate the display board is screwed to |
| 4 | knob |
| 5 | power pin: pushes the board's BAT_PWR button through the right wall |
| 6 | display board |
| 7 | dial (encoder) |
| 8 | 21700 cell, across the bottom, snapped between rails |
| 9 | radio carrier with the two RFM98PW and the splitter |
| 10 | SMA jack, top wall |
| 11 | radio processor (ESP32-S3-Zero); its USB-C is reachable through the right wall |
| 12 | boost module |
| 13 | GNSS module |
| 14 | GNSS antenna, against the top wall, facing up |
| 15 | USB-C socket of the extension lead, left wall |

Pictures: [front](renders/01_front.png), [back](renders/02_back.png), [exploded](renders/03_exploded.png), [back layer](renders/04_inside_back_layer.png), [front layer](renders/05_inside_front_layer.png), [right side](renders/06_right_side.png), [left side](renders/07_left_side.png), [top](renders/08_top.png), [printed parts](renders/09_printed_parts.png). The screen content in the front picture is made up and marked as such, and the lettering above the screen is drawn on the picture; the front plate model is plain.

Layers, from the back: the cell, radio carrier, radio processor, boost and GNSS module sit on the shell floor. The bridge is screwed onto four pilasters 26 mm above the floor. The display board hangs from the bridge by its own four standoffs, with its glass 0.6 mm into a 1.0 mm pocket of the front plate. The 0.4 mm left over takes a strip of 0.5 mm foam, so the six screws do not clamp the glass. The dial is fixed to the front plate by its nut.

Openings: SMA D-hole (top wall), USB-C socket (left wall), service USB-C of the radio processor, power pin and two pin holes for BOOT and RESET (right wall). **There is no seal anywhere.** P1 is for the bench and for dry days.

### Order of assembly

1. Solder the wiring with everything outside the enclosure and test it on the bench first.
2. Shell: push the power pin through its column from the inside. Screw the radio carrier to its four posts (one screw ends up under the USB-C socket, so this comes first). Fit the SMA jack, the USB-C socket and the two cell contacts. Stick the boost module, the GNSS module and the radio processor down with foam tape; the processor goes between its two rails, against the end stop.
3. Snap the cell in. After the front plate is on it cannot be reached.
4. Plug the 12-wire lead, the battery lead and the USB-C extension into the display board and pass them through the openings of the bridge. Only then screw the board to the bridge: four screws from below into the board's standoffs. Afterwards the sockets sit in a 4 mm gap and cannot be reached.
5. Lower the bridge onto the pilasters, four 3 × 8 screws.
6. Front plate: stick the foam strip into the glass pocket, fit the dial with its washer and nut. Lower the plate over the glass, six 3 × 12 screws. Push the knob on.

### To measure before printing

Each of these is a number I estimated, marked `[EST]` in `cad/pocket.py`.

- Height of the three side buttons above the board (`BUTTON_Z`) and how far they stand out past the board edge. The power pin and the two pin holes follow them. The pin is drawn 0.2 mm off the button with almost no way back: print it 1 mm longer and file it to fit, or it holds the button down for good.
- Size of the GNSS patch antenna. 25 × 25 × 8 mm is assumed; the listing does not say.
- The USB-C extension lead. Its plug hangs below the display board's port, through a notch in the bridge; it may be at most 6.4 mm thick, or it touches the glass, and 12 × 20 mm is assumed for the rest. Its panel socket decides the cutout in the left wall, and nothing holds that socket yet: choose a lead whose socket has a screw flange and add its two holes.
- The dial body against the two ribs of the front plate (6.9 mm from the shaft axis).
- Pilot holes for the 3 mm screws: 2.5 mm is assumed for printed PETG. Print one boss and try.
- Thread of the display board's standoffs (they look like M2.5; the drawing says only "Φ2.5").
- The protected cell you buy: the cradle takes 21.6 × 76 mm.
- Where the battery socket J1 and the 12-pin socket J8 of the display board open, to see which opening of the bridge each lead takes.

Known weak points of this first model, left as they are: the BOOT and RESET holes have no guide tubes, so a pin has 17 mm to wander before it meets the button; the knob is held on the shaft by friction only; the cell can lift about 1 mm under its snap rails; the bridge is a plain 2 mm plate and will give a little under a firm press on the screen; the rounded back edges of the shell print cleaner as chamfers.

### Not verified

- Whether the RFM98PW receives AIS at all. That is what `hardware/sx1276-ais-test` is for. If it does not, the radio block changes to Si4463 modules (3.3 V, one more control line each) and 5V_RF goes away; the enclosure reserves the same 46 × 44 × 16 mm either way.
- The charge current of the display board. Waveshare does not state it; the charger chip may be set near 2 A.
- That the boost module chosen disconnects its output when EN is low (the TPS61023 chip does, by its datasheet), and that the module has no pull-up of its own from EN to VIN. With one, R3 may not be able to switch it off and the radio side drains the cell. Measure EN to VIN with a meter.
- Whether the display board's charger can finish a charge while the radio side draws its 0.2 to 0.3 A from the same cell.
- Noise from the display, the boost module and the two processors into the receivers, which sit a few centimetres away. Stage 3 of the radio test plan measures it. A shield can over the radio carrier is likely to be needed.
- GNSS reception with the antenna facing the top wall. It suits a unit held upright; lying flat it looks at the horizon.
- No firmware exists for this wiring yet.

## Parts to add to the list

| Part | For |
|---|---|
| 5 V boost module with an EN pin (e.g. a TPS61023 MiniBoost) | U3 |
| Inline fuse holder and 3 A fuse | F1 |
| Ferrite bead or 10 µH inductor; 47 µF; two 10 µF; two 100 nF | L1, C1 and the radio supply |
| Resistors 47 kΩ × 2, 1.5 kΩ × 1, 1 kΩ × 2, 10 kΩ × 2, 22 kΩ × 1; capacitors 47 nF × 2; Schottky diode 1 A | R1-R7, R18, C4, C5, D3 |
| Foam tape 1.5 mm; foam strip 0.5 mm | modules on the floor; glass pocket |
| Two-way splitter, ADP-2-1W+ or SBTC-2-10+ | SPL1 |
| USB-C extension lead, right-angle plug, panel socket, 10-15 cm | the board's port to the left wall |
| SH1.0 12-pin lead; MX1.25 2-pin lead | J8 and J1 of the display board |
| Two cell contacts (one spring, one flat), about 10 mm wide | BT1 |
| Screws: 3 × 12 for plastic × 6, 3 × 8 for plastic × 4, M2.5 × 5 × 4, 2 × 4 for plastic × 4 | plate, bridge, display board, radio carrier |

## Variant: one ordered board instead of the hand wiring

`pcb/` holds a study of a board that a PCB maker builds and populates: [placement, to scale](pcb/placement.png), [power and processor](pcb/schematic_1_power_and_processor.png), [splitter, GNSS and leads](pcb/schematic_2_splitter_gnss_leads.png). Pictures: [the board](renders/10_pcb_board.png), [the board in the case](renders/11_pcb_in_the_case.png). The matching enclosure is `case/pocket_p1_pcb_variant.scad` (four posts under the board, the service USB-C cutout moved to the board's socket).

**This is a study, not ordering files.** It fixes what is on the board, how big it is and where the connectors come out. The tracks are not routed. Gerber files, the parts list with supplier numbers and the placement file have to be made in a PCB program (KiCad), which is not installed on this machine.

### What it replaces

One board, 66 × 80 mm with a 9 × 20 mm tab for the USB-C socket, 1.6 mm, parts on one side. It takes the place of the radio carrier, the ESP32-S3-Zero, the boost module, the GNSS breakout, the bought splitter and nearly all the hand wiring. What remains as leads: one 12-wire lead to the display board (J10 to J8, pin 1 to pin 1), one 5-wire lead to the dial (J11), the battery lead (J12), and two thin coax leads (J2 to the SMA jack, J3 to the GNSS antenna). The cell still feeds the display board directly, through the 3 A fuse F1 at the cell, with a branch to J12. The display board, the dial, the cell and the enclosure stay as they are.

| On the board | Part | Fitted by |
|---|---|---|
| U2 radio processor | ESP32-S3-MINI-1-N8 module, same GPIO numbers as the Zero | maker |
| U3 boost, 5.16 V | TPS61023, L2 1 µH, C17 10 µF, C18 and C19 22 µF, R13 768 kΩ, R14 100 kΩ, R3 1.5 kΩ on EN | maker |
| U7 regulator, 3.3 V | AP2112K-3.3, C20 and C21 1 µF. Enough for the processor with its Wi-Fi off and the GNSS module (about 0.15 A, 0.3 W of heat); not for Wi-Fi | maker |
| U4, U5 radios | RFM98PW-169S2, each with 10 µF, 100 nF and a 47 kΩ NSS pull-up | **you** (the maker does not stock this module) |
| Antenna splitter | L3, L4 68 nH; C10 27 pF; C11, C12 13 pF; R8 100 Ω | maker |
| U6 GNSS | ATGM336H-5N31 module, L5 47 nH to feed the antenna's amplifier, C13 10 µF | maker |
| J14 USB-C | 16-pin socket, R11 and R12 5.1 kΩ, R15 and R16 22 Ω, D2 protection diodes; VBUS not connected | maker |
| Supply filter | F2 1 A, L1 ferrite bead, C1 47 µF | maker |
| Dial filter, serial line | R4, R5 1 kΩ; R6, R7 10 kΩ; C4, C5 47 nF; R18 22 kΩ | maker |
| Buttons, light | SW2 BOOT, SW3 RESET, R9 10 kΩ, C14 1 µF, R17 10 kΩ, D1 and R10 | maker |
| Sockets | J10 JST SH 12 and J11 JST SH 5, both top entry (a side-entry J10 would face a pilaster of the enclosure); J12 JST PH 2; J2 and J3 U.FL | maker |

The sheets carry the pin numbers of the converter, of the GNSS module and of the processor module's supply, EN, IO0 and USB pins. The module pin numbers of its other lines are in `research_notes/Pocket prototype parts/pcb_variant_parts.md`, with the datasheets they come from.

Differences from the hand-wired prototype that the firmware has to know: the status light is a plain LED on IO21 (the Zero has an addressable one there), and USB VBUS is not connected, so the unit must be switched on to program U2.

### What ordering it would cost

Built from JLCPCB's published fee table on 2026-12-25, not from a quote (a quote needs the finished files). In USD, without shipping and import charges.

| Item | Five boards populated | Two populated (of five bare) |
|---|---|---|
| Five bare 4-layer boards | 8 | 8 |
| Assembly setup and stencil ("Economic", one side) | 10 | 10 |
| Loading fee, about 16 to 20 part types at 3.07 each | 49 to 61 | 49 to 61 |
| Parts, about 12 per board (9.6 for the eight parts priced, the rest an allowance for the small ones) | 60 | 24 |
| Solder joints | 2 | 1 |
| **Rough total** | **130 to 140** | **90 to 105** |

The two radios per board are bought and soldered separately. Shipping to the Canary Islands and the import charges there were not looked up.

What makes this table soft: only eight of the part types were looked up in JLCPCB's library (all eight are "extended", which is where the loading fee comes from); the other eight to twelve are my guess. The price page does not say in so many words that the fee is per part type. Whether every part is allowed in the cheap "Economic" assembly was not checked; if one is not, the order moves to "Standard" assembly, which by the same fee table costs about 50 USD more and wants rails on a board this size. The original JST PH socket was out of stock on the day; a copy was in stock.

Four layers rather than two: a 50 Ω track is 0.36 mm wide on JLCPCB's standard 4-layer stack and about 2.7 mm on a 2-layer board (their calculator's figures), and an unbroken ground layer under the radio side should help against the processor's noise. How much is not known: the fourth harmonic of the processor's 40 MHz crystal is 160 MHz, 2 MHz from the AIS channels. "Economic" assembly needs the standard stack, parts on one side, and at least two boards.

### What is calculated or assumed here, and must be checked

- **The splitter.** A lumped Wilkinson divider worked out for 162 MHz: exact values 69.5 nH, 13.9 pF, 27.8 pF, 100 Ω. With the stock values 68 nH and 13 pF it centres near 169 MHz on paper, and the half to one picofarad of the pads pulls that down toward 163 to 166 MHz; the loss from being off centre is under 0.1 dB. Use wire-wound 2 % inductors. Never built or measured: the first board needs a check with a network analyser.
- **The RFM98PW footprint.** HopeRF publishes the module drawing but no land pattern; pad sizes were read from a small drawing. Measure a real module before drawing the footprint. The large ground pad under the module (pin 17) cannot be reached with an iron: give it plated holes to solder from the back, or leave it unsoldered, which is acceptable for receive only.
- **GNSS module pins 5 (ON/OFF) and 6 (VBAT).** The manual says low on pin 5 switches the module off and that VBAT keeps the hot-start data; it does not say whether either may be left open. The sheet ties VBAT to 3.3 V and leaves pin 5 open. To confirm on the breakout you already have.
- **IO21 on the MINI-1 module** is assumed to be brought out; the pin number was not looked up.
- **The boost output** is 5.16 V nominal, 4.95 to 5.39 V with 1 % resistors and the chip's own tolerance. The low end is a hair under the radio's 5.0 V minimum; 0.1 % resistors give 5.03 to 5.30 V.
- **The processor module's antenna** points at the cell. Its Wi-Fi and Bluetooth are not used and should stay switched off; if they are ever wanted, the module has to move to an edge with free space around it, and U7 has to grow.

### Still to settle when the board is drawn for real

- **Reverse battery.** Nothing protects the board if the lead in J12 is wired the other way round, and JST PH leads are sold in both polarities. Add a P-channel MOSFET after F2 and a "+" mark.
- **Bring-up without the display board.** EN comes only through J10 and USB power is not connected, so the board cannot be powered alone. Add a solder jumper from VBAT to EN and test pads on 5V, 3V3_Z, EN and the serial line.
- **BOOT and RESET** cannot be reached with the enclosure closed; the variant shell has no openings for them.
- **The USB-C socket** sits 3 mm behind the outer wall face. Slim plugs only, as drawn.
- **The placement is a first arrangement, not a routed board.** No parts overlap, each module has its support parts on the side where its pins are, and the board with its parts goes into the enclosure with no collisions among the modelled solids. Plugs and leads are not modelled. Routing will move parts: the processor's radio lines leave on the side facing the USB socket and have to travel across the board to the radios, and the splitter is 5 mm from one radio's antenna pin and about 18 mm from the other's (harmless at 162 MHz on a 50 Ω track).
- Not shown on the sheets: voltage ratings of the capacitors, the saturation current of L2 (take 4 A or more), the part number of the USB protection diodes D2, and that the socket's two D+ pins and two D- pins are joined.
- Everything under "Not verified" above applies to this board too, first of all whether the RFM98PW can receive AIS. **Do not order this board before the bench test with one module has shown AIS messages.**

Sources for the dimensions and pin lists are in `research_notes/Pocket prototype parts/`.
