import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadGalvanikBundle() {
  const chem = fs.readFileSync(path.resolve(ROOT, "data/galvanik_chem.js"), "utf8");
  const part = fs.readFileSync(path.resolve(ROOT, "data/galvanik_particles.js"), "utf8");
  const gz = fs.readFileSync(path.resolve(ROOT, "data/galvanische_zellen.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(chem + "\n" + part + "\n" + gz + "\n" + app, sandbox);
  return {
    db: sandbox.VERSUCHS_DATENBANK,
    C: sandbox.GZChem,
    WB: sandbox.WORKBENCH_MODULES,
    App: sandbox.VersuchsDBApp
  };
}

function makeMockElement() {
  const classes = new Set();
  const attrs = {};
  const listeners = new Map();
  return {
    innerHTML: "",
    textContent: "",
    hidden: false,
    open: false,
    disabled: false,
    value: "",
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, f) {
        const next = f === undefined ? !classes.has(c) : Boolean(f);
        if (next) classes.add(c);
        else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    removeAttribute(k) { delete attrs[k]; },
    addEventListener(t, fn) {
      if (!listeners.has(t)) listeners.set(t, []);
      listeners.get(t).push(fn);
    },
    removeEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    trigger(type, eventObj) {
      for (const fn of listeners.get(type) || []) fn(eventObj);
    }
  };
}

test("galvanische-zellen registers under Elektrochemie as BF + LF workbench module", () => {
  const { db, WB } = loadGalvanikBundle();
  assert.ok(db.categories.includes("Elektrochemie"));
  const exp = db.experiments.find((e) => e.id === "galvanische-zellen");
  assert.ok(exp);
  assert.equal(exp.category, "Elektrochemie");
  assert.equal(exp.level, "BF + LF");
  assert.equal(exp.workspaceMode, "workbench");
  assert.ok(WB["galvanische-zellen"] && typeof WB["galvanische-zellen"].mount === "function");
});

test("GZChem validates Daniell cell, direct redox mismatch, open bridge, polarity, Nernst, and double layer", () => {
  const { C } = loadGalvanikBundle();

  // Zn/Cu standard cell (+1.10 V)
  const daniell = C.analyzeCell({
    left: { metal: "Zn", electrolyte: "Zn", c: 0.1 },
    right: { metal: "Cu", electrolyte: "Cu", c: 0.1 },
    cables: true,
    redSide: "right",
    bridge: "kno3",
    device: "voltmeter"
  });
  assert.equal(daniell.valid, true);
  assert.equal(daniell.anodeSide, "left");
  assert.equal(daniell.cathodeSide, "right");
  assert.ok(Math.abs(daniell.reading - 1.10) < 1e-6);

  // Reversed polarity -> negative reading
  const reversed = C.analyzeCell({
    left: { metal: "Zn", electrolyte: "Zn", c: 0.1 },
    right: { metal: "Cu", electrolyte: "Cu", c: 0.1 },
    cables: true,
    redSide: "left",
    bridge: "kno3",
    device: "voltmeter"
  });
  assert.equal(reversed.valid, true);
  assert.ok(reversed.reading < -1.0);

  // Dry filter paper -> open circuit
  const dry = C.analyzeCell({
    left: { metal: "Zn", electrolyte: "Zn", c: 0.1 },
    right: { metal: "Cu", electrolyte: "Cu", c: 0.1 },
    cables: true,
    redSide: "right",
    bridge: "dry",
    device: "voltmeter"
  });
  assert.equal(dry.valid, false);
  assert.equal(dry.bridgeClosed, false);

  // Direct redox mismatch (Zn in CuSO4)
  const mismatch = C.analyzeCell({
    left: { metal: "Zn", electrolyte: "Cu", c: 0.1 },
    right: { metal: "Cu", electrolyte: "Cu", c: 0.1 },
    cables: true,
    redSide: "right",
    bridge: "kno3",
    device: "voltmeter"
  });
  assert.equal(mismatch.valid, false);
  assert.equal(mismatch.mismatch.left.type, "direct");

  // Old silver nitrate solution & Nernst regression
  const oldAg = C.oldSilverCell(0.1);
  assert.equal(oldAg.cTrue, 0.02);
  assert.equal(oldAg.oldIsAnode, true);

  const reg = C.linearRegression([
    { x: 0, y: 0 },
    { x: 1, y: 0.059 },
    { x: 2, y: 0.118 }
  ]);
  assert.ok(Math.abs(reg.slope - 0.059) < 1e-6);

  // Double layer order: Zn > Fe > Cu > Ag
  const qZn = C.doubleLayerCharge("Zn");
  const qFe = C.doubleLayerCharge("Fe");
  const qCu = C.doubleLayerCharge("Cu");
  const qAg = C.doubleLayerCharge("Ag");
  assert.ok(qZn > qFe && qFe > qCu && qCu > qAg);
});

test("galvanische-zellen workbench hides LF submodes in BF mode and restores cleanly on LF toggle", () => {
  const { WB } = loadGalvanikBundle();
  const stageEl = makeMockElement();
  const dockEl = makeMockElement();
  let lfActive = false;

  const instance = WB["galvanische-zellen"].mount({
    stageEl,
    dockEl,
    getLfActive: () => lfActive,
    store: null,
    doc: null
  });

  // BF mode: no LF submode buttons
  assert.doesNotMatch(stageEl.innerHTML, /data-val="doublelayer"/);
  assert.doesNotMatch(stageEl.innerHTML, /data-val="nernst"/);
  assert.match(dockEl.innerHTML, /Messprotokoll \(0\/6\)/);

  // Switch to LF mode -> Doppelschicht & Nernst appear
  lfActive = true;
  instance.onLfChange(true);
  assert.match(stageEl.innerHTML, /data-val="doublelayer"/);
  assert.match(stageEl.innerHTML, /data-val="nernst"/);

  // Click into Nernst submode
  stageEl.trigger("click", {
    target: {
      closest(sel) {
        return sel === "[data-wb-action]"
          ? { getAttribute: (k) => (k === "data-wb-action" ? "submode" : "nernst") }
          : null;
      }
    }
  });
  assert.equal(instance.getInternalState().subMode, "nernst");

  // Disable LF -> falls back cleanly to "cell"
  lfActive = false;
  instance.onLfChange(false);
  assert.equal(instance.getInternalState().subMode, "cell");
  assert.doesNotMatch(stageEl.innerHTML, /data-val="nernst"/);

  instance.destroy();
});

test("galvanische-zellen places circuit controls under particle view and preserves window scroll on clicks", () => {
  const chem = fs.readFileSync(path.resolve(ROOT, "data/galvanik_chem.js"), "utf8");
  const part = fs.readFileSync(path.resolve(ROOT, "data/galvanik_particles.js"), "utf8");
  const gz = fs.readFileSync(path.resolve(ROOT, "data/galvanische_zellen.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");

  const rafQueue = [];
  let nextRafId = 1;
  const scrollCalls = [];

  const sandbox = {
    window: {},
    console,
    scrollX: 0,
    scrollY: 380,
    scrollTo(x, y) {
      this.scrollX = x;
      this.scrollY = y;
      scrollCalls.push([x, y]);
    },
    requestAnimationFrame(cb) {
      const id = nextRafId++;
      rafQueue.push({ id, cb });
      return id;
    },
    cancelAnimationFrame(id) {
      const idx = rafQueue.findIndex((item) => item.id === id);
      if (idx >= 0) rafQueue.splice(idx, 1);
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(chem + "\n" + part + "\n" + gz + "\n" + app, sandbox);

  function flushRaf() {
    while (rafQueue.length > 0) {
      rafQueue.shift().cb();
    }
  }

  function parseAttrs(raw) {
    const attrs = {};
    const re = /([a-zA-Z0-9:-]+)(?:="([^"]*)")?/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      attrs[m[1]] = m[2] !== undefined ? m[2] : "";
    }
    return attrs;
  }

  function createTrackingEl(heightPx) {
    let html = "";
    const listeners = {};
    let renderCount = 0;
    const minBlockHistory = [];

    function makeNode(rawAttrs) {
      const attrs = parseAttrs(rawAttrs);
      return {
        attributes: attrs,
        disabled: Object.prototype.hasOwnProperty.call(attrs, "disabled"),
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
        closest(sel) {
          const m = /^\[([a-zA-Z0-9-]+)(?:=['"]?([^'"\]]+)['"]?)?\]$/.exec(sel);
          if (!m) return null;
          if (!Object.prototype.hasOwnProperty.call(this.attributes, m[1])) return null;
          if (m[2] !== undefined && this.attributes[m[1]] !== m[2]) return null;
          return this;
        }
      };
    }

    return {
      hidden: false,
      open: false,
      disabled: false,
      offsetHeight: heightPx,
      style: { minBlockSize: "" },
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      attributes: {},
      set innerHTML(val) {
        renderCount += 1;
        minBlockHistory.push(this.style.minBlockSize);
        sandbox.scrollY = 0;
        html = String(val);
      },
      get innerHTML() { return html; },
      get renderCount() { return renderCount; },
      get minBlockHistory() { return minBlockHistory; },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener(type, fn) {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      },
      removeEventListener() {},
      dispatch(type, event) {
        (listeners[type] || []).forEach((fn) => fn(event));
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      closest: () => null,
      findBtn(action, val) {
        const btns = [...html.matchAll(/<button\s+([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => makeNode(m[1]));
        return btns.find((b) => b.getAttribute("data-wb-action") === action && (val === undefined || b.getAttribute("data-val") === String(val))) || null;
      }
    };
  }

  const stageEl = createTrackingEl(720);
  const dockEl = createTrackingEl(500);
  const instance = sandbox.WORKBENCH_MODULES["galvanische-zellen"].mount({
    stageEl,
    dockEl,
    getLfActive: () => true,
    store: null,
    doc: null
  });
  flushRaf();

  const stageRendersAfterMount = stageEl.renderCount;
  const dockRendersAfterMount = dockEl.renderCount;

  // Split view (default): circuit controls (Point 2) live inside .wb-particle-panel right after canvas
  const splitParticleMatch = /<div class="wb-particle-panel">([\s\S]*?)<div class="wb-controls-stack">/.exec(stageEl.innerHTML);
  assert.ok(splitParticleMatch, "split mode must render .wb-particle-panel before .wb-controls-stack");
  assert.match(splitParticleMatch[1], /wb-gz-cell-canvas[\s\S]*2\. Kabel, Verbraucher &amp; Salzbrücke/);
  assert.match(splitParticleMatch[1], /data-wb-action="toggle-cables"/);
  assert.match(splitParticleMatch[1], /data-wb-action="set-bridge"/);
  assert.doesNotMatch(
    stageEl.innerHTML.slice(stageEl.innerHTML.indexOf('<div class="wb-controls-stack">')),
    /2\. Kabel, Verbraucher &amp; Salzbrücke/
  );

  // Particles view: circuit controls still live directly inside .wb-particle-panel
  sandbox.scrollY = 380;
  stageEl.dispatch("click", { target: stageEl.findBtn("stage-view", "particles") });
  flushRaf();
  assert.equal(sandbox.scrollY, 380);
  const particlesMatch = /<div class="wb-particle-panel">([\s\S]*?)<div class="wb-controls-stack">/.exec(stageEl.innerHTML);
  assert.ok(particlesMatch);
  assert.match(particlesMatch[1], /wb-gz-cell-canvas[\s\S]*2\. Kabel, Verbraucher &amp; Salzbrücke/);

  // Apparatus view: circuit controls fall back cleanly inside .wb-controls-stack so nothing disappears
  stageEl.dispatch("click", { target: stageEl.findBtn("stage-view", "apparatus") });
  flushRaf();
  assert.equal(sandbox.scrollY, 380);
  assert.doesNotMatch(stageEl.innerHTML, /<div class="wb-particle-panel">/);
  assert.match(stageEl.innerHTML, /1\. Halbzellen vorbereiten[\s\S]*2\. Kabel, Verbraucher &amp; Salzbrücke/);

  // Back to Split view, test button clicks preserve scrollY and avoid dock rebuilds
  stageEl.dispatch("click", { target: stageEl.findBtn("stage-view", "split") });
  flushRaf();
  assert.equal(sandbox.scrollY, 380);

  for (const [act, val] of [["toggle-cables", undefined], ["toggle-device", undefined], ["set-bridge", "dry"], ["toggle-dl", undefined]]) {
    stageEl.dispatch("click", { target: stageEl.findBtn(act, val) });
    assert.equal(sandbox.scrollY, 380, `scrollY must remain 380 immediately after ${act}`);
    assert.equal(stageEl.style.minBlockSize, "720px");
    flushRaf();
    assert.equal(stageEl.style.minBlockSize, "");
    assert.equal(sandbox.scrollY, 380, `scrollY must remain 380 after rAF for ${act}`);
  }

  assert.equal(dockEl.renderCount, dockRendersAfterMount, "circuit & particle toggles must not rebuild dock");
  const lockHistory = stageEl.minBlockHistory.slice(stageRendersAfterMount);
  assert.ok(lockHistory.length > 0 && lockHistory.every((v) => v === "720px"));
  assert.ok(scrollCalls.length > 0);

  instance.destroy();
});
