import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadAppBundle() {
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const pr = fs.readFileSync(path.resolve(ROOT, "data/proteine_nachweise.js"), "utf8");
  const kal = fs.readFileSync(path.resolve(ROOT, "data/kalorimetrie.js"), "utf8");
  const mol = fs.readFileSync(path.resolve(ROOT, "data/molecule_structures.js"), "utf8");
  const gchem = fs.readFileSync(path.resolve(ROOT, "data/galvanik_chem.js"), "utf8");
  const gpart = fs.readFileSync(path.resolve(ROOT, "data/galvanik_particles.js"), "utf8");
  const gz = fs.readFileSync(path.resolve(ROOT, "data/galvanische_zellen.js"), "utf8");
  const iod = fs.readFileSync(path.resolve(ROOT, "data/iodometrie.js"), "utf8");
  const far = fs.readFileSync(path.resolve(ROOT, "data/faraday_elektrolyse.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(
    kh + "\n" + pr + "\n" + kal + "\n" + mol + "\n" + gchem + "\n" + gpart + "\n" + gz + "\n" + iod + "\n" + far + "\n" + app,
    sandbox
  );
  return {
    db: sandbox.VERSUCHS_DATENBANK,
    mol: sandbox.MOLECULE_STRUCTURES,
    App: sandbox.VersuchsDBApp
  };
}

test("filterExperiments matches category, tags, and text queries", () => {
  const { db, App } = loadAppBundle();
  assert.equal(App.filterExperiments(db.experiments, { query: "", category: "Alle" }).length, 10);
  assert.deepEqual(
    Array.from(App.filterExperiments(db.experiments, { query: "", category: "Elektrochemie" }), (e) => e.id),
    ["galvanische-zellen", "iodometrie", "faraday-elektrolyse"]
  );
  assert.deepEqual(
    Array.from(App.filterExperiments(db.experiments, { query: "", category: "Proteine" }), (e) => e.id),
    ["ninhydrin-nachweis", "biuret-probe"]
  );
  assert.deepEqual(
    Array.from(App.filterExperiments(db.experiments, { query: "silber", category: "Alle" }), (e) => e.id),
    ["tollens-probe"]
  );
  assert.deepEqual(
    Array.from(App.filterExperiments(db.experiments, { query: "#Komplexchemie", category: "Alle" }), (e) => e.id),
    ["benedict-probe", "tollens-probe", "biuret-probe"]
  );
  assert.deepEqual(
    Array.from(App.filterExperiments(db.experiments, { query: "", category: "Alle", includeLf: false }), (e) => e.id),
    ["god-test", "benedict-probe", "iod-probe", "ninhydrin-nachweis", "biuret-probe", "galvanische-zellen"]
  );
});

test("storage adapter degrades gracefully when localStorage throws", () => {
  const { App } = loadAppBundle();
  const brokenStorage = {
    getItem() { throw new Error("SecurityError"); },
    setItem() { throw new Error("SecurityError"); }
  };
  const safe = App.createStorageAdapter(brokenStorage);
  assert.equal(safe.get("versuchsdb_lf_open", "false"), "false");
  assert.doesNotThrow(() => safe.set("versuchsdb_lf_open", "true"));
  assert.equal(safe.get("versuchsdb_lf_open", "false"), "true");
});

test("renderVesselSvg depicts precipitates, silver mirrors, and test strips accurately", () => {
  const { db, App } = loadAppBundle();
  const benedict = db.experiments.find((e) => e.id === "benedict-probe");
  const tollens = db.experiments.find((e) => e.id === "tollens-probe");
  const biuret = db.experiments.find((e) => e.id === "biuret-probe");
  const god = db.experiments.find((e) => e.id === "god-test");

  const benPendingSvg = App.renderVesselSvg(
    "test-tube",
    benedict.labConfig.getOutcome("glucose", { reagentAdded: true, heated: false }),
    { experimentId: "benedict-probe", reagentAdded: true, heated: false }
  );
  const tolPendingSvg = App.renderVesselSvg(
    "test-tube",
    tollens.labConfig.getOutcome("glucose", { reagentAdded: true, heated: false }),
    { experimentId: "tollens-probe", reagentAdded: true, heated: false }
  );
  const biuSvg = App.renderVesselSvg(
    "test-tube",
    biuret.labConfig.getOutcome("protein", { reagentAdded: true, heated: false }),
    { experimentId: "biuret-probe", reagentAdded: true, heated: false }
  );
  const benSvg = App.renderVesselSvg(
    "test-tube",
    benedict.labConfig.getOutcome("glucose", { reagentAdded: true, heated: true }),
    { experimentId: "benedict-probe", reagentAdded: true, heated: true }
  );
  const tolSvg = App.renderVesselSvg(
    "test-tube",
    tollens.labConfig.getOutcome("glucose", { reagentAdded: true, heated: true }),
    { experimentId: "tollens-probe", reagentAdded: true, heated: true }
  );
  const godSvg = App.renderVesselSvg(
    "test-strip",
    god.labConfig.getOutcome("glucose", { reagentAdded: true, heated: false }),
    { experimentId: "god-test", reagentAdded: true, heated: false }
  );

  assert.match(benPendingSvg, /class="reagent-drops"/);
  assert.match(benPendingSvg, /meniscus-wave/);
  assert.match(tolPendingSvg, /class="reagent-drops"/);
  assert.match(tolPendingSvg, /meniscus-wave/);
  assert.doesNotMatch(biuSvg, /reagent-drops/);
  assert.doesNotMatch(biuSvg, /meniscus-wave/);

  assert.match(benSvg, /data-precipitate="true"/);
  assert.match(benSvg, /data-heated="true"/);
  assert.match(benSvg, /is-benedict-pos/);
  assert.match(benSvg, /precip-pile/);
  assert.match(benSvg, /precip-grain/);
  assert.match(tolSvg, /data-mirror="true"/);
  assert.match(tolSvg, /silver-mirror-layer/);
  assert.match(tolSvg, /mirror-sheen/);
  assert.match(godSvg, /data-apparatus="test-strip"/);
});

test("controller state helpers and initVersuchsDatenbank wire sample reset, decoupled LF toggle, and catalog toggle", () => {
  const { db, App } = loadAppBundle();
  const initial = App.createLabState(db.experiments[1]);
  assert.equal(initial.experimentId, "benedict-probe");
  assert.equal(initial.sampleId, db.experiments[1].labConfig.samples[0].id);
  assert.equal(initial.reagentAdded, false);
  assert.equal(initial.heated, false);

  const nextState = App.reduceLabState(
    { experimentId: "benedict-probe", sampleId: "glucose", reagentAdded: true, heated: true },
    { type: "select-sample", sampleId: "saccharose" }
  );
  // Review Focus #3
  assert.deepEqual(
    { ...nextState },
    {
      experimentId: "benedict-probe",
      sampleId: "saccharose",
      reagentAdded: false,
      heated: false
    }
  );

  // Review Focus #4: global LF sync state helper (must handle empty array safely)
  assert.equal(App.computeLfToggleState([]), false);
  const lfBoxes = [{ open: false }, { open: false }];
  assert.equal(App.computeLfToggleState(lfBoxes), false);
  lfBoxes[0].open = true;
  assert.equal(App.computeLfToggleState(lfBoxes), false);
  lfBoxes[1].open = true;
  assert.equal(App.computeLfToggleState(lfBoxes), true);

  // Integrated controller + capture-listener + broken-storage check (Review Focus #3, #4, #5)
  const registeredCaptureListeners = [];
  const lfDetailsMock = {
    open: false,
    matches(sel) { return sel === "details.lf-box"; }
  };
  const makeEl = () => {
    const classes = new Set();
    return {
      innerHTML: "",
      textContent: "",
      value: "",
      max: 6,
      hidden: false,
      open: false,
      disabled: false,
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
      dataset: {},
      attributes: {},
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener() {},
      querySelectorAll(sel) {
        if (sel === "details.lf-box") return [lfDetailsMock];
        return [];
      },
      closest: () => null
    };
  };
  const elements = new Map();
  const mockDoc = {
    documentElement: makeEl(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeEl());
      return elements.get(id);
    },
    querySelectorAll(sel) {
      if (sel === "details.lf-box") return [lfDetailsMock];
      return [];
    },
    addEventListener(type, fn, opts) {
      if (type === "toggle") registeredCaptureListeners.push({ fn, opts });
    }
  };
  const brokenStorage = {
    getItem() { throw new Error("SecurityError"); },
    setItem() { throw new Error("SecurityError"); }
  };

  const ctrl = App.initVersuchsDatenbank({ document: mockDoc, storage: brokenStorage, db });
  const captureToggle = registeredCaptureListeners.find((l) => l.opts?.capture === true);
  assert.equal(captureToggle, undefined, "no document toggle capture listener should override global LF toggle");

  ctrl.selectExperiment("benedict-probe");
  ctrl.addReagent();
  ctrl.toggleHeat();
  assert.equal(ctrl.getState().lab.heated, true);
  ctrl.selectSample("saccharose");
  assert.equal(ctrl.getState().lab.reagentAdded, false);
  assert.equal(ctrl.getState().lab.heated, false);

  ctrl.toggleAllLf(true);
  assert.equal(ctrl.getState().lfAllOpen, true);
  assert.equal(lfDetailsMock.open, true);
  assert.equal(mockDoc.getElementById("lf-toggle-btn").getAttribute("aria-expanded"), "true");
  assert.equal(mockDoc.getElementById("lf-toggle-btn").textContent, "LF: Aktiv");

  // Local <details> state changes must NOT alter the global LF header toggle
  lfDetailsMock.open = false;
  assert.equal(ctrl.getState().lfAllOpen, true);
  assert.equal(mockDoc.getElementById("lf-toggle-btn").getAttribute("aria-expanded"), "true");
  assert.equal(mockDoc.getElementById("lf-toggle-btn").textContent, "LF: Aktiv");

  assert.equal(ctrl.getState().drawerOpen, false);
  assert.equal(mockDoc.getElementById("catalog-toggle-btn").getAttribute("aria-expanded"), "false");
  assert.equal(mockDoc.getElementById("catalog-backdrop").hidden, true);
  ctrl.toggleCatalog(true);
  assert.equal(ctrl.getState().drawerOpen, true);
  assert.equal(mockDoc.getElementById("catalog-toggle-btn").getAttribute("aria-expanded"), "true");
  assert.equal(mockDoc.getElementById("catalog-backdrop").hidden, false);
  assert.equal(mockDoc.getElementById("catalog-controls").classList.contains("is-drawer-open"), true);
  ctrl.toggleCatalog(false);
  assert.equal(ctrl.getState().drawerOpen, false);
  assert.equal(mockDoc.getElementById("catalog-toggle-btn").getAttribute("aria-expanded"), "false");
  assert.equal(mockDoc.getElementById("catalog-backdrop").hidden, true);

  // toggleTheme from "auto" flips away from dark when prefers-color-scheme: dark matches
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const pr = fs.readFileSync(path.resolve(ROOT, "data/proteine_nachweise.js"), "utf8");
  const appCode = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");
  const darkSandbox = {
    window: {},
    matchMedia: (q) => ({ matches: q === "(prefers-color-scheme: dark)" })
  };
  darkSandbox.window = darkSandbox;
  darkSandbox.globalThis = darkSandbox;
  vm.runInNewContext(kh + "\n" + pr + "\n" + appCode, darkSandbox);
  const darkCtrl = darkSandbox.VersuchsDBApp.initVersuchsDatenbank({
    document: mockDoc,
    storage: brokenStorage,
    db: darkSandbox.VERSUCHS_DATENBANK
  });
  darkCtrl.toggleTheme();
  assert.equal(darkCtrl.getState().theme, "light");
});

test("in-experiment actions update controls in-place without rebuilding DOM or dropping focus/LF state", () => {
  const { db, App } = loadAppBundle();

  function makeTrackedEl(extra = {}) {
    let html = "";
    let htmlWrites = 0;
    const classes = new Set();
    const el = {
      textContent: "",
      value: "",
      max: 6,
      hidden: false,
      open: false,
      disabled: false,
      dataset: {},
      attributes: {},
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          const next = force === undefined ? !classes.has(c) : Boolean(force);
          if (next) classes.add(c);
          else classes.delete(c);
        },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      closest: () => null,
      get htmlWrites() { return htmlWrites; },
      ...extra
    };
    Object.defineProperty(el, "innerHTML", {
      get() { return html; },
      set(val) {
        html = String(val);
        htmlWrites += 1;
      }
    });
    return el;
  }

  const lfDetailsMock = makeTrackedEl({
    matches(sel) { return sel === "details.lf-box"; }
  });
  const sampleStubs = [
    makeTrackedEl({ attributes: { "data-sample-id": "glucose" } }),
    makeTrackedEl({ attributes: { "data-sample-id": "maltose" } })
  ];
  const heatBtnStub = makeTrackedEl();
  const svgSlotStub = makeTrackedEl();
  const expCardStubs = db.experiments
    .filter((e) => e.level !== "LF")
    .map((e) =>
      makeTrackedEl({
        attributes: { "data-exp-id": e.id }
      })
    );

  const elements = new Map([
    ["lf-container", makeTrackedEl({ querySelector: () => lfDetailsMock, querySelectorAll: () => [lfDetailsMock] })],
    ["sample-buttons", makeTrackedEl({ querySelectorAll: (sel) => (sel === "[data-sample-id]" ? sampleStubs : []) })],
    ["temp-control-container", makeTrackedEl({ querySelector: (sel) => (sel === "#heat-toggle-btn" ? heatBtnStub : null) })],
    ["particle-stage", makeTrackedEl({ querySelector: (sel) => (sel === ".particle-svg-slot" ? svgSlotStub : null) })],
    ["experiment-grid", makeTrackedEl({ querySelectorAll: (sel) => (sel === "[data-exp-id]" ? expCardStubs : []) })]
  ]);

  const mockDoc = {
    documentElement: makeTrackedEl(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeTrackedEl());
      return elements.get(id);
    },
    querySelectorAll(sel) {
      if (sel === "details.lf-box") return [lfDetailsMock];
      return [];
    },
    addEventListener() {}
  };

  const ctrl = App.initVersuchsDatenbank({ document: mockDoc, storage: null, db });
  ctrl.selectExperiment("benedict-probe");

  // Simulate user manually opening the LF box while scrolled down
  lfDetailsMock.open = true;

  const writesBefore = {
    header: mockDoc.getElementById("experiment-header").htmlWrites,
    samples: mockDoc.getElementById("sample-buttons").htmlWrites,
    temp: mockDoc.getElementById("temp-control-container").htmlWrites,
    proc: mockDoc.getElementById("lab-procedure-container").htmlWrites,
    summary: mockDoc.getElementById("summary-card").htmlWrites,
    lf: mockDoc.getElementById("lf-container").htmlWrites,
    grid: mockDoc.getElementById("experiment-grid").htmlWrites
  };

  assert.match(mockDoc.getElementById("lab-procedure-container").innerHTML, /<details class="lab-procedure-box">/);
  assert.doesNotMatch(mockDoc.getElementById("lab-procedure-container").innerHTML, /class="lf-box"/);

  ctrl.selectSample("maltose");
  assert.equal(sampleStubs[1].classList.contains("is-active"), true);
  assert.equal(sampleStubs[0].classList.contains("is-active"), false);

  ctrl.addReagent();
  const reagentBtn = mockDoc.getElementById("reagent-btn");
  assert.equal(reagentBtn.disabled, false, "must stay focusable via aria-disabled");
  assert.equal(reagentBtn.getAttribute("aria-disabled"), "true");

  ctrl.toggleHeat();
  assert.equal(heatBtnStub.getAttribute("aria-pressed"), "true");
  assert.equal(heatBtnStub.classList.contains("is-hot"), true);

  ctrl.resetLab();
  assert.equal(reagentBtn.getAttribute("aria-disabled"), "false");
  assert.equal(heatBtnStub.getAttribute("aria-pressed"), "false");

  // No container rebuilds occurred during in-experiment interactions
  assert.equal(mockDoc.getElementById("experiment-header").htmlWrites, writesBefore.header);
  assert.equal(mockDoc.getElementById("sample-buttons").htmlWrites, writesBefore.samples);
  assert.equal(mockDoc.getElementById("temp-control-container").htmlWrites, writesBefore.temp);
  assert.equal(mockDoc.getElementById("lab-procedure-container").htmlWrites, writesBefore.proc);
  assert.equal(mockDoc.getElementById("summary-card").htmlWrites, writesBefore.summary);
  assert.equal(mockDoc.getElementById("lf-container").htmlWrites, writesBefore.lf);
  assert.equal(mockDoc.getElementById("experiment-grid").htmlWrites, writesBefore.grid);
  assert.equal(lfDetailsMock.open, true, "manual LF open state must survive in-experiment clicks");
});

test("preserveScroll restores scrollY if browser clamps scroll during DOM updates", () => {
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const pr = fs.readFileSync(path.resolve(ROOT, "data/proteine_nachweise.js"), "utf8");
  const appCode = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");
  let scrollRestoredTo = null;
  const sandbox = {
    window: {},
    scrollX: 0,
    scrollY: 380,
    scrollTo(x, y) {
      this.scrollX = x;
      this.scrollY = y;
      scrollRestoredTo = y;
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(kh + "\n" + pr + "\n" + appCode, sandbox);

  const elements = new Map();
  const makeStub = (extra = {}) => ({
    textContent: "", value: "", max: 6, hidden: false, open: false, disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    dataset: {}, attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k] ?? null; },
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, closest: () => null,
    ...extra
  });
  const vesselStage = makeStub();
  Object.defineProperty(vesselStage, "innerHTML", {
    get() { return ""; },
    set() { sandbox.scrollY = 0; }
  });
  elements.set("vessel-stage", vesselStage);

  const mockDoc = {
    documentElement: makeStub(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeStub());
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
  sandbox.scrollY = 380;
  ctrl.selectSample("fructose");
  assert.equal(scrollRestoredTo, 380);
  assert.equal(sandbox.scrollY, 380);
});

test("molecule modal renders structural SVGs for every experiment/sample pair and preserves lab state", () => {
  const { db, mol, App } = loadAppBundle();
  for (const exp of db.experiments) {
    for (const sample of exp.labConfig.samples) {
      const content = mol.getMoleculeModalContent(exp.id, sample.id, {
        reagentAdded: true,
        heated: exp.labConfig.supportsHeating
      });
      assert.ok(content.title, `Missing modal title for ${exp.id}/${sample.id}`);
      assert.ok(Array.isArray(content.cards) && content.cards.length >= 1, `Missing cards for ${exp.id}/${sample.id}`);
      for (const card of content.cards) {
        assert.match(card.svg, /<svg\b[^>]*>/, `Card ${card.name} missing SVG in ${exp.id}/${sample.id}`);
      }
    }
  }

  let modalShown = 0;
  let modalClosed = 0;
  const makeStub = (extra = {}) => ({
    innerHTML: "",
    textContent: "",
    value: "",
    max: 6,
    hidden: false,
    open: false,
    disabled: false,
    returnValue: "",
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    dataset: {},
    attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k] ?? null; },
    removeAttribute(k) { delete this.attributes[k]; },
    hasAttribute(k) { return k in this.attributes; },
    addEventListener() {},
    querySelectorAll: () => [],
    querySelector: () => null,
    closest: () => null,
    ...extra
  });

  const modalEl = makeStub({
    showModal() {
      this.open = true;
      modalShown += 1;
    },
    close() {
      this.open = false;
      modalClosed += 1;
    }
  });
  const elements = new Map([["molecule-modal", modalEl]]);
  const mockDoc = {
    documentElement: makeStub(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeStub());
      return elements.get(id);
    },
    querySelectorAll: () => [],
    addEventListener() {}
  };

  const ctrl = App.initVersuchsDatenbank({ document: mockDoc, storage: null, db });
  ctrl.selectExperiment("tollens-probe");
  ctrl.selectSample("maltose");
  ctrl.openMoleculeModal();
  assert.equal(modalShown, 1);
  assert.equal(modalEl.open, true);
  assert.match(mockDoc.getElementById("molecule-modal-title").textContent, /Maltose/);
  assert.match(mockDoc.getElementById("molecule-modal-body").innerHTML, /<svg\b/);

  // Opening/previewing another sample in modal does not change active lab sample
  ctrl.openMoleculeModal("saccharose");
  assert.equal(ctrl.getState().lab.sampleId, "maltose");
  assert.match(mockDoc.getElementById("molecule-modal-title").textContent, /Saccharose/);

  ctrl.closeMoleculeModal();
  assert.equal(modalClosed, 1);
  assert.equal(modalEl.open, false);
});

test("molecule modal maintains chemical, atom-label, and reactant-vs-product coherence across all experiments", () => {
  const { db, mol } = loadAppBundle();

  // 1. Benedict & Tollens: reactant complexes never appear as reaction product cards; positive flows end with Cu2O / Ag0
  for (const expId of ["benedict-probe", "tollens-probe"]) {
    const exp = db.experiments.find((e) => e.id === expId);
    const isBenedict = expId === "benedict-probe";
    for (const sample of exp.labConfig.samples) {
      for (const state of [
        { reagentAdded: false, heated: false },
        { reagentAdded: true, heated: true }
      ]) {
        const content = mol.getMoleculeModalContent(expId, sample.id, state);
        const cardsText = content.cards.map((c) => `${c.name} ${c.badge} ${c.caption} ${c.svg}`).join(" ");
        assert.doesNotMatch(cardsText, /Citrat|Diamminsilber|\[Ag\(NH₃\)₂\]⁺/, `${expId}/${sample.id} must not put reactant complex in reaction cards`);
        assert.ok(content.reagentNote && content.reagentNote.svg.includes("<svg"), `${expId}/${sample.id} must have reagentNote with SVG`);
        if (isBenedict) {
          assert.match(content.reagentNote.name, /Cu²⁺-Citrat/);
        } else {
          assert.match(content.reagentNote.name, /Diamminsilber/);
        }

        if (["glucose", "fructose", "maltose"].includes(sample.id)) {
          const lastCard = content.cards[content.cards.length - 1];
          assert.match(lastCard.name, isBenedict ? /Cu₂O/ : /Ag⁰/, `${expId}/${sample.id} must end on ${isBenedict ? "Cu₂O" : "Ag⁰"}`);
          if (!state.heated) {
            assert.ok(content.statusNote, `${expId}/${sample.id} should show statusNote when not yet heated`);
          } else {
            assert.equal(content.statusNote, null);
          }
        }
      }
    }

    // Atom-label & stereochemical checks
    const sac = mol.getMoleculeModalContent(expId, "saccharose", { reagentAdded: true, heated: true });
    assert.match(sac.cards[0].svg, />C1</);
    assert.match(sac.cards[0].svg, />C2′</);
    assert.match(sac.cards[0].svg, /<text[^>]*y="138"[^>]*>CH₂OH<\/text>/, "Saccharose C5' CH2OH must point down");

    const mal = mol.getMoleculeModalContent(expId, "maltose", { reagentAdded: true, heated: true });
    assert.match(mal.cards[0].svg, />C1</);
    assert.match(mal.cards[0].svg, />C4′</);
    assert.match(mal.cards[0].svg, />C1′</);
    // Step 2 & 3 of Maltose must depict the opened/oxidized disaccharide (contains both C4' and C1')
    assert.match(mal.cards[1].svg, />C4′</);
    assert.match(mal.cards[1].svg, />C1′</);
    assert.match(mal.cards[2].svg, />C4′</);
    assert.match(mal.cards[2].svg, />C1′</);

    // Fructose must split cleanly into 2 rowGroups (3 + 3 cards)
    const fru = mol.getMoleculeModalContent(expId, "fructose", { reagentAdded: true, heated: true });
    assert.equal(fru.cards.filter((c) => c.rowGroup === 0).length, 3);
    assert.equal(fru.cards.filter((c) => c.rowGroup === 1).length, 3);

    // Staerke must explicitly depict the single opened chain-end aldehyde at C1' and explain why no macroscopic color appears
    const sta = mol.getMoleculeModalContent(expId, "staerke", { reagentAdded: true, heated: true });
    assert.match(sta.cards[0].svg, />C1</);
    assert.match(sta.cards[0].svg, />C4</);
    assert.match(sta.cards[0].svg, />C4′</);
    assert.match(sta.cards[0].svg, />C1′</);
    assert.match(sta.cards[0].svg, />CHO</);
    assert.match(sta.cards[0].svg, /Aldehyd \(–CHO\)/);
    assert.match(sta.cards[0].svg, />CH₂OH</);
    assert.match(sta.cards[0].svg, /Halbacetal/);
    assert.doesNotMatch(sta.reagentNote.caption, /Ohne freie Aldehydgruppe/);
  }

  // 2. Polysaccharide carbon numbering & no cross-experiment leaks
  const amy = mol.getMoleculeModalContent("iod-probe", "amylopektin", { reagentAdded: true, heated: false });
  assert.match(amy.cards[0].svg, />C1</);
  assert.match(amy.cards[0].svg, />C4</);
  assert.match(amy.cards[0].svg, /C6/);

  const cel = mol.getMoleculeModalContent("iod-probe", "cellulose", { reagentAdded: true, heated: false });
  assert.match(cel.cards[0].svg, />C1</);
  assert.match(cel.cards[0].svg, />C4</);
  assert.ok(cel.reagentNote, "Iod-Probe negative sample should explain I3- in reagentNote");

  const iodGlc = mol.getMoleculeModalContent("iod-probe", "glucose", { reagentAdded: true, heated: false });
  assert.doesNotMatch(iodGlc.cards[0].svg, /Halbacetal/);

  for (const sId of ["fructose", "maltose", "saccharose"]) {
    const godContent = mol.getMoleculeModalContent("god-test", sId, { reagentAdded: true, heated: false });
    assert.doesNotMatch(godContent.cards[0].svg, /Ringöffnung|Halbketal|Halbacetal/);
  }

  const ninDip = mol.getMoleculeModalContent("ninhydrin-nachweis", "dipeptid", { reagentAdded: true, heated: true });
  assert.match(ninDip.cards[0].svg, /N-Terminus/);
  assert.match(ninDip.cards[0].svg, /α-C/);
  assert.doesNotMatch(ninDip.cards[0].svg, /Biuret/);

  const ninProt = mol.getMoleculeModalContent("ninhydrin-nachweis", "protein", { reagentAdded: true, heated: true });
  assert.doesNotMatch(ninProt.cards[0].svg, /Biuret/);

  const biuGly = mol.getMoleculeModalContent("biuret-probe", "glycin", { reagentAdded: true, heated: false });
  assert.doesNotMatch(biuGly.cards[0].svg, /Ninhydrin/);
  assert.ok(biuGly.reagentNote && /Cu²⁺/.test(biuGly.reagentNote.name));

  // 3. All SVGs across all experiments & samples stay safely within viewBox margins
  for (const exp of db.experiments) {
    for (const sample of exp.labConfig.samples) {
      for (const heated of [false, true]) {
        const content = mol.getMoleculeModalContent(exp.id, sample.id, { reagentAdded: true, heated });
        const svgs = [...content.cards.map((c) => c.svg), ...(content.reagentNote ? [content.reagentNote.svg] : [])];
        for (const svg of svgs) {
          const m = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
          assert.ok(m, `Missing viewBox in ${exp.id}/${sample.id}`);
          const [, vw, vh] = m.map(Number);
          for (const tm of svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g)) {
            const x = Number(tm[1]);
            const y = Number(tm[2]);
            assert.ok(
              x >= 8 && x <= vw - 8 && y >= 12 && y <= vh - 4,
              `Text "${tm[3]}" out of safe bounds (${x},${y}) in ${vw}x${vh} for ${exp.id}/${sample.id}`
            );
          }
        }
      }
    }
  }
});

test("sidebar chips, 3-tab controller, auto-LF expansion, beforematch, and workbench switching work cleanly", () => {
  const { db, App } = loadAppBundle();
  const listeners = new Map();
  const makeStub = (extra = {}) => {
    const classes = new Set();
    let html = "";
    const el = {
      textContent: "",
      value: "",
      max: 6,
      hidden: false,
      open: false,
      disabled: false,
      attributes: {},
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
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      removeAttribute(k) { delete this.attributes[k]; },
      toggleAttribute(k, f) {
        if (f) this.attributes[k] = "";
        else delete this.attributes[k];
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      closest: () => null,
      ...extra
    };
    Object.defineProperty(el, "innerHTML", {
      get() { return html; },
      set(v) { html = String(v); }
    });
    return el;
  };

  const tabStubs = ["particle", "lab", "lf"].map((id) =>
    makeStub({
      attributes: { "data-theory-tab": id, "aria-selected": String(id === "particle") }
    })
  );
  const panelStubs = ["particle", "lab", "lf"].map((id) =>
    makeStub({
      hidden: id === "particle" ? false : "until-found",
      attributes: { "data-theory-panel": id }
    })
  );
  const lfBoxStub = makeStub({ open: false, matches: (sel) => sel === "details.lf-box" });
  const elements = new Map([
    ["theory-tablist", makeStub({ querySelectorAll: () => tabStubs, querySelector: (sel) => tabStubs.find((t) => sel.includes(t.getAttribute("data-theory-tab"))) || null })],
    ["theory-tab-panels", makeStub({ querySelectorAll: () => panelStubs })],
    ["lf-container", makeStub({ querySelector: (sel) => (sel === "details.lf-box" ? lfBoxStub : null) })]
  ]);

  const mockDoc = {
    documentElement: makeStub(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeStub());
      return elements.get(id);
    },
    querySelectorAll(sel) {
      if (sel === "details.lf-box") return [lfBoxStub];
      return [];
    },
    addEventListener() {}
  };

  const ctrl = App.initVersuchsDatenbank({ document: mockDoc, storage: null, db });

  // 1. Default BF mode excludes Energetik chip and LF-only experiments (Tollens, Kalorimetrie) & shows no green checkmarks
  const chipsBfHtml = mockDoc.getElementById("category-chips").innerHTML;
  assert.match(chipsBfHtml, /data-category="Alle"/);
  assert.match(chipsBfHtml, /data-category="Kohlenhydrate"/);
  assert.match(chipsBfHtml, /data-category="Proteine"/);
  assert.doesNotMatch(chipsBfHtml, /data-category="Energetik"/);
  assert.doesNotMatch(chipsBfHtml, /data-category="#/);

  const gridBfHtml = mockDoc.getElementById("experiment-grid").innerHTML;
  assert.doesNotMatch(gridBfHtml, /data-exp-id="tollens-probe"/);
  assert.doesNotMatch(gridBfHtml, /data-exp-id="kalorimetrie"/);
  assert.doesNotMatch(gridBfHtml, /is-done/);
  assert.doesNotMatch(gridBfHtml, /✓/);

  // 2. Clean header without tag spam, 1-line sample pills, formula hint updated
  assert.doesNotMatch(mockDoc.getElementById("experiment-header").innerHTML, /exp-meta-row/);
  assert.ok(mockDoc.getElementById("sample-formula-hint").textContent.length > 0);

  // 3. Theory tab switching updates aria-selected, hidden="until-found", and opens LF details
  ctrl.setTheoryTab("lab");
  assert.equal(ctrl.getState().theoryTab, "lab");
  assert.equal(tabStubs[0].getAttribute("aria-selected"), "false");
  assert.equal(tabStubs[1].getAttribute("aria-selected"), "true");
  assert.equal(panelStubs[0].hidden, "until-found");
  assert.equal(panelStubs[1].hidden, false);

  ctrl.setTheoryTab("lf");
  assert.equal(ctrl.getState().theoryTab, "lf");
  assert.equal(tabStubs[2].getAttribute("aria-selected"), "true");
  assert.equal(panelStubs[2].hidden, false);
  assert.equal(lfBoxStub.open, true);
  assert.equal(ctrl.getState().lfAllOpen, false);
  assert.equal(mockDoc.getElementById("lf-toggle-btn").getAttribute("aria-expanded"), "false");
  assert.equal(mockDoc.getElementById("lf-toggle-btn").textContent, "LF: Aus (BF)");
  assert.doesNotMatch(mockDoc.getElementById("experiment-grid").innerHTML, /data-exp-id="tollens-probe"/);
  assert.doesNotMatch(mockDoc.getElementById("experiment-grid").innerHTML, /data-exp-id="kalorimetrie"/);

  // 4. Find-in-page beforematch syncs hidden tab back to "particle"
  const beforematchHandlers = listeners.get("beforematch") || [];
  assert.ok(beforematchHandlers.length >= 1, "Expected beforematch listener on #theory-tab-panels");
  beforematchHandlers[0]({
    target: {
      closest(sel) {
        return sel === "[data-theory-panel]" ? panelStubs[0] : null;
      }
    }
  });
  assert.equal(ctrl.getState().theoryTab, "particle");
  assert.equal(tabStubs[0].getAttribute("aria-selected"), "true");

  // 5. Header LF toggle (single click without args) switches to "lf" tab, opens details.lf-box, and reveals Tollens & Kalorimetrie; disabling LF switches off Kalorimetrie
  lfBoxStub.open = false;
  panelStubs[2].setAttribute("hidden", "until-found");
  ctrl.toggleAllLf();
  assert.equal(ctrl.getState().lfAllOpen, true);
  assert.equal(mockDoc.getElementById("lf-toggle-btn").getAttribute("aria-expanded"), "true");
  assert.equal(mockDoc.getElementById("lf-toggle-btn").textContent, "LF: Aktiv");
  assert.equal(ctrl.getState().theoryTab, "lf");
  assert.equal(lfBoxStub.open, true);
  assert.equal(panelStubs[2].hidden, false);
  assert.equal(panelStubs[2].getAttribute("hidden"), null);
  assert.match(mockDoc.getElementById("category-chips").innerHTML, /data-category="Energetik"/);
  assert.match(mockDoc.getElementById("experiment-grid").innerHTML, /data-exp-id="tollens-probe"/);
  assert.match(mockDoc.getElementById("experiment-grid").innerHTML, /data-exp-id="kalorimetrie"/);

  ctrl.selectExperiment("kalorimetrie");
  assert.equal(ctrl.getState().lab.experimentId, "kalorimetrie");
  ctrl.toggleAllLf(false);
  assert.equal(ctrl.getState().lab.experimentId, "god-test");
  assert.doesNotMatch(mockDoc.getElementById("experiment-grid").innerHTML, /data-exp-id="kalorimetrie"/);

  // 6. Switching to workbench experiment (galvanische-zellen) activates #workbench-view and overlay drawer mode
  ctrl.selectExperiment("galvanische-zellen");
  assert.equal(mockDoc.getElementById("split-layout").hidden, true);
  assert.equal(mockDoc.getElementById("workbench-view").hidden, false);
  assert.equal(mockDoc.getElementById("app-body").classList.contains("is-workbench-mode"), true);
  assert.equal(mockDoc.getElementById("catalog-toggle-btn").getAttribute("aria-expanded"), "false");
  ctrl.toggleCatalog(true);
  assert.equal(mockDoc.getElementById("catalog-backdrop").hidden, false);
  assert.equal(mockDoc.getElementById("catalog-controls").classList.contains("is-drawer-open"), true);
});

test("intro welcome strip and video modal handle first-visit dismissal, persistence, open, and close pause", () => {
  const { db, App } = loadAppBundle();
  const backing = new Map();
  const mockStorage = {
    getItem: (k) => (backing.has(k) ? backing.get(k) : null),
    setItem: (k, v) => backing.set(k, String(v))
  };

  function makeHarness() {
    let dialogOpen = false;
    let videoPaused = false;
    const dialogListeners = new Map();
    const elements = new Map();
    const makeEl = (extra = {}) => ({
      innerHTML: "",
      textContent: "",
      hidden: false,
      open: false,
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      attributes: {},
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      removeAttribute(k) { delete this.attributes[k]; },
      hasAttribute(k) { return k in this.attributes; },
      addEventListener(type, fn) {
        if (!dialogListeners.has(type)) dialogListeners.set(type, []);
        dialogListeners.get(type).push(fn);
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      closest: () => null,
      ...extra
    });

    const introDialog = makeEl({
      showModal() { this.open = true; dialogOpen = true; },
      close() {
        this.open = false;
        dialogOpen = false;
        (dialogListeners.get("close") || []).forEach((fn) => fn());
      }
    });
    const introVideo = makeEl({
      pause() { videoPaused = true; }
    });
    elements.set("intro-video-dialog", introDialog);
    elements.set("intro-modal-video", introVideo);

    const mockDoc = {
      documentElement: makeEl(),
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, makeEl());
        return elements.get(id);
      },
      querySelectorAll: () => [],
      addEventListener() {}
    };
    const ctrl = App.initVersuchsDatenbank({ document: mockDoc, storage: mockStorage, db });
    return { ctrl, mockDoc, introDialog, isOpen: () => dialogOpen, wasPaused: () => videoPaused };
  }

  // First visit: welcome strip is visible
  const first = makeHarness();
  assert.equal(first.ctrl.getState().introDismissed, false);
  assert.equal(first.mockDoc.getElementById("intro-welcome-strip").hidden, false);

  // Opening and closing intro modal pauses video on dialog close
  first.ctrl.openIntroVideo();
  assert.equal(first.isOpen(), true);
  first.introDialog.close();
  assert.equal(first.isOpen(), false);
  assert.equal(first.wasPaused(), true);

  // Dismissing persists across reload
  first.ctrl.dismissIntroWelcome(true);
  assert.equal(first.ctrl.getState().introDismissed, true);
  assert.equal(first.mockDoc.getElementById("intro-welcome-strip").hidden, true);

  const second = makeHarness();
  assert.equal(second.ctrl.getState().introDismissed, true);
  assert.equal(second.mockDoc.getElementById("intro-welcome-strip").hidden, true);
});
