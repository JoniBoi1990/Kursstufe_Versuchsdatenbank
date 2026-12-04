(function (root) {
  "use strict";

  function ensureDatabase(target) {
    const db = (target.VERSUCHS_DATENBANK = target.VERSUCHS_DATENBANK || {
      categories: [],
      learningPaths: [],
      experiments: []
    });
    if (!db.categories.includes("Kohlenhydrate")) db.categories.push("Kohlenhydrate");
    if (!db.categories.includes("Proteine")) db.categories.push("Proteine");
    if (!db.categories.includes("Energetik")) db.categories.push("Energetik");

    if (!db.learningPaths.some((p) => p.id === "naturstoffe-nachweise")) {
      db.learningPaths.push({
        id: "naturstoffe-nachweise",
        title: "Nachweisreaktionen: Kohlenhydrate & Proteine",
        experimentIds: [
          "god-test",
          "benedict-probe",
          "tollens-probe",
          "iod-probe",
          "ninhydrin-nachweis",
          "biuret-probe",
          "kalorimetrie"
        ]
      });
    } else {
      const lp = db.learningPaths[0];
      if (Array.isArray(lp.experimentIds) && !lp.experimentIds.includes("kalorimetrie")) {
        lp.experimentIds.push("kalorimetrie");
      }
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

  function escapeSvgText(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function generateMusterCsv() {
    const lines = ["Zeit_s;Temperatur_C;Phase"];
    const total = 30;
    for (let i = 0; i < total; i++) {
      const t = (1740 * i) / (total - 1);
      const temp = 21.2 + ((25.2 - 21.2) * i) / (total - 1);
      const phase = i < 10 ? "Vorperiode" : i < 15 ? "Hauptperiode" : "Nachperiode";
      lines.push(`${Math.round(t * 100) / 100};${temp.toFixed(4)};${phase}`);
    }
    return lines.join("\n");
  }

  function generateDemoCsv() {
    const times = [
      0, 15, 30, 45, 60, 75, 90, 105, 120, 135,
      150, 165, 180, 195, 210, 225, 240,
      255, 270, 285, 300, 315, 330, 345, 360, 375, 390
    ];
    const temps = [
      21.20, 21.19, 21.18, 21.17, 21.16, 21.15, 21.14, 21.13, 21.12, 21.11,
      21.45, 22.80, 24.60, 25.85, 26.35, 26.55, 26.62,
      26.60, 26.56, 26.52, 26.48, 26.44, 26.40, 26.36, 26.32, 26.28, 26.24
    ];
    const lines = ["Zeit_s;Temperatur_C;Phase"];
    for (let i = 0; i < times.length; i++) {
      const phase = i < 10 ? "Vorperiode" : i < 17 ? "Hauptperiode" : "Nachperiode";
      lines.push(`${times[i]};${temps[i].toFixed(2)};${phase}`);
    }
    return lines.join("\n");
  }

  function decodeCsvBytes(arrayBuffer) {
    if (typeof TextDecoder !== "function") {
      throw new Error("TextDecoder wird in dieser Umgebung nicht unterstützt.");
    }
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(arrayBuffer);
    } catch {
      return new TextDecoder("iso-8859-1").decode(arrayBuffer);
    }
  }

  function detectDelimiter(headerLine) {
    const candidates = [";", ",", "\t"];
    let best = ";";
    let bestCount = -1;
    for (const delim of candidates) {
      const count = headerLine.split(delim).length - 1;
      if (count > bestCount) {
        bestCount = count;
        best = delim;
      }
    }
    return bestCount > 0 ? best : ";";
  }

  function splitCsvRow(line, delimiter) {
    const out = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  }

  function parseNumericValue(rawVal, delimiter) {
    let s = String(rawVal ?? "").trim();
    if (!s) return NaN;
    if ((delimiter === ";" || delimiter === "\t") && s.includes(",")) {
      if (s.includes(".")) {
        s = s.replace(/\./g, "").replace(",", ".");
      } else {
        s = s.replace(",", ".");
      }
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function normalizePhaseName(rawPhase) {
    const val = String(rawPhase ?? "").trim();
    const low = val.toLowerCase();
    if (low === "vorperiode" || low === "vor") return "Vorperiode";
    if (low === "hauptperiode" || low === "haupt") return "Hauptperiode";
    if (low === "nachperiode" || low === "nach") return "Nachperiode";
    return val;
  }

  function parseUploadedCsv(rawText) {
    const text = String(rawText ?? "").replace(/^\ufeff/, "");
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new Error("CSV-Datei enthält zu wenige Zeilen.");
    }

    let headerLineIdx = lines.findIndex((line) => {
      const low = line.toLowerCase();
      return (low.includes("time") && low.includes("temp")) || (low.includes("zeit_s") && low.includes("temperatur_c"));
    });
    if (headerLineIdx < 0) headerLineIdx = 0;

    const headerLine = lines[headerLineIdx];
    const delimiter = detectDelimiter(headerLine);
    const headers = splitCsvRow(headerLine, delimiter).map((c) => c.replace(/\ufeff/g, "").trim());
    const colsLower = headers.map((c) => c.toLowerCase());

    const hasTime = colsLower.some((c) => c.includes("time") && c.includes("(s"));
    const hasTemp = colsLower.some((c) => c.includes("temp"));
    const hasStandard = colsLower.includes("zeit_s") && colsLower.includes("temperatur_c");

    let timeColIdx = -1;
    let tempColIdx = -1;
    let phaseColIdx = -1;
    let infoText = "";

    if (hasTime && hasTemp && !hasStandard) {
      // SparkVue export: drop first column (date/timestamp), map remaining cols 0->Zeit_s, 1->Temperatur_C
      if (headers.length < 3) {
        throw new Error("Zu wenige Spalten nach Format-Erkennung.");
      }
      timeColIdx = 1;
      tempColIdx = 2;
      phaseColIdx = colsLower.findIndex((c, idx) => idx > 0 && c.includes("phase"));
      infoText = "CSV erkannt: Temperaturmessungsformat (Datumsspalte ignoriert).";
    } else if (hasStandard) {
      timeColIdx = colsLower.indexOf("zeit_s");
      tempColIdx = colsLower.indexOf("temperatur_c");
      phaseColIdx = colsLower.findIndex((c) => c.includes("phase"));
      infoText = "CSV erkannt: Kalorimetrieformat (Standard).";
    } else {
      throw new Error("Unbekanntes Format. Bitte Spaltennamen prüfen.");
    }

    if (timeColIdx < 0 || tempColIdx < 0) {
      throw new Error("Benötigte Spalten 'Zeit_s' und 'Temperatur_C' fehlen.");
    }

    const rows = [];
    for (let i = headerLineIdx + 1; i < lines.length; i++) {
      const cells = splitCsvRow(lines[i], delimiter);
      const tVal = parseNumericValue(cells[timeColIdx], delimiter);
      const tempVal = parseNumericValue(cells[tempColIdx], delimiter);
      if (!Number.isFinite(tVal) || !Number.isFinite(tempVal)) continue;

      const row = { Zeit_s: tVal, Temperatur_C: tempVal };
      if (phaseColIdx >= 0 && cells[phaseColIdx] !== undefined && String(cells[phaseColIdx]).trim() !== "") {
        row.Phase = normalizePhaseName(cells[phaseColIdx]);
      }
      rows.push(row);
    }

    if (rows.length === 0) {
      throw new Error("Nach dem Einlesen sind keine gültigen Messpunkte vorhanden.");
    }

    const hasPhaseColumn = phaseColIdx >= 0 && rows.some((r) => Boolean(r.Phase));
    return { rows, hasPhaseColumn, infoText };
  }

  function applyManualPhases(rows, vorperiodeEnd, hauptperiodeEnd) {
    const vEnd = Math.max(1, Math.floor(Number(vorperiodeEnd) || 1));
    const hEnd = Math.max(vEnd + 1, Math.floor(Number(hauptperiodeEnd) || vEnd + 1));
    return (rows || []).map((row, idx) => ({
      Zeit_s: row.Zeit_s,
      Temperatur_C: row.Temperatur_C,
      Phase: idx < vEnd ? "Vorperiode" : idx < hEnd ? "Hauptperiode" : "Nachperiode"
    }));
  }

  function linregress(xs, ys) {
    const n = xs.length;
    if (n < 2 || n !== ys.length) {
      throw new Error("Lineare Regression benötigt mindestens 2 Punkte.");
    }
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < n; i++) {
      sumX += xs[i];
      sumY += ys[i];
    }
    const meanX = sumX / n;
    const meanY = sumY / n;

    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - meanX;
      num += dx * (ys[i] - meanY);
      den += dx * dx;
    }
    const slope = den === 0 ? 0 : num / den;
    const intercept = meanY - slope * meanX;
    return { slope, intercept };
  }

  function trapz(ys, xs) {
    if (!Array.isArray(xs) || xs.length < 2 || xs.length !== ys.length) {
      return 0;
    }
    let area = 0;
    for (let i = 0; i < xs.length - 1; i++) {
      area += 0.5 * (ys[i] + ys[i + 1]) * (xs[i + 1] - xs[i]);
    }
    return area;
  }

  function calculateCalorimetry(rows, params) {
    const safeParams = params || {};
    const cKal = Number(safeParams.cKal);
    const mLoesung = Number(safeParams.mLoesung);
    const cLoesung = Number(safeParams.cLoesung);
    const nStoff = Number(safeParams.nStoff);

    if (![cKal, mLoesung, cLoesung].every(Number.isFinite)) {
      throw new Error("Ungültige Kalorimeter- oder Lösungsparameter.");
    }

    const pre = (rows || []).filter((r) => r.Phase === "Vorperiode");
    const post = (rows || []).filter((r) => r.Phase === "Nachperiode");
    const main = (rows || []).filter((r) => r.Phase === "Hauptperiode");

    if (pre.length < 2 || post.length < 2) {
      throw new Error("Vor- und Nachperiode benötigen jeweils mindestens 2 Messpunkte.");
    }
    if (main.length < 2) {
      throw new Error("Die Hauptperiode benötigt mindestens 2 Messpunkte.");
    }

    const preReg = linregress(
      pre.map((r) => r.Zeit_s),
      pre.map((r) => r.Temperatur_C)
    );
    const postReg = linregress(
      post.map((r) => r.Zeit_s),
      post.map((r) => r.Temperatur_C)
    );

    const tPre = (t) => preReg.intercept + preReg.slope * t;
    const tPost = (t) => postReg.intercept + postReg.slope * t;

    let bestIdx = 0;
    let bestDiff = Infinity;
    let bestArea1 = 0;
    let bestArea2 = 0;

    for (let i = 0; i < main.length; i++) {
      const tSplit = main[i].Zeit_s;
      const left = main.filter((r) => r.Zeit_s <= tSplit);
      const right = main.filter((r) => r.Zeit_s >= tSplit);

      const area1 = trapz(
        left.map((r) => tPre(r.Zeit_s) - r.Temperatur_C),
        left.map((r) => r.Zeit_s)
      );
      const area2 = trapz(
        right.map((r) => r.Temperatur_C - tPost(r.Zeit_s)),
        right.map((r) => r.Zeit_s)
      );
      const diff = Math.abs(area1 - area2);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
        bestArea1 = area1;
        bestArea2 = area2;
      }
    }

    const splitTime = main[bestIdx].Zeit_s;
    const T1_corr = preReg.intercept + preReg.slope * splitTime;
    const T2_corr = postReg.intercept + postReg.slope * splitTime;
    const deltaT_corr = T1_corr - T2_corr;
    const Q_reaktion = (cKal + mLoesung * cLoesung) * deltaT_corr;
    const deltaH = Number.isFinite(nStoff) && nStoff !== 0 ? Q_reaktion / nStoff : NaN;
    const deltaH_kJ = Number.isFinite(deltaH) ? deltaH / 1000 : NaN;

    const metrics = {
      T1_corr,
      T2_corr,
      deltaT_corr,
      Q_reaktion,
      deltaH,
      deltaH_kJ,
      splitTime
    };

    const resultRow = {
      deltaT_C: deltaT_corr,
      Q_J: Q_reaktion,
      deltaH_kJ_mol: deltaH_kJ,
      C_kal_J_K: cKal,
      m_Loesung_g: mLoesung,
      c_Loesung_J_g_K: cLoesung,
      n_Stoff_mol: nStoff,
      splitTime_s: splitTime,
      T1_C: T1_corr,
      T2_C: T2_corr
    };

    return {
      metrics,
      resultRow,
      regression: {
        slopePre: preReg.slope,
        interceptPre: preReg.intercept,
        slopePost: postReg.slope,
        interceptPost: postReg.intercept,
        splitTime,
        areaLeft: bestArea1,
        areaRight: bestArea2
      },
      rows
    };
  }

  function niceStep(range, targetTicks) {
    if (range <= 0) return 1;
    const rough = range / Math.max(2, targetTicks);
    const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
    const frac = rough / pow10;
    const niceFrac = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
    return niceFrac * pow10;
  }

  function renderCalorimetryPlotSvg(calcResult, options) {
    const opts = options || {};
    const forExport = Boolean(opts.forExport);
    const width = 760;
    const height = 440;
    const margin = { left: 72, right: 28, top: 44, bottom: 58 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    const rows = calcResult.rows || [];
    const reg = calcResult.regression;
    const metrics = calcResult.metrics;

    const times = rows.map((r) => r.Zeit_s);
    const temps = rows.map((r) => r.Temperatur_C);
    const tMin = Math.min(...times);
    const tMax = Math.max(...times);
    const tSpan = Math.max(1, tMax - tMin);

    const regVals = [
      reg.interceptPre + reg.slopePre * tMin,
      reg.interceptPre + reg.slopePre * reg.splitTime,
      reg.interceptPost + reg.slopePost * reg.splitTime,
      reg.interceptPost + reg.slopePost * tMax,
      metrics.T1_corr,
      metrics.T2_corr
    ];
    const allY = [...temps, ...regVals];
    const yRawMin = Math.min(...allY);
    const yRawMax = Math.max(...allY);
    const yPad = Math.max(0.25, (yRawMax - yRawMin) * 0.14);
    const yMin = yRawMin - yPad;
    const yMax = yRawMax + yPad;
    const ySpan = Math.max(0.1, yMax - yMin);

    const sx = (t) => margin.left + ((t - tMin) / tSpan) * plotW;
    const sy = (temp) => margin.top + plotH - ((temp - yMin) / ySpan) * plotH;

    const ink = forExport ? "#0f172a" : "currentColor";
    const muted = forExport ? "#475569" : "#64748b";
    const bg = forExport ? "#ffffff" : "transparent";
    const gridColor = forExport ? "#e2e8f0" : "#94a3b8";

    // Grid & ticks
    const xStep = niceStep(tSpan, 6);
    const yStep = niceStep(ySpan, 5);
    const xTicks = [];
    for (let v = Math.ceil(tMin / xStep) * xStep; v <= tMax + xStep * 0.001; v += xStep) {
      xTicks.push(v);
    }
    const yTicks = [];
    for (let v = Math.ceil(yMin / yStep) * yStep; v <= yMax + yStep * 0.001; v += yStep) {
      yTicks.push(v);
    }

    const xGridLines = xTicks
      .map((v) => {
        const px = sx(v).toFixed(1);
        const label = Math.abs(xStep) >= 1 ? Math.round(v) : v.toFixed(1);
        return `<line x1="${px}" y1="${margin.top}" x2="${px}" y2="${margin.top + plotH}" stroke="${gridColor}" stroke-opacity="0.28" stroke-dasharray="3 3"/>
                <text x="${px}" y="${margin.top + plotH + 18}" text-anchor="middle" font-size="11" fill="${muted}">${label}</text>`;
      })
      .join("");

    const yGridLines = yTicks
      .map((v) => {
        const py = sy(v).toFixed(1);
        const label = yStep < 0.5 ? v.toFixed(2) : v.toFixed(1);
        return `<line x1="${margin.left}" y1="${py}" x2="${margin.left + plotW}" y2="${py}" stroke="${gridColor}" stroke-opacity="0.28" stroke-dasharray="3 3"/>
                <text x="${margin.left - 8}" y="${Number(py) + 3.5}" text-anchor="end" font-size="11" fill="${muted}">${label}</text>`;
      })
      .join("");

    // Shaded Equal-Area regions in Hauptperiode
    const mainRows = rows.filter((r) => r.Phase === "Hauptperiode");
    const leftAreaPts = mainRows.filter((r) => r.Zeit_s <= reg.splitTime);
    const rightAreaPts = mainRows.filter((r) => r.Zeit_s >= reg.splitTime);

    const buildAreaPolygon = (pts, fitFn) => {
      if (pts.length < 2) return "";
      const topPts = pts.map((r) => `${sx(r.Zeit_s).toFixed(1)},${sy(r.Temperatur_C).toFixed(1)}`);
      const botPts = [...pts]
        .reverse()
        .map((r) => `${sx(r.Zeit_s).toFixed(1)},${sy(fitFn(r.Zeit_s)).toFixed(1)}`);
      return [...topPts, ...botPts].join(" ");
    };

    const polyLeft = buildAreaPolygon(leftAreaPts, (t) => reg.interceptPre + reg.slopePre * t);
    const polyRight = buildAreaPolygon(rightAreaPts, (t) => reg.interceptPost + reg.slopePost * t);

    // Data polyline + phase dots
    const dataPath = rows
      .map((r, i) => `${i === 0 ? "M" : "L"}${sx(r.Zeit_s).toFixed(1)},${sy(r.Temperatur_C).toFixed(1)}`)
      .join(" ");
    const phaseColors = {
      Vorperiode: "#0284c7",
      Hauptperiode: "#d97706",
      Nachperiode: "#0f766e"
    };
    const dots = rows
      .map((r) => {
        const c = phaseColors[r.Phase] || "#2563eb";
        return `<circle cx="${sx(r.Zeit_s).toFixed(1)}" cy="${sy(r.Temperatur_C).toFixed(1)}" r="3.4" fill="${c}" stroke="#ffffff" stroke-width="0.9"/>`;
      })
      .join("");

    const xSplit = sx(reg.splitTime).toFixed(1);
    const yT1 = sy(metrics.T1_corr).toFixed(1);
    const yT2 = sy(metrics.T2_corr).toFixed(1);
    const plotTitle = opts.title ? String(opts.title) : "Kalorimetrie: Equal-Area-Auswertung";

    return `<svg viewBox="0 0 ${width} ${height}" class="calo-plot-svg" role="img" aria-label="Kalorimetrie Temperatur-Zeit-Diagramm mit Equal-Area-Korrektur">
      <rect x="0" y="0" width="${width}" height="${height}" rx="10" fill="${bg}"/>
      <text x="${margin.left}" y="26" font-size="14" font-weight="700" fill="${ink}">${escapeSvgText(plotTitle)}</text>
      ${xGridLines}
      ${yGridLines}
      <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${margin.top + plotH}" stroke="${muted}" stroke-width="1.4"/>
      <line x1="${margin.left}" y1="${margin.top + plotH}" x2="${margin.left + plotW}" y2="${margin.top + plotH}" stroke="${muted}" stroke-width="1.4"/>

      ${polyLeft ? `<polygon points="${polyLeft}" fill="#0284c7" fill-opacity="0.16"/>` : ""}
      ${polyRight ? `<polygon points="${polyRight}" fill="#0f766e" fill-opacity="0.16"/>` : ""}

      <line x1="${sx(tMin).toFixed(1)}" y1="${sy(reg.interceptPre + reg.slopePre * tMin).toFixed(1)}" x2="${sx(tMax).toFixed(1)}" y2="${sy(reg.interceptPre + reg.slopePre * tMax).toFixed(1)}" stroke="#0284c7" stroke-width="2" stroke-dasharray="6 4"/>
      <line x1="${sx(tMin).toFixed(1)}" y1="${sy(reg.interceptPost + reg.slopePost * tMin).toFixed(1)}" x2="${sx(tMax).toFixed(1)}" y2="${sy(reg.interceptPost + reg.slopePost * tMax).toFixed(1)}" stroke="#0f766e" stroke-width="2" stroke-dasharray="6 4"/>

      <line x1="${xSplit}" y1="${margin.top}" x2="${xSplit}" y2="${margin.top + plotH}" stroke="#dc2626" stroke-width="2" stroke-dasharray="5 4"/>

      <path d="${dataPath}" fill="none" stroke="${ink}" stroke-opacity="0.72" stroke-width="1.8"/>
      ${dots}

      <circle cx="${xSplit}" cy="${yT1}" r="5.5" fill="#15803d" stroke="#ffffff" stroke-width="1.5"/>
      <circle cx="${xSplit}" cy="${yT2}" r="5.5" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.5"/>

      <text x="${margin.left + plotW / 2}" y="${height - 14}" text-anchor="middle" font-size="12" font-weight="600" fill="${ink}">Zeit [s]</text>
      <text x="16" y="${margin.top + 12}" font-size="11.5" font-weight="600" fill="${ink}">T [°C]</text>

      <!-- Compact top-right legend safely inside bounds -->
      <rect x="${width - 238}" y="12" width="212" height="62" rx="8" fill="${forExport ? "#f8fafc" : "#0f172a"}" fill-opacity="${forExport ? "0.94" : "0.06"}" stroke="${gridColor}" stroke-opacity="0.4"/>
      <text x="${width - 226}" y="30" font-size="10.5" font-weight="700" fill="#15803d">● T₁ = ${metrics.T1_corr.toFixed(2)} °C</text>
      <text x="${width - 226}" y="47" font-size="10.5" font-weight="700" fill="#1d4ed8">● T₂ = ${metrics.T2_corr.toFixed(2)} °C</text>
      <text x="${width - 226}" y="64" font-size="10.5" font-weight="700" fill="#dc2626">| Equal-Area bei t = ${reg.splitTime.toFixed(1)} s</text>
    </svg>`;
  }

  function formatResultsCsv(calcResult) {
    const r = calcResult.resultRow;
    const fmt = (n, digits) =>
      Number.isFinite(n) ? (digits !== undefined ? n.toFixed(digits) : String(n)).replace(".", ",") : "NaN";
    const headers = [
      "ΔT [°C]",
      "Q [J]",
      "ΔH [kJ/mol]",
      "C_kal [J/K]",
      "m_Lösung [g]",
      "c_Lösung [J/g/K]",
      "n_Stoff [mol]",
      "Splitzeitpunkt [s]",
      "T1 [°C]",
      "T2 [°C]"
    ];
    const values = [
      fmt(r.deltaT_C, 4),
      fmt(r.Q_J, 4),
      fmt(r.deltaH_kJ_mol, 4),
      fmt(r.C_kal_J_K, 2),
      fmt(r.m_Loesung_g, 2),
      fmt(r.c_Loesung_J_g_K, 3),
      fmt(r.n_Stoff_mol, 4),
      fmt(r.splitTime_s, 2),
      fmt(r.T1_C, 4),
      fmt(r.T2_C, 4)
    ];
    return "\ufeff" + headers.join(";") + "\n" + values.join(";");
  }

  const kalorimetrieExperiment = {
    id: "kalorimetrie",
    title: "Kalorimetrie",
    subtitle: "Wärmeaustauschkorrektur (Equal-Area) & ΔH-Auswertung",
    category: "Energetik",
    tags: ["#Energetik", "#Kalorimetrie", "#Enthalpie", "#Auswertung"],
    level: "LF",
    learningPathOrder: 7,
    workspaceMode: "calorimetry",
    summaryCard: {
      target: "Reaktionswärme Q und molare Reaktionsenthalpie ΔH aus Temperatur-Zeit-Messreihen",
      reagent: "Kalorimeter + Temperatursensor (SparkVue-CSV oder Standard-CSV mit Vor-, Haupt-, Nachperiode)",
      positiveSignal: "Wärmeaustauschkorrigierte Temperaturen T₁, T₂ sowie ΔT = T₁ − T₂ über das Equal-Area-Kriterium"
    },
    labConfig: {
      apparatus: "calorimeter",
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
      },
      labProcedure: {
        title: "Labor-Durchführung: Kalorimetrie & SparkVue-Export",
        volumes: [
          "Definierte Masse der Reaktionslösung m (z. B. 100,0 g, c ≈ 4,183 J/g/K für verdünnte wässrige Lösungen)",
          "Bekannte Wärmekapazität des Kalorimeters C_kal (z. B. ca. 120 J/K, vorab bestimmt)",
          "Bekannte Stoffmenge n des umgesetzten Reaktanden (limitiert den Umsatz)"
        ],
        steps: [
          "Vorperiode (ca. 2–3 min): Temperatur-Zeit-Verlauf im Kalorimeter vor Reaktionsstart unter gleichmäßigem Rühren aufzeichnen.",
          "Hauptperiode: Zweiten Reaktionspartner zugeben, weiterhin gleichmäßig rühren und raschen Temperaturanstieg bzw. -abfall erfassen.",
          "Nachperiode (ca. 3–5 min): Nach Erreichen des Extremwerts den langsamen Wärmeaustausch mit der Umgebung weiter aufzeichnen.",
          "Messreihe in SparkVue als CSV exportieren (optional Spalte 'Phase' ergänzen oder im Auswertebereich manuell setzen)."
        ],
        troubleshooting: [
          {
            label: "Keine Spalte 'Phase' in SparkVue-CSV",
            text: "Kein Problem: Nach dem Upload erscheinen zwei Eingabefelder, mit denen das Ende von Vorperiode und Hauptperiode per Zeilennummer festgelegt wird."
          },
          {
            label: "Zu kurze Vor- oder Nachperiode",
            text: "Für die lineare Ausgleichsgerade (Regression) werden mindestens 2 – besser 8–10 – gleichmäßige Messpunkte in Vor- und Nachperiode benötigt."
          },
          {
            label: "C_kal nicht vergessen",
            text: "Das Kalorimetergefäß und der Rührer nehmen selbst Wärme auf: Q = (C_kal + m_Lösung · c_Lösung) · ΔT."
          }
        ],
        safety: "Schutzbrille tragen! Bei Neutralisations- oder Lösungsreaktionen mit Säuren/Laugen ätzende Eigenschaften beachten; Rührer behutsam führen, damit Temperatursensor und Gefäßwand unbeschädigt bleiben."
      }
    },
    particleModel: {
      title: "Auswertung: Equal-Area-Kriterium",
      legend: [],
      renderSvg() {
        return "";
      }
    },
    lfSection: {
      title: "LF-Vertiefung: Equal-Area-Kriterium, lineare Regression & Vorzeichen",
      blocks: [
        {
          heading: "Warum reicht einfaches Ablesen von T_max − T_start nicht aus?",
          html: "<p>Reale Kalorimeter sind nie perfekt adiabatisch: Während der Hauptperiode findet bereits ein Wärmeaustausch mit der Umgebung statt.</p><ul><li><strong>Lineare Regression:</strong> Für Vor- und Nachperiode wird jeweils eine Ausgleichsgerade T_vor(t) und T_nach(t) bestimmt.</li><li><strong>Equal-Area-Kriterium:</strong> Gesucht wird der fiktive ideale Umsatzzeitpunkt t_split in der Hauptperiode, bei dem die Fläche zwischen T_vor(t) und Messkurve vor t_split genauso groß ist wie die Fläche zwischen Messkurve und T_nach(t) nach t_split (|A₁ − A₂| → min).</li><li><strong>Korrigierte Temperaturen:</strong> T₁ und T₂ werden genau an diesem Splitzeitpunkt von den beiden Regressionsgeraden abgelesen.</li></ul>"
        },
        {
          heading: "Kalorimetrie-Gleichung & Vorzeichenkonvention (ΔH)",
          html: "<p class=\"chem-eq\">Q = (C_kal + m_Lösung · c_Lösung) · ΔT &nbsp;&nbsp;mit&nbsp;&nbsp; ΔT = T₁ − T₂ &nbsp;&nbsp;und&nbsp;&nbsp; ΔH = Q / n</p><ul><li><strong>Exotherme Reaktion (T₂ &gt; T₁):</strong> Das System gibt Wärme an die Lösung ab → T₂ liegt über T₁ → ΔT &lt; 0 und <strong>ΔH &lt; 0</strong>.</li><li><strong>Endotherme Reaktion (T₂ &lt; T₁):</strong> Das System entzieht der Lösung Energie → T₂ liegt unter T₁ → ΔT &gt; 0 und <strong>ΔH &gt; 0</strong>.</li></ul>"
        }
      ]
    }
  };

  const db = ensureDatabase(root);
  registerExperiment(db, kalorimetrieExperiment);

  root.KALORIMETRIE_TOOL = {
    generateMusterCsv,
    generateDemoCsv,
    decodeCsvBytes,
    parseUploadedCsv,
    applyManualPhases,
    linregress,
    trapz,
    calculateCalorimetry,
    renderCalorimetryPlotSvg,
    formatResultsCsv
  };
})(typeof window !== "undefined" ? window : globalThis);
