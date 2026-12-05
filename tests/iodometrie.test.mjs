import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadIodometrieBundle() {
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const iod = fs.readFileSync(path.resolve(ROOT, "data/iodometrie.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(kh + "\n" + iod + "\n" + app, sandbox);
  return {
    db: sandbox.VERSUCHS_DATENBANK,
    tool: sandbox.IODOMETRIE_TOOL,
    WB: sandbox.WORKBENCH_MODULES,
    App: sandbox.VersuchsDBApp
  };
}

test("iodometrie registers under Elektrochemie as LF-only workbench experiment", () => {
  const { db, WB } = loadIodometrieBundle();
  assert.ok(db.categories.includes("Elektrochemie"));
  const exp = db.experiments.find((e) => e.id === "iodometrie");
  assert.ok(exp);
  assert.equal(exp.category, "Elektrochemie");
  assert.equal(exp.level, "LF");
  assert.equal(exp.workspaceMode, "workbench");
  assert.ok(WB.iodometrie && typeof WB.iodometrie.mount === "function");
});

test("IODOMETRIE_TOOL computes 1a stoichiometry, EP at 7.9 mL, and 1b back-titration accurately", () => {
  const { tool } = loadIodometrieBundle();

  // 1a before EP (4.0 mL)
  const beforeEp = tool.compute1aState({ step: 4, vol: 4.0 });
  assert.equal(beforeEp.reachedEp, false);
  assert.ok(beforeEp.nSo3Left > 0.19 && beforeEp.nSo3Left < 0.20);
  assert.ok(Math.abs(beforeEp.nSo4Formed - 0.20) < 1e-6);
  assert.equal(beforeEp.nFreeI2, 0);

  // 1a at EP (7.9 mL)
  const atEp = tool.compute1aState({ step: 4, vol: 7.9 });
  assert.equal(atEp.reachedEp, true);
  assert.equal(atEp.overtitrated, false);
  assert.equal(atEp.nSo3Left, 0);
  assert.equal(atEp.flaskFill, "#182e6f");

  // 1b back-titration samples (8.1 mL, 7.7 mL, 2.1 mL)
  const wbBefore = tool.compute1bState({ sampleKey: "weissburgunder", step: 4, vol: 4.0 });
  assert.equal(wbBefore.reachedEp, false);
  assert.equal(wbBefore.vUsedBySo3, 1.9);
  assert.equal(wbBefore.vFreeRestI2, 4.1);

  const wbEp = tool.compute1bState({ sampleKey: "weissburgunder", step: 4, vol: 8.1 });
  assert.equal(wbEp.reachedEp, true);
  assert.equal(wbEp.vFreeRestI2, 0);

  const abEp = tool.compute1bState({ sampleKey: "arbeitsblatt", step: 4, vol: 7.7 });
  assert.equal(abEp.reachedEp, true);
  assert.equal(abEp.vUsedBySo3, 2.3);

  const naEp = tool.compute1bState({ sampleKey: "sulfitlsg", step: 4, vol: 2.1 });
  assert.equal(naEp.reachedEp, true);
  assert.equal(naEp.vUsedBySo3, 7.9);

  // SVG renderers produce valid SVG with follow-up precipitates
  const svg1a = tool.renderTitrationApparatusSvg({
    idPrefix: "t1a",
    titleText: "Test 1a",
    buretteFillColor: "#a85d18",
    step: 4,
    vol: 7.9,
    flaskFill: "#182e6f"
  });
  assert.match(svg1a, /<svg viewBox="0 0 220 318"/);

  const svgFa = tool.renderFollowBeakerSvg({
    idPrefix: "fa",
    titleText: "BaSO4",
    dropColor: "#ccc",
    pptColor: "#f1f5f9",
    done: true
  });
  assert.match(svgFa, /class="ppt-layer" opacity="1"/);
});

test("iodometrie is hidden in BF mode and controller switches off iodometrie when LF is turned off", () => {
  const { db, App } = loadIodometrieBundle();

  assert.equal(
    App.filterExperiments(db.experiments, { query: "", category: "Alle", includeLf: false }).some((e) => e.id === "iodometrie"),
    false
  );
  assert.equal(
    App.filterExperiments(db.experiments, { query: "", category: "Alle", includeLf: true }).some((e) => e.id === "iodometrie"),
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
  ctrl.selectExperiment("iodometrie");
  assert.equal(ctrl.getState().lab.experimentId, "iodometrie");
  assert.equal(mockDoc.getElementById("split-layout").hidden, true);
  assert.equal(mockDoc.getElementById("workbench-view").hidden, false);
  assert.equal(ctrl.getWorkbenchState().variant, "1a");

  ctrl.toggleAllLf(false);
  assert.notEqual(ctrl.getState().lab.experimentId, "iodometrie");
  assert.equal(mockDoc.getElementById("split-layout").hidden, false);
  assert.equal(mockDoc.getElementById("workbench-view").hidden, true);
});

test("iodometrie workbench interaction flow handles prep, titration, follow-ups, 1b, dock tabs, and disabled guards", () => {
  const { db, App } = loadIodometrieBundle();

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
      const node = {
        attributes: attrs,
        hidden: Object.prototype.hasOwnProperty.call(attrs, "hidden"),
        disabled: Object.prototype.hasOwnProperty.call(attrs, "disabled"),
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
      return node;
    }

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
      querySelector: () => null,
      closest: () => null,
      findBtn(action, val) {
        const btns = [...html.matchAll(/<button\s+([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => {
          const n = makeNode(m[1]);
          n.text = m[2];
          return n;
        });
        return btns.find((b) => b.getAttribute("data-wb-action") === action && (val === undefined || b.getAttribute("data-val") === String(val))) || null;
      },
      findSelect(changeKey) {
        const sels = [...html.matchAll(/<select\s+([^>]*)>/g)].map((m) => makeNode(m[1]));
        return sels.find((s) => s.getAttribute("data-wb-change") === changeKey) || null;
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
  ctrl.selectExperiment("iodometrie");

  const stageEl = mockDoc.getElementById("workbench-stage");
  const dockEl = mockDoc.getElementById("workbench-dock");

  // Initial state: only step 1 prep and quickstart are enabled; titration, reset & follow-ups disabled
  assert.match(stageEl.innerHTML, /Erst Vorbereitung 1–4 oder ⚡ Direkt titrieren/);
  assert.match(stageEl.innerHTML, /Ab Äquivalenzpunkt \(7,9 mL\) aktiv/);
  assert.equal(stageEl.findBtn("1a-prep", 1).disabled, false);
  assert.match(stageEl.findBtn("1a-prep", 1).getAttribute("class"), /\bprimary-btn\b/);
  assert.equal(stageEl.findBtn("1a-prep", 2).disabled, true);
  assert.equal(stageEl.findBtn("1a-reset").disabled, true);
  assert.equal(stageEl.findBtn("1a-add", 1).disabled, true);

  // Disabled button click must be ignored defensively even if triggered manually
  stageEl.dispatch("click", { target: stageEl.findBtn("1a-add", 1) });
  assert.equal(ctrl.getWorkbenchState().v1a.vol, 0);

  // Step through 1a preparation 1 -> 4
  for (let step = 1; step <= 4; step += 1) {
    const btn = stageEl.findBtn("1a-prep", step);
    assert.equal(btn.disabled, false);
    stageEl.dispatch("click", { target: btn });
  }
  assert.equal(ctrl.getWorkbenchState().v1a.step, 4);
  assert.match(stageEl.findBtn("1a-prep", 1).getAttribute("class"), /\bwb-step-done\b/);
  assert.match(stageEl.findBtn("1a-prep", 1).text, /^✓ /);
  assert.equal(stageEl.findBtn("1a-quickstart").disabled, true);
  assert.match(stageEl.findBtn("1a-quickstart").text, /✓ Titrationsbereit/);
  assert.doesNotMatch(stageEl.innerHTML, /Erst Vorbereitung 1–4/);

  // Titrate in 1a up to equivalence point 7.9 mL (7 x 1.0 mL + 9 x 0.1 mL)
  for (let i = 0; i < 7; i += 1) {
    stageEl.dispatch("click", { target: stageEl.findBtn("1a-add", 1) });
  }
  for (let i = 0; i < 9; i += 1) {
    stageEl.dispatch("click", { target: stageEl.findBtn("1a-add", 0.1) });
  }
  assert.equal(ctrl.getWorkbenchState().v1a.vol, 7.9);
  assert.equal(ctrl.getWorkbenchState().recordCount, 1);

  // Follow-ups A and B become enabled at EP and record completion
  const faBtn = stageEl.findBtn("1a-fa");
  const fbBtn = stageEl.findBtn("1a-fb");
  assert.equal(faBtn.disabled, false);
  assert.match(faBtn.getAttribute("class"), /\bprimary-btn\b/);
  stageEl.dispatch("click", { target: faBtn });
  stageEl.dispatch("click", { target: stageEl.findBtn("1a-fb") });
  assert.equal(ctrl.getWorkbenchState().v1a.fa, true);
  assert.equal(ctrl.getWorkbenchState().v1a.fb, true);
  assert.match(stageEl.findBtn("1a-fa").getAttribute("class"), /\bwb-step-done\b/);

  // Reset returns to step 0 and vol 0, then quickstart jumps directly to step 4
  stageEl.dispatch("click", { target: stageEl.findBtn("1a-reset") });
  assert.equal(ctrl.getWorkbenchState().v1a.step, 0);
  assert.equal(ctrl.getWorkbenchState().v1a.vol, 0);
  assert.equal(stageEl.findBtn("1a-reset").disabled, true);
  stageEl.dispatch("click", { target: stageEl.findBtn("1a-quickstart") });
  assert.equal(ctrl.getWorkbenchState().v1a.step, 4);

  // Switch to variant 1b, select "arbeitsblatt", quickstart, titrate to EP (7.7 mL)
  stageEl.dispatch("click", { target: stageEl.findBtn("variant", "1b") });
  assert.equal(ctrl.getWorkbenchState().variant, "1b");
  const sampleSel = stageEl.findSelect("1b-sample");
  sampleSel.value = "arbeitsblatt";
  stageEl.dispatch("change", { target: sampleSel });
  assert.equal(ctrl.getWorkbenchState().v1b.sampleKey, "arbeitsblatt");

  stageEl.dispatch("click", { target: stageEl.findBtn("1b-quickstart") });
  assert.equal(ctrl.getWorkbenchState().v1b.step, 4);
  for (let i = 0; i < 7; i += 1) {
    stageEl.dispatch("click", { target: stageEl.findBtn("1b-add", 1) });
  }
  for (let i = 0; i < 7; i += 1) {
    stageEl.dispatch("click", { target: stageEl.findBtn("1b-add", 0.1) });
  }
  assert.equal(ctrl.getWorkbenchState().v1b.vol, 7.7);
  assert.equal(ctrl.getWorkbenchState().recordCount, 2);

  // Dock tabs switch and update aria-selected + panel tabindex
  for (const tabKey of ["lab", "theory", "protocol"]) {
    const tabBtn = dockEl.getDockTabs().find((t) => t.getAttribute("data-wb-dock") === tabKey);
    assert.ok(tabBtn);
    dockEl.dispatch("click", { target: tabBtn });
    assert.equal(ctrl.getWorkbenchState().dockTab, tabKey);
    const activePanel = dockEl.getDockPanels().find((p) => p.getAttribute("data-wb-panel") === tabKey);
    assert.equal(activePanel.getAttribute("tabindex"), "0");
    dockEl.getDockPanels()
      .filter((p) => p.getAttribute("data-wb-panel") !== tabKey)
      .forEach((p) => assert.equal(p.getAttribute("tabindex"), null));
  }

  // Clear protocol records via dock button
  const clearBtn = dockEl.findBtn("clear-records");
  assert.ok(clearBtn);
  dockEl.dispatch("click", { target: clearBtn });
  assert.equal(ctrl.getWorkbenchState().recordCount, 0);
});

test("iodometrie preserves window scroll position and avoids redundant dock rebuilds on button clicks", () => {
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const iod = fs.readFileSync(path.resolve(ROOT, "data/iodometrie.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");

  const rafQueue = [];
  let nextRafId = 1;
  const scrollCalls = [];

  const sandbox = {
    window: {},
    console,
    scrollX: 0,
    scrollY: 420,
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
  vm.runInNewContext(kh + "\n" + iod + "\n" + app, sandbox);

  function flushRaf() {
    while (rafQueue.length > 0) {
      const item = rafQueue.shift();
      item.cb();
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
        // Simulate browser collapsing height and clamping scrollY to 0 when innerHTML is replaced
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
  ctrl.selectExperiment("iodometrie");
  flushRaf();

  const stageEl = mockDoc.getElementById("workbench-stage");
  const dockEl = mockDoc.getElementById("workbench-dock");
  const stageRendersAfterMount = stageEl.renderCount;
  const dockRendersAfterMount = dockEl.renderCount;

  // User scrolls down to read controls and clicks prep -> quickstart -> +1.0 mL -> +0.1 mL
  sandbox.scrollY = 420;
  stageEl.dispatch("click", { target: stageEl.findBtn("1a-prep", 1) });
  assert.equal(sandbox.scrollY, 420, "scrollY must stay preserved after 1a-prep");
  assert.equal(stageEl.style.minBlockSize, "640px");
  flushRaf();
  assert.equal(stageEl.style.minBlockSize, "");
  assert.equal(sandbox.scrollY, 420);

  stageEl.dispatch("click", { target: stageEl.findBtn("1a-quickstart") });
  flushRaf();
  assert.equal(sandbox.scrollY, 420, "scrollY must stay preserved after 1a-quickstart");
  assert.equal(dockEl.renderCount, dockRendersAfterMount, "dock must not rebuild on quickstart");

  stageEl.dispatch("click", { target: stageEl.findBtn("1a-add", 1) });
  flushRaf();
  assert.equal(sandbox.scrollY, 420, "scrollY must stay preserved after +1,0 mL");
  assert.equal(dockEl.renderCount, dockRendersAfterMount, "dock must not rebuild before reaching EP");

  stageEl.dispatch("click", { target: stageEl.findBtn("1a-add", 0.1) });
  flushRaf();
  assert.equal(sandbox.scrollY, 420, "scrollY must stay preserved after +0,1 mL");
  assert.equal(dockEl.renderCount, dockRendersAfterMount, "dock must not rebuild before reaching EP");

  // Titrate up to EP (7.9 mL): dock rebuilds once at EP and scrollY stays preserved
  for (let i = 0; i < 6; i += 1) {
    stageEl.dispatch("click", { target: stageEl.findBtn("1a-add", 1) });
    flushRaf();
  }
  for (let i = 0; i < 8; i += 1) {
    stageEl.dispatch("click", { target: stageEl.findBtn("1a-add", 0.1) });
    flushRaf();
  }
  assert.equal(ctrl.getWorkbenchState().v1a.vol, 7.9);
  assert.equal(ctrl.getWorkbenchState().recordCount, 1);
  assert.equal(dockEl.renderCount, dockRendersAfterMount + 1, "dock rebuilds when EP record is added");
  assert.equal(sandbox.scrollY, 420, "scrollY must still be 420 after EP dock update");
  assert.ok(scrollCalls.length > 0);
  const stageLockHistory = stageEl.minBlockHistory.slice(stageRendersAfterMount);
  assert.ok(stageLockHistory.length > 0 && stageLockHistory.every((v) => v === "640px"));
});
