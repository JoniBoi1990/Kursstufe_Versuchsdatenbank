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
    // mode: "beta" | "alpha-beta" | "iod"
    const isEq = mode === "alpha-beta";
    const isIod = mode === "iod";
    const c1Top = isEq ? "OH / H" : mode === "beta" ? "OH" : "OH / H";
    const c1Bot = isEq ? "H / OH" : mode === "beta" ? "H" : "H / OH";
    const c1Color = isIod ? C.bond : C.accent;
    const footer =
      mode === "beta"
        ? "β-OH an C1 (passt exakt in GOD)"
        : isIod
          ? "Einzelring · kein Helix-Hohlraum"
          : "Halbacetal-OH an C1 (Ringöffnung möglich)";

    return svgWrap(
      "0 0 276 202",
      "Haworth-Strukturformel von D-Glucopyranose",
      `
        ${isIod ? "" : `<circle cx="192" cy="70" r="24" fill="${c1Color}" fill-opacity="0.11" stroke="${c1Color}" stroke-width="1.5" stroke-dasharray="3 2"/>`}
        <!-- Ring bonds -->
        ${bond(60, 98, 92, 56)}
        ${bond(92, 56, 142, 56)}
        ${bond(170, 68, 190, 98)}
        ${bond(190, 98, 156, 140, { width: 2.8 })}
        ${bond(92, 140, 156, 140, { width: 4.2 })}
        ${bond(60, 98, 92, 140, { width: 2.8 })}
        ${txt(156, 60, "O", { fill: C.o, size: 13 })}

        <!-- C5: CH2OH up, H down -->
        ${bond(92, 56, 92, 30)}
        ${txt(92, 22, "CH₂OH", { size: 11.5 })}
        ${txt(128, 22, "C6", { size: 9.5, fill: C.muted })}
        ${txt(74, 52, "C5", { size: 9.5, fill: C.muted })}
        ${bond(92, 56, 92, 76)}
        ${txt(92, 88, "H", { size: 11, fill: C.muted })}

        <!-- C4: H up, HO down -->
        ${txt(40, 102, "C4", { size: 9.5, fill: C.muted })}
        ${bond(60, 98, 60, 70)}
        ${txt(60, 63, "H", { size: 11, fill: C.muted })}
        ${bond(60, 98, 60, 126)}
        ${txt(60, 139, "HO", { size: 12, fill: C.o })}

        <!-- C3: OH up, H down -->
        ${txt(72, 152, "C3", { size: 9.5, fill: C.muted })}
        ${bond(92, 140, 92, 118)}
        ${txt(92, 112, "OH", { size: 12, fill: C.o })}
        ${bond(92, 140, 92, 166)}
        ${txt(92, 179, "H", { size: 11, fill: C.muted })}

        <!-- C2: H up, OH down -->
        ${txt(174, 152, "C2", { size: 9.5, fill: C.muted })}
        ${bond(156, 140, 156, 118)}
        ${txt(156, 112, "H", { size: 11, fill: C.muted })}
        ${bond(156, 140, 156, 166)}
        ${txt(156, 179, "OH", { size: 12, fill: C.o })}

        <!-- C1 (anomeric) -->
        ${bond(190, 98, 190, 68, { stroke: c1Color, width: isIod ? 2 : 2.3 })}
        ${txt(202, 60, c1Top, { size: 11.5, fill: isIod ? C.o : c1Color })}
        ${bond(190, 98, 190, 126)}
        ${txt(198, 139, c1Bot, { size: 11, fill: C.muted })}
        ${txt(218, 102, "C1", { size: 10.5, fill: c1Color })}
        ${txt(138, 195, footer, { size: 10, fill: isIod ? C.muted : c1Color })}
      `
    );
  }

  function svgFructofuranose(mode) {
    // mode: "reducing" | "god"
    const isRed = mode !== "god";
    const c2Color = isRed ? C.metal : C.o;
    const footer = isRed
      ? "Halbketal an C2 → Ringöffnung möglich"
      : "Fünfring (Furanose) ≠ β-D-Glucopyranose";

    return svgWrap(
      "0 0 276 202",
      "Haworth-Strukturformel von β-D-Fructofuranose",
      `
        ${isRed ? `<circle cx="194" cy="56" r="22" fill="${C.metal}" fill-opacity="0.11" stroke="${C.metal}" stroke-width="1.5" stroke-dasharray="3 2"/>` : ""}
        <!-- 5-ring -->
        ${bond(74, 88, 118, 56)}
        ${bond(144, 56, 188, 88)}
        ${bond(188, 88, 164, 138, { width: 2.8 })}
        ${bond(98, 138, 164, 138, { width: 4.2 })}
        ${bond(74, 88, 98, 138, { width: 2.8 })}
        ${txt(131, 54, "O", { fill: C.o, size: 13 })}

        <!-- C5 -->
        ${txt(54, 92, "C5", { size: 9.5, fill: C.muted })}
        ${bond(74, 88, 74, 58)}
        ${txt(66, 49, "HOH₂C", { size: 11 })}
        ${txt(40, 36, "C6", { size: 9.5, fill: C.muted })}
        ${bond(74, 88, 74, 114)}
        ${txt(74, 126, "H", { size: 11, fill: C.muted })}

        <!-- C4 -->
        ${txt(78, 152, "C4", { size: 9.5, fill: C.muted })}
        ${bond(98, 138, 98, 115)}
        ${txt(98, 108, "H", { size: 11, fill: C.muted })}
        ${bond(98, 138, 98, 165)}
        ${txt(98, 178, "OH", { size: 12, fill: C.o })}

        <!-- C3 -->
        ${txt(184, 152, "C3", { size: 9.5, fill: C.muted })}
        ${bond(164, 138, 164, 115)}
        ${txt(164, 108, "HO", { size: 12, fill: C.o })}
        ${bond(164, 138, 164, 165)}
        ${txt(164, 178, "H", { size: 11, fill: C.muted })}

        <!-- C2 (anomeric hemiketal) -->
        ${bond(188, 88, 188, 58, { stroke: c2Color, width: isRed ? 2.3 : 2 })}
        ${txt(198, 50, "OH", { size: 12, fill: c2Color })}
        ${bond(188, 88, 188, 118)}
        ${txt(210, 129, "CH₂OH", { size: 11 })}
        ${txt(244, 129, "C1", { size: 9.5, fill: C.muted })}
        ${txt(214, 92, "C2", { size: 10.5, fill: isRed ? C.metal : C.muted })}
        ${txt(138, 195, footer, { size: 10, fill: isRed ? C.metal : C.muted })}
      `
    );
  }

  function svgMaltose(mode) {
    // mode: "reducing" | "god"
    const isRed = mode !== "god";
    const bridgeColor = isRed ? C.accent : C.bond;
    const footer = isRed
      ? "C1′: freies Halbacetal → Ringöffnung"
      : "Disaccharid (α-1,4): sterisch zu groß für GOD";

    return svgWrap(
      "0 0 390 202",
      isRed
        ? "Haworth-Strukturformel von Maltose mit markierten Verknüpfungs- und Halbacetal-C-Atomen"
        : "Haworth-Strukturformel von Maltose (α-1,4-Disaccharid)",
      `
        ${isRed ? `<circle cx="334" cy="70" r="22" fill="${C.accent}" fill-opacity="0.12" stroke="${C.accent}" stroke-width="1.5" stroke-dasharray="3 2"/>` : ""}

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
        ${txt(150, 92, "C1", { size: 10, fill: bridgeColor })}

        <!-- alpha-1,4 glycosidic link -->
        ${bond(136, 96, 136, 122, { stroke: bridgeColor, width: 2.2 })}
        ${bond(136, 122, 162, 122, { stroke: bridgeColor, width: 2.2 })}
        ${txt(174, 126, "O", { fill: C.o, size: 12.5 })}
        ${bond(186, 122, 206, 96, { stroke: bridgeColor, width: 2.2 })}
        ${txt(174, 148, "α-1,4", { size: 10, fill: bridgeColor })}

        <!-- Right Glc ring -->
        ${txt(194, 92, "C4′", { size: 10, fill: bridgeColor })}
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

        <!-- C1' anomeric OH -->
        ${bond(314, 96, 314, 68, { stroke: isRed ? C.accent : C.bond, width: isRed ? 2.3 : 2 })}
        ${txt(334, 66, "OH / H", { size: 11, fill: isRed ? C.accent : C.o })}
        ${bond(314, 96, 314, 122)}
        ${txt(324, 135, "H / OH", { size: 10, fill: C.muted })}
        ${txt(342, 100, "C1′", { size: 10.5, fill: isRed ? C.accent : C.muted })}
        ${txt(195, 193, footer, { size: 10.5, fill: isRed ? C.accent : C.muted })}
      `
    );
  }

  function svgOpenMaltose(isOxidized) {
    // Left alpha-D-Glucopyranose linked alpha-1,4 to C4' of opened right Glucose unit (C1' at right)
    const c1Color = isOxidized ? C.purple : C.accent;
    const c1Tag = isOxidized ? "Carboxylat (+III)" : "Aldehyd (OZ +I)";
    return svgWrap(
      "0 0 390 206",
      isOxidized
        ? "Oxidierte Maltose (Maltobionat) mit Carboxylatgruppe an C1′"
        : "Geöffnete Maltose mit freier Aldehydgruppe an C1′",
      `
        <rect x="282" y="54" width="90" height="86" rx="10" fill="${c1Color}" fill-opacity="0.11" stroke="${c1Color}" stroke-width="1.5"/>

        <!-- Left Glc ring -->
        ${bond(22, 102, 44, 66)}
        ${bond(44, 66, 82, 66)}
        ${bond(104, 76, 118, 102)}
        ${bond(118, 102, 96, 136, { width: 2.5 })}
        ${bond(44, 136, 96, 136, { width: 3.8 })}
        ${bond(22, 102, 44, 136, { width: 2.5 })}
        ${txt(92, 70, "O", { fill: C.o, size: 12 })}
        ${bond(44, 66, 44, 42)}
        ${txt(44, 34, "CH₂OH", { size: 10 })}
        ${bond(22, 102, 22, 124)}
        ${txt(20, 136, "HO", { size: 10.5, fill: C.o })}
        ${bond(44, 136, 44, 117)}
        ${txt(44, 112, "OH", { size: 10, fill: C.o })}
        ${bond(96, 136, 96, 156)}
        ${txt(96, 168, "OH", { size: 10, fill: C.o })}
        ${txt(130, 96, "C1", { size: 10, fill: C.accent })}

        <!-- alpha-1,4 link to C4' -->
        ${bond(118, 102, 118, 126, { stroke: C.accent, width: 2.2 })}
        ${bond(118, 126, 144, 126, { stroke: C.accent, width: 2.2 })}
        ${txt(156, 130, "O", { fill: C.o, size: 12 })}
        ${bond(168, 126, 190, 104, { stroke: C.accent, width: 2.2 })}
        ${txt(156, 148, "α-1,4", { size: 9.5, fill: C.accent })}

        <!-- Opened right Glucose chain: C6' - C5' - C4' - C3' - C2' - C1' -->
        ${txt(176, 98, "C4′", { size: 10, fill: C.accent })}
        ${bond(190, 104, 214, 68)}
        ${bond(214, 68, 214, 36)}
        ${txt(214, 26, "CH₂OH (C6′)", { size: 10 })}
        ${txt(196, 66, "C5′", { size: 9.5, fill: C.muted })}
        ${bond(214, 68, 242, 68)}
        ${txt(258, 72, "OH", { size: 11, fill: C.o })}

        ${bond(190, 104, 224, 136)}
        ${txt(210, 148, "C3′", { size: 9.5, fill: C.muted })}
        ${bond(224, 136, 224, 114)}
        ${txt(224, 108, "OH", { size: 10.5, fill: C.o })}

        ${bond(224, 136, 264, 136)}
        ${txt(264, 124, "C2′", { size: 9.5, fill: C.muted })}
        ${bond(264, 136, 264, 160)}
        ${txt(264, 172, "OH", { size: 10.5, fill: C.o })}

        ${bond(264, 136, 298, 102)}
        ${txt(302, 106, "C1′", { size: 11, fill: c1Color })}
        ${doubleBond(312, 94, 336, 76, -1.5, -2, { stroke: C.o })}
        ${txt(348, 78, "O", { size: 12.5, fill: C.o })}
        ${isOxidized
          ? `${bond(312, 108, 336, 124, { stroke: C.o })}
             ${txt(350, 128, "O⁻", { size: 12.5, fill: C.o })}`
          : `${bond(298, 112, 298, 132, { stroke: C.accent })}
             ${txt(298, 145, "H", { size: 11.5, fill: C.accent })}`}

        ${txt(327, 46, c1Tag, { size: 10, fill: c1Color })}
        ${txt(195, 195, isOxidized ? "C1′ gibt 2 e⁻ ab → Maltobionat (Carboxylat)" : "Ringöffnung am rechten Baustein legt –CHO an C1′ frei", { size: 10, fill: c1Color })}
      `
    );
  }

  function svgSaccharose(mode) {
    // alpha-D-Glucopyranose-(1->2)-beta-D-Fructofuranose (flipped horizontally: C5' CH2OH points DOWN!)
    const isRed = mode !== "god";
    const bridgeColor = isRed ? C.block : C.bond;
    const footer = isRed
      ? "C1 & C2′ im α-1,β-2-Vollacetal blockiert (✕ Ringöffnung)"
      : "Disaccharid (Glc–Fru): passt nicht ins aktive Zentrum";

    return svgWrap(
      "0 0 390 202",
      "Haworth-Strukturformel von Saccharose mit markiertem C1 und C2′ im α-1,β-2-Vollacetal",
      `
        ${isRed ? `<rect x="120" y="100" width="124" height="44" rx="10" fill="${C.block}" fill-opacity="0.10" stroke="${C.block}" stroke-width="1.5" stroke-dasharray="3 2"/>` : ""}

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
        ${txt(148, 92, "C1", { size: 10.5, fill: bridgeColor })}

        <!-- Vollacetal C1-O-C2' bridge -->
        ${bond(134, 96, 134, 124, { stroke: bridgeColor, width: 2.5 })}
        ${bond(134, 124, 170, 124, { stroke: bridgeColor, width: 2.5 })}
        ${txt(183, 128, "O", { fill: isRed ? C.block : C.o, size: 13 })}
        ${bond(196, 124, 232, 124, { stroke: bridgeColor, width: 2.5 })}
        ${bond(232, 124, 232, 92, { stroke: bridgeColor, width: 2.5 })}
        ${txt(183, 156, "α-1,β-2-Vollacetal", { size: 9.5, fill: bridgeColor })}

        <!-- Right flipped beta-Fru (C2' on left, C5' CH2OH DOWN!) -->
        ${txt(214, 92, "C2′", { size: 10.5, fill: bridgeColor })}
        ${bond(232, 92, 270, 62)}
        ${bond(296, 62, 334, 92)}
        ${bond(334, 92, 314, 134, { width: 2.6 })}
        ${bond(252, 134, 314, 134, { width: 4 })}
        ${bond(232, 92, 252, 134, { width: 2.6 })}
        ${txt(283, 60, "O", { fill: C.o, size: 12.5 })}

        <!-- C2': CH2OH (C1') UP -->
        ${bond(232, 92, 232, 62)}
        ${txt(226, 52, "HOH₂C", { size: 10.5 })}
        <!-- C3': OH DOWN -->
        ${bond(252, 134, 252, 156)}
        ${txt(252, 168, "OH", { size: 10.5, fill: C.o })}
        <!-- C4': OH UP -->
        ${bond(314, 134, 314, 114)}
        ${txt(314, 108, "OH", { size: 10.5, fill: C.o })}
        <!-- C5': H UP, CH2OH (C6') DOWN -->
        ${bond(334, 92, 334, 68)}
        ${txt(334, 60, "H", { size: 10.5, fill: C.muted })}
        ${bond(334, 92, 334, 124)}
        ${txt(344, 138, "CH₂OH", { size: 10.5 })}
        ${txt(354, 96, "C5′", { size: 9.5, fill: C.muted })}

        ${txt(195, 193, footer, { size: 10, fill: isRed ? C.block : C.muted })}
      `
    );
  }

  // ---------- FISCHER / OPEN-CHAIN ----------

  function svgOpenGlucose() {
    return svgWrap(
      "0 0 245 205",
      "Offenkettige D-Glucose in Fischer-Projektion mit Aldehydgruppe an C1",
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
        ${txt(186, 64, "C2", { size: 9.5, fill: C.muted })}

        <!-- C3: HO - H -->
        ${bond(84, 88, 146, 88)}
        ${txt(71, 92, "HO", { size: 11.5, fill: C.o })}
        ${txt(156, 92, "H", { size: 11.5, fill: C.muted })}
        ${txt(186, 92, "C3", { size: 9.5, fill: C.muted })}

        <!-- C4: H - OH -->
        ${bond(84, 116, 146, 116)}
        ${txt(74, 120, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 120, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 120, "C4", { size: 9.5, fill: C.muted })}

        <!-- C5: H - OH -->
        ${bond(84, 144, 146, 144)}
        ${txt(74, 148, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 148, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 148, "C5", { size: 9.5, fill: C.muted })}

        <!-- C6 -->
        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(154, 186, "C6", { size: 9.5, fill: C.muted })}
        ${txt(204, 26, "Aldehyd", { size: 10, fill: C.accent })}
        ${txt(204, 38, "OZ +I", { size: 10, fill: C.accent })}
      `
    );
  }

  function svgGluconate(isAcid) {
    const label = isAcid ? "Gluconsäure" : "Carboxylat";
    return svgWrap(
      "0 0 245 205",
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
        ${txt(186, 64, "C2", { size: 9.5, fill: C.muted })}

        ${bond(84, 88, 146, 88)}
        ${txt(71, 92, "HO", { size: 11.5, fill: C.o })}
        ${txt(156, 92, "H", { size: 11.5, fill: C.muted })}
        ${txt(186, 92, "C3", { size: 9.5, fill: C.muted })}

        ${bond(84, 116, 146, 116)}
        ${txt(74, 120, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 120, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 120, "C4", { size: 9.5, fill: C.muted })}

        ${bond(84, 144, 146, 144)}
        ${txt(74, 148, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 148, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 148, "C5", { size: 9.5, fill: C.muted })}

        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(154, 186, "C6", { size: 9.5, fill: C.muted })}
        ${txt(208, 26, label, { size: 10, fill: C.purple })}
        ${txt(208, 38, "C1: +III", { size: 10, fill: C.purple })}
      `
    );
  }

  function svgOpenFructose() {
    return svgWrap(
      "0 0 245 205",
      "Offenkettige D-Fructose in Fischer-Projektion (Ketohexose)",
      `
        ${txt(115, 24, "CH₂OH", { size: 11.5 })}
        ${txt(154, 24, "C1", { size: 9.5, fill: C.muted })}
        ${bond(115, 30, 115, 172)}

        <rect x="78" y="42" width="90" height="32" rx="8" fill="${C.metal}" fill-opacity="0.12" stroke="${C.metal}" stroke-width="1.5"/>
        ${txt(115, 62, "C2", { size: 11, fill: C.metal })}
        ${doubleBond(126, 58, 146, 58, 0, -2.5, { stroke: C.o })}
        ${txt(156, 62, "O", { size: 12.5, fill: C.o })}

        ${bond(84, 88, 146, 88)}
        ${txt(71, 92, "HO", { size: 11.5, fill: C.o })}
        ${txt(156, 92, "H", { size: 11.5, fill: C.muted })}
        ${txt(186, 92, "C3", { size: 9.5, fill: C.muted })}

        ${bond(84, 116, 146, 116)}
        ${txt(74, 120, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 120, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 120, "C4", { size: 9.5, fill: C.muted })}

        ${bond(84, 144, 146, 144)}
        ${txt(74, 148, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 148, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 148, "C5", { size: 9.5, fill: C.muted })}

        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(154, 186, "C6", { size: 9.5, fill: C.muted })}
        ${txt(206, 54, "Ketogruppe", { size: 10, fill: C.metal })}
        ${txt(206, 66, "(C=O an C2)", { size: 9.5, fill: C.muted })}
      `
    );
  }

  function svgEndiol() {
    return svgWrap(
      "0 0 245 205",
      "Endiol-Zwischenstufe der Keto-Enol-Tautomerie zwischen C1 und C2",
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
        ${txt(186, 102, "C3", { size: 9.5, fill: C.muted })}

        ${bond(84, 124, 146, 124)}
        ${txt(74, 128, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 128, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 128, "C4", { size: 9.5, fill: C.muted })}

        ${bond(84, 148, 146, 148)}
        ${txt(74, 152, "H", { size: 11.5, fill: C.muted })}
        ${txt(159, 152, "OH", { size: 11.5, fill: C.o })}
        ${txt(186, 152, "C5", { size: 9.5, fill: C.muted })}

        ${txt(115, 186, "CH₂OH", { size: 12 })}
        ${txt(154, 186, "C6", { size: 9.5, fill: C.muted })}
        ${txt(212, 44, "Endiol", { size: 10.5, fill: C.accent })}
        ${txt(212, 56, "C1=C2", { size: 10, fill: C.accent })}
      `
    );
  }

  // ---------- POLYSACCHARIDE CHAINS ----------

  function miniHex(cx, cy, r, fill, stroke, strokeWidth) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon points="${pts.join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth || 1.6}"/>`;
  }

  function svgAmylose(mode) {
    if (mode === "reducing") {
      const leftHexes = [34, 58, 82, 106, 130, 154]
        .map((x, idx) =>
          (idx > 0 ? bond(x - 15.5, 49, x - 8.5, 49, { stroke: C.block, width: 1.5 }) : "") +
          miniHex(x, 49, 8.5, "none", C.block, 1.5)
        )
        .join("");
      const rightHexes = [196, 220, 244, 268, 292, 316, 340, 364, 388]
        .map((x, idx) =>
          (idx > 0 ? bond(x - 15.5, 49, x - 8.5, 49, { stroke: C.block, width: 1.5 }) : "") +
          miniHex(x, 49, 8.5, "none", C.block, 1.5)
        )
        .join("");

      return svgWrap(
        "0 0 480 264",
        "Amylose-Kette: lange Polymerkette aus hunderten bis tausenden α-1,4-Vollacetalen und genau einem geöffneten Kettenende mit freier Aldehydgruppe an C1′",
        `
          <!-- Top overview strip: full macromolecule scale -->
          <rect x="14" y="8" width="452" height="66" rx="10" fill="${C.bond}" fill-opacity="0.03" stroke="${C.bond}" stroke-opacity="0.16"/>
          ${txt(206, 21, "Lange Kette: n ≈ 300–1000 Vollacetal-Ringe (α-1,4)", { size: 10, fill: C.block })}
          ${txt(438, 21, "1 Ende", { size: 10, fill: C.accent })}
          ${leftHexes}
          ${txt(175, 53, "…", { size: 14, fill: C.block })}
          ${rightHexes}

          <!-- Mini Fischer chain block at terminal end (Vorschlag 1) -->
          <rect x="415" y="27" width="40" height="43" rx="6" fill="${C.accent}" fill-opacity="0.08" stroke="${C.accent}" stroke-opacity="0.75" stroke-width="1.3" stroke-dasharray="3 2"/>
          <rect x="421" y="29.5" width="28" height="10" rx="3" fill="${C.accent}" fill-opacity="0.16" stroke="${C.accent}" stroke-width="1.1"/>
          ${txt(435, 37, "CHO", { size: 6.5, fill: C.accent })}
          <line x1="435" y1="39.5" x2="435" y2="61" stroke="${C.accent}" stroke-width="1.6"/>
          <line x1="430" y1="44" x2="443" y2="44" stroke="${C.accent}" stroke-width="1.3"/>
          <line x1="427" y1="49" x2="440" y2="49" stroke="${C.accent}" stroke-width="1.3"/>
          ${bond(396.5, 49, 435, 49, { stroke: C.accent, width: 1.8 })}
          <line x1="430" y1="55" x2="443" y2="55" stroke="${C.accent}" stroke-width="1.3"/>
          ${txt(435, 67, "CH₂OH", { size: 5.8, fill: C.accent })}

          <!-- Bracket & caption pointing into structural zoom (clear gap above CH2OH) -->
          ${txt(240, 90, "Ausschnitt des Kettenendes (Strukturformel):", { size: 10, fill: C.muted })}

          <!-- Polymer repeat bracket [ ... ]_n -->
          <path d="M 28,116 H 20 V 218 H 28" fill="none" stroke="${C.block}" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M 148,116 H 156 V 218 H 148" fill="none" stroke="${C.block}" stroke-width="2.2" stroke-linecap="round"/>
          ${txt(164, 222, "n", { size: 12, fill: C.block })}

          <!-- Incoming glycosidic bond inside bracket -->
          ${bond(28, 166, 44, 166, { stroke: C.block })}
          ${txt(36, 158, "C4", { size: 9.5, fill: C.block })}

          <!-- Unit 1 (internal Vollacetal repeat unit) -->
          ${bond(44, 166, 62, 134)}
          ${bond(62, 134, 96, 134)}
          ${bond(117, 143, 134, 166)}
          ${bond(134, 166, 114, 198, { width: 2.5 })}
          ${bond(62, 198, 114, 198, { width: 3.8 })}
          ${bond(44, 166, 62, 198, { width: 2.5 })}
          ${txt(107, 138, "O", { fill: C.o, size: 11.5 })}
          ${bond(62, 134, 62, 114)}
          ${txt(62, 108, "CH₂OH", { size: 9 })}
          ${txt(145, 160, "C1", { size: 9.5, fill: C.block })}
          ${txt(88, 232, "n ≈ 300–1000× Vollacetal", { size: 9.5, fill: C.block })}

          <!-- alpha-1,4 Vollacetal link to C4' -->
          ${bond(134, 166, 134, 190, { stroke: C.block })}
          ${bond(134, 190, 160, 190, { stroke: C.block })}
          ${txt(170, 194, "O", { fill: C.block, size: 11.5 })}
          ${bond(180, 190, 196, 168, { stroke: C.block })}
          ${txt(170, 210, "α-1,4", { size: 9, fill: C.block })}

          <!-- Unit 2 (opened terminal Glucose unit in Maltose style: C6' - C5' - C4' - C3' - C2' - C1') -->
          ${txt(186, 159, "C4′", { size: 9.5, fill: C.accent })}
          ${bond(196, 168, 218, 134)}
          ${bond(218, 134, 218, 113)}
          ${txt(218, 106, "CH₂OH (C6′)", { size: 9 })}
          ${txt(202, 132, "C5′", { size: 9, fill: C.muted })}
          ${bond(218, 134, 244, 134)}
          ${txt(257, 138, "OH", { size: 10, fill: C.o })}

          ${bond(196, 168, 228, 196)}
          ${txt(215, 208, "C3′", { size: 9, fill: C.muted })}
          ${bond(228, 196, 228, 176)}
          ${txt(228, 170, "OH", { size: 9.5, fill: C.o })}

          ${bond(228, 196, 266, 196)}
          ${txt(266, 185, "C2′", { size: 9, fill: C.muted })}
          ${bond(266, 196, 266, 217)}
          ${txt(266, 229, "OH", { size: 9.5, fill: C.o })}

          <!-- Highlighted free Aldehyde at C1' -->
          <rect x="282" y="122" width="84" height="82" rx="10" fill="${C.accent}" fill-opacity="0.10" stroke="${C.accent}" stroke-width="1.5"/>
          ${txt(324, 114, "Aldehyd (–CHO)", { size: 9.5, fill: C.accent })}
          ${bond(266, 196, 298, 164)}
          ${txt(302, 168, "C1′", { size: 10.5, fill: C.accent })}
          ${doubleBond(312, 156, 334, 140, -1.5, -2, { stroke: C.o })}
          ${txt(345, 142, "O", { size: 11.5, fill: C.o })}
          ${bond(298, 174, 298, 191, { stroke: C.accent })}
          ${txt(298, 201, "H", { size: 10.5, fill: C.accent })}

          <!-- Callout for single open chain end -->
          <rect x="378" y="132" width="90" height="62" rx="8" fill="${C.accent}" fill-opacity="0.08" stroke="${C.accent}" stroke-width="1.4"/>
          ${txt(423, 151, "1× offenes", { size: 10, fill: C.accent })}
          ${txt(423, 165, "Kettenende", { size: 10, fill: C.accent })}
          ${txt(423, 180, "(Halbacetal ⇌ –CHO)", { size: 8.5, fill: C.muted })}

          ${txt(240, 253, "Verhältnis ca. 1000 : 1 → Konzentration für positive Färbung viel zu gering", { size: 9.5, fill: C.muted })}
        `
      );
    }

    const linkColor = C.n;
    const footer = "α-1,4-Verknüpfung (C1–O–C4) krümmt die Kette zur Helix";
    return svgWrap(
      "0 0 390 198",
      "Ausschnitt einer α-1,4-glycosidisch verknüpften Amylose-Kette",
      `
        ${txt(18, 100, "…", { size: 16, fill: linkColor })}
        <!-- Unit 1 -->
        ${bond(30, 96, 50, 62)}
        ${bond(50, 62, 86, 62)}
        ${bond(108, 72, 124, 96)}
        ${bond(124, 96, 104, 128, { width: 2.5 })}
        ${bond(50, 128, 104, 128, { width: 3.8 })}
        ${bond(30, 96, 50, 128, { width: 2.5 })}
        ${txt(97, 66, "O", { fill: C.o, size: 11.5 })}
        ${bond(50, 62, 50, 42)}
        ${txt(50, 34, "CH₂OH", { size: 9.5 })}
        ${txt(138, 92, "C1", { size: 9.5, fill: linkColor })}

        <!-- alpha-1,4 link 1 -->
        ${bond(124, 96, 124, 120, { stroke: linkColor })}
        ${bond(124, 120, 146, 120, { stroke: linkColor })}
        ${txt(156, 124, "O", { fill: C.o, size: 11.5 })}
        ${bond(166, 120, 184, 96, { stroke: linkColor })}
        ${txt(172, 92, "C4", { size: 9.5, fill: linkColor })}

        <!-- Unit 2 -->
        ${bond(184, 96, 204, 62)}
        ${bond(204, 62, 240, 62)}
        ${bond(262, 72, 278, 96)}
        ${bond(278, 96, 258, 128, { width: 2.5 })}
        ${bond(204, 128, 258, 128, { width: 3.8 })}
        ${bond(184, 96, 204, 128, { width: 2.5 })}
        ${txt(251, 66, "O", { fill: C.o, size: 11.5 })}
        ${bond(204, 62, 204, 42)}
        ${txt(204, 34, "CH₂OH", { size: 9.5 })}
        ${txt(292, 92, "C1", { size: 9.5, fill: linkColor })}

        <!-- alpha-1,4 link 2 -->
        ${bond(278, 96, 278, 120, { stroke: linkColor })}
        ${bond(278, 120, 300, 120, { stroke: linkColor })}
        ${txt(310, 124, "O", { fill: C.o, size: 11.5 })}
        ${bond(320, 120, 338, 96, { stroke: linkColor })}
        ${txt(326, 92, "C4", { size: 9.5, fill: linkColor })}
        ${txt(358, 100, "…", { size: 16, fill: linkColor })}

        ${txt(195, 174, footer, { size: 10.2, fill: linkColor })}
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
        ${txt(240, 56, "C1", { size: 9.5, fill: C.purple })}

        <!-- alpha-1,6 link down to C6 of lower ring -->
        ${bond(226, 54, 226, 86, { stroke: C.purple, width: 2.3 })}
        ${txt(226, 100, "O", { fill: C.purple, size: 11.5 })}
        ${bond(226, 104, 226, 122, { stroke: C.purple, width: 2.3 })}
        ${txt(274, 96, "α-1,6-Abzweig", { size: 10, fill: C.purple })}

        <!-- Lower main-chain ring 1 -->
        ${bond(46, 154, 66, 124)}
        ${bond(66, 124, 100, 124)}
        ${bond(120, 132, 136, 154)}
        ${bond(136, 154, 116, 182, { width: 2.4 })}
        ${bond(66, 182, 116, 182, { width: 3.5 })}
        ${bond(46, 154, 66, 182, { width: 2.4 })}
        ${txt(110, 128, "O", { fill: C.o, size: 11 })}
        ${txt(148, 150, "C1", { size: 9.5, fill: C.n })}

        <!-- alpha-1,4 link -->
        ${bond(136, 154, 136, 174, { stroke: C.n })}
        ${bond(136, 174, 160, 174, { stroke: C.n })}
        ${txt(170, 178, "O", { fill: C.o, size: 11 })}
        ${bond(180, 174, 202, 154, { stroke: C.n })}
        ${txt(190, 150, "C4", { size: 9.5, fill: C.n })}

        <!-- Lower main-chain ring 2 (C6 attached to branch) -->
        ${bond(202, 154, 226, 122)}
        ${bond(226, 122, 260, 122)}
        ${bond(280, 130, 294, 154)}
        ${bond(294, 154, 274, 182, { width: 2.4 })}
        ${bond(226, 182, 274, 182, { width: 3.5 })}
        ${bond(202, 154, 226, 182, { width: 2.4 })}
        ${txt(270, 126, "O", { fill: C.o, size: 11 })}
        ${txt(202, 118, "CH₂ (C6)", { size: 9.5, fill: C.purple })}
        ${txt(322, 158, "…", { size: 15, fill: C.n })}
      `
    );
  }

  function svgCellulose() {
    // beta-1,4-linked D-glucopyranose where ring 2 is flipped 180 deg around horizontal C4-C1 axis:
    // C4 stays on LEFT, C1 stays on RIGHT; C5 is bottom-left with CH2OH DOWN; ring O is bottom-right; front C3-C2 edge is TOP.
    return svgWrap(
      "0 0 390 202",
      "Ausschnitt aus Cellulose mit β-1,4-Verknüpfung (jeder 2. Baustein um 180° gedreht)",
      `
        ${txt(16, 100, "…", { size: 16, fill: C.accent })}
        <!-- Ring 1 (normal) -->
        ${bond(28, 96, 48, 62)}
        ${bond(48, 62, 84, 62)}
        ${bond(106, 72, 122, 96)}
        ${bond(122, 96, 102, 128, { width: 2.5 })}
        ${bond(48, 128, 102, 128, { width: 3.8 })}
        ${bond(28, 96, 48, 128, { width: 2.5 })}
        ${txt(95, 66, "O", { fill: C.o, size: 11.5 })}
        ${bond(48, 62, 48, 40)}
        ${txt(48, 32, "CH₂OH", { size: 9.5 })}
        ${txt(134, 92, "C1", { size: 9.5, fill: C.accent })}

        <!-- beta-1,4 link 1 -->
        ${bond(122, 96, 122, 74, { stroke: C.accent, width: 2.3 })}
        ${bond(122, 74, 142, 74, { stroke: C.accent, width: 2.3 })}
        ${txt(152, 78, "O", { fill: C.o, size: 11.5 })}
        ${bond(162, 74, 180, 96, { stroke: C.accent, width: 2.3 })}
        ${txt(170, 106, "C4", { size: 9.5, fill: C.accent })}

        <!-- Ring 2 (flipped 180 deg around C4-C1 axis: C5 bottom-left w/ CH2OH down, O bottom-right, C3-C2 top) -->
        ${bond(180, 96, 200, 62, { width: 2.5 })}
        ${bond(200, 62, 254, 62, { width: 3.8 })}
        ${bond(254, 62, 274, 96, { width: 2.5 })}
        ${bond(274, 96, 258, 118)}
        ${bond(238, 128, 200, 128)}
        ${bond(200, 128, 180, 96)}
        ${txt(248, 132, "O", { fill: C.o, size: 11.5 })}
        ${bond(200, 128, 200, 150)}
        ${txt(200, 162, "CH₂OH", { size: 9.5 })}
        ${txt(227, 99, "180°", { size: 9, fill: C.muted })}
        ${txt(286, 92, "C1", { size: 9.5, fill: C.accent })}

        <!-- beta-1,4 link 2 -->
        ${bond(274, 96, 274, 118, { stroke: C.accent, width: 2.3 })}
        ${bond(274, 118, 294, 118, { stroke: C.accent, width: 2.3 })}
        ${txt(304, 122, "O", { fill: C.o, size: 11.5 })}
        ${bond(314, 118, 334, 96, { stroke: C.accent, width: 2.3 })}
        ${txt(324, 92, "C4", { size: 9.5, fill: C.accent })}
        ${txt(356, 100, "…", { size: 16, fill: C.accent })}

        ${txt(195, 188, "β-1,4-Verknüpfung (C1–O–C4, 180° gewendet) → gestrecktes Band", { size: 10.2, fill: C.accent })}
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
        <circle cx="101" cy="40" r="2.2" fill="${C.o}"/><circle cx="108" cy="38" r="2.2" fill="${C.o}"/>
        <circle cx="117" cy="38" r="2.2" fill="${C.o}"/><circle cx="124" cy="40" r="2.2" fill="${C.o}"/>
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
    // True citrate structure: central C bonded to -OH (top), -COO- (bottom), and two -CH2-COO- arms
    return svgWrap(
      "0 0 300 195",
      "Cu²⁺-Citrat-Chelatkomplex (Citrat als dreizähniger Chelatligand)",
      `
        <circle cx="150" cy="38" r="18" fill="${C.n}" fill-opacity="0.16" stroke="${C.n}" stroke-width="2"/>
        ${txt(150, 43, "Cu²⁺", { size: 12.5, fill: C.n })}

        <!-- Coordinate donor bonds to Cu2+ -->
        ${bond(133, 47, 86, 78, { stroke: C.n, dash: "4 3" })}
        ${bond(150, 56, 150, 82, { stroke: C.n, dash: "4 3" })}
        ${bond(167, 47, 214, 78, { stroke: C.n, dash: "4 3" })}

        <!-- Central C with OH (top) and COO- (bottom) -->
        ${txt(150, 96, "HO", { size: 11, fill: C.o })}
        ${bond(150, 100, 150, 118)}
        ${txt(150, 132, "C", { size: 12.5 })}
        ${bond(150, 136, 150, 154)}
        ${txt(150, 166, "COO⁻", { size: 11, fill: C.o })}

        <!-- Left -CH2-COO- arm -->
        ${bond(140, 128, 110, 128)}
        ${txt(94, 132, "CH₂", { size: 10.5 })}
        ${bond(84, 120, 74, 98)}
        ${txt(68, 92, "⁻OOC", { size: 11, fill: C.o })}

        <!-- Right -CH2-COO- arm -->
        ${bond(160, 128, 190, 128)}
        ${txt(206, 132, "CH₂", { size: 10.5 })}
        ${bond(216, 120, 226, 98)}
        ${txt(232, 92, "COO⁻", { size: 11, fill: C.o })}

        ${txt(150, 187, "Chelatkomplex verhindert Cu(OH)₂-Niederschlag (Cu: +II)", { size: 10, fill: C.n })}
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
        ${txt(128, 142, "Metallgitter Ag⁰↓ + 4 NH₃ (Silberspiegel, Ag: 0)", { size: 10, fill: C.silver })}
      `
    );
  }

  function svgHydratedCu2() {
    return svgWrap(
      "0 0 260 175",
      "Hydratisiertes Kupfer(II)-Ion [Cu(H₂O)₆]²⁺ (hellblau)",
      `
        <circle cx="130" cy="80" r="20" fill="${C.n}" fill-opacity="0.16" stroke="${C.n}" stroke-width="2"/>
        ${txt(130, 85, "Cu²⁺", { size: 13, fill: C.n })}
        ${bond(84, 52, 112, 70, { stroke: C.n, dash: "4 3" })}
        ${bond(176, 52, 148, 70, { stroke: C.n, dash: "4 3" })}
        ${bond(84, 108, 112, 90, { stroke: C.n, dash: "4 3" })}
        ${bond(176, 108, 148, 90, { stroke: C.n, dash: "4 3" })}
        ${txt(68, 48, "H₂O", { size: 11, fill: C.o })}
        ${txt(192, 48, "OH₂", { size: 11, fill: C.o })}
        ${txt(68, 116, "H₂O", { size: 11, fill: C.o })}
        ${txt(192, 116, "OH₂", { size: 11, fill: C.o })}
        ${txt(130, 152, "Cu²⁺ (aq, hellblau) · kein Biuret-Komplex", { size: 10, fill: C.n })}
      `
    );
  }

  // ---------- AMINO ACIDS / NINHYDRIN / PEPTIDES / BIURET ----------

  function svgGlycin(mode) {
    const isBiuret = mode === "biuret";
    const footer = isBiuret
      ? "0 Peptidbindungen (–CO–NH–) → kein Biuret-Komplex (−)"
      : "α-NH₂ & α-COOH am selben α-C frei → Ninhydrin (+)";
    return svgWrap(
      "0 0 280 185",
      "Strukturformel von Glycin (freie α-Aminosäure)",
      `
        <rect x="20" y="54" width="66" height="44" rx="10" fill="${C.n}" fill-opacity="0.11" stroke="${C.n}" stroke-width="1.5"/>
        <rect x="166" y="34" width="94" height="76" rx="10" fill="${C.o}" fill-opacity="0.10" stroke="${C.o}" stroke-width="1.5"/>
        ${txt(53, 81, "H₂N", { size: 14, fill: C.n })}
        ${bond(74, 76, 106, 76)}
        ${txt(116, 81, "C", { size: 14 })}
        ${txt(116, 62, "α-C", { size: 9.5, fill: C.accent })}
        ${bond(116, 86, 116, 112)}
        ${txt(116, 126, "H", { size: 12, fill: C.muted })}
        ${bond(116, 52, 116, 36)}
        ${txt(116, 28, "H", { size: 12, fill: C.muted })}
        ${bond(128, 76, 168, 76)}
        ${txt(178, 81, "C", { size: 14 })}
        ${doubleBond(184, 66, 198, 50, -2, -1, { stroke: C.o })}
        ${txt(208, 48, "O", { size: 13.5, fill: C.o })}
        ${bond(186, 82, 206, 96, { stroke: C.o })}
        ${txt(224, 104, "OH", { size: 13.5, fill: C.o })}
        ${txt(53, 114, "α-NH₂ frei", { size: 10, fill: C.n })}
        ${txt(214, 126, "α-COOH frei", { size: 10, fill: C.o })}
        ${txt(140, 162, footer, { size: 10, fill: isBiuret ? C.block : C.accent })}
      `
    );
  }

  function svgNinhydrin() {
    return svgWrap(
      "0 0 265 185",
      "Strukturformel von Ninhydrin (2,2-Dihydroxyindan-1,3-dion)",
      `
        <circle cx="198" cy="86" r="32" fill="${C.accent}" fill-opacity="0.09" stroke="${C.accent}" stroke-width="1.4" stroke-dasharray="3 2"/>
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
        ${txt(162, 90, "C2", { size: 9.5, fill: C.accent })}
        ${bond(176, 86, 206, 70, { stroke: C.o })}
        ${txt(222, 70, "OH", { size: 12, fill: C.o })}
        ${bond(176, 86, 206, 102, { stroke: C.o })}
        ${txt(222, 108, "OH", { size: 12, fill: C.o })}
        ${txt(132, 174, "Reaktionszentrum an C2 (2× pro Farbstoff)", { size: 10, fill: C.muted })}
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
        <rect x="134" y="62" width="112" height="50" rx="10" fill="${C.purple}" fill-opacity="0.13" stroke="${C.purple}" stroke-width="1.5"/>
        ${doubleBond(138, 87, 174, 87, 0, -2.5, { stroke: C.purple })}
        ${txt(190, 92, "N", { size: 15, fill: C.purple })}
        ${txt(190, 106, "(aus α-NH₂)", { size: 8.5, fill: C.purple })}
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

  function svgDipeptid(mode) {
    const isNin = mode === "ninhydrin";
    const boxColor = isNin ? C.block : C.purple;
    const footer1 = isNin ? "Peptidbindung blockiert α-COOH am N-Terminus" : "Nur 1 Peptidbindung (–CO–NH–)";
    const footer2 = isNin
      ? "Keine Decarboxylierung möglich → Ninhydrin (−)"
      : "Zu wenig N-Donatoren für Biuret-Chelat → Biuret (−)";

    return svgWrap(
      "0 0 385 190",
      "Strukturformel eines Dipeptids (Gly–Ala) mit einer Peptidbindung",
      `
        <rect x="134" y="42" width="84" height="66" rx="10" fill="${boxColor}" fill-opacity="0.11" stroke="${boxColor}" stroke-width="1.5"/>
        ${isNin ? txt(40, 52, "N-Terminus", { size: 9, fill: C.n }) : ""}
        ${txt(36, 84, "H₂N", { size: 13, fill: C.n })}
        ${bond(54, 79, 80, 79)}
        ${txt(95, 84, "CH₂", { size: 12.5 })}
        ${isNin ? txt(95, 62, "α-C", { size: 9, fill: C.muted }) : ""}
        ${bond(112, 79, 138, 79)}

        <!-- Peptide bond 1 -->
        ${txt(148, 84, "C", { size: 13, fill: boxColor })}
        ${doubleBond(148, 68, 148, 52, 2.2, 0, { stroke: C.o })}
        ${txt(148, 46, "O", { size: 12.5, fill: C.o })}
        ${bond(158, 79, 190, 79, { stroke: boxColor, width: 2.4 })}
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

        ${txt(192, 152, footer1, { size: 10.5, fill: boxColor })}
        ${txt(192, 172, footer2, { size: 10, fill: C.block })}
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

  function svgPolypeptide(mode) {
    const isNin = mode === "ninhydrin";
    const boxColor = isNin ? C.block : C.purple;
    const footer1 = isNin
      ? "N-Atome fest in –CO–NH– gebunden (keine freie α-COOH)"
      : "Viele –CO–NH– Peptidbindungen im Kettenrückgrat";
    const footer2 = isNin
      ? "Erst nach Hydrolyse zu freien α-Aminosäuren positiv → Ninhydrin (−)"
      : "≥ 2 Peptidbindungen vorhanden → Biuret (+)";

    return svgWrap(
      "0 0 385 190",
      "Polypeptid-Ausschnitt mit wiederkehrenden Peptidbindungen",
      `
        <rect x="110" y="38" width="76" height="58" rx="8" fill="${boxColor}" fill-opacity="0.11" stroke="${boxColor}" stroke-width="1.5"/>
        <rect x="246" y="38" width="76" height="58" rx="8" fill="${boxColor}" fill-opacity="0.11" stroke="${boxColor}" stroke-width="1.5"/>

        ${txt(26, 74, "…", { size: 15, fill: C.muted })}
        ${bond(38, 70, 56, 70)}
        ${txt(70, 74, "CH", { size: 12.5 })}
        ${bond(70, 80, 70, 104)}
        ${txt(70, 118, "R¹", { size: 11.5, fill: C.muted })}
        ${bond(84, 70, 116, 70)}

        ${txt(124, 74, "C", { size: 12.5, fill: boxColor })}
        ${doubleBond(124, 60, 124, 46, 2, 0, { stroke: C.o })}
        ${txt(124, 41, "O", { size: 11.5, fill: C.o })}
        ${bond(133, 70, 162, 70, { stroke: boxColor, width: 2.3 })}
        ${txt(172, 74, "NH", { size: 12, fill: C.n })}

        ${bond(186, 70, 206, 70)}
        ${txt(216, 74, "CH", { size: 12.5 })}
        ${bond(216, 80, 216, 104)}
        ${txt(216, 118, "R²", { size: 11.5, fill: C.muted })}
        ${bond(228, 70, 252, 70)}

        ${txt(260, 74, "C", { size: 12.5, fill: boxColor })}
        ${doubleBond(260, 60, 260, 46, 2, 0, { stroke: C.o })}
        ${txt(260, 41, "O", { size: 11.5, fill: C.o })}
        ${bond(269, 70, 298, 70, { stroke: boxColor, width: 2.3 })}
        ${txt(308, 74, "NH", { size: 12, fill: C.n })}
        ${bond(322, 70, 344, 70)}
        ${txt(356, 74, "…", { size: 15, fill: C.muted })}

        ${txt(192, 152, footer1, { size: 10, fill: C.muted })}
        ${txt(192, 172, footer2, { size: 10, fill: boxColor })}
      `
    );
  }

  function svgBiuretComplex() {
    return svgWrap(
      "0 0 380 200",
      "Quadratisch-planarer Cu²⁺-Biuret-Chelatkomplex mit 4 deprotonierten Peptid-Stickstoffen",
      `
        ${txt(26, 104, "[", { size: 96, weight: 300, fill: C.muted })}
        ${txt(348, 104, "]²⁻", { size: 32, weight: 400, fill: C.muted })}

        <!-- Top & bottom ligands with lone-pair dots -->
        ${txt(104, 44, "–CO–N⁻", { size: 12, fill: C.purple })}
        <circle cx="131" cy="49" r="1.8" fill="${C.purple}"/><circle cx="126" cy="54" r="1.8" fill="${C.purple}"/>

        ${txt(276, 44, "N⁻–CO–", { size: 12, fill: C.purple })}
        <circle cx="249" cy="49" r="1.8" fill="${C.purple}"/><circle cx="254" cy="54" r="1.8" fill="${C.purple}"/>

        ${txt(104, 154, "–CO–N⁻", { size: 12, fill: C.purple })}
        <circle cx="131" cy="138" r="1.8" fill="${C.purple}"/><circle cx="126" cy="133" r="1.8" fill="${C.purple}"/>

        ${txt(276, 154, "N⁻–CO–", { size: 12, fill: C.purple })}
        <circle cx="249" cy="138" r="1.8" fill="${C.purple}"/><circle cx="254" cy="133" r="1.8" fill="${C.purple}"/>

        <!-- Coordinate arrows to Cu2+ -->
        ${bond(134, 56, 168, 82, { stroke: C.purple, width: 2.2 })}
        <polygon points="162,84 172,85 167,76" fill="${C.purple}"/>
        ${bond(246, 56, 212, 82, { stroke: C.purple, width: 2.2 })}
        <polygon points="213,76 208,85 218,84" fill="${C.purple}"/>
        ${bond(134, 134, 168, 110, { stroke: C.purple, width: 2.2 })}
        <polygon points="167,116 172,107 162,108" fill="${C.purple}"/>
        ${bond(246, 134, 212, 110, { stroke: C.purple, width: 2.2 })}
        <polygon points="218,108 208,107 213,116" fill="${C.purple}"/>

        <!-- Peptide backbone arcs -->
        ${bond(64, 52, 64, 140, { stroke: C.muted, dash: "3 2" })}
        ${bond(316, 52, 316, 140, { stroke: C.muted, dash: "3 2" })}

        <!-- Central Cu2+ -->
        <circle cx="190" cy="96" r="22" fill="${C.purple}" fill-opacity="0.16" stroke="${C.purple}" stroke-width="2.2"/>
        ${txt(190, 101, "Cu²⁺", { size: 14, fill: C.purple })}

        ${txt(190, 186, "4 koordinative Bindungen (Donator: N⁻, Akzeptor: Cu²⁺) → rotviolett", { size: 10, fill: C.purple })}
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

    const isPositiveSample =
      sampleId === "glucose" || sampleId === "fructose" || sampleId === "maltose";

    const statusNote =
      isPositiveSample && !ready
        ? "Hinweis zum aktuellen Versuchsstand: Die gezeigte Redoxreaktion läuft im Reagenzglas erst nach Reagenzzugabe und Erwärmen im Wasserbad (80 °C) ab."
        : null;

    const reagentNote = isBenedict
      ? {
          heading: isPositiveSample
            ? "Eingesetztes Reagenz (Edukt · Hintergrund)"
            : "Eingesetztes Reagenz (bleibt unverändert)",
          name: "Cu²⁺-Citrat-Chelatkomplex (alkalisch)",
          badge: isPositiveSample ? "Oxidationsmittel (Cu: +II)" : "Kein Elektronenübergang",
          svg: svgCitrateCu2(),
          caption: isPositiveSample
            ? "Citrat hält Cu²⁺ im alkalischen Milieu gelöst, sodass vor der Reduktion kein unlösliches Cu(OH)₂ ausfällt. Bei 80 °C nimmt Cu²⁺ 2 e⁻ auf und wird zu Cu₂O↓ reduziert."
            : "Ohne freie Aldehydgruppe findet kein Elektronenübergang auf Cu²⁺ (+II) statt – die blaue Lösung bleibt unverändert."
        }
      : {
          heading: isPositiveSample
            ? "Eingesetztes Reagenz (Edukt · Hintergrund)"
            : "Eingesetztes Reagenz (bleibt unverändert)",
          name: "Diamminsilber(I)-Komplex [Ag(NH₃)₂]⁺",
          badge: isPositiveSample ? "Oxidationsmittel (Ag: +I)" : "Kein Elektronenübergang",
          svg: svgTollensComplex(),
          caption: isPositiveSample
            ? "NH₃-Liganden stabilisieren Ag⁺ im alkalischen Milieu, sodass kein braunes Ag₂O ausfällt. Bei 80 °C nimmt Ag⁺ 1 e⁻ auf und scheidet sich als metallisches Ag⁰↓ (Silberspiegel) ab."
            : "Ohne freie Aldehydgruppe findet kein Elektronenübergang auf [Ag(NH₃)₂]⁺ statt – die Lösung bleibt klar."
        };

    const productCard = isBenedict
      ? {
          step: "4. Reduktionsprodukt",
          name: "Kupfer(I)-oxid (Cu₂O↓)",
          badge: "Cu: +II → +I (ziegelrot)",
          svg: svgCu2O(),
          caption: "Zwei Cu²⁺-Ionen nehmen die 2 e⁻ auf und fallen als ziegelrotes Cu₂O↓ aus."
        }
      : {
          step: "4. Reduktionsprodukt",
          name: "Elementares Silber (2 Ag⁰↓)",
          badge: "Ag: +I → 0 (Silberspiegel)",
          svg: svgSilverMirror(),
          caption: "Zwei Ag⁺-Ionen nehmen die 2 e⁻ auf und lagern sich als Silberspiegel ab; 4 NH₃ werden frei."
        };

    const reactionConnectorLabel = isBenedict
      ? "+ 2 Cu²⁺, 5 OH⁻ · 80 °C"
      : "+ 2 [Ag(NH₃)₂]⁺, 3 OH⁻ · 80 °C";

    if (sampleId === "glucose") {
      return {
        kicker,
        title: "D-Glucose: Halbacetal-Öffnung & Oxidation der Aldehydgruppe",
        intro:
          "In Lösung steht die Ringform (Halbacetal an C1) über Mutarotation im Gleichgewicht mit der offenkettigen Aldehydform – genau diese reduziert Cu²⁺ bzw. [Ag(NH₃)₂]⁺.",
        statusNote,
        cards: [
          {
            rowGroup: 0,
            step: "1. Ringform (Edukt)",
            name: "α-/β-D-Glucopyranose",
            badge: "Halbacetal an C1",
            svg: svgGlucopyranose("alpha-beta"),
            caption: "Freies Halbacetal an C1 erlaubt die Ringöffnung im Gleichgewicht.",
            connector: "⇌"
          },
          {
            rowGroup: 0,
            step: "2. Reaktive Form",
            name: "Offenkettige D-Glucose",
            badge: "Aldehyd (C1: +I)",
            svg: svgOpenGlucose(),
            caption: "Die freie –CHO-Gruppe an C1 wirkt als Reduktionsmittel (2 e⁻).",
            connector: "→",
            connectorLabel: reactionConnectorLabel
          },
          {
            rowGroup: 0,
            step: "3. Oxidationsprodukt",
            name: "D-Gluconat",
            badge: "Carboxylat (C1: +III)",
            svg: svgGluconate(false),
            caption: "C1 gibt 2 e⁻ ab und wird im alkalischen Milieu zur Carboxylatgruppe oxidiert.",
            connector: "+"
          },
          { ...productCard, rowGroup: 0 }
        ],
        reagentNote,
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
        statusNote,
        cards: [
          {
            rowGroup: 0,
            rowTitle: "Schritt A · Ringöffnung & alkalische Keto-Enol-Tautomerie",
            step: "1. Ringform (Edukt)",
            name: "β-D-Fructofuranose",
            badge: "Halbketal an C2",
            svg: svgFructofuranose("reducing"),
            caption: "Öffnet sich im Gleichgewicht an C2 zur offenkettigen Ketohexose.",
            connector: "⇌"
          },
          {
            rowGroup: 0,
            step: "2. Offenkettig",
            name: "Offenkettige D-Fructose",
            badge: "Keton (C2=O)",
            svg: svgOpenFructose(),
            caption: "Ketone reagieren direkt nicht – OH⁻ katalysiert jedoch eine Umlagerung.",
            connector: "⇌",
            connectorLabel: "OH⁻"
          },
          {
            rowGroup: 0,
            step: "3. Zwischenstufe",
            name: "Endiol-Zwischenstufe",
            badge: "Keto-Enol-Tautomerie",
            svg: svgEndiol(),
            caption: "Über die C1=C2-Doppelbindung lagert sich ein Teil in Aldosen um."
          },
          {
            rowGroup: 1,
            rowTitle: "Schritt B · Umlagerung zur Aldose & Redoxreaktion",
            step: "4. Reaktive Aldose",
            name: "Offenkettige Aldose (C1: –CHO)",
            badge: "Aldehyd (C1: +I)",
            svg: svgOpenGlucose(),
            caption: "Die gebildete Aldehydgruppe an C1 liefert 2 e⁻.",
            connector: "→",
            connectorLabel: reactionConnectorLabel
          },
          {
            rowGroup: 1,
            step: "5. Oxidationsprodukt",
            name: "Aldonat (z. B. D-Gluconat)",
            badge: "Carboxylat (C1: +III)",
            svg: svgGluconate(false),
            caption: "C1 wird zur Carboxylatgruppe oxidiert.",
            connector: "+"
          },
          {
            ...productCard,
            rowGroup: 1,
            step: "6. Reduktionsprodukt"
          }
        ],
        reagentNote,
        takeaway:
          "Entscheidend für beide Nachweise ist das alkalische Milieu (OH⁻): Es ermöglicht die Keto-Enol-Tautomerie über das Endiol zur reduzierenden Aldose."
      };
    }

    if (sampleId === "maltose") {
      return {
        kicker,
        title: "Maltose: α-1,4-Disaccharid mit freiem Halbacetal an C1′",
        intro:
          "Maltose besteht aus zwei D-Glucose-Einheiten. Da C1 des linken Rings mit C4′ des rechten Rings verknüpft ist, bleibt am rechten Ring C1′ als freies Halbacetal erhalten.",
        statusNote,
        cards: [
          {
            rowGroup: 0,
            step: "1. Disaccharid (Edukt)",
            name: "Maltose (α-1,4)",
            badge: "Freies Halbacetal an C1′",
            svg: svgMaltose("reducing"),
            caption: "Nur C1–O–C4′ ist verknüpft; C1′ rechts ist ein freies Halbacetal.",
            connector: "⇌"
          },
          {
            rowGroup: 0,
            step: "2. Ringöffnung",
            name: "Geöffnete Maltose (C1′: –CHO)",
            badge: "Aldehyd (C1′: +I)",
            svg: svgOpenMaltose(false),
            caption: "Der rechte Ring öffnet sich – an C1′ entsteht eine freie Aldehydgruppe.",
            connector: "→",
            connectorLabel: reactionConnectorLabel
          },
          {
            rowGroup: 0,
            step: "3. Oxidationsprodukt",
            name: "Maltobionat",
            badge: "Carboxylat (C1′: +III)",
            svg: svgOpenMaltose(true),
            caption: "C1′ wird zum Carboxylat oxidiert; die α-1,4-Bindung bleibt bestehen.",
            connector: "+"
          },
          { ...productCard, rowGroup: 0 }
        ],
        reagentNote,
        takeaway:
          "Deshalb zählt Maltose – anders als Saccharose – zu den reduzierenden Disacchariden."
      };
    }

    if (sampleId === "saccharose") {
      return {
        kicker,
        title: "Saccharose: Nicht-reduzierendes α-1,β-2-Vollacetal",
        intro:
          "In Saccharose sind beide anomeren Kohlenstoffatome (C1 der Glucose und C2′ der Fructose) in der glycosidischen Bindung blockiert.",
        cards: [
          {
            rowGroup: 0,
            step: "Probenmolekül (keine Reaktion)",
            name: "Saccharose",
            badge: "Vollacetal (C1 & C2′ blockiert)",
            svg: svgSaccharose("reducing"),
            caption: "Weder der Glucose- noch der Fructose-Ring kann sich zur offenkettigen Aldehydform öffnen."
          }
        ],
        reagentNote,
        takeaway:
          "Erst nach saurer oder enzymatischer Hydrolyse zu Glucose + Fructose würden beide Nachweise positiv ausfallen."
      };
    }

    if (sampleId === "staerke") {
      return {
        kicker,
        title: "Stärke (Amylose): 1 freies Halbacetal pro Riesenkette → Konzentration zu gering",
        intro:
          "Am Kettenende jedes Amylose-Moleküls sitzt tatsächlich noch ein offenes bzw. freies Halbacetal (C1), an dem die Reaktion prinzipiell ablaufen kann. Im Vergleich zur riesigen Kettenlänge ist die Konzentration freier Halbacetale jedoch viel zu gering für einen sichtbaren positiven Farbeindruck.",
        cards: [
          {
            rowGroup: 0,
            step: "Probenmolekül (makroskopisch negativ)",
            name: "Amylose-Kette mit freiem Kettenende",
            badge: "1 freies Halbacetal / Kette",
            svg: svgAmylose("reducing"),
            caption:
              "Auch wenn die Oxidation am einzelnen C1-Kettenende stattfindet, entsteht im Vergleich zu hunderten bis tausenden Vollacetalen viel zu wenig Reaktionsprodukt für eine sichtbare Verfärbung."
          }
        ],
        reagentNote: {
          heading: "Eingesetztes Reagenz (makroskopisch unverändert)",
          name: isBenedict
            ? "Cu²⁺-Citrat-Chelatkomplex (alkalisch)"
            : "Diamminsilber(I)-Komplex [Ag(NH₃)₂]⁺",
          badge: "Spurenumsatz unsichtbar",
          svg: isBenedict ? svgCitrateCu2() : svgTollensComplex(),
          caption: isBenedict
            ? "Am einzelnen Kettenende (C1) wird zwar spurenweise Cu²⁺ reduziert, die gebildete Cu₂O-Menge ist jedoch viel zu gering für einen roten Niederschlag → die Lösung bleibt makroskopisch blau."
            : "Am einzelnen Kettenende (C1) wird zwar spurenweise Ag⁺ reduziert, die gebildete Silbermenge reicht jedoch bei Weitem nicht für einen Silberspiegel → die Lösung bleibt klar."
        },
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
          rowGroup: 0,
          step: "Kontrollprobe (keine Reaktion)",
          name: "Wasser (H₂O)",
          badge: "Kein Reduktionsmittel",
          svg: svgWater(),
          caption: "Enthält keine Aldehyd- oder Halbacetal-Gruppen."
        }
      ],
      reagentNote,
      takeaway:
        "Eine Blindprobe stellt sicher, dass das Reagenz nicht verunreinigt ist und nicht spontan reagiert."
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
              rowGroup: 0,
              step: "1. Substrat",
              name: "β-D-Glucopyranose",
              badge: "Passend (β-OH an C1)",
              svg: svgGlucopyranose("beta"),
              caption: "Alle Ring-Substituenten zeigen äquatorial nach außen – perfektes Schlüssel-Schloss-Profil.",
              connector: "→",
              connectorLabel: "GOD, O₂, H₂O"
            },
            {
              rowGroup: 0,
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
              rowGroup: 0,
              step: "Probe (keine Bindung)",
              name: "β-D-Fructofuranose",
              badge: "✕ Keine Bindung an GOD",
              svg: svgFructofuranose("god"),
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
              rowGroup: 0,
              step: "Probe (keine Bindung)",
              name: "Maltose (α-1,4-Disaccharid)",
              badge: "✕ Sterisch zu groß",
              svg: svgMaltose("god"),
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
            "Saccharose passt als sperriges Disaccharid sterisch nicht in die Bindungstasche der Glucose-Oxidase.",
          cards: [
            {
              rowGroup: 0,
              step: "Probe (keine Bindung)",
              name: "Saccharose (Glc–Fru)",
              badge: "✕ Sterisch zu groß",
              svg: svgSaccharose("god"),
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
            rowGroup: 0,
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
      const iodReagentNote = {
        heading: "Eingesetztes Reagenz (bleibt frei gelöst)",
        name: "Triiodid-Ion (I₃⁻)",
        badge: "Gelbbraun (negativ)",
        svg: svgTriiodide(),
        caption: "Ohne Helix-Hohlraum lagern sich keine Polyiodid-Ketten ein – die gelbbraune Eigenfarbe der Lugolschen Lösung bleibt bestehen."
      };

      if (sampleId === "amylose") {
        return {
          kicker,
          title: "Amylose: α-1,4-Helix & Polyiodid-Einschlusskomplex",
          intro:
            "Die α-1,4-glycosidische Bindung (C1–O–C4) erzwingt einen regelmäßigen Knick zwischen je zwei Glucose-Ringen, sodass sich eine hohle Schraube (Helix) formt.",
          cards: [
            {
              rowGroup: 0,
              step: "1. Polysaccharid",
              name: "Amylose (α-1,4-Kette)",
              badge: heated ? "Bei 80 °C entwunden" : "6 Glc pro Windung",
              svg: svgAmylose("iod"),
              caption: "Wasserstoffbrücken stabilisieren bei 20 °C eine Helix mit hydrophobem Innenkanal.",
              connector: heated ? "✕" : "+",
              connectorLabel: heated ? "80 °C: gelöst" : "20 °C: Einlagerung"
            },
            {
              rowGroup: 0,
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
            "Zusätzliche α-1,6-Bindungen (von C1 zu C6) erzeugen Seitenäste. Dadurch entstehen nur kürzere gerade Helix-Abschnitte.",
          cards: [
            {
              rowGroup: 0,
              step: "1. Verzweigte Kette",
              name: "Amylopektin (α-1,4 & α-1,6)",
              badge: "Verästelt",
              svg: svgAmylopektin(),
              caption: "An jeder α-1,6-Verzweigung (C6) wird die durchgehende Helix unterbrochen.",
              connector: heated ? "✕" : "+",
              connectorLabel: heated ? "80 °C: gelöst" : "20 °C: Einlagerung"
            },
            {
              rowGroup: 0,
              step: "2. Kürzere Iod-Ketten",
              name: "Triiodid-Ion (I₃⁻)",
              badge: heated ? "Entweicht bei 80 °C" : "Rotviolett",
              svg: svgTriiodide(),
              caption: heated
                ? "Bei 80 °C entweichen die kürzeren Iod-Ketten aus der aufgeweiteten Helix (Entfärbung)."
                : "Kürzere eingelagerte Polyiodid-Ketten absorbieren anderes Licht → rotviolett bis rotbraun."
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
            "Bei der β-1,4-Verknüpfung (C1–O–C4) ist jeder zweite Glucose-Baustein um 180° gewendet – so entsteht ein völlig gestrecktes Band.",
          cards: [
            {
              rowGroup: 0,
              step: "Probenmolekül (keine Einlagerung)",
              name: "Cellulose (β-1,4-Kette)",
              badge: "Keine Helix",
              svg: svgCellulose(),
              caption: "Zwischen benachbarten Ketten bilden sich feste H-Brücken (stabile Faser, kein Hohlraum)."
            }
          ],
          reagentNote: iodReagentNote,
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
              rowGroup: 0,
              step: "Probenmolekül (keine Einlagerung)",
              name: "α-/β-D-Glucopyranose",
              badge: "Einzelmolekül",
              svg: svgGlucopyranose("iod"),
              caption: "Kein röhrenförmiger Hohlraum zur Einlagerung von Polyiodid vorhanden."
            }
          ],
          reagentNote: iodReagentNote,
          takeaway: "Die Iod-Probe weist erst langkettige, helikale Polysaccharide nach."
        };
      }
      return {
        kicker,
        title: "Blindprobe Wasser: Kein Polysaccharid",
        intro: "In reinem Wasser liegt I₃⁻ frei gelöst vor.",
        cards: [
          {
            rowGroup: 0,
            step: "Kontrolle",
            name: "Wasser (H₂O)",
            badge: "Kein Polysaccharid",
            svg: svgWater(),
            caption: "Keine Helix-Strukturen vorhanden."
          }
        ],
        reagentNote: iodReagentNote,
        takeaway: "Referenzfarbe für eine negative Iod-Probe."
      };
    }

    if (experimentId === "ninhydrin-nachweis") {
      const kicker = "Ninhydrin-Nachweis · Molekülstrukturen";
      const ninReagentNote = {
        heading: "Eingesetztes Reagenz (reagiert nicht)",
        name: "Ninhydrin (2,2-Dihydroxyindan-1,3-dion)",
        badge: "Farblos (negativ)",
        svg: svgNinhydrin(),
        caption: "Ohne freie α-Aminogruppe und freie α-Carboxygruppe am selben α-C-Atom bildet sich kein Ruhemanns Purpur."
      };

      if (sampleId === "glycin") {
        return {
          kicker,
          title: "Glycin + Ninhydrin → Ruhemanns Purpur",
          intro:
            "Nur freie α-Aminosäuren besitzen am selben α-C-Atom eine freie α-Aminogruppe und eine freie α-Carboxygruppe – Voraussetzung für Decarboxylierung und Farbstoffbildung.",
          cards: [
            {
              rowGroup: 0,
              step: "1. Freie α-Aminosäure",
              name: "Glycin",
              badge: "α-NH₂ & α-COOH frei",
              svg: svgGlycin("ninhydrin"),
              caption: "Das α-N wird eingebaut, die α-COOH entweicht bei 80 °C als CO₂↑.",
              connector: "+"
            },
            {
              rowGroup: 0,
              step: "2. Reagenz (2×)",
              name: "Ninhydrin",
              badge: "2 Moleküle benötigt",
              svg: svgNinhydrin(),
              caption: "Kondensiert an C2 unter Wasserabspaltung mit dem N-Atom der Aminosäure.",
              connector: "→",
              connectorLabel: "80 °C (− CO₂, H₂O, R–CHO)"
            },
            {
              rowGroup: 0,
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
              rowGroup: 0,
              step: "Probenmolekül (keine Farbreaktion)",
              name: "Dipeptid (Gly–Ala)",
              badge: "✕ Keine α-COOH am N-Terminus",
              svg: svgDipeptid("ninhydrin"),
              caption: "Die Peptidbindung verhindert die nötige Decarboxylierung zu CO₂."
            }
          ],
          reagentNote: ninReagentNote,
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
              rowGroup: 0,
              step: "Probenmolekül (keine Farbreaktion)",
              name: "Polypeptid-Ausschnitt",
              badge: "✕ Peptidbindungen blockieren",
              svg: svgPolypeptide("ninhydrin"),
              caption: "Selbst am N-Terminus fehlt die freie α-COOH-Gruppe am selben α-C-Atom."
            }
          ],
          reagentNote: ninReagentNote,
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
            rowGroup: 0,
            step: "Kontrolle",
            name: "Wasser (H₂O)",
            badge: "Kein N-Partner",
            svg: svgWater(),
            caption: "Keine Bildung von Ruhemanns Purpur."
          }
        ],
        reagentNote: ninReagentNote,
        takeaway: "Negativkontrolle für den Wärmeschritt bei 80 °C."
      };
    }

    // biuret-probe
    const kicker = "Biuret-Probe · Molekülstrukturen";
    const biuretNegativeReagentNote = {
      heading: "Eingesetztes Reagenz (kein Chelatkomplex)",
      name: "Hydratisierte Cu²⁺-Ionen (hellblau)",
      badge: "Negativ (hellblau)",
      svg: svgHydratedCu2(),
      caption: "Ohne mindestens zwei Peptidbindungen pro Molekül bleibt Cu²⁺ hellblau gelöst bzw. bildet ohne ausreichendes Mischen Cu(OH)₂."
    };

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
            rowGroup: 0,
            step: "1. Strukturmotiv",
            name: isTri ? "Tripeptid (Gly–Ala–Gly)" : "Polypeptid-Ausschnitt",
            badge: isTri ? "2 Peptidbindungen (Grenzfall)" : "Viele Peptidbindungen",
            svg: isTri ? svgTripeptid() : svgPolypeptide("biuret"),
            caption: "Mindestens 2 Peptidbindungen pro Molekül liefern zusammen 4 N-Donatoren für einen Chelatkomplex.",
            connector: "→",
            connectorLabel: "+ NaOH, Cu²⁺"
          },
          {
            rowGroup: 0,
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
            rowGroup: 0,
            step: "Probenmolekül (negativ)",
            name: "Dipeptid (Gly–Ala)",
            badge: "✕ Nur 1 Peptidbindung",
            svg: svgDipeptid("biuret"),
            caption: "Es fehlen weitere benachbarte Peptid-Stickstoffe als Chelatliganden."
          }
        ],
        reagentNote: biuretNegativeReagentNote,
        takeaway:
          "Spannender Vergleich: Ein Dipeptid ist sowohl bei Ninhydrin ALS AUCH bei Biuret negativ!"
      };
    }
    if (sampleId === "glycin") {
      return {
        kicker,
        title: "Glycin: 0 Peptidbindungen → Biuret-Probe negativ",
        intro: "Freie Aminosäuren besitzen noch gar keine Peptidbindung (–CO–NH–).",
        cards: [
          {
            rowGroup: 0,
            step: "Probenmolekül (negativ)",
            name: "Glycin (freie α-Aminosäure)",
            badge: "✕ 0 Peptidbindungen",
            svg: svgGlycin("biuret"),
            caption: "Ohne Peptidbindungen bildet sich kein rotvioletter Biuret-Komplex (Nachweis stattdessen mit Ninhydrin!)."
          }
        ],
        reagentNote: biuretNegativeReagentNote,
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
          rowGroup: 0,
          step: "Kontrolle",
          name: "Wasser (H₂O)",
          badge: "Negativkontrolle",
          svg: svgWater(),
          caption: "Keine Peptidbindungen vorhanden."
        }
      ],
      reagentNote: biuretNegativeReagentNote,
      takeaway: "Vergleichsfarbe für negative Proben."
    };
  }

  root.MOLECULE_STRUCTURES = {
    getMoleculeModalContent
  };
})(typeof window !== "undefined" ? window : globalThis);
