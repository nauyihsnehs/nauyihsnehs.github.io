import { escapeHtml } from "./html.js";
import { publicHref } from "./publication-pages.js";

const symbols = `
<svg xmlns="http://www.w3.org/2000/svg" class="visually-hidden" aria-hidden="true">
  <symbol id="mail" viewBox="0 0 24 24">
    <rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 6 8.5 6.5L20.5 6"/>
  </symbol>
  <symbol id="close" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></symbol>
  <symbol id="info" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.5"/>
  </symbol>
  <symbol id="chevron-left" viewBox="0 0 24 24"><path d="m16 3-9 9 9 9"/></symbol>
  <symbol id="chevron-right" viewBox="0 0 24 24"><path d="m8 3 9 9-9 9"/></symbol>
  <symbol id="search-icon" viewBox="0 0 24 24">
    <circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>
  </symbol>
  <symbol id="pano" viewBox="0 0 24 24">
    <path d="M2 4.5q10 4 20 0v15q-10-4-20 0z"/><path d="m2 16 5-5 4 3.5 3-2 8 4.5"/><circle cx="16.8" cy="9.6" r=".9"/>
  </symbol>
  <symbol id="indoor" viewBox="0 0 24 24">
    <path d="M4 20V4h16v16H4Zm0-16 4.5 4.5h7L20 4M4 20l4.5-4.5h7L20 20M8.5 8.5v7m7-7v7"/>
  </symbol>
  <symbol id="outdoor" viewBox="0 0 24 24">
    <path d="m2 19 8-13 5.2 8.5L18 10l4.5 9H2Z"/><circle cx="17.5" cy="5.5" r="2.1"/>
  </symbol>
  <symbol id="probe" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10"/>
    <path d="M5 16A10 10 0 0 0 18 5a9 9 0 0 1-13 11Z" fill="currentColor" stroke="none"/>
    <path d="M6.5 10A6 6 0 0 1 10 6.5"/>
  </symbol>
  <symbol id="view-erp" viewBox="0 0 32 26">
    <use href="#pano" width="26" height="26"/>
    <circle class="icon-back" cx="24" cy="18" r="8"/>
    <use href="#probe" x="17" y="11" width="14" height="14" stroke-width="2.4"/>
  </symbol>
  <symbol id="view-probe" viewBox="0 0 32 26">
    <use href="#probe" x="1" width="25" height="25"/>
    <rect class="icon-back" x="14" y="12" width="18" height="14" rx="2"/>
    <use href="#pano" x="15" y="11" width="16" height="16" stroke-width="2.2"/>
  </symbol>
  <symbol id="view-stacked" viewBox="0 0 32 26">
    <rect x="5" y="2" width="22" height="22" rx="2"/>
    <path d="M5 13h22M6 11l6-5 8 5M16 9l3-2 6 4"/>
    <circle cx="22" cy="5.5" r="1" fill="currentColor" stroke="none"/>
    <circle cx="9.5" cy="18.5" r="2.25"/><circle cx="16" cy="18.5" r="2.25"/><circle cx="22.5" cy="18.5" r="2.25"/>
  </symbol>
</svg>`;

const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

const renderHeader = (page, { total, indoor, outdoor }) => `
<header class="masthead">
  <div class="wrap bar">
    <h1><a href="./" aria-label="${escapeHtml(page.title)} home">${escapeHtml(page.title)}</a></h1>
    <p class="totals" aria-label="Full dataset">
      <span>${icon("pano")}<b>${total}</b> panoramas</span>
      <span>${icon("indoor")}<b>${indoor}</b> indoor</span>
      <span>${icon("outdoor")}<b>${outdoor}</b> outdoor</span>
    </p>
    <nav aria-label="Main">
      <button id="about-link" aria-haspopup="dialog">About</button>
      <a href="mailto:${escapeHtml(page.email)}?subject=${encodeURIComponent(page.title)}%20Dataset%20Inquiry">${icon("mail")}Contact</a>
    </nav>
  </div>
</header>`;

const columns = [1, 2, 3, 4, 5, 6]
  .map((count) => `<label><input type="radio" name="columns" value="${count}" /><span>${count}</span></label>`)
  .join("");

const toolbar = `
<div class="toolbar">
  <div class="filters" role="group" aria-label="Filter scenes">
    <button data-filter="all" aria-pressed="true">All</button>
    <button data-filter="indoor" aria-pressed="false">Indoor</button>
    <button data-filter="outdoor" aria-pressed="false">Outdoor</button>
  </div>
  <div id="modes" role="group" aria-label="Gallery display mode">
    <button data-mode="erp" aria-pressed="true" aria-label="ERP (Probe)" title="ERP (Probe) · Hover to see the material spheres">
      ${icon("view-erp")}
    </button>
    <button data-mode="probe" aria-pressed="false" aria-label="Probe (ERP)" title="Probe (ERP) · Hover to see the panorama">
      ${icon("view-probe")}
    </button>
    <button data-mode="stacked" aria-pressed="false" aria-label="ERP above Probe" title="ERP above Probe">
      ${icon("view-stacked")}
    </button>
  </div>
  <div id="columns" role="radiogroup" aria-label="Columns per row">
    <span>Columns</span>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>
    </svg>
    <div class="column-options">
      ${columns}
    </div>
  </div>
  <div class="search">
    ${icon("search-icon")}
    <input id="query" type="search" placeholder="Search scene ID" aria-label="Search scene ID" autocomplete="off" spellcheck="false" />
    <kbd>/</kbd>
  </div>
</div>`;

const pageButton = (step, besideGrid = false) => {
  const previous = step < 0;
  const label = previous ? "Previous page" : "Next page";
  const key = previous ? "ArrowLeft" : "ArrowRight";
  const title = besideGrid ? ` class="page-arrow" title="${label} (${previous ? "←" : "→"})"` : "";
  return `<button data-step="${step}" aria-label="${label}" aria-keyshortcuts="${key}"${title} disabled>
    ${icon(previous ? "chevron-left" : "chevron-right")}
  </button>`;
};

const pagination = `
<footer class="wrap">
  <span id="selection" role="status">Loading panoramas…</span>
  <div class="pagination" role="navigation" aria-label="Gallery pages">
    ${pageButton(-1)}
    <div id="page-list"></div>
    ${pageButton(1)}
  </div>
  <form id="page-jump" aria-label="Jump to page">
    <input id="page-number" type="text" inputmode="numeric" enterkeyhint="go" autocomplete="off"
      aria-label="Page number" placeholder="Page" disabled />
    <button type="submit" disabled>Go</button>
  </form>
</footer>`;

const cardTemplate = `
<template id="card">
  <button class="card" aria-haspopup="dialog">
    <span class="photo">
      <img class="base" width="512" height="256" alt="" loading="lazy" />
      <img class="alternate" width="512" height="256" alt="" loading="lazy" />
    </span>
    <span class="caption"><strong></strong><span></span></span>
  </button>
</template>`;

const renderDetail = (resolution) => `
<dialog id="detail" aria-labelledby="scene-title">
  <div class="dialog-content">
    <header class="dialog-head">
      <h2 id="scene-title" aria-live="polite"></h2>
      <span id="scene-category"></span>
      <p class="stitch-size" title="Original stitched resolution"><span class="visually-hidden">Original stitched resolution </span>${escapeHtml(resolution)} px</p>
      <button class="dismiss" aria-label="Close scene" autofocus>${icon("close")}</button>
    </header>
    <div class="pair">
      <figure><figcaption>ERP</figcaption><img id="detail-erp" width="512" height="256" alt="" /></figure>
      <figure><figcaption>Probe</figcaption><img id="detail-balls" width="512" height="256" alt="" /></figure>
    </div>
    <div class="lighting">
      <dl class="metrics" aria-label="Lighting metrics">
        <div><dt>DR99.8</dt><dd id="dr"></dd></div>
        <div><dt>Top 1% share</dt><dd id="top"></dd></div>
        <div><dt>Upper hemisphere</dt><dd id="upper"></dd></div>
      </dl>
      <details id="metric-guide">
        <summary title="Materials and lighting metrics">
          ${icon("info")}
          <span class="visually-hidden">Materials and lighting metrics</span>
        </summary>
        <p>The spheres show diffuse gray, rough metal and mirror chrome from left to right. All metrics use linear HDR luminance weighted by spherical area.</p>
        <dl class="definitions">
          <div><dt>DR99.8</dt><dd>Dynamic range in EV between luminance percentiles 0.1 and 99.9.</dd></div>
          <div><dt>Top 1% share</dt><dd>Share of total luminance from the brightest 1% of the sphere.</dd></div>
          <div><dt>Upper hemisphere</dt><dd>Share of total luminance from above the horizon.</dd></div>
        </dl>
      </details>
    </div>
    <dl id="capture" aria-label="Capture information" hidden>
      <div><dt>Date</dt><dd><time id="capture-date"></time></dd></div>
      <div><dt>Time</dt><dd id="capture-time"></dd></div>
      <div><dt>Duration</dt><dd id="capture-duration"></dd></div>
      <div><dt>ISO</dt><dd id="capture-iso"></dd></div>
      <div><dt>Shutter</dt><dd id="capture-shutter"></dd></div>
      <div><dt>Images</dt><dd id="capture-images"></dd></div>
    </dl>
    <div class="actions">
      <button id="prev" aria-label="Previous scene" aria-keyshortcuts="ArrowLeft" title="Previous scene">${icon("chevron-left")}</button>
      <span id="position" aria-live="polite"></span>
      <button id="next" aria-label="Next scene" aria-keyshortcuts="ArrowRight" title="Next scene">${icon("chevron-right")}</button>
      <a id="request" class="primary">${icon("mail")}Request Data</a>
    </div>
  </div>
</dialog>`;

const renderSpecs = (specs) => specs.map(({ id, label, value, note }) => {
  const extra = note ? ` <span>${escapeHtml(note)}</span>` : "";
  const group = id === "stitching" ? ' class="processing"' : "";
  return `<div${group}><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}${extra}</dd></div>`;
}).join("");

const renderAbout = (page, { total, indoor, outdoor }) => `
<dialog id="about" aria-labelledby="about-title">
  <div class="dialog-content">
    <header class="dialog-head">
      <h2 id="about-title">About ${escapeHtml(page.title)}</h2>
      <button class="dismiss" aria-label="Close about" autofocus>${icon("close")}</button>
    </header>
    <p class="subtitle">${escapeHtml(page.subtitle)}</p>
    <dl class="counts" aria-label="Dataset overview">
      <div><dt>Panoramas</dt><dd>${total}</dd></div>
      <div><dt>Indoor</dt><dd>${indoor}</dd></div>
      <div><dt>Outdoor</dt><dd>${outdoor}</dd></div>
      <div class="resolution"><dt>Original panorama resolution</dt><dd>${escapeHtml(page.resolution)} px</dd></div>
    </dl>
    <section>
      <h3>Capture &amp; Processing</h3>
      <dl class="specs">${renderSpecs(page.specs)}</dl>
    </section>
    <section class="data-access">
      <h3>Data Access</h3>
      <p>${escapeHtml(page.access)}</p>
      <div class="contact">
        <a id="data-email" href="mailto:${escapeHtml(page.email)}">${icon("mail")}${escapeHtml(page.email)}</a>
        <a id="about-request" class="primary" href="mailto:${escapeHtml(page.email)}">Request Data</a>
      </div>
    </section>
    <details id="gallery-guide">
      <summary>${icon("chevron-right")}Gallery Guide</summary>
      <dl class="definitions">
        <div><dt>${icon("view-erp")}ERP</dt><dd>View the equirectangular panorama. Hover or focus to see the spheres.</dd></div>
        <div><dt>${icon("view-probe")}Probe</dt><dd>View the spheres. Hover or focus to see the panorama.</dd></div>
        <div><dt>${icon("view-stacked")}Stacked</dt><dd>See both views with the panorama above the spheres.</dd></div>
        <div><dt>Columns</dt><dd>Choose how many scenes appear per row. The gallery fits complete rows to the screen.</dd></div>
        <div><dt>Navigation</dt><dd>Click a page number or enter one and press Go. Open a scene to see both views and its measurements.</dd></div>
        <div><dt>Touch</dt><dd>Swipe left or right on the gallery to turn pages. Tap a scene, then swipe on either image to browse scenes.</dd></div>
        <div><dt>Shortcuts</dt><dd class="shortcuts"><span><kbd>←</kbd> <kbd>→</kbd> Page or scene</span><span><kbd>/</kbd> Search</span><span><kbd>Esc</kbd> Close</span></dd></div>
        <div><dt>Materials</dt><dd>From left to right, diffuse gray, rough metal and mirror chrome. Only the HDR lighting changes between scenes.</dd></div>
        <div><dt>Time</dt><dd>Camera time without time zone correction. Duration runs from the first photograph to the last.</dd></div>
        <div><dt>Images</dt><dd>Views × exposures per view = total source photographs.</dd></div>
      </dl>
    </details>
  </div>
</dialog>`;

export const renderWhupano = (page, scenes) => {
  const format = new Intl.NumberFormat("en-US");
  const counts = {
    total: format.format(scenes.length),
    indoor: format.format(scenes.filter((scene) => scene.category === "indoor").length),
    outdoor: format.format(scenes.filter((scene) => scene.category === "outdoor").length),
  };
  const manifest = publicHref(page.manifest);
  const directory = manifest.slice(0, manifest.lastIndexOf("/") + 1);
  const longestId = scenes.reduce((longest, { id }) => id.length > longest.length ? id : longest, "");
  const preview = scenes.slice(0, 2).map((scene) => `
    <figure>
      <img src="${escapeHtml(directory + scene.erp)}" width="512" height="256" loading="lazy"
        alt="${escapeHtml(scene.category)} panorama ${escapeHtml(scene.id)}" />
      <figcaption>${escapeHtml(scene.id)}</figcaption>
    </figure>`).join("");

  return `
    ${symbols}
    ${renderHeader(page, counts)}
    <main id="main" class="wrap whupano-gallery" tabindex="-1" aria-label="Scene gallery" data-manifest="${escapeHtml(manifest)}">
      <div class="whupano-preview">
        <h2>${escapeHtml(page.subtitle)}</h2>
        <p>${escapeHtml(page.description)}</p>
        <div class="pair">${preview}</div>
        <p>${escapeHtml(page.access)} <noscript>Enable JavaScript to browse the full gallery.</noscript></p>
      </div>
      ${toolbar}
      <div id="viewport">
        ${pageButton(-1, true)}
        <div class="grid" id="measure" aria-hidden="true">
          <div class="card"><span class="caption"><strong>${escapeHtml(longestId)}</strong><span>Outdoor</span></span></div>
        </div>
        <div class="grid" id="grid"></div>
        <div class="notice" id="notice"><span>Loading panoramas…</span> <button hidden></button></div>
        ${pageButton(1, true)}
      </div>
    </main>
    ${pagination}
    ${cardTemplate}
    ${renderDetail(page.resolution)}
    ${renderAbout(page, counts)}`;
};
