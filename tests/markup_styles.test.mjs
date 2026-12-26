import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("index.html meets offline file://, accessibility, and DOM contract", () => {
  const html = fs.readFileSync(path.resolve(ROOT, "index.html"), "utf8");
  assert.match(html, /<meta\s+name="color-scheme"\s+content="light dark"/i);
  assert.doesNotMatch(html, /<(script|link)[^>]+https?:\/\//i);
  assert.doesNotMatch(html, /<table\b/i);
  assert.match(html, /<script\s+defer\s+src="data\/kh_nachweise\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/proteine_nachweise\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/kalorimetrie\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/molecule_structures\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/galvanik_chem\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/galvanik_particles\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/galvanische_zellen\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/iodometrie\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="data\/faraday_elektrolyse\.js"><\/script>/);
  assert.match(html, /<script\s+defer\s+src="app\.js"><\/script>/);

  for (const id of [
    "catalog-toggle-btn",
    "catalog-close-btn",
    "catalog-backdrop",
    "lf-toggle-btn",
    "theme-toggle-btn",
    "catalog-controls",
    "search-input",
    "category-chips",
    "experiment-grid",
    "lab-workspace",
    "split-layout",
    "workbench-view",
    "workbench-stage",
    "workbench-dock",
    "lab-panel",
    "theory-panel",
    "experiment-header",
    "app-body",
    "standard-lab-view",
    "calorimetry-controls",
    "sample-buttons",
    "sample-formula-hint",
    "reagent-btn",
    "reset-btn",
    "temp-control-container",
    "lab-procedure-container",
    "vessel-stage",
    "lab-observation",
    "theory-tablist",
    "theory-tab-panels",
    "tab-particle",
    "tab-lab",
    "tab-lf",
    "tabpanel-particle",
    "tabpanel-lab",
    "tabpanel-lf",
    "summary-card",
    "particle-stage",
    "calorimetry-output",
    "lf-container",
    "molecule-modal",
    "molecule-modal-kicker",
    "molecule-modal-title",
    "molecule-modal-samples",
    "molecule-modal-body",
    "molecule-modal-close",
    "intro-open-btn",
    "intro-welcome-strip",
    "intro-welcome-thumb",
    "intro-welcome-play-btn",
    "intro-welcome-dismiss-btn",
    "intro-video-dialog",
    "intro-video-title",
    "intro-video-close",
    "intro-modal-video"
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing element id="${id}"`);
  }
  assert.doesNotMatch(html, /<summary>[\s\S]*?<h[1-6]\b/i);
  assert.match(html, /<dialog\b[^>]*id="molecule-modal"[^>]*closedby="any"[^>]*aria-labelledby="molecule-modal-title"/i);
  assert.match(html, /<dialog\b[^>]*id="intro-video-dialog"[^>]*closedby="any"[^>]*aria-labelledby="intro-video-title"/i);
  assert.match(html, /<video\b[^>]*id="intro-modal-video"[^>]*width="1280"[^>]*height="720"[^>]*poster="assets\/intro-poster\.jpg"/i);
  assert.match(html, /<source\s+src="assets\/intro-video\.mp4"\s+type="video\/mp4"/i);
  assert.match(html, /<h1\s+id="molecule-modal-title">/i);
  assert.match(html, /<h1\s+id="intro-video-title">/i);
  assert.match(html, /<form\s+method="dialog">/i);
  assert.doesNotMatch(html, /role="dialog"/i);
  assert.doesNotMatch(html, /aria-modal/i);
  assert.match(html, /class="catalog-sidebar"/);
  assert.match(html, /role="tablist"[^>]*focusgroup="tablist nomemory"/i);
  assert.doesNotMatch(html, /role="tab"[^>]*aria-controls/i);
  assert.doesNotMatch(html, /Nachweisreaktionen für Kohlenhydrate/i);
  assert.match(html, /hidden="until-found"/i);
  assert.match(html, /assets\/birklehof_logo\.png/);
  assert.match(html, /assets\/mint_logo\.png/);
});

test("style.css implements Modern Web Guidance for dark-mode, accordion, responsive containers, modal dialog, and LF styling", () => {
  const css = fs.readFileSync(path.resolve(ROOT, "style.css"), "utf8");
  assert.match(css, /color-scheme:\s*light dark/);
  assert.match(css, /@media\s*\(prefers-color-scheme:\s*dark\)/);
  assert.match(css, /light-dark\(/);
  assert.match(css, /details::details-content/);
  assert.match(css, /interpolate-size:\s*allow-keywords/);
  assert.match(css, /transition-behavior:\s*allow-discrete/);
  assert.match(css, /contain:\s*layout/);
  assert.match(css, /@container\b/);
  assert.match(css, /\d+dvh\b/);
  assert.match(css, /aspect-ratio:/);
  assert.match(css, /clamp\(/);
  assert.match(css, /overscroll-behavior:\s*contain/);
  assert.match(css, /dialog\.molecule-modal::backdrop[\s\S]*?overflow:\s*hidden/);
  assert.match(css, /@starting-style/);
  assert.match(css, /transition-property:[^\n;]*overlay/);
  assert.match(css, /\.lab-procedure-box\b/);
  assert.match(css, /details\.lab-procedure-box::details-content/);
  assert.match(css, /\.lf-box\b/);
  assert.match(css, /--lf-bg-light:/);
  assert.match(css, /--lf-accent-light:\s*#006699/i);
  assert.match(css, /--lf-bg-dark:/);

  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*no-preference\)/);
  assert.match(css, /@keyframes\s+dropFall\b/);
  assert.match(css, /@keyframes\s+benedictLiquidShift\b/);
  assert.match(css, /@keyframes\s+precipPileGrow\b/);
  assert.match(css, /@keyframes\s+precipSettle\b/);
  assert.match(css, /@keyframes\s+mirrorRise\b/);

  assert.match(css, /\.app-body\b/);
  assert.match(css, /\.catalog-sidebar\b/);
  assert.match(css, /\.theory-tablist\b/);
  assert.match(css, /\[aria-selected="true"\]/);
  assert.match(css, /border-block-end:/);
  assert.match(css, /\.theory-tab-panels\b/);
  assert.match(css, /\.theory-tab-panels\s*>\s*\[role="tabpanel"\]\[hidden\][\s\S]*?pointer-events:\s*none[\s\S]*?align-self:\s*start/);
  assert.match(css, /\.theory-tab-panels\s*>\s*\[role="tabpanel"\]:not\(\[hidden\]\)[\s\S]*?z-index:\s*1/);
  assert.match(css, /\.calo-metrics-grid\b/);
  assert.match(css, /\.calo-plot-svg\b/);
  assert.match(css, /\.workbench-view\b/);
  assert.match(css, /\.wb-split-stages\b/);
  assert.match(css, /\.catalog-backdrop\b/);
  assert.match(css, /button:disabled,\s*select:disabled[\s\S]*?cursor:\s*not-allowed/);
  assert.match(css, /button\.wb-step-done:disabled/);
  assert.match(css, /\.wb-lock-hint\b/);
  assert.match(css, /\.wb-faraday-svg\b/);
  assert.match(css, /\.wb-faraday-ratio-banner\b/);
  assert.match(css, /\.intro-welcome-strip\b/);
  assert.match(css, /dialog\.intro-video-modal\b/);
});
