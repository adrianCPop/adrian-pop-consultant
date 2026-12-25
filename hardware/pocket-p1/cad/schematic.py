"""The three wiring sheets of Pocket P1. Run: python3 schematic.py

Every connection drawn here is also a row in ../README.md; if you change
one, change the other.
"""
import os

from sheet import Sheet

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "schematic")
YELLOW = "#fffbea"
GREY = "#f1f1f1"


def dot(s, p, color="#c0392b"):
    s.ax.plot([p[0]], [p[1]], marker="o", ms=5, color=color)


def diode(s, a, b, text):
    """A diode on a vertical line, conducting from a (below) to b (above)."""
    x, y0, y1 = a[0], a[1], b[1]
    m = (y0 + y1) / 2
    s.ax.plot([x, x], [y0, y1], color="#c0392b", lw=1.8)
    s.ax.fill([x - 0.55, x + 0.55, x], [m - 0.5, m - 0.5, m + 0.45], color="#1c2733", zorder=5)
    s.ax.plot([x - 0.55, x + 0.55], [m + 0.45, m + 0.45], color="#1c2733", lw=2.2, zorder=5)
    s.ax.text(x + 0.9, m, text, fontsize=8.5, color="#1c2733", va="center")


def power():
    s = Sheet("Pocket P1 · sheet 1 of 3 · Power", 64, 37,
              "One cell feeds the display board (which charges it) and a 5 V boost for the radio side.")
    bt = s.block("BT1  21700 cell, protected", 2.5, 19.5, 7, 5.5, right=[("+", ""), ("–", "")], pitch=2.6, first=4.2,
                 fill=YELLOW)
    plus, minus = bt["+"], bt["–"]
    s.flag(minus, "", "ground", "right", 1.2)
    vbat = (16.5, plus[1])
    s.resistor(plus, vbat, "F1  fuse 3 A")
    s.ax.text(vbat[0] + 0.4, vbat[1] + 0.7, "VBAT", fontsize=9, fontweight="bold", color="#c0392b")

    u1 = s.block("U1  display board", 21, 26, 10, 6, left=[("BAT+", "J1-1"), ("GND", "J1-2")],
                 right=[("3V3", "J8-6"), ("GND", "J8-5")], pitch=2.4, first=4.4,
                 note="ESP32-S3-Touch-LCD-2.8 · charger and USB-C on board")
    s.wire([vbat, (vbat[0], u1["BAT+"][1]), u1["BAT+"]], "power", dots=[vbat])
    s.flag(u1["GND"], "", "ground", "left" if False else "right", 1.0)
    s.flag((19.8, u1["BAT+"][1] - 2.4), "", "ground", "left", 1.0)
    s.flag(u1["3V3"], "3V3_D", "power", "right", 1.6)

    u3 = s.block("U3  boost module, 5.2 V", 21, 13, 10, 7.5, left=[("VIN", ""), ("EN", ""), ("GND", "")],
                 right=[("VOUT", "")], pitch=2.4, first=5.9,
                 note="TPS61023 MiniBoost or similar, with an EN pin")
    s.wire([vbat, (vbat[0], u3["VIN"][1]), u3["VIN"]], "power")
    en = u3["EN"]
    s.wire([en, (12.0, en[1])], "ctrl")
    s.flag((12.0, en[1]), "3V3_D", "power", "left", 1.4)
    s.resistor((14.0, en[1]), (14.0, en[1] - 4.2), "R3 1.5 k")
    s.flag((14.0, en[1] - 4.2), "", "ground", "down", 0.8)
    s.ax.plot([14.0], [en[1]], marker="o", ms=5, color="#7f8c8d")
    s.flag(u3["GND"], "", "ground", "left", 1.0)

    v5 = (39.0, u3["VOUT"][1])
    s.wire([u3["VOUT"], v5], "power", label="5V", label_at=(35.5, v5[1] + 0.7))
    u2 = s.block("U2  radio processor", 44, 26, 9, 6, left=[("5V", ""), ("GND", "")], right=[("3V3", "")],
                 pitch=2.4, first=4.4, note="ESP32-S3-Zero · its 3V3 pad is an output")
    diode(s, v5, (v5[0], u2["5V"][1]), "D3  Schottky\ndiode, 1 A")
    s.wire([(v5[0], u2["5V"][1]), u2["5V"]], "power")
    dot(s, v5)
    s.flag(u2["GND"], "", "ground", "left", 1.0)
    s.flag(u2["3V3"], "3V3_Z", "power", "right", 1.6)

    rf = (48.0, v5[1])
    s.resistor(v5, rf, "L1  ferrite bead")
    s.capacitor((rf[0], rf[1]), (rf[0], rf[1] - 4.0), "C1 47 µF")
    s.flag((rf[0], rf[1] - 4.0), "", "ground", "down", 0.8)
    u45 = s.block("U4, U5  radios", 54.5, v5[1] - 4.4, 7, 6.4, left=[("VCC  5", ""), ("GND  2,16,17", "")], pitch=2.4, first=4.4,
                  note="RFM98PW-169S2")
    s.wire([rf, u45["VCC  5"]], "power", dots=[rf], label="5V_RF", label_at=(50.9, rf[1] + 0.7))
    s.flag(u45["GND  2,16,17"], "", "ground", "left", 1.0)

    s.note(2.5, 8.6,
           "• U3 runs only while the display board is on: its EN pin follows 3V3_D.\n"
           "  R3 is low on purpose (see R18, sheet 2).\n"
           "• On battery alone the display board gives no 5 V (its VBus pin is USB only).\n"
           "• At each radio: 10 µF and 100 nF from pin 5 to ground, close to the module.\n"
           "• Radio pin 9 (3.3 V) is an OUTPUT of the module: leave it open.\n"
           "• 3V3_Z feeds the GNSS module and the two NSS pull-ups (sheet 2).\n"
           "• D3 keeps USB power from U2's service port away from U3 and the cell.\n"
           "• There is no hard off switch. Keep the fuse next to the cell.")
    s.note(38.0, 8.6,
           "To check before first power-up\n"
           "• polarity of J1 (the + mark on the board)\n"
           "• the charge current of the board (not stated;\n"
           "  the charger chip may be set near 2 A)\n"
           "• U3 gives 5.0 to 5.5 V, cuts its output when\n"
           "  EN is low, and has no pull-up from EN to VIN")
    s.legend(50, 35.0, [("power", "supply"), ("ctrl", "control")])
    return s


def radio():
    s = Sheet("Pocket P1 · sheet 2 of 3 · Radio side", 76, 50,
              "The radio processor reads both receivers and the GNSS module, and sends everything on as one serial stream.")
    right = [("GP12  SCK", ""), ("GP11  MOSI", ""), ("GP13  MISO", ""), None, None, None,
             ("GP10  NSS_A", ""), ("GP8  RST_A", ""), ("GP1  DCLK_A", ""), ("GP2  DATA_A", ""), None, None, None,
             ("GP9  NSS_B", ""), ("GP7  RST_B", ""), ("GP4  DCLK_B", ""), ("GP5  DATA_B", "")]
    left = [("TX  GP43", ""), ("RX  GP44", ""), None, None, ("GP6", ""), ("GP14", ""), None, ("3V3", ""), ("5V", ""), ("GND", "")]
    u2 = s.block("U2  ESP32-S3-Zero", 27, 7, 12, 36, left=left, right=right, pitch=2.0, first=34.0)

    def radio_block(name, y):
        return s.block(name, 53, y, 9.5, 15.5,
                       left=[("SCK", 12), ("MOSI", 11), ("MISO", 10), ("NSS", 13), ("RESET", 14), ("DCLK", 7), ("DATA", 8)],
                       right=[("ANT  1", "", 13.5), ("VCC  5", "", 9.5), ("GND  2,16,17", "", 7.5)], pitch=2.0, first=13.5)

    a = radio_block("U4  RFM98PW  channel A", 27.0)
    b = radio_block("U5  RFM98PW  channel B", 6.0)

    # the three shared SPI lines: a trunk each, a branch to each radio
    for i, (gp, name) in enumerate(((12, "SCK"), (11, "MOSI"), (13, "MISO"))):
        pin = u2["GP%d  %s" % (gp, name)]
        x = 42.0 + i * 1.3
        ya, yb = a[name][1], b[name][1]
        s.wire([pin, (x, pin[1])], "spi")
        s.wire([(x, max(pin[1], ya)), (x, yb), b[name]], "spi", dots=[(x, ya)] if pin[1] > ya else [(x, pin[1])])
        s.wire([(x, ya), a[name]], "spi")

    def link(pin_name, target, x, kind):
        p = u2[pin_name]
        s.wire([p, (x, p[1]), (x, target[1]), target], kind)

    link("GP10  NSS_A", a["NSS"], 47.0, "ctrl")
    link("GP8  RST_A", a["RESET"], 48.0, "ctrl")
    link("GP1  DCLK_A", a["DCLK"], 49.0, "data")
    link("GP2  DATA_A", a["DATA"], 50.0, "data")
    link("GP9  NSS_B", b["NSS"], 50.0, "ctrl")
    link("GP7  RST_B", b["RESET"], 49.0, "ctrl")
    link("GP4  DCLK_B", b["DCLK"], 48.0, "data")
    link("GP5  DATA_B", b["DATA"], 47.0, "data")

    # pull-ups on the two select lines
    for name, ref in (("GP10  NSS_A", "R1 47 k"), ("GP9  NSS_B", "R2 47 k")):
        p = u2[name]
        s.resistor((40.8, p[1]), (40.8, p[1] + 2.8), ref)
        s.ax.plot([40.8], [p[1]], marker="o", ms=5, color="#7f8c8d")
        s.flag((40.8, p[1] + 2.8), "3V3_Z", "power", "up", 0.5)

    for blk in (a, b):
        s.flag(blk["VCC  5"], "5V_RF", "power", "right", 1.4)
        s.flag(blk["GND  2,16,17"], "", "ground", "right", 1.2)

    # antenna path
    spl = s.block("SPL1  splitter", 68.5, 21.5, 4.6, 5.6, left=[("1", "", 4.4), ("2", "", 1.2)], top=[("S", "", 2.3)],
                  fill=YELLOW, note="ADP-2-1W+")
    s.wire([a["ANT  1"], (65.5, a["ANT  1"][1]), (65.5, spl["1"][1]), spl["1"]], "rf")
    s.wire([b["ANT  1"], (65.5, b["ANT  1"][1]), (65.5, spl["2"][1]), spl["2"]], "rf")
    sma = s.block("J2  SMA jack", 68.5, 34.0, 4.6, 3.2, bottom=[("in", "", 2.3)], fill=YELLOW)
    s.wire([spl["S"], sma["in"]], "rf", label="RG316", label_at=(72.6, 30.6))
    s.ax.text(70.8, 40.0, "to the 162 MHz\nantenna", fontsize=8.5, color="#d35400", ha="center", va="center")

    # GNSS: its pins sit level with the pins they go to
    g = s.block("U6  GNSS  ATGM336H-5N", 4, 22, 8.5, 13.5, right=[("TXD", ""), ("PPS", ""), ("RXD", ""), ("VCC", ""), ("GND", "")],
                pitch=2.0, first=11.0)
    s.wire([g["TXD"], u2["GP6"]], "serial", label="9600 baud", label_at=(19.5, g["TXD"][1] + 0.6))
    s.wire([g["PPS"], u2["GP14"]], "serial", dashed=True, label="optional", label_at=(19.5, g["PPS"][1] + 0.6))
    s.ax.text(g["RXD"][0] + 0.3, g["RXD"][1], "not connected", fontsize=8, color="#6b7b8c", va="center")
    s.wire([g["VCC"], u2["3V3"]], "power", label="3V3_Z", label_at=(19.5, g["VCC"][1] + 0.6))
    s.flag(g["GND"], "", "ground", "right", 1.2)
    s.flag(u2["5V"], "5V", "power", "left", 1.6)
    s.flag(u2["GND"], "", "ground", "left", 1.2)

    # link to the display board
    tx = u2["TX  GP43"]
    s.wire([tx, (22.0, tx[1])], "serial")
    s.resistor((15.0, tx[1]), (22.0, tx[1]), "R18 22 k")
    s.wire([(15.0, tx[1]), (12.0, tx[1])], "serial")
    s.ax.annotate("", xy=(9.6, tx[1]), xytext=(12.0, tx[1]), arrowprops=dict(arrowstyle="-|>", color="#8e44ad", lw=1.8))
    s.ax.text(9.2, tx[1], "to U1 IO44 (J8-10), sheet 3\none serial stream:\nGPS and AIS sentences", fontsize=8.5, color="#8e44ad", ha="right", va="center")
    s.ax.text(u2["RX  GP44"][0] - 0.3, u2["RX  GP44"][1], "spare", fontsize=8, color="#6b7b8c", va="center", ha="right")

    s.note(3.0, 18.6,
           "• R1, R2 sit at the radios. They keep both radios deaf\n"
           "  to the bus while the processor restarts or is being\n"
           "  programmed.\n"
           "• Radio pins 3, 4, 6, 15 (DIO3, DIO4, DIO0, DIO5) and\n"
           "  pin 9 (3.3 V output) stay open.\n"
           "• GP3 and GP45 are strapping pins: not used.\n"
           "• The firmware never enters a transmit mode. Each radio\n"
           "  has an antenna or a 50 Ω load whenever it is powered.\n"
           "• The splitter costs each receiver about 3.3 dB.\n"
           "• R18 with R3 (sheet 1): when the display board is off,\n"
           "  what leaks through this line stays under 0.3 V at the\n"
           "  boost's EN pin, so the radio side really switches off.")
    s.legend(62.5, 48.4, [("spi", "SPI bus, shared"), ("data", "received bits and their clock"), ("ctrl", "select, reset"),
                        ("serial", "serial"), ("rf", "antenna, 50 Ω")])
    return s


def display():
    s = Sheet("Pocket P1 · sheet 3 of 3 · Display board and dial", 66, 37.5,
              "The display board has four free pins, all on its 12-pin connector J8: the dial and the serial stream.")
    right = [("GND ", 1), ("VBus", 2), ("IO19  USB D–", 3), ("IO20  USB D+", 4), ("GND", 5), ("3V3", 6), ("IO10  SCL", 7),
             ("IO11  SDA", 8), ("IO43", 9), ("IO44", 10), ("IO18", 11), ("IO15", 12)]
    u1 = s.block("U1  ESP32-S3-Touch-LCD-2.8,  connector J8", 11, 5, 13, 25, right=right,
                 left=[("BAT+  J1-1", ""), ("GND  J1-2", ""), None, None, ("USB-C", "")], pitch=1.9, first=23.2)
    for name in ("VBus", "IO19  USB D–", "IO20  USB D+", "IO10  SCL", "IO11  SDA"):
        p = u1[name]
        s.ax.text(p[0] + 0.3, p[1], "not used", fontsize=8, color="#6b7b8c", va="center")
    s.flag(u1["GND "], "", "ground", "right", 1.2)
    s.flag(u1["GND"], "", "ground", "right", 1.2)
    s.flag(u1["3V3"], "3V3_D", "power", "right", 1.6)
    s.flag(u1["BAT+  J1-1"], "VBAT", "power", "left", 1.6)
    s.flag(u1["GND  J1-2"], "", "ground", "left", 1.2)
    usb = u1["USB-C"]
    s.wire([usb, (7.2, usb[1])], "ctrl")
    s.ax.text(1.4, usb[1] - 0.9, "extension lead to the\nsocket in the left wall:\ncharging, programming", fontsize=8.5,
              color="#33414f", ha="left", va="top")

    # serial stream from the radio processor
    rx = u1["IO44"]
    s.ax.annotate("", xy=(25.4, rx[1]), xytext=(31.2, rx[1]), arrowprops=dict(arrowstyle="-|>", color="#8e44ad", lw=1.8))
    s.ax.text(33.4, rx[1], "serial stream from U2 TX (sheet 2), 115200 baud", fontsize=8.5, color="#8e44ad",
              ha="left", va="center", bbox=dict(fc="white", ec="none", pad=1.0))

    enc = s.block("SW1  dial  PEC11R-4215F-S0024", 52, 10.5, 9, 19.5, fill=YELLOW,
                  left=[("A", "", 16.5), ("B", "", 9.5), ("C", "", 7.0), ("SW 1", "", 2.5), ("SW 2", "", 0.9)])

    def channel(pin, term, x_up, rs, rp, c):
        """display pin -- series resistor -- dial terminal; pull-up at the terminal, capacitor at the pin"""
        p, t = u1[pin], enc[term]
        y = t[1]
        s.wire([p, (x_up, p[1]), (x_up, y), (36.0, y)], "data", dots=[(34.0, y)])
        s.capacitor((34.0, y), (34.0, y - 2.6), c)
        s.flag((34.0, y - 2.6), "", "ground", "down", 0.6)
        s.resistor((36.0, y), (43.0, y), rs)
        s.wire([(43.0, y), t], "data", dots=[(46.0, y)])
        s.resistor((46.0, y), (46.0, y + 3.0), rp)
        s.flag((46.0, y + 3.0), "3V3_D", "power", "up", 0.6)

    channel("IO15", "A", 31.0, "R4 1 k", "R6 10 k", "C4 47 nF")
    channel("IO18", "B", 32.2, "R5 1 k", "R7 10 k", "C5 47 nF")
    s.flag(enc["C"], "", "ground", "left", 1.2)
    sw = u1["IO43"]
    s.wire([sw, enc["SW 1"]], "ctrl", label="push: low when pressed", label_at=(40.5, sw[1] + 0.6))
    s.flag(enc["SW 2"], "", "ground", "left", 1.2)

    s.note(34.0, 8.6,
           "• Bourns suggests 10 k in series and 10 nF. Here it is 1 k and 47 nF: the board may have its own 10 k\n"
           "  pull-ups on IO15 and IO18, and with 10 k in series a closed contact would then only reach half the supply.\n"
           "• IO43 and IO44 are the board's UART0. The firmware must log over USB, not over UART0.\n"
           "• IO43 has 499 Ω in series on the board, so pressing the dial during start-up does no harm.\n"
           "• The serial line comes through R18 22 k (sheet 2).\n"
           "• On battery the firmware must hold IO7 high, or the board switches off when BAT_PWR is released.", size=8.2)
    s.legend(52, 35.9, [("data", "dial channels"), ("ctrl", "push switch, USB"), ("serial", "serial")])
    return s


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, sheet in (("1_power", power()), ("2_radio", radio()), ("3_display_and_dial", display())):
        sheet.save(os.path.join(OUT, name + ".png"), os.path.join(OUT, name + ".svg"))
        print("wrote", name)


if __name__ == "__main__":
    main()
