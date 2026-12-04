import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadKalorimetrieBundle() {
  const kh = fs.readFileSync(path.resolve(ROOT, "data/kh_nachweise.js"), "utf8");
  const pr = fs.readFileSync(path.resolve(ROOT, "data/proteine_nachweise.js"), "utf8");
  const kal = fs.readFileSync(path.resolve(ROOT, "data/kalorimetrie.js"), "utf8");
  const mol = fs.readFileSync(path.resolve(ROOT, "data/molecule_structures.js"), "utf8");
  const app = fs.readFileSync(path.resolve(ROOT, "app.js"), "utf8");
  const sandbox = { window: {}, TextDecoder };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(kh + "\n" + pr + "\n" + kal + "\n" + mol + "\n" + app, sandbox);
  return {
    db: sandbox.VERSUCHS_DATENBANK,
    kal: sandbox.KALORIMETRIE_TOOL,
    App: sandbox.VersuchsDBApp
  };
}

test("kalorimetrie registers under Energetik and provides labProcedure and LF explanation", () => {
  const { db } = loadKalorimetrieBundle();
  assert.ok(db.categories.includes("Energetik"));
  const exp = db.experiments.find((e) => e.id === "kalorimetrie");
  assert.ok(exp, "Expected kalorimetrie experiment");
  assert.equal(exp.category, "Energetik");
  assert.equal(exp.level, "LF");
  assert.equal(exp.workspaceMode, "calorimetry");
  assert.ok(exp.labConfig.labProcedure && exp.labConfig.labProcedure.steps.length >= 3);
  assert.match(exp.lfSection.blocks.map((b) => b.html).join(" "), /Equal-Area/i);
});

test("parseUploadedCsv parses Standard CSV (with BOM and German decimals), SparkVue CSV, and Latin-1", () => {
  const { kal } = loadKalorimetrieBundle();

  // 1. Standard CSV with BOM and German comma decimals
  const standardCsv = "\ufeffZeit_s;Temperatur_C;Phase\n0;21,2;Vorperiode\n15;21,1;Vorperiode\n30;24,5;Hauptperiode\n45;26,2;Hauptperiode\n60;26,0;Nachperiode\n75;25,8;Nachperiode";
  const parsedStd = kal.parseUploadedCsv(standardCsv);
  assert.equal(parsedStd.hasPhaseColumn, true);
  assert.equal(parsedStd.rows.length, 6);
  assert.equal(parsedStd.rows[1].Temperatur_C, 21.1);
  assert.match(parsedStd.infoText, /Standard/);

  // 2. SparkVue export (date col dropped, no Phase col)
  const sparkCsv = "Date and Time,Time (s),Temperature (°C)\n2026-12-04 10:00:00,0,20.5\n2026-12-04 10:00:15,15,20.5\n2026-12-04 10:00:30,30,18.2\n2026-12-04 10:00:45,45,18.3";
  const parsedSpark = kal.parseUploadedCsv(sparkCsv);
  assert.equal(parsedSpark.hasPhaseColumn, false);
  assert.equal(parsedSpark.rows.length, 4);
  assert.equal(parsedSpark.rows[2].Zeit_s, 30);
  assert.equal(parsedSpark.rows[2].Temperatur_C, 18.2);
  assert.match(parsedSpark.infoText, /Datumsspalte ignoriert/);

  // 3. Latin-1 fallback via decodeCsvBytes
  const latin1Bytes = new Uint8Array(Buffer.from("Zeit_s;Temperatur_C\n0;22.1\n10;22.2\n# Gerät °C\n", "latin1"));
  const decoded = kal.decodeCsvBytes(latin1Bytes.buffer);
  assert.match(decoded, /Gerät °C/);

  // 4. Error on unknown columns
  assert.throws(() => kal.parseUploadedCsv("SpalteA;SpalteB\n1;2"), /Unbekanntes Format/);
});

test("calculateCalorimetry computes OLS regression, Equal-Area split, exothermic and endothermic ΔH accurately", () => {
  const { kal } = loadKalorimetrieBundle();

  // 1. Demo exothermic dataset (T rises ~21.2 -> 26.6 °C, so T2 > T1 and deltaT = T1 - T2 < 0, deltaH < 0)
  const parsedDemo = kal.parseUploadedCsv(kal.generateDemoCsv());
  const exo = kal.calculateCalorimetry(parsedDemo.rows, {
    cKal: 120,
    mLoesung: 100,
    cLoesung: 4.183,
    nStoff: 0.05
  });
  assert.ok(exo.metrics.T1_corr < exo.metrics.T2_corr, "Exothermic reaction must have T2 > T1");
  assert.ok(exo.metrics.deltaT_corr < -5 && exo.metrics.deltaT_corr > -6);
  assert.ok(exo.metrics.Q_reaktion < -2700 && exo.metrics.Q_reaktion > -3100);
  assert.ok(exo.metrics.deltaH_kJ < -54 && exo.metrics.deltaH_kJ > -62);
  assert.ok(exo.regression.splitTime >= 150 && exo.regression.splitTime <= 240);

  // 2. Endothermic dataset without Phase column -> applyManualPhases
  const endoRows = [
    { Zeit_s: 0, Temperatur_C: 22.0 },
    { Zeit_s: 10, Temperatur_C: 22.0 },
    { Zeit_s: 20, Temperatur_C: 22.0 },
    { Zeit_s: 30, Temperatur_C: 20.5 },
    { Zeit_s: 40, Temperatur_C: 18.0 },
    { Zeit_s: 50, Temperatur_C: 17.0 },
    { Zeit_s: 60, Temperatur_C: 17.0 },
    { Zeit_s: 70, Temperatur_C: 17.0 }
  ];
  const phased = kal.applyManualPhases(endoRows, 3, 5);
  const endo = kal.calculateCalorimetry(phased, {
    cKal: 100,
    mLoesung: 100,
    cLoesung: 4.183,
    nStoff: 0.05
  });
  assert.ok(Math.abs(endo.metrics.T1_corr - 22.0) < 1e-6);
  assert.ok(Math.abs(endo.metrics.T2_corr - 17.0) < 1e-6);
  assert.ok(Math.abs(endo.metrics.deltaT_corr - 5.0) < 1e-6);
  assert.ok(endo.metrics.deltaH_kJ > 0, "Endothermic reaction must yield ΔH > 0");

  // 3. Too few points triggers validation error
  assert.throws(
    () => kal.calculateCalorimetry([{ Zeit_s: 0, Temperatur_C: 20, Phase: "Vorperiode" }], { cKal: 120, mLoesung: 100, cLoesung: 4.183, nStoff: 0.002 }),
    /mindestens 2 Messpunkte/
  );
});

test("renderCalorimetryPlotSvg stays within safe viewBox margins and formatResultsCsv formats German CSV", () => {
  const { kal } = loadKalorimetrieBundle();
  const parsed = kal.parseUploadedCsv(kal.generateMusterCsv());
  const res = kal.calculateCalorimetry(parsed.rows, {
    cKal: 120,
    mLoesung: 100,
    cLoesung: 4.183,
    nStoff: 0.002
  });

  const svg = kal.renderCalorimetryPlotSvg(res, { title: "Muster", forExport: true });
  assert.match(svg, /^<svg\b[^>]*viewBox="0 0 760 440"/);
  const [, vw, vh] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
  for (const tm of svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g)) {
    const x = Number(tm[1]);
    const y = Number(tm[2]);
    assert.ok(
      x >= 8 && x <= vw - 8 && y >= 12 && y <= vh - 4,
      `Text "${tm[3]}" out of safe bounds (${x},${y}) in ${vw}x${vh}`
    );
  }

  const csvOut = kal.formatResultsCsv(res);
  assert.match(csvOut, /ΔT \[°C\];Q \[J\];ΔH \[kJ\/mol\]/);
  assert.match(csvOut, /,\d{4};/);
});

test("controller switches cleanly between standard experiment and Kalorimetrie evaluation workspace", () => {
  const { db, App } = loadKalorimetrieBundle();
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
      addEventListener() {},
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

  const elements = new Map();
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

  ctrl.selectExperiment("kalorimetrie");
  assert.equal(mockDoc.getElementById("standard-lab-view").hidden, true);
  assert.equal(mockDoc.getElementById("calorimetry-controls").hidden, false);
  assert.equal(mockDoc.getElementById("particle-stage").hidden, true);
  assert.equal(mockDoc.getElementById("calorimetry-output").hidden, false);
  assert.equal(mockDoc.getElementById("tab-particle").textContent, "Auswertung & Plot");

  const calc = ctrl.loadCalorimetryDemo();
  assert.ok(calc && calc.metrics.deltaH_kJ < 0);
  assert.match(mockDoc.getElementById("calorimetry-output").innerHTML, /<svg\b/);
  assert.match(mockDoc.getElementById("calorimetry-output").innerHTML, /kJ\/mol/);
  assert.ok(ctrl.getState().doneIds.includes("kalorimetrie"));

  // Switching back to a standard experiment restores normal lab & particle UI
  ctrl.selectExperiment("benedict-probe");
  assert.equal(mockDoc.getElementById("standard-lab-view").hidden, false);
  assert.equal(mockDoc.getElementById("calorimetry-controls").hidden, true);
  assert.equal(mockDoc.getElementById("particle-stage").hidden, false);
  assert.equal(mockDoc.getElementById("calorimetry-output").hidden, true);
  assert.equal(mockDoc.getElementById("tab-particle").textContent, "Teilchenebene");
});
