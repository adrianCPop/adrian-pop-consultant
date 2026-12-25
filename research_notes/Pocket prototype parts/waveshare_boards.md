# Waveshare boards: hardware fact sheet (2026-12-25)

Dimensions in mm. "Computed" = from drawing numbers; "scaled" = measured off the drawing, ±0.5.

## 1. ESP32-S3-Touch-LCD-2.8 (SKU 27690, touch version)

Sources: https://www.waveshare.com/wiki/ESP32-S3-Touch-LCD-2.8 · https://docs.waveshare.com/ESP32-S3-Touch-LCD-2.8 (and /FAQ) · https://www.waveshare.com/esp32-s3-touch-lcd-2.8.htm · **[S]** schematic https://files.waveshare.com/wiki/ESP32-S3-Touch-LCD-2.8/ESP32-S3-Touch-LCD-2.8.pdf · **[D]** drawing https://files.waveshare.com/wiki/ESP32-S3-Touch-LCD-2.8/ESP32-S3-Touch-LCD-2.8%202D.pdf · **[C]** https://github.com/adafruit/circuitpython/blob/main/ports/espressif/boards/waveshare_esp32_s3_touch_lcd_2_8/pins.c

**Orientation: BACK view, portrait, USB-C at bottom, antenna at top.** Left/right swap from the display side.

### a) Mechanical [D]
- Cover glass 50.54 × 73.06 (±0.05), corners R2.00. PCB 49.90 × 69.00.
- Glass overhangs PCB 1.9 at top; computed 2.16 at bottom, ~0.32 per side.
- Touch view area 43.80 × 58.20; LCD active area 43.20 × 57.60. View area starts 3.37 from glass side edge; active area ends 10.43 above glass bottom (USB end). Computed: active area 3.67 from sides, 5.03 from top.
- Thickness: lens 0.70; touch+LCD 3.60; glass face to PCB back 6.00; overall 10.00 (standoffs ≈4.0 above PCB).
- 4 metal standoffs "Φ2.5", centres 4.50 from PCB edges, pattern 41.00 × 60.00.

### b) Connectors and buttons [S][D]
| Item | Type | Pins | Position |
|---|---|---|---|
| USB-C | | | bottom edge centre (20.6 from left standoff), faces out |
| I2C J5 | SH1.0 4P | silk left→right: GND 3V3 SDA SCL | bottom edge, 9.00 from left standoff, faces out |
| UART J6 | SH1.0 4P | silk left→right: GND 3V3 TXD RXD | bottom edge, 32.0 from left standoff, faces out |
| J8 | SH1.0 12P | 1 GND, 2 VBus, 3 D−/IO19, 4 D+/IO20, 5 GND, 6 3V3, 7 SCL/IO10, 8 SDA/IO11, 9 TXD/IO43, 10 RXD/IO44, 11 IO18, 12 IO15 | lower left edge, pin 1 at USB end, plugs from interior |
| Battery J1 | MX1.25 2P (schematic "PH1.25 2P") | 1 BAT+, 2 GND; silk "+" = pin toward antenna end | right edge, ~56 from PCB top (scaled), plugs from interior |
| RTC cell J7 | SH1.0 2P | 1 +, 2 GND | right edge, ~48 from top (scaled) |
| Speaker J9 | 1.25 mm 4P | 1 VOLN, 2 VOLP, 3 VORP, 4 VORN | right edge, ~38.5 from top; volume trimmer at ~25.6 (scaled) |
| TF slot | push-in | | left edge, centre 38.84 from top |
| BOOT, RESET, BAT_PWR | side-push | | left edge, 12.34, 20.16, 27.98 from top (computed) |

### c) GPIO map [S], confirmed by [C]
- LCD ST7789: MOSI 45, SCK 40, CS 42, DC 41, RST 39, backlight 5 (MISO 46; wiki says NC).
- Touch (own I2C): SDA 1, SCL 3, INT 4, RST 2.
- Shared I2C (IMU QMI8658 0x6B, RTC PCF85063 0x51): SCL 10, SDA 11; IMU INT1 13, INT2 12; RTC INT 9.
- TF card: CLK 14, CMD/MOSI 17, D0/MISO 16, D3/CS 21.
- I2S audio (PCM5101, APA2068 amp; no buzzer): BCK 48, LRCK 38, DIN 47.
- Battery: key 6 (low = pressed), power hold 7 (high = on), ADC 8 (reads VBAT/3).
- BOOT 0; USB D− 19, D+ 20; UART0 TX 43 (499 Ω series), RX 44; 33–37 PSRAM.

**Free, brought out:** GPIO15 (J8-12), GPIO18 (J8-11), GPIO43 (J8-9, J6-2), GPIO44 (J8-10, J6-1). Conditional: GPIO19/20 (J8-3/4, shared with USB-C data), GPIO10/11 (I2C devices only).

UART header = UART0. USB-C is native USB (no bridge chip), a separate port.

### d) Power [S]
- USB 5 V → Schottky → VCC → ME6217C33M5G LDO (800 mA max, whole board) → 3V3 on all three headers.
- J8-2 "VBus" is the raw USB 5 V net: **no 5 V on battery alone**. On battery only 3V3 is available.
- Battery: single 3.7 V Li cell. Charger ETA6098, ISET 82 kΩ.
- Soft latch: on battery, BAT_PWR starts the board; firmware must hold GPIO7 high (low = off). On USB it runs regardless.

### e) Chip and antenna
ESP32-S3R8 chip + W25Q128 flash: 16 MB flash, 8 MB PSRAM. Ceramic antenna on the back at the top edge, ~22 from left (scaled); IPEX1 top-left, selected by a 0 Ω resistor.

## 2. ESP32-S3-Zero

Sources: https://www.waveshare.com/wiki/ESP32-S3-Zero · https://docs.waveshare.com/ESP32-S3-Zero · schematic https://files.waveshare.com/wiki/ESP32-S3-Zero/ESP32-S3-Zero-Sch.pdf · drawing https://files.waveshare.com/wiki/ESP32-S3-Zero/ESP32-S3-Zero-2D-size.jpg · pinout https://www.waveshare.com/img/devkit/ESP32-S3-Zero/ESP32-S3-Zero-details-inter.jpg

- PCB 18.00 × 23.50, corners R1.00. Edge pads pitch 2.54, rows 15.24 apart, first pad 1.59 from USB edge. USB-C shell 4.67 in from each side.
- Chip ESP32-S3FH4R2 (4 MB flash, 2 MB PSRAM). Ceramic antenna on top face, end opposite USB; keep uncovered.

Pinout, top view, USB up, top→bottom:
- Left edge: 5V, GND, 3V3(OUT), GP1, GP2, GP3, GP4, GP5, GP6.
- Right edge: TX (GP43), RX (GP44), GP13, GP12, GP11, GP10, GP9, GP8, GP7.
- Top-face inner pads, lower right: GP16, 15, 14.
- Back-face pads (Φ1.43, column 3.63 from edge, first 8.79 from USB edge, pitch 1.59): GP45, 42, 41, 40, 39, 38, 18, 17. No bottom-edge pads.

- Not on pads: GPIO0 (BOOT), 19/20 (USB), 21 (WS2812 LED), 33–37, 46–48.
- Strapping pins on pads (Espressif datasheet): GP3, GP45. Safe: GP1, 2, 4–18, 38–42.
- UART0: TX GP43, RX GP44. USB is native.
- Power: "5V" pad is USB VBUS directly, accepts 3.7–6 V. LDO ME6217C33M5G, 800 mA max; 3V3 pad is its output.

## Not found / uncertain
- Board 1 charge current: not stated. Sibling ETA6096 datasheet gives 2 A at 82 kΩ (https://wmsc.lcsc.com/wmsc/upload/file/pdf/v2/lcsc/2307171444_etasolution-ETA6096D3K_C7465538.pdf); verify before choosing a cell.
- Board 1 GPIO15/18: schematic also links them (0 Ω) to TF card D2/D1 with 10 k pull-ups; wiki lists those card pins as NC.
- Board 1 touch chip: V1 CST328, V2 CST3530 (docs); the schematic does not say which version it covers.
- Board 1 not found: standoff thread, battery cut-off voltage, 3V3 current left for external modules, connector heights, feeding 5 V into J8-2.
- Board 2 not found: thickness (a retailer lists 4.8, unverified), powering through the 3V3 pad.
