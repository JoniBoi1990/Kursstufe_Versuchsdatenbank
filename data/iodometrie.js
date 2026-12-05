(function (root) {
  "use strict";

  const STORAGE_KEY = "versuchsdb_iodometrie_v1";

  const LAB1A = {
    cI2: 0.050,
    vSampleMl: 5.0,
    eqVol: 7.9,
    nSo3Init: 0.395
  };

  const SAMPLES_1B = {
    weissburgunder: {
      name: "50,0 mL Weißburgunder „trocken“ (Hauptversuch M4)",
      shortName: "50,0 mL Weißburgunder",
      vSampleL: 0.050,
      initColor: "rgba(244, 230, 168, 0.72)",
      vEqThio: 8.1,
      vUsedI2: 1.9,
      so2MgL: 121.7
    },
    arbeitsblatt: {
      name: "50,0 mL Weißwein „Müller-Thurgau trocken“",
      shortName: "50,0 mL Weißwein B",
      vSampleL: 0.050,
      initColor: "rgba(244, 230, 168, 0.72)",
      vEqThio: 7.7,
      vUsedI2: 2.3,
      so2MgL: 147.3
    },
    sulfitlsg: {
      name: "5,0 mL Natriumsulfitlösung aus Variante 1a",
      shortName: "5,0 mL Na₂SO₃-Lösung",
      vSampleL: 0.005,
      initColor: "rgba(210, 230, 244, 0.58)",
      vEqThio: 2.1,
      vUsedI2: 7.9,
      so2MgL: null
    }
  };

  const COL = {
    empty: "rgba(255, 255, 255, 0)",
    clear: "rgba(210, 230, 244, 0.58)",
    wine: "rgba(244, 230, 168, 0.72)",
    iodine: "#a85d18",
    starchBlue: "#182e6f",
    starchMid: "#2b4a9e",
    starchLight: "#5c78c4",
    overBlue: "#0f1d47",
    baWhite: "#f1f5f9",
    agYellow: "#ebe07a"
  };

  function fmtDE(num, digits = 1) {
    return Number(num).toFixed(digits).replace(".", ",");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureDatabase(target) {
    const db = (target.VERSUCHS_DATENBANK = target.VERSUCHS_DATENBANK || {
      categories: [],
      learningPaths: [],
      experiments: []
    });
    if (!db.categories.includes("Elektrochemie")) {
      db.categories.push("Elektrochemie");
    }
    return db;
  }

  function registerExperiment(db, experiment) {
    const idx = db.experiments.findIndex((item) => item.id === experiment.id);
    if (idx >= 0) {
      db.experiments[idx] = experiment;
    } else {
      db.experiments.push(experiment);
    }
  }

  function compute1aState({ step = 0, vol = 0, fa = false, fb = false } = {}) {
    const safeStep = Math.max(0, Math.min(4, Math.floor(Number(step) || 0)));
    const safeVol = safeStep >= 4 ? Math.max(0, Math.min(10.0, Number(vol) || 0)) : 0;
    const nAddedI2 = safeStep >= 4 ? safeVol * LAB1A.cI2 : 0;
    const nSo3Left = safeStep >= 1 ? Math.max(0, LAB1A.nSo3Init - nAddedI2) : 0;
    const nSo4Formed = safeStep >= 1 ? Math.min(LAB1A.nSo3Init, nAddedI2) : 0;
    const nFreeI2 = safeStep >= 4 ? Math.max(0, nAddedI2 - LAB1A.nSo3Init) : 0;
    const reachedEp = safeStep >= 4 && safeVol >= LAB1A.eqVol - 1e-6;
    const overtitrated = safeStep >= 4 && safeVol > LAB1A.eqVol + 0.05;

    let flaskFill = COL.empty;
    if (safeStep > 0) {
      if (!reachedEp) flaskFill = COL.clear;
      else if (!overtitrated) flaskFill = COL.starchBlue;
      else flaskFill = COL.overBlue;
    }

    let badgeKind = "neutral";
    let badgeText = `Vorbereitung (${safeStep}/4)`;
    let statusText = "Beginne mit Schritt 1 (5,0 mL Natriumsulfitlösung pipettieren).";

    if (safeStep === 1) {
      statusText = "5,0 mL Natriumsulfitlösung vorgelegt. In Schritt 2 mit verd. Salzsäure vorsichtig ansäuern.";
    } else if (safeStep === 2) {
      statusText = "Schwach angesäuert (ohne SO₂-Gasentwicklung). In Schritt 3 Stärkelösung zugeben.";
    } else if (safeStep === 3) {
      statusText = "Stärke zugegeben (farblos). In Schritt 4 Bürette mit Iodlösung (0,050 mol/L) füllen.";
    } else if (safeStep === 4 && safeVol === 0) {
      badgeKind = "ready";
      badgeText = "Titration bereit";
      statusText = "Bürette auf 0,0 mL gefüllt. Tropfe Iodlösung zu (+1,0 mL, +0,1 mL oder automatisch bis zum Umschlag).";
    } else if (safeStep === 4 && !reachedEp) {
      badgeKind = "ready";
      badgeText = "Titration läuft";
      const hint = safeVol >= 7.0 ? " (Nahe am Äquivalenzpunkt — jetzt tropfenweise +0,1 mL zugeben!)" : "";
      statusText = `V(I₂) = ${fmtDE(safeVol)} mL: Eingetropftes Iod wird sofort zu farblosem I⁻ reduziert.${hint}`;
    } else if (reachedEp && !overtitrated) {
      badgeKind = "ok";
      badgeText = "Äquivalenzpunkt (7,9 mL)";
      statusText = "✓ Äquivalenzpunkt bei V(I₂) = 7,9 mL erreicht! Erste Spur überschüssiges I₂ bildet tiefblauen Iod-Stärke-Komplex. Folgeversuche A und B sind freigeschaltet.";
    } else if (overtitrated) {
      badgeKind = "warn";
      badgeText = `Übertitriert (${fmtDE(safeVol)} mL)`;
      statusText = `Bei V(I₂) = ${fmtDE(safeVol)} mL ist übertitriert — der Umschlag nach tiefblau trat exakt bei 7,9 mL ein.`;
    }

    const flaskLabels = [
      "Leer (0 mL)",
      "5,0 mL Na₂SO₃ (farblos)",
      "Na₂SO₃ + HCl (sauer)",
      "Na₂SO₃ + HCl + Stärke",
      !reachedEp ? `Klar & farblos (+ ${fmtDE(safeVol)} mL I₂)` : "Tiefdunkelblau (ÄP 7,9 mL)"
    ];

    return {
      step: safeStep,
      vol: safeVol,
      fa: Boolean(fa),
      fb: Boolean(fb),
      nAddedI2,
      nSo3Left,
      nSo4Formed,
      nFreeI2,
      reachedEp,
      overtitrated,
      flaskFill,
      badgeKind,
      badgeText,
      statusText,
      flaskLabel: flaskLabels[safeStep]
    };
  }

  function compute1bState({ sampleKey = "weissburgunder", step = 0, vol = 0 } = {}) {
    const key = SAMPLES_1B[sampleKey] ? sampleKey : "weissburgunder";
    const sample = SAMPLES_1B[key];
    const eq = sample.vEqThio;
    const safeStep = Math.max(0, Math.min(4, Math.floor(Number(step) || 0)));
    const safeVol = safeStep >= 4 ? Math.max(0, Math.min(10.0, Number(vol) || 0)) : 0;

    const vUsedBySo3 = safeStep >= 3 ? sample.vUsedI2 : 0;
    const vTitratedByThio = safeStep >= 4 ? Math.min(eq, safeVol) : 0;
    const vFreeRestI2 = safeStep >= 3 ? Math.max(0, +(eq - vTitratedByThio).toFixed(1)) : 0;
    const nFreeRestMmol = vFreeRestI2 * 0.05;
    const reachedEp = safeStep >= 4 && safeVol >= eq - 1e-6;

    let flaskFill = COL.empty;
    if (safeStep === 1 || safeStep === 2) flaskFill = sample.initColor;
    else if (safeStep >= 3) {
      if (safeVol < eq - 0.5) flaskFill = COL.starchBlue;
      else if (!reachedEp) flaskFill = COL.starchMid;
      else flaskFill = sample.initColor;
    }

    let badgeKind = "neutral";
    let badgeText = `Vorbereitung (${safeStep}/4)`;
    let statusText = `Beginne mit Schritt 1 (${sample.shortName} vorlegen).`;

    if (safeStep === 1) {
      statusText = `${sample.shortName} vorgelegt. In Schritt 2 ca. 5 mL Stärkelösung als Indikator zugeben.`;
    } else if (safeStep === 2) {
      statusText = "Stärke zugegeben (noch keine Blaufärbung). In Schritt 3 genau 10,0 mL I₂-Lösung (0,050 mol/L) im Überschuss pipettieren.";
    } else if (safeStep === 3) {
      badgeKind = "ready";
      badgeText = "Reaktion I abgeschlossen";
      statusText = `10,0 mL I₂-Überschuss zugegeben (${fmtDE(sample.vUsedI2)} mL verbraucht, ${fmtDE(eq)} mL Rest-I₂ färben tiefblau). Jetzt Bürette mit Na₂S₂O₃ füllen.`;
    } else if (safeStep === 4 && safeVol === 0) {
      badgeKind = "ready";
      badgeText = "Rücktitration bereit";
      statusText = "Bürette mit Na₂S₂O₃ (0,10 mol/L) auf 0,0 mL gefüllt. Titriere bis zum schlagartigen Umschlag nach weingelb/farblos.";
    } else if (safeStep === 4 && !reachedEp) {
      badgeKind = "ready";
      badgeText = "Rücktitration läuft";
      const hint = safeVol >= eq - 1.0 ? " (Kurz vor dem ÄP — tropfenweise +0,1 mL zugeben!)" : "";
      statusText = `V(Na₂S₂O₃) = ${fmtDE(safeVol)} mL: Noch ${fmtDE(vFreeRestI2)} mL Rest-I₂ im Kolben (Lösung bleibt tiefblau).${hint}`;
    } else if (reachedEp) {
      badgeKind = "ok";
      badgeText = `ÄP erreicht (${fmtDE(eq)} mL)`;
      statusText = `✓ Umschlag bei V(Na₂S₂O₃) = ${fmtDE(eq)} mL! Alles Rest-Iod ist zu I⁻ reduziert (Lösung weingelb/farblos). Messwert ins Protokoll übernommen.`;
    }

    return {
      sampleKey: key,
      sample,
      step: safeStep,
      vol: safeVol,
      vEqThio: eq,
      vUsedBySo3,
      vTitratedByThio,
      vFreeRestI2,
      nFreeRestMmol,
      reachedEp,
      flaskFill,
      badgeKind,
      badgeText,
      statusText
    };
  }

  function renderTitrationApparatusSvg({ idPrefix, titleText, buretteFillColor, step, vol, flaskFill, dropping = false, swirlOpacity = 0 }) {
    const ticks = Array.from({ length: 11 }, (_, i) => {
      const y = 32 + i * 11;
      const isMajor = i % 2 === 0;
      return `<line x1="103" y1="${y}" x2="${isMajor ? 113 : 109}" y2="${y}" stroke="var(--text-muted, #516170)" stroke-width="1"/>
        ${isMajor ? `<text x="99" y="${y + 3}" font-size="8.5" text-anchor="end" fill="var(--text-muted, #516170)">${i}</text>` : ""}`;
    }).join("");

    const heights = [0, 26, 32, 40, 40];
    const baseH = heights[step] || 0;
    const titrH = step >= 4 ? Math.round(vol * 1.5) : 0;
    const totalH = baseH + titrH;
    const flaskY = 285 - totalH;

    let burY = 148;
    let burH = 0;
    if (step >= 4) {
      const usedPx = Math.min(110, vol * 11);
      burY = 32 + usedPx;
      burH = Math.max(0, 116 - usedPx);
    }

    return `<svg viewBox="0 0 220 318" class="wb-titration-svg${dropping ? " dropping" : ""}" role="img" aria-label="${escapeHtml(titleText)}">
      <defs>
        <clipPath id="${idPrefix}-burette-clip"><rect x="103" y="26" width="14" height="122" rx="2"/></clipPath>
        <clipPath id="${idPrefix}-flask-clip"><path d="M98 188 H122 V210 L154 274 A8 8 0 0 1 146 285 H74 A8 8 0 0 1 66 274 L98 210 Z"/></clipPath>
      </defs>
      <rect x="18" y="296" width="175" height="10" rx="3" fill="#64748b"/>
      <rect x="34" y="14" width="7" height="284" rx="2" fill="#94a3b8"/>
      <rect x="34" y="68" width="70" height="6" rx="2" fill="#64748b"/>
      <rect x="100" y="64" width="20" height="14" rx="3" fill="none" stroke="var(--text-muted, #475569)" stroke-width="2.2"/>
      <rect x="58" y="285" width="104" height="12" rx="3" fill="var(--bg-subtle, #dbe3ea)" stroke="var(--border, #7b8c9b)" stroke-width="1.5"/>
      <circle cx="82" cy="291" r="2.6" fill="#006699"/>
      <circle cx="138" cy="291" r="2.6" fill="#15803d"/>

      <g clip-path="url(#${idPrefix}-burette-clip)">
        <rect x="103" y="26" width="14" height="122" fill="var(--bg-card, #ffffff)" fill-opacity="0.72"/>
        <rect class="burette-liq" x="103" y="${burY}" width="14" height="${burH}" fill="${buretteFillColor}"/>
      </g>
      <rect x="103" y="26" width="14" height="122" rx="2" fill="none" stroke="var(--text-muted, #5b6d7d)" stroke-width="1.8"/>
      <path d="M106 148 L108 168 H112 L114 148" fill="var(--bg-card, #ffffff)" fill-opacity="0.65" stroke="var(--text-muted, #5b6d7d)" stroke-width="1.6"/>
      ${ticks}
      <rect x="101" y="152" width="18" height="6" rx="2" fill="#475569"/>
      <rect class="stopcock-handle" x="116" y="150" width="11" height="10" rx="2" fill="#dc2626"/>
      <circle class="titration-drop" cx="110" cy="173" r="3.6" fill="${buretteFillColor}"/>

      <g clip-path="url(#${idPrefix}-flask-clip)">
        <rect x="60" y="185" width="100" height="105" fill="var(--bg-card, #ffffff)" fill-opacity="0.55"/>
        <rect class="flask-liq" x="60" y="${flaskY}" width="100" height="${totalH}" fill="${flaskFill}"/>
        <ellipse class="swirl-cloud" cx="110" cy="252" rx="22" ry="12" fill="${COL.starchBlue}" opacity="${swirlOpacity}"/>
        <rect class="stir-bar" x="101" y="279" width="18" height="4.2" rx="2" fill="#ffffff" stroke="#64748b" stroke-width="1"/>
      </g>
      <path d="M98 188 V210 L66 274 A8 8 0 0 0 74 285 H146 A8 8 0 0 0 154 274 L122 210 V188" fill="none" stroke="var(--text-muted, #5b6d7d)" stroke-width="2.1"/>
      <line x1="94" y1="188" x2="126" y2="188" stroke="var(--text-muted, #5b6d7d)" stroke-width="2.4" stroke-linecap="round"/>
      <text x="110" y="270" font-size="9.5" text-anchor="middle" fill="${flaskFill === COL.starchBlue || flaskFill === COL.overBlue ? "#ffffff" : "var(--text-muted, #475569)"}" font-weight="700">250 mL</text>
    </svg>`;
  }

  function renderFollowBeakerSvg({ idPrefix, titleText, dropColor, pptColor, done }) {
    return `<svg viewBox="0 0 130 155" class="wb-follow-svg" role="img" aria-label="${escapeHtml(titleText)}">
      <defs><clipPath id="${idPrefix}-clip"><path d="M28 34 V128 A10 10 0 0 0 38 138 H92 A10 10 0 0 0 102 128 V34 Z"/></clipPath></defs>
      <path d="M61 4 H69 V16 L66 24 H64 L61 16 Z" fill="#94a3b8" stroke="#475569" stroke-width="1.2"/>
      <circle cx="65" cy="28" r="3" fill="${dropColor}" opacity="${done ? "0" : "0.75"}"/>
      <g clip-path="url(#${idPrefix}-clip)">
        <rect x="25" y="34" width="80" height="106" fill="var(--bg-card, #ffffff)" fill-opacity="0.5"/>
        <rect x="25" y="70" width="80" height="70" fill="${COL.starchLight}" fill-opacity="0.72"/>
        <g class="ppt-layer" opacity="${done ? "1" : "0"}" fill="${pptColor}" stroke="rgba(90,90,90,0.35)" stroke-width="0.7">
          <rect x="28" y="124" width="74" height="15" rx="4"/>
          <circle cx="42" cy="118" r="3.2"/><circle cx="55" cy="120" r="3.8"/><circle cx="68" cy="117" r="3.4"/>
          <circle cx="81" cy="119" r="3.5"/><circle cx="48" cy="111" r="2.4"/><circle cx="74" cy="109" r="2.5"/>
        </g>
      </g>
      <path d="M28 34 V128 A10 10 0 0 0 38 138 H92 A10 10 0 0 0 102 128 V34" fill="none" stroke="var(--text-muted, #5b6d7d)" stroke-width="2"/>
    </svg>`;
  }

  const iodometrieExperiment = {
    id: "iodometrie",
    title: "Iodometrie",
    subtitle: "Direkte Redoxtitration (1a) & Rücktitration von Sulfit in Weißwein (1b)",
    category: "Elektrochemie",
    tags: ["#Elektrochemie", "#Redox", "#Iodometrie", "#Titration", "#Ruecktitration", "#Wein", "#Sulfit"],
    level: "LF",
    learningPathOrder: 9,
    workspaceMode: "workbench",
    summaryCard: {
      target: "Sulfit- bzw. SO₂-Gehalt über Redoxtitration am System (I₂ / 2 I⁻)",
      reagent: "1a: I₂-Lösung (0,050 mol/L) + Stärke | 1b: 10,0 mL I₂-Überschuss + Na₂S₂O₃ (0,10 mol/L)",
      positiveSignal: "1a: farblos → tiefdunkelblau (7,9 mL) | 1b: tiefdunkelblau → weingelb/farblos"
    },
    labConfig: {
      apparatus: "workbench",
      reagentLabel: "",
      reagentActionLabel: "",
      supportsHeating: false,
      heatingHint: "",
      samples: [],
      getOutcome() {
        return {
          statusBadge: "idle",
          liquidColor: "#e6f4fb",
          observationShort: ""
        };
      }
    },
    particleModel: {
      title: "Teilchenebene: Redoxtitration (I₂ / 2 I⁻)",
      legend: [],
      renderSvg() {
        return "";
      }
    },
    lfSection: {
      title: "LF-Vertiefung: Triiodid, Iod-Stärke-Komplex & Methodenvergleich",
      blocks: [
        {
          heading: "Warum Kaliumiodid (KI) und Stärkelösung?",
          html: "<p>Unpolares I₂ löst sich in KI-Lösung unter Bildung wasserlöslicher Triiodid-Ionen: <code>I₂ + I⁻ ⇌ I₃⁻</code>. Mit Amylose bildet freies I₂/I₃⁻ tiefdunkelblaue Charge-Transfer-Komplexe; reines I⁻ bleibt mit Stärke farblos.</p>"
        },
        {
          heading: "Reaktionsgleichungen (Variante 1a & 1b)",
          html: "<p class=\"chem-eq\">Reaktion I: SO₃²⁻ + I₂ + H₂O → SO₄²⁻ + 2 I⁻ + 2 H⁺<br>Reaktion II: 2 S₂O₃²⁻ + I₂ → S₄O₆²⁻ + 2 I⁻</p>"
        }
      ]
    }
  };

  function createIodometrieWorkbench(ctx) {
    const { stageEl, dockEl, store, doc: ctxDoc } = ctx;
    if (!stageEl || !dockEl) return null;
    const doc = ctxDoc || stageEl.ownerDocument || (typeof root.document !== "undefined" ? root.document : null);

    let saved = {};
    try {
      const raw = store && store.get(STORAGE_KEY, "");
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = {};
    }

    const wb = {
      variant: saved.variant === "1b" ? "1b" : "1a",
      dockTab: "protocol", // protocol | lab | theory
      v1a: {
        step: saved.v1a?.step ?? 0,
        vol: saved.v1a?.vol ?? 0,
        fa: Boolean(saved.v1a?.fa),
        fb: Boolean(saved.v1a?.fb),
        swirl: 0,
        dropping: false
      },
      v1b: {
        sampleKey: saved.v1b?.sampleKey && SAMPLES_1B[saved.v1b.sampleKey] ? saved.v1b.sampleKey : "weissburgunder",
        step: saved.v1b?.step ?? 0,
        vol: saved.v1b?.vol ?? 0,
        dropping: false
      },
      records: saved.records || {}
    };

    let autoCancelled = false;
    let autoRunning = false;
    let activeTimers = [];
    let activeRafs = [];

    function persist() {
      if (!store) return;
      try {
        store.set(STORAGE_KEY, JSON.stringify({
          variant: wb.variant,
          v1a: { step: wb.v1a.step, vol: wb.v1a.vol, fa: wb.v1a.fa, fb: wb.v1a.fb },
          v1b: { sampleKey: wb.v1b.sampleKey, step: wb.v1b.step, vol: wb.v1b.vol },
          records: wb.records
        }));
      } catch {
        // ignore storage errors
      }
    }

    function clearTimers() {
      activeTimers.forEach((id) => clearTimeout(id));
      activeTimers = [];
      if (typeof root.cancelAnimationFrame === "function") {
        activeRafs.forEach((id) => root.cancelAnimationFrame(id));
      }
      activeRafs = [];
    }

    function sleep(ms) {
      return new Promise((resolve) => {
        const id = setTimeout(resolve, ms);
        activeTimers.push(id);
      });
    }

    function preserveScrollDuringRender(targets, renderFn) {
      const canScrollTo = typeof root.scrollTo === "function";
      const prevX = typeof root.scrollX === "number" ? root.scrollX : 0;
      const prevY = typeof root.scrollY === "number"
        ? root.scrollY
        : (doc && doc.documentElement && typeof doc.documentElement.scrollTop === "number"
            ? doc.documentElement.scrollTop
            : 0);

      let focusSel = null;
      const activeEl = doc && doc.activeElement;
      const inStage = Boolean(
        activeEl &&
        typeof activeEl.getAttribute === "function" &&
        (typeof stageEl.contains !== "function" || stageEl.contains(activeEl))
      );
      if (inStage) {
        const action = activeEl.getAttribute("data-wb-action");
        const val = activeEl.getAttribute("data-val");
        const change = activeEl.getAttribute("data-wb-change");
        if (action) {
          focusSel = `[data-wb-action="${action}"]${val !== null ? `[data-val="${val}"]` : ""}`;
        } else if (change) {
          focusSel = `[data-wb-change="${change}"]`;
        }
      }

      const locked = [];
      targets.forEach((el) => {
        if (el && el.style && typeof el.offsetHeight === "number" && el.offsetHeight > 0) {
          el.style.minBlockSize = `${el.offsetHeight}px`;
          locked.push(el);
        }
      });

      renderFn();

      if (focusSel && typeof stageEl.querySelector === "function") {
        const nextCtrl = stageEl.querySelector(focusSel);
        if (nextCtrl && !nextCtrl.disabled && typeof nextCtrl.focus === "function") {
          try {
            nextCtrl.focus({ preventScroll: true });
          } catch {
            nextCtrl.focus();
          }
        }
      }

      if (canScrollTo && root.scrollY !== prevY) {
        root.scrollTo(prevX, prevY);
      }

      const release = () => {
        locked.forEach((el) => {
          if (el.style) el.style.minBlockSize = "";
        });
        if (canScrollTo && root.scrollY !== prevY) {
          root.scrollTo(prevX, prevY);
        }
      };

      if (locked.length > 0 && typeof root.requestAnimationFrame === "function") {
        const rafId = root.requestAnimationFrame(() => {
          activeRafs = activeRafs.filter((id) => id !== rafId);
          release();
        });
        activeRafs.push(rafId);
      } else {
        release();
      }
    }

    function maybeRecordCurrent() {
      const before = JSON.stringify(wb.records);
      if (wb.variant === "1a") {
        const s = compute1aState(wb.v1a);
        if (s.reachedEp) {
          wb.records["1a"] = {
            key: "1a",
            variant: "1a Direkt",
            sample: "5,0 mL Na₂SO₃-Lösung",
            vol: `${fmtDE(LAB1A.eqVol, 1)} mL I₂ (0,050 M)`,
            obs: `Farbumschlag farblos → tiefblau; A: ${wb.v1a.fa ? "BaSO₄↓ (weiß)" : "offen"}; B: ${wb.v1a.fb ? "AgI↓ (gelblich)" : "offen"}`
          };
        }
      } else {
        const s = compute1bState(wb.v1b);
        if (s.reachedEp) {
          const resTxt = s.sample.so2MgL !== null
            ? `≈ ${fmtDE(s.sample.so2MgL, 1)} mg/L SO₂`
            : "c(Na₂SO₃) ≈ 0,079 mol/L";
          wb.records[`1b_${s.sampleKey}`] = {
            key: `1b_${s.sampleKey}`,
            variant: "1b Rücktitration",
            sample: s.sample.shortName,
            vol: `${fmtDE(s.vEqThio, 1)} mL Na₂S₂O₃ (0,10 M)`,
            obs: `Umschlag blau → weingelb/farblos (${resTxt})`
          };
        }
      }
      return JSON.stringify(wb.records) !== before;
    }

    function writeStageHtml() {
      const is1a = wb.variant === "1a";
      const s1a = compute1aState(wb.v1a);
      const s1b = compute1bState(wb.v1b);

      const variantBar = `<div class="wb-toolbar-row">
        <div class="wb-pill-bar" role="group" aria-label="Iodometrie-Variante wählen">
          <button type="button" class="wb-pill${is1a ? " is-active" : ""}" data-wb-action="variant" data-val="1a">Variante 1a: Direkte Iodometrie (Na₂SO₃)</button>
          <button type="button" class="wb-pill${!is1a ? " is-active" : ""}" data-wb-action="variant" data-val="1b">Variante 1b: Rücktitration (Weißwein)</button>
        </div>
      </div>`;

      const renderPrepBtn = (action, stepNum, currentStep, label) => {
        const isDone = currentStep >= stepNum;
        const isNext = currentStep === stepNum - 1;
        const cls = isDone ? "secondary-btn wb-step-done" : (isNext ? "primary-btn" : "ghost-btn");
        const dis = autoRunning || !isNext ? " disabled" : "";
        return `<button type="button" class="${cls} wb-btn-sm" data-wb-action="${action}" data-val="${stepNum}"${dis}>${isDone ? "✓ " : ""}${label}</button>`;
      };
      const renderQuickstartBtn = (action, currentStep) => {
        const ready = currentStep >= 4;
        const cls = ready ? "secondary-btn wb-step-done" : "ghost-btn is-toggled";
        const dis = autoRunning || ready ? " disabled" : "";
        return `<button type="button" class="${cls} wb-btn-sm" data-wb-action="${action}"${dis}>${ready ? "✓ Titrationsbereit" : "⚡ Direkt titrieren"}</button>`;
      };

      let bodyHtml = "";
      if (is1a) {
        const pctSo3 = Math.round((s1a.nSo3Left / LAB1A.nSo3Init) * 100);
        const pctSo4 = Math.round((s1a.nSo4Formed / LAB1A.nSo3Init) * 100);
        const pctI2 = Math.min(100, Math.round((s1a.nFreeI2 / 0.05) * 100));
        const canTitrate = !autoRunning && s1a.step >= 4 && s1a.vol < LAB1A.eqVol;

        bodyHtml = `
          <div class="wb-grid">
            <div class="wb-stage-box">
              ${renderTitrationApparatusSvg({
                idPrefix: "wb-1a",
                titleText: "Titrationsstand Variante 1a: Direkte Iodometrie",
                buretteFillColor: COL.iodine,
                step: s1a.step,
                vol: s1a.vol,
                flaskFill: s1a.flaskFill,
                dropping: wb.v1a.dropping,
                swirlOpacity: wb.v1a.swirl
              })}
              <div class="wb-readout-grid wb-readout-2">
                <div class="wb-readout-card"><span class="wb-readout-lbl">Bürette (I₂ 0,050 M)</span><output class="wb-readout-val">${fmtDE(s1a.vol, 1)} mL</output></div>
                <div class="wb-readout-card"><span class="wb-readout-lbl">Erlenmeyerkolben</span><output class="wb-readout-val">${escapeHtml(s1a.flaskLabel)}</output></div>
              </div>
              <p class="wb-status-box" data-tone="${s1a.badgeKind === "ok" ? "ok" : "warn"}" aria-live="polite"><strong>${escapeHtml(s1a.badgeText)}:</strong> ${escapeHtml(s1a.statusText)}</p>
            </div>

            <div class="wb-controls-stack">
              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>1. Vorbereitung (1a)</span>
                  ${renderQuickstartBtn("1a-quickstart", s1a.step)}
                </div>
                <div class="wb-btn-row">
                  ${renderPrepBtn("1a-prep", 1, s1a.step, "1. 5 mL Na₂SO₃")}
                  ${renderPrepBtn("1a-prep", 2, s1a.step, "2. verd. HCl")}
                  ${renderPrepBtn("1a-prep", 3, s1a.step, "3. Stärke")}
                  ${renderPrepBtn("1a-prep", 4, s1a.step, "4. Bürette füllen")}
                </div>
              </div>

              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>2. Titrieren &amp; Stoffmengenbilanz</span>
                  ${s1a.step < 4 ? '<span class="wb-lock-hint">Erst Vorbereitung 1–4 oder ⚡ Direkt titrieren</span>' : ""}
                </div>
                <div class="wb-btn-row">
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="1a-add" data-val="1"${!canTitrate || s1a.vol > LAB1A.eqVol - 1.0 ? " disabled" : ""}>+1,0 mL</button>
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="1a-add" data-val="0.1"${!canTitrate ? " disabled" : ""}>+0,1 mL</button>
                  <button type="button" class="secondary-btn wb-btn-sm" data-wb-action="1a-auto"${!canTitrate ? " disabled" : ""}>Bis ÄP (7,9 mL)</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="1a-reset"${autoRunning || (s1a.step === 0 && s1a.vol === 0) ? " disabled" : ""}>↺ Reset</button>
                </div>
                <div class="wb-meter-list">
                  <div class="wb-meter-row"><span>Sulfit SO₃²⁻</span><div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctSo3}%;background:#0284c7"></div></div><span>${fmtDE(s1a.nSo3Left, 3)} mmol</span></div>
                  <div class="wb-meter-row"><span>Sulfat SO₄²⁻</span><div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctSo4}%;background:#16a34a"></div></div><span>${fmtDE(s1a.nSo4Formed, 3)} mmol</span></div>
                  <div class="wb-meter-row"><span>Freies I₂ / Stärke</span><div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctI2}%;background:#182e6f"></div></div><span>${fmtDE(s1a.nFreeI2, 3)} mmol</span></div>
                </div>
              </div>

              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>3. Folgeversuche A &amp; B (Produktnachweise)</span>
                  ${!s1a.reachedEp ? '<span class="wb-lock-hint">Ab Äquivalenzpunkt (7,9 mL) aktiv</span>' : ""}
                </div>
                <div class="wb-follow-grid">
                  <div class="wb-follow-card">
                    ${renderFollowBeakerSvg({ idPrefix: "wb-fa", titleText: "Folgeversuch A mit Ba(OH)₂", dropColor: COL.clear, pptColor: COL.baWhite, done: s1a.fa })}
                    <button type="button" class="${s1a.fa ? "secondary-btn wb-step-done" : (s1a.reachedEp ? "primary-btn" : "ghost-btn")} wb-btn-sm" data-wb-action="1a-fa"${s1a.reachedEp ? "" : " disabled"}>${s1a.fa ? "✓ BaSO₄↓ (weiß)" : "Ba(OH)₂ zugeben"}</button>
                  </div>
                  <div class="wb-follow-card">
                    ${renderFollowBeakerSvg({ idPrefix: "wb-fb", titleText: "Folgeversuch B mit AgNO₃", dropColor: COL.clear, pptColor: COL.agYellow, done: s1a.fb })}
                    <button type="button" class="${s1a.fb ? "secondary-btn wb-step-done" : (s1a.reachedEp ? "primary-btn" : "ghost-btn")} wb-btn-sm" data-wb-action="1a-fb"${s1a.reachedEp ? "" : " disabled"}>${s1a.fb ? "✓ AgI↓ (gelblich)" : "AgNO₃ zutropfen"}</button>
                  </div>
                </div>
              </div>
            </div>
          </div>`;
      } else {
        const pctUsed = Math.round((s1b.vUsedBySo3 / 10) * 100);
        const pctTitr = Math.round((s1b.vTitratedByThio / 10) * 100);
        const pctRest = Math.round((s1b.vFreeRestI2 / 10) * 100);
        const canTitrate = !autoRunning && s1b.step >= 4 && s1b.vol < s1b.vEqThio;

        bodyHtml = `
          <div class="wb-grid">
            <div class="wb-stage-box">
              ${renderTitrationApparatusSvg({
                idPrefix: "wb-1b",
                titleText: "Titrationsstand Variante 1b: Rücktitration",
                buretteFillColor: COL.clear,
                step: s1b.step,
                vol: s1b.vol,
                flaskFill: s1b.flaskFill,
                dropping: wb.v1b.dropping,
                swirlOpacity: 0
              })}
              <div class="wb-readout-grid wb-readout-2">
                <div class="wb-readout-card"><span class="wb-readout-lbl">Bürette (Na₂S₂O₃ 0,10 M)</span><output class="wb-readout-val">${fmtDE(s1b.vol, 1)} mL</output></div>
                <div class="wb-readout-card"><span class="wb-readout-lbl">Rest-I₂ im Kolben</span><output class="wb-readout-val">${s1b.step >= 3 ? `${fmtDE(s1b.vFreeRestI2, 1)} mL (${fmtDE(s1b.nFreeRestMmol, 3)} mmol)` : "noch kein I₂"}</output></div>
              </div>
              <p class="wb-status-box" data-tone="${s1b.badgeKind === "ok" ? "ok" : "warn"}" aria-live="polite"><strong>${escapeHtml(s1b.badgeText)}:</strong> ${escapeHtml(s1b.statusText)}</p>
            </div>

            <div class="wb-controls-stack">
              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>1. Probe wählen &amp; Fixierung (1b)</span>
                  ${renderQuickstartBtn("1b-quickstart", s1b.step)}
                </div>
                <label class="wb-field">Analysenprobe
                  <select class="wb-select" data-wb-change="1b-sample"${autoRunning ? " disabled" : ""}>
                    ${Object.entries(SAMPLES_1B).map(([k, info]) => `<option value="${k}"${s1b.sampleKey === k ? " selected" : ""}>${escapeHtml(info.name)}</option>`).join("")}
                  </select>
                </label>
                <div class="wb-btn-row">
                  ${renderPrepBtn("1b-prep", 1, s1b.step, "1. Probe")}
                  ${renderPrepBtn("1b-prep", 2, s1b.step, "2. Stärke")}
                  ${renderPrepBtn("1b-prep", 3, s1b.step, "3. 10,0 mL I₂")}
                  ${renderPrepBtn("1b-prep", 4, s1b.step, "4. Bürette füllen")}
                </div>
              </div>

              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>2. Rücktitration &amp; Vorlage-Bilanz (10,0 mL I₂)</span>
                  ${s1b.step < 4 ? '<span class="wb-lock-hint">Erst Vorbereitung 1–4 oder ⚡ Direkt titrieren</span>' : ""}
                </div>
                <div class="wb-btn-row">
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="1b-add" data-val="1"${!canTitrate || s1b.vol > s1b.vEqThio - 1.0 ? " disabled" : ""}>+1,0 mL</button>
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="1b-add" data-val="0.1"${!canTitrate ? " disabled" : ""}>+0,1 mL</button>
                  <button type="button" class="secondary-btn wb-btn-sm" data-wb-action="1b-auto"${!canTitrate ? " disabled" : ""}>Bis ÄP (${fmtDE(s1b.vEqThio, 1)} mL)</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="1b-reset"${autoRunning || (s1b.step === 0 && s1b.vol === 0) ? " disabled" : ""}>↺ Reset</button>
                </div>
                <div class="wb-meter-list">
                  <div class="wb-meter-row"><span>Durch Sulfit verbr.</span><div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctUsed}%;background:#16a34a"></div></div><span>${fmtDE(s1b.vUsedBySo3, 1)} mL I₂</span></div>
                  <div class="wb-meter-row"><span>Mit S₂O₃²⁻ titriert</span><div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctTitr}%;background:#0284c7"></div></div><span>${fmtDE(s1b.vTitratedByThio, 1)} mL I₂</span></div>
                  <div class="wb-meter-row"><span>Freies Rest-I₂</span><div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctRest}%;background:#182e6f"></div></div><span>${fmtDE(s1b.vFreeRestI2, 1)} mL I₂</span></div>
                </div>
              </div>
            </div>
          </div>`;
      }

      stageEl.innerHTML = `
        <header class="wb-header">
          <div>
            <h2>${escapeHtml(iodometrieExperiment.title)}</h2>
            <p class="subtitle">${escapeHtml(iodometrieExperiment.subtitle)}</p>
          </div>
          <span class="badge-pill">${escapeHtml(iodometrieExperiment.level)}</span>
        </header>
        ${variantBar}
        ${bodyHtml}
      `;
    }

    function writeDockHtml() {
      const recList = Object.values(wb.records);
      const rowsHtml = recList.map((r) => `<tr>
        <td><strong>${escapeHtml(r.variant)}</strong></td>
        <td>${escapeHtml(r.sample)}</td>
        <td>${escapeHtml(r.vol)}</td>
        <td>${escapeHtml(r.obs)}</td>
      </tr>`).join("");

      const lfBlocksHtml = iodometrieExperiment.lfSection.blocks
        .map((b) => `<div class="lf-block"><h4>${escapeHtml(b.heading)}</h4>${b.html}</div>`)
        .join("");

      dockEl.innerHTML = `
        <div class="theory-tablist" role="tablist" focusgroup="tablist nomemory" aria-label="Wissens-Dock Iodometrie">
          <button type="button" id="wb-iod-tab-protocol" class="theory-tab" role="tab" aria-selected="${wb.dockTab === "protocol"}" tabindex="${wb.dockTab === "protocol" ? "0" : "-1"}" data-wb-dock="protocol">Messprotokoll (${recList.length})</button>
          <button type="button" id="wb-iod-tab-lab" class="theory-tab" role="tab" aria-selected="${wb.dockTab === "lab"}" tabindex="${wb.dockTab === "lab" ? "0" : "-1"}" data-wb-dock="lab">Labor &amp; Sicherheit</button>
          <button type="button" id="wb-iod-tab-theory" class="theory-tab theory-tab-lf" role="tab" aria-selected="${wb.dockTab === "theory"}" tabindex="${wb.dockTab === "theory" ? "0" : "-1"}" data-wb-dock="theory"><span class="lf-tab-dot" aria-hidden="true"></span>Theorie &amp; Methodenvergleich</button>
        </div>
        <div class="theory-tab-panels">
          <div id="wb-iod-panel-protocol" role="tabpanel" aria-labelledby="wb-iod-tab-protocol" data-wb-panel="protocol" ${wb.dockTab === "protocol" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="wb-table-scroll">
                <table class="wb-protocol-table">
                  <thead><tr><th>Variante</th><th>Probe</th><th>ÄP-Verbrauch</th><th>Beobachtung &amp; Ergebnis</th></tr></thead>
                  <tbody>${rowsHtml || `<tr><td colspan="4" class="wb-muted">Titriere Variante 1a oder 1b bis zum Äquivalenzpunkt, um Messwerte automatisch zu dokumentieren.</td></tr>`}</tbody>
                </table>
              </div>
              <div class="wb-btn-row">
                <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="clear-records">Protokoll zurücksetzen</button>
              </div>
            </div>
          </div>
          <div id="wb-iod-panel-lab" role="tabpanel" aria-labelledby="wb-iod-tab-lab" data-wb-panel="lab" ${wb.dockTab === "lab" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="summary-card">
                <div class="summary-row"><span class="summary-key">Analyt:</span><span>${escapeHtml(iodometrieExperiment.summaryCard.target)}</span></div>
                <div class="summary-row"><span class="summary-key">Reagenzien:</span><span>${escapeHtml(iodometrieExperiment.summaryCard.reagent)}</span></div>
                <div class="summary-row"><span class="summary-key">Umschlag:</span><span>${escapeHtml(iodometrieExperiment.summaryCard.positiveSignal)}</span></div>
              </div>
              <details class="lab-procedure-box" open>
                <summary><span class="lab-proc-badge">Labor</span> Durchführung, Gefahrstoffe &amp; Entsorgung</summary>
                <div class="lab-procedure-content">
                  <div class="lab-proc-section">
                    <span class="lab-proc-heading">Praktikumshinweise</span>
                    <ul>
                      <li><strong>Variante 1a:</strong> 5,0 mL Na₂SO₃ mit 1–2 mL verd. HCl vorsichtig ansäuern (keine SO₂-Gasentwicklung!), Stärkelösung zugeben und mit 0,050 M I₂-Lösung bis zur bleibenden Blaufärbung titrieren.</li>
                      <li><strong>Folgeversuche A &amp; B:</strong> Ba(OH)₂ weist gebildetes SO₄²⁻ als weißes BaSO₄↓ nach; AgNO₃ weist I⁻ als gelbliches AgI↓ nach.</li>
                      <li><strong>Variante 1b:</strong> 50,0 mL Weißwein mit Stärke und exakt 10,0 mL I₂-Lösung (0,050 M) versetzen und das unverbrauchte Rest-I₂ mit 0,10 M Na₂S₂O₃ bis zum Umschlag nach weingelb zurücktitrieren.</li>
                    </ul>
                  </div>
                  <p class="lab-proc-safety"><strong>Sicherheit &amp; Entsorgung:</strong> Schutzbrille &amp; Handschuhe tragen! I₂/KI färbt stark; Ba(OH)₂/HCl reizend bzw. ätzend; AgNO₃ ätzend/gewässergefährdend. Gemische aus A (BaSO₄) und B (AgI) im Sammelbehälter für anorganische Schwermetallabfälle entsorgen.</p>
                </div>
              </details>
            </div>
          </div>
          <div id="wb-iod-panel-theory" role="tabpanel" aria-labelledby="wb-iod-tab-theory" data-wb-panel="theory" ${wb.dockTab === "theory" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="wb-theory-card">
                <h4>Methodenvergleich: Warum ist die Rücktitration (1b) überlegen?</h4>
                <ul>
                  <li><strong>Flüchtigkeit von SO₂↑ (1a):</strong> Im sauren Milieu entweicht leicht Schwefeldioxid aus der offenen Probe → Minderbefund.</li>
                  <li><strong>Oxidation durch Luftsauerstoff (1a):</strong> Sulfit oxidiert während des langsamen Titrierens teilweise durch O₂ aus der Luft.</li>
                  <li><strong>Büretten-Handhabung:</strong> Flüchtige, braune I₂-Lösung in der Bürette erschwert das Ablesen und greift Schliffe an; in 1b wird das Sulfit sofort fixiert und mit stabiler, farbloser Na₂S₂O₃-Lösung titriert.</li>
                </ul>
              </div>
              <details class="lf-box" open>
                <summary><span class="lf-badge">LF</span> ${escapeHtml(iodometrieExperiment.lfSection.title)}</summary>
                <div class="lf-content">${lfBlocksHtml}</div>
              </details>
            </div>
          </div>
        </div>
      `;
    }

    function renderStage() {
      preserveScrollDuringRender([stageEl], writeStageHtml);
    }

    function renderDock() {
      preserveScrollDuringRender([dockEl], writeDockHtml);
    }

    function renderAll() {
      preserveScrollDuringRender([stageEl, dockEl], () => {
        writeStageHtml();
        writeDockHtml();
      });
    }

    function syncDockTabs() {
      const tabs = dockEl.querySelectorAll ? dockEl.querySelectorAll("[data-wb-dock]") : [];
      Array.from(tabs).forEach((t) => {
        const active = t.getAttribute("data-wb-dock") === wb.dockTab;
        if (t.setAttribute) {
          t.setAttribute("aria-selected", String(active));
          t.setAttribute("tabindex", active ? "0" : "-1");
        }
      });
      const panels = dockEl.querySelectorAll ? dockEl.querySelectorAll("[data-wb-panel]") : [];
      Array.from(panels).forEach((p) => {
        const active = p.getAttribute("data-wb-panel") === wb.dockTab;
        p.hidden = active ? false : "until-found";
        if (active) {
          if (p.removeAttribute) p.removeAttribute("hidden");
          if (p.setAttribute) p.setAttribute("tabindex", "0");
        } else if (p.removeAttribute) {
          p.removeAttribute("tabindex");
        }
      });
    }

    async function runAuto1a() {
      if (autoRunning || wb.v1a.step < 4) return;
      autoRunning = true;
      renderStage();
      const checkpoints = [2.0, 4.5, 6.8, 7.5, 7.8, 7.9];
      for (const v of checkpoints) {
        if (autoCancelled) break;
        if (wb.v1a.vol >= v) continue;
        wb.v1a.vol = v;
        wb.v1a.swirl = v < LAB1A.eqVol ? 0.72 : 0;
        renderStage();
        if (v < LAB1A.eqVol) {
          await sleep(360);
          if (autoCancelled) break;
          wb.v1a.swirl = 0;
        }
      }
      autoRunning = false;
      if (!autoCancelled) {
        const recChanged = maybeRecordCurrent();
        persist();
        if (recChanged) renderAll();
        else renderStage();
      }
    }

    async function runAuto1b() {
      if (autoRunning || wb.v1b.step < 4) return;
      autoRunning = true;
      renderStage();
      const eq = SAMPLES_1B[wb.v1b.sampleKey].vEqThio;
      const checkpoints = eq > 5
        ? [2.0, 5.0, +(eq - 1.0).toFixed(1), eq]
        : [1.0, +(eq - 0.3).toFixed(1), eq];
      for (const v of checkpoints) {
        if (autoCancelled) break;
        if (wb.v1b.vol >= v) continue;
        wb.v1b.vol = v;
        renderStage();
        if (v < eq) await sleep(340);
      }
      autoRunning = false;
      if (!autoCancelled) {
        const recChanged = maybeRecordCurrent();
        persist();
        if (recChanged) renderAll();
        else renderStage();
      }
    }

    function onStageClick(event) {
      const btn = event.target && event.target.closest && event.target.closest("[data-wb-action]");
      if (!btn || btn.disabled) return;
      const act = btn.getAttribute("data-wb-action");
      const val = btn.getAttribute("data-val");

      switch (act) {
        case "variant":
          if (autoRunning) return;
          wb.variant = val === "1b" ? "1b" : "1a";
          persist();
          renderStage();
          break;
        case "1a-prep":
          wb.v1a.step = Number(val);
          if (wb.v1a.step === 4) wb.v1a.vol = 0;
          persist();
          renderStage();
          break;
        case "1a-quickstart":
          wb.v1a.step = 4;
          wb.v1a.vol = 0;
          persist();
          renderStage();
          break;
        case "1a-add": {
          wb.v1a.vol = Math.min(10.0, Math.round((wb.v1a.vol + Number(val)) * 10) / 10);
          const recChanged = maybeRecordCurrent();
          persist();
          if (recChanged) renderAll();
          else renderStage();
          break;
        }
        case "1a-auto":
          runAuto1a();
          break;
        case "1a-reset":
          wb.v1a = { step: 0, vol: 0, fa: false, fb: false, swirl: 0, dropping: false };
          persist();
          renderStage();
          break;
        case "1a-fa": {
          wb.v1a.fa = true;
          const recChanged = maybeRecordCurrent();
          persist();
          if (recChanged) renderAll();
          else renderStage();
          break;
        }
        case "1a-fb": {
          wb.v1a.fb = true;
          const recChanged = maybeRecordCurrent();
          persist();
          if (recChanged) renderAll();
          else renderStage();
          break;
        }
        case "1b-prep":
          wb.v1b.step = Number(val);
          if (wb.v1b.step === 4) wb.v1b.vol = 0;
          persist();
          renderStage();
          break;
        case "1b-quickstart":
          wb.v1b.step = 4;
          wb.v1b.vol = 0;
          persist();
          renderStage();
          break;
        case "1b-add": {
          wb.v1b.vol = Math.min(10.0, Math.round((wb.v1b.vol + Number(val)) * 10) / 10);
          const recChanged = maybeRecordCurrent();
          persist();
          if (recChanged) renderAll();
          else renderStage();
          break;
        }
        case "1b-auto":
          runAuto1b();
          break;
        case "1b-reset":
          wb.v1b = { sampleKey: wb.v1b.sampleKey, step: 0, vol: 0, dropping: false };
          persist();
          renderStage();
          break;
        default:
          break;
      }
    }

    function onStageChange(event) {
      const sel = event.target && event.target.closest && event.target.closest("[data-wb-change='1b-sample']");
      if (!sel) return;
      wb.v1b = { sampleKey: sel.value, step: 0, vol: 0, dropping: false };
      persist();
      renderStage();
    }

    function onDockClick(event) {
      const tab = event.target && event.target.closest && event.target.closest("[data-wb-dock]");
      if (tab) {
        wb.dockTab = tab.getAttribute("data-wb-dock");
        syncDockTabs();
        return;
      }
      const actBtn = event.target && event.target.closest && event.target.closest("[data-wb-action='clear-records']");
      if (actBtn) {
        wb.records = {};
        persist();
        renderDock();
      }
    }

    function onDockKeydown(event) {
      const tab = event.target && event.target.closest && event.target.closest("[data-wb-dock]");
      if (!tab) return;
      const order = ["protocol", "lab", "theory"];
      const idx = order.indexOf(wb.dockTab);
      let nextIdx = null;
      if (event.key === "ArrowRight") nextIdx = (idx + 1) % order.length;
      else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + order.length) % order.length;
      else if (event.key === "Home") nextIdx = 0;
      else if (event.key === "End") nextIdx = order.length - 1;
      if (nextIdx === null) return;
      if (typeof event.preventDefault === "function") event.preventDefault();
      wb.dockTab = order[nextIdx];
      syncDockTabs();
      const targetBtn = dockEl.querySelector && dockEl.querySelector(`[data-wb-dock="${wb.dockTab}"]`);
      if (targetBtn && typeof targetBtn.focus === "function") {
        try {
          targetBtn.focus({ preventScroll: true });
        } catch {
          targetBtn.focus();
        }
      }
    }

    function onDockBeforeMatch(event) {
      const panel = event.target && event.target.closest && event.target.closest("[data-wb-panel]");
      if (!panel) return;
      wb.dockTab = panel.getAttribute("data-wb-panel");
      syncDockTabs();
    }

    if (typeof stageEl.addEventListener === "function") {
      stageEl.addEventListener("click", onStageClick);
      stageEl.addEventListener("change", onStageChange);
    }
    if (typeof dockEl.addEventListener === "function") {
      dockEl.addEventListener("click", onDockClick);
      dockEl.addEventListener("keydown", onDockKeydown);
      dockEl.addEventListener("beforematch", onDockBeforeMatch);
    }

    renderAll();

    return {
      onLfChange() {
        // Iodometrie is LF-only; parent controller switches away when LF becomes false
      },
      onThemeChange() {},
      destroy() {
        autoCancelled = true;
        autoRunning = false;
        clearTimers();
        if (typeof stageEl.removeEventListener === "function") {
          stageEl.removeEventListener("click", onStageClick);
          stageEl.removeEventListener("change", onStageChange);
        }
        if (typeof dockEl.removeEventListener === "function") {
          dockEl.removeEventListener("click", onDockClick);
          dockEl.removeEventListener("keydown", onDockKeydown);
          dockEl.removeEventListener("beforematch", onDockBeforeMatch);
        }
      },
      getInternalState() {
        return {
          variant: wb.variant,
          dockTab: wb.dockTab,
          v1a: { step: wb.v1a.step, vol: wb.v1a.vol, fa: wb.v1a.fa, fb: wb.v1a.fb },
          v1b: { sampleKey: wb.v1b.sampleKey, step: wb.v1b.step, vol: wb.v1b.vol },
          recordCount: Object.keys(wb.records).length
        };
      }
    };
  }

  const db = ensureDatabase(root);
  registerExperiment(db, iodometrieExperiment);

  root.IODOMETRIE_TOOL = {
    LAB1A,
    SAMPLES_1B,
    compute1aState,
    compute1bState,
    renderTitrationApparatusSvg,
    renderFollowBeakerSvg
  };

  root.WORKBENCH_MODULES = root.WORKBENCH_MODULES || {};
  root.WORKBENCH_MODULES.iodometrie = {
    mount: createIodometrieWorkbench
  };
})(typeof window !== "undefined" ? window : globalThis);
