# Interaktive Versuchsdatenbank Kursstufe Chemie (Schule Birklehof)

> **Digitales Versuchskompendium & Nachschlagewerk für das Basisfach und Leistungsfach (Kursstufe Chemie BW)**  
> Module: **Nachweisreaktionen (Kohlenhydrate & Proteine)**, **Kalorimetrie (Equal-Area-Auswertung)** sowie **Elektrochemie (Galvanische Zellen, Iodometrie & Faraday-Gesetze)** im Werkbank-Layout.

---

## Didaktisches Konzept

* **Kompaktes Kompendium & Labor-Werkbank:** Nachweise arbeiten im bewährten Split-Screen; komplexe Experimente (`Galvanische Zellen`, `Iodometrie`, `Faraday-Gesetze`) nutzen das **Werkbank-+-Wissens-Dock-Layout** (große Experimentier- und Teilchenbühne oben, kompaktes Messprotokoll, Laboranleitung und Theorie/LF-Vertiefung darunter).
* **Schul-iPad-Optimierung (Katalog-Drawer):** Über `☰ Katalog` lässt sich die Seitenleiste jederzeit ein- und ausklappen; auf dem iPad und bei Werkbank-Versuchen öffnet sie als platzsparender Slide-in-Drawer.
* **BF / LF-Differenzierung:** Über `LF: Aus (BF)` / `LF: Aktiv` werden Leistungsfach-Module (`Tollens-Probe`, `Kalorimetrie`, `Iodometrie`, `Faraday-Gesetze`) sowie LF-Teilmodelle in `Galvanische Zellen` (`Doppelschicht`, `Expertenmodus`, `Nernst-Gleichung`) gezielt ein- oder ausgeblendet.
* **Einheitliche Polysaccharid-Modelle:** Polysaccharide (Amylose, Amylopektin/Glykogen, Cellulose) werden auf der Teilchenebene konsequent als **Ketten aus Sechsecken (= Glucose-Einheiten)** dargestellt.

---

## Inbetriebnahme (Serverfrei / `file://`)

1. Den Ordner `Kursstufe_Versuchsdatenbank/` öffnen.
2. Doppelklick auf `index.html` — läuft komplett ohne Webserver oder Internetverbindung auf Desktop, Laptop und Schul-iPad.

---

## Dateistruktur

```text
Kursstufe_Versuchsdatenbank/
├── index.html                  # App-Shell, Header (Katalog-Toggle, LF-Toggle, Theme), Split & Werkbank
├── style.css                   # Responsive @container-Layout, Drawer, Light/Dark Mode, Werkbank-Styling
├── app.js                      # Katalog-Drawer-Controller, Labor-Zustandsmaschine, Werkbank-Lifecycle
├── data/
│   ├── kh_nachweise.js         # GOD-Test, Benedict-Probe, Tollens-Probe, Iod-Probe
│   ├── proteine_nachweise.js   # Ninhydrin-Nachweis, Biuret-Probe
│   ├── molecule_structures.js  # Strukturformel-Dialog für Nachweisreaktionen
│   ├── kalorimetrie.js         # Equal-Area-Auswertung für SparkVue-/Standard-CSVs (LF)
│   ├── galvanik_chem.js        # Fachlogik für Galvanische Zellen, Doppelschicht & Nernst
│   ├── galvanik_particles.js   # Echtzeit-Canvas-Engine (Teilchenebene & Doppelschicht-Labor)
│   ├── galvanische_zellen.js   # Werkbank-Modul Galvanische Zellen (BF + LF)
│   ├── iodometrie.js           # Werkbank-Modul Iodometrie 1a & Rücktitration 1b (LF)
│   └── faraday_elektrolyse.js  # Werkbank-Modul Faraday-Gesetze: 1. Gesetz Kupferelektrolyse & 2. Gesetz Reihenschaltung (LF)
├── tests/                      # Automatisierte Node.js-Tests (node --test)
└── assets/                     # birklehof_logo.png, mint_logo.png, intro-video.mp4 (austauschbar), intro-poster.jpg
```

---

## Neue Kursstufen-Versuche hinzufügen (Plug & Play)

Da die App ohne Build-Tool direkt per `file://` läuft, registrieren neue Themenmodule ihre Versuche über `<script defer>` in `window.VERSUCHS_DATENBANK`:

1. Neue Datei unter `data/<thema>_versuche.js` nach folgender Vorlage anlegen:

```javascript
(function (root) {
  "use strict";
  const db = (root.VERSUCHS_DATENBANK = root.VERSUCHS_DATENBANK || {
    categories: [],
    learningPaths: [],
    experiments: []
  });

  if (!db.categories.includes("Fette")) {
    db.categories.push("Fette");
  }

  db.experiments.push({
    id: "brom-probe-fette",
    title: "Brom-Probe auf Doppelbindungen",
    subtitle: "Nachweis ungesättigter Fettsäurereste",
    category: "Fette",
    tags: ["#Fette", "#Nachweis"],
    level: "BF + LF",
    learningPathOrder: 7,
    summaryCard: {
      target: "C=C-Doppelbindungen in ungesättigten Fettsäureresten",
      reagent: "Bromwasser (verdünnt), Raumtemperatur",
      positiveSignal: "Rasche Entfärbung der braunroten Bromlösung"
    },
    labConfig: {
      apparatus: "test-tube",
      reagentLabel: "Bromwasser",
      reagentActionLabel: "Bromwasser zugeben",
      supportsHeating: false,
      heatingHint: "",
      samples: [
        { id: "olivenoel", label: "Olivenöl", formulaHint: "ungesättigt" },
        { id: "kokosfett", label: "Kokosfett", formulaHint: "gesättigt" }
      ],
      getOutcome(sampleId, { reagentAdded }) {
        if (!reagentAdded) {
          return {
            statusBadge: "idle",
            liquidColor: "#fef3c7",
            opacity: 0.45,
            precipitateColor: null,
            mirrorEffect: false,
            stripPadColor: null,
            observationShort: "Probe bereit."
          };
        }
        return sampleId === "olivenoel"
          ? {
              statusBadge: "positive",
              liquidColor: "#fef9c3",
              opacity: 0.4,
              precipitateColor: null,
              mirrorEffect: false,
              stripPadColor: null,
              observationShort: "Beobachtung: Braunfärbung entfärbt sich sofort (positiv)."
            }
          : {
              statusBadge: "negative",
              liquidColor: "#9a3412",
              opacity: 0.78,
              precipitateColor: null,
              mirrorEffect: false,
              stripPadColor: null,
              observationShort: "Beobachtung: Braunrote Bromfarbe bleibt bestehen (negativ)."
            };
      }
    },
    particleModel: {
      title: "Teilchenebene: Elektrophile Addition an C=C",
      legend: [],
      renderSvg() {
        return `<svg viewBox="0 0 360 140" class="particle-svg"><text x="180" y="75" text-anchor="middle" fill="currentColor">C=C + Br₂ → Dibromalkan</text></svg>`;
      }
    },
    lfSection: {
      title: "LF-Vertiefung: Mechanismus der elektrophilen Addition",
      blocks: [
        { heading: "Polarisierung & Bromonium-Ion", html: "<p>...</p>" }
      ]
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
```

2. In `index.html` vor `app.js` einbinden:
```html
<script defer src="data/<thema>_versuche.js"></script>
```
Filter-Chips, Suche und Katalogkarten aktualisieren sich automatisch.
