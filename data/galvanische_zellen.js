(function (root) {
  "use strict";

  const STORAGE_KEY = "versuchsdb_galvanik_v1";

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

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderApparatusSvg(C, lab, analysis) {
    const P = C.PAIRS;
    const beaker = (side, x) => {
      const hc = lab[side];
      const sol = hc.electrolyte ? P[hc.electrolyte].solution.replace(/0\.\d+\)$/, "0.78)") : "none";
      const metal = hc.metal ? P[hc.metal] : null;
      const ex = x + 58;
      let s = "";
      if (hc.electrolyte) {
        s += `<path d="M${x + 4} 205 H${x + 156} V312 Q${x + 156} 322 ${x + 146} 322 H${x + 14} Q${x + 4} 322 ${x + 4} 312 Z" fill="${sol}"/>`;
      }
      if (metal) {
        s += `<rect x="${ex}" y="112" width="26" height="182" rx="2" fill="${metal.metalColor}" stroke="${metal.metalDark}" stroke-width="1.5"/>`;
        s += `<text x="${ex + 13}" y="262" class="wb-svg-metal" transform="rotate(-90 ${ex + 13} 262)">${escapeHtml(metal.name)}</text>`;
      }
      s += `<path d="M${x} 150 V312 Q${x} 326 ${x + 14} 326 H${x + 146} Q${x + 160} 326 ${x + 160} 312 V150" fill="none" stroke="var(--text-muted, #64748b)" stroke-width="2.5"/>`;
      let lbl = "leer";
      if (hc.metal || hc.electrolyte) {
        lbl = `${hc.metal ? P[hc.metal].id : "?"} | ${hc.electrolyte ? P[hc.electrolyte].salt : "?"}${hc.electrolyte ? ` (${C.fmtC(hc.c)} M)` : ""}`;
      }
      s += `<text x="${x + 80}" y="346" class="wb-svg-label">${escapeHtml(lbl)}</text>`;
      if (analysis.valid && analysis.anodeSide) {
        const isA = side === analysis.anodeSide;
        s += `<circle cx="${ex + 13}" cy="96" r="11" fill="${isA ? "#1756c9" : "#b3261e"}"/><text x="${ex + 13}" y="100.5" class="wb-svg-pole">${isA ? "−" : "+"}</text>`;
      }
      if (analysis.mismatch[side]) {
        s += `<rect x="${x + 10}" y="176" width="140" height="22" rx="6" fill="#fef2f2" stroke="#b91c1c"/>`;
        s += `<text x="${x + 80}" y="191" class="wb-svg-warn">⚠ kein konj. Paar</text>`;
      }
      return s;
    };

    let cables = "";
    if (lab.cables) {
      const redLeft = lab.redSide === "left";
      const colL = redLeft ? "#c62828" : "#334155";
      const colR = redLeft ? "#334155" : "#c62828";
      if (lab.left.metal) cables += `<path d="M111 112 C111 60 170 70 222 70" fill="none" stroke="${colL}" stroke-width="4" stroke-linecap="round"/>`;
      if (lab.right.metal) cables += `<path d="M411 112 C411 60 350 70 298 70" fill="none" stroke="${colR}" stroke-width="4" stroke-linecap="round"/>`;
    }

    let bridge = "";
    if (lab.bridge !== "none") {
      const wet = lab.bridge === "kno3";
      bridge = `<path d="M150 300 V162 Q150 140 172 140 H350 Q372 140 372 162 V300" fill="none" stroke="${wet ? "#d8c58f" : "#f4f0e2"}" stroke-width="14" stroke-linejoin="round"/>
        <path d="M150 300 V162 Q150 140 172 140 H350 Q372 140 372 162 V300" fill="none" stroke="${wet ? "#a89462" : "#cfc7ad"}" stroke-width="1.2" stroke-dasharray="${wet ? "0" : "4 3"}"/>
        <text x="261" y="132" class="wb-svg-small">${wet ? "Salzbrücke (KNO₃)" : "Filterpapier (trocken)"}</text>`;
    }

    const isMotor = lab.device === "motor";
    const redLeft = lab.redSide === "left";
    const dec = lab.left.metal && lab.left.metal === lab.right.metal ? 3 : 2;
    const displayText = !lab.cables
      ? "— V"
      : isMotor
        ? (analysis.valid ? `${C.fmtNum(analysis.current * 1000, 2)} mA` : "0,00 mA")
        : analysis.valid
          ? `${C.fmtSigned(analysis.reading, dec)} V`
          : "0,00 V";

    const meter = `<rect x="200" y="14" width="120" height="70" rx="9" fill="#f2c230" stroke="#8a6d0b" stroke-width="2"/>
      <rect x="210" y="22" width="100" height="28" rx="4" fill="#c9d8b6"/>
      <text x="260" y="42" class="wb-svg-lcd">${escapeHtml(displayText)}</text>
      <circle cx="222" cy="70" r="5" fill="${redLeft ? "#c62828" : "#222"}"/><circle cx="298" cy="70" r="5" fill="${redLeft ? "#222" : "#c62828"}"/>
      <text x="236" y="73" class="wb-svg-tiny">${redLeft ? (isMotor ? "mA" : "V") : "COM"}</text>
      <text x="284" y="73" class="wb-svg-tiny">${redLeft ? "COM" : (isMotor ? "mA" : "V")}</text>
      ${isMotor ? `<line x1="320" y1="40" x2="334" y2="40" stroke="var(--text-muted, #64748b)" stroke-width="2.5"/><circle cx="350" cy="40" r="16" fill="${analysis.valid ? "#bbf7d0" : "#e2e8f0"}" stroke="#15803d" stroke-width="2"/><text x="350" y="44.5" font-size="13" font-weight="800" text-anchor="middle" fill="#0f172a">M</text>` : ""}`;

    return `<svg viewBox="0 0 522 358" class="wb-apparatus-svg" role="img" aria-label="Versuchsaufbau der galvanischen Zelle">
      ${beaker("left", 50)}${beaker("right", 312)}
      ${bridge}${cables}${meter}
    </svg>`;
  }

  function renderWaterModelSvg(C, lab, analysis) {
    const P = C.PAIRS;
    const minE = -0.9;
    const maxE = 0.95;
    const yOf = (E) => 188 - ((maxE - E) / (maxE - minE)) * 150;
    const hasL = C.isConjugate(lab.left);
    const hasR = C.isConjugate(lab.right);
    const EL = hasL ? C.potential(lab.left.metal, lab.left.c) : null;
    const ER = hasR ? C.potential(lab.right.metal, lab.right.c) : null;

    let bars = "";
    if (hasL) {
      const y = yOf(EL);
      const isA = analysis.anodeSide === "left";
      bars += `<rect x="74" y="${y.toFixed(1)}" width="110" height="${(196 - y).toFixed(1)}" rx="6" fill="${isA ? "rgba(37,99,235,0.22)" : "rgba(220,38,38,0.18)"}" stroke="${isA ? "#2563eb" : "#dc2626"}" stroke-width="2"/>`;
      bars += `<text x="129" y="${Math.max(40, y - 8).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${P[lab.left.metal].id}: ${C.fmtNum(EL, 2)} V</text>`;
    }
    if (hasR) {
      const y = yOf(ER);
      const isA = analysis.anodeSide === "right";
      bars += `<rect x="244" y="${y.toFixed(1)}" width="110" height="${(196 - y).toFixed(1)}" rx="6" fill="${isA ? "rgba(37,99,235,0.22)" : "rgba(220,38,38,0.18)"}" stroke="${isA ? "#2563eb" : "#dc2626"}" stroke-width="2"/>`;
      bars += `<text x="299" y="${Math.max(40, y - 8).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${P[lab.right.metal].id}: ${C.fmtNum(ER, 2)} V</text>`;
    }
    let diff = "";
    if (hasL && hasR && Math.abs(EL - ER) > 1e-6) {
      const yL = yOf(EL);
      const yR = yOf(ER);
      diff = `<line x1="214" y1="${yL.toFixed(1)}" x2="214" y2="${yR.toFixed(1)}" stroke="#d97706" stroke-width="3"/>
        <text x="214" y="${((yL + yR) / 2 + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#d97706">ΔE = ${C.fmtNum(Math.abs(EL - ER), 2)} V</text>`;
    }

    return `<svg viewBox="0 0 420 225" class="wb-water-svg" role="img" aria-label="Wassermodell der Halbzellenpotenziale">
      <line x1="48" y1="26" x2="48" y2="196" stroke="currentColor" stroke-width="1.5"/>
      <text x="12" y="20" font-size="12" font-weight="700" fill="currentColor">E [V]</text>
      <text x="58" y="24" font-size="12" font-weight="700" fill="#2563eb">hoher Elektronendruck (unedel)</text>
      <text x="58" y="216" font-size="12" font-weight="700" fill="#dc2626">niedriger Elektronendruck (edel)</text>
      ${bars}${diff}
    </svg>`;
  }

  function renderNernstApparatusSvg(C, nernstState) {
    const cL = nernstState.probeOld ? C.OLD_AG_CONC : nernstState.cLeft;
    const cR = nernstState.cRight;
    const pt = C.concentrationCellPair("Ag", cL, cR);
    const leftAnode = pt.anodeSide === "left";
    const rightAnode = pt.anodeSide === "right";
    const poleL = pt.anodeSide ? `<circle cx="93" cy="69" r="10" fill="${leftAnode ? "#1756c9" : "#b3261e"}"/><text x="93" y="73.5" class="wb-svg-pole">${leftAnode ? "−" : "+"}</text>` : "";
    const poleR = pt.anodeSide ? `<circle cx="405" cy="69" r="10" fill="${rightAnode ? "#1756c9" : "#b3261e"}"/><text x="405" y="73.5" class="wb-svg-pole">${rightAnode ? "−" : "+"}</text>` : "";
    const cLText = nernstState.probeOld ? "alte AgNO₃-Lsg. (?)" : `Ag | AgNO₃ (${C.fmtC(cL)} M)`;

    return `<svg viewBox="0 0 500 268" class="wb-apparatus-svg" role="img" aria-label="Silber-Konzentrationszelle">
      <path d="M54 150 H174 V224 Q174 232 166 232 H62 Q54 232 54 224 Z" fill="rgba(215, 232, 246, 0.55)"/>
      <rect x="82" y="82" width="22" height="136" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="1.4"/>
      <text x="93" y="190" class="wb-svg-metal" transform="rotate(-90 93 190)">Silber</text>
      <path d="M50 112 V224 Q50 236 62 236 H166 Q178 236 178 224 V112" fill="none" stroke="var(--text-muted, #64748b)" stroke-width="2.2"/>
      ${poleL}
      <text x="114" y="254" class="wb-svg-label">${escapeHtml(cLText)}</text>

      <path d="M324 150 H444 V224 Q444 232 436 232 H332 Q324 232 324 224 Z" fill="rgba(215, 232, 246, 0.55)"/>
      <rect x="394" y="82" width="22" height="136" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="1.4"/>
      <text x="405" y="190" class="wb-svg-metal" transform="rotate(-90 405 190)">Silber</text>
      <path d="M320 112 V224 Q320 236 332 236 H436 Q448 236 448 224 V112" fill="none" stroke="var(--text-muted, #64748b)" stroke-width="2.2"/>
      ${poleR}
      <text x="384" y="254" class="wb-svg-label">Ag | AgNO₃ (${escapeHtml(C.fmtC(cR))} M)</text>

      <path d="M164 214 V118 Q164 100 182 100 H318 Q336 100 336 118 V214" fill="none" stroke="#d8c58f" stroke-width="12" stroke-linejoin="round"/>
      <text x="250" y="92" class="wb-svg-small">Salzbrücke (KNO₃)</text>
      <path d="M93 82 C93 48 156 54 212 54" fill="none" stroke="${rightAnode ? "#c62828" : "#334155"}" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M405 82 C405 48 342 54 288 54" fill="none" stroke="${rightAnode ? "#334155" : "#c62828"}" stroke-width="3.5" stroke-linecap="round"/>

      <rect x="192" y="12" width="116" height="58" rx="8" fill="#f2c230" stroke="#8a6d0b" stroke-width="2"/>
      <rect x="202" y="18" width="96" height="24" rx="4" fill="#c9d8b6"/>
      <text x="250" y="35" class="wb-svg-lcd">${escapeHtml(C.fmtNum(pt.U, 3))} V</text>
      <circle cx="212" cy="54" r="4.5" fill="${rightAnode ? "#c62828" : "#222"}"/>
      <circle cx="288" cy="54" r="4.5" fill="${rightAnode ? "#222" : "#c62828"}"/>
      <text x="227" y="58" class="wb-svg-tiny">${rightAnode ? "V" : "COM"}</text>
      <text x="276" y="58" class="wb-svg-tiny">${rightAnode ? "COM" : "V"}</text>
    </svg>`;
  }

  function renderNernstPlotSvg(C, nernstState) {
    const pts = Object.values(nernstState.measured);
    const isLog = nernstState.plotMode === "log";
    const W = 430;
    const H = 250;
    const x0 = 60;
    const x1 = 406;
    const y0 = 208;
    const y1 = 22;
    const maxX = isLog ? 3.2 : 1050;
    const xPx = (val) => x0 + Math.min(1, Math.max(0, val / maxX)) * (x1 - x0);
    const yPx = (u) => y0 - ((u + 0.005) / 0.21) * (y0 - y1);

    let grid = "";
    for (let u = 0; u <= 0.201; u += 0.05) {
      const y = yPx(u);
      grid += `<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x1}" y2="${y.toFixed(1)}" stroke="var(--border, #cbd5e1)" stroke-opacity="0.5"/>`;
      grid += `<text x="${x0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="currentColor">${C.fmtNum(u, 2)}</text>`;
    }

    if (isLog) {
      for (let lg = 0; lg <= 3; lg += 1) {
        const x = xPx(lg);
        grid += `<line x1="${x.toFixed(1)}" y1="${y1}" x2="${x.toFixed(1)}" y2="${y0}" stroke="var(--border, #cbd5e1)" stroke-opacity="0.45"/>`;
        grid += `<text x="${x.toFixed(1)}" y="${y0 + 18}" text-anchor="middle" font-size="12" fill="currentColor">${lg}</text>`;
      }
    } else {
      for (let r = 0; r <= 1000; r += 250) {
        const x = xPx(r);
        grid += `<line x1="${x.toFixed(1)}" y1="${y1}" x2="${x.toFixed(1)}" y2="${y0}" stroke="var(--border, #cbd5e1)" stroke-opacity="0.45"/>`;
        grid += `<text x="${x.toFixed(1)}" y="${y0 + 18}" text-anchor="middle" font-size="12" fill="currentColor">${r}</text>`;
      }
    }

    let lines = "";
    if (isLog) {
      const reg = pts.length >= 2
        ? C.linearRegression(pts.map((p) => ({ x: p.logRatio, y: p.U })))
        : null;
      const slope = reg ? reg.slope : C.NERNST;
      const intercept = reg ? reg.intercept : 0;
      lines += `<line x1="${xPx(0).toFixed(1)}" y1="${yPx(intercept).toFixed(1)}" x2="${xPx(3).toFixed(1)}" y2="${yPx(intercept + 3 * slope).toFixed(1)}" stroke="#0284c7" stroke-width="2.5"/>`;
      lines += `<polyline points="${xPx(1).toFixed(1)},${yPx(intercept + slope).toFixed(1)} ${xPx(2).toFixed(1)},${yPx(intercept + slope).toFixed(1)} ${xPx(2).toFixed(1)},${yPx(intercept + 2 * slope).toFixed(1)}" fill="none" stroke="#d97706" stroke-width="2" stroke-dasharray="4 3"/>`;
      lines += `<text x="${(xPx(2) + 6).toFixed(1)}" y="${yPx(intercept + 1.5 * slope).toFixed(1)}" font-size="12" font-weight="700" fill="#d97706">x ≈ ${C.fmtNum(slope, 3)} V</text>`;
      if (nernstState.showCuCompare) {
        lines += `<line x1="${xPx(0).toFixed(1)}" y1="${yPx(0).toFixed(1)}" x2="${xPx(3).toFixed(1)}" y2="${yPx(3 * (C.NERNST / 2)).toFixed(1)}" stroke="#0f766e" stroke-width="2" stroke-dasharray="6 4"/>`;
        lines += `<text x="${xPx(2.3).toFixed(1)}" y="${(yPx(2.3 * (C.NERNST / 2)) + 16).toFixed(1)}" font-size="12" font-weight="700" fill="#0f766e">Cu (z = 2): 0,0295 V</text>`;
      }
    } else if (pts.length >= 1) {
      let d = "";
      for (let i = 0; i <= 40; i++) {
        const lg = (3 * i) / 40;
        const r = Math.pow(10, lg);
        const u = C.NERNST * lg;
        d += `${i === 0 ? "M" : "L"}${xPx(r).toFixed(1)} ${yPx(u).toFixed(1)} `;
      }
      lines += `<path d="${d}" fill="none" stroke="#0284c7" stroke-width="2" stroke-dasharray="5 4"/>`;
    }

    const dots = pts.map((p) => {
      const cx = xPx(isLog ? p.logRatio : p.ratio);
      const cy = yPx(p.U);
      return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"/>`;
    }).join("");

    return `<svg viewBox="0 0 ${W} ${H}" class="wb-plot-svg" role="img" aria-label="Diagramm zur Konzentrationsabhängigkeit der Zellspannung">
      ${grid}
      <line x1="${x0}" y1="${y1}" x2="${x0}" y2="${y0}" stroke="currentColor" stroke-width="1.5"/>
      <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="currentColor" stroke-width="1.5"/>
      <text x="12" y="20" font-size="12" font-weight="700" fill="currentColor">U [V]</text>
      <text x="${(x0 + x1) / 2}" y="${H - 6}" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${isLog ? "lg(c₂ / c₁)" : "Verhältnis c₂ / c₁"}</text>
      ${lines}
      ${dots}
      ${pts.length === 0 ? `<text x="${(x0 + x1) / 2}" y="${(y0 + y1) / 2}" text-anchor="middle" font-size="12" fill="currentColor">Messpunkte mit „＋ Punkt übernehmen“ erfassen</text>` : ""}
    </svg>`;
  }

  const galvanikExperiment = {
    id: "galvanische-zellen",
    title: "Galvanische Zellen",
    subtitle: "Halbzellen bauen, Zellspannungen messen, Teilchenebene, Doppelschicht & Nernst",
    category: "Elektrochemie",
    tags: ["#Elektrochemie", "#Redox", "#Galvanik", "#Daniell", "#Doppelschicht", "#Nernst"],
    level: "BF + LF",
    learningPathOrder: 8,
    workspaceMode: "workbench",
    summaryCard: {
      target: "Zellspannung ΔE, Elektrodenprozesse & Konzentrationsabhängigkeit (Nernst)",
      reagent: "Halbzellen Ag/AgNO₃, Cu/CuSO₄, Fe/FeSO₄, Zn/ZnSO₄ (0,1 mol/L) + KNO₃-Salzbrücke",
      positiveSignal: "Stabile positive Zellspannung U = ΔE am Voltmeter; Motorlauf bei geschlossenem Stromkreis"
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
      title: "Teilchenebene: Galvanische Zelle",
      legend: [],
      renderSvg() {
        return "";
      }
    },
    lfSection: {
      title: "LF-Vertiefung: Elektrochemische Doppelschicht & Nernst-Gleichung",
      blocks: [
        {
          heading: "Elektrochemische Doppelschicht (Dynamisches Gleichgewicht)",
          html: "<p>Beim Eintauchen eines Metalls M in die Lösung seiner Ionen M<sup>z+</sup> gehen je nach Lösungstendenz Kationen in Lösung, während Elektronen im Metall zurückbleiben (M ⇌ M<sup>z+</sup> + z e⁻). Unedle Metalle (Zn, Fe) laden sich stärker negativ auf als edlere (Cu, Ag).</p>"
        },
        {
          heading: "Nernst-Gleichung bei 25 °C",
          html: "<p class=\"chem-eq\">E = E° + (0,059 V / z) · lg c(M<sup>z+</sup>)</p><p>In einer Silber-Konzentrationszelle (z = 1) kürzt sich E°(Ag/Ag⁺) heraus: U = 0,059 V · lg(c₂ / c₁).</p>"
        }
      ]
    }
  };

  function createGalvanikWorkbench(ctx) {
    const C = root.GZChem;
    const GP = root.GZParticles;
    const { stageEl, dockEl, getLfActive, store, doc } = ctx;
    if (!C || !stageEl || !dockEl) return null;
    const targetDoc = doc || stageEl.ownerDocument || (typeof root.document !== "undefined" ? root.document : null);

    let saved = {};
    try {
      const raw = store && store.get(STORAGE_KEY, "");
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = {};
    }

    const wb = {
      subMode: "cell", // cell | doublelayer | nernst
      stageView: "split", // apparatus | split | particles
      dockTab: "protocol", // protocol | lab | theory
      showWaterModel: false,
      showDL: true,
      labels: true,
      paused: false,
      dlMetal: "Zn",
      lab: {
        left: { metal: "Zn", electrolyte: "Zn", c: 0.1 },
        right: { metal: "Cu", electrolyte: "Cu", c: 0.1 },
        cables: true,
        redSide: "right",
        device: "voltmeter",
        bridge: "kno3",
        expertMode: false
      },
      nernst: {
        cLeft: 0.01,
        cRight: 0.1,
        probeOld: false,
        plotMode: "log",
        showCuCompare: false,
        measured: saved.nernstMeasured || {}
      },
      records: saved.records || {} // key -> { key, anode, cathode, U, isCore, cL, cR }
    };

    let cellView = null;
    let dlView = null;
    let activeRafs = [];

    function clearRafs() {
      if (typeof root.cancelAnimationFrame === "function") {
        activeRafs.forEach((id) => root.cancelAnimationFrame(id));
      }
      activeRafs = [];
    }

    function preserveScrollDuringRender(targets, renderFn) {
      const canScrollTo = typeof root.scrollTo === "function";
      const prevX = typeof root.scrollX === "number" ? root.scrollX : 0;
      const prevY = typeof root.scrollY === "number"
        ? root.scrollY
        : (targetDoc && targetDoc.documentElement && typeof targetDoc.documentElement.scrollTop === "number"
            ? targetDoc.documentElement.scrollTop
            : 0);

      let focusSel = null;
      const activeEl = targetDoc && targetDoc.activeElement;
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

    function persist() {
      if (!store) return;
      try {
        store.set(STORAGE_KEY, JSON.stringify({
          records: wb.records,
          nernstMeasured: wb.nernst.measured
        }));
      } catch {
        // ignore storage errors
      }
    }

    function destroyViews() {
      if (cellView && typeof cellView.destroy === "function") cellView.destroy();
      if (dlView && typeof dlView.destroy === "function") dlView.destroy();
      cellView = null;
      dlView = null;
    }

    function mountCanvases(analysis) {
      destroyViews();
      if (!GP || !doc || typeof doc.getElementById !== "function") return;

      if (wb.subMode === "cell" && (wb.stageView === "split" || wb.stageView === "particles") && !wb.showWaterModel) {
        const canvas = stageEl.querySelector ? stageEl.querySelector("#wb-gz-cell-canvas") : null;
        if (canvas && typeof canvas.getContext === "function") {
          try {
            cellView = new GP.CellView(canvas);
            cellView.showDL = wb.showDL;
            cellView.labels = wb.labels;
            cellView.setRunning(!wb.paused && !GP.reduceMotion);
            const dec = wb.lab.left.metal && wb.lab.left.metal === wb.lab.right.metal ? 3 : 2;
            cellView.configure({
              left: wb.lab.left,
              right: wb.lab.right,
              cables: wb.lab.cables,
              redSide: wb.lab.redSide,
              bridge: wb.lab.bridge,
              device: wb.lab.device,
              analysis,
              displayText: analysis.valid ? `${C.fmtSigned(analysis.reading, dec)} V` : "0,00 V"
            });
          } catch {
            cellView = null;
          }
        }
      } else if (wb.subMode === "doublelayer") {
        const dlC = stageEl.querySelector ? stageEl.querySelector("#wb-gz-dl-canvas") : null;
        const chC = stageEl.querySelector ? stageEl.querySelector("#wb-gz-dl-chart") : null;
        if (dlC && chC && typeof dlC.getContext === "function" && typeof chC.getContext === "function") {
          try {
            const statusNode = stageEl.querySelector("#wb-dl-status");
            dlView = new GP.DoubleLayerView(dlC, chC, {
              onUpdate(st) {
                if (statusNode) {
                  statusNode.textContent = st.eq
                    ? `Gleichgewicht erreicht (q = ${st.q} e⁻ Überschuss, t = ${C.fmtNum(st.t, 1)} s)`
                    : `Aufladung läuft: ${st.q} e⁻ Überschuss · t = ${C.fmtNum(st.t, 1)} s`;
                }
              }
            });
            dlView.reset(wb.dlMetal);
          } catch {
            dlView = null;
          }
        }
      }
    }

    function getStatusInfo(analysis) {
      const P = C.PAIRS;
      if (analysis.mismatch.left || analysis.mismatch.right) {
        const msg = (analysis.mismatch.left && analysis.mismatch.left.text) || (analysis.mismatch.right && analysis.mismatch.right.text);
        return { kind: "warn", badge: "Fehlkombination", text: msg };
      }
      if (analysis.conjugate && !analysis.anodeSide) {
        return { kind: "warn", badge: "ΔE = 0 V", text: "Zwei identische Halbzellen besitzen dasselbe Potenzial (ΔE = 0,00 V)." };
      }
      if (!wb.lab.cables) {
        return { kind: "warn", badge: "Kabel offen", text: "Schließe die Messkabel an, um die Zellspannung abzulesen." };
      }
      if (wb.lab.bridge !== "kno3") {
        return {
          kind: "warn",
          badge: wb.lab.bridge === "dry" ? "Papier trocken" : "Brücke fehlt",
          text: wb.lab.bridge === "dry"
            ? "Trockenes Filterpapier leitet keine Ionen — Stromkreis bleibt offen (0,00 V)."
            : "Ohne KNO₃-Salzbrücke ist kein innerer Ladungsausgleich möglich (Stromkreis offen)."
        };
      }
      if (analysis.reading < -1e-6 && wb.lab.device === "voltmeter") {
        return { kind: "warn", badge: "Polung prüfen", text: "Negative Spannung: Das rote Kabel (V) steckt am Minuspol. Nutze „Kabel tauschen“." };
      }
      const aM = P[wb.lab[analysis.anodeSide].metal];
      const kM = P[wb.lab[analysis.cathodeSide].metal];
      const dec = aM.id === kM.id ? 3 : 2;
      return {
        kind: "ok",
        badge: "Zelle aktiv",
        text: `Stabile Messung: ${aM.id} (Anode/Minuspol) → ${kM.id} (Kathode/Pluspol), U = +${C.fmtNum(analysis.deltaE, dec)} V.`
      };
    }

    function writeStageHtml() {
      const lfActive = Boolean(getLfActive());
      if (!lfActive && wb.subMode !== "cell") {
        wb.subMode = "cell";
      }
      if (!lfActive && wb.lab.expertMode) {
        wb.lab.expertMode = false;
        wb.lab.left.c = C.DEFAULT_C;
        wb.lab.right.c = C.DEFAULT_C;
      }

      const analysis = C.analyzeCell(wb.lab);
      const statusInfo = getStatusInfo(analysis);
      const P = C.PAIRS;

      const subModeBar = `<div class="wb-pill-bar" role="group" aria-label="Teilmodell wählen">
        <button type="button" class="wb-pill${wb.subMode === "cell" ? " is-active" : ""}" data-wb-action="submode" data-val="cell">Zellbau &amp; Spannung</button>
        ${lfActive ? `
          <button type="button" class="wb-pill wb-pill-lf${wb.subMode === "doublelayer" ? " is-active" : ""}" data-wb-action="submode" data-val="doublelayer"><span class="lf-badge">LF</span> Doppelschicht</button>
          <button type="button" class="wb-pill wb-pill-lf${wb.subMode === "nernst" ? " is-active" : ""}" data-wb-action="submode" data-val="nernst"><span class="lf-badge">LF</span> Konzentrationszelle / Nernst</button>
        ` : `<span class="wb-hint-pill">Doppelschicht &amp; Nernst im LF-Modus</span>`}
      </div>`;

      let bodyHtml = "";
      if (wb.subMode === "cell") {
        const metalOpts = (sel) => C.ORDER.map((id) => `<option value="${id}"${sel === id ? " selected" : ""}>${P[id].name} (${id})</option>`).join("");
        const elecOpts = (sel) => C.ORDER.map((id) => `<option value="${id}"${sel === id ? " selected" : ""}>${P[id].salt}</option>`).join("");
        const concOpts = (sel) => C.CONCENTRATIONS.map((c) => `<option value="${c}"${Number(sel) === c ? " selected" : ""}>${C.fmtC(c)} mol/L</option>`).join("");
        const dec = wb.lab.left.metal && wb.lab.left.metal === wb.lab.right.metal ? 3 : 2;
        const canRecord = analysis.valid && analysis.anodeSide && (wb.lab.device === "motor" || analysis.reading > 0);
        const uVal = !wb.lab.cables ? "— V" : wb.lab.device === "motor" ? (analysis.valid ? `${C.fmtNum(analysis.current * 1000, 2)} mA` : "0,00 mA") : (analysis.valid ? `${C.fmtSigned(analysis.reading, dec)} V` : "0,00 V");
        const anodeTxt = analysis.valid && analysis.anodeSide ? `${P[wb.lab[analysis.anodeSide].metal].id} (${analysis.anodeSide === "left" ? "links" : "rechts"})` : "—";
        const cathodeTxt = analysis.valid && analysis.cathodeSide ? `${P[wb.lab[analysis.cathodeSide].metal].id} (${analysis.cathodeSide === "left" ? "links" : "rechts"})` : "—";

        const halfcellCardHtml = `
          <div class="wb-ctrl-card">
            <div class="wb-ctrl-head">
              <span>1. Halbzellen vorbereiten</span>
              ${lfActive ? `<button type="button" class="ghost-btn wb-btn-sm${wb.lab.expertMode ? " is-lf-toggled" : ""}" data-wb-action="toggle-expert" aria-pressed="${wb.lab.expertMode}">Expertenmodus (Nernst)</button>` : ""}
            </div>
            <div class="wb-halfcell-grid">
              <fieldset class="wb-halfcell">
                <legend>Becherglas links</legend>
                <label>Metallblech <select class="wb-select" data-wb-change="left-metal">${metalOpts(wb.lab.left.metal)}</select></label>
                <label>Elektrolyt <select class="wb-select" data-wb-change="left-elec">${elecOpts(wb.lab.left.electrolyte)}</select></label>
                ${lfActive && wb.lab.expertMode ? `<label>Konzentration <select class="wb-select" data-wb-change="left-c">${concOpts(wb.lab.left.c)}</select></label>` : ""}
              </fieldset>
              <fieldset class="wb-halfcell">
                <legend>Becherglas rechts</legend>
                <label>Metallblech <select class="wb-select" data-wb-change="right-metal">${metalOpts(wb.lab.right.metal)}</select></label>
                <label>Elektrolyt <select class="wb-select" data-wb-change="right-elec">${elecOpts(wb.lab.right.electrolyte)}</select></label>
                ${lfActive && wb.lab.expertMode ? `<label>Konzentration <select class="wb-select" data-wb-change="right-c">${concOpts(wb.lab.right.c)}</select></label>` : ""}
              </fieldset>
            </div>
            <div class="wb-btn-row">
              <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="next-core">Nächste offene Kernzelle</button>
              <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="random-cell">Zufällige Zelle</button>
            </div>
          </div>`;

        const circuitCardHtml = `
          <div class="wb-ctrl-card">
            <div class="wb-ctrl-head"><span>2. Kabel, Verbraucher &amp; Salzbrücke</span></div>
            <div class="wb-btn-row">
              <button type="button" class="${wb.lab.cables ? "primary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="toggle-cables">${wb.lab.cables ? "Kabel angeschlossen" : "Kabel anschließen"}</button>
              <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="swap-cables"${wb.lab.cables ? "" : " disabled"}>⇄ Kabel tauschen</button>
              <button type="button" class="${wb.lab.device === "motor" ? "secondary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="toggle-device">${wb.lab.device === "motor" ? "Motor + Amperemeter" : "Voltmeter (hochohmig)"}</button>
            </div>
            <div class="wb-btn-row">
              <button type="button" class="${wb.lab.bridge === "kno3" ? "primary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="set-bridge" data-val="kno3">KNO₃-Salzbrücke</button>
              <button type="button" class="${wb.lab.bridge === "dry" ? "primary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="set-bridge" data-val="dry">Trockenes Papier</button>
              <button type="button" class="${wb.lab.bridge === "none" ? "primary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="set-bridge" data-val="none">Keine Brücke</button>
            </div>
            <div class="wb-btn-row">
              <button type="button" class="secondary-btn" data-wb-action="record-cell"${canRecord ? "" : " disabled"}>＋ Messwert ins Protokoll übernehmen</button>
            </div>
          </div>`;

        const particlePanel = `
          <div class="wb-particle-panel">
            <div class="wb-subtoolbar">
              <span class="wb-sub-title">${wb.showWaterModel ? "Wassermodell (Elektronendruck)" : "Teilchenebene (Echtzeit)"}</span>
              <div class="wb-btn-row">
                ${!wb.showWaterModel ? `
                  <button type="button" class="ghost-btn wb-btn-sm${wb.showDL ? " is-toggled" : ""}" data-wb-action="toggle-dl" aria-pressed="${wb.showDL}">Doppelschicht</button>
                  <button type="button" class="ghost-btn wb-btn-sm${wb.labels ? " is-toggled" : ""}" data-wb-action="toggle-labels" aria-pressed="${wb.labels}">Labels</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="toggle-pause">${wb.paused ? "▶ Weiter" : "⏸ Pause"}</button>
                ` : ""}
                <button type="button" class="ghost-btn wb-btn-sm${wb.showWaterModel ? " is-toggled" : ""}" data-wb-action="toggle-water" aria-pressed="${wb.showWaterModel}">${wb.showWaterModel ? "Zur Teilchenebene" : "Wassermodell"}</button>
              </div>
            </div>
            <div class="wb-stage-box">
              ${wb.showWaterModel
                ? renderWaterModelSvg(C, wb.lab, analysis)
                : `<canvas id="wb-gz-cell-canvas" class="wb-particle-canvas" width="960" height="540" aria-label="Animierte Teilchenebene der galvanischen Zelle"></canvas>`}
            </div>
            ${circuitCardHtml}
          </div>`;

        const apparatusPanel = `
          <div class="wb-apparatus-panel">
            <div class="wb-stage-box">${renderApparatusSvg(C, wb.lab, analysis)}</div>
            <div class="wb-readout-grid">
              <div class="wb-readout-card"><span class="wb-readout-lbl">${wb.lab.device === "motor" ? "Stromstärke" : "Voltmeter"}</span><output class="wb-readout-val">${escapeHtml(uVal)}</output></div>
              <div class="wb-readout-card"><span class="wb-readout-lbl">Minuspol (Anode)</span><output class="wb-readout-val">${escapeHtml(anodeTxt)}</output></div>
              <div class="wb-readout-card"><span class="wb-readout-lbl">Pluspol (Kathode)</span><output class="wb-readout-val">${escapeHtml(cathodeTxt)}</output></div>
            </div>
            <p class="wb-status-box" data-tone="${statusInfo.kind}" aria-live="polite"><strong>${escapeHtml(statusInfo.badge)}:</strong> ${escapeHtml(statusInfo.text)}</p>
          </div>`;

        const viewBar = `
          <div class="wb-toolbar-row">
            ${subModeBar}
            <div class="wb-pill-bar" role="group" aria-label="Werkbank-Perspektive">
              <button type="button" class="wb-pill${wb.stageView === "apparatus" ? " is-active" : ""}" data-wb-action="stage-view" data-val="apparatus">Apparatur</button>
              <button type="button" class="wb-pill${wb.stageView === "split" ? " is-active" : ""}" data-wb-action="stage-view" data-val="split">Split (Makro + Teilchen)</button>
              <button type="button" class="wb-pill${wb.stageView === "particles" ? " is-active" : ""}" data-wb-action="stage-view" data-val="particles">Teilchenebene</button>
            </div>
          </div>`;

        if (wb.stageView === "split") {
          bodyHtml = `${viewBar}<div class="wb-split-stages">${apparatusPanel}${particlePanel}</div><div class="wb-controls-stack">${halfcellCardHtml}</div>`;
        } else if (wb.stageView === "particles") {
          bodyHtml = `${viewBar}<div class="wb-grid">${particlePanel}<div class="wb-controls-stack">${halfcellCardHtml}</div></div>`;
        } else {
          bodyHtml = `${viewBar}<div class="wb-grid">${apparatusPanel}<div class="wb-controls-stack">${halfcellCardHtml}${circuitCardHtml}</div></div>`;
        }
      } else if (wb.subMode === "doublelayer") {
        bodyHtml = `
          <div class="wb-toolbar-row">${subModeBar}</div>
          <div class="wb-grid">
            <div class="wb-stage-box">
              <canvas id="wb-gz-dl-canvas" class="wb-dl-canvas" width="560" height="380" aria-label="Doppelschicht-Simulation"></canvas>
              <p id="wb-dl-status" class="wb-status-box" aria-live="polite">Wähle ein Metallblech und klicke auf „Blech eintauchen“.</p>
            </div>
            <div class="wb-controls-stack">
              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head"><span>Metallblech wählen &amp; eintauchen</span><span class="lf-badge">LF</span></div>
                <div class="wb-btn-row">
                  ${C.ORDER.map((id) => `<button type="button" class="${wb.dlMetal === id ? "primary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="dl-metal" data-val="${id}">${P[id].name} (${id})</button>`).join("")}
                </div>
                <div class="wb-btn-row">
                  <button type="button" class="secondary-btn wb-btn-sm" data-wb-action="dl-start">Blech eintauchen / Start</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="dl-pause">Pause</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="dl-reset">↺ Reset</button>
                </div>
              </div>
              <div class="wb-stage-box">
                <canvas id="wb-gz-dl-chart" class="wb-dl-chart" width="560" height="170" aria-label="Verlauf der Elektrodenaufladung"></canvas>
              </div>
            </div>
          </div>`;
      } else {
        const cL = wb.nernst.probeOld ? C.OLD_AG_CONC : wb.nernst.cLeft;
        const pt = C.concentrationCellPair("Ag", cL, wb.nernst.cRight);
        const concChoices = C.SILVER_CONCS.map((c) => `<option value="${c}"${wb.nernst.cLeft === c ? " selected" : ""}>${C.fmtC(c)} mol/L</option>`).join("");
        const concChoicesR = C.SILVER_CONCS.map((c) => `<option value="${c}"${wb.nernst.cRight === c ? " selected" : ""}>${C.fmtC(c)} mol/L</option>`).join("");

        bodyHtml = `
          <div class="wb-toolbar-row">${subModeBar}</div>
          <div class="wb-split-stages">
            <div class="wb-apparatus-panel">
              <div class="wb-stage-box">${renderNernstApparatusSvg(C, wb.nernst)}</div>
              <div class="wb-readout-grid">
                <div class="wb-readout-card"><span class="wb-readout-lbl">Spannung U</span><output class="wb-readout-val">${C.fmtNum(pt.U, 3)} V</output></div>
                <div class="wb-readout-card"><span class="wb-readout-lbl">Verhältnis c₂ / c₁</span><output class="wb-readout-val">${C.fmtNum(pt.ratio, 1)}</output></div>
                <div class="wb-readout-card"><span class="wb-readout-lbl">lg(c₂ / c₁)</span><output class="wb-readout-val">${C.fmtNum(pt.logRatio, 2)}</output></div>
              </div>
            </div>
            <div class="wb-apparatus-panel">
              <div class="wb-subtoolbar">
                <span class="wb-sub-title">Auswertung (${wb.nernst.plotMode === "log" ? "logarithmisch" : "linear"})</span>
                <div class="wb-btn-row">
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="nernst-plot-mode">${wb.nernst.plotMode === "log" ? "Linear (c₂/c₁)" : "Logarithmisch lg(c₂/c₁)"}</button>
                  ${wb.nernst.plotMode === "log" ? `<button type="button" class="ghost-btn wb-btn-sm${wb.nernst.showCuCompare ? " is-toggled" : ""}" data-wb-action="nernst-cu">Cu-Vergleich (z=2)</button>` : ""}
                </div>
              </div>
              <div class="wb-stage-box">${renderNernstPlotSvg(C, wb.nernst)}</div>
            </div>
          </div>
          <div class="wb-ctrl-card">
            <div class="wb-ctrl-head"><span>Silber-Konzentrationszelle &amp; Ziel-Experiment</span><span class="lf-badge">LF</span></div>
            <div class="wb-halfcell-grid">
              <label class="wb-field">Links c₁ (AgNO₃)<select class="wb-select" data-wb-change="nernst-cl"${wb.nernst.probeOld ? " disabled" : ""}>${concChoices}</select></label>
              <label class="wb-field">Rechts c₂ (AgNO₃)<select class="wb-select" data-wb-change="nernst-cr">${concChoicesR}</select></label>
            </div>
            <div class="wb-btn-row">
              <button type="button" class="secondary-btn wb-btn-sm" data-wb-action="nernst-add"${wb.nernst.probeOld ? " disabled" : ""}>＋ Messpunkt übernehmen (${C.fmtNum(pt.U, 3)} V)</button>
              <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="nernst-fill">Alle 7 Punkte füllen</button>
              <button type="button" class="ghost-btn wb-btn-sm${wb.nernst.probeOld ? " is-lf-toggled" : ""}" data-wb-action="nernst-old">${wb.nernst.probeOld ? "✓ Alte AgNO₃-Probe (c ≈ 0,020 mol/L)" : "Alte AgNO₃-Lösung testen"}</button>
              <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="nernst-clear">Messreihe leeren</button>
            </div>
          </div>`;
      }

      stageEl.innerHTML = `
        <header class="wb-header">
          <div>
            <h2>${escapeHtml(galvanikExperiment.title)}</h2>
            <p class="subtitle">${escapeHtml(galvanikExperiment.subtitle)}</p>
          </div>
          <span class="badge-pill">${escapeHtml(galvanikExperiment.level)}</span>
        </header>
        ${bodyHtml}
      `;

      mountCanvases(analysis);
    }

    function writeDockHtml() {
      const lfActive = Boolean(getLfActive());
      const P = C.PAIRS;
      const combos = C.coreCombos();
      const recordedCoreCount = combos.filter((c) => Boolean(wb.records[c.key])).length;
      const analysis = C.analyzeCell(wb.lab);

      const coreRows = combos.map((c) => {
        const rec = wb.records[c.key];
        const label = `${P[c.anode].id} / ${P[c.anode].salt} | ${P[c.cathode].salt} / ${P[c.cathode].id}`;
        return `<tr>
          <td>${escapeHtml(label)}</td>
          <td>${rec ? escapeHtml(rec.anode) : '<span class="wb-muted">—</span>'}</td>
          <td>${rec ? escapeHtml(rec.cathode) : '<span class="wb-muted">—</span>'}</td>
          <td><strong>${rec ? escapeHtml(rec.U) : '<span class="wb-muted">noch offen</span>'}</strong></td>
        </tr>`;
      }).join("");

      const extraRows = Object.values(wb.records)
        .filter((r) => !r.isCore)
        .map((r) => `<tr><td>${escapeHtml(r.label)}</td><td>${escapeHtml(r.anode)}</td><td>${escapeHtml(r.cathode)}</td><td><strong>${escapeHtml(r.U)}</strong></td></tr>`)
        .join("");

      const eqBlock = analysis.conjugate && analysis.anodeSide
        ? `<div class="wb-eq-box">
            <div><strong>Oxidation (Anode, Minuspol):</strong> <code>${escapeHtml(C.oxidation(wb.lab[analysis.anodeSide].metal))}</code></div>
            <div><strong>Reduktion (Kathode, Pluspol):</strong> <code>${escapeHtml(C.reduction(wb.lab[analysis.cathodeSide].metal))}</code></div>
            <div><strong>Gesamtgleichung:</strong> <code>${escapeHtml(C.overall(wb.lab[analysis.anodeSide].metal, wb.lab[analysis.cathodeSide].metal, wb.lab[analysis.anodeSide].c, wb.lab[analysis.cathodeSide].c))}</code></div>
            <div><strong>Zelldiagramm:</strong> <code>${escapeHtml(C.cellDiagram(wb.lab[analysis.anodeSide], wb.lab[analysis.cathodeSide]))}</code></div>
          </div>`
        : `<p class="wb-muted">Baue zwei unterschiedliche, konjugierte Halbzellen auf, um die passenden Elektroden- und Gesamtgleichungen zu sehen.</p>`;

      const lfBlocksHtml = galvanikExperiment.lfSection.blocks
        .map((b) => `<div class="lf-block"><h4>${escapeHtml(b.heading)}</h4>${b.html}</div>`)
        .join("");

      dockEl.innerHTML = `
        <div class="theory-tablist" role="tablist" focusgroup="tablist nomemory" aria-label="Wissens-Dock Galvanische Zellen">
          <button type="button" id="wb-gz-tab-protocol" class="theory-tab" role="tab" aria-selected="${wb.dockTab === "protocol"}" tabindex="${wb.dockTab === "protocol" ? "0" : "-1"}" data-wb-dock="protocol">Messprotokoll (${recordedCoreCount}/6)</button>
          <button type="button" id="wb-gz-tab-lab" class="theory-tab" role="tab" aria-selected="${wb.dockTab === "lab"}" tabindex="${wb.dockTab === "lab" ? "0" : "-1"}" data-wb-dock="lab">Labor &amp; Sicherheit</button>
          <button type="button" id="wb-gz-tab-theory" class="theory-tab theory-tab-lf" role="tab" aria-selected="${wb.dockTab === "theory"}" tabindex="${wb.dockTab === "theory" ? "0" : "-1"}" data-wb-dock="theory"><span class="lf-tab-dot" aria-hidden="true"></span>${lfActive ? "Theorie & LF-Vertiefung" : "Grundlagen & Gleichungen"}</button>
        </div>
        <div class="theory-tab-panels">
          <div id="wb-gz-panel-protocol" role="tabpanel" aria-labelledby="wb-gz-tab-protocol" data-wb-panel="protocol" ${wb.dockTab === "protocol" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="wb-table-scroll">
                <table class="wb-protocol-table">
                  <thead><tr><th>Zellkombination (0,1 mol/L bzw. Messung)</th><th>Minuspol (Anode)</th><th>Pluspol (Kathode)</th><th>Zellspannung U</th></tr></thead>
                  <tbody>${coreRows}${extraRows}</tbody>
                </table>
              </div>
              <div class="wb-btn-row">
                <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="clear-records">Protokoll zurücksetzen</button>
              </div>
            </div>
          </div>
          <div id="wb-gz-panel-lab" role="tabpanel" aria-labelledby="wb-gz-tab-lab" data-wb-panel="lab" ${wb.dockTab === "lab" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="summary-card">
                <div class="summary-row"><span class="summary-key">Untersucht:</span><span>${escapeHtml(galvanikExperiment.summaryCard.target)}</span></div>
                <div class="summary-row"><span class="summary-key">Halbzellen:</span><span>${escapeHtml(galvanikExperiment.summaryCard.reagent)}</span></div>
                <div class="summary-row"><span class="summary-key">Signal (+):</span><span>${escapeHtml(galvanikExperiment.summaryCard.positiveSignal)}</span></div>
              </div>
              <details class="lab-procedure-box" open>
                <summary><span class="lab-proc-badge">Labor</span> Durchführung &amp; Sicherheitshinweise</summary>
                <div class="lab-procedure-content">
                  <div class="lab-proc-section">
                    <span class="lab-proc-heading">Durchführung (4 Schritte)</span>
                    <ol>
                      <li>Metallbleche (Ag, Cu, Fe, Zn) abschmirgeln und in die zugehörige Salzlösung (0,1 mol/L) stellen.</li>
                      <li>Voltmeter so polen (V rot an Kathode, COM schwarz an Anode), dass eine positive Spannung angezeigt wird.</li>
                      <li>Stromkreis über eine mit KNO₃-Lösung getränkte Filterpapier-Salzbrücke schließen.</li>
                      <li>Alle 6 Kernkombinationen messen und Anode/Kathode dokumentieren.</li>
                    </ol>
                  </div>
                  <p class="lab-proc-safety"><strong>Sicherheit &amp; Entsorgung:</strong> Schutzbrille und Handschuhe tragen (AgNO₃ ätzend/färbt Haut schwarz). Kein KCl in der Salzbrücke verwenden (AgCl↓-Niederschlag). Lösungen in den Sammelbehälter für Schwermetallsalzlösungen entsorgen.</p>
                </div>
              </details>
            </div>
          </div>
          <div id="wb-gz-panel-theory" role="tabpanel" aria-labelledby="wb-gz-tab-theory" data-wb-panel="theory" ${wb.dockTab === "theory" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="wb-theory-card">
                <h4>Reaktionsgleichungen zur aktuellen Zelle</h4>
                ${eqBlock}
                <p><strong>Basisfach-Kern (Daniell-Prinzip):</strong> In einer galvanischen Zelle laufen Oxidation (Anode, Minuspol) und Reduktion (Kathode, Pluspol) räumlich getrennt ab; die Elektronen fließen über den äußeren Leiter von der unedleren zur edleren Elektrode.</p>
              </div>
              <details class="lf-box"${lfActive ? " open" : ""}>
                <summary><span class="lf-badge">LF</span> ${escapeHtml(galvanikExperiment.lfSection.title)}</summary>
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
        if (active && p.removeAttribute) p.removeAttribute("hidden");
      });
    }

    function onStageClick(event) {
      const btn = event.target && event.target.closest && event.target.closest("[data-wb-action]");
      if (!btn || btn.disabled) return;
      const act = btn.getAttribute("data-wb-action");
      const val = btn.getAttribute("data-val");

      switch (act) {
        case "submode":
          if (!getLfActive() && val !== "cell") return;
          wb.subMode = val;
          renderStage();
          break;
        case "stage-view":
          wb.stageView = val;
          renderStage();
          break;
        case "toggle-dl":
          wb.showDL = !wb.showDL;
          if (cellView) {
            cellView.showDL = wb.showDL;
            cellView.draw();
          }
          renderStage();
          break;
        case "toggle-labels":
          wb.labels = !wb.labels;
          if (cellView) {
            cellView.labels = wb.labels;
            cellView.draw();
          }
          renderStage();
          break;
        case "toggle-pause":
          wb.paused = !wb.paused;
          if (cellView) cellView.setRunning(!wb.paused);
          renderStage();
          break;
        case "toggle-water":
          wb.showWaterModel = !wb.showWaterModel;
          renderStage();
          break;
        case "toggle-expert":
          wb.lab.expertMode = !wb.lab.expertMode;
          if (!wb.lab.expertMode) {
            wb.lab.left.c = C.DEFAULT_C;
            wb.lab.right.c = C.DEFAULT_C;
          }
          renderAll();
          break;
        case "toggle-cables":
          wb.lab.cables = !wb.lab.cables;
          renderStage();
          break;
        case "swap-cables":
          wb.lab.redSide = wb.lab.redSide === "left" ? "right" : "left";
          renderStage();
          break;
        case "toggle-device":
          wb.lab.device = wb.lab.device === "voltmeter" ? "motor" : "voltmeter";
          renderStage();
          break;
        case "set-bridge":
          wb.lab.bridge = val;
          renderStage();
          break;
        case "next-core": {
          const open = C.coreCombos().find((c) => !wb.records[c.key]) || C.coreCombos()[0];
          wb.lab.left = { metal: open.anode, electrolyte: open.anode, c: C.DEFAULT_C };
          wb.lab.right = { metal: open.cathode, electrolyte: open.cathode, c: C.DEFAULT_C };
          wb.lab.cables = true;
          wb.lab.bridge = "kno3";
          wb.lab.redSide = "right";
          renderAll();
          break;
        }
        case "random-cell": {
          const idx1 = Math.floor(Math.random() * C.ORDER.length);
          let idx2 = Math.floor(Math.random() * C.ORDER.length);
          if (idx2 === idx1) idx2 = (idx1 + 1) % C.ORDER.length;
          const m1 = C.ORDER[idx1];
          const m2 = C.ORDER[idx2];
          wb.lab.left = { metal: m1, electrolyte: m1, c: C.DEFAULT_C };
          wb.lab.right = { metal: m2, electrolyte: m2, c: C.DEFAULT_C };
          wb.lab.cables = true;
          wb.lab.bridge = "kno3";
          wb.lab.redSide = C.potential(m1, C.DEFAULT_C) < C.potential(m2, C.DEFAULT_C) ? "right" : "left";
          renderAll();
          break;
        }
        case "record-cell": {
          const an = C.analyzeCell(wb.lab);
          if (!an.valid || !an.anodeSide) return;
          const L = wb.lab.left;
          const R = wb.lab.right;
          const key = C.comboKey(L, R);
          const isCore = Math.abs(L.c - C.DEFAULT_C) < 1e-9 && Math.abs(R.c - C.DEFAULT_C) < 1e-9 && L.metal !== R.metal;
          const u = C.measuredDeltaE(L, R);
          const dec = L.metal === R.metal ? 3 : 2;
          const aM = C.PAIRS[wb.lab[an.anodeSide].metal];
          const kM = C.PAIRS[wb.lab[an.cathodeSide].metal];
          wb.records[key] = {
            key,
            isCore,
            label: `${aM.id} (${C.fmtC(wb.lab[an.anodeSide].c)} M) | ${kM.id} (${C.fmtC(wb.lab[an.cathodeSide].c)} M)`,
            anode: `${aM.id} (−)`,
            cathode: `${kM.id} (+)`,
            U: `+${C.fmtNum(u, dec)} V`
          };
          persist();
          renderDock();
          break;
        }
        case "dl-metal":
          wb.dlMetal = val;
          if (dlView) dlView.reset(val);
          renderStage();
          break;
        case "dl-start":
          if (dlView) dlView.start();
          break;
        case "dl-pause":
          if (dlView) dlView.pause();
          break;
        case "dl-reset":
          if (dlView) dlView.reset(wb.dlMetal);
          break;
        case "nernst-plot-mode":
          wb.nernst.plotMode = wb.nernst.plotMode === "log" ? "linear" : "log";
          renderStage();
          break;
        case "nernst-cu":
          wb.nernst.showCuCompare = !wb.nernst.showCuCompare;
          renderStage();
          break;
        case "nernst-old":
          wb.nernst.probeOld = !wb.nernst.probeOld;
          renderStage();
          break;
        case "nernst-add": {
          const pt = C.concentrationCellPair("Ag", wb.nernst.cLeft, wb.nernst.cRight);
          wb.nernst.measured[pt.comboId] = {
            c1: pt.c1,
            c2: pt.c2,
            ratio: pt.ratio,
            logRatio: pt.logRatio,
            U: pt.U
          };
          persist();
          renderStage();
          break;
        }
        case "nernst-fill":
          for (const combo of C.SILVER_CELL_COMBOS) {
            const pt = C.concentrationCellPair("Ag", combo.c1, combo.c2);
            wb.nernst.measured[pt.comboId] = {
              c1: pt.c1,
              c2: pt.c2,
              ratio: pt.ratio,
              logRatio: pt.logRatio,
              U: pt.U
            };
          }
          persist();
          renderStage();
          break;
        case "nernst-clear":
          wb.nernst.measured = {};
          persist();
          renderStage();
          break;
        default:
          break;
      }
    }

    function onStageChange(event) {
      const sel = event.target && event.target.closest && event.target.closest("[data-wb-change]");
      if (!sel) return;
      const ch = sel.getAttribute("data-wb-change");
      const v = sel.value;
      if (ch === "left-metal") wb.lab.left.metal = v;
      else if (ch === "left-elec") wb.lab.left.electrolyte = v;
      else if (ch === "left-c") wb.lab.left.c = Number(v);
      else if (ch === "right-metal") wb.lab.right.metal = v;
      else if (ch === "right-elec") wb.lab.right.electrolyte = v;
      else if (ch === "right-c") wb.lab.right.c = Number(v);
      else if (ch === "nernst-cl") wb.nernst.cLeft = Number(v);
      else if (ch === "nernst-cr") wb.nernst.cRight = Number(v);
      renderAll();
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
      onLfChange(lfActive) {
        if (!lfActive && wb.subMode !== "cell") {
          wb.subMode = "cell";
        }
        renderAll();
      },
      onThemeChange() {
        if (cellView && typeof cellView.redrawTheme === "function") cellView.redrawTheme();
        if (dlView && typeof dlView.redrawTheme === "function") dlView.redrawTheme();
      },
      destroy() {
        clearRafs();
        destroyViews();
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
          subMode: wb.subMode,
          stageView: wb.stageView,
          dockTab: wb.dockTab,
          expertMode: wb.lab.expertMode,
          recordCount: Object.keys(wb.records).length
        };
      }
    };
  }

  const db = ensureDatabase(root);
  registerExperiment(db, galvanikExperiment);

  root.WORKBENCH_MODULES = root.WORKBENCH_MODULES || {};
  root.WORKBENCH_MODULES["galvanische-zellen"] = {
    mount: createGalvanikWorkbench
  };
})(typeof window !== "undefined" ? window : globalThis);
