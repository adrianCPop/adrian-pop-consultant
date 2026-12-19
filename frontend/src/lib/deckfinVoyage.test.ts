import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const asset = (name: string) =>
  readFileSync(new URL("../../public/deckfin/" + name, import.meta.url), "utf8");

describe("Deckfin voyage lab", () => {
  it("keeps the existing AIS plot and links to the recorder from the product page", () => {
    const page = asset("index.html");
    for (const id of ["demo", "link", "architecture", "black-box", "build", "bom"]) {
      expect(page.includes('id="' + id + '"'), id).toBe(true);
    }
    expect(page).toContain('href="voyage.html"');
    expect(page).toContain('href="#black-box"');
    expect(page).toContain('src="ais.js?v=1"');
    expect(page).toContain("Captain’s Log");
    expect(page).toContain("Voyage Replay");
  });

  it("loads the simulator without connecting to the live tracker", () => {
    const lab = asset("voyage.html");
    expect(lab).toContain('href="./#black-box"');
    expect(lab).toContain('id="archive"');
    expect(lab).toContain('id="paper"');
    expect(lab).toContain('id="mark"');
    const js = asset("voyage.js");
    expect(() => new vm.Script(js)).not.toThrow();
    expect(js).toContain("indexedDB.open(");
    expect(js).toContain("switchView('bv')");
    expect(js).not.toMatch(/fetch\(|\/api\/voyage|sendBeacon|XMLHttpRequest/);
    for (const match of lab.matchAll(/(?:src|href)="(voyage\.(?:css|js))\?v=\d+"/g)) {
      expect(asset(match[1]).length).toBeGreaterThan(100);
    }
  });
});

it("records AIS, suppresses missing instruments and prevents live edits on past frames", () => {
  function element() {
    return {
      value: "", selectedIndex: 1, selectedOptions: [{ text: "Turning ferry" }],
      style: { setProperty() {} }, classList: { toggle() {}, add() {} },
      textContent: "", append() {}, replaceChildren() {}, setAttribute() {},
      focus() {}, addEventListener() {},
    };
  }
  const elements = new Map<string, ReturnType<typeof element>>();
  const context = vm.createContext({
    document: {
      body: element(), addEventListener() {}, createElement: element,
      getElementById(id: string) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
    },
    Option: class {}, TextEncoder, setInterval() {}, clearInterval() {},
  });
  const run = (js: string) => vm.runInContext(js, context);
  run(asset("voyage.js"));
  run("loaded = true; toggleRecord(); advance(5); setSource(2); advance(5)");
  expect(run("frames.some(f => f.bursts.length && f.ais[0].mmsi)")).toBe(true);
  expect(run("frames.at(-1).depth")).toBeNull();
  run("seekFrame(0)");
  expect(run("$('mark').disabled && $('addEntry').disabled")).toBe(true);
  run("$('latest').onclick(); $('mark').onclick()");
  expect(run("frames.at(-1).type")).toBe("Incident");
  run("stopRecord(); switchView('pv')");
  expect(run("canPrintLog()")).toBe(false);
  run("switchView('bv')");
  expect(run("canPrintLog()")).toBe(true);
});
