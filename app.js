(function (root) {
  "use strict";

  const STORAGE_KEYS = {
    lfOpen: "versuchsdb_lf_open",
    theme: "versuchsdb_theme",
    done: "versuchsdb_done",
    introDismissed: "versuchsdb_intro_dismissed"
  };

  function createStorageAdapter(storageImpl) {
    const memory = new Map();
    return {
      get(key, fallback) {
        if (storageImpl && typeof storageImpl.getItem === "function") {
          try {
            const val = storageImpl.getItem(key);
            if (val !== null && val !== undefined) {
              return val;
            }
          } catch {
            // Fall through to memory fallback
          }
        }
        return memory.has(key) ? memory.get(key) : fallback;
      },
      set(key, value) {
        const strVal = String(value);
        memory.set(key, strVal);
        if (storageImpl && typeof storageImpl.setItem === "function") {
          try {
            storageImpl.setItem(key, strVal);
          } catch {
            // Ignore storage restrictions (e.g., private mode file://)
          }
        }
      }
    };
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function filterExperiments(experiments, { query = "", category = "Alle", includeLf = true } = {}) {
    const q = String(query).trim().toLowerCase();
    return (experiments || []).filter((exp) => {
      if (!includeLf && exp.level === "LF") {
        return false;
      }
      const catMatch =
        !category ||
        category === "Alle" ||
        exp.category === category ||
        (Array.isArray(exp.tags) && exp.tags.includes(category));
      if (!catMatch) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = [
        exp.title,
        exp.subtitle,
        exp.category,
        exp.summaryCard && exp.summaryCard.target,
        exp.summaryCard && exp.summaryCard.reagent,
        ...(exp.tags || [])
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  function createLabState(experiment) {
    const firstSample =
      experiment && experiment.labConfig && experiment.labConfig.samples && experiment.labConfig.samples[0];
    return {
      experimentId: experiment ? experiment.id : "",
      sampleId: firstSample ? firstSample.id : "",
      reagentAdded: false,
      heated: false
    };
  }

  function reduceLabState(state, action) {
    if (!action) return state;
    switch (action.type) {
      case "select-sample":
        return {
          ...state,
          sampleId: action.sampleId,
          reagentAdded: false,
          heated: false
        };
      case "add-reagent":
        return {
          ...state,
          reagentAdded: true
        };
      case "toggle-heat":
        return {
          ...state,
          heated: typeof action.heated === "boolean" ? action.heated : !state.heated
        };
      case "reset":
        return {
          ...state,
          reagentAdded: false,
          heated: false
        };
      default:
        return state;
    }
  }

  function computeLfToggleState(detailsElements) {
    if (!detailsElements || detailsElements.length === 0) {
      return false;
    }
    return Array.from(detailsElements).every((el) => Boolean(el && el.open));
  }

  function renderVesselSvg(apparatus, outcome, state) {
    const safeOutcome = outcome || {};
    const safeState = state || {};
    const heated = Boolean(safeState.heated);
    const reagentAdded = Boolean(safeState.reagentAdded);

    if (apparatus === "test-strip") {
      const padColor = safeOutcome.stripPadColor || "#f3e38d";
      const liqColor = safeOutcome.liquidColor || "#e6f4fb";
      const stripTransform = reagentAdded
        ? "translate(122, 62) rotate(14)"
        : "translate(148, 20) rotate(14)";
      return `<svg viewBox="0 0 260 220" class="vessel-svg" data-apparatus="test-strip" data-heated="${heated}" role="img" aria-label="GOD-Teststreifen und Probengefäß">
        <defs>
          <linearGradient id="glass-beaker" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.45"/>
          </linearGradient>
        </defs>
        <path d="M72,118 V184 Q72,196 86,196 H174 Q188,196 188,184 V118" fill="none" stroke="#64748b" stroke-width="3"/>
        <path d="M75,144 H185 V183 Q185,193 173,193 H87 Q75,193 75,183 Z" fill="${liqColor}" fill-opacity="0.55"/>
        <ellipse cx="130" cy="144" rx="55" ry="6" fill="${liqColor}" fill-opacity="0.75" stroke="#94a3b8" stroke-width="1"/>
        <g transform="${stripTransform}">
          <rect x="0" y="0" width="18" height="98" rx="3" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
          <rect x="2" y="72" width="14" height="20" rx="2" fill="${padColor}" stroke="#475569" stroke-width="1"/>
        </g>
        <path d="M75,118 H185 V183 Q185,193 173,193 H87 Q75,193 75,183 Z" fill="url(#glass-beaker)" pointer-events="none"/>
      </svg>`;
    }

    const expId = safeState.experimentId || "";
    const statusBadge = safeOutcome.statusBadge || "idle";
    const liqColor = safeOutcome.liquidColor || "#e6f4fb";
    const liqOpacity = typeof safeOutcome.opacity === "number" ? safeOutcome.opacity : 0.45;
    const hasPrecipitate = Boolean(safeOutcome.precipitateColor);
    const hasMirror = Boolean(safeOutcome.mirrorEffect);
    const isBenedict = expId === "benedict-probe" || (!expId && hasPrecipitate);
    const isTollens = expId === "tollens-probe" || (!expId && hasMirror);
    const enableVesselMotion = isBenedict || isTollens;
    const isBenedictPos = isBenedict && hasPrecipitate && statusBadge === "positive";

    const dropsLayer =
      enableVesselMotion && reagentAdded && !heated && !hasPrecipitate && !hasMirror
        ? `<g class="reagent-drops">
             <circle cx="126" cy="36" r="3.4" class="reagent-drop drop-1" fill="${liqColor}" stroke="#64748b" stroke-opacity="0.35" stroke-width="0.8"/>
             <circle cx="133" cy="30" r="2.8" class="reagent-drop drop-2" fill="${liqColor}" stroke="#64748b" stroke-opacity="0.35" stroke-width="0.8"/>
             <circle cx="128" cy="26" r="2.5" class="reagent-drop drop-3" fill="${liqColor}" stroke="#64748b" stroke-opacity="0.35" stroke-width="0.8"/>
           </g>`
        : "";

    const mirrorLayer = hasMirror
      ? `<g class="silver-mirror-layer">
           <path d="M98,94 V166 Q98,192 130,192 Q162,192 162,166 V94" fill="none" stroke="url(#silver-mirror)" stroke-width="8" stroke-linecap="round"/>
           <path d="M104,104 V162 Q104,182 118,186" class="mirror-sheen" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
         </g>`
      : "";

    const precipitateLayer = hasPrecipitate
      ? `<g class="precipitate-layer">
           <path d="M99,169 Q130,178 161,169 L160,174 Q130,193 100,174 Z" class="precip-pile" fill="${safeOutcome.precipitateColor}"/>
           <circle cx="116" cy="175" r="3" fill="#9a2e14"/>
           <circle cx="132" cy="180" r="3.5" fill="#9a2e14"/>
           <circle cx="145" cy="174" r="2.8" fill="#9a2e14"/>
           <circle cx="114" cy="172" r="2.2" class="precip-grain grain-1" fill="#c84624"/>
           <circle cx="126" cy="176" r="2.5" class="precip-grain grain-2" fill="#9a2e14"/>
           <circle cx="138" cy="174" r="2.1" class="precip-grain grain-3" fill="#c84624"/>
           <circle cx="147" cy="173" r="2.4" class="precip-grain grain-4" fill="#9a2e14"/>
         </g>`
      : "";

    const heatLayer = heated
      ? `<g class="heat-waves">
           <rect x="68" y="128" width="124" height="78" rx="10" fill="#fbbf24" fill-opacity="0.16" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 3"/>
           <path d="M92,62 Q86,52 92,42" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round"/>
           <path d="M130,54 Q124,44 130,34" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round"/>
           <path d="M168,62 Q162,52 168,42" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round"/>
           <text x="130" y="216" text-anchor="middle" font-size="11" font-weight="700" fill="#b45309">Wasserbad 80 °C</text>
         </g>`
      : `<text x="130" y="216" text-anchor="middle" font-size="11" font-weight="600" fill="#64748b">Raumtemperatur 20 °C</text>`;

    return `<svg viewBox="0 0 260 225" class="vessel-svg" data-apparatus="test-tube" data-precipitate="${hasPrecipitate}" data-mirror="${hasMirror}" data-heated="${heated}" role="img" aria-label="Reagenzglas-Versuchsstand">
      <defs>
        <linearGradient id="silver-mirror" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#f8fafc"/>
          <stop offset="35%" stop-color="#94a3b8"/>
          <stop offset="65%" stop-color="#e2e8f0"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
        <linearGradient id="tube-shine" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.5"/>
          <stop offset="30%" stop-color="#ffffff" stop-opacity="0.05"/>
          <stop offset="85%" stop-color="#ffffff" stop-opacity="0.25"/>
        </linearGradient>
      </defs>
      ${heatLayer}
      <path d="M96,98 V166 Q96,194 130,194 Q164,194 164,166 V98 Z" class="vessel-liquid${isBenedictPos ? " is-benedict-pos" : ""}" fill="${liqColor}" fill-opacity="${liqOpacity}"/>
      <ellipse cx="130" cy="98" rx="34" ry="5" class="vessel-meniscus${enableVesselMotion && reagentAdded ? " meniscus-wave" : ""}${isBenedictPos ? " is-benedict-pos" : ""}" fill="${liqColor}" fill-opacity="${Math.min(1, liqOpacity + 0.15)}"/>
      ${dropsLayer}
      ${precipitateLayer}
      ${mirrorLayer}
      <path d="M95,28 V166 Q95,195 130,195 Q165,195 165,166 V28" fill="url(#tube-shine)" stroke="#64748b" stroke-width="3"/>
      <ellipse cx="130" cy="28" rx="37" ry="6" fill="none" stroke="#64748b" stroke-width="3"/>
    </svg>`;
  }

  function initVersuchsDatenbank({ document: doc, storage, db } = {}) {
    const targetDoc = doc || (typeof document !== "undefined" ? document : null);
    const database = db || root.VERSUCHS_DATENBANK;
    if (!targetDoc || !database || !Array.isArray(database.experiments) || database.experiments.length === 0) {
      return null;
    }

    const store = createStorageAdapter(
      storage !== undefined ? storage : typeof localStorage !== "undefined" ? localStorage : null
    );
    const orderedExperiments = [...database.experiments].sort(
      (a, b) => (a.learningPathOrder || 99) - (b.learningPathOrder || 99)
    );

    let doneSet;
    try {
      const parsed = JSON.parse(store.get(STORAGE_KEYS.done, "[]"));
      doneSet = new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      doneSet = new Set();
    }

    const state = {
      theoryTab: "particle", // "particle" | "lab" | "lf"
      query: "",
      category: "Alle",
      drawerOpen: false,
      introDismissed: store.get(STORAGE_KEYS.introDismissed, "false") === "true",
      lfAllOpen: store.get(STORAGE_KEYS.lfOpen, "false") === "true",
      theme: (() => { try { const q = new URLSearchParams(root.location.search).get("theme"); if (q === "light" || q === "dark") return q; } catch (e) {} return store.get(STORAGE_KEYS.theme, "auto"); })(),
      lab: createLabState(orderedExperiments[0]),
      modalSampleId: null,
      calorimetry: {
        fileName: "",
        infoText: "",
        errorText: "",
        rawRows: [],
        hasPhaseColumn: false,
        useManualPhases: false,
        vorperiodeEnd: 10,
        hauptperiodeEnd: 15,
        cKal: 120.0,
        mLoesung: 100.0,
        cLoesung: 4.183,
        nStoff: 0.002,
        ausgabeName: "kalorimetrie_ergebnis",
        result: null
      },
      doneIds: doneSet
    };

    let activeWorkbenchInstance = null;

    const el = {
      appBody: targetDoc.getElementById("app-body"),
      catalogToggleBtn: targetDoc.getElementById("catalog-toggle-btn"),
      catalogCloseBtn: targetDoc.getElementById("catalog-close-btn"),
      catalogBackdrop: targetDoc.getElementById("catalog-backdrop"),
      lfToggleBtn: targetDoc.getElementById("lf-toggle-btn"),
      themeToggleBtn: targetDoc.getElementById("theme-toggle-btn"),
      catalogControls: targetDoc.getElementById("catalog-controls"),
      searchInput: targetDoc.getElementById("search-input"),
      categoryChips: targetDoc.getElementById("category-chips"),
      experimentGrid: targetDoc.getElementById("experiment-grid"),
      splitLayout: targetDoc.getElementById("split-layout"),
      workbenchView: targetDoc.getElementById("workbench-view"),
      workbenchStage: targetDoc.getElementById("workbench-stage"),
      workbenchDock: targetDoc.getElementById("workbench-dock"),
      experimentHeader: targetDoc.getElementById("experiment-header"),
      standardLabView: targetDoc.getElementById("standard-lab-view"),
      calorimetryControls: targetDoc.getElementById("calorimetry-controls"),
      sampleButtons: targetDoc.getElementById("sample-buttons"),
      sampleFormulaHint: targetDoc.getElementById("sample-formula-hint"),
      reagentBtn: targetDoc.getElementById("reagent-btn"),
      resetBtn: targetDoc.getElementById("reset-btn"),
      tempContainer: targetDoc.getElementById("temp-control-container"),
      labProcedureContainer: targetDoc.getElementById("lab-procedure-container"),
      vesselStage: targetDoc.getElementById("vessel-stage"),
      labObservation: targetDoc.getElementById("lab-observation"),
      theoryTablist: targetDoc.getElementById("theory-tablist"),
      theoryTabPanels: targetDoc.getElementById("theory-tab-panels"),
      tabParticleBtn: targetDoc.getElementById("tab-particle"),
      summaryCard: targetDoc.getElementById("summary-card"),
      particleStage: targetDoc.getElementById("particle-stage"),
      calorimetryOutput: targetDoc.getElementById("calorimetry-output"),
      lfContainer: targetDoc.getElementById("lf-container"),
      moleculeModal: targetDoc.getElementById("molecule-modal"),
      moleculeModalKicker: targetDoc.getElementById("molecule-modal-kicker"),
      moleculeModalTitle: targetDoc.getElementById("molecule-modal-title"),
      moleculeModalSamples: targetDoc.getElementById("molecule-modal-samples"),
      moleculeModalBody: targetDoc.getElementById("molecule-modal-body"),
      moleculeModalClose: targetDoc.getElementById("molecule-modal-close"),
      introOpenBtn: targetDoc.getElementById("intro-open-btn"),
      introWelcomeStrip: targetDoc.getElementById("intro-welcome-strip"),
      introWelcomeThumb: targetDoc.getElementById("intro-welcome-thumb"),
      introWelcomePlayBtn: targetDoc.getElementById("intro-welcome-play-btn"),
      introWelcomeDismissBtn: targetDoc.getElementById("intro-welcome-dismiss-btn"),
      introVideoDialog: targetDoc.getElementById("intro-video-dialog"),
      introVideoClose: targetDoc.getElementById("intro-video-close"),
      introModalVideo: targetDoc.getElementById("intro-modal-video")
    };

    function getCurrentExperiment() {
      return orderedExperiments.find((e) => e.id === state.lab.experimentId) || orderedExperiments[0];
    }

    function getVisibleExperiments() {
      return orderedExperiments.filter((e) => state.lfAllOpen || e.level !== "LF");
    }

    function syncCatalogUi() {
      const exp = getCurrentExperiment();
      const isWorkbench = Boolean(exp && exp.workspaceMode === "workbench");
      const drawerOpen = Boolean(state.drawerOpen);

      if (el.appBody && el.appBody.classList) {
        el.appBody.classList.toggle("is-workbench-mode", isWorkbench);
      }
      if (el.catalogControls && el.catalogControls.classList) {
        el.catalogControls.classList.toggle("is-drawer-open", drawerOpen);
      }
      if (el.catalogBackdrop) {
        el.catalogBackdrop.hidden = !drawerOpen;
      }
      if (el.catalogToggleBtn && typeof el.catalogToggleBtn.setAttribute === "function") {
        el.catalogToggleBtn.setAttribute("aria-expanded", String(drawerOpen));
      }
    }

    function syncIntroWelcomeUi() {
      if (el.introWelcomeStrip) {
        el.introWelcomeStrip.hidden = Boolean(state.introDismissed);
      }
    }

    function applyTheme() {
      const htmlEl = targetDoc.documentElement;
      if (!htmlEl || !htmlEl.setAttribute) return;
      if (state.theme === "light" || state.theme === "dark") {
        htmlEl.setAttribute("data-theme", state.theme);
      } else if (htmlEl.removeAttribute) {
        htmlEl.removeAttribute("data-theme");
      }
      if (el.themeToggleBtn) {
        const label = state.theme === "dark" ? "Hell" : state.theme === "light" ? "Dunkel" : "Design";
        el.themeToggleBtn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#icon-${state.theme === "dark" ? "sun" : "moon"}"/></svg><span>${label}</span>`;
      }
    }

    function syncLfButton() {
      if (!el.lfToggleBtn) return;
      const isActive = Boolean(state.lfAllOpen);
      el.lfToggleBtn.setAttribute("aria-expanded", String(isActive));
      el.lfToggleBtn.textContent = isActive ? "LF: Aktiv" : "LF: Aus (BF)";
    }

    let lastChipKey = null;

    function renderChips() {
      if (!el.categoryChips) return;
      const visibleCategories = new Set(getVisibleExperiments().map((e) => e.category).filter(Boolean));
      const orderedCats = (database.categories || []).filter((cat) => visibleCategories.has(cat));
      const chipNames = ["Alle", ...orderedCats];
      if (!chipNames.includes(state.category)) {
        state.category = "Alle";
      }
      const chipKey = chipNames.join("|");
      const existingChips =
        chipKey === lastChipKey && typeof el.categoryChips.querySelectorAll === "function"
          ? el.categoryChips.querySelectorAll("[data-category]")
          : [];
      if (existingChips.length === chipNames.length) {
        Array.from(existingChips).forEach((btn) => {
          const active = btn.getAttribute("data-category") === state.category;
          if (btn.classList && typeof btn.classList.toggle === "function") {
            btn.classList.toggle("is-active", active);
          }
          if (typeof btn.setAttribute === "function") {
            btn.setAttribute("aria-pressed", String(active));
          }
        });
        return;
      }

      lastChipKey = chipKey;
      el.categoryChips.innerHTML = chipNames
        .map(
          (chip) =>
            `<button type="button" class="chip-btn${state.category === chip ? " is-active" : ""}" data-category="${escapeHtml(chip)}" aria-pressed="${state.category === chip}">${escapeHtml(chip)}</button>`
        )
        .join("");
    }

    let lastCatalogIds = null;

    function preserveScroll(fn) {
      const canRestore =
        typeof root.scrollY === "number" &&
        typeof root.scrollTo === "function";
      const x = canRestore ? root.scrollX || 0 : 0;
      const y = canRestore ? root.scrollY : 0;
      fn();
      if (canRestore && root.scrollY !== y) {
        root.scrollTo(x, y);
      }
    }

    function renderCatalog() {
      if (!el.experimentGrid) return;
      const filtered = filterExperiments(orderedExperiments, {
        query: state.query,
        category: state.category,
        includeLf: state.lfAllOpen
      });
      if (filtered.length === 0) {
        lastCatalogIds = "";
        el.experimentGrid.innerHTML = `<p class="subtitle">Keine passenden Versuche gefunden.</p>`;
        return;
      }
      const idsKey = `${state.category === "Alle" && !String(state.query).trim() ? "grouped" : "flat"}:${filtered.map((e) => e.id).join(",")}`;
      const existingCards =
        idsKey === lastCatalogIds && typeof el.experimentGrid.querySelectorAll === "function"
          ? el.experimentGrid.querySelectorAll("[data-exp-id]")
          : [];
      if (existingCards.length === filtered.length) {
        Array.from(existingCards).forEach((card, i) => {
          const exp = filtered[i];
          const selected = exp.id === state.lab.experimentId;
          if (card.classList && typeof card.classList.toggle === "function") {
            card.classList.toggle("is-selected", selected);
          }
        });
        return;
      }

      lastCatalogIds = idsKey;
      const renderSidebarCard = (exp) => {
        const selected = exp.id === state.lab.experimentId;
        return `<button type="button" role="listitem" class="exp-card${selected ? " is-selected" : ""}" data-exp-id="${escapeHtml(exp.id)}" title="${escapeHtml(exp.subtitle)}">
            <span class="exp-card-title">${escapeHtml(exp.title)}</span>
          </button>`;
      };

      const shouldGroup = state.category === "Alle" && !String(state.query).trim();
      if (shouldGroup) {
        const groups = [];
        const byCat = new Map();
        filtered.forEach((exp) => {
          const cat = exp.category || "Weitere";
          if (!byCat.has(cat)) {
            const list = [];
            byCat.set(cat, list);
            groups.push([cat, list]);
          }
          byCat.get(cat).push(exp);
        });
        el.experimentGrid.innerHTML = groups
          .map(
            ([cat, items]) =>
              `<div class="sidebar-group-label" role="presentation">${escapeHtml(cat)}</div>${items.map(renderSidebarCard).join("")}`
          )
          .join("");
      } else {
        el.experimentGrid.innerHTML = filtered.map(renderSidebarCard).join("");
      }
    }

    function renderExperimentStructure(exp) {
      if (activeWorkbenchInstance && typeof activeWorkbenchInstance.destroy === "function") {
        activeWorkbenchInstance.destroy();
        activeWorkbenchInstance = null;
      }

      const isWorkbench = exp.workspaceMode === "workbench";
      if (el.splitLayout) el.splitLayout.hidden = isWorkbench;
      if (el.workbenchView) el.workbenchView.hidden = !isWorkbench;

      if (isWorkbench) {
        state.drawerOpen = false;
        syncCatalogUi();
        if (el.workbenchStage) el.workbenchStage.innerHTML = "";
        if (el.workbenchDock) el.workbenchDock.innerHTML = "";
        const wbApi = root.WORKBENCH_MODULES && root.WORKBENCH_MODULES[exp.id];
        if (wbApi && typeof wbApi.mount === "function") {
          activeWorkbenchInstance = wbApi.mount({
            stageEl: el.workbenchStage,
            dockEl: el.workbenchDock,
            getLfActive: () => state.lfAllOpen,
            store,
            doc: targetDoc
          });
        }
        syncLfButton();
        return;
      }

      syncCatalogUi();

      if (el.experimentHeader) {
        el.experimentHeader.innerHTML = `<h2 id="experiment-title">${escapeHtml(exp.title)}</h2>
          <p class="subtitle">${escapeHtml(exp.subtitle)}</p>`;
      }

      if (el.sampleButtons) {
        el.sampleButtons.innerHTML = exp.labConfig.samples
          .map((s) => {
            const active = state.lab.sampleId === s.id;
            return `<button type="button" class="sample-btn${active ? " is-active" : ""}" data-sample-id="${escapeHtml(s.id)}" aria-pressed="${active}" title="${escapeHtml(s.formulaHint)}">${escapeHtml(s.label)}</button>`;
          })
          .join("");
      }

      if (el.tempContainer) {
        if (exp.labConfig.supportsHeating) {
          el.tempContainer.innerHTML = `<button type="button" id="heat-toggle-btn" class="heat-btn${state.lab.heated ? " is-hot" : ""}" aria-pressed="${state.lab.heated}">
            ${state.lab.heated ? "80 °C (Abkühlen)" : "Erwärmen (80 °C)"}
          </button>`;
        } else {
          el.tempContainer.innerHTML = `<span class="temp-badge" title="Raumtemperatur ausreichend">20 °C</span>`;
        }
      }

      if (el.labProcedureContainer) {
        const proc = exp.labConfig && exp.labConfig.labProcedure;
        if (proc) {
          const volumesHtml = (proc.volumes || [])
            .map((v) => `<li>${escapeHtml(v)}</li>`)
            .join("");
          const stepsHtml = (proc.steps || [])
            .map((s) => `<li>${escapeHtml(s)}</li>`)
            .join("");
          const tipsHtml = (proc.troubleshooting || [])
            .map((t) => `<li><strong>${escapeHtml(t.label)}:</strong> ${escapeHtml(t.text)}</li>`)
            .join("");
          el.labProcedureContainer.innerHTML = `<details class="lab-procedure-box">
            <summary><span class="lab-proc-badge">Labor</span> ${escapeHtml(proc.title || "Labor-Durchführung: Mengen & Praxishinweise")}</summary>
            <div class="lab-procedure-content">
              ${volumesHtml ? `<div class="lab-proc-section"><span class="lab-proc-heading">Mengen &amp; Ansätze</span><ul>${volumesHtml}</ul></div>` : ""}
              ${stepsHtml ? `<div class="lab-proc-section"><span class="lab-proc-heading">Schrittfolge im Labor</span><ol>${stepsHtml}</ol></div>` : ""}
              ${tipsHtml ? `<div class="lab-proc-section lab-proc-tips"><span class="lab-proc-heading">Praxishinweise &amp; typische Fehlerquellen</span><ul>${tipsHtml}</ul></div>` : ""}
              ${proc.safety ? `<p class="lab-proc-safety"><strong>Sicherheit &amp; Entsorgung:</strong> ${escapeHtml(proc.safety)}</p>` : ""}
            </div>
          </details>`;
        } else {
          el.labProcedureContainer.innerHTML = "";
        }
      }

      if (el.summaryCard) {
        el.summaryCard.innerHTML = `
          <div class="summary-row"><span class="summary-key">Nachgewiesen:</span><span>${escapeHtml(exp.summaryCard.target)}</span></div>
          <div class="summary-row"><span class="summary-key">Reagenz:</span><span>${escapeHtml(exp.summaryCard.reagent)}</span></div>
          <div class="summary-row"><span class="summary-key">Signal (+):</span><span>${escapeHtml(exp.summaryCard.positiveSignal)}</span></div>`;
      }

      if (el.particleStage) {
        const legendHtml = (exp.particleModel.legend || [])
          .map(
            (item) =>
              `<span class="legend-item"><span class="legend-dot" style="background:${escapeHtml(item.color)}"></span>${escapeHtml(item.label)}</span>`
          )
          .join("");
        el.particleStage.innerHTML = `<h3>${escapeHtml(exp.particleModel.title)}</h3>
          <button type="button" class="particle-trigger" data-open-molecules aria-haspopup="dialog" aria-label="Molekülstrukturdarstellungen im Pop-up öffnen">
            <span class="particle-svg-slot"></span>
            <span class="particle-trigger-cta">Molekülstrukturen ansehen · <strong class="particle-trigger-sample"></strong></span>
          </button>
          <div class="legend-row">${legendHtml}</div>`;
      }

      if (el.lfContainer) {
        const blocksHtml = (exp.lfSection.blocks || [])
          .map((b) => `<div class="lf-block"><h4>${escapeHtml(b.heading)}</h4>${b.html}</div>`)
          .join("");
        el.lfContainer.innerHTML = `<details class="lf-box"${state.lfAllOpen || state.theoryTab === "lf" ? " open" : ""}>
          <summary><span class="lf-badge">LF</span> ${escapeHtml(exp.lfSection.title)}</summary>
          <div class="lf-content">${blocksHtml}</div>
        </details>`;
      }

      const isCalorimetry = exp.workspaceMode === "calorimetry";
      if (el.standardLabView) el.standardLabView.hidden = isCalorimetry;
      if (el.calorimetryControls) el.calorimetryControls.hidden = !isCalorimetry;
      if (el.particleStage) el.particleStage.hidden = isCalorimetry;
      if (el.calorimetryOutput) el.calorimetryOutput.hidden = !isCalorimetry;
      if (el.tabParticleBtn) {
        el.tabParticleBtn.textContent = isCalorimetry ? "Auswertung & Plot" : "Teilchenebene";
      }

      syncLfButton();
      if (isCalorimetry) {
        renderCalorimetryUi();
      } else {
        updateExperimentState();
      }
    }

    function triggerTextDownload(filename, content, mimeType) {
      if (typeof Blob === "undefined" || typeof URL === "undefined" || !targetDoc.createElement) return;
      const blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = targetDoc.createElement("a");
      a.href = url;
      a.download = filename;
      if (targetDoc.body && typeof targetDoc.body.appendChild === "function") {
        targetDoc.body.appendChild(a);
      }
      if (typeof a.click === "function") a.click();
      if (typeof a.remove === "function") a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function downloadSvgAsPng(filename, svgMarkup) {
      if (!targetDoc.createElement || typeof Image === "undefined") return;
      const canvas = targetDoc.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 700;
      const ctx = canvas.getContext && canvas.getContext("2d");
      if (!ctx) return;
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = targetDoc.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = filename;
        if (targetDoc.body && typeof targetDoc.body.appendChild === "function") {
          targetDoc.body.appendChild(a);
        }
        if (typeof a.click === "function") a.click();
        if (typeof a.remove === "function") a.remove();
      };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgMarkup);
    }

    function syncCalorimetryInputsFromDom() {
      if (!el.calorimetryControls || typeof el.calorimetryControls.querySelector !== "function") return;
      const cs = state.calorimetry;
      const readNum = (sel, fallback) => {
        const input = el.calorimetryControls.querySelector(sel);
        if (!input) return fallback;
        const val = Number(String(input.value).replace(",", "."));
        return Number.isFinite(val) ? val : fallback;
      };
      cs.cKal = readNum("#calo-c-kal", cs.cKal);
      cs.mLoesung = readNum("#calo-m-loesung", cs.mLoesung);
      cs.cLoesung = readNum("#calo-c-loesung", cs.cLoesung);
      cs.nStoff = readNum("#calo-n-stoff", cs.nStoff);
      cs.vorperiodeEnd = Math.max(1, Math.floor(readNum("#calo-vor-end", cs.vorperiodeEnd)));
      cs.hauptperiodeEnd = Math.max(cs.vorperiodeEnd + 1, Math.floor(readNum("#calo-haupt-end", cs.hauptperiodeEnd)));
      const nameInput = el.calorimetryControls.querySelector("#calo-export-name");
      if (nameInput) {
        cs.ausgabeName = String(nameInput.value || "").trim() || "kalorimetrie_ergebnis";
      }
    }

    function renderCalorimetryUi() {
      const api = root.KALORIMETRIE_TOOL;
      const cs = state.calorimetry;
      const rowCount = cs.rawRows.length;
      const manualVisible = rowCount > 0 && (!cs.hasPhaseColumn || cs.useManualPhases);

      if (el.calorimetryControls) {
        const statusHtml = cs.errorText
          ? `<p id="calo-status" class="calo-status" data-tone="error" role="alert">${escapeHtml(cs.errorText)}</p>`
          : cs.infoText
            ? `<p id="calo-status" class="calo-status" data-tone="${manualVisible && !cs.hasPhaseColumn ? "warn" : "info"}" aria-live="polite">${escapeHtml(cs.infoText)}${rowCount ? ` (${rowCount} Messpunkte${cs.fileName ? ` · ${escapeHtml(cs.fileName)}` : ""})` : ""}</p>`
            : `<p id="calo-status" class="calo-status" data-tone="info">SparkVue- oder Standard-CSV hochladen bzw. Beispieldaten laden.</p>`;

        const manualToggleHtml =
          rowCount > 0 && cs.hasPhaseColumn
            ? `<label class="calo-checkbox-row"><input id="calo-manual-toggle" type="checkbox"${cs.useManualPhases ? " checked" : ""}><span>Phasengrenzen manuell festlegen</span></label>`
            : "";

        const manualPhaseHtml = manualVisible
          ? `<div class="calo-phase-grid">
               <label class="calo-field">
                 <span>Vorperiode endet bei Zeile</span>
                 <input id="calo-vor-end" type="number" min="2" max="${Math.max(2, rowCount - 4)}" step="1" value="${escapeHtml(cs.vorperiodeEnd)}">
               </label>
               <label class="calo-field">
                 <span>Hauptperiode endet bei Zeile</span>
                 <input id="calo-haupt-end" type="number" min="${Math.min(rowCount - 2, cs.vorperiodeEnd + 2)}" max="${Math.max(4, rowCount - 2)}" step="1" value="${escapeHtml(cs.hauptperiodeEnd)}">
               </label>
             </div>`
          : "";

        el.calorimetryControls.innerHTML = `
          <div class="calo-section">
            <span class="control-label">1. Messdaten (CSV)</span>
            <div class="calo-upload-box">
              <label class="calo-file-label" for="calo-file-input">
                <span class="ghost-btn calo-file-btn">CSV-Datei wählen</span>
                <input id="calo-file-input" type="file" accept=".csv,text/csv" class="sr-only">
              </label>
              <button type="button" class="ghost-btn" data-calo-action="load-demo">Beispieldaten</button>
              <button type="button" class="ghost-btn" data-calo-action="download-muster">Muster-CSV ↓</button>
            </div>
            ${statusHtml}
            ${manualToggleHtml}
            ${manualPhaseHtml}
          </div>

          <div class="calo-section">
            <span class="control-label">2. Kalorimeter- &amp; Stoffparameter</span>
            <div class="calo-param-grid">
              <label class="calo-field">
                <span>C_kal [J/K]</span>
                <input id="calo-c-kal" type="number" step="0.1" value="${escapeHtml(cs.cKal)}">
              </label>
              <label class="calo-field">
                <span>m_Lösung [g]</span>
                <input id="calo-m-loesung" type="number" step="0.1" value="${escapeHtml(cs.mLoesung)}">
              </label>
              <label class="calo-field">
                <span>c_Lösung [J/g/K]</span>
                <input id="calo-c-loesung" type="number" step="0.001" value="${escapeHtml(cs.cLoesung)}">
              </label>
              <label class="calo-field">
                <span>Stoffmenge n [mol]</span>
                <input id="calo-n-stoff" type="number" step="0.001" min="0" value="${escapeHtml(cs.nStoff)}">
              </label>
              <label class="calo-field calo-field-wide">
                <span>Dateiname (Export)</span>
                <input id="calo-export-name" type="text" value="${escapeHtml(cs.ausgabeName)}">
              </label>
            </div>
            <div class="action-row">
              <button type="button" class="primary-btn" data-calo-action="calculate"${rowCount === 0 ? ' aria-disabled="true"' : ""}>Berechnung starten</button>
            </div>
          </div>`;
      }

      if (el.calorimetryOutput) {
        if (!cs.result || !api) {
          el.calorimetryOutput.innerHTML = `
            <div class="calo-empty-state">
              <h3>Equal-Area-Auswertung bereit</h3>
              <p class="subtitle">Lade links eine SparkVue- oder Standard-CSV hoch oder starte direkt mit den Beispieldaten einer exothermen Neutralisationsreaktion.</p>
              <button type="button" class="primary-btn" data-calo-action="load-demo">Beispieldaten laden &amp; auswerten</button>
            </div>`;
        } else {
          const m = cs.result.metrics;
          const r = cs.result.resultRow;
          const plotSvg = api.renderCalorimetryPlotSvg(cs.result, {
            title: cs.ausgabeName || "Kalorimetrie-Auswertung"
          });
          const dhStr = Number.isFinite(m.deltaH_kJ) ? `${m.deltaH_kJ.toFixed(2)} kJ/mol` : "–";
          const thermoLabel = Number.isFinite(m.deltaH_kJ)
            ? m.deltaH_kJ < 0
              ? "exotherm"
              : m.deltaH_kJ > 0
                ? "endotherm"
                : "thermoneutral"
            : "";
          el.calorimetryOutput.innerHTML = `
            <div class="calo-metrics-grid">
              <div class="calo-metric-card"><span class="calo-metric-label">T₁ (korr.)</span><strong class="calo-metric-value">${m.T1_corr.toFixed(2)} °C</strong><small>${(m.T1_corr + 273.15).toFixed(2)} K</small></div>
              <div class="calo-metric-card"><span class="calo-metric-label">T₂ (korr.)</span><strong class="calo-metric-value">${m.T2_corr.toFixed(2)} °C</strong><small>${(m.T2_corr + 273.15).toFixed(2)} K</small></div>
              <div class="calo-metric-card"><span class="calo-metric-label">ΔT = T₁ − T₂</span><strong class="calo-metric-value">${m.deltaT_corr.toFixed(2)} °C</strong><small>${m.deltaT_corr.toFixed(2)} K</small></div>
              <div class="calo-metric-card"><span class="calo-metric-label">Wärme Q</span><strong class="calo-metric-value">${m.Q_reaktion.toFixed(2)} J</strong><small>t_split = ${m.splitTime.toFixed(1)} s</small></div>
              <div class="calo-metric-card calo-metric-accent"><span class="calo-metric-label">ΔH${thermoLabel ? ` (${thermoLabel})` : ""}</span><strong class="calo-metric-value">${escapeHtml(dhStr)}</strong><small>n = ${r.n_Stoff_mol.toFixed(3)} mol</small></div>
            </div>
            <div class="calo-plot-frame">${plotSvg}</div>
            <div class="calo-export-row">
              <button type="button" class="ghost-btn" data-calo-action="download-png">Plot als PNG ↓</button>
              <button type="button" class="ghost-btn" data-calo-action="download-csv">Ergebnisse als CSV ↓</button>
            </div>
            <div class="calo-results-grid" aria-label="Detaillierte Auswertungswerte">
              <div class="calo-res-row"><span>Korrigierte Temperaturdifferenz ΔT</span><strong>${r.deltaT_C.toFixed(3)} °C</strong></div>
              <div class="calo-res-row"><span>Reaktionswärme Q</span><strong>${r.Q_J.toFixed(2)} J</strong></div>
              <div class="calo-res-row"><span>Molare Enthalpie ΔH</span><strong>${Number.isFinite(r.deltaH_kJ_mol) ? `${r.deltaH_kJ_mol.toFixed(2)} kJ/mol` : "–"}</strong></div>
              <div class="calo-res-row"><span>Splitzeitpunkt (Equal-Area)</span><strong>${r.splitTime_s.toFixed(1)} s</strong></div>
              <div class="calo-res-row"><span>Kalorimeterkapazität C_kal</span><strong>${r.C_kal_J_K.toFixed(1)} J/K</strong></div>
              <div class="calo-res-row"><span>Lösung (m · c)</span><strong>${r.m_Loesung_g.toFixed(1)} g · ${r.c_Loesung_J_g_K.toFixed(3)} J/g/K</strong></div>
            </div>`;
        }
      }
    }

    function updateExperimentState() {
      const exp = getCurrentExperiment();
      const outcome = exp.labConfig.getOutcome(state.lab.sampleId, {
        reagentAdded: state.lab.reagentAdded,
        heated: state.lab.heated
      });

      preserveScroll(() => {
        const activeSample =
          exp.labConfig.samples.find((s) => s.id === state.lab.sampleId) || exp.labConfig.samples[0];

        if (el.sampleFormulaHint) {
          el.sampleFormulaHint.textContent =
            activeSample && activeSample.formulaHint ? activeSample.formulaHint : "";
        }

        if (el.sampleButtons && typeof el.sampleButtons.querySelectorAll === "function") {
          Array.from(el.sampleButtons.querySelectorAll("[data-sample-id]")).forEach((btn) => {
            const active = btn.getAttribute("data-sample-id") === state.lab.sampleId;
            if (btn.classList && typeof btn.classList.toggle === "function") {
              btn.classList.toggle("is-active", active);
            }
            if (typeof btn.setAttribute === "function") {
              btn.setAttribute("aria-pressed", String(active));
            }
          });
        }

        if (el.reagentBtn) {
          el.reagentBtn.textContent = state.lab.reagentAdded
            ? `${exp.labConfig.reagentLabel} zugegeben`
            : exp.labConfig.reagentActionLabel;
          if (el.reagentBtn.classList && typeof el.reagentBtn.classList.toggle === "function") {
            el.reagentBtn.classList.toggle("is-added", state.lab.reagentAdded);
          }
          if (typeof el.reagentBtn.setAttribute === "function") {
            el.reagentBtn.setAttribute("aria-disabled", String(state.lab.reagentAdded));
          }
        }

        if (el.tempContainer && exp.labConfig.supportsHeating) {
          const heatBtn =
            typeof el.tempContainer.querySelector === "function"
              ? el.tempContainer.querySelector("#heat-toggle-btn")
              : null;
          if (heatBtn) {
            if (heatBtn.classList && typeof heatBtn.classList.toggle === "function") {
              heatBtn.classList.toggle("is-hot", state.lab.heated);
            }
            if (typeof heatBtn.setAttribute === "function") {
              heatBtn.setAttribute("aria-pressed", String(state.lab.heated));
            }
            heatBtn.textContent = state.lab.heated
              ? "80 °C (Abkühlen)"
              : "Erwärmen (80 °C)";
          }
        }

        if (el.vesselStage) {
          el.vesselStage.innerHTML = renderVesselSvg(exp.labConfig.apparatus, outcome, state.lab);
        }

        if (el.labObservation) {
          el.labObservation.textContent = outcome.observationShort;
          el.labObservation.setAttribute("data-status", outcome.statusBadge);
        }

        if (el.particleStage) {
          const svgMarkup = exp.particleModel.renderSvg(state.lab.sampleId, { ...state.lab, outcome });
          const slot =
            typeof el.particleStage.querySelector === "function"
              ? el.particleStage.querySelector(".particle-svg-slot")
              : null;
          const sampleLabelEl =
            typeof el.particleStage.querySelector === "function"
              ? el.particleStage.querySelector(".particle-trigger-sample")
              : null;
          if (slot) {
            slot.innerHTML = svgMarkup;
            if (sampleLabelEl && activeSample) {
              sampleLabelEl.textContent = activeSample.label;
            }
          } else {
            const legendHtml = (exp.particleModel.legend || [])
              .map(
                (item) =>
                  `<span class="legend-item"><span class="legend-dot" style="background:${escapeHtml(item.color)}"></span>${escapeHtml(item.label)}</span>`
              )
              .join("");
            el.particleStage.innerHTML = `<h3>${escapeHtml(exp.particleModel.title)}</h3>
              <button type="button" class="particle-trigger" data-open-molecules aria-haspopup="dialog" aria-label="Molekülstrukturdarstellungen im Pop-up öffnen">
                <span class="particle-svg-slot">${svgMarkup}</span>
                <span class="particle-trigger-cta">Molekülstrukturen ansehen · <strong class="particle-trigger-sample">${escapeHtml(activeSample ? activeSample.label : "")}</strong></span>
              </button>
              <div class="legend-row">${legendHtml}</div>`;
          }
        }
      });
    }

    function renderTheoryTabs({ scrollSelected = false } = {}) {
      if (el.theoryTablist && typeof el.theoryTablist.querySelectorAll === "function") {
        let selectedTab = null;
        Array.from(el.theoryTablist.querySelectorAll("[data-theory-tab]")).forEach((tab) => {
          const isSelected = tab.getAttribute("data-theory-tab") === state.theoryTab;
          if (typeof tab.setAttribute === "function") {
            tab.setAttribute("aria-selected", String(isSelected));
            tab.setAttribute("tabindex", isSelected ? "0" : "-1");
          }
          if (typeof tab.toggleAttribute === "function") {
            tab.toggleAttribute("focusgroupstart", isSelected);
          }
          if (isSelected) selectedTab = tab;
        });
        if (scrollSelected && selectedTab && typeof selectedTab.scrollIntoView === "function") {
          selectedTab.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }

      if (el.theoryTabPanels && typeof el.theoryTabPanels.querySelectorAll === "function") {
        Array.from(el.theoryTabPanels.querySelectorAll("[data-theory-panel]")).forEach((panel) => {
          const isSelected = panel.getAttribute("data-theory-panel") === state.theoryTab;
          panel.hidden = isSelected ? false : "until-found";
          if (isSelected) {
            if (typeof panel.removeAttribute === "function") panel.removeAttribute("hidden");
            if (typeof panel.setAttribute === "function") panel.setAttribute("tabindex", "0");
          } else if (typeof panel.removeAttribute === "function") {
            panel.removeAttribute("tabindex");
          }
        });
      }
    }

    function renderAll() {
      applyTheme();
      renderChips();
      renderCatalog();
      renderExperimentStructure(getCurrentExperiment());
      renderTheoryTabs();
      syncCatalogUi();
      syncIntroWelcomeUi();
    }

    function saveDoneIds() {
      store.set(STORAGE_KEYS.done, JSON.stringify(Array.from(state.doneIds)));
    }

    let supportsDisplayTransition;
    function canTransitionDisplay() {
      if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
      if (
        typeof root.CSS?.supports !== "function" ||
        !root.CSS.supports("transition-behavior", "allow-discrete") ||
        !targetDoc.body ||
        typeof targetDoc.createElement !== "function" ||
        typeof root.getComputedStyle !== "function"
      ) {
        return false;
      }
      const probe = targetDoc.createElement("div");
      probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
      targetDoc.body.appendChild(probe);
      root.getComputedStyle(probe).display;
      probe.style.display = "none";
      supportsDisplayTransition = root.getComputedStyle(probe).display === "block";
      probe.remove();
      return supportsDisplayTransition;
    }

    function supportsTopLayerExit() {
      return (
        typeof root.CSS?.supports === "function" &&
        root.CSS.supports("overlay", "auto") &&
        canTransitionDisplay()
      );
    }

    async function closeTopLayer(dialog) {
      if (!dialog) return;
      if (typeof dialog.getAnimations === "function" && !supportsTopLayerExit()) {
        dialog.setAttribute("data-closing", "");
        const animations = dialog.getAnimations({ subtree: true });
        if (animations.length > 0) {
          await Promise.race([
            Promise.allSettled(animations.map((a) => a.finished)),
            new Promise((r) => setTimeout(r, 2000))
          ]);
        }
        if (typeof dialog.hasAttribute === "function" && !dialog.hasAttribute("data-closing")) return;
        if (typeof dialog.removeAttribute === "function") dialog.removeAttribute("data-closing");
      }
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.open = false;
      }
    }

    function renderMoleculeModalContent(exp, sampleId) {
      const api = root.MOLECULE_STRUCTURES;
      if (!el.moleculeModal || !api || typeof api.getMoleculeModalContent !== "function") return;
      state.modalSampleId = sampleId;
      const content = api.getMoleculeModalContent(exp.id, sampleId, state.lab);
      if (el.moleculeModalKicker) el.moleculeModalKicker.textContent = content.kicker || exp.title;
      if (el.moleculeModalTitle) el.moleculeModalTitle.textContent = content.title || "Molekülstrukturen";
      if (el.moleculeModalSamples) {
        el.moleculeModalSamples.innerHTML = exp.labConfig.samples
          .map((s) => {
            const active = s.id === sampleId;
            return `<button type="button" class="modal-sample-btn${active ? " is-active" : ""}" data-modal-sample-id="${escapeHtml(s.id)}" aria-pressed="${active}">
              ${escapeHtml(s.label)}
            </button>`;
          })
          .join("");
      }
      if (el.moleculeModalBody) {
        const groupsMap = new Map();
        (content.cards || []).forEach((card) => {
          const groupKey = card.rowGroup ?? 0;
          if (!groupsMap.has(groupKey)) {
            groupsMap.set(groupKey, { title: card.rowTitle || "", items: [] });
          }
          const grp = groupsMap.get(groupKey);
          if (!grp.title && card.rowTitle) grp.title = card.rowTitle;
          grp.items.push(card);
        });

        const flowGroupsHtml = Array.from(groupsMap.values())
          .map((grp) => {
            const rowItemsHtml = grp.items
              .map((card, idx) => {
                const isLastInRow = idx === grp.items.length - 1;
                const connectorHtml =
                  card.connector && !isLastInRow
                    ? `<div class="molecule-connector" aria-hidden="true">
                        <span class="molecule-connector-symbol">${escapeHtml(card.connector)}</span>
                        ${card.connectorLabel ? `<span class="molecule-connector-label">${escapeHtml(card.connectorLabel)}</span>` : ""}
                      </div>`
                    : "";
                return `<article class="molecule-card">
                    <div class="molecule-card-head">
                      <span class="molecule-step">${escapeHtml(card.step)}</span>
                      <span class="molecule-badge">${escapeHtml(card.badge)}</span>
                    </div>
                    <h2 class="molecule-card-title">${escapeHtml(card.name)}</h2>
                    <div class="molecule-svg-frame">${card.svg}</div>
                    <p class="molecule-caption">${escapeHtml(card.caption)}</p>
                  </article>${connectorHtml}`;
              })
              .join("");

            return `<div class="molecule-flow-group">
              ${grp.title ? `<h2 class="molecule-row-title">${escapeHtml(grp.title)}</h2>` : ""}
              <div class="molecule-flow-row" data-count="${grp.items.length}">${rowItemsHtml}</div>
            </div>`;
          })
          .join("");

        const statusNoteHtml = content.statusNote
          ? `<p class="molecule-status-note">${escapeHtml(content.statusNote)}</p>`
          : "";

        const reagentNote = content.reagentNote;
        const reagentHtml = reagentNote
          ? `<section class="molecule-reagent-panel" aria-label="Eingesetztes Reagenz">
              <div class="molecule-svg-frame molecule-reagent-svg">${reagentNote.svg}</div>
              <div class="molecule-reagent-info">
                <div class="molecule-card-head">
                  <span class="molecule-step">${escapeHtml(reagentNote.heading)}</span>
                  <span class="molecule-badge">${escapeHtml(reagentNote.badge)}</span>
                </div>
                <h2 class="molecule-card-title">${escapeHtml(reagentNote.name)}</h2>
                <p class="molecule-caption">${escapeHtml(reagentNote.caption)}</p>
              </div>
            </section>`
          : "";

        el.moleculeModalBody.innerHTML = `
          <p class="molecule-intro">${escapeHtml(content.intro)}</p>
          ${statusNoteHtml}
          <div class="molecule-flow">${flowGroupsHtml}</div>
          ${reagentHtml}
          ${content.takeaway ? `<p class="molecule-takeaway"><strong>Merke:</strong> ${escapeHtml(content.takeaway)}</p>` : ""}
        `;
        if (typeof el.moleculeModalBody.scrollTop === "number") {
          el.moleculeModalBody.scrollTop = 0;
        }
      }
    }

    const controller = {
      getState() {
        return {
          ...state,
          lab: { ...state.lab },
          doneIds: Array.from(state.doneIds)
        };
      },
      selectExperiment(experimentId) {
        const target = orderedExperiments.find((e) => e.id === experimentId);
        if (!target) return;
        state.lab = createLabState(target);
        state.drawerOpen = false;
        preserveScroll(() => {
          renderCatalog();
          renderExperimentStructure(target);
        });
      },
      selectSample(sampleId) {
        state.lab = reduceLabState(state.lab, { type: "select-sample", sampleId });
        updateExperimentState();
      },
      addReagent() {
        if (state.lab.reagentAdded) return;
        state.lab = reduceLabState(state.lab, { type: "add-reagent" });
        state.doneIds.add(state.lab.experimentId);
        saveDoneIds();
        preserveScroll(() => {
          renderCatalog();
          updateExperimentState();
        });
      },
      toggleHeat() {
        state.lab = reduceLabState(state.lab, { type: "toggle-heat" });
        updateExperimentState();
      },
      resetLab() {
        state.lab = reduceLabState(state.lab, { type: "reset" });
        updateExperimentState();
      },
      toggleCatalog(forceOpen) {
        state.drawerOpen = typeof forceOpen === "boolean" ? forceOpen : !state.drawerOpen;
        syncCatalogUi();
      },
      getWorkbenchState() {
        return activeWorkbenchInstance && typeof activeWorkbenchInstance.getInternalState === "function"
          ? activeWorkbenchInstance.getInternalState()
          : null;
      },
      toggleAllLf(forcedState) {
        state.lfAllOpen = typeof forcedState === "boolean" ? forcedState : !state.lfAllOpen;
        store.set(STORAGE_KEYS.lfOpen, String(state.lfAllOpen));
        const detailsNodes = targetDoc.querySelectorAll ? targetDoc.querySelectorAll("details.lf-box") : [];
        Array.from(detailsNodes).forEach((node) => {
          node.open = state.lfAllOpen;
        });
        syncLfButton();
        renderChips();
        renderCatalog();
        if (!state.lfAllOpen && getCurrentExperiment().level === "LF") {
          const fallback = getVisibleExperiments()[0];
          if (fallback) {
            controller.selectExperiment(fallback.id);
          }
          return;
        }
        if (activeWorkbenchInstance && typeof activeWorkbenchInstance.onLfChange === "function") {
          activeWorkbenchInstance.onLfChange(state.lfAllOpen);
        }
        if (state.lfAllOpen && getCurrentExperiment().workspaceMode !== "workbench") {
          state.theoryTab = "lf";
          renderTheoryTabs({ scrollSelected: true });
        }
      },
      setTheoryTab(tabId, { focus = false } = {}) {
        const valid = ["particle", "lab", "lf"];
        if (!valid.includes(tabId)) return;
        state.theoryTab = tabId;
        renderTheoryTabs({ scrollSelected: true });
        if (tabId === "lf" && el.lfContainer && typeof el.lfContainer.querySelector === "function") {
          const lfBox = el.lfContainer.querySelector("details.lf-box");
          if (lfBox && !lfBox.open) {
            lfBox.open = true;
          }
        }
        if (focus && el.theoryTablist && typeof el.theoryTablist.querySelector === "function") {
          const tabBtn = el.theoryTablist.querySelector(`[data-theory-tab="${tabId}"]`);
          if (tabBtn && typeof tabBtn.focus === "function") {
            tabBtn.focus();
          }
        }
      },
      toggleTheme() {
        const prefersDark =
          typeof root.matchMedia === "function" && root.matchMedia("(prefers-color-scheme: dark)").matches;
        const currentlyDark = state.theme === "dark" || (state.theme === "auto" && prefersDark);
        state.theme = currentlyDark ? "light" : "dark";
        store.set(STORAGE_KEYS.theme, state.theme);
        applyTheme();
        if (activeWorkbenchInstance && typeof activeWorkbenchInstance.onThemeChange === "function") {
          activeWorkbenchInstance.onThemeChange();
        }
      },
      openMoleculeModal(sampleIdOverride) {
        if (!el.moleculeModal) return;
        const exp = getCurrentExperiment();
        const targetSample = sampleIdOverride || state.lab.sampleId;
        renderMoleculeModalContent(exp, targetSample);
        openModalDialog(el.moleculeModal);
      },
      closeMoleculeModal() {
        return closeTopLayer(el.moleculeModal);
      },
      openIntroVideo() {
        openModalDialog(el.introVideoDialog);
      },
      closeIntroVideo() {
        pauseIntroVideo();
        return closeTopLayer(el.introVideoDialog);
      },
      dismissIntroWelcome(dismissed = true) {
        state.introDismissed = Boolean(dismissed);
        store.set(STORAGE_KEYS.introDismissed, String(state.introDismissed));
        syncIntroWelcomeUi();
      },
      loadCalorimetryCsvText(rawText, fileName) {
        const api = root.KALORIMETRIE_TOOL;
        if (!api) return null;
        const cs = state.calorimetry;
        try {
          const parsed = api.parseUploadedCsv(rawText);
          cs.rawRows = parsed.rows;
          cs.hasPhaseColumn = parsed.hasPhaseColumn;
          cs.useManualPhases = !parsed.hasPhaseColumn;
          cs.fileName = fileName || "messdaten.csv";
          cs.infoText = parsed.infoText;
          cs.errorText = "";
          cs.result = null;
          const n = parsed.rows.length;
          cs.vorperiodeEnd = Math.max(2, Math.min(n - 3, Math.floor(n * 0.35)));
          cs.hauptperiodeEnd = Math.max(cs.vorperiodeEnd + 2, Math.min(n - 2, Math.floor(n * 0.65)));
          if (parsed.hasPhaseColumn) {
            return controller.runCalorimetryCalculation();
          }
          renderCalorimetryUi();
          return null;
        } catch (err) {
          cs.rawRows = [];
          cs.hasPhaseColumn = false;
          cs.result = null;
          cs.fileName = fileName || "";
          cs.infoText = "";
          cs.errorText = err && err.message ? err.message : "Fehler beim Einlesen der CSV-Datei.";
          renderCalorimetryUi();
          return null;
        }
      },
      loadCalorimetryDemo() {
        const api = root.KALORIMETRIE_TOOL;
        if (!api) return null;
        state.calorimetry.cKal = 120.0;
        state.calorimetry.mLoesung = 100.0;
        state.calorimetry.cLoesung = 4.183;
        state.calorimetry.nStoff = 0.05;
        state.calorimetry.ausgabeName = "neutralisation_demo";
        return controller.loadCalorimetryCsvText(api.generateDemoCsv(), "demo_neutralisation.csv");
      },
      runCalorimetryCalculation() {
        const api = root.KALORIMETRIE_TOOL;
        if (!api) return null;
        syncCalorimetryInputsFromDom();
        const cs = state.calorimetry;
        if (!cs.rawRows || cs.rawRows.length === 0) {
          cs.errorText = "Bitte zuerst eine CSV-Datei hochladen oder Beispieldaten laden.";
          renderCalorimetryUi();
          return null;
        }
        try {
          const rowsForCalc =
            !cs.hasPhaseColumn || cs.useManualPhases
              ? api.applyManualPhases(cs.rawRows, cs.vorperiodeEnd, cs.hauptperiodeEnd)
              : cs.rawRows;
          cs.result = api.calculateCalorimetry(rowsForCalc, {
            cKal: cs.cKal,
            mLoesung: cs.mLoesung,
            cLoesung: cs.cLoesung,
            nStoff: cs.nStoff
          });
          cs.errorText = "";
          if (getCurrentExperiment().id === "kalorimetrie") {
            state.doneIds.add("kalorimetrie");
            saveDoneIds();
            renderCatalog();
          }
        } catch (err) {
          cs.result = null;
          cs.errorText = err && err.message ? err.message : "Berechnung nicht möglich.";
        }
        renderCalorimetryUi();
        return cs.result;
      }
    };

    // DOM Event Wiring
    if (el.catalogToggleBtn) el.catalogToggleBtn.addEventListener("click", () => controller.toggleCatalog());
    if (el.catalogCloseBtn) el.catalogCloseBtn.addEventListener("click", () => controller.toggleCatalog(false));
    if (el.catalogBackdrop) el.catalogBackdrop.addEventListener("click", () => controller.toggleCatalog(false));
    if (el.lfToggleBtn) el.lfToggleBtn.addEventListener("click", () => controller.toggleAllLf());
    if (el.themeToggleBtn) el.themeToggleBtn.addEventListener("click", () => controller.toggleTheme());
    if (el.reagentBtn) el.reagentBtn.addEventListener("click", () => controller.addReagent());
    if (el.resetBtn) el.resetBtn.addEventListener("click", () => controller.resetLab());

    if (typeof targetDoc.addEventListener === "function") {
      targetDoc.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && state.drawerOpen) {
          controller.toggleCatalog(false);
          if (el.catalogToggleBtn && typeof el.catalogToggleBtn.focus === "function") {
            el.catalogToggleBtn.focus();
          }
        }
      });
    }

    if (el.searchInput) {
      el.searchInput.addEventListener("input", (event) => {
        state.query = event.target.value;
        renderCatalog();
      });
    }

    if (el.categoryChips) {
      el.categoryChips.addEventListener("click", (event) => {
        const btn = event.target.closest && event.target.closest("[data-category]");
        if (!btn) return;
        state.category = btn.getAttribute("data-category");
        renderChips();
        renderCatalog();
      });
    }

    if (el.experimentGrid) {
      el.experimentGrid.addEventListener("click", (event) => {
        const card = event.target.closest && event.target.closest("[data-exp-id]");
        if (!card) return;
        controller.selectExperiment(card.getAttribute("data-exp-id"));
      });
    }

    if (el.sampleButtons) {
      el.sampleButtons.addEventListener("click", (event) => {
        const btn = event.target.closest && event.target.closest("[data-sample-id]");
        if (!btn) return;
        controller.selectSample(btn.getAttribute("data-sample-id"));
      });
    }

    if (el.tempContainer) {
      el.tempContainer.addEventListener("click", (event) => {
        const btn = event.target.closest && event.target.closest("#heat-toggle-btn");
        if (!btn) return;
        controller.toggleHeat();
      });
    }

    if (el.particleStage) {
      el.particleStage.addEventListener("click", (event) => {
        const trigger = event.target.closest && event.target.closest("[data-open-molecules]");
        if (!trigger) return;
        controller.openMoleculeModal();
      });
    }

    const handleCalorimetryAction = (action) => {
      const api = root.KALORIMETRIE_TOOL;
      const cs = state.calorimetry;
      if (action === "load-demo") {
        controller.loadCalorimetryDemo();
      } else if (action === "calculate") {
        controller.runCalorimetryCalculation();
      } else if (action === "download-muster" && api) {
        triggerTextDownload("kalorimetrie_muster.csv", api.generateMusterCsv(), "text/csv;charset=utf-8");
      } else if (action === "download-csv" && api && cs.result) {
        triggerTextDownload(`${cs.ausgabeName || "kalorimetrie_ergebnis"}.csv`, api.formatResultsCsv(cs.result), "text/csv;charset=utf-8");
      } else if (action === "download-png" && api && cs.result) {
        const svgMarkup = api.renderCalorimetryPlotSvg(cs.result, {
          title: cs.ausgabeName || "Kalorimetrie-Auswertung",
          forExport: true
        });
        downloadSvgAsPng(`${cs.ausgabeName || "kalorimetrie_ergebnis"}.png`, svgMarkup);
      }
    };

    if (el.calorimetryControls) {
      el.calorimetryControls.addEventListener("click", (event) => {
        const btn = event.target.closest && event.target.closest("[data-calo-action]");
        if (!btn) return;
        handleCalorimetryAction(btn.getAttribute("data-calo-action"));
      });

      el.calorimetryControls.addEventListener("change", (event) => {
        const t = event.target;
        if (!t) return;
        if (t.id === "calo-file-input") {
          const file = t.files && t.files[0];
          const api = root.KALORIMETRIE_TOOL;
          if (!file || !api) return;
          if (typeof file.arrayBuffer === "function") {
            file.arrayBuffer().then((buf) => {
              controller.loadCalorimetryCsvText(api.decodeCsvBytes(buf), file.name);
            });
          } else if (typeof file.text === "function") {
            file.text().then((txt) => controller.loadCalorimetryCsvText(txt, file.name));
          }
          return;
        }
        if (t.id === "calo-manual-toggle") {
          state.calorimetry.useManualPhases = Boolean(t.checked);
          renderCalorimetryUi();
          return;
        }
        syncCalorimetryInputsFromDom();
      });

      el.calorimetryControls.addEventListener("input", () => {
        syncCalorimetryInputsFromDom();
      });
    }

    if (el.calorimetryOutput) {
      el.calorimetryOutput.addEventListener("click", (event) => {
        const btn = event.target.closest && event.target.closest("[data-calo-action]");
        if (!btn) return;
        handleCalorimetryAction(btn.getAttribute("data-calo-action"));
      });
    }

    if (el.theoryTablist) {
      el.theoryTablist.addEventListener("click", (event) => {
        const tab = event.target.closest && event.target.closest("[data-theory-tab]");
        if (!tab) return;
        controller.setTheoryTab(tab.getAttribute("data-theory-tab"));
      });

      el.theoryTablist.addEventListener("keydown", (event) => {
        const hasNativeFocusgroup =
          typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "focusGroup");
        if (hasNativeFocusgroup) return;
        const tabs = Array.from(
          el.theoryTablist.querySelectorAll ? el.theoryTablist.querySelectorAll("[data-theory-tab]") : []
        );
        if (tabs.length === 0) return;
        const currentIdx = Math.max(
          0,
          tabs.findIndex((t) => t.getAttribute("data-theory-tab") === state.theoryTab)
        );
        let nextIdx = null;
        if (event.key === "ArrowRight") nextIdx = (currentIdx + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIdx = 0;
        else if (event.key === "End") nextIdx = tabs.length - 1;
        if (nextIdx === null) return;
        event.preventDefault();
        controller.setTheoryTab(tabs[nextIdx].getAttribute("data-theory-tab"), { focus: true });
      });
    }

    if (el.theoryTabPanels) {
      el.theoryTabPanels.addEventListener("beforematch", (event) => {
        const panel = event.target && event.target.closest && event.target.closest("[data-theory-panel]");
        if (!panel) return;
        controller.setTheoryTab(panel.getAttribute("data-theory-panel"));
      });
    }

    if (el.moleculeModalSamples) {
      el.moleculeModalSamples.addEventListener("click", (event) => {
        const btn = event.target.closest && event.target.closest("[data-modal-sample-id]");
        if (!btn) return;
        renderMoleculeModalContent(getCurrentExperiment(), btn.getAttribute("data-modal-sample-id"));
      });
    }

    function openModalDialog(dialog) {
      if (!dialog) return;
      if (typeof dialog.removeAttribute === "function") {
        dialog.removeAttribute("data-closing");
      }
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.open = true;
        }
      }
    }

    function pauseIntroVideo() {
      if (el.introModalVideo && typeof el.introModalVideo.pause === "function") {
        el.introModalVideo.pause();
      }
    }

    function wireModalDialog(dialogEl, closeBtnEl, onClose) {
      if (!dialogEl) return;
      dialogEl.addEventListener("close", () => {
        dialogEl.returnValue = "";
        if (typeof onClose === "function") onClose();
      });

      dialogEl.addEventListener("cancel", (event) => {
        if (!supportsTopLayerExit()) {
          event.preventDefault();
          closeTopLayer(dialogEl);
        }
      });

      if (closeBtnEl) {
        closeBtnEl.addEventListener("click", (event) => {
          if (!supportsTopLayerExit()) {
            event.preventDefault();
            closeTopLayer(dialogEl);
          }
        });
      }

      if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
        const isOutside = (event) => {
          const r = dialogEl.getBoundingClientRect();
          return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
        };
        let pressedOutside = false;
        dialogEl.addEventListener("pointerdown", (event) => {
          pressedOutside = isOutside(event);
        });
        dialogEl.addEventListener("pointerup", (event) => {
          if (pressedOutside && isOutside(event)) {
            closeTopLayer(dialogEl);
          }
        });
      }
    }

    wireModalDialog(el.moleculeModal, el.moleculeModalClose);
    wireModalDialog(el.introVideoDialog, el.introVideoClose, pauseIntroVideo);

    if (el.introOpenBtn) el.introOpenBtn.addEventListener("click", () => controller.openIntroVideo());
    if (el.introWelcomeThumb) el.introWelcomeThumb.addEventListener("click", () => controller.openIntroVideo());
    if (el.introWelcomePlayBtn) el.introWelcomePlayBtn.addEventListener("click", () => controller.openIntroVideo());
    if (el.introWelcomeDismissBtn) el.introWelcomeDismissBtn.addEventListener("click", () => controller.dismissIntroWelcome(true));

    renderAll();
    return controller;
  }

  root.VersuchsDBApp = {
    createStorageAdapter,
    filterExperiments,
    createLabState,
    reduceLabState,
    computeLfToggleState,
    renderVesselSvg,
    initVersuchsDatenbank
  };

  if (typeof document !== "undefined" && document.addEventListener) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => initVersuchsDatenbank());
    } else {
      initVersuchsDatenbank();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
