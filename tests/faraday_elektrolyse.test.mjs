import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadFaradayBundle() {
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const far = fs.readFileSync(path.resolve(ROOT, "data/faraday_elektrolyse.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(kh + "\n" + far + "\n" + app, sandbox);
  return {
    db: sandbox.VERSUCHS_DATENBANK,
    tool: sandbox.FARADAY_TOOL,
    WB: sandbox.WORKBENCH_MODULES,
    App: sandbox.VersuchsDBApp
  };
}

test("faraday-elektrolyse registers under Elektrochemie as LF-only workbench experiment", () => {
  const { db, WB } = loadFaradayBundle();
  assert.ok(db.categories.includes("Elektrochemie"));
  const exp = db.experiments.find((e) => e.id === "faraday-elektrolyse");
  assert.ok(exp);
  assert.equal(exp.category, "Elektrochemie");
  assert.equal(exp.level, "LF");
  assert.equal(exp.workspaceMode, "workbench");
  assert.equal(exp.learningPathOrder, 10);
  assert.ok(WB["faraday-elektrolyse"] && typeof WB["faraday-elektrolyse"].mount === "function");
});

test("FARADAY_TOOL computes reference run, proportionality, measurement eval, 2-cell 2nd law (Ag vs Cu), and SVGs", () => {
  const { tool } = loadFaradayBundle();

  assert.equal(tool.FARADAY_CONST, 96485);

  // Reference run (0.8 A, 616 s, Cu)
  const ref = tool.computeFirstLaw({ currentA: 0.8, durationS: 616, speciesId: "Cu" });
  assert.ok(Math.abs(ref.Q - 492.8) < 1e-6);
  assert.ok(Math.abs(ref.nDepositMmol - 2.55376) < 0.01);
  assert.ok(Math.abs(ref.mTheoG - 0.1623) < 0.001);
  assert.equal(ref.isRefPreset, true);
  assert.equal(ref.deltaMAnodeG, -0.164);
  assert.equal(ref.deltaMCathodeG, 0.162);

  // Proportionality: doubling current or duration doubles n and mTheoG
  const doubleI = tool.computeFirstLaw({ currentA: 1.6, durationS: 616, speciesId: "Cu" });
  const doubleT = tool.computeFirstLaw({ currentA: 0.8, durationS: 1232, speciesId: "Cu" });
  assert.ok(Math.abs(doubleI.mTheoG - 2 * ref.mTheoG) < 1e-9);
  assert.ok(Math.abs(doubleT.mTheoG - 2 * ref.mTheoG) < 1e-9);

  // Measurement evaluation
  const evalRef = tool.computeMeasurementEval(tool.REF_RUN);
  assert.ok(Math.abs(evalRef.deltaMAnodeG - (-0.164)) < 1e-6);
  assert.ok(Math.abs(evalRef.deltaMCathodeG - 0.162) < 1e-6);
  assert.ok(evalRef.absRelErrorCathodePct !== null && evalRef.absRelErrorCathodePct < 0.5);

  const evalZero = tool.computeMeasurementEval({ currentA: 0, durationS: 0 });
  assert.equal(evalZero.Q, 0);
  assert.equal(evalZero.relErrorCathodePct, null);

  // 2nd law: 2 cells in series (Ag z=1 vs Cu z=2)
  const law2 = tool.computeSecondLaw({ currentA: 0.8, durationS: 616 });
  assert.equal(law2.entries.length, 2);
  const [ag, cu] = law2.entries;
  assert.equal(ag.id, "Ag");
  assert.equal(cu.id, "Cu");
  assert.ok(Math.abs(ag.nMol * ag.z - law2.nElectrons) < 1e-12);
  assert.ok(Math.abs(cu.nMol * cu.z - law2.nElectrons) < 1e-12);
  assert.ok(Math.abs(ag.nMol / cu.nMol - 2) < 1e-9);
  assert.ok(Math.abs(ag.mG / cu.mG - 3.3948) < 0.01);

  // All 5 SVG renderers emit valid SVG with expected viewBox
  assert.match(tool.renderFirstLawApparatusSvg({ step: 3, currentA: 0.8, durationS: 616, driedWeighed: true }), /<svg viewBox="0 0 540 310"/);
  assert.match(tool.renderFirstLawParticleSvg({ step: 3, durationS: 616 }), /<svg viewBox="0 0 460 220"/);
  assert.match(tool.renderProportionalityPlotSvg([{ Q: 492.8, mMeasMg: 162 }]), /<svg viewBox="0 0 440 245"/);
  assert.match(tool.renderSecondLawSeriesSvg({ currentA: 0.8, durationS: 616 }), /<svg viewBox="0 0 540 272"/);
  assert.match(tool.renderSecondLawParticleSvg(), /<svg viewBox="0 0 500 170"/);
});

test("faraday-elektrolyse is hidden in BF mode and controller switches off when LF is turned off", () => {
  const { db, App } = loadFaradayBundle();

  assert.equal(
    App.filterExperiments(db.experiments, { query: "", category: "Alle", includeLf: false }).some((e) => e.id === "faraday-elektrolyse"),
    false
  );
  assert.equal(
    App.filterExperiments(db.experiments, { query: "", category: "Alle", includeLf: true }).some((e) => e.id === "faraday-elektrolyse"),
    true
  );

  const elements = new Map();
  const makeEl = () => ({
    innerHTML: "",
    textContent: "",
    hidden: false,
    open: false,
    disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k] ?? null; },
    addEventListener() {},
    removeEventListener() {},
    querySelectorAll: () => [],
    querySelector: () => null,
    closest: () => null
  });
  const mockDoc = {
    documentElement: makeEl(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeEl());
      return elements.get(id);
    },
    querySelectorAll: () => [],
    addEventListener() {}
  };

  const ctrl = App.initVersuchsDatenbank({ document: mockDoc, storage: null, db });
  ctrl.toggleAllLf(true);
  ctrl.selectExperiment("faraday-elektrolyse");
  assert.equal(ctrl.getState().lab.experimentId, "faraday-elektrolyse");
  assert.equal(mockDoc.getElementById("split-layout").hidden, true);
  assert.equal(mockDoc.getElementById("workbench-view").hidden, false);
  assert.equal(ctrl.getWorkbenchState().mode, "law1");

  ctrl.toggleAllLf(false);
  assert.notEqual(ctrl.getState().lab.experimentId, "faraday-elektrolyse");
  assert.equal(mockDoc.getElementById("split-layout").hidden, false);
  assert.equal(mockDoc.getElementById("workbench-view").hidden, true);
});

test("faraday workbench interaction flow covers law1, 2-cell law2, calc in-place input, dock tabs, disabled guards, and no ZSL labels", () => {
  const { db, App } = loadFaradayBundle();

  function parseAttrs(raw) {
    const attrs = {};
    const re = /([a-zA-Z0-9:-]+)(?:="([^"]*)")?/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      attrs[m[1]] = m[2] !== undefined ? m[2] : "";
    }
    return attrs;
  }

  function createInteractiveEl() {
    let html = "";
    const listeners = {};
    let dockNodes = [];
    let panelNodes = [];

    function makeNode(rawAttrs) {
      const attrs = parseAttrs(rawAttrs);
      return {
        attributes: attrs,
        hidden: Object.prototype.hasOwnProperty.call(attrs, "hidden"),
        disabled: Object.prototype.hasOwnProperty.call(attrs, "disabled"),
        value: attrs.value ?? "",
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
        removeAttribute(k) { delete this.attributes[k]; },
        closest(sel) {
          const m = /^\[([a-zA-Z0-9-]+)(?:=['"]?([^'"\]]+)['"]?)?\]$/.exec(sel);
          if (!m) return null;
          if (!Object.prototype.hasOwnProperty.call(this.attributes, m[1])) return null;
          if (m[2] !== undefined && this.attributes[m[1]] !== m[2]) return null;
          return this;
        }
      };
    }

    const calcResultsProxy = { innerHTML: "" };

    return {
      hidden: false,
      open: false,
      disabled: false,
      textContent: "",
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      attributes: {},
      set innerHTML(val) {
        html = String(val);
        dockNodes = [...html.matchAll(/<button\s+([^>]*data-wb-dock="[^"]*"[^>]*)>/g)].map((m) => makeNode(m[1]));
        panelNodes = [...html.matchAll(/<div\s+([^>]*data-wb-panel="[^"]*"[^>]*)>/g)].map((m) => makeNode(m[1]));
      },
      get innerHTML() {
        return html;
      },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      removeAttribute(k) { delete this.attributes[k]; },
      addEventListener(type, fn) {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      },
      removeEventListener(type, fn) {
        if (!listeners[type]) return;
        listeners[type] = listeners[type].filter((f) => f !== fn);
      },
      dispatch(type, event) {
        (listeners[type] || []).forEach((fn) => fn(event));
      },
      querySelectorAll(sel) {
        if (sel === "[data-wb-dock]") return dockNodes;
        if (sel === "[data-wb-panel]") return panelNodes;
        return [];
      },
      querySelector(sel) {
        if (sel === "#wb-faraday-calc-results") return calcResultsProxy;
        return null;
      },
      getCalcResultsProxy: () => calcResultsProxy,
      closest: () => null,
      findBtn(action, val) {
        const btns = [...html.matchAll(/<button\s+([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => {
          const n = makeNode(m[1]);
          n.text = m[2];
          return n;
        });
        return btns.find((b) => b.getAttribute("data-wb-action") === action && (val === undefined || b.getAttribute("data-val") === String(val))) || null;
      },
      findInput(field) {
        const inputs = [...html.matchAll(/<input\s+([^>]*)>/g)].map((m) => makeNode(m[1]));
        return inputs.find((i) => i.getAttribute("data-calc-field") === field) || null;
      },
      getDockTabs: () => dockNodes,
      getDockPanels: () => panelNodes
    };
  }

  const elements = new Map();
  const mockDoc = {
    documentElement: createInteractiveEl(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, createInteractiveEl());
      return elements.get(id);
    },
    querySelectorAll: () => [],
    addEventListener() {}
  };

  const ctrl = App.initVersuchsDatenbank({ document: mockDoc, storage: null, db });
  ctrl.toggleAllLf(true);
  ctrl.selectExperiment("faraday-elektrolyse");

  const stageEl = mockDoc.getElementById("workbench-stage");
  const dockEl = mockDoc.getElementById("workbench-dock");

  assert.doesNotMatch(stageEl.innerHTML, /ZSL/i);
  assert.doesNotMatch(dockEl.innerHTML, /ZSL/i);

  // Initial state: step 0, electrolysis and weighing disabled
  assert.equal(stageEl.findBtn("1-prep", 1).disabled, false);
  assert.equal(stageEl.findBtn("1-prep", 2).disabled, true);
  assert.equal(stageEl.findBtn("1-add-time", 100).disabled, true);
  assert.equal(stageEl.findBtn("1-weigh").disabled, true);

  // Disabled button click ignored
  stageEl.dispatch("click", { target: stageEl.findBtn("1-add-time", 100) });
  assert.equal(ctrl.getWorkbenchState().law1.durationS, 0);

  // Step through prep 1 -> 3
  for (let s = 1; s <= 3; s += 1) {
    stageEl.dispatch("click", { target: stageEl.findBtn("1-prep", s) });
  }
  assert.equal(ctrl.getWorkbenchState().law1.step, 3);
  assert.equal(stageEl.findBtn("1-quickstart").disabled, true);

  // Add +100 s, then run reference (616 s), then dry & weigh
  stageEl.dispatch("click", { target: stageEl.findBtn("1-add-time", 100) });
  assert.equal(ctrl.getWorkbenchState().law1.durationS, 100);
  stageEl.dispatch("click", { target: stageEl.findBtn("1-ref") });
  assert.equal(ctrl.getWorkbenchState().law1.durationS, 616);
  stageEl.dispatch("click", { target: stageEl.findBtn("1-weigh") });
  assert.equal(ctrl.getWorkbenchState().law1.driedWeighed, true);
  assert.equal(ctrl.getWorkbenchState().record1Count, 1);
  assert.doesNotMatch(stageEl.innerHTML, /ZSL/i);
  assert.doesNotMatch(dockEl.innerHTML, /ZSL/i);

  // Fill series adds 0.4, 0.8, 1.2, 1.6 A runs (4 unique records)
  stageEl.dispatch("click", { target: stageEl.findBtn("1-fill-series") });
  assert.equal(ctrl.getWorkbenchState().record1Count, 4);

  // Reset returns step 0 & duration 0, quickstart jumps to step 3
  stageEl.dispatch("click", { target: stageEl.findBtn("1-reset") });
  assert.equal(ctrl.getWorkbenchState().law1.step, 0);
  assert.equal(ctrl.getWorkbenchState().law1.durationS, 0);
  stageEl.dispatch("click", { target: stageEl.findBtn("1-quickstart") });
  assert.equal(ctrl.getWorkbenchState().law1.step, 3);

  // Mode 2: 2nd Faraday law (2-cell Ag vs Cu series circuit)
  stageEl.dispatch("click", { target: stageEl.findBtn("mode", "law2") });
  assert.equal(ctrl.getWorkbenchState().mode, "law2");
  assert.doesNotMatch(stageEl.innerHTML, /ZSL/i);
  assert.match(stageEl.innerHTML, /Zelle 1: AgNO₃/);
  assert.match(stageEl.innerHTML, /Zelle 2: CuSO₄/);
  stageEl.dispatch("click", { target: stageEl.findBtn("2-current", 1.2) });
  assert.equal(ctrl.getWorkbenchState().law2.currentA, 1.2);
  stageEl.dispatch("click", { target: stageEl.findBtn("2-record") });
  assert.equal(ctrl.getWorkbenchState().record2Count, 1);

  // Mode 3: Calculator with in-place input update
  stageEl.dispatch("click", { target: stageEl.findBtn("mode", "calc") });
  assert.equal(ctrl.getWorkbenchState().mode, "calc");
  assert.doesNotMatch(stageEl.innerHTML, /ZSL/i);
  const htmlBeforeInput = stageEl.innerHTML;
  const iInput = stageEl.findInput("currentA");
  assert.ok(iInput);
  iInput.value = "1.6";
  stageEl.dispatch("input", { target: iInput });
  assert.equal(ctrl.getWorkbenchState().calc.currentA, 1.6);
  assert.equal(stageEl.innerHTML, htmlBeforeInput, "calc input must update results in-place without rebuilding stageEl");
  assert.match(stageEl.getCalcResultsProxy().innerHTML, /985,6 C/);

  // Dock tabs switch cleanly and clear-records clears both protocols
  for (const tabKey of ["lab", "theory", "protocol"]) {
    const tabBtn = dockEl.getDockTabs().find((t) => t.getAttribute("data-wb-dock") === tabKey);
    assert.ok(tabBtn);
    dockEl.dispatch("click", { target: tabBtn });
    assert.equal(ctrl.getWorkbenchState().dockTab, tabKey);
  }
  const clearBtn = dockEl.findBtn("clear-records");
  assert.ok(clearBtn);
  dockEl.dispatch("click", { target: clearBtn });
  assert.equal(ctrl.getWorkbenchState().recordCount, 0);
});

test("faraday preserves window scroll position and avoids redundant dock rebuilds on pure stage clicks", () => {
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const far = fs.readFileSync(path.resolve(ROOT, "data/faraday_elektrolyse.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");

  const rafQueue = [];
  let nextRafId = 1;
  const scrollCalls = [];

  const sandbox = {
    window: {},
    console,
    scrollX: 0,
    scrollY: 360,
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
  vm.runInNewContext(kh + "\n" + far + "\n" + app, sandbox);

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

  function createScrollTrackingEl(heightPx) {
    let html = "";
    const listeners = {};
    let renderCount = 0;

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
        sandbox.scrollY = 0;
        html = String(val);
      },
      get innerHTML() { return html; },
      get renderCount() { return renderCount; },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener(type, fn) {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      },
      removeEventListener(type, fn) {
        if (!listeners[type]) return;
        listeners[type] = listeners[type].filter((f) => f !== fn);
      },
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

  const elements = new Map();
  const mockDoc = {
    documentElement: createScrollTrackingEl(0),
    getElementById(id) {
      if (!elements.has(id)) {
        const h = id === "workbench-stage" ? 640 : id === "workbench-dock" ? 480 : 0;
        elements.set(id, createScrollTrackingEl(h));
      }
      return elements.get(id);
    },
    querySelectorAll: () => [],
    addEventListener() {}
  };

  const ctrl = sandbox.VersuchsDBApp.initVersuchsDatenbank({
    document: mockDoc,
    storage: null,
    db: sandbox.VERSUCHS_DATENBANK
  });
  ctrl.toggleAllLf(true);
  ctrl.selectExperiment("faraday-elektrolyse");
  flushRaf();

  const stageEl = mockDoc.getElementById("workbench-stage");
  const dockEl = mockDoc.getElementById("workbench-dock");
  const dockRendersAfterMount = dockEl.renderCount;

  sandbox.scrollY = 360;
  stageEl.dispatch("click", { target: stageEl.findBtn("1-quickstart") });
  flushRaf();
  assert.equal(sandbox.scrollY, 360);
  assert.equal(dockEl.renderCount, dockRendersAfterMount, "dock must not rebuild on quickstart");

  stageEl.dispatch("click", { target: stageEl.findBtn("1-ref") });
  flushRaf();
  assert.equal(sandbox.scrollY, 360);
  assert.equal(dockEl.renderCount, dockRendersAfterMount, "dock must not rebuild before weighing");

  stageEl.dispatch("click", { target: stageEl.findBtn("1-weigh") });
  flushRaf();
  assert.equal(sandbox.scrollY, 360);
  assert.equal(dockEl.renderCount, dockRendersAfterMount + 1, "dock rebuilds once when weighed record is logged");
  assert.ok(scrollCalls.length > 0);
});
