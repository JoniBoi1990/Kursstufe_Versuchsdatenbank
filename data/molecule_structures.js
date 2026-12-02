(function (root) {
  "use strict";

  const C = {
    bond: "var(--mol-bond, #1e293b)",
    muted: "var(--text-muted, #475569)",
    o: "var(--mol-o, #dc2626)",
    n: "var(--mol-n, #2563eb)",
    accent: "var(--mol-accent, #0f766e)",
    block: "var(--mol-block, #b91c1c)",
    purple: "var(--mol-purple, #6d28d9)",
    metal: "var(--mol-metal, #b45309)",
    silver: "var(--mol-silver, #475569)"
  };

  function svgWrap(viewBox, ariaLabel, body) {
    return `<svg viewBox="${viewBox}" class="molecule-svg" role="img" aria-label="${ariaLabel}">${body}</svg>`;
  }

  function bond(x1, y1, x2, y2, opts) {
    const stroke = (opts && opts.stroke) || C.bond;
    const width = (opts && opts.width) || 2;
    const dash = opts && opts.dash ? ` stroke-dasharray="${opts.dash}"` : "";
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"${dash}/>`;
  }

  function doubleBond(x1, y1, x2, y2, dx, dy, opts) {
    return (
      bond(x1 + dx, y1 + dy, x2 + dx, y2 + dy, opts) +
      bond(x1 - dx, y1 - dy, x2 - dx, y2 - dy, opts)
    );
  }

  function txt(x, y, label, opts) {
    const fill = (opts && opts.fill) || C.bond;
    const size = (opts && opts.size) || 12;
    const weight = (opts && opts.weight) || 700;
    const anchor = (opts && opts.anchor) || "middle";
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}">${label}</text>`;
  }

  // ---------- HAWORTH PYRANOSE / FURANOSE ----------

  function svgGlucopyranose(mode) {
    // mode: "beta" | "alpha-beta" | "single-in-iod"
    const isEq = mode === "alpha-beta";
    const c1Top = isEq ? "OH / H" : "OH";
    const c1Bot = isEq ? "H / OH" : "H";
    const c1Color = C.accent;

    return svgWrap(
      "0 0 265 198",
      "Haworth-Strukturformel von D-Glucopyranose",
      `
        <circle cx="186" cy="70" r="24" fill="${c1Color}" fill-opacity="0.11" stroke="${c1Color}" stroke-width="1.5" stroke-dasharray="3 2"/>
        <!-- Ring bonds -->
        ${bond(56, 98, 88, 56)}
        ${bond(88, 56, 138, 56)}
        ${bond(166, 68, 186, 98)}
        ${bond(186, 98, 152, 140, { width: 2.8 })}
        ${bond(88, 140, 152, 140, { width: 4.2 })}
        ${bond(56, 98, 88, 140, { width: 2.8 })}
        ${txt(152, 60, "O", { fill: C.o, size: 13 })}

        <!-- C5: CH2OH up, H down -->
        ${bond(88, 56, 88, 30)}
        ${txt(88, 22, "CH₂OH", { size: 11.5 })}
        ${bond(88, 56, 88, 76)}
        ${txt(88, 88, "H", { size: 11, fill: C.muted })}

        <!-- C4: H up, HO down -->
        ${bond(56, 98, 56, 70)}
        ${txt(56, 63, "H", { size: 11, fill: C.muted })}
        ${bond(56, 98, 56, 126)}
        ${txt(56, 139, "HO", { size: 12, fill: C.o })}

        <!-- C3: OH up, H down -->
        ${bond(88, 140, 88, 118)}
        ${txt(88, 112, "OH", { size: 12, fill: C.o })}
        ${bond(88, 140, 88, 166)}
        ${txt(88, 179, "H", { size: 11, fill: C.muted })}

        <!-- C2: H up, OH down -->
        ${bond(152, 140, 152, 118)}
        ${txt(152, 112, "H", { size: 11, fill: C.muted })}
        ${bond(152, 140, 152, 166)}
        ${txt(152, 179, "OH", { size: 12, fill: C.o })}

        <!-- C1 (anomeric) -->
        ${bond(186, 98, 186, 68, { stroke: c1Color, width: 2.2 })}
        ${txt(196, 60, c1Top, { size: 12, fill: c1Color })}
        ${bond(186, 98, 186, 126)}
        ${txt(194, 139, c1Bot, { size: 11, fill: C.muted })}
        ${txt(214, 102, "C1", { size: 10, fill: c1Color })}
        ${txt(186, 192, mode === "beta" ? "β-OH (nur diese passt in GOD)" : "Halbacetal-OH an C1", { size: 10, fill: c1Color })}
      `
    );
  }

  function svgFructofuranose() {
    return svgWrap(
      "0 0 265 198",
      "Haworth-Strukturformel von β-D-Fructofuranose",
      `
        <circle cx="192" cy="56" r="22" fill="${C.metal}" fill-opacity="0.11" stroke="${C.metal}" stroke-width="1.5" stroke-dasharray="3 2"/>
        <!-- 5-ring -->
        ${bond(72, 88, 116, 56)}
        ${bond(142, 56, 186, 88)}
        ${bond(186, 88, 162, 138, { width: 2.8 })}
        ${bond(96, 138, 162, 138, { width: 4.2 })}
        ${bond(72, 88, 96, 138, { width: 2.8 })}
        ${txt(129, 54, "O", { fill: C.o, size: 13 })}

        <!-- C5 -->
        ${bond(72, 88, 72, 58)}
        ${txt(62, 49, "HOH₂C", { size: 11 })}
        ${bond(72, 88, 72, 114)}
        ${txt(72, 126, "H", { size: 11, fill: C.muted })}

        <!-- C4 -->
        ${bond(96, 138, 96, 115)}
        ${txt(96, 108, "H", { size: 11, fill: C.muted })}
        ${bond(96, 138, 96, 165)}
        ${txt(96, 178, "OH", { size: 12, fill: C.o })}

        <!-- C3 -->
        ${bond(162, 138, 162, 115)}
        ${txt(162, 108, "HO", { size: 12, fill: C.o })}
        ${bond(162, 138, 162, 165)}
        ${txt(162, 178, "H", { size: 11, fill: C.muted })}

        <!-- C2 (anomeric hemiketal) -->
        ${bond(186, 88, 186, 58, { stroke: C.metal, width: 2.2 })}
        ${txt(196, 50, "OH", { size: 12, fill: C.metal })}
        ${bond(186, 88, 186, 118)}
        ${txt(208, 129, "CH₂OH", { size: 11 })}
        ${txt(214, 92, "C2", { size: 10, fill: C.metal })}
        ${txt(175, 192, "Halbketal an C2", { size: 10, fill: C.metal })}
      `
    );
  }

  function svgMaltose() {
    // Two alpha-1,4-linked D-glucopyranose rings; right C1' free Halbacetal
    return svgWrap(
      "0 0 380 198",
      "Haworth-Strukturformel von Maltose mit freiem Halbacetal an C1'",
      `
        <circle cx="332" cy="70" r="22" fill="${C.accent}" fill-opacity="0.12" stroke="${C.accent}" stroke-width="1.5" stroke-dasharray="3 2"/>

        <!-- Left Glc ring -->
        ${bond(28, 96, 52, 60)}
        ${bond(52, 60, 94, 60)}
        ${bond(118, 70, 136, 96)}
        ${bond(136, 96, 112, 132, { width: 2.6 })}
        ${bond(52, 132, 112, 132, { width: 4 })}
        ${bond(28, 96, 52, 132, { width: 2.6 })}
        ${txt(106, 64, "O", { fill: C.o, size: 12.5 })}
        ${bond(52, 60, 52, 36)}
        ${txt(52, 28, "CH₂OH", { size: 10.5 })}
        ${bond(28, 96, 28, 120)}
        ${txt(24, 133, "HO", { size: 11, fill: C.o })}
        ${bond(52, 132, 52, 113)}
        ${txt(52, 108, "OH", { size: 10.5, fill: C.o })}
        ${bond(112, 132, 112, 154)}
        ${txt(112, 166, "OH", { size: 10.5, fill: C.o })}

        <!-- alpha-1,4 glycosidic link -->
        ${bond(136, 96, 136, 122, { stroke: C.accent, width: 2.2 })}
        ${bond(136, 122, 162, 122, { stroke: C.accent, width: 2.2 })}
        ${txt(174, 126, "O", { fill: C.o, size: 12.5 })}
        ${bond(186, 122, 206, 96, { stroke: C.accent, width: 2.2 })}
        ${txt(174, 146, "α-1,4", { size: 10, fill: C.accent })}

        <!-- Right Glc ring -->
        ${bond(206, 96, 230, 60)}
        ${bond(230, 60, 272, 60)}
        ${bond(296, 70, 314, 96)}
        ${bond(314, 96, 290, 132, { width: 2.6 })}
        ${bond(230, 132, 290, 132, { width: 4 })}
        ${bond(206, 96, 230, 132, { width: 2.6 })}
        ${txt(284, 64, "O", { fill: C.o, size: 12.5 })}
        ${bond(230, 60, 230, 36)}
        ${txt(230, 28, "CH₂OH", { size: 10.5 })}
        ${bond(230, 132, 230, 113)}
        ${txt(230, 108, "OH", { size: 10.5, fill: C.o })}
        ${bond(290, 132, 290, 154)}
        ${txt(290, 166, "OH", { size: 10.5, fill: C.o })}

        <!-- Free C1' anomeric OH -->
        ${bond(314, 96, 314, 68, { stroke: C.accent, width: 2.2 })}
        ${txt(334, 66, "OH / H", { size: 11, fill: C.accent })}
        ${bond(314, 96, 314, 122)}
        ${txt(322, 135, "H / OH", { size: 10, fill: C.muted })}
        ${txt(298, 188, "C1′: freies Halbacetal → Ringöffnung", { size: 10, fill: C.accent })}
      `
    );
  }

  function svgSaccharose() {
    // alpha-D-Glucopyranose-(1->2)-beta-D-Fructofuranose (Vollacetal)
    return svgWrap(
      "0 0 380 198",
      "Haworth-Strukturformel von Saccharose (α-1,β-2-Vollacetal)",
      `
        <rect x="132" y="102" width="102" height="44" rx="10" fill="${C.block}" fill-opacity="0.10" stroke="${C.block}" stroke-width="1.5" stroke-dasharray="3 2"/>

        <!-- Left alpha-Glc -->
        ${bond(26, 96, 50, 60)}
        ${bond(50, 60, 92, 60)}
        ${bond(116, 70, 134, 96)}
        ${bond(134, 96, 110, 132, { width: 2.6 })}
        ${bond(50, 132, 110, 132, { width: 4 })}
        ${bond(26, 96, 50, 132, { width: 2.6 })}
        ${txt(104, 64, "O", { fill: C.o, size: 12.5 })}
        ${bond(50, 60, 50, 36)}
        ${txt(50, 28, "CH₂OH", { size: 10.5 })}
        ${bond(26, 96, 26, 120)}
        ${txt(22, 133, "HO", { size: 11, fill: C.o })}
        ${bond(50, 132, 50, 113)}
        ${txt(50, 108, "OH", { size: 10.5, fill: C.o })}
        ${bond(110, 132, 110, 154)}
        ${txt(110, 166, "OH", { size: 10.5, fill: C.o })}

        <!-- Vollacetal C1-O-C2' bridge -->
        ${bond(134, 96, 134, 124, { stroke: C.block, width: 2.5 })}
        ${bond(134, 124, 170, 124, { stroke: C.block, width: 2.5 })}
        ${txt(183, 128, "O", { fill: C.block, size: 13 })}
        ${bond(196, 124, 232, 124, { stroke: C.block, width: 2.5 })}
        ${bond(232, 124, 232, 92, { stroke: C.block, width: 2.5 })}

        <!-- Right flipped beta-Fru (C2' on left) -->
        ${bond(232, 92, 270, 62)}
        ${bond(296, 62, 334, 92)}
        ${bond(334, 92, 314, 134, { width: 2.6 })}
        ${bond(252, 134, 314, 134, { width: 4 })}
        ${bond(232, 92, 252, 134, { width: 2.6 })}
        ${txt(283, 60, "O", { fill: C.o, size: 12.5 })}

        <!-- C2' CH2OH up -->
        ${bond(232, 92, 232, 62)}
        ${txt(226, 52, "HOH₂C", { size: 10.5 })}
        <!-- C3' OH down -->
        ${bond(252, 134, 252, 156)}
        ${txt(252, 168, "OH", { size: 10.5, fill: C.o })}
        <!-- C4' OH up -->
        ${bond(314, 134, 314, 114)}
        ${txt(314, 108, "OH", { size: 10.5, fill: C.o })}
        <!-- C5' CH2OH up -->
        ${bond(334, 92, 334, 62)}
        ${txt(342, 52, "CH₂OH", { size: 10.5 })}

        ${txt(184, 188, "α-1,β-2-Vollacetal: beide anomeren C blockiert (✕ Ringöffnung)", { size: 10, fill: C.block })}
      `
    );
  }

  // ---------- FISCHER / OPEN-CHAIN ----------

  function svgOpenGlucose() {
    return svgWrap(
      "0 0 230 205",
      "Offenkettige D-Glucose in Fischer-Projektion mit Aldehydgruppe",
      `
        <rect x="64" y="8" width="102" height="36" rx="8" fill="${C.accent}" fill-opacity="0.12" stroke="${C.accent}" stroke-width="1.5"/>
        <!-- C1 Aldehyde -->
        ${txt(115, 32, "C1", { size: 11, fill: C.accent })}
        ${bond(102, 28, 84, 20, { stroke: C.accent })}
        ${txt(76, 22, "H", { size: 12, fill: C.accent })}
        ${doubleBond(126, 26, 144, 18, -1, -2, { stroke: C.o })}
        ${txt(154, 22, "O", { size: 12.5, fill: C.o })}

        <!-- Carbon backbone -->
        ${bond(115, 38, 115, 172)}

        <!-- C2: H - OH -->
        ${bond(84, 60, 146, 60)}
        ${txt(74, 64, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 64, "OH", { size: 11.5, fill: C.o })}

        <!-- C3: HO - H -->
        ${bond(84, 88, 146, 88)}
        ${txt(71, 92, "HO", { size: 11.5, fill: C.o })}
        ${txt(156, 92, "H", { size: 11.5, fill: C.muted })}

        <!-- C4: H - OH -->
        ${bond(84, 116, 146, 116)}
        ${txt(74, 120, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 120, "OH", { size: 11.5, fill: C.o })}

        <!-- C5: H - OH -->
        ${bond(84, 144, 146, 144)}
        ${txt(74, 148, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 148, "OH", { size: 11.5, fill: C.o })}

        <!-- C6 -->
        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(196, 30, "Aldehyd", { size: 10, fill: C.accent })}
        ${txt(196, 42, "OZ +I", { size: 10, fill: C.accent })}
      `
    );
  }

  function svgGluconate(isAcid) {
    const label = isAcid ? "Gluconsäure" : "Carboxylat";
    const oz = isAcid ? "C1: +III" : "C1: +III";
    return svgWrap(
      "0 0 235 205",
      isAcid ? "D-Gluconsäure in Fischer-Projektion" : "D-Gluconat in Fischer-Projektion",
      `
        <rect x="60" y="8" width="112" height="36" rx="8" fill="${C.purple}" fill-opacity="0.10" stroke="${C.purple}" stroke-width="1.5"/>
        ${txt(115, 32, "C1", { size: 11, fill: C.purple })}
        ${bond(102, 28, 84, 20, { stroke: C.o })}
        ${txt(72, 22, isAcid ? "HO" : "⁻O", { size: 12, fill: C.o })}
        ${doubleBond(126, 26, 144, 18, -1, -2, { stroke: C.o })}
        ${txt(154, 22, "O", { size: 12.5, fill: C.o })}

        ${bond(115, 38, 115, 172)}
        ${bond(84, 60, 146, 60)}
        ${txt(74, 64, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 64, "OH", { size: 11.5, fill: C.o })}

        ${bond(84, 88, 146, 88)}
        ${txt(71, 92, "HO", { size: 11.5, fill: C.o })}
        ${txt(156, 92, "H", { size: 11.5, fill: C.muted })}

        ${bond(84, 116, 146, 116)}
        ${txt(74, 120, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 120, "OH", { size: 11.5, fill: C.o })}

        ${bond(84, 144, 146, 144)}
        ${txt(74, 148, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 148, "OH", { size: 11.5, fill: C.o })}

        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(202, 28, label, { size: 10, fill: C.purple })}
        ${txt(202, 40, oz, { size: 10, fill: C.purple })}
      `
    );
  }

  function svgOpenFructose() {
    return svgWrap(
      "0 0 230 205",
      "Offenkettige D-Fructose in Fischer-Projektion (Ketohexose)",
      `
        ${txt(115, 24, "CH₂OH", { size: 11.5 })}
        ${bond(115, 30, 115, 172)}

        <rect x="78" y="42" width="90" height="32" rx="8" fill="${C.metal}" fill-opacity="0.12" stroke="${C.metal}" stroke-width="1.5"/>
        ${txt(115, 62, "C2", { size: 11, fill: C.metal })}
        ${doubleBond(126, 58, 146, 58, 0, -2.5, { stroke: C.o })}
        ${txt(156, 62, "O", { size: 12.5, fill: C.o })}

        ${bond(84, 88, 146, 88)}
        ${txt(71, 92, "HO", { size: 11.5, fill: C.o })}
        ${txt(156, 92, "H", { size: 11.5, fill: C.muted })}

        ${bond(84, 116, 146, 116)}
        ${txt(74, 120, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 120, "OH", { size: 11.5, fill: C.o })}

        ${bond(84, 144, 146, 144)}
        ${txt(74, 148, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 148, "OH", { size: 11.5, fill: C.o })}

        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(196, 56, "Ketogruppe", { size: 10, fill: C.metal })}
        ${txt(196, 68, "(C=O an C2)", { size: 9.5, fill: C.muted })}
      `
    );
  }

  function svgEndiol() {
    return svgWrap(
      "0 0 230 205",
      "Endiol-Zwischenstufe der Keto-Enol-Tautomerie",
      `
        <rect x="52" y="14" width="128" height="66" rx="10" fill="${C.accent}" fill-opacity="0.11" stroke="${C.accent}" stroke-width="1.5"/>
        <!-- C1=C2 double bond -->
        ${txt(115, 34, "C1", { size: 11, fill: C.accent })}
        ${bond(102, 30, 82, 30)}
        ${txt(74, 34, "H", { size: 11.5, fill: C.muted })}
        ${bond(128, 30, 146, 30)}
        ${txt(159, 34, "OH", { size: 11.5, fill: C.o })}

        ${doubleBond(115, 38, 115, 62, 2.5, 0, { stroke: C.accent })}

        ${txt(115, 74, "C2", { size: 11, fill: C.accent })}
        ${bond(128, 70, 146, 70)}
        ${txt(159, 74, "OH", { size: 11.5, fill: C.o })}

        ${bond(115, 78, 115, 172)}
        ${bond(84, 98, 146, 98)}
        ${txt(71, 102, "HO", { size: 11.5, fill: C.o })}
        ${txt(156, 102, "H", { size: 11.5, fill: C.muted })}

        ${bond(84, 124, 146, 124)}
        ${txt(74, 128, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 128, "OH", { size: 11.5, fill: C.o })}

        ${bond(84, 148, 146, 148)}
        ${txt(74, 152, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 152, "OH", { size: 11.5, fill: C.o })}

        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(202, 46, "Endiol", { size: 10.5, fill: C.accent })}
        ${txt(202, 58, "C=C", { size: 10, fill: C.accent })}
      `
    );
  }

  // ---------- POLYSACCHARIDE CHAINS ----------

  function svgAmylose() {
    return svgWrap(
      "0 0 380 198",
      "Ausschnitt einer α-1,4-glycosidisch verknüpften Amylose-Kette",
      `
        <!-- Unit 1 -->
        ${bond(20, 96, 40, 62)}
        ${bond(40, 62, 76, 62)}
        ${bond(98, 72, 114, 96)}
        ${bond(114, 96, 94, 128, { width: 2.5 })}
        ${bond(40, 128, 94, 128, { width: 3.8 })}
        ${bond(20, 96, 40, 128, { width: 2.5 })}
        ${txt(87, 66, "O", { fill: C.o, size: 11.5 })}
        ${bond(40, 62, 40, 42)}
        ${txt(40, 34, "CH₂OH", { size: 9.5 })}

        <!-- alpha-1,4 link 1 -->
        ${bond(114, 96, 114, 120, { stroke: C.n })}
        ${bond(114, 120, 136, 120, { stroke: C.n })}
        ${txt(146, 124, "O", { fill: C.o, size: 11.5 })}
        ${bond(156, 120, 174, 96, { stroke: C.n })}

        <!-- Unit 2 -->
        ${bond(174, 96, 194, 62)}
        ${bond(194, 62, 230, 62)}
        ${bond(252, 72, 268, 96)}
        ${bond(268, 96, 248, 128, { width: 2.5 })}
        ${bond(194, 128, 248, 128, { width: 3.8 })}
        ${bond(174, 96, 194, 128, { width: 2.5 })}
        ${txt(241, 66, "O", { fill: C.o, size: 11.5 })}
        ${bond(194, 62, 194, 42)}
        ${txt(194, 34, "CH₂OH", { size: 9.5 })}

        <!-- alpha-1,4 link 2 -->
        ${bond(268, 96, 268, 120, { stroke: C.n })}
        ${bond(268, 120, 290, 120, { stroke: C.n })}
        ${txt(300, 124, "O", { fill: C.o, size: 11.5 })}
        ${bond(310, 120, 328, 96, { stroke: C.n })}
        ${txt(350, 100, "…", { size: 16, fill: C.n })}

        ${txt(190, 172, "α-1,4-Verknüpfung krümmt die Kette zur Helix (6 Glc / Windung)", { size: 10.5, fill: C.n })}
      `
    );
  }

  function svgAmylopektin() {
    return svgWrap(
      "0 0 380 205",
      "Ausschnitt aus Amylopektin mit α-1,4-Hauptkette und α-1,6-Verzweigung",
      `
        <!-- Upper branch ring -->
        ${bond(140, 54, 158, 26)}
        ${bond(158, 26, 192, 26)}
        ${bond(212, 34, 226, 54)}
        ${bond(226, 54, 208, 80, { width: 2.4 })}
        ${bond(158, 80, 208, 80, { width: 3.5 })}
        ${bond(140, 54, 158, 80, { width: 2.4 })}
        ${txt(202, 30, "O", { fill: C.o, size: 11 })}

        <!-- alpha-1,6 link down to C6 of lower ring -->
        ${bond(226, 54, 226, 86, { stroke: C.purple, width: 2.3 })}
        ${txt(226, 100, "O", { fill: C.purple, size: 11.5 })}
        ${bond(226, 104, 226, 122, { stroke: C.purple, width: 2.3 })}
        ${txt(254, 96, "α-1,6-Abzweig", { size: 10, fill: C.purple })}

        <!-- Lower main-chain ring 1 -->
        ${bond(46, 154, 66, 124)}
        ${bond(66, 124, 100, 124)}
        ${bond(120, 132, 136, 154)}
        ${bond(136, 154, 116, 182, { width: 2.4 })}
        ${bond(66, 182, 116, 182, { width: 3.5 })}
        ${bond(46, 154, 66, 182, { width: 2.4 })}
        ${txt(110, 128, "O", { fill: C.o, size: 11 })}

        <!-- alpha-1,4 link -->
        ${bond(136, 154, 136, 174, { stroke: C.n })}
        ${bond(136, 174, 160, 174, { stroke: C.n })}
        ${txt(170, 178, "O", { fill: C.o, size: 11 })}
        ${bond(180, 174, 202, 154, { stroke: C.n })}

        <!-- Lower main-chain ring 2 (C6 attached to branch) -->
        ${bond(202, 154, 226, 122)}
        ${bond(226, 122, 260, 122)}
        ${bond(280, 130, 294, 154)}
        ${bond(294, 154, 274, 182, { width: 2.4 })}
        ${bond(226, 182, 274, 182, { width: 3.5 })}
        ${bond(202, 154, 226, 182, { width: 2.4 })}
        ${txt(270, 126, "O", { fill: C.o, size: 11 })}
        ${txt(206, 118, "CH₂", { size: 9.5, fill: C.purple })}
        ${txt(322, 158, "…", { size: 15, fill: C.n })}
      `
    );
  }

  function svgCellulose() {
    // beta-1,4-linked D-glucopyranose where ring 2 is flipped 180 deg
    return svgWrap(
      "0 0 380 198",
      "Ausschnitt aus Cellulose mit β-1,4-Verknüpfung (jeder 2. Baustein um 180° gedreht)",
      `
        <!-- Ring 1 (normal) -->
        ${bond(24, 96, 44, 62)}
        ${bond(44, 62, 80, 62)}
        ${bond(102, 72, 118, 96)}
        ${bond(118, 96, 98, 128, { width: 2.5 })}
        ${bond(44, 128, 98, 128, { width: 3.8 })}
        ${bond(24, 96, 44, 128, { width: 2.5 })}
        ${txt(91, 66, "O", { fill: C.o, size: 11.5 })}
        ${bond(44, 62, 44, 40)}
        ${txt(44, 32, "CH₂OH", { size: 9.5 })}

        <!-- beta-1,4 diagonal zig-zag up-to-down -->
        ${bond(118, 96, 136, 84, { stroke: C.accent, width: 2.3 })}
        ${txt(148, 86, "O", { fill: C.o, size: 12 })}
        ${bond(160, 84, 178, 96, { stroke: C.accent, width: 2.3 })}

        <!-- Ring 2 (flipped 180 deg: O bottom-left, CH2OH down on right) -->
        ${bond(178, 96, 198, 62, { width: 2.5 })}
        ${bond(198, 62, 252, 62, { width: 3.8 })}
        ${bond(252, 62, 272, 96, { width: 2.5 })}
        ${bond(272, 96, 252, 128)}
        ${bond(252, 128, 214, 128)}
        ${bond(192, 118, 178, 96)}
        ${txt(203, 132, "O", { fill: C.o, size: 11.5 })}
        ${bond(252, 128, 252, 150)}
        ${txt(252, 162, "CH₂OH", { size: 9.5 })}

        <!-- beta-1,4 link 2 -->
        ${bond(272, 96, 290, 108, { stroke: C.accent, width: 2.3 })}
        ${txt(302, 114, "O", { fill: C.o, size: 12 })}
        ${bond(314, 108, 332, 96, { stroke: C.accent, width: 2.3 })}
        ${txt(352, 100, "…", { size: 16, fill: C.accent })}

        ${txt(190, 184, "β-1,4-Verknüpfung (180° gewendet) → gestrecktes Band statt Helix", { size: 10.5, fill: C.accent })}
      `
    );
  }

  // ---------- INORGANIC / REAGENTS / COMPLEXES ----------

  function svgWater() {
    return svgWrap(
      "0 0 220 170",
      "Gewinkeltes Wassermolekül H₂O",
      `
        <circle cx="110" cy="64" r="18" fill="${C.o}" fill-opacity="0.12" stroke="${C.o}" stroke-width="1.6"/>
        ${txt(110, 69, "O", { size: 16, fill: C.o })}
        <!-- Lone pairs -->
        <circle cx="101" cy="40" r="2.2" fill="${C.o}"/><circle cx="108" cy="38" r="2.2" fill="${C.o}"/>
        <circle cx="117" cy="38" r="2.2" fill="${C.o}"/><circle cx="124" cy="40" r="2.2" fill="${C.o}"/>
        <!-- O-H bonds ~104.5 deg -->
        ${bond(97, 76, 66, 114)}
        ${bond(123, 76, 154, 114)}
        ${txt(58, 128, "H", { size: 15 })}
        ${txt(162, 128, "H", { size: 15 })}
        ${txt(110, 152, "104,5° · gewinkelter Dipol", { size: 10.5, fill: C.muted })}
      `
    );
  }

  function svgTriiodide() {
    return svgWrap(
      "0 0 260 165",
      "Lineares Triiodid-Ion I₃⁻",
      `
        ${txt(30, 86, "[", { size: 32, weight: 400, fill: C.muted })}
        <circle cx="64" cy="76" r="17" fill="${C.purple}" fill-opacity="0.14" stroke="${C.purple}" stroke-width="1.8"/>
        ${txt(64, 81, "I", { size: 15, fill: C.purple })}
        ${bond(83, 76, 111, 76, { stroke: C.purple, width: 2.5 })}
        <circle cx="130" cy="76" r="17" fill="${C.purple}" fill-opacity="0.14" stroke="${C.purple}" stroke-width="1.8"/>
        ${txt(130, 81, "I", { size: 15, fill: C.purple })}
        ${bond(149, 76, 177, 76, { stroke: C.purple, width: 2.5 })}
        <circle cx="196" cy="76" r="17" fill="${C.purple}" fill-opacity="0.14" stroke="${C.purple}" stroke-width="1.8"/>
        ${txt(196, 81, "I", { size: 15, fill: C.purple })}
        ${txt(228, 86, "]⁻", { size: 28, weight: 400, fill: C.muted })}
        ${txt(130, 134, "Linear (180°) · lagert sich als I₃⁻/I₅⁻ in Helix ein", { size: 10, fill: C.muted })}
      `
    );
  }

  function svgCitrateCu2() {
    return svgWrap(
      "0 0 280 185",
      "Cu²⁺-Citrat-Chelatkomplex (vereinfachte Strukturformel)",
      `
        <circle cx="140" cy="44" r="18" fill="${C.n}" fill-opacity="0.16" stroke="${C.n}" stroke-width="2"/>
        ${txt(140, 49, "Cu²⁺", { size: 12.5, fill: C.n })}

        <!-- Chelate dashed donor bonds -->
        ${bond(124, 54, 92, 82, { stroke: C.n, dash: "4 3" })}
        ${bond(140, 62, 140, 96, { stroke: C.n, dash: "4 3" })}
        ${bond(156, 54, 188, 82, { stroke: C.n, dash: "4 3" })}

        <!-- Citrate backbone -->
        ${txt(84, 96, "⁻OOC", { size: 11, fill: C.o })}
        ${bond(104, 102, 122, 120)}
        ${txt(140, 110, "HO", { size: 11, fill: C.o })}
        ${bond(140, 114, 140, 132)}
        ${txt(140, 144, "C", { size: 12 })}
        ${bond(122, 120, 134, 136)}
        ${bond(146, 136, 160, 120)}
        ${txt(196, 96, "COO⁻", { size: 11, fill: C.o })}
        ${bond(160, 120, 178, 102)}
        ${bond(140, 148, 140, 166)}
        ${txt(140, 178, "CH₂–COO⁻", { size: 10.5, fill: C.o })}
      `
    );
  }

  function svgCu2O() {
    return svgWrap(
      "0 0 250 175",
      "Kupfer(I)-oxid Cu₂O (Reduktionsprodukt)",
      `
        <circle cx="72" cy="82" r="20" fill="${C.metal}" fill-opacity="0.18" stroke="${C.metal}" stroke-width="2"/>
        ${txt(72, 87, "Cu⁺", { size: 13, fill: C.metal })}
        ${bond(94, 82, 112, 82, { stroke: C.metal, width: 2.5 })}
        <circle cx="128" cy="82" r="16" fill="${C.o}" fill-opacity="0.16" stroke="${C.o}" stroke-width="2"/>
        ${txt(128, 87, "O²⁻", { size: 12, fill: C.o })}
        ${bond(146, 82, 164, 82, { stroke: C.metal, width: 2.5 })}
        <circle cx="184" cy="82" r="20" fill="${C.metal}" fill-opacity="0.18" stroke="${C.metal}" stroke-width="2"/>
        ${txt(184, 87, "Cu⁺", { size: 13, fill: C.metal })}
        ${txt(128, 136, "Cu₂O↓ (ziegelroter Feststoff, Cu: +I)", { size: 10.5, fill: C.metal })}
      `
    );
  }

  function svgTollensComplex() {
    return svgWrap(
      "0 0 290 175",
      "Diamminsilber(I)-Komplex [H₃N: → Ag⁺ ← :NH₃]⁺",
      `
        ${txt(22, 88, "[", { size: 32, weight: 400, fill: C.muted })}
        ${txt(56, 86, "H₃N", { size: 13, fill: C.n })}
        <circle cx="75" cy="79" r="2" fill="${C.n}"/><circle cx="75" cy="85" r="2" fill="${C.n}"/>
        ${bond(82, 82, 118, 82, { stroke: C.n, width: 2.2 })}
        <polygon points="113,77 123,82 113,87" fill="${C.n}"/>

        <circle cx="145" cy="82" r="20" fill="${C.silver}" fill-opacity="0.15" stroke="${C.silver}" stroke-width="2"/>
        ${txt(145, 87, "Ag⁺", { size: 13.5, fill: C.silver })}

        ${bond(208, 82, 172, 82, { stroke: C.n, width: 2.2 })}
        <polygon points="177,77 167,82 177,87" fill="${C.n}"/>
        <circle cx="215" cy="79" r="2" fill="${C.n}"/><circle cx="215" cy="85" r="2" fill="${C.n}"/>
        ${txt(235, 86, "NH₃", { size: 13, fill: C.n })}
        ${txt(264, 88, "]⁺", { size: 28, weight: 400, fill: C.muted })}

        ${txt(145, 136, "Linearer Komplex (koordinative Bindung, Ag: +I)", { size: 10, fill: C.muted })}
      `
    );
  }

  function svgSilverMirror() {
    return svgWrap(
      "0 0 260 175",
      "Elementares Silber Ag⁰ als metallischer Spiegel",
      `
        ${[78, 128, 178].map((x) =>
          `<circle cx="${x}" cy="64" r="16" fill="${C.silver}" fill-opacity="0.22" stroke="${C.silver}" stroke-width="2"/>${txt(x, 69, "Ag⁰", { size: 11.5, fill: C.silver })}`
        ).join("")}
        ${[103, 153].map((x) =>
          `<circle cx="${x}" cy="96" r="16" fill="${C.silver}" fill-opacity="0.22" stroke="${C.silver}" stroke-width="2"/>${txt(x, 101, "Ag⁰", { size: 11.5, fill: C.silver })}`
        ).join("")}
        ${txt(128, 142, "Metallgitter Ag⁰↓ + 4 NH₃ (Silberspiegel)", { size: 10.5, fill: C.silver })}
      `
    );
  }

  // ---------- AMINO ACIDS / NINHYDRIN / PEPTIDES / BIURET ----------

  function svgGlycin() {
    return svgWrap(
      "0 0 280 185",
      "Strukturformel von Glycin (freie α-Aminosäure)",
      `
        <rect x="20" y="54" width="66" height="44" rx="10" fill="${C.n}" fill-opacity="0.11" stroke="${C.n}" stroke-width="1.5"/>
        <rect x="166" y="34" width="94" height="76" rx="10" fill="${C.o}" fill-opacity="0.10" stroke="${C.o}" stroke-width="1.5"/>
        ${txt(53, 81, "H₂N", { size: 14, fill: C.n })}
        ${bond(74, 76, 106, 76)}
        ${txt(116, 81, "C", { size: 14 })}
        ${txt(116, 62, "α", { size: 10, fill: C.accent })}
        ${bond(116, 86, 116, 112)}
        ${txt(116, 126, "H", { size: 12, fill: C.muted })}
        ${bond(116, 64, 116, 40)}
        ${txt(116, 32, "H", { size: 12, fill: C.muted })}
        ${bond(128, 76, 168, 76)}
        ${txt(178, 81, "C", { size: 14 })}
        ${doubleBond(184, 66, 198, 50, -2, -1, { stroke: C.o })}
        ${txt(208, 48, "O", { size: 13.5, fill: C.o })}
        ${bond(186, 82, 206, 96, { stroke: C.o })}
        ${txt(224, 104, "OH", { size: 13.5, fill: C.o })}
        ${txt(53, 114, "α-NH₂ frei", { size: 10, fill: C.n })}
        ${txt(214, 126, "α-COOH frei", { size: 10, fill: C.o })}
        ${txt(140, 162, "Beide Gruppen am selben α-C-Atom frei → Ninhydrin (+)", { size: 10, fill: C.accent })}
      `
    );
  }

  function svgNinhydrin() {
    return svgWrap(
      "0 0 260 185",
      "Strukturformel von Ninhydrin (2,2-Dihydroxyindan-1,3-dion)",
      `
        <!-- Benzene ring -->
        ${bond(48, 66, 48, 106)}
        ${bond(48, 106, 82, 126)}
        ${bond(82, 126, 116, 106)}
        ${bond(116, 106, 116, 66)}
        ${bond(116, 66, 82, 46)}
        ${bond(82, 46, 48, 66)}
        <circle cx="82" cy="86" r="18" fill="none" stroke="${C.bond}" stroke-width="1.6" stroke-dasharray="4 3"/>

        <!-- Fused 5-ring (C1=154,54; C2=176,86; C3=154,118) -->
        ${bond(116, 66, 154, 54)}
        ${bond(154, 54, 176, 86)}
        ${bond(176, 86, 154, 118)}
        ${bond(154, 118, 116, 106)}

        <!-- C1=O and C3=O -->
        ${doubleBond(154, 54, 164, 30, -2.5, -1, { stroke: C.o })}
        ${txt(170, 24, "O", { size: 13, fill: C.o })}
        ${doubleBond(154, 118, 164, 142, -2.5, 1, { stroke: C.o })}
        ${txt(170, 156, "O", { size: 13, fill: C.o })}

        <!-- C2(OH)2 -->
        ${bond(176, 86, 206, 70, { stroke: C.o })}
        ${txt(222, 70, "OH", { size: 12, fill: C.o })}
        ${bond(176, 86, 206, 102, { stroke: C.o })}
        ${txt(222, 108, "OH", { size: 12, fill: C.o })}
        ${txt(130, 174, "2,2-Dihydroxyindan-1,3-dion", { size: 10.5, fill: C.muted })}
      `
    );
  }

  function svgRuhemannsPurpur() {
    return svgWrap(
      "0 0 380 190",
      "Strukturformel von Ruhemanns Purpur (blauviolettes Anion)",
      `
        <!-- Left Indan-1,3-dion -->
        ${bond(24, 68, 24, 106)}
        ${bond(24, 106, 54, 124)}
        ${bond(54, 124, 84, 106)}
        ${bond(84, 106, 84, 68)}
        ${bond(84, 68, 54, 50)}
        ${bond(54, 50, 24, 68)}
        <circle cx="54" cy="87" r="15" fill="none" stroke="${C.bond}" stroke-width="1.4" stroke-dasharray="3 2"/>
        ${bond(84, 68, 118, 56)}
        ${bond(118, 56, 138, 87)}
        ${bond(138, 87, 118, 118)}
        ${bond(118, 118, 84, 106)}
        ${doubleBond(118, 56, 126, 34, -2, -1, { stroke: C.o })}
        ${txt(130, 28, "O", { size: 12, fill: C.o })}
        ${doubleBond(118, 118, 126, 140, -2, 1, { stroke: C.o })}
        ${txt(130, 152, "O", { size: 12, fill: C.o })}

        <!-- Central N-bridge (from alpha-NH2!) -->
        <rect x="134" y="64" width="112" height="44" rx="10" fill="${C.purple}" fill-opacity="0.13" stroke="${C.purple}" stroke-width="1.5"/>
        ${doubleBond(138, 87, 174, 87, 0, -2.5, { stroke: C.purple })}
        ${txt(190, 92, "N", { size: 15, fill: C.purple })}
        ${bond(204, 87, 242, 87, { stroke: C.purple, width: 2.5 })}

        <!-- Right Indan-1,3-dion enolate -->
        ${bond(242, 87, 262, 56)}
        ${bond(262, 56, 296, 68)}
        ${bond(296, 68, 296, 106)}
        ${bond(296, 106, 262, 118)}
        ${bond(262, 118, 242, 87)}
        ${bond(296, 68, 326, 50)}
        ${bond(326, 50, 356, 68)}
        ${bond(356, 68, 356, 106)}
        ${bond(356, 106, 326, 124)}
        ${bond(326, 124, 296, 106)}
        <circle cx="326" cy="87" r="15" fill="none" stroke="${C.bond}" stroke-width="1.4" stroke-dasharray="3 2"/>
        ${doubleBond(262, 56, 254, 34, 2, -1, { stroke: C.o })}
        ${txt(250, 28, "O", { size: 12, fill: C.o })}
        ${bond(262, 118, 254, 140, { stroke: C.o, width: 2.2 })}
        ${txt(248, 152, "O⁻", { size: 12, fill: C.o })}

        ${txt(190, 176, "Konjugiertes π-System über N-Brücke → blauviolett (Ruhemanns Purpur)", { size: 10, fill: C.purple })}
      `
    );
  }

  function svgDipeptid() {
    return svgWrap(
      "0 0 380 185",
      "Strukturformel eines Dipeptids (Gly–Ala) mit einer Peptidbindung",
      `
        <rect x="134" y="42" width="84" height="66" rx="10" fill="${C.purple}" fill-opacity="0.11" stroke="${C.purple}" stroke-width="1.5"/>
        ${txt(36, 84, "H₂N", { size: 13, fill: C.n })}
        ${bond(54, 79, 80, 79)}
        ${txt(95, 84, "CH₂", { size: 12.5 })}
        ${bond(112, 79, 138, 79)}

        <!-- Peptide bond 1 -->
        ${txt(148, 84, "C", { size: 13, fill: C.purple })}
        ${doubleBond(148, 68, 148, 52, 2.2, 0, { stroke: C.o })}
        ${txt(148, 46, "O", { size: 12.5, fill: C.o })}
        ${bond(158, 79, 190, 79, { stroke: C.purple, width: 2.4 })}
        ${txt(200, 84, "N", { size: 13, fill: C.n })}
        ${bond(200, 88, 200, 108)}
        ${txt(200, 120, "H", { size: 11.5, fill: C.muted })}

        ${bond(210, 79, 236, 79)}
        ${txt(246, 84, "CH", { size: 12.5 })}
        ${bond(246, 90, 246, 114)}
        ${txt(246, 128, "CH₃", { size: 11.5, fill: C.muted })}

        ${bond(260, 79, 286, 79)}
        ${txt(296, 84, "C", { size: 13 })}
        ${doubleBond(296, 68, 296, 52, 2.2, 0, { stroke: C.o })}
        ${txt(296, 46, "O", { size: 12.5, fill: C.o })}
        ${bond(306, 79, 326, 79, { stroke: C.o })}
        ${txt(342, 84, "OH", { size: 13, fill: C.o })}

        ${txt(176, 152, "Nur 1 Peptidbindung (–CO–NH–)", { size: 10.5, fill: C.purple })}
        ${txt(190, 170, "Keine freie α-COOH am N-Terminus → Ninhydrin (−), Biuret (−)", { size: 10, fill: C.block })}
      `
    );
  }

  function svgTripeptid() {
    return svgWrap(
      "0 0 400 185",
      "Strukturformel eines Tripeptids (Gly–Ala–Gly) mit zwei Peptidbindungen",
      `
        <rect x="92" y="36" width="66" height="58" rx="8" fill="${C.purple}" fill-opacity="0.11" stroke="${C.purple}" stroke-width="1.5"/>
        <rect x="220" y="36" width="66" height="58" rx="8" fill="${C.purple}" fill-opacity="0.11" stroke="${C.purple}" stroke-width="1.5"/>

        ${txt(26, 74, "H₂N", { size: 12, fill: C.n })}
        ${bond(42, 70, 62, 70)}
        ${txt(74, 74, "CH₂", { size: 11.5 })}
        ${bond(88, 70, 102, 70)}

        <!-- Peptide 1 -->
        ${txt(109, 74, "C", { size: 12, fill: C.purple })}
        ${doubleBond(109, 60, 109, 46, 2, 0, { stroke: C.o })}
        ${txt(109, 41, "O", { size: 11.5, fill: C.o })}
        ${bond(116, 70, 138, 70, { stroke: C.purple, width: 2.3 })}
        ${txt(146, 74, "NH", { size: 12, fill: C.n })}

        ${bond(158, 70, 174, 70)}
        ${txt(186, 74, "CH", { size: 11.5 })}
        ${bond(186, 80, 186, 104)}
        ${txt(186, 116, "CH₃", { size: 10.5, fill: C.muted })}
        ${bond(198, 70, 214, 70)}

        <!-- Peptide 2 -->
        ${txt(234, 74, "C", { size: 12, fill: C.purple })}
        ${doubleBond(234, 60, 234, 46, 2, 0, { stroke: C.o })}
        ${txt(234, 41, "O", { size: 11.5, fill: C.o })}
        ${bond(241, 70, 264, 70, { stroke: C.purple, width: 2.3 })}
        ${txt(272, 74, "NH", { size: 12, fill: C.n })}

        ${bond(284, 70, 300, 70)}
        ${txt(314, 74, "CH₂", { size: 11.5 })}
        ${bond(328, 70, 344, 70)}
        ${txt(364, 74, "COOH", { size: 12, fill: C.o })}

        ${txt(125, 146, "Peptidbindung 1", { size: 10, fill: C.purple })}
        ${txt(253, 146, "Peptidbindung 2", { size: 10, fill: C.purple })}
        ${txt(200, 168, "Ab 2 Peptidbindungen pro Molekül bildet sich der Biuret-Komplex", { size: 10, fill: C.accent })}
      `
    );
  }

  function svgPolypeptide() {
    return svgWrap(
      "0 0 380 185",
      "Polypeptid-Ausschnitt mit wiederkehrenden Peptidbindungen",
      `
        <rect x="110" y="38" width="76" height="58" rx="8" fill="${C.purple}" fill-opacity="0.11" stroke="${C.purple}" stroke-width="1.5"/>
        <rect x="246" y="38" width="76" height="58" rx="8" fill="${C.purple}" fill-opacity="0.11" stroke="${C.purple}" stroke-width="1.5"/>

        ${txt(26, 74, "…", { size: 15, fill: C.muted })}
        ${bond(38, 70, 56, 70)}
        ${txt(70, 74, "CH", { size: 12.5 })}
        ${bond(70, 80, 70, 104)}
        ${txt(70, 118, "R¹", { size: 11.5, fill: C.muted })}
        ${bond(84, 70, 116, 70)}

        ${txt(124, 74, "C", { size: 12.5, fill: C.purple })}
        ${doubleBond(124, 60, 124, 46, 2, 0, { stroke: C.o })}
        ${txt(124, 41, "O", { size: 11.5, fill: C.o })}
        ${bond(133, 70, 162, 70, { stroke: C.purple, width: 2.3 })}
        ${txt(172, 74, "NH", { size: 12, fill: C.n })}

        ${bond(186, 70, 206, 70)}
        ${txt(216, 74, "CH", { size: 12.5 })}
        ${bond(216, 80, 216, 104)}
        ${txt(216, 118, "R²", { size: 11.5, fill: C.muted })}
        ${bond(228, 70, 252, 70)}

        ${txt(260, 74, "C", { size: 12.5, fill: C.purple })}
        ${doubleBond(260, 60, 260, 46, 2, 0, { stroke: C.o })}
        ${txt(260, 41, "O", { size: 11.5, fill: C.o })}
        ${bond(269, 70, 298, 70, { stroke: C.purple, width: 2.3 })}
        ${txt(308, 74, "NH", { size: 12, fill: C.n })}
        ${bond(322, 70, 344, 70)}
        ${txt(356, 74, "…", { size: 15, fill: C.muted })}

        ${txt(190, 152, "N-Atome fest in –CO–NH– gebunden (keine freien α-COOH)", { size: 10, fill: C.muted })}
        ${txt(190, 170, "Ninhydrin (−) · Biuret (+) ab 2 Peptidbindungen", { size: 10, fill: C.purple })}
      `
    );
  }

  function svgBiuretComplex() {
    return svgWrap(
      "0 0 360 198",
      "Quadratisch-planarer Cu²⁺-Biuret-Chelatkomplex mit 4 deprotonierten Peptid-Stickstoffen",
      `
        ${txt(24, 102, "[", { size: 96, weight: 300, fill: C.muted })}
        ${txt(328, 102, "]²⁻", { size: 34, weight: 400, fill: C.muted })}

        <!-- Top left & right ligands -->
        ${txt(96, 46, "–CO–N⁻", { size: 12, fill: C.purple })}
        ${txt(264, 46, "N⁻–CO–", { size: 12, fill: C.purple })}
        <!-- Bottom left & right ligands -->
        ${txt(96, 152, "–CO–N⁻", { size: 12, fill: C.purple })}
        ${txt(264, 152, "N⁻–CO–", { size: 12, fill: C.purple })}

        <!-- Coordinate arrows to Cu2+ -->
        ${bond(122, 54, 160, 82, { stroke: C.purple, width: 2.2 })}
        <polygon points="154,84 164,85 159,76" fill="${C.purple}"/>
        ${bond(238, 54, 200, 82, { stroke: C.purple, width: 2.2 })}
        <polygon points="201,76 196,85 206,84" fill="${C.purple}"/>
        ${bond(122, 138, 160, 110, { stroke: C.purple, width: 2.2 })}
        <polygon points="159,116 164,107 154,108" fill="${C.purple}"/>
        ${bond(238, 138, 200, 110, { stroke: C.purple, width: 2.2 })}
        <polygon points="206,108 196,107 201,116" fill="${C.purple}"/>

        <!-- Peptide backbone arcs -->
        ${bond(58, 52, 58, 140, { stroke: C.muted, dash: "3 2" })}
        ${bond(302, 52, 302, 140, { stroke: C.muted, dash: "3 2" })}

        <!-- Central Cu2+ -->
        <circle cx="180" cy="96" r="22" fill="${C.purple}" fill-opacity="0.16" stroke="${C.purple}" stroke-width="2.2"/>
        ${txt(180, 101, "Cu²⁺", { size: 14, fill: C.purple })}

        ${txt(180, 184, "4 koordinative Bindungen (Donator: N⁻, Akzeptor: Cu²⁺) → rotviolett", { size: 10, fill: C.purple })}
      `
    );
  }

  // ---------- MODAL CONTENT BUILDER ----------

  function buildReducingSugarModal(experimentId, sampleId, labState) {
    const isBenedict = experimentId === "benedict-probe";
    const ready = Boolean(labState && labState.reagentAdded && labState.heated);
    const kicker = isBenedict
      ? "Benedict-Probe · Molekülstrukturen"
      : "Tollens-Probe (Silberspiegel) · Molekülstrukturen";

    const oxidantCard = isBenedict
      ? {
          step: "Reagenz / Produkt",
          name: ready ? "Kupfer(I)-oxid (Cu₂O↓)" : "Cu²⁺-Citrat-Chelatkomplex",
          badge: ready ? "Reduziert (Cu: +I)" : "Oxidationsmittel (Cu: +II)",
          svg: ready ? svgCu2O() : svgCitrateCu2(),
          caption: ready
            ? "Cu²⁺ nimmt 2 e⁻ auf und fällt als ziegelrotes Cu₂O↓ aus."
            : "Citrat komplexiert Cu²⁺ im Alkalischen, sodass vor dem Erhitzen kein Cu(OH)₂ ausfällt."
        }
      : {
          step: "Reagenz / Produkt",
          name: ready ? "Elementares Silber (Ag⁰↓)" : "Diamminsilber(I)-Komplex [Ag(NH₃)₂]⁺",
          badge: ready ? "Reduziert (Ag: 0)" : "Oxidationsmittel (Ag: +I)",
          svg: ready ? svgSilverMirror() : svgTollensComplex(),
          caption: ready
            ? "Ag⁺ nimmt je 1 e⁻ auf und scheidet sich als metallischer Silberspiegel ab; NH₃ wird frei."
            : "NH₃-Liganden stabilisieren Ag⁺ als linearen Komplex im alkalischen Milieu."
        };

    if (sampleId === "glucose") {
      return {
        kicker,
        title: "D-Glucose: Halbacetal-Öffnung & Oxidation der Aldehydgruppe",
        intro:
          "In Lösung steht die Ringform (Halbacetal) über Mutarotation im Gleichgewicht mit der offenkettigen Aldehydform – genau diese reduziert Cu²⁺ bzw. [Ag(NH₃)₂]⁺.",
        cards: [
          {
            step: "1. Ringform",
            name: "α-/β-D-Glucopyranose",
            badge: "Halbacetal",
            svg: svgGlucopyranose("alpha-beta"),
            caption: "Freies Halbacetal an C1 erlaubt die Ringöffnung im Gleichgewicht.",
            connector: "⇌"
          },
          {
            step: "2. Reaktive Form",
            name: "Offenkettige D-Glucose",
            badge: "Aldehyd (C1: +I)",
            svg: svgOpenGlucose(),
            caption: "Die freie –CHO-Gruppe wird durch das Reagenz bei 80 °C oxidiert.",
            connector: "→"
          },
          {
            step: "3. Oxidationsprodukt",
            name: "D-Gluconat",
            badge: "Carboxylat (C1: +III)",
            svg: svgGluconate(false),
            caption: "C1 gibt 2 e⁻ ab und wird im alkalischen Milieu zur Carboxylatgruppe oxidiert.",
            connector: "+"
          },
          oxidantCard
        ],
        takeaway:
          "Durch den Verbrauch der offenkettigen Form öffnet sich nach Le Chatelier laufend weiteres Halbacetal bis zum vollständigen Umsatz."
      };
    }

    if (sampleId === "fructose") {
      return {
        kicker,
        title: "D-Fructose: Keto-Enol-Tautomerie im alkalischen Milieu",
        intro:
          "Obwohl D-Fructose eine Ketose ist, verläuft die Probe im alkalischen Benedict- bzw. Tollens-Reagenz positiv.",
        cards: [
          {
            step: "1. Ringform",
            name: "β-D-Fructofuranose",
            badge: "Halbketal an C2",
            svg: svgFructofuranose(),
            caption: "Öffnet sich im Gleichgewicht zur offenkettigen Ketohexose.",
            connector: "⇌"
          },
          {
            step: "2. Offenkettig",
            name: "Offenkettige D-Fructose",
            badge: "Keton (C2=O)",
            svg: svgOpenFructose(),
            caption: "Ketone reagieren eigentlich nicht – OH⁻ katalysiert jedoch eine Umlagerung.",
            connector: "⇌"
          },
          {
            step: "3. Zwischenstufe",
            name: "Endiol-Zwischenstufe",
            badge: "Keto-Enol-Tautomerie",
            svg: svgEndiol(),
            caption: "Über das Endiol lagert sich ein Teil zu D-Glucose / D-Mannose (Aldosen) um.",
            connector: "⇌"
          },
          {
            step: "4. Reaktive Aldose",
            name: "Offenkettige Aldose",
            badge: "Aldehyd (C1: +I)",
            svg: svgOpenGlucose(),
            caption: "Die gebildete –CHO-Gruppe reduziert dann Cu²⁺ bzw. [Ag(NH₃)₂]⁺.",
            connector: "→"
          },
          oxidantCard
        ],
        takeaway:
          "Entscheidend für beide Nachweise ist das alkalische Milieu (OH⁻): Es ermöglicht die Keto-Enol-Tautomerie über das Endiol zur reduzierenden Aldose."
      };
    }

    if (sampleId === "maltose") {
      return {
        kicker,
        title: "Maltose: α-1,4-Disaccharid mit freiem Halbacetal",
        intro:
          "Maltose besteht aus zwei D-Glucose-Einheiten. Da nur C1 des linken Rings verknüpft ist, bleibt am rechten Ring ein freies Halbacetal erhalten.",
        cards: [
          {
            step: "1. Disaccharid",
            name: "Maltose (α-1,4)",
            badge: "1 freies Halbacetal",
            svg: svgMaltose(),
            caption: "Am rechten Baustein (C1′) liegt ein ungebundenes Halbacetal vor → Ringöffnung möglich.",
            connector: "⇌"
          },
          {
            step: "2. Ringöffnung",
            name: "Aldehydgruppe an C1′",
            badge: "Reduzierend",
            svg: svgOpenGlucose(),
            caption: "Der geöffnete Ring liefert eine freie –CHO-Gruppe als Elektronendonator.",
            connector: "→"
          },
          oxidantCard
        ],
        takeaway:
          "Deshalb zählt Maltose – anders als Saccharose – zu den reduzierenden Disacchariden."
      };
    }

    if (sampleId === "saccharose") {
      return {
        kicker,
        title: "Saccharose: Nicht-reduzierendes α-1,β-2-Vollacetal",
        intro:
          "In Saccharose sind beide anomeren Kohlenstoffatome (C1 von Glucose und C2′ von Fructose) über die glycosidische Bindung blockiert.",
        cards: [
          {
            step: "1. Disaccharid",
            name: "Saccharose",
            badge: "Vollacetal (blockiert)",
            svg: svgSaccharose(),
            caption: "Weder der Glucose- noch der Fructose-Ring kann sich zur offenkettigen Form öffnen.",
            connector: "✕"
          },
          {
            step: "2. Reagenz bleibt unverändert",
            name: isBenedict ? "Cu²⁺-Citrat (blau)" : "[Ag(NH₃)₂]⁺ (farblos)",
            badge: "Kein Elektronenübergang",
            svg: isBenedict ? svgCitrateCu2() : svgTollensComplex(),
            caption: isBenedict
              ? "Ohne freie Aldehydgruppe bleibt Cu²⁺ (+II) in Lösung → klar blau."
              : "Ohne freie Aldehydgruppe bleibt [Ag(NH₃)₂]⁺ gelöst → kein Silberspiegel."
          }
        ],
        takeaway:
          "Erst nach saurer oder enzymatischer Hydrolyse zu Glucose + Fructose würden beide Nachweise positiv ausfallen."
      };
    }

    if (sampleId === "staerke") {
      return {
        kicker,
        title: "Stärke (Amylose): Verschwindend wenige Endgruppen",
        intro:
          "Stärke-Makromoleküle bestehen aus hunderten bis tausenden α-1,4-verknüpften Glucose-Einheiten. Nur am allerletzten Baustein der langen Kette sitzt ein freies Halbacetal.",
        cards: [
          {
            step: "1. Polysaccharid",
            name: "Amylose-Kette",
            badge: "fast nur Vollacetale",
            svg: svgAmylose(),
            caption: "Die Konzentration freier Halbacetal-Endgruppen ist viel zu gering für eine sichtbare Reaktion.",
            connector: "✕"
          },
          {
            step: "2. Reagenz bleibt unverändert",
            name: isBenedict ? "Cu²⁺-Citrat (blau)" : "[Ag(NH₃)₂]⁺ (farblos)",
            badge: "Praktisch negativ",
            svg: isBenedict ? svgCitrateCu2() : svgTollensComplex(),
            caption: "Kein sichtbarer Niederschlag bzw. kein Silberspiegel (Nachweis über Iod-Probe)."
          }
        ],
        takeaway:
          "Für Polysaccharide wie Stärke ist nicht die Benedict-/Tollens-Probe, sondern die Iod-Probe (Einschlusskomplex) geeignet."
      };
    }

    return {
      kicker,
      title: "Blindprobe Wasser: Keine reduzierenden Gruppen",
      intro:
        "Reines Wasser dient als Negativkontrolle und zeigt die Eigenfarbe bzw. Klarheit des Reagenzes ohne Zucker.",
      cards: [
        {
          step: "1. Lösungsmittel",
          name: "Wasser (H₂O)",
          badge: "Kein Reduktionsmittel",
          svg: svgWater(),
          caption: "Enthält keine Aldehyd- oder Halbacetal-Gruppen.",
          connector: "✕"
        },
        {
          step: "2. Reagenz unverändert",
          name: isBenedict ? "Cu²⁺-Citrat (blau)" : "[Ag(NH₃)₂]⁺ (farblos)",
          badge: "Kontrolle negativ",
          svg: isBenedict ? svgCitrateCu2() : svgTollensComplex(),
          caption: isBenedict ? "Lösung bleibt auch bei 80 °C klar blau." : "Lösung bleibt klar, kein Silberspiegel."
        }
      ],
      takeaway:
        "Eine Blindprobe stellt sicher, dass das Reagenz nicht verunreinigt ist und spontan reagiert."
    };
  }

  function getMoleculeModalContent(experimentId, sampleId, labState) {
    if (experimentId === "benedict-probe" || experimentId === "tollens-probe") {
      return buildReducingSugarModal(experimentId, sampleId, labState);
    }

    if (experimentId === "god-test") {
      const kicker = "GOD-Test · Molekülstrukturen";
      if (sampleId === "glucose") {
        return {
          kicker,
          title: "β-D-Glucose: Enzymatische Oxidation durch Glucose-Oxidase (GOD)",
          intro:
            "Das aktive Zentrum der Glucose-Oxidase erkennt sterisch exakt die β-D-Glucopyranose (all-äquatoriale OH-Gruppen) und oxidiert sie zu D-Gluconsäure.",
          cards: [
            {
              step: "1. Substrat",
              name: "β-D-Glucopyranose",
              badge: "Passend (β-OH an C1)",
              svg: svgGlucopyranose("beta"),
              caption: "Alle Ring-Substituenten zeigen äquatorial nach außen – perfektes Schlüssel-Schloss-Profil.",
              connector: "→"
            },
            {
              step: "2. Produkt",
              name: "D-Gluconsäure",
              badge: "+ H₂O₂ (→ Farbstoff)",
              svg: svgGluconate(true),
              caption: "C1 wird oxidiert; das Nebenprodukt H₂O₂ färbt über Peroxidase das Testfeld grünblau."
            }
          ],
          takeaway:
            "α-D-Glucose wandelt sich in Lösung über Mutarotation laufend in β-D-Glucose um, sodass die gesamte Glucose nachgewiesen wird."
        };
      }
      if (sampleId === "fructose") {
        return {
          kicker,
          title: "D-Fructose: Fünfring passt nicht ins aktive Zentrum der GOD",
          intro:
            "Obwohl D-Fructose wie Glucose die Summenformel C₆H₁₂O₆ hat, bildet sie einen Fünfring (Furanose) mit anderer räumlicher Anordnung.",
          cards: [
            {
              step: "Probe",
              name: "β-D-Fructofuranose",
              badge: "✕ Keine Bindung an GOD",
              svg: svgFructofuranose(),
              caption: "Räumliche Struktur weicht von β-D-Glucopyranose ab → Testfeld bleibt hellgelb."
            }
          ],
          takeaway:
            "GOD unterscheidet zuverlässig zwischen Glucose und Fructose (anders als Benedict/Tollens!)."
        };
      }
      if (sampleId === "maltose") {
        return {
          kicker,
          title: "Maltose: Disaccharid ist zu groß für das aktive Zentrum",
          intro:
            "Obwohl Maltose aus zwei Glucose-Bausteinen besteht, passt das sperrige Disaccharid sterisch nicht in die Bindungstasche der GOD.",
          cards: [
            {
              step: "Probe",
              name: "Maltose (α-1,4-Disaccharid)",
              badge: "✕ Sterisch zu groß",
              svg: svgMaltose(),
              caption: "Das Testfeld bleibt gelb, weil keine enzymatische Oxidation stattfindet."
            }
          ],
          takeaway:
            "Erst eine Spaltung durch Maltase würde freie D-Glucose für den GOD-Test liefern."
        };
      }
      if (sampleId === "saccharose") {
        return {
          kicker,
          title: "Saccharose: Disaccharid passt nicht an GOD",
          intro:
            "Saccharose wird weder von der Glucose-Oxidase erkannt noch enthält sie eine freie Aldehydgruppe.",
          cards: [
            {
              step: "Probe",
              name: "Saccharose (Glc–Fru)",
              badge: "✕ Negativ",
              svg: svgSaccharose(),
              caption: "Sperriges Disaccharid bindet nicht an GOD → Testfeld bleibt gelb."
            }
          ],
          takeaway:
            "GOD reagiert hochspezifisch ausschließlich mit freier D-Glucose."
        };
      }
      return {
        kicker,
        title: "Blindprobe Wasser: Kein Substrat",
        intro: "Ohne D-Glucose entsteht kein H₂O₂ auf dem Teststreifen.",
        cards: [
          {
            step: "Kontrolle",
            name: "Wasser (H₂O)",
            badge: "Negativkontrolle",
            svg: svgWater(),
            caption: "Testfeld behält seine hellgelbe Ausgangsfarbe."
          }
        ],
        takeaway: "Dient als Vergleichsmaßstab für eine unverfärbte Testzone."
      };
    }

    if (experimentId === "iod-probe") {
      const kicker = "Iod-Probe (Lugolsche Lösung) · Molekülstrukturen";
      const heated = Boolean(labState && labState.heated);
      if (sampleId === "amylose") {
        return {
          kicker,
          title: "Amylose: α-1,4-Helix & Polyiodid-Einschlusskomplex",
          intro:
            "Die α-1,4-glycosidische Bindung erzwingt einen regelmäßigen Knick zwischen je zwei Glucose-Ringen, sodass sich eine hohle Schraube (Helix) formt.",
          cards: [
            {
              step: "1. Polysaccharid",
              name: "Amylose (α-1,4-Kette)",
              badge: heated ? "Bei 80 °C entwunden" : "6 Glc pro Windung",
              svg: svgAmylose(),
              caption: "Wasserstoffbrücken stabilisieren bei 20 °C eine Helix mit hydrophobem Innenkanal.",
              connector: heated ? "✕" : "+"
            },
            {
              step: "2. Gast-Ion",
              name: "Triiodid-Ion (I₃⁻ / I₅⁻)",
              badge: heated ? "Entweicht bei 80 °C" : "Tiefblauer Komplex",
              svg: svgTriiodide(),
              caption: heated
                ? "Bei 80 °C lösen sich die H-Brücken – die I₃⁻-Ketten gleiten aus der Helix (Entfärbung)."
                : "Lineare Polyiodid-Ketten lagern sich im Helix-Hohlraum ein → tiefblau."
            }
          ],
          takeaway:
            "Beim Abkühlen auf 20 °C faltet sich die Amylose-Helix erneut und schließt Polyiodid wieder ein (reversibel)."
        };
      }
      if (sampleId === "amylopektin") {
        return {
          kicker,
          title: "Amylopektin / Glykogen: α-1,6-Verzweigungen verkürzen die Helices",
          intro:
            "Zusätzliche α-1,6-Bindungen erzeugen Seitenäste. Dadurch entstehen nur kürzere gerade Helix-Abschnitte.",
          cards: [
            {
              step: "1. Verzweigte Kette",
              name: "Amylopektin (α-1,4 & α-1,6)",
              badge: "Verästelt",
              svg: svgAmylopektin(),
              caption: "An jeder α-1,6-Verzweigung wird die durchgehende Helix unterbrochen.",
              connector: "+"
            },
            {
              step: "2. Kürzere Iod-Ketten",
              name: "Triiodid-Ion (I₃⁻)",
              badge: heated ? "Bei 80 °C gelöst" : "Rotviolett",
              svg: svgTriiodide(),
              caption: "Kürzere eingelagerte Polyiodid-Ketten absorbieren anderes Licht → rotviolett bis rotbraun."
            }
          ],
          takeaway:
            "Die Kettenlänge der eingelagerten Polyiodid-Stäbchen bestimmt die beobachtete Farbe (tiefblau vs. rotviolett)."
        };
      }
      if (sampleId === "cellulose") {
        return {
          kicker,
          title: "Cellulose: β-1,4-Verknüpfung verhindert Helixbildung",
          intro:
            "Bei der β-1,4-Verknüpfung ist jeder zweite Glucose-Baustein um 180° gewendet – so entsteht ein völlig gestrecktes Band.",
          cards: [
            {
              step: "1. Gestrecktes Band",
              name: "Cellulose (β-1,4-Kette)",
              badge: "Keine Helix",
              svg: svgCellulose(),
              caption: "Zwischen benachbarten Ketten bilden sich feste H-Brücken (stabile Faser, kein Hohlraum).",
              connector: "✕"
            },
            {
              step: "2. Iod bleibt frei",
              name: "Triiodid-Ion (I₃⁻)",
              badge: "Gelbbraun (negativ)",
              svg: svgTriiodide(),
              caption: "Ohne Helix-Hohlraum keine Einlagerung – die Eigenfarbe von Lugol bleibt bestehen."
            }
          ],
          takeaway:
            "Allein der Konfigurationsunterschied α-1,4 vs. β-1,4 entscheidet über Helix (Stärke) vs. Faser (Cellulose)."
        };
      }
      if (sampleId === "glucose") {
        return {
          kicker,
          title: "D-Glucose: Einzelring ohne Helix-Hohlraum",
          intro: "Einzelne Monosaccharide bilden keine Makromolekül-Schraube.",
          cards: [
            {
              step: "1. Monosaccharid",
              name: "α-/β-D-Glucopyranose",
              badge: "Einzelmolekül",
              svg: svgGlucopyranose("alpha-beta"),
              caption: "Kein röhrenförmiger Hohlraum vorhanden.",
              connector: "✕"
            },
            {
              step: "2. Iod bleibt frei",
              name: "Triiodid-Ion (I₃⁻)",
              badge: "Negativ",
              svg: svgTriiodide(),
              caption: "Gelbbraune Eigenfarbe bleibt unverändert."
            }
          ],
          takeaway: "Die Iod-Probe weist erst langkettige, helikale Polysaccharide nach."
        };
      }
      return {
        kicker,
        title: "Blindprobe Wasser: Kein Polysaccharid",
        intro: "In reinem Wasser liegt I₃⁻ frei gelöst vor.",
        cards: [
          {
            step: "Lösungsmittel",
            name: "Wasser (H₂O)",
            badge: "Kontrolle",
            svg: svgWater(),
            caption: "Gelbbraune Eigenfarbe der Lugolschen Lösung.",
            connector: "+"
          },
          {
            step: "Reagenz",
            name: "Triiodid-Ion (I₃⁻)",
            badge: "Frei gelöst",
            svg: svgTriiodide(),
            caption: "Keine Komplexbildung."
          }
        ],
        takeaway: "Referenzfarbe für eine negative Iod-Probe."
      };
    }

    if (experimentId === "ninhydrin-nachweis") {
      const kicker = "Ninhydrin-Nachweis · Molekülstrukturen";
      if (sampleId === "glycin") {
        return {
          kicker,
          title: "Glycin + Ninhydrin → Ruhemanns Purpur",
          intro:
            "Nur freie α-Aminosäuren besitzen am selben α-C-Atom eine freie α-Aminogruppe und eine freie α-Carboxygruppe – Voraussetzung für Decarboxylierung und Farbstoffbildung.",
          cards: [
            {
              step: "1. Freie α-Aminosäure",
              name: "Glycin",
              badge: "α-NH₂ & α-COOH frei",
              svg: svgGlycin(),
              caption: "Das α-N wird eingebaut, die α-COOH entweicht bei 80 °C als CO₂↑.",
              connector: "+"
            },
            {
              step: "2. Reagenz (2×)",
              name: "Ninhydrin",
              badge: "2 Moleküle benötigt",
              svg: svgNinhydrin(),
              caption: "Kondensiert unter Wasserabspaltung mit dem Stickstoffatom der Aminosäure.",
              connector: "→"
            },
            {
              step: "3. Farbstoff (80 °C)",
              name: "Ruhemanns Purpur",
              badge: "Blauviolett (positiv)",
              svg: svgRuhemannsPurpur(),
              caption: "Ausgedehntes konjugiertes π-System über die zentrale =N–-Brücke absorbiert sichtbar."
            }
          ],
          takeaway:
            "Der restliche Molekülteil von Glycin verlässt die Reaktion als Aldehyd (Formaldehyd) und CO₂."
        };
      }
      if (sampleId === "dipeptid") {
        return {
          kicker,
          title: "Dipeptid (Gly–Ala): N-Terminus ohne freie α-Carboxygruppe",
          intro:
            "Auch wenn am N-Terminus noch eine –NH₂-Gruppe steht, ist die benachbarte Carboxygruppe in der Peptidbindung blockiert → Reaktion negativ!",
          cards: [
            {
              step: "1. Kurzes Peptid",
              name: "Dipeptid (Gly–Ala)",
              badge: "✕ Keine α-COOH am N-Terminus",
              svg: svgDipeptid(),
              caption: "Die Peptidbindung verhindert die nötige Decarboxylierung zu CO₂.",
              connector: "✕"
            },
            {
              step: "2. Reagenz",
              name: "Ninhydrin",
              badge: "Kein Ruhemanns Purpur",
              svg: svgNinhydrin(),
              caption: "Lösung bleibt farblos – weder Dipeptide noch längere Peptide werden blauviolett."
            }
          ],
          takeaway:
            "Wichtige Abitur-Falle: Ninhydrin weist KEINE Peptide oder Proteine nach, sondern ausschließlich freie α-Aminosäuren!"
        };
      }
      if (sampleId === "protein") {
        return {
          kicker,
          title: "Polypeptid / Protein: Aminogruppen im Peptidrückgrat gebunden",
          intro:
            "Proteine (wie Albumin oder Casein/Molkenproteine) besitzen nahezu keine freien α-Aminosäure-Einheiten.",
          cards: [
            {
              step: "1. Makromolekül",
              name: "Polypeptid-Ausschnitt",
              badge: "✕ Peptidbindungen blockieren",
              svg: svgPolypeptide(),
              caption: "Selbst am N-Terminus fehlt die freie α-COOH-Gruppe am selben C-Atom.",
              connector: "✕"
            },
            {
              step: "2. Reagenz",
              name: "Ninhydrin",
              badge: "Negativ (nur ggf. Trübung)",
              svg: svgNinhydrin(),
              caption: "Kein Ruhemanns Purpur; erst nach vollständiger Hydrolyse zu freien Aminosäuren positiv."
            }
          ],
          takeaway:
            "Für den Nachweis von Peptiden und Proteinen nutzt man komplementär die Biuret-Probe."
        };
      }
      return {
        kicker,
        title: "Blindprobe Wasser: Keine Aminogruppe",
        intro: "Ohne Stickstoff-Donator bleibt Ninhydrin unverändert.",
        cards: [
          {
            step: "Kontrolle",
            name: "Wasser (H₂O)",
            badge: "Kein N-Partner",
            svg: svgWater(),
            caption: "Keine Bildung von Ruhemanns Purpur.",
            connector: "✕"
          },
          {
            step: "Reagenz",
            name: "Ninhydrin",
            badge: "Farblos",
            svg: svgNinhydrin(),
            caption: "Bleibt als farblose Lösung zurück."
          }
        ],
        takeaway: "Negativkontrolle für den Wärmeschritt bei 80 °C."
      };
    }

    // biuret-probe
    const kicker = "Biuret-Probe · Molekülstrukturen";
    if (sampleId === "protein" || sampleId === "tripeptid") {
      const isTri = sampleId === "tripeptid";
      return {
        kicker,
        title: isTri
          ? "Tripeptid: Mindestvoraussetzung (2 Peptidbindungen) erfüllt"
          : "Protein / Polypeptid: Stabiler Cu²⁺-Chelatkomplex",
        intro:
          "Im stark alkalischen Milieu (NaOH) werden die Stickstoffatome der Peptidbindungen deprotoniert (–CO–N⁻–) und koordinieren Cu²⁺ quadratisch-planar.",
        cards: [
          {
            step: "1. Strukturmotiv",
            name: isTri ? "Tripeptid (Gly–Ala–Gly)" : "Polypeptid-Ausschnitt",
            badge: isTri ? "2 Peptidbindungen (Grenzfall)" : "Viele Peptidbindungen",
            svg: isTri ? svgTripeptid() : svgPolypeptide(),
            caption: "Mindestens 2 Peptidbindungen pro Molekül liefern zusammen 4 N-Donatoren für einen Chelatkomplex.",
            connector: "→"
          },
          {
            step: "2. Farbkomplex (NaOH + Cu²⁺)",
            name: "Biuret-Chelatkomplex",
            badge: "Rotviolett (positiv)",
            svg: svgBiuretComplex(),
            caption: "Vier deprotonierte Peptid-N wirken als Elektronenpaardonatoren auf zentrales Cu²⁺."
          }
        ],
        takeaway:
          "Im Labor empfiehlt es sich, die Proteinlösung mit NaOH vor der Cu²⁺-Zugabe im Wasserbad (ca. 60 °C) zu erwärmen (Denaturierung/Entfaltung legt die Peptidbindungen frei)."
      };
    }
    if (sampleId === "dipeptid") {
      return {
        kicker,
        title: "Dipeptid (Gly–Ala): Nur 1 Peptidbindung – zu wenig für Biuret",
        intro:
          "Ein Dipeptid enthält nur eine einzige Peptidbindung (–CO–NH–). Das reicht nicht für einen geschlossenen, stabilen rotvioletten Chelatkomplex.",
        cards: [
          {
            step: "Probe",
            name: "Dipeptid (Gly–Ala)",
            badge: "✕ Nur 1 Peptidbindung",
            svg: svgDipeptid(),
            caption: "Cu²⁺ bleibt hydratisiert bzw. schwach komplexiert → Lösung bleibt hellblau."
          }
        ],
        takeaway:
          "Spannender Vergleich: Ein Dipeptid ist sowohl bei Ninhydrin ALS AUCH bei Biuret negativ!"
      };
    }
    if (sampleId === "glycin") {
      return {
        kicker,
        title: "Glycin: 0 Peptidbindungen → Biuret-Probe negativ",
        intro:
          "Freie Aminosäuren besitzen noch gar keine Peptidbindung (–CO–NH–).",
        cards: [
          {
            step: "Probe",
            name: "Glycin (freie α-Aminosäure)",
            badge: "✕ 0 Peptidbindungen",
            svg: svgGlycin(),
            caption: "Kein Biuret-Komplex → Lösung bleibt hellblau (Nachweis stattdessen mit Ninhydrin!)."
          }
        ],
        takeaway:
          "Ninhydrin (freie α-Aminosäuren) und Biuret (≥ 2 Peptidbindungen) ergänzen sich perfekt."
      };
    }
    return {
      kicker,
      title: "Blindprobe Wasser: Keine Peptidbindungen",
      intro: "Ohne Peptidbindungen bleibt die alkalische Cu²⁺-Lösung hellblau.",
      cards: [
        {
          step: "Kontrolle",
          name: "Wasser (H₂O)",
          badge: "Negativkontrolle",
          svg: svgWater(),
          caption: "Lösung zeigt nur die hellblaue Farbe von Cu²⁺."
        }
      ],
      takeaway: "Vergleichsfarbe für negative Proben."
    };
  }

  root.MOLECULE_STRUCTURES = {
    getMoleculeModalContent
  };
})(typeof window !== "undefined" ? window : globalThis);
