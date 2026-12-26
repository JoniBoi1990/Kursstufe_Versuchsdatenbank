(function (root) {
  "use strict";

  const STORAGE_KEY = "versuchsdb_faraday_v1";
  const FARADAY_CONST = 96485; // C/mol = A·s/mol

  const REF_RUN = {
    anodeBefore: 1.151,
    anodeAfter: 0.987,
    cathodeBefore: 1.292,
    cathodeAfter: 1.454,
    currentA: 0.8,
    durationS: 616,
    voltageV: 5
  };

  const SPECIES = {
    Cu: {
      id: "Cu",
      name: "Kupfer",
      ion: "Cu²⁺",
      salt: "CuSO₄ (1 M) + H₂SO₄ (0,5 M)",
      shortSalt: "CuSO₄-Lsg.",
      z: 2,
      M: 63.55,
      eqMass: 31.775,
      phase: "solid",
      color: "#c86432",
      dark: "#8c3d19",
      solution: "rgba(37, 132, 230, 0.52)",
      cathodeEq: "Cu²⁺ + 2 e⁻ → Cu(s)",
      anodeEq: "Cu(s) → Cu²⁺ + 2 e⁻"
    },
    Ag: {
      id: "Ag",
      name: "Silber",
      ion: "Ag⁺",
      salt: "AgNO₃-Lsg.",
      shortSalt: "AgNO₃-Lsg.",
      z: 1,
      M: 107.87,
      eqMass: 107.87,
      phase: "solid",
      color: "#cbd5e1",
      dark: "#64748b",
      solution: "rgba(215, 232, 246, 0.52)",
      cathodeEq: "Ag⁺ + e⁻ → Ag(s)",
      anodeEq: "Ag(s) → Ag⁺ + e⁻"
    }
  };

  function fmtDE(num, digits = 2) {
    if (!Number.isFinite(num)) return "—";
    return Number(num).toFixed(digits).replace(".", ",");
  }

  function fmtSignedDE(num, digits = 3) {
    if (!Number.isFinite(num)) return "—";
    const sign = num > 0 ? "+" : num < 0 ? "−" : "";
    return `${sign}${Math.abs(num).toFixed(digits).replace(".", ",")}`;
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

  function computeFirstLaw({
    currentA = 0.8,
    durationS = 0,
    speciesId = "Cu",
    useRefExact = true
  } = {}) {
    const sp = SPECIES[speciesId] || SPECIES.Cu;
    const I = Math.max(0, Number(currentA) || 0);
    const t = Math.max(0, Number(durationS) || 0);
    const Q = I * t;
    const nElectrons = Q / FARADAY_CONST;
    const nDeposit = nElectrons / sp.z;
    const mTheoG = nDeposit * sp.M;

    const isRefPreset =
      sp.id === "Cu" &&
      Boolean(useRefExact) &&
      Math.abs(I - REF_RUN.currentA) < 1e-6 &&
      Math.abs(t - REF_RUN.durationS) < 1e-6;

    const anodeBefore = REF_RUN.anodeBefore;
    const cathodeBefore = REF_RUN.cathodeBefore;
    let anodeAfter;
    let cathodeAfter;
    let deltaMAnodeG;
    let deltaMCathodeG;

    if (isRefPreset) {
      anodeAfter = REF_RUN.anodeAfter;
      cathodeAfter = REF_RUN.cathodeAfter;
      deltaMAnodeG = +(anodeAfter - anodeBefore).toFixed(3);
      deltaMCathodeG = +(cathodeAfter - cathodeBefore).toFixed(3);
    } else {
      deltaMCathodeG = +mTheoG.toFixed(3);
      deltaMAnodeG = -deltaMCathodeG;
      anodeAfter = +(anodeBefore + deltaMAnodeG).toFixed(3);
      cathodeAfter = +(cathodeBefore + deltaMCathodeG).toFixed(3);
    }

    return {
      species: sp,
      currentA: I,
      durationS: t,
      Q,
      nElectrons,
      nElectronsMmol: nElectrons * 1000,
      nDeposit,
      nDepositMmol: nDeposit * 1000,
      mTheoG,
      mTheoMg: mTheoG * 1000,
      anodeBefore,
      anodeAfter,
      deltaMAnodeG,
      cathodeBefore,
      cathodeAfter,
      deltaMCathodeG,
      isRefPreset
    };
  }

  function computeMeasurementEval({
    currentA = REF_RUN.currentA,
    durationS = REF_RUN.durationS,
    anodeBefore = REF_RUN.anodeBefore,
    anodeAfter = REF_RUN.anodeAfter,
    cathodeBefore = REF_RUN.cathodeBefore,
    cathodeAfter = REF_RUN.cathodeAfter,
    z = 2,
    molarMass = SPECIES.Cu.M
  } = {}) {
    const I = Math.max(0, Number(currentA) || 0);
    const t = Math.max(0, Number(durationS) || 0);
    const safeZ = Math.max(1, Number(z) || 2);
    const safeM = Math.max(0.001, Number(molarMass) || SPECIES.Cu.M);

    const a0 = Number.isFinite(Number(anodeBefore)) ? Number(anodeBefore) : 0;
    const a1 = Number.isFinite(Number(anodeAfter)) ? Number(anodeAfter) : 0;
    const c0 = Number.isFinite(Number(cathodeBefore)) ? Number(cathodeBefore) : 0;
    const c1 = Number.isFinite(Number(cathodeAfter)) ? Number(cathodeAfter) : 0;

    const Q = I * t;
    const nTheoMol = Q / (safeZ * FARADAY_CONST);
    const mTheoG = nTheoMol * safeM;

    const deltaMAnodeG = +(a1 - a0).toFixed(4);
    const deltaMCathodeG = +(c1 - c0).toFixed(4);

    const relErrorCathodePct =
      mTheoG > 1e-9 ? ((deltaMCathodeG - mTheoG) / mTheoG) * 100 : null;
    const absRelErrorCathodePct =
      relErrorCathodePct !== null ? Math.abs(relErrorCathodePct) : null;
    const relErrorAnodePct =
      mTheoG > 1e-9 ? ((Math.abs(deltaMAnodeG) - mTheoG) / mTheoG) * 100 : null;

    let diagnosisHint =
      "Bitte Stromstärke I > 0 A und Zeitdauer Δt > 0 s eingeben, um die theoretische Masse zu berechnen.";

    if (mTheoG > 1e-9) {
      if (Math.abs(deltaMAnodeG) - deltaMCathodeG > 0.0015 && Math.abs(deltaMAnodeG) > mTheoG * 1.005) {
        diagnosisHint =
          "Anodenverlust ist etwas größer als Kathodenzuwachs: typisch für Anodenschlamm/Verunreinigungen oder leichtes Ablösen von Kupferpartikeln; zusätzlich Messungenauigkeiten von Amperemeter und Waage.";
      } else if (relErrorCathodePct > 2) {
        diagnosisHint =
          "Gemessene Kathodenzunahme liegt > 2 % über dem Theoriewert: mögliche Ursache ist Restfeuchte durch unvollständiges Föhnen oder zu niedrig abgelesene Stromstärke I.";
      } else if (relErrorCathodePct < -2) {
        diagnosisHint =
          "Gemessene Kathodenzunahme liegt > 2 % unter dem Theoriewert: möglicher Kupferabrieb (z. B. Trockenreiben mit Papier), schlechter Kontakt oder parallele H₂-Entwicklung als Nebenreaktion.";
      } else {
        diagnosisHint =
          "Sehr gute Übereinstimmung (|Abweichung| ≤ 2 %): Das 1. Faraday-Gesetz wird experimentell bestätigt; kleine Differenzen stammen aus Ablesetoleranz des Amperemeters und Wägeunsicherheit.";
      }
    }

    return {
      currentA: I,
      durationS: t,
      Q,
      nTheoMol,
      nTheoMmol: nTheoMol * 1000,
      mTheoG,
      mTheoMg: mTheoG * 1000,
      deltaMAnodeG,
      deltaMCathodeG,
      relErrorCathodePct,
      absRelErrorCathodePct,
      relErrorAnodePct,
      diagnosisHint
    };
  }

  function computeSecondLaw({
    currentA = 0.8,
    durationS = 616
  } = {}) {
    const I = Math.max(0, Number(currentA) || 0);
    const t = Math.max(0, Number(durationS) || 0);
    const Q = I * t;
    const nElectrons = Q / FARADAY_CONST;
    const nElectronsMmol = nElectrons * 1000;

    const buildEntry = (sp, cellLabel) => {
      const nMol = nElectrons / sp.z;
      const nMmol = nMol * 1000;
      const mG = nMol * sp.M;
      const mMg = mG * 1000;
      return {
        id: sp.id,
        name: sp.name,
        ion: sp.ion,
        salt: sp.shortSalt,
        cellLabel,
        z: sp.z,
        M: sp.M,
        eqMass: +(sp.M / sp.z).toFixed(3),
        phase: sp.phase,
        color: sp.color,
        dark: sp.dark,
        solution: sp.solution,
        eq: sp.cathodeEq || sp.anodeEq || "",
        nMol,
        nMmol,
        mG,
        mMg,
        checkNe: nMol * sp.z
      };
    };

    const ag = buildEntry(SPECIES.Ag, "Zelle 1 (AgNO₃)");
    const cu = buildEntry(SPECIES.Cu, "Zelle 2 (CuSO₄)");
    const massRatio = ag.eqMass / cu.eqMass;

    return {
      currentA: I,
      durationS: t,
      Q,
      nElectrons,
      nElectronsMmol,
      entries: [ag, cu],
      massRatio,
      ratioText: "n(Ag) : n(Cu) = 2 : 1 (bei gleicher Ladung Q gilt n ~ 1/z)",
      insightText:
        "Dieselbe Elektronenstoffmenge n(e⁻) scheidet doppelt so viel mol Silber (z = 1) wie Kupfer (z = 2) ab. Wegen der höheren molaren Masse M(Ag) = 107,87 g/mol ist die Silbermasse sogar rund 3,4-mal so groß wie die Kupfermasse."
    };
  }

  function renderFirstLawApparatusSvg({
    step = 0,
    currentA = 0.8,
    durationS = 0,
    driedWeighed = false,
    running = false
  } = {}) {
    const safeStep = Math.max(0, Math.min(3, Math.floor(Number(step) || 0)));
    const I = Math.max(0, Number(currentA) || 0);
    const t = Math.max(0, Number(durationS) || 0);
    const hasSolution = safeStep >= 2;
    const hasCircuit = safeStep >= 3;
    const activeFlow = hasCircuit && (running || t > 0);
    const res = computeFirstLaw({ currentA: I, durationS: t, speciesId: "Cu" });

    const meterI = hasCircuit && (running || t > 0) ? I : 0;
    const ratioI = Math.min(1, Math.max(0, meterI / 2.0));
    const needleDeg = -58 + ratioI * 116;

    const growthPx = Math.min(6.5, (res.Q / 1000) * 6.5);
    const anodeW = Math.max(11, 18 - growthPx * 0.75);
    const cathodeDepositW = growthPx;

    let balLine1 = "— g";
    let balLine2 = "— g";
    let balSub = "Vorwägung ausstehend";
    if (safeStep >= 1 && t === 0) {
      balLine1 = `Anode: ${fmtDE(res.anodeBefore, 3)} g`;
      balLine2 = `Kathode: ${fmtDE(res.cathodeBefore, 3)} g`;
      balSub = "Vorwägung abgeschlossen";
    } else if (t > 0 && !driedWeighed) {
      balLine1 = "Anode: feucht";
      balLine2 = "Kathode: feucht";
      balSub = "Erst abspülen & föhnen!";
    } else if (t > 0 && driedWeighed) {
      balLine1 = `A: ${fmtDE(res.anodeAfter, 3)} g (${fmtSignedDE(res.deltaMAnodeG, 3)} g)`;
      balLine2 = `K: ${fmtDE(res.cathodeAfter, 3)} g (${fmtSignedDE(res.deltaMCathodeG, 3)} g)`;
      balSub = `Differenzwägung (Q = ${fmtDE(res.Q, 1)} C)`;
    }

    const scaleTicks = [0, 0.5, 1.0, 1.5, 2.0].map((v) => {
      const ang = ((-58 + (v / 2.0) * 116 - 90) * Math.PI) / 180;
      const x1 = 270 + Math.cos(ang) * 34;
      const y1 = 104 + Math.sin(ang) * 34;
      const x2 = 270 + Math.cos(ang) * 41;
      const y2 = 104 + Math.sin(ang) * 41;
      const tx = 270 + Math.cos(ang) * 49;
      const ty = 104 + Math.sin(ang) * 49 + 3;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-width="1.4"/>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="8.5" font-weight="700" text-anchor="middle" fill="currentColor">${fmtDE(v, 1)}</text>`;
    }).join("");

    const cablesSvg = hasCircuit
      ? `<g class="faraday-cables">
           <path d="M138 118 C138 148, 385 152, 411 162" fill="none" stroke="#dc2626" stroke-width="3.6" stroke-linecap="round"/>
           <path d="M58 118 C58 134, 212 136, 224 114" fill="none" stroke="#334155" stroke-width="3.6" stroke-linecap="round"/>
           <path d="M316 114 C346 136, 472 132, 483 162" fill="none" stroke="#334155" stroke-width="3.6" stroke-linecap="round"/>
           <rect x="405" y="156" width="12" height="10" rx="2" fill="#dc2626"/>
           <rect x="477" y="156" width="12" height="10" rx="2" fill="#1e293b"/>
           ${activeFlow ? `
             <text x="278" y="150" font-size="10.5" font-weight="800" fill="#dc2626" text-anchor="middle">← e⁻ (Anode zur Spannungsquelle)</text>
             <text x="398" y="132" font-size="10.5" font-weight="800" fill="#2563eb" text-anchor="middle">e⁻ → (zur Kathode)</text>
           ` : ""}
         </g>`
      : `<text x="270" y="148" font-size="10.5" font-weight="600" fill="var(--text-muted, #64748b)" text-anchor="middle">Kabel &amp; Amperemeter noch nicht angeschlossen (Schritt 3)</text>`;

    return `<svg viewBox="0 0 540 310" class="wb-faraday-svg" role="img" aria-label="Versuchsaufbau zum 1. Faraday-Gesetz (Kupferelektrolyse)">
      <rect x="22" y="18" width="152" height="114" rx="10" fill="var(--bg-card, #ffffff)" stroke="var(--border, #94a3b8)" stroke-width="2"/>
      <rect x="32" y="26" width="132" height="22" rx="5" fill="#1e293b"/>
      <text x="98" y="41" font-size="10.5" font-weight="700" fill="#f8fafc" text-anchor="middle">Netzgerät · 5,0 V DC</text>
      <circle cx="48" cy="64" r="6" fill="${activeFlow ? "#22c55e" : "#94a3b8"}"/>
      <text x="60" y="68" font-size="9.5" font-weight="700" fill="currentColor">${activeFlow ? "EIN (Sicherheitstrafo)" : "AUS (Stecker frei)"}</text>
      <text x="98" y="86" font-size="9" fill="var(--text-muted, #64748b)" text-anchor="middle">U = 5 V · I = ${fmtDE(I, 1)} A</text>
      <circle cx="58" cy="112" r="7" fill="#1e293b"/>
      <text x="58" y="116" font-size="11" font-weight="800" fill="#ffffff" text-anchor="middle">−</text>
      <circle cx="138" cy="112" r="7" fill="#dc2626"/>
      <text x="138" y="116" font-size="11" font-weight="800" fill="#ffffff" text-anchor="middle">+</text>
      <text x="58" y="99" font-size="8.5" font-weight="700" fill="currentColor" text-anchor="middle">COM</text>
      <text x="138" y="99" font-size="8.5" font-weight="700" fill="#dc2626" text-anchor="middle">+ Pol</text>

      <rect x="198" y="18" width="144" height="106" rx="10" fill="var(--bg-card, #ffffff)" stroke="var(--border, #94a3b8)" stroke-width="2"/>
      <text x="270" y="34" font-size="10" font-weight="700" fill="currentColor" text-anchor="middle">Amperemeter (A)</text>
      <path d="M225 104 A45 45 0 0 1 315 104" fill="none" stroke="var(--border, #cbd5e1)" stroke-width="4"/>
      ${scaleTicks}
      <g transform="translate(270, 104) rotate(${needleDeg.toFixed(1)})">
        <line x1="0" y1="0" x2="0" y2="-38" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <circle cx="270" cy="104" r="4" fill="#1e293b"/>
      <rect x="228" y="108" width="84" height="14" rx="3" fill="#c9d8b6"/>
      <text x="270" y="118.5" font-family="ui-monospace, monospace" font-size="9.5" font-weight="800" fill="#142310" text-anchor="middle">${fmtDE(meterI, 2)} A</text>

      <rect x="364" y="18" width="154" height="58" rx="10" fill="var(--bg-card, #ffffff)" stroke="var(--border, #94a3b8)" stroke-width="2"/>
      <text x="441" y="36" font-size="10" font-weight="700" fill="var(--text-muted, #64748b)" text-anchor="middle">Stoppuhr · Elektrolysedauer</text>
      <text x="441" y="61" font-family="ui-monospace, monospace" font-size="17" font-weight="800" fill="currentColor" text-anchor="middle">Δt = ${Math.round(t)} s</text>

      ${hasSolution ? `
        <path d="M374 202 H520 V272 Q520 282 510 282 H384 Q374 282 374 272 Z" fill="${SPECIES.Cu.solution}"/>
        <ellipse cx="447" cy="202" rx="73" ry="5" fill="rgba(59, 130, 246, 0.35)" stroke="#2563eb" stroke-width="1"/>
        <text x="447" y="274" font-size="9.2" font-weight="700" fill="#ffffff" text-anchor="middle">70 mL CuSO₄ (1 M) + 30 mL H₂SO₄</text>
      ` : `
        <text x="447" y="242" font-size="10" font-weight="600" fill="var(--text-muted, #64748b)" text-anchor="middle">Becherglas leer (Schritt 2)</text>
      `}

      <rect x="402" y="164" width="${anodeW.toFixed(1)}" height="94" rx="2" fill="${SPECIES.Cu.color}" stroke="${SPECIES.Cu.dark}" stroke-width="1.5"/>
      <text x="411" y="152" font-size="9.5" font-weight="800" fill="#dc2626" text-anchor="middle">Anode (+)</text>

      <rect x="474" y="164" width="18" height="94" rx="2" fill="${SPECIES.Cu.color}" stroke="${SPECIES.Cu.dark}" stroke-width="1.5"/>
      ${cathodeDepositW > 0.2 ? `<rect x="${(474 - cathodeDepositW).toFixed(1)}" y="202" width="${cathodeDepositW.toFixed(1)}" height="56" rx="1" fill="#ea7a3d" stroke="#8c3d19" stroke-width="0.8"/>` : ""}
      <text x="483" y="152" font-size="9.5" font-weight="800" fill="#2563eb" text-anchor="middle">Kathode (−)</text>

      <path d="M370 174 V272 Q370 286 384 286 H510 Q524 286 524 272 V174" fill="none" stroke="var(--text-muted, #64748b)" stroke-width="2.5"/>
      <text x="447" y="301" font-size="10.5" font-weight="700" fill="currentColor" text-anchor="middle">100 mL Becherglas · 2 Kupferbleche</text>

      <rect x="22" y="182" width="318" height="104" rx="10" fill="var(--bg-card, #ffffff)" stroke="var(--border, #94a3b8)" stroke-width="2"/>
      <rect x="34" y="191" width="134" height="12" rx="4" fill="#94a3b8"/>
      <text x="180" y="201" font-size="10.5" font-weight="700" fill="currentColor">Feinwaage · Differenzwägung</text>
      <rect x="34" y="211" width="294" height="44" rx="6" fill="#0f172a"/>
      <text x="44" y="229" font-family="ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#38bdf8">${escapeHtml(balLine1)}</text>
      <text x="44" y="246" font-family="ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#4ade80">${escapeHtml(balLine2)}</text>
      <text x="34" y="274" font-size="10" font-weight="600" fill="var(--text-muted, #64748b)">${escapeHtml(balSub)}</text>

      ${cablesSvg}
    </svg>`;
  }

  function renderFirstLawParticleSvg({ step = 0, durationS = 0 } = {}) {
    const active = step >= 3 && durationS > 0;
    return `<svg viewBox="0 0 460 220" class="wb-faraday-particle-svg" role="img" aria-label="Teilchenebene der Kupferelektrolyse an Anode und Kathode">
      <rect x="12" y="26" width="436" height="168" rx="12" fill="rgba(37, 132, 230, 0.14)" stroke="var(--border, #94a3b8)" stroke-width="1.5"/>

      <rect x="24" y="38" width="76" height="144" rx="6" fill="#c86432" fill-opacity="0.88" stroke="#8c3d19" stroke-width="2"/>
      <text x="62" y="20" font-size="11" font-weight="800" fill="#dc2626" text-anchor="middle">Anode (+): Oxidation</text>
      <circle cx="46" cy="76" r="10" fill="#ea7a3d" stroke="#7c2d12"/>
      <circle cx="72" cy="76" r="10" fill="#ea7a3d" stroke="#7c2d12"/>
      <circle cx="46" cy="112" r="10" fill="#ea7a3d" stroke="#7c2d12"/>
      <circle cx="72" cy="112" r="10" fill="none" stroke="#fef3c7" stroke-width="1.5" stroke-dasharray="3 2"/>
      <text x="46" y="80" font-size="9" font-weight="800" fill="#ffffff" text-anchor="middle">Cu</text>
      <text x="72" y="80" font-size="9" font-weight="800" fill="#ffffff" text-anchor="middle">Cu</text>
      <text x="62" y="168" font-size="9.5" font-weight="700" fill="#ffffff" text-anchor="middle">Cu → Cu²⁺ + 2 e⁻</text>

      <rect x="360" y="38" width="76" height="144" rx="6" fill="#c86432" fill-opacity="0.88" stroke="#8c3d19" stroke-width="2"/>
      <text x="398" y="20" font-size="11" font-weight="800" fill="#2563eb" text-anchor="middle">Kathode (−): Reduktion</text>
      <circle cx="386" cy="76" r="10" fill="#ea7a3d" stroke="#7c2d12"/>
      <circle cx="412" cy="76" r="10" fill="#ea7a3d" stroke="#7c2d12"/>
      <circle cx="386" cy="112" r="10" fill="#ea7a3d" stroke="#7c2d12"/>
      <circle cx="360" cy="112" r="9.5" fill="#f97316" stroke="#ffffff" stroke-width="1.4"/>
      <text x="360" y="115.5" font-size="8.5" font-weight="800" fill="#ffffff" text-anchor="middle">Cu</text>
      <text x="398" y="168" font-size="9.5" font-weight="700" fill="#ffffff" text-anchor="middle">Cu²⁺ + 2 e⁻ → Cu</text>

      <circle cx="148" cy="108" r="13" fill="#2563eb" stroke="#ffffff" stroke-width="1.4"/>
      <text x="148" y="112" font-size="9.5" font-weight="800" fill="#ffffff" text-anchor="middle">Cu²⁺</text>
      <path d="M106 110 H130" stroke="#2563eb" stroke-width="2" stroke-dasharray="3 2"/>

      <circle cx="240" cy="84" r="13" fill="#2563eb" stroke="#ffffff" stroke-width="1.4"/>
      <text x="240" y="88" font-size="9.5" font-weight="800" fill="#ffffff" text-anchor="middle">Cu²⁺</text>
      <path d="M260 84 H304" stroke="#2563eb" stroke-width="2.2"/>
      <polygon points="304,80 312,84 304,88" fill="#2563eb"/>

      <circle cx="326" cy="112" r="13" fill="#2563eb" stroke="#ffffff" stroke-width="1.4"/>
      <text x="326" y="116" font-size="9.5" font-weight="800" fill="#ffffff" text-anchor="middle">Cu²⁺</text>

      <circle cx="230" cy="146" r="14" fill="#64748b" stroke="#ffffff" stroke-width="1.4"/>
      <text x="230" y="150" font-size="8.5" font-weight="800" fill="#ffffff" text-anchor="middle">SO₄²⁻</text>
      <path d="M210 146 H166" stroke="#64748b" stroke-width="2"/>
      <polygon points="166,142 158,146 166,150" fill="#64748b"/>

      <path d="M62 38 V10 H398 V38" fill="none" stroke="${active ? "#d97706" : "#94a3b8"}" stroke-width="2.2"/>
      <rect x="166" y="2" width="128" height="16" rx="8" fill="var(--bg-card, #ffffff)" stroke="var(--border, #94a3b8)"/>
      <text x="230" y="13.5" font-size="9.5" font-weight="800" fill="currentColor" text-anchor="middle">2 e⁻ → über Spannungsquelle</text>

      <text x="230" y="210" font-size="10" font-weight="600" fill="var(--text-muted, #64748b)" text-anchor="middle">
        H₂SO₄ liefert zusätzliche H₃O⁺/SO₄²⁻-Ionen (hohe Leitfähigkeit) · c(Cu²⁺) bleibt konstant
      </text>
    </svg>`;
  }

  function renderProportionalityPlotSvg(records1 = []) {
    const pts = Array.isArray(records1) ? records1 : Object.values(records1 || {});
    const maxPtQ = pts.reduce((acc, p) => Math.max(acc, Number(p.Q) || 0), 0);
    const maxPtM = pts.reduce((acc, p) => Math.max(acc, Number(p.mMeasMg) || 0), 0);
    const maxQ = Math.max(1000, Math.ceil((maxPtQ + 100) / 200) * 200);
    const slopeMgPerC = (SPECIES.Cu.M / (2 * FARADAY_CONST)) * 1000;
    const maxM = Math.max(350, Math.ceil((Math.max(maxPtM, maxQ * slopeMgPerC) + 30) / 50) * 50);

    const W = 440;
    const H = 245;
    const x0 = 58;
    const x1 = 414;
    const y0 = 200;
    const y1 = 24;
    const xPx = (q) => x0 + Math.min(1, Math.max(0, q / maxQ)) * (x1 - x0);
    const yPx = (m) => y0 - Math.min(1, Math.max(0, m / maxM)) * (y0 - y1);

    let grid = "";
    const ySteps = 5;
    for (let i = 0; i <= ySteps; i += 1) {
      const m = (maxM * i) / ySteps;
      const y = yPx(m);
      grid += `<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x1}" y2="${y.toFixed(1)}" stroke="var(--border, #cbd5e1)" stroke-opacity="0.5"/>`;
      grid += `<text x="${x0 - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="currentColor">${Math.round(m)}</text>`;
    }
    const xSteps = 4;
    for (let i = 0; i <= xSteps; i += 1) {
      const q = (maxQ * i) / xSteps;
      const x = xPx(q);
      grid += `<line x1="${x.toFixed(1)}" y1="${y1}" x2="${x.toFixed(1)}" y2="${y0}" stroke="var(--border, #cbd5e1)" stroke-opacity="0.45"/>`;
      grid += `<text x="${x.toFixed(1)}" y="${y0 + 16}" text-anchor="middle" font-size="10.5" fill="currentColor">${Math.round(q)}</text>`;
    }

    const qEnd = Math.min(maxQ, maxM / slopeMgPerC);
    const lineTheo = `<line x1="${xPx(0).toFixed(1)}" y1="${yPx(0).toFixed(1)}" x2="${xPx(qEnd).toFixed(1)}" y2="${yPx(qEnd * slopeMgPerC).toFixed(1)}" stroke="#0284c7" stroke-width="2.4" stroke-dasharray="6 4"/>`;
    const triQ1 = maxQ * 0.35;
    const triQ2 = maxQ * 0.65;
    const triM1 = triQ1 * slopeMgPerC;
    const triM2 = triQ2 * slopeMgPerC;
    const tri = `<polyline points="${xPx(triQ1).toFixed(1)},${yPx(triM1).toFixed(1)} ${xPx(triQ2).toFixed(1)},${yPx(triM1).toFixed(1)} ${xPx(triQ2).toFixed(1)},${yPx(triM2).toFixed(1)}" fill="none" stroke="#d97706" stroke-width="1.8"/>
      <text x="${(xPx(triQ2) + 5).toFixed(1)}" y="${((yPx(triM1) + yPx(triM2)) / 2 + 4).toFixed(1)}" font-size="10" font-weight="700" fill="#d97706">k ≈ 0,329 mg/C</text>`;

    const dots = pts.map((p) => {
      const cx = xPx(p.Q);
      const cy = yPx(p.mMeasMg);
      return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"/>`;
    }).join("");

    return `<svg viewBox="0 0 ${W} ${H}" class="wb-plot-svg" role="img" aria-label="Proportionalitätsdiagramm Masse gegen Ladung Q">
      ${grid}
      <line x1="${x0}" y1="${y1}" x2="${x0}" y2="${y0}" stroke="currentColor" stroke-width="1.6"/>
      <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="currentColor" stroke-width="1.6"/>
      <text x="10" y="16" font-size="11" font-weight="700" fill="currentColor">Δm(Cu) [mg]</text>
      <text x="${(x0 + x1) / 2}" y="${H - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">Elektrische Ladung Q = I · Δt [C]</text>
      ${lineTheo}
      ${tri}
      ${dots}
      ${pts.length === 0 ? `<text x="${(x0 + x1) / 2}" y="${y1 + 26}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--text-muted, #64748b)">Messung nachwägen oder „Messreihe füllen“ klicken</text>` : ""}
    </svg>`;
  }

  function renderSecondLawSeriesSvg({
    currentA = 0.8,
    durationS = 616
  } = {}) {
    const res = computeSecondLaw({ currentA, durationS });
    const [ag, cu] = res.entries;
    const depFactor = Math.min(1, res.Q / 800);

    const cellBox = (x, entry, num) => {
      const coat = (1.2 + depFactor * 6).toFixed(1);
      return `<g>
        <path d="M${x} 96 H${x + 172} V198 Q${x + 172} 208 ${x + 162} 208 H${x + 10} Q${x} 208 ${x} 198 Z" fill="${entry.solution}"/>
        <path d="M${x - 2} 74 V198 Q${x - 2} 210 ${x + 10} 210 H${x + 162} Q${x + 174} 210 ${x + 174} 198 V74" fill="none" stroke="var(--text-muted, #64748b)" stroke-width="2.4"/>
        <!-- Anode (+) links -->
        <rect x="${x + 30}" y="66" width="20" height="114" rx="2" fill="${entry.color}" stroke="${entry.dark}" stroke-width="1.5"/>
        <text x="${x + 40}" y="58" font-size="9.5" font-weight="800" fill="#dc2626" text-anchor="middle">Anode (+)</text>
        <!-- Kathode (-) rechts -->
        <rect x="${x + 122}" y="66" width="20" height="114" rx="2" fill="${entry.color}" stroke="${entry.dark}" stroke-width="1.5"/>
        ${res.Q > 0 ? `<rect x="${(x + 122 - Number(coat)).toFixed(1)}" y="98" width="${coat}" height="82" rx="1" fill="${entry.color}" stroke="${entry.dark}" stroke-width="1"/>` : ""}
        <text x="${x + 132}" y="58" font-size="9.5" font-weight="800" fill="#2563eb" text-anchor="middle">Kathode (−)</text>
        <text x="${x + 86}" y="226" font-size="11" font-weight="800" fill="currentColor" text-anchor="middle">Zelle ${num}: ${escapeHtml(entry.salt)}</text>
        <text x="${x + 86}" y="242" font-size="10" font-weight="700" fill="var(--primary, #0369a1)" text-anchor="middle">${escapeHtml(entry.ion)} (z = ${entry.z}) · M = ${fmtDE(entry.M, 2)} g/mol</text>
        <text x="${x + 86}" y="259" font-family="ui-monospace, monospace" font-size="10.5" font-weight="800" fill="currentColor" text-anchor="middle">n = ${fmtDE(entry.nMmol, 2)} mmol · m = ${fmtDE(entry.mMg, 1)} mg</text>
      </g>`;
    };

    return `<svg viewBox="0 0 540 272" class="wb-faraday-svg" role="img" aria-label="Reihenschaltung von Silber- und Kupferelektrolysezelle zum 2. Faraday-Gesetz">
      <rect x="66" y="8" width="408" height="32" rx="8" fill="var(--bg-card, #ffffff)" stroke="var(--border, #94a3b8)" stroke-width="1.8"/>
      <text x="270" y="28" font-size="10.5" font-weight="800" fill="currentColor" text-anchor="middle">
        Reihenschaltung: I = ${fmtDE(res.currentA, 1)} A · Δt = ${Math.round(res.durationS)} s · Q = ${fmtDE(res.Q, 1)} C (identisch in beiden Zellen!)
      </text>

      <!-- Leitungen in Serie: + Pol -> Anode 1 | Kathode 1 -> Anode 2 | Kathode 2 -> - Pol -->
      <path d="M66 24 H36 V66 H98" fill="none" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M190 66 V46 H342 V66" fill="none" stroke="#d97706" stroke-width="3.2" stroke-linecap="round"/>
      <text x="266" y="42" font-size="9" font-weight="700" fill="#d97706" text-anchor="middle">e⁻ in Reihe →</text>
      <path d="M434 66 V24 H474" fill="none" stroke="#334155" stroke-width="3.2" stroke-linecap="round"/>

      ${cellBox(58, ag, 1)}
      ${cellBox(302, cu, 2)}
    </svg>`;
  }

  function renderSecondLawParticleSvg() {
    const drawDots = (cxStart, cy, count, r, color, stroke, label) =>
      Array.from({ length: count }, (_, i) => {
        const cx = cxStart + i * 38;
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="1.5"/>
          <text x="${cx}" y="${cy + 3.5}" font-size="9" font-weight="800" fill="#ffffff" text-anchor="middle">${escapeHtml(label)}</text>`;
      }).join("");

    return `<svg viewBox="0 0 500 170" class="wb-faraday-particle-svg" role="img" aria-label="Elektronen-Paket-Modell: Silber vs. Kupfer im Verhältnis 2 zu 1">
      <rect x="44" y="6" width="412" height="22" rx="11" fill="var(--primary-soft, #e0f2fe)" stroke="var(--primary, #0284c7)"/>
      <text x="250" y="21" font-size="10.5" font-weight="800" fill="var(--primary, #0369a1)" text-anchor="middle">
        Identisches Elektronen-Paket: 4 e⁻ durchlaufen beide Zellen nacheinander → n ~ 1 / z
      </text>

      <!-- Zelle 1: Ag+ -->
      <rect x="18" y="38" width="206" height="118" rx="10" fill="var(--bg-subtle, #f8fafc)" stroke="var(--border, #cbd5e1)" stroke-width="1.5"/>
      <text x="121" y="57" font-size="11" font-weight="800" fill="currentColor" text-anchor="middle">Zelle 1: Ag⁺ (z = 1)</text>
      <text x="121" y="73" font-size="9.5" font-weight="600" fill="var(--text-muted, #64748b)" text-anchor="middle">4 e⁻ / 1 = 4 Ag-Atome (Ag⁺ + e⁻ → Ag)</text>
      ${drawDots(64, 104, 4, 12, "#94a3b8", "#475569", "Ag")}
      <text x="121" y="143" font-size="10" font-weight="800" fill="var(--primary, #0369a1)" text-anchor="middle">4 Ag (100 % · Faktor 2)</text>

      <!-- Pfeil -->
      <path d="M228 97 H266" stroke="#d97706" stroke-width="2.6"/>
      <polygon points="262,92 271,97 262,102" fill="#d97706"/>
      <text x="247" y="88" font-size="9.5" font-weight="800" fill="#d97706" text-anchor="middle">4 e⁻</text>

      <!-- Zelle 2: Cu2+ -->
      <rect x="276" y="38" width="206" height="118" rx="10" fill="var(--bg-subtle, #f8fafc)" stroke="var(--border, #cbd5e1)" stroke-width="1.5"/>
      <text x="379" y="57" font-size="11" font-weight="800" fill="currentColor" text-anchor="middle">Zelle 2: Cu²⁺ (z = 2)</text>
      <text x="379" y="73" font-size="9.5" font-weight="600" fill="var(--text-muted, #64748b)" text-anchor="middle">4 e⁻ / 2 = 2 Cu-Atome (Cu²⁺ + 2 e⁻ → Cu)</text>
      ${drawDots(360, 104, 2, 13, "#c86432", "#8c3d19", "Cu")}
      <text x="379" y="143" font-size="10" font-weight="800" fill="var(--primary, #0369a1)" text-anchor="middle">2 Cu (50 % · Faktor 1)</text>
    </svg>`;
  }

  const faradayExperiment = {
    id: "faraday-elektrolyse",
    title: "Faraday-Gesetze (Elektrolyse)",
    subtitle: "1. Faraday-Gesetz: Kupferelektrolyse (m ~ I·Δt) & 2. Faraday-Gesetz: Reihenschaltung Ag vs. Cu (n ~ 1/z)",
    category: "Elektrochemie",
    tags: ["#Elektrochemie", "#Elektrolyse", "#Faraday", "#Redox", "#Kupfer", "#Reihenschaltung", "#Stoechiometrie"],
    level: "LF",
    learningPathOrder: 10,
    workspaceMode: "workbench",
    summaryCard: {
      target: "Zusammenhang zwischen Ladung Q = I·Δt, Ionenladungszahl z und abgeschiedener Stoffmenge n bzw. Masse m",
      reagent: "1. Gesetz: Cu-Bleche, CuSO₄ (1 M) + H₂SO₄ (0,5 M) | 2. Gesetz: Reihenschaltung AgNO₃ / CuSO₄",
      positiveSignal: "Anode verliert Masse (Oxidation), Kathode nimmt exakt um m = (M·I·Δt)/(z·F) zu; in Reihe gilt n(Ag) : n(Cu) = 2 : 1"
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
      title: "Teilchenebene: Faraday-Gesetze der Elektrolyse",
      legend: [],
      renderSvg() {
        return "";
      }
    },
    lfSection: {
      title: "LF-Vertiefung: 1. & 2. Faraday-Gesetz, Theorie & Fehleranalyse",
      blocks: [
        {
          heading: "1. Faraday-Gesetz (Ladungs-Stoffumsatz-Beziehung)",
          html: "<p class=\"chem-eq\">Q = I · Δt &nbsp;&nbsp;|&nbsp;&nbsp; n(e⁻) = Q / F &nbsp;&nbsp;|&nbsp;&nbsp; n = (I · Δt) / (z · F) &nbsp;&nbsp;|&nbsp;&nbsp; m = (M · I · Δt) / (z · F)</p><p>Die abgeschiedene Stoffmenge n ist direkt proportional zur geflossenen elektrischen Ladung Q = I · Δt. Für 1 mol Elementarladungen gilt die Faraday-Konstante <strong>F = 96 485 C/mol</strong> (= 96 485 A·s/mol).</p>"
        },
        {
          heading: "2. Faraday-Gesetz (Reihenschaltung AgNO₃ / CuSO₄)",
          html: "<p class=\"chem-eq\">n(Ag) : n(Cu) = z(Cu²⁺) : z(Ag⁺) = 2 : 1 &nbsp;&nbsp;|&nbsp;&nbsp; n₁ · z₁ = n₂ · z₂ = n(e⁻)</p><p>Fließt dieselbe Ladung Q durch beide in Reihe geschalteten Zellen, verhalten sich die Stoffmengen umgekehrt proportional zu den Ionenladungszahlen z (bei Massen gilt m ~ M/z, also scheidet sich ca. 3,4-mal so viel Masse Ag wie Cu ab).</p>"
        },
        {
          heading: "Rolle der Schwefelsäure im Elektrolyten",
          html: "<p>Die verdünnte Schwefelsäure erhöht als starker Elektrolyt die Ionenleitfähigkeit im Becherglas, sodass bereits bei 5 V eine konstante Stromstärke fließt. Cu²⁺-Ionen lassen sich problemlos vor H₃O⁺ abscheiden, da ihr Standardpotenzial deutlich positiver liegt.</p>"
        }
      ]
    }
  };

  function createFaradayWorkbench(ctx) {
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
      mode: saved.mode === "law2" || saved.mode === "calc" ? saved.mode : "law1",
      law1RightView: saved.law1RightView === "particles" ? "particles" : "plot",
      dockTab: saved.dockTab === "lab" || saved.dockTab === "theory" ? saved.dockTab : "protocol",
      law1: {
        step: Number.isFinite(saved.law1?.step) ? saved.law1.step : 0,
        currentA: Number.isFinite(saved.law1?.currentA) ? saved.law1.currentA : REF_RUN.currentA,
        durationS: Number.isFinite(saved.law1?.durationS) ? saved.law1.durationS : 0,
        driedWeighed: Boolean(saved.law1?.driedWeighed),
        running: false
      },
      law2: {
        currentA: Number.isFinite(saved.law2?.currentA) ? saved.law2.currentA : REF_RUN.currentA,
        durationS: Number.isFinite(saved.law2?.durationS) ? saved.law2.durationS : REF_RUN.durationS
      },
      calc: {
        currentA: Number.isFinite(saved.calc?.currentA) ? saved.calc.currentA : REF_RUN.currentA,
        durationS: Number.isFinite(saved.calc?.durationS) ? saved.calc.durationS : REF_RUN.durationS,
        anodeBefore: Number.isFinite(saved.calc?.anodeBefore) ? saved.calc.anodeBefore : REF_RUN.anodeBefore,
        anodeAfter: Number.isFinite(saved.calc?.anodeAfter) ? saved.calc.anodeAfter : REF_RUN.anodeAfter,
        cathodeBefore: Number.isFinite(saved.calc?.cathodeBefore) ? saved.calc.cathodeBefore : REF_RUN.cathodeBefore,
        cathodeAfter: Number.isFinite(saved.calc?.cathodeAfter) ? saved.calc.cathodeAfter : REF_RUN.cathodeAfter
      },
      records1: saved.records1 || {},
      records2: saved.records2 || {}
    };

    let autoCancelled = false;
    let autoRunning = false;
    let activeTimers = [];
    let activeRafs = [];

    function persist() {
      if (!store) return;
      try {
        store.set(STORAGE_KEY, JSON.stringify({
          mode: wb.mode,
          law1RightView: wb.law1RightView,
          dockTab: wb.dockTab,
          law1: {
            step: wb.law1.step,
            currentA: wb.law1.currentA,
            durationS: wb.law1.durationS,
            driedWeighed: wb.law1.driedWeighed
          },
          law2: { ...wb.law2 },
          calc: { ...wb.calc },
          records1: wb.records1,
          records2: wb.records2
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
        const calcField = activeEl.getAttribute("data-calc-field");
        if (action) {
          focusSel = `[data-wb-action="${action}"]${val !== null ? `[data-val="${val}"]` : ""}`;
        } else if (change) {
          focusSel = `[data-wb-change="${change}"]`;
        } else if (calcField) {
          focusSel = `[data-calc-field="${calcField}"]`;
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

    function recordLaw1Measurement(currentA, durationS) {
      const res = computeFirstLaw({ currentA, durationS, speciesId: "Cu" });
      const key = `${res.currentA.toFixed(2)}_${Math.round(res.durationS)}`;
      const before = JSON.stringify(wb.records1);
      wb.records1[key] = {
        key,
        currentA: res.currentA,
        durationS: Math.round(res.durationS),
        Q: res.Q,
        nTheoMmol: res.nDepositMmol,
        mTheoMg: res.mTheoMg,
        deltaMAnodeG: res.deltaMAnodeG,
        deltaMCathodeG: res.deltaMCathodeG,
        mMeasMg: res.deltaMCathodeG * 1000,
        isRefPreset: res.isRefPreset
      };
      return JSON.stringify(wb.records1) !== before;
    }

    function recordLaw2Measurement() {
      const res = computeSecondLaw(wb.law2);
      const key = `${res.currentA.toFixed(2)}_${Math.round(res.durationS)}`;
      const before = JSON.stringify(wb.records2);
      wb.records2[key] = {
        key,
        label: `${fmtDE(res.currentA, 1)} A · ${Math.round(res.durationS)} s`,
        Q: res.Q,
        nElectronsMmol: res.nElectronsMmol,
        agTxt: `${fmtDE(res.entries[0].nMmol, 2)} mmol (${fmtDE(res.entries[0].mMg, 1)} mg)`,
        cuTxt: `${fmtDE(res.entries[1].nMmol, 2)} mmol (${fmtDE(res.entries[1].mMg, 1)} mg)`
      };
      return JSON.stringify(wb.records2) !== before;
    }

    function buildCalcResultsHtml() {
      const ev = computeMeasurementEval(wb.calc);
      const relK = ev.relErrorCathodePct !== null ? `${fmtSignedDE(ev.relErrorCathodePct, 2)} %` : "—";
      const relA = ev.relErrorAnodePct !== null ? `${fmtSignedDE(ev.relErrorAnodePct, 2)} %` : "—";
      return `
        <div class="wb-readout-grid">
          <div class="wb-readout-card"><span class="wb-readout-lbl">1. Ladung Q = I · Δt</span><output class="wb-readout-val">${fmtDE(ev.Q, 1)} C</output></div>
          <div class="wb-readout-card"><span class="wb-readout-lbl">1. Theorie n(Cu)</span><output class="wb-readout-val">${fmtDE(ev.nTheoMmol, 2)} mmol</output></div>
          <div class="wb-readout-card"><span class="wb-readout-lbl">1. Theorie m_theo(Cu)</span><output class="wb-readout-val">${fmtDE(ev.mTheoG, 3)} g</output></div>
        </div>
        <div class="wb-faraday-calc-steps">
          <div class="wb-theory-card">
            <h4>Aufgabe 1 — Theoretische Stoffmenge &amp; Masse (1. Faraday-Gesetz)</h4>
            <p><code>n(Cu) = (I · Δt) / (z · F) = (${fmtDE(ev.currentA, 2)} A · ${Math.round(ev.durationS)} s) / (2 · 96 485 C/mol) = ${fmtDE(ev.nTheoMmol, 2)} mmol</code></p>
            <p><code>m_theo(Cu) = n(Cu) · M(Cu) = ${fmtDE(ev.nTheoMol, 5)} mol · 63,55 g/mol = <strong>${fmtDE(ev.mTheoG, 3)} g</strong> (${fmtDE(ev.mTheoMg, 1)} mg)</code></p>
          </div>
          <div class="wb-theory-card">
            <h4>Aufgabe 2 — Vergleich Messung vs. Theorie</h4>
            <p>Anode (Kupferblech 1): <strong>Δm₁ = ${fmtSignedDE(ev.deltaMAnodeG, 3)} g</strong> · Kathode (Kupferblech 2): <strong>Δm₂ = ${fmtSignedDE(ev.deltaMCathodeG, 3)} g</strong> · Theorie: <strong>${fmtDE(ev.mTheoG, 3)} g</strong>.</p>
          </div>
          <div class="wb-theory-card">
            <h4>Aufgabe 3 — Relative Abweichung</h4>
            <p>Kathode: <code>(Δm₂ − m_theo) / m_theo = <strong>${escapeHtml(relK)}</strong></code> · Anodenbetrag: <code>(|Δm₁| − m_theo) / m_theo = <strong>${escapeHtml(relA)}</strong></code></p>
          </div>
          <div class="wb-theory-card">
            <h4>Aufgabe 4 — Fehlerdiskussion &amp; Diagnose</h4>
            <p>${escapeHtml(ev.diagnosisHint)}</p>
          </div>
        </div>`;
    }

    function writeStageHtml() {
      const modeBar = `<div class="wb-toolbar-row">
        <div class="wb-pill-bar" role="group" aria-label="Faraday-Teilmodul wählen">
          <button type="button" class="wb-pill${wb.mode === "law1" ? " is-active" : ""}" data-wb-action="mode" data-val="law1">1. Faraday-Gesetz (Kupfer)</button>
          <button type="button" class="wb-pill${wb.mode === "law2" ? " is-active" : ""}" data-wb-action="mode" data-val="law2">2. Faraday-Gesetz (Ag vs. Cu)</button>
          <button type="button" class="wb-pill${wb.mode === "calc" ? " is-active" : ""}" data-wb-action="mode" data-val="calc">Auswertung &amp; Rechner</button>
        </div>
      </div>`;

      const renderPrepBtn = (action, stepNum, currentStep, label) => {
        const isDone = currentStep >= stepNum;
        const isNext = currentStep === stepNum - 1;
        const cls = isDone ? "secondary-btn wb-step-done" : (isNext ? "primary-btn" : "ghost-btn");
        const dis = autoRunning || !isNext ? " disabled" : "";
        return `<button type="button" class="${cls} wb-btn-sm" data-wb-action="${action}" data-val="${stepNum}"${dis}>${isDone ? "✓ " : ""}${label}</button>`;
      };

      let bodyHtml = "";

      if (wb.mode === "law1") {
        const l1 = wb.law1;
        const res = computeFirstLaw({ currentA: l1.currentA, durationS: l1.durationS, speciesId: "Cu" });
        const canElectrolyze = !autoRunning && l1.step >= 3;
        const canWeigh = !autoRunning && l1.step >= 3 && l1.durationS > 0 && !l1.driedWeighed;
        const quickReady = l1.step >= 3;
        const records1List = Object.values(wb.records1);

        let statusTone = "warn";
        let statusBadge = `Vorbereitung (${l1.step}/3)`;
        let statusText = "Beginne mit Schritt 1: beide Kupferbleche auf der Feinwaage vorwägen.";
        if (l1.step === 1) {
          statusText = "Kupferbleche vorgewogen (Anode 1,151 g; Kathode 1,292 g). In Schritt 2 Elektrolytlösung einfüllen.";
        } else if (l1.step === 2) {
          statusText = "70 mL CuSO₄ (1 M) + 30 mL H₂SO₄ (0,5 M) im Becherglas. In Schritt 3 Stromkreis (5 V, Sicherheitstrafo) aufbauen.";
        } else if (l1.step === 3 && l1.durationS === 0) {
          statusBadge = "Bereit (5 V DC)";
          statusText = "Stromkreis kontrolliert & geschlossen. Wähle Stromstärke I und starte die Elektrolyse (z. B. 616 s).";
        } else if (l1.durationS > 0 && !l1.driedWeighed) {
          statusBadge = "Elektrolyse gelaufen";
          statusText = `Q = ${fmtDE(res.Q, 1)} C geflossen. Jetzt Schritt 4: Elektroden abspülen, vorsichtig föhnen und nachwägen!`;
        } else if (l1.driedWeighed) {
          statusTone = "ok";
          statusBadge = res.isRefPreset ? "Referenzmessung bestätigt" : "Messung protokolliert";
          statusText = `Anode Δm₁ = ${fmtSignedDE(res.deltaMAnodeG, 3)} g, Kathode Δm₂ = ${fmtSignedDE(res.deltaMCathodeG, 3)} g (Theorie m_theo = ${fmtDE(res.mTheoG, 3)} g).`;
        }

        bodyHtml = `
          <div class="wb-grid">
            <div class="wb-apparatus-panel">
              <div class="wb-stage-box">
                ${renderFirstLawApparatusSvg({
                  step: l1.step,
                  currentA: l1.currentA,
                  durationS: l1.durationS,
                  driedWeighed: l1.driedWeighed,
                  running: l1.running
                })}
                <div class="wb-readout-grid">
                  <div class="wb-readout-card"><span class="wb-readout-lbl">Ladung Q = I · Δt</span><output class="wb-readout-val">${fmtDE(res.Q, 1)} C</output></div>
                  <div class="wb-readout-card"><span class="wb-readout-lbl">Elektronen n(e⁻)</span><output class="wb-readout-val">${fmtDE(res.nElectronsMmol, 2)} mmol</output></div>
                  <div class="wb-readout-card"><span class="wb-readout-lbl">Theorie Cu-Masse</span><output class="wb-readout-val">${fmtDE(res.mTheoMg, 1)} mg</output></div>
                </div>
                <p class="wb-status-box" data-tone="${statusTone}" aria-live="polite"><strong>${escapeHtml(statusBadge)}:</strong> ${escapeHtml(statusText)}</p>
              </div>
            </div>

            <div class="wb-controls-stack">
              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>1. Vorbereitung</span>
                  <button type="button" class="${quickReady ? "secondary-btn wb-step-done" : "ghost-btn is-toggled"} wb-btn-sm" data-wb-action="1-quickstart"${autoRunning || quickReady ? " disabled" : ""}>${quickReady ? "✓ Startbereit" : "⚡ Direkt startbereit"}</button>
                </div>
                <div class="wb-btn-row">
                  ${renderPrepBtn("1-prep", 1, l1.step, "1. Vorwägen")}
                  ${renderPrepBtn("1-prep", 2, l1.step, "2. 70 mL CuSO₄ + 30 mL H₂SO₄")}
                  ${renderPrepBtn("1-prep", 3, l1.step, "3. Stromkreis (5 V)")}
                </div>
              </div>

              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>2. Elektrolyse steuern &amp; Nachwägen</span>
                  ${l1.step < 3 ? '<span class="wb-lock-hint">Erst Vorbereitung 1–3 oder ⚡ Direkt startbereit</span>' : ""}
                </div>
                <div class="wb-btn-row" role="group" aria-label="Stromstärke wählen">
                  ${[0.4, 0.8, 1.2, 1.6].map((amp) => {
                    const active = Math.abs(l1.currentA - amp) < 1e-6;
                    return `<button type="button" class="${active ? "primary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="1-current" data-val="${amp}"${autoRunning ? " disabled" : ""}>${fmtDE(amp, 1)} A</button>`;
                  }).join("")}
                </div>
                <div class="wb-btn-row">
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="1-add-time" data-val="100"${!canElectrolyze ? " disabled" : ""}>+100 s</button>
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="1-add-time" data-val="300"${!canElectrolyze ? " disabled" : ""}>+300 s</button>
                  <button type="button" class="secondary-btn wb-btn-sm" data-wb-action="1-ref"${!canElectrolyze ? " disabled" : ""}>Standardlauf (616 s)</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="1-timelapse"${!canElectrolyze ? " disabled" : ""}>▶ Zeitraffer</button>
                </div>
                <div class="wb-btn-row">
                  <button type="button" class="${l1.driedWeighed ? "secondary-btn wb-step-done" : (canWeigh ? "primary-btn" : "ghost-btn")} wb-btn-sm" data-wb-action="1-weigh"${!canWeigh ? " disabled" : ""}>${l1.driedWeighed ? "✓ Geföhnt & gewogen" : "4. Abspülen, Föhnen & Nachwägen"}</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="1-reset"${autoRunning || (l1.step === 0 && l1.durationS === 0) ? " disabled" : ""}>↺ Reset</button>
                </div>
              </div>

              <div class="wb-ctrl-card">
                <div class="wb-subtoolbar">
                  <span class="wb-sub-title">${wb.law1RightView === "particles" ? "Teilchenebene (Cu²⁺ / e⁻)" : "Auswertung: Δm(Cu) gegen Q = I · Δt"}</span>
                  <div class="wb-btn-row">
                    <button type="button" class="ghost-btn wb-btn-sm${wb.law1RightView === "plot" ? " is-toggled" : ""}" data-wb-action="1-view" data-val="plot">Δm(Q)-Diagramm</button>
                    <button type="button" class="ghost-btn wb-btn-sm${wb.law1RightView === "particles" ? " is-toggled" : ""}" data-wb-action="1-view" data-val="particles">Teilchenebene</button>
                    ${wb.law1RightView === "plot" ? `<button type="button" class="ghost-btn wb-btn-sm" data-wb-action="1-fill-series">Messreihe (0,4–1,6 A) füllen</button>` : ""}
                  </div>
                </div>
                <div class="wb-stage-box">
                  ${wb.law1RightView === "particles"
                    ? renderFirstLawParticleSvg({ step: l1.step, durationS: l1.durationS })
                    : renderProportionalityPlotSvg(records1List)}
                </div>
              </div>
            </div>
          </div>`;
      } else if (wb.mode === "law2") {
        const l2 = wb.law2;
        const res2 = computeSecondLaw(l2);
        const maxN = Math.max(1e-9, ...res2.entries.map((e) => e.nMmol));
        const maxM = Math.max(1e-9, ...res2.entries.map((e) => e.mMg));

        bodyHtml = `
          <div class="wb-grid">
            <div class="wb-apparatus-panel">
              <div class="wb-stage-box">
                ${renderSecondLawSeriesSvg(l2)}
              </div>
              <div class="wb-faraday-ratio-banner">
                <strong>2. Faraday-Gesetz (Reihenschaltung):</strong> ${escapeHtml(res2.ratioText)}
              </div>
              <div class="wb-stage-box">
                ${renderSecondLawParticleSvg()}
              </div>
            </div>

            <div class="wb-controls-stack">
              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head"><span>1. Gemeinsame Ladung Q = I · Δt steuern</span></div>
                <div class="wb-btn-row" role="group" aria-label="Stromstärke wählen">
                  ${[0.4, 0.8, 1.2].map((amp) => {
                    const active = Math.abs(l2.currentA - amp) < 1e-6;
                    return `<button type="button" class="${active ? "primary-btn" : "ghost-btn"} wb-btn-sm" data-wb-action="2-current" data-val="${amp}">${fmtDE(amp, 1)} A</button>`;
                  }).join("")}
                </div>
                <div class="wb-btn-row">
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="2-add-time" data-val="150">+150 s</button>
                  <button type="button" class="primary-btn wb-btn-sm" data-wb-action="2-add-time" data-val="300">+300 s</button>
                  <button type="button" class="secondary-btn wb-btn-sm" data-wb-action="2-ref">616 s (Standard)</button>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="2-reset">↺ Reset</button>
                </div>
                <div class="wb-btn-row">
                  <button type="button" class="secondary-btn wb-btn-sm" data-wb-action="2-record"${res2.Q <= 0 ? " disabled" : ""}>＋ Reihenmessung ins Protokoll</button>
                </div>
              </div>

              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>2. Vergleich: Stoffmenge n (2 : 1) &amp; Masse m (3,4 : 1)</span>
                  <span class="wb-lock-hint">Invariante: n · z = ${fmtDE(res2.nElectronsMmol, 2)} mmol e⁻</span>
                </div>
                <div class="wb-meter-list">
                  ${res2.entries.map((entry) => {
                    const pctN = Math.round((entry.nMmol / maxN) * 100);
                    return `<div class="wb-meter-row">
                      <span><strong>${escapeHtml(entry.id)}</strong> (z = ${entry.z}) · n</span>
                      <div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctN}%;background:${entry.dark}"></div></div>
                      <span>${fmtDE(entry.nMmol, 2)} mmol</span>
                    </div>`;
                  }).join("")}
                </div>
                <div class="wb-meter-list">
                  ${res2.entries.map((entry) => {
                    const pctM = Math.round((entry.mMg / maxM) * 100);
                    return `<div class="wb-meter-row">
                      <span><strong>${escapeHtml(entry.id)}</strong> · Masse m</span>
                      <div class="wb-meter-track"><div class="wb-meter-fill" style="inline-size:${pctM}%;background:${entry.color}"></div></div>
                      <span>${fmtDE(entry.mMg, 1)} mg</span>
                    </div>`;
                  }).join("")}
                </div>
                <p class="wb-status-box" data-tone="ok">${escapeHtml(res2.insightText)}</p>
              </div>
            </div>
          </div>`;
      } else {
        const c = wb.calc;
        bodyHtml = `
          <div class="wb-grid">
            <div class="wb-controls-stack">
              <div class="wb-ctrl-card">
                <div class="wb-ctrl-head">
                  <span>Messwerte eingeben</span>
                  <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="calc-ref">Beispielwerte laden</button>
                </div>
                <div class="wb-faraday-calc-grid">
                  <label class="calo-field">
                    <span>Stromstärke I [A]</span>
                    <input id="wb-calc-i" type="number" step="0.01" min="0" data-calc-field="currentA" value="${escapeHtml(c.currentA)}">
                  </label>
                  <label class="calo-field">
                    <span>Zeitdauer Δt [s]</span>
                    <input id="wb-calc-t" type="number" step="1" min="0" data-calc-field="durationS" value="${escapeHtml(c.durationS)}">
                  </label>
                  <label class="calo-field">
                    <span>Anode m_vorher [g]</span>
                    <input id="wb-calc-a0" type="number" step="0.001" data-calc-field="anodeBefore" value="${escapeHtml(c.anodeBefore)}">
                  </label>
                  <label class="calo-field">
                    <span>Anode m_nachher [g]</span>
                    <input id="wb-calc-a1" type="number" step="0.001" data-calc-field="anodeAfter" value="${escapeHtml(c.anodeAfter)}">
                  </label>
                  <label class="calo-field">
                    <span>Kathode m_vorher [g]</span>
                    <input id="wb-calc-c0" type="number" step="0.001" data-calc-field="cathodeBefore" value="${escapeHtml(c.cathodeBefore)}">
                  </label>
                  <label class="calo-field">
                    <span>Kathode m_nachher [g]</span>
                    <input id="wb-calc-c1" type="number" step="0.001" data-calc-field="cathodeAfter" value="${escapeHtml(c.cathodeAfter)}">
                  </label>
                </div>
              </div>
            </div>

            <div id="wb-faraday-calc-results" class="wb-controls-stack">
              ${buildCalcResultsHtml()}
            </div>
          </div>`;
      }

      stageEl.innerHTML = `
        <header class="wb-header">
          <div>
            <h2>${escapeHtml(faradayExperiment.title)}</h2>
            <p class="subtitle">${escapeHtml(faradayExperiment.subtitle)}</p>
          </div>
          <span class="badge-pill">${escapeHtml(faradayExperiment.level)}</span>
        </header>
        ${modeBar}
        ${bodyHtml}
      `;
    }

    function writeDockHtml() {
      const rec1List = Object.values(wb.records1);
      const rec2List = Object.values(wb.records2);
      const totalRecs = rec1List.length + rec2List.length;

      const rows1Html = rec1List.map((r) => `<tr>
        <td>${fmtDE(r.currentA, 1)} A · ${r.durationS} s</td>
        <td><strong>${fmtDE(r.Q, 1)} C</strong></td>
        <td>${fmtDE(r.nTheoMmol, 2)} mmol</td>
        <td>${fmtDE(r.mTheoMg, 1)} mg</td>
        <td>${fmtSignedDE(r.deltaMCathodeG, 3)} g</td>
      </tr>`).join("");

      const rows2Html = rec2List.map((r) => `<tr>
        <td>${escapeHtml(r.label)}</td>
        <td><strong>${fmtDE(r.Q, 1)} C</strong></td>
        <td>${escapeHtml(r.agTxt)}</td>
        <td>${escapeHtml(r.cuTxt)}</td>
      </tr>`).join("");

      const lfBlocksHtml = faradayExperiment.lfSection.blocks
        .map((b) => `<div class="lf-block"><h4>${escapeHtml(b.heading)}</h4>${b.html}</div>`)
        .join("");

      dockEl.innerHTML = `
        <div class="theory-tablist" role="tablist" focusgroup="tablist nomemory" aria-label="Wissens-Dock Faraday-Gesetze">
          <button type="button" id="wb-far-tab-protocol" class="theory-tab" role="tab" aria-selected="${wb.dockTab === "protocol"}" tabindex="${wb.dockTab === "protocol" ? "0" : "-1"}" data-wb-dock="protocol">Messprotokoll (${totalRecs})</button>
          <button type="button" id="wb-far-tab-lab" class="theory-tab" role="tab" aria-selected="${wb.dockTab === "lab"}" tabindex="${wb.dockTab === "lab" ? "0" : "-1"}" data-wb-dock="lab">Labor &amp; Sicherheit</button>
          <button type="button" id="wb-far-tab-theory" class="theory-tab theory-tab-lf" role="tab" aria-selected="${wb.dockTab === "theory"}" tabindex="${wb.dockTab === "theory" ? "0" : "-1"}" data-wb-dock="theory"><span class="lf-tab-dot" aria-hidden="true"></span>Theorie &amp; Bildungsplan</button>
        </div>
        <div class="theory-tab-panels">
          <div id="wb-far-panel-protocol" role="tabpanel" aria-labelledby="wb-far-tab-protocol" data-wb-panel="protocol" ${wb.dockTab === "protocol" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <h4>1. Faraday-Gesetz (Kupferelektrolyse)</h4>
              <div class="wb-table-scroll">
                <table class="wb-protocol-table">
                  <thead><tr><th>Ansatz (I · Δt)</th><th>Ladung Q</th><th>n_theo(Cu)</th><th>m_theo(Cu)</th><th>Δm₂ Kathode</th></tr></thead>
                  <tbody>${rows1Html || `<tr><td colspan="5" class="wb-muted">Elektrolyse durchführen und „4. Abspülen, Föhnen &amp; Nachwägen“ klicken.</td></tr>`}</tbody>
                </table>
              </div>
              <h4>2. Faraday-Gesetz (Reihenschaltung Ag vs. Cu)</h4>
              <div class="wb-table-scroll">
                <table class="wb-protocol-table">
                  <thead><tr><th>Ansatz (I · Δt)</th><th>Ladung Q</th><th>Zelle 1: Ag (z = 1)</th><th>Zelle 2: Cu (z = 2)</th></tr></thead>
                  <tbody>${rows2Html || `<tr><td colspan="4" class="wb-muted">In Modus 2 „＋ Reihenmessung ins Protokoll“ wählen.</td></tr>`}</tbody>
                </table>
              </div>
              <div class="wb-btn-row">
                <button type="button" class="ghost-btn wb-btn-sm" data-wb-action="clear-records">Protokoll zurücksetzen</button>
              </div>
            </div>
          </div>

          <div id="wb-far-panel-lab" role="tabpanel" aria-labelledby="wb-far-tab-lab" data-wb-panel="lab" ${wb.dockTab === "lab" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="summary-card">
                <div class="summary-row"><span class="summary-key">Materialien:</span><span>Becherglas (100 mL), Gleichspannungsquelle (5 V), Kabel, Krokodilklemmen, Amperemeter, Uhr, Föhn, Feinwaage</span></div>
                <div class="summary-row"><span class="summary-key">Chemikalien:</span><span>2 Kupferbleche, Kupfersulfat-Lösung c(CuSO₄) = 1 mol/L (70 mL), Schwefelsäure-Lösung c(H₂SO₄) = 0,5 mol/L (30 mL)</span></div>
                <div class="summary-row"><span class="summary-key">Signal:</span><span>${escapeHtml(faradayExperiment.summaryCard.positiveSignal)}</span></div>
              </div>
              <details class="lab-procedure-box" open>
                <summary><span class="lab-proc-badge">Labor</span> Durchführung, Praxishinweise &amp; Sicherheit</summary>
                <div class="lab-procedure-content">
                  <div class="lab-proc-section">
                    <span class="lab-proc-heading">Schrittfolge (1. Faraday-Gesetz)</span>
                    <ol>
                      <li>Masse beider Kupferbleche mit der Feinwaage bestimmen und notieren.</li>
                      <li>Elektrolyseapparatur mit Amperemeter und beiden Kupferblechen aufbauen.</li>
                      <li>70 mL CuSO₄-Lösung (1 mol/L) und 30 mL H₂SO₄-Lösung (0,5 mol/L) ins 100 mL Becherglas geben.</li>
                      <li>Gleichspannung von 5 V anlegen, Stromstärke I am Amperemeter ablesen und nach ca. 600 s exakte Zeitdauer Δt notieren.</li>
                      <li>Elektroden abspülen, mit einem Föhn vorsichtig komplett trocknen (<strong>nicht</strong> mit Papier oder Handtüchern trockenreiben!) und erneut wiegen.</li>
                    </ol>
                  </div>
                  <div class="lab-proc-section lab-proc-tips">
                    <span class="lab-proc-heading">Sicherheit beim Experimentieren mit elektrischem Strom</span>
                    <ul>
                      <li>Aufbau des Stromkreises nur bei ausgeschalteter Spannungsquelle, die zudem vom Netz getrennt ist (Stecker muss gezogen sein!).</li>
                      <li>Spannungsquelle verwenden, die einen Sicherheitstrenntransformator besitzt.</li>
                      <li>Einschalten der Gleichspannungsquelle und Durchführung des Versuchs erst nach Kontrolle durch die Lehrkraft!</li>
                    </ul>
                  </div>
                  <p class="lab-proc-safety"><strong>Entsorgung:</strong> Die kupferionenhaltige Elektrolytflüssigkeit (sowie Ag⁺-Lösung aus der Reihenschaltung) in den Behälter für Schwermetallsalzlösungen geben.</p>
                </div>
              </details>
            </div>
          </div>

          <div id="wb-far-panel-theory" role="tabpanel" aria-labelledby="wb-far-tab-theory" data-wb-panel="theory" ${wb.dockTab === "theory" ? 'tabindex="0"' : 'hidden="until-found"'}>
            <div class="theory-tab-inner">
              <div class="wb-theory-card">
                <h4>Elektrolysezelle vs. Galvanische Zelle (Bildungsplan BW)</h4>
                <ul>
                  <li><strong>Anode = Oxidation (+ Pol bei Elektrolyse):</strong> <code>Cu(s) → Cu²⁺(aq) + 2 e⁻</code> (Masse nimmt ab).</li>
                  <li><strong>Kathode = Reduktion (− Pol bei Elektrolyse):</strong> <code>Cu²⁺(aq) + 2 e⁻ → Cu(s)</code> (Masse nimmt zu).</li>
                  <li><strong>Bildungsplan 3.4.7 Elektrochemie (7):</strong> Prozesse in galvanischen Zellen und Elektrolysezellen darstellen und vergleichen; <strong>PBK 2.1 (7)/(8)</strong> &amp; <strong>2.2 (4)</strong>.</li>
                </ul>
              </div>
              <details class="lf-box" open>
                <summary><span class="lf-badge">LF</span> ${escapeHtml(faradayExperiment.lfSection.title)}</summary>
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

    async function runTimelapse1() {
      if (autoRunning || wb.law1.step < 3) return;
      autoRunning = true;
      wb.law1.running = true;
      wb.law1.driedWeighed = false;
      const targetT = REF_RUN.durationS;
      const checkpoints = [150, 300, 450, targetT];
      for (const tVal of checkpoints) {
        if (autoCancelled) break;
        wb.law1.durationS = tVal;
        renderStage();
        if (tVal < targetT) await sleep(320);
      }
      autoRunning = false;
      wb.law1.running = false;
      if (!autoCancelled) {
        persist();
        renderStage();
      }
    }

    function onStageClick(event) {
      const btn = event.target && event.target.closest && event.target.closest("[data-wb-action]");
      if (!btn || btn.disabled) return;
      const act = btn.getAttribute("data-wb-action");
      const val = btn.getAttribute("data-val");

      switch (act) {
        case "mode":
          if (autoRunning) return;
          wb.mode = val === "law2" || val === "calc" ? val : "law1";
          persist();
          renderStage();
          break;

        case "1-prep":
          wb.law1.step = Number(val);
          persist();
          renderStage();
          break;

        case "1-quickstart":
          wb.law1.step = 3;
          persist();
          renderStage();
          break;

        case "1-current":
          if (autoRunning) return;
          wb.law1.currentA = Number(val);
          wb.law1.driedWeighed = false;
          persist();
          renderStage();
          break;

        case "1-add-time":
          if (autoRunning || wb.law1.step < 3) return;
          wb.law1.durationS = Math.min(3600, Math.round(wb.law1.durationS + Number(val)));
          wb.law1.driedWeighed = false;
          persist();
          renderStage();
          break;

        case "1-ref":
          if (autoRunning || wb.law1.step < 3) return;
          wb.law1.currentA = REF_RUN.currentA;
          wb.law1.durationS = REF_RUN.durationS;
          wb.law1.driedWeighed = false;
          persist();
          renderStage();
          break;

        case "1-timelapse":
          runTimelapse1();
          break;

        case "1-weigh": {
          if (autoRunning || wb.law1.step < 3 || wb.law1.durationS <= 0) return;
          wb.law1.driedWeighed = true;
          const recChanged = recordLaw1Measurement(wb.law1.currentA, wb.law1.durationS);
          persist();
          if (recChanged) renderAll();
          else renderStage();
          break;
        }

        case "1-fill-series": {
          let changed = false;
          for (const amp of [0.4, 0.8, 1.2, 1.6]) {
            if (recordLaw1Measurement(amp, REF_RUN.durationS)) changed = true;
          }
          persist();
          if (changed) renderAll();
          else renderStage();
          break;
        }

        case "1-view":
          wb.law1RightView = val === "particles" ? "particles" : "plot";
          persist();
          renderStage();
          break;

        case "1-reset":
          if (autoRunning) return;
          wb.law1 = {
            step: 0,
            currentA: REF_RUN.currentA,
            durationS: 0,
            driedWeighed: false,
            running: false
          };
          persist();
          renderStage();
          break;

        case "2-current":
          wb.law2.currentA = Number(val);
          persist();
          renderStage();
          break;

        case "2-add-time":
          wb.law2.durationS = Math.min(3600, Math.round(wb.law2.durationS + Number(val)));
          persist();
          renderStage();
          break;

        case "2-ref":
          wb.law2.currentA = REF_RUN.currentA;
          wb.law2.durationS = REF_RUN.durationS;
          persist();
          renderStage();
          break;

        case "2-reset":
          wb.law2.durationS = 0;
          persist();
          renderStage();
          break;

        case "2-record": {
          if (wb.law2.currentA * wb.law2.durationS <= 0) return;
          const changed = recordLaw2Measurement();
          persist();
          if (changed) renderDock();
          break;
        }

        case "calc-ref":
          wb.calc = {
            currentA: REF_RUN.currentA,
            durationS: REF_RUN.durationS,
            anodeBefore: REF_RUN.anodeBefore,
            anodeAfter: REF_RUN.anodeAfter,
            cathodeBefore: REF_RUN.cathodeBefore,
            cathodeAfter: REF_RUN.cathodeAfter
          };
          persist();
          renderStage();
          break;

        default:
          break;
      }
    }

    function onStageInput(event) {
      const inp = event.target && event.target.closest && event.target.closest("[data-calc-field]");
      if (!inp) return;
      const field = inp.getAttribute("data-calc-field");
      if (!Object.prototype.hasOwnProperty.call(wb.calc, field)) return;
      const parsed = Number(String(inp.value).replace(",", "."));
      wb.calc[field] = Number.isFinite(parsed) ? parsed : 0;
      persist();
      const resBox = stageEl.querySelector ? stageEl.querySelector("#wb-faraday-calc-results") : null;
      if (resBox) {
        resBox.innerHTML = buildCalcResultsHtml();
      }
    }

    function onDockClick(event) {
      const tab = event.target && event.target.closest && event.target.closest("[data-wb-dock]");
      if (tab) {
        wb.dockTab = tab.getAttribute("data-wb-dock");
        persist();
        syncDockTabs();
        return;
      }
      const actBtn = event.target && event.target.closest && event.target.closest("[data-wb-action='clear-records']");
      if (actBtn) {
        wb.records1 = {};
        wb.records2 = {};
        persist();
        renderAll();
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
      persist();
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
      persist();
      syncDockTabs();
    }

    if (typeof stageEl.addEventListener === "function") {
      stageEl.addEventListener("click", onStageClick);
      stageEl.addEventListener("input", onStageInput);
    }
    if (typeof dockEl.addEventListener === "function") {
      dockEl.addEventListener("click", onDockClick);
      dockEl.addEventListener("keydown", onDockKeydown);
      dockEl.addEventListener("beforematch", onDockBeforeMatch);
    }

    renderAll();

    return {
      onLfChange() {
        // Faraday-Gesetze is LF-only; parent controller switches away when LF becomes false
      },
      onThemeChange() {},
      destroy() {
        autoCancelled = true;
        autoRunning = false;
        clearTimers();
        if (typeof stageEl.removeEventListener === "function") {
          stageEl.removeEventListener("click", onStageClick);
          stageEl.removeEventListener("input", onStageInput);
        }
        if (typeof dockEl.removeEventListener === "function") {
          dockEl.removeEventListener("click", onDockClick);
          dockEl.removeEventListener("keydown", onDockKeydown);
          dockEl.removeEventListener("beforematch", onDockBeforeMatch);
        }
      },
      getInternalState() {
        return {
          mode: wb.mode,
          law1RightView: wb.law1RightView,
          dockTab: wb.dockTab,
          law1: { ...wb.law1 },
          law2: { ...wb.law2 },
          calc: { ...wb.calc },
          record1Count: Object.keys(wb.records1).length,
          record2Count: Object.keys(wb.records2).length,
          recordCount: Object.keys(wb.records1).length + Object.keys(wb.records2).length
        };
      }
    };
  }

  const db = ensureDatabase(root);
  registerExperiment(db, faradayExperiment);

  root.FARADAY_TOOL = {
    FARADAY_CONST,
    REF_RUN,
    SPECIES,
    computeFirstLaw,
    computeMeasurementEval,
    computeSecondLaw,
    renderFirstLawApparatusSvg,
    renderFirstLawParticleSvg,
    renderProportionalityPlotSvg,
    renderSecondLawSeriesSvg,
    renderSecondLawParticleSvg
  };

  root.WORKBENCH_MODULES = root.WORKBENCH_MODULES || {};
  root.WORKBENCH_MODULES["faraday-elektrolyse"] = {
    mount: createFaradayWorkbench
  };
})(typeof window !== "undefined" ? window : globalThis);
