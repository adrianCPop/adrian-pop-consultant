"""Wiring sheets of the ordered board (the PCB variant). Run: python3 pcb_schematic.py

These sheets show what is NEW on the board compared with the hand-wired
prototype. The lines between the radio processor and the two radios are the
same as on sheet 2 of ../schematic and are not drawn again.
"""
import os

from sheet import Sheet

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pcb")
YELLOW = "#fffbea"
GREY = "#7f8c8d"


def dot(s, p, color="#c0392b"):
    s.ax.plot([p[0]], [p[1]], marker="o", ms=5, color=color)


def power():
    s = Sheet("Pocket P1 · ordered board · sheet 1 of 2 · Power and processor", 84, 53,
              "The boost converter, the regulator and the processor module, each with the small parts its datasheet asks for.")
    # ---- battery in
    j = s.block("J12  battery lead", 2.5, 35.2, 6.5, 5.5, right=[("+", 1), ("–", 2)], pitch=2.6, first=4.2, fill=YELLOW)
    s.flag(j["–"], "", "ground", "right", 1.2)
    vb = (17.0, j["+"][1])
    s.resistor(j["+"], vb, "F2  fuse 1 A")
    s.ax.text(vb[0], vb[1] + 0.9, "VBAT", fontsize=9, fontweight="bold", color="#c0392b", ha="center")

    # ---- boost converter
    u3 = s.block("U3  TPS61023", 26, 31.5, 11, 9.5, left=[("VIN", 3), ("GND", 4), ("EN", 2)],
                 right=[("SW", 5), ("VOUT", 6), ("FB", 1)], pitch=3.0, first=7.9,
                 note="boost converter, 5.2 V out")
    vin = u3["VIN"]
    s.wire([vb, vin], "power", dots=[vb, (19.5, vin[1])])
    s.capacitor((19.5, vin[1]), (19.5, vin[1] - 3.2), "C17 10 µF")
    s.flag((19.5, vin[1] - 3.2), "", "ground", "down", 0.5)
    # inductor from VIN to SW, drawn over the top of the chip
    top = 46.0
    s.wire([vb, (vb[0], top), (27.0, top)], "power")
    s.resistor((27.0, top), (36.0, top), "L2  1 µH")
    s.wire([(36.0, top), (40.0, top), (40.0, u3["SW"][1]), u3["SW"]], "power")
    en = u3["EN"]
    s.wire([en, (12.0, en[1])], "ctrl", dots=[])
    dot(s, (14.5, en[1]), GREY)
    s.flag((12.0, en[1]), "3V3_D", "power", "left", 1.4)
    s.resistor((14.5, en[1]), (14.5, en[1] - 4.4), "R3 1.5 k")
    s.flag((14.5, en[1] - 4.4), "", "ground", "down", 0.6)
    s.flag(u3["GND"], "", "ground", "left", 1.0)
    vo = u3["VOUT"]
    n5 = (52.0, vo[1])
    s.wire([vo, n5], "power", label="5V", label_at=(49.6, vo[1] + 0.8), dots=[(43.0, vo[1]), (47.0, vo[1])])
    fb = u3["FB"]
    s.resistor((43.0, vo[1]), (43.0, fb[1]), "R13 768 k")
    s.wire([fb, (43.0, fb[1])], "ctrl")
    dot(s, (43.0, fb[1]), GREY)
    s.resistor((43.0, fb[1]), (43.0, fb[1] - 4.0), "R14 100 k")
    s.flag((43.0, fb[1] - 4.0), "", "ground", "down", 0.6)
    s.capacitor((47.0, vo[1]), (47.0, vo[1] - 3.6), "C18, C19\n2 × 22 µF")
    s.flag((47.0, vo[1] - 3.6), "", "ground", "down", 0.6)

    # ---- regulator for the processor and the GNSS module
    u7 = s.block("U7  3.3 V regulator", 58, 32.5, 9, 7.5, left=[("IN", ""), ("EN", ""), ("GND", "")], right=[("OUT", "")],
                 pitch=2.4, first=5.9, note="600 mA, low drop-out")
    s.wire([n5, (52.0, u7["IN"][1]), u7["IN"]], "power", dots=[n5, (54.5, u7["IN"][1])])
    s.wire([(54.5, u7["IN"][1]), (54.5, u7["EN"][1]), u7["EN"]], "power")
    s.flag(u7["GND"], "", "ground", "left", 1.0)
    s.capacitor((52.0, vo[1]), (52.0, vo[1] - 3.6), "C20 1 µF")
    s.flag((52.0, vo[1] - 3.6), "", "ground", "down", 0.6)
    out = u7["OUT"]
    s.wire([out, (72.5, out[1])], "power", dots=[(70.5, out[1])])
    s.flag((72.5, out[1]), "3V3_Z", "power", "right", 1.6)
    s.capacitor((70.5, out[1]), (70.5, out[1] - 3.6), "C21 1 µF")
    s.flag((70.5, out[1] - 3.6), "", "ground", "down", 0.6)

    # ---- filtered 5 V for the radios
    f0 = (52.0, 25.5)
    s.wire([(52.0, vo[1] - 3.6 + 3.6), (52.0, vo[1])], "power")
    s.flag((56.0, f0[1]), "5V", "power", "left", 1.6)
    s.resistor((56.0, f0[1]), (64.0, f0[1]), "L1  ferrite bead")
    s.wire([(64.0, f0[1]), (72.5, f0[1])], "power", dots=[(67.0, f0[1])])
    s.capacitor((67.0, f0[1]), (67.0, f0[1] - 3.6), "C1 47 µF")
    s.flag((67.0, f0[1] - 3.6), "", "ground", "down", 0.6)
    s.flag((72.5, f0[1]), "5V_RF", "power", "right", 1.6)

    # ---- processor
    u2 = s.block("U2  ESP32-S3-MINI-1", 26, 3.5, 14, 15,
                 left=[("3V3", 3), ("GND", "1, 2..."), None, ("EN", 45), ("IO0", 4)],
                 right=[("IO19  USB D–", 23), ("IO20  USB D+", 24), None, ("IO21", ""), None, ("radio and GNSS pins", "")],
                 pitch=2.2, first=13.0, note="same GPIO numbers as the ESP32-S3-Zero of the wired prototype")
    p33 = u2["3V3"]
    s.wire([p33, (16.0, p33[1])], "power", dots=[(19.0, p33[1]), (22.0, p33[1])])
    s.flag((16.0, p33[1]), "3V3_Z", "power", "left", 1.4)
    s.capacitor((22.0, p33[1]), (22.0, p33[1] + 3.6), "C15, C16\n100 nF + 22 µF")
    s.flag((22.0, p33[1] + 3.6), "", "ground", "up", 0.6)
    s.flag(u2["GND"], "", "ground", "left", 1.0)
    pe = u2["EN"]
    s.wire([(19.0, p33[1]), (19.0, pe[1] + 0.0)], "ctrl")
    s.resistor((19.0, p33[1]), (19.0, pe[1]), "R9 10 k")
    s.wire([pe, (12.0, pe[1])], "ctrl")
    dot(s, (19.0, pe[1]), GREY)
    dot(s, (15.5, pe[1]), GREY)
    s.capacitor((15.5, pe[1]), (15.5, pe[1] + 3.4), "C14 1 µF")
    s.flag((15.5, pe[1] + 3.4), "", "ground", "up", 0.6)
    s.ax.text(11.6, pe[1], "SW3  RESET\nto ground", fontsize=8.5, color="#33414f", ha="right", va="center")
    p0 = u2["IO0"]
    s.wire([p0, (22.5, p0[1])], "ctrl")
    s.ax.text(22.1, p0[1] - 0.1, "SW2 BOOT to ground, R17 10 k to 3V3_Z", fontsize=8.5, color="#33414f", ha="right", va="center")

    usb = s.block("J14  USB-C socket", 58, 5.5, 9, 13, left=[("D–", "", 11.0), ("D+", "", 8.8), ("VBUS", "", 4.0)],
                  right=[("CC1", "", 9.1), ("CC2", "", 6.2), ("GND, shell", "", 1.8)], fill=YELLOW)
    s.wire([u2["IO19  USB D–"], usb["D–"]], "data", label="R15, R16: 22 Ω in each line · D2: protection diodes", label_at=(49.0, usb["D–"][1] + 0.8))
    s.wire([u2["IO20  USB D+"], usb["D+"]], "data")
    for name, ref in (("CC1", "R11 5.1 k"), ("CC2", "R12 5.1 k")):
        p = usb[name]
        s.wire([p, (p[0] + 1.6, p[1])], "ctrl")
        s.ax.text(p[0] + 2.0, p[1], ref + " to ground", fontsize=8.5, color="#33414f", ha="left", va="center")
    s.ax.text(usb["VBUS"][0] - 0.3, usb["VBUS"][1], "not connected", fontsize=8.5, color="#6b7b8c", ha="right", va="center")
    s.flag(usb["GND, shell"], "", "ground", "right", 1.0)
    led = u2["IO21"]
    s.wire([led, (44.0, led[1])], "ctrl")
    s.ax.text(44.4, led[1], "R10 1 k and D1 (status light) to ground", fontsize=8.5, color="#33414f", ha="left", va="center")
    rp = u2["radio and GNSS pins"]
    s.wire([rp, (44.0, rp[1])], "spi")
    s.ax.text(44.4, rp[1], "to the radios and the GNSS module: sheet 2", fontsize=8.5, color="#2471a3", ha="left", va="center")

    s.note(2.5, 26.5,
           "• U3 runs only while the display board is on: EN follows 3V3_D,\n"
           "  which arrives through J10 (sheet 2). R3 is low on purpose: with\n"
           "  R18 22 k it keeps EN under 0.3 V when that board is off.\n"
           "• J12 has no protection against a reversed battery lead yet.\n"
           "• R13 and R14 set the output: 0.595 V × (1 + 768/100) = 5.16 V.\n"
           "• USB VBUS is left open on purpose, so a USB lead can never\n"
           "  feed the battery side. To program U2 the unit must be on.\n"
           "• The antenna end of U2 hangs over bare board with no copper.",
           size=8.6)
    s.legend(70, 51.2, [("power", "supply"), ("ctrl", "control"), ("data", "USB data")])
    return s


def radio():
    s = Sheet("Pocket P1 · ordered board · sheet 2 of 2 · Antenna splitter, GNSS and the two leads", 80, 50,
              "U2 to the two radios is wired exactly as on sheet 2 of the hand-wired prototype. This sheet shows what the board adds.")
    # ---- splitter
    j2 = s.block("J2  U.FL socket", 3, 33.5, 6.5, 4.5, right=[("in", "", 2.25)], fill=YELLOW, note="lead to the SMA jack")
    n = (15.0, j2["in"][1])
    s.wire([j2["in"], n], "rf", dots=[n, (12.5, n[1])])
    s.capacitor((12.5, n[1]), (12.5, n[1] - 3.6), "C10 27 pF")
    s.flag((12.5, n[1] - 3.6), "", "ground", "down", 0.6)
    ya, yb = n[1] + 4.5, n[1] - 4.5
    for y, lref, cref, radio in ((ya, "L3 68 nH", "C11 13 pF", "U4 pin 1  (ANT, channel A)"), (yb, "L4 68 nH", "C12 13 pF", "U5 pin 1  (ANT, channel B)")):
        s.wire([n, (15.0, y), (17.0, y)], "rf")
        s.resistor((17.0, y), (25.0, y), lref)
        s.wire([(25.0, y), (36.0, y)], "rf", dots=[(27.5, y), (31.5, y)])
        up = y > n[1]
        cy = y + 3.6 if up else y - 3.6
        s.capacitor((31.5, y), (31.5, cy), cref)
        s.flag((31.5, cy), "", "ground", "up" if up else "down", 0.6)
        s.ax.annotate("", xy=(38.0, y), xytext=(36.0, y), arrowprops=dict(arrowstyle="-|>", color="#d35400", lw=1.8))
        s.ax.text(38.5, y, radio, fontsize=9, color="#d35400", ha="left", va="center")
    s.resistor((27.5, ya), (27.5, yb), "R8 100 Ω")
    s.ax.text(3, 43.3, "Antenna splitter", fontsize=11.5, fontweight="bold", color="#1c2733")

    # ---- GNSS
    g = s.block("U6  ATGM336H-5N", 60, 30.5, 9.5, 11.5,
                left=[("RF_IN", 11), None, ("VCC_RF", 14), ("VCC", 8), ("VBAT", 6), ("GND", "1, 10, 12")],
                right=[("TXD", 2), ("1PPS", 4), ("RXD", 3)], pitch=1.9, first=10.0)
    j3 = s.block("J3  U.FL", 46.5, g["RF_IN"][1] - 1.5, 5, 3, right=[("in", "", 1.5)], fill=YELLOW, note="GNSS antenna")
    s.wire([j3["in"], g["RF_IN"]], "rf", dots=[(56.0, g["RF_IN"][1])])
    s.wire([g["VCC_RF"], (56.0, g["VCC_RF"][1])], "power")
    s.resistor((56.0, g["VCC_RF"][1]), (56.0, g["RF_IN"][1]), "")
    s.ax.text(55.2, g["VCC_RF"][1] + 0.3, "L5  47 nH inductor:\nfeeds the antenna's\namplifier", fontsize=8, color="#33414f", ha="right", va="top")
    s.flag(g["VCC"], "3V3_Z", "power", "left", 1.4)
    s.wire([g["VBAT"], (57.5, g["VBAT"][1]), (57.5, g["VCC"][1])], "power", dots=[(57.5, g["VCC"][1])])
    s.flag(g["GND"], "", "ground", "left", 1.0)
    for name, text in (("TXD", "to U2 GP6, 9600 baud"), ("1PPS", "to U2 GP14"), ("RXD", "not connected")):
        p = g[name]
        s.wire([p, (72.0, p[1])], "serial" if name != "RXD" else GREY)
        s.ax.text(72.4, p[1], text, fontsize=8.5, color="#8e44ad" if name != "RXD" else "#6b7b8c", ha="left", va="center")

    # ---- lead to the display board
    pins = [("1  GND", ""), ("2  VBus", ""), ("3  IO19", ""), ("4  IO20", ""), ("5  GND", ""), ("6  3V3", ""),
            ("7  SCL", ""), ("8  SDA", ""), ("9  IO43", ""), ("10  IO44", ""), ("11  IO18", ""), ("12  IO15", "")]
    j10 = s.block("J10  lead to the display board (its J8)", 5, 3, 9, 21.5, right=pins, pitch=1.7, first=19.8, fill=YELLOW)
    for name in ("2  VBus", "3  IO19", "4  IO20", "7  SCL", "8  SDA"):
        p = j10[name]
        s.ax.text(p[0] + 0.3, p[1], "not used", fontsize=8, color="#6b7b8c", va="center")
    s.flag(j10["1  GND"], "", "ground", "right", 1.0)
    s.flag(j10["5  GND"], "", "ground", "right", 1.0)
    s.flag(j10["6  3V3"], "3V3_D", "power", "right", 1.6)
    rx = j10["10  IO44"]
    s.ax.annotate("", xy=(rx[0] + 0.2, rx[1]), xytext=(20.0, rx[1]), arrowprops=dict(arrowstyle="-|>", color="#8e44ad", lw=1.8))
    s.ax.text(20.4, rx[1], "from U2 TX (GP43) through R18 22 k: GPS and AIS sentences", fontsize=8.5, color="#8e44ad", va="center",
              bbox=dict(fc="white", ec="none", pad=0.8))

    j11 = s.block("J11  lead to the dial", 64, 5.5, 8, 14, fill=YELLOW,
                  left=[("1  A", "", 12.0), ("2  B", "", 7.0), ("3  C", "", 4.9), ("4  SW 1", "", 2.8), ("5  SW 2", "", 0.9)])

    def channel(pin, term, x_up, rs, rp, c):
        p, t = j10[pin], j11[term]
        y = t[1]
        s.wire([p, (x_up, p[1]), (x_up, y), (44.0, y)], "data", dots=[(41.0, y)])
        s.capacitor((41.0, y), (41.0, y - 2.4), c)
        s.flag((41.0, y - 2.4), "", "ground", "down", 0.5)
        s.resistor((44.0, y), (51.0, y), rs)
        s.wire([(51.0, y), t], "data", dots=[(56.5, y)])
        s.resistor((56.5, y), (56.5, y + 2.8), rp)
        s.flag((56.5, y + 2.8), "3V3_D", "power", "up", 0.5)

    channel("12  IO15", "1  A", 34.5, "R4 1 k", "R6 10 k", "C4 47 nF")
    channel("11  IO18", "2  B", 36.5, "R5 1 k", "R7 10 k", "C5 47 nF")
    s.flag(j11["3  C"], "", "ground", "left", 1.0)
    sw = j10["9  IO43"]
    t = j11["4  SW 1"]
    s.wire([sw, (32.5, sw[1]), (32.5, t[1]), t], "ctrl", label="push: low when pressed", label_at=(47.0, t[1] + 0.6))
    s.flag(j11["5  SW 2"], "", "ground", "left", 1.0)

    s.note(46.0, 27.6,
           "• The splitter is a 'lumped Wilkinson divider' worked out for 162 MHz:\n"
           "  exact values 69.5 nH, 13.9 pF, 27.8 pF, 100 Ω. Calculated, not measured:\n"
           "  the first board has to be checked with a network analyser.\n"
           "• It replaces the bought splitter. Loss is a little over 3 dB per receiver.\n"
           "• U6: C13 10 µF at pin 8. Pins 5, 7, 9, 13, 15-18 stay open.\n"
           "• The lead to the display board carries pin 1 to pin 1. Many ready-made\n"
           "  leads are crossed (pin 1 to pin 12): check before plugging in.",
           size=8.4)
    s.legend(66, 48.4, [("rf", "antenna, 50 Ω"), ("data", "dial channels"), ("ctrl", "push switch"), ("serial", "serial")])
    return s


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, sheet in (("schematic_1_power_and_processor", power()), ("schematic_2_splitter_gnss_leads", radio())):
        sheet.save(os.path.join(OUT, name + ".png"), os.path.join(OUT, name + ".svg"))
        print("wrote", name)


if __name__ == "__main__":
    main()
