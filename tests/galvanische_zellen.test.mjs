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
