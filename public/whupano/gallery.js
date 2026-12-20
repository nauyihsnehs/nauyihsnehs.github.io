const $ = selector => document.querySelector(selector);
const filters = document.querySelectorAll("[data-filter]");
const query = $("#query");
const detail = $("#detail");
const detailImages = $("#detail .pair");
const about = $("#about");
const modeButtons = document.querySelectorAll("#modes button");
const columnOptions = document.querySelectorAll("#columns input");
const phone = matchMedia("(max-width: 680px)");
const tablet = matchMedia("(max-width: 950px)");
const allowMotion = matchMedia("(prefers-reduced-motion: no-preference)");
const viewport = $("#viewport");
const grid = $("#grid");
const measure = $("#measure .card");
const pageList = $("#page-list");
const pageJump = $("#page-jump");
const pageNumber = $("#page-number");
const goButton = $("#page-jump button");
const pageButtons = document.querySelectorAll("button[data-step]");
const numberFormat = new Intl.NumberFormat("en-US");
let scenes = [];
let matches = [];
let category = "all";
let layoutKey;
let columns;
let pageSize = 1;
let page = 0;
let anchor = 0;
let current = 0;
let swipe = null;
let swipeAnimation = null;

function label(scene) {
  return scene.category === "indoor" ? "Indoor" : "Outdoor";
}

function requestLink(id = "") {
  const subject = id ? `WHUPano Dataset Request — ${id}` : "WHUPano Dataset Request";
  const body = `Dear WHUPano Team,

I would like to request access to the original HDR panoramas from WHUPano.

Scene IDs: ${id}
Name:
Affiliation:
Research purpose:

Best regards,
`;
  return `mailto:syshen@whu.edu.cn?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function showCapture(capture) {
  $("#capture").hidden = !capture;
  if (!capture) return;
  const {date, time, duration_s, iso, shutter, views, per_view} = capture;
  $("#capture-date").dateTime = date;
  $("#capture-date").textContent = date;
  const [start, end] = time.split("–");
  $("#capture-time").textContent = end < start ? `${time} (+1\u00a0day)` : time;
  const seconds = String(duration_s % 60).padStart(2, "0");
  $("#capture-duration").textContent = `${Math.floor(duration_s / 60)}m ${seconds}s`;
  $("#capture-iso").textContent = iso;
  $("#capture-shutter").textContent = `${shutter.join("–")}s`;
  $("#capture-images").textContent = `${views}×${per_view}=${views * per_view}`;
}

function showScene(index, scrollTop = 0) {
  current = (index + matches.length) % matches.length;
  const scene = matches[current];
  $("#scene-title").textContent = scene.id;
  $("#scene-category").textContent = label(scene);
  $("#detail-erp").alt = `Equirectangular panorama of ${scene.id}`;
  $("#detail-erp").src = scene.erp;
  $("#detail-balls").alt = `Diffuse, rough metal and chrome spheres lit by ${scene.id}`;
  $("#detail-balls").src = scene.balls;
  $("#dr").textContent = `${scene.dr998_ev.toFixed(2)} EV`;
  $("#top").textContent = `${(100 * scene.top1_share).toFixed(1)}%`;
  $("#upper").textContent = `${(100 * scene.upper_share).toFixed(1)}%`;
  showCapture(scene.capture);
  $("#position").textContent = `${current + 1} / ${matches.length}`;
  $("#prev").disabled = $("#next").disabled = matches.length === 1;
  $("#request").href = requestLink(scene.id);
  if (!detail.open) detail.showModal();
  detail.scrollTop = scrollTop;
}

function createCard(scene, index) {
  const card = $("#card").content.firstElementChild.cloneNode(true);
  const probeFirst = grid.dataset.mode === "probe";
  card.querySelector(".base").src = probeFirst ? scene.balls : scene.erp;
  card.querySelector("strong").textContent = scene.id;
  card.querySelector(".caption span").textContent = label(scene);
  card.onclick = () => showScene(index);
  const alternate = card.querySelector(".alternate");
  if (grid.dataset.mode === "stacked") {
    alternate.src = scene.balls;
    return card;
  }

  function loadAlternate() {
    if (alternate.hasAttribute("src")) return;
    alternate.onload = () => alternate.classList.add("ready");
    alternate.onerror = () => alternate.removeAttribute("src");
    alternate.src = probeFirst ? scene.erp : scene.balls;
  }
  card.onpointerenter = event => {
    if (event.pointerType !== "touch") loadAlternate();
  };
  card.onfocus = () => {
    if (card.matches(":focus-visible")) loadAlternate();
  };
  return card;
}

function notice(message, action, handler) {
  if (!scenes.length) $("#selection").textContent = message;
  $("#notice").hidden = false;
  $("#notice span").textContent = message;
  const button = $("#notice button");
  button.hidden = !action;
  button.textContent = action || "";
  button.onclick = handler;
}

function pageCount() {
  return Math.ceil(matches.length / pageSize);
}

function updateJump() {
  const value = pageNumber.value.trim();
  const valid = /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= pageCount();
  goButton.disabled = pageNumber.disabled || !valid;
  pageNumber.setAttribute("aria-invalid", value !== "" && !valid);
}

function clearJump() {
  pageNumber.value = "";
  pageNumber.blur();
  updateJump();
}

function renderPagination() {
  const pages = pageCount();
  const start = Math.max(0, Math.min(page - 2, pages - 5));
  const numbers = Array.from({length: Math.min(5, pages)}, (_, i) => start + i);
  if (start > 0) numbers.unshift(0);
  if (start + 5 < pages) numbers.push(pages - 1);

  const keyboardFocus = pageList.querySelector(":focus-visible");
  pageList.replaceChildren();
  for (const [i, index] of numbers.entries()) {
    if (i && index > numbers[i - 1] + 1) {
      const gap = document.createElement("span");
      gap.textContent = "…";
      gap.setAttribute("aria-hidden", "true");
      pageList.append(gap);
    }
    const button = document.createElement("button");
    button.textContent = index + 1;
    button.setAttribute("aria-label", `Page ${index + 1} of ${pages}`);
    if (index === page) button.setAttribute("aria-current", "page");
    button.onclick = () => turnPage(index);
    pageList.append(button);
  }
  if (keyboardFocus) pageList.querySelector("[aria-current]")?.focus({preventScroll: true});
  for (const button of pageButtons) {
    const target = page + Number(button.dataset.step);
    button.disabled = target < 0 || target >= pages;
  }
  pageNumber.disabled = pages < 2;
  pageNumber.title = pages > 1 ? `Enter a page from 1 to ${pages}` : "";
  if (pageNumber.disabled || !pageJump.contains(document.activeElement)) pageNumber.value = "";
  updateJump();
}

function renderPage(number) {
  cancelSwipe();
  page = number;
  const start = page * pageSize;
  const visible = matches.slice(start, start + pageSize);
  grid.replaceChildren(...visible.map((scene, i) => createCard(scene, start + i)));
  const total = numberFormat.format(matches.length);
  const range = `${numberFormat.format(start + 1)}–${numberFormat.format(start + visible.length)}`;
  $("#selection").textContent = matches.length ? `Showing ${range} of ${total}` : "No matching scenes";
  $("#notice").hidden = true;
  if (!matches.length) {
    notice("No scenes match this search.", "Clear search and filters", () => {
      query.value = "";
      filterScenes("all");
    });
  }
  renderPagination();
}

function filterScenes(nextCategory) {
  category = nextCategory;
  const term = query.value.trim().toLowerCase();
  for (const button of filters) {
    button.setAttribute("aria-pressed", button.dataset.filter === category);
  }
  matches = scenes.filter(scene =>
    (category === "all" || scene.category === category) && scene.id.toLowerCase().includes(term)
  );
  anchor = 0;
  renderPage(0);
}

function turnPage(number) {
  const last = pageCount() - 1;
  const target = Math.max(0, Math.min(number, last));
  if (target === page) return;
  const focused = Array.from(grid.children).indexOf(document.activeElement);
  anchor = target * pageSize;
  renderPage(target);
  if (focused >= 0) {
    grid.children[Math.min(focused, grid.children.length - 1)].focus({preventScroll: true});
  }
}

function cancelSwipe() {
  swipeAnimation?.cancel();
  swipeAnimation = null;
  if (swipe?.dragging) swipe.track.style.removeProperty("translate");
  swipe = null;
}

function startSwipe(event) {
  // A second finger can land outside the image area.
  cancelSwipe();
  if (event.touches.length !== 1 || window.visualViewport?.scale > 1) return;
  if (detail.open) {
    if (!detailImages.contains(event.target) || matches.length < 2) return;
  } else if (pageCount() < 2 || (event.target !== viewport && !grid.contains(event.target))) {
    return;
  }
  const {clientX: x, clientY: y} = event.touches[0];
  // Leave the screen edges to the browser's back and forward gestures.
  if (x < 18 || x > innerWidth - 18) return;
  swipe = {track: detail.open ? detailImages : grid, x, y, time: event.timeStamp, dragging: false};
}

function handleSwipe(event) {
  if (!swipe) return;
  const moving = event.type === "touchmove";
  const {track, x, y, time} = swipe;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - x;
  const distance = Math.abs(dx);
  const vertical = Math.abs(touch.clientY - y);
  const horizontal = distance >= vertical * 1.5;
  if (!swipe.dragging) {
    if (Math.max(distance, vertical) < 8) {
      if (!moving) cancelSwipe();
      return;
    }
    if (!horizontal) return cancelSwipe();
    swipe.dragging = true;
  }

  // A horizontal drag must not activate the card underneath on release.
  if (event.cancelable) event.preventDefault();
  const step = dx < 0 ? 1 : -1;
  const canMove = track === detailImages || (page + step >= 0 && page + step < pageCount());
  if (moving) {
    if (allowMotion.matches) {
      const offset = Math.min(distance * 0.22, 12) * (canMove ? 1 : 0.3);
      track.style.translate = `${-step * offset}px`;
    }
    return;
  }

  const flick = distance >= 24 && distance >= (event.timeStamp - time) * 0.45;
  const advance = canMove && horizontal && (distance >= 48 || flick);
  const from = advance ? `${step * 12}px` : track.style.translate;
  cancelSwipe();
  if (advance) {
    if (track === detailImages) showScene(current + step, detail.scrollTop);
    else turnPage(page + step);
  }
  if (from && allowMotion.matches) {
    swipeAnimation = track.animate([{translate: from}, {translate: "0px"}], {duration: 160, easing: "ease-out"});
  }
}

function fitGallery() {
  const mode = $("#modes [aria-pressed=true]").dataset.mode;
  const modeChanged = grid.dataset.mode !== mode;
  grid.dataset.mode = mode;
  // Measure the caption at the chosen column width, including its narrow two-line layout.
  const {width, height: caption} = measure.getBoundingClientRect();
  const available = viewport.getBoundingClientRect().height - 1;
  const style = getComputedStyle(grid);
  const gap = parseFloat(style.rowGap);
  const stackGap = parseFloat(style.getPropertyValue("--stack-gap"));
  const ratio = mode === "stacked" ? 1 : 2;
  const photoWidth = Math.min(width, Math.max(0, available - caption - stackGap) * ratio);
  const row = photoWidth / ratio + stackGap + caption;
  const rows = Math.max(1, Math.floor((available + gap) / (row + gap)));
  grid.style.setProperty("--photo-limit", `${photoWidth}px`);
  grid.style.minHeight = `${rows * row + (rows - 1) * gap}px`;

  if (!modeChanged && pageSize === columns * rows) return;
  const focused = Array.from(grid.children).indexOf(document.activeElement);
  if (focused >= 0) anchor = page * pageSize + focused;
  if (detail.open) anchor = current;
  pageSize = columns * rows;
  if (!scenes.length) return;
  // Keep the same scene in view across a sequence of resize events.
  renderPage(Math.floor(anchor / pageSize));
  if (focused >= 0) grid.children[anchor % pageSize]?.focus({preventScroll: true});
}

function setColumns(count) {
  columns = count;
  viewport.style.setProperty("--columns", columns);
  fitGallery();
}

function restoreColumns() {
  const fallback = phone.matches ? 1 : tablet.matches ? 2 : 3;
  layoutKey = `whupano.layout.${fallback}`;
  let saved;
  try {
    saved = Number(JSON.parse(localStorage.getItem(layoutKey))?.columns);
  } catch {
    // Storage can be blocked in embedded browsers.
  }
  const maximum = fallback * 2;
  const count = Number.isInteger(saved) && saved >= 1 && saved <= maximum ? saved : fallback;
  for (const option of columnOptions) {
    option.disabled = Number(option.value) > maximum;
    option.parentElement.hidden = option.disabled;
    option.checked = Number(option.value) === count;
  }
  setColumns(count);
}

async function loadGallery() {
  notice("Loading panoramas…");
  try {
    const response = await fetch("./manifest.json");
    if (!response.ok) throw new Error(response.status);
    scenes = await response.json();
  } catch {
    notice("The gallery could not be loaded.", "Try again", loadGallery);
    return;
  }
  for (const button of filters) {
    button.onclick = () => filterScenes(button.dataset.filter);
  }
  query.oninput = () => filterScenes(category);
  filterScenes(category);
}

for (const button of modeButtons) {
  button.onclick = () => {
    for (const option of modeButtons) option.setAttribute("aria-pressed", option === button);
    fitGallery();
  };
}
$("#columns").onchange = event => {
  setColumns(Number(event.target.value));
  try {
    localStorage.setItem(layoutKey, JSON.stringify({columns}));
  } catch {
    // Changing the grid doesn't require storage.
  }
};
phone.addEventListener("change", restoreColumns);
tablet.addEventListener("change", restoreColumns);
restoreColumns();
const resizeObserver = new ResizeObserver(fitGallery);
resizeObserver.observe(viewport);
resizeObserver.observe(measure);
document.addEventListener("touchstart", startSwipe, {passive: true});
document.addEventListener("touchcancel", cancelSwipe, {passive: true});
document.addEventListener("visibilitychange", cancelSwipe);
for (const area of [viewport, detailImages]) {
  area.addEventListener("touchmove", handleSwipe, {passive: false});
  area.addEventListener("touchend", handleSwipe, {passive: false});
}
for (const button of pageButtons) {
  button.onclick = () => turnPage(page + Number(button.dataset.step));
}
pageNumber.oninput = updateJump;
pageJump.onsubmit = event => {
  event.preventDefault();
  if (goButton.disabled) return;
  const target = Number(pageNumber.value) - 1;
  clearJump();
  turnPage(target);
};
pageNumber.onkeydown = event => {
  if (!event.isComposing && event.key === "Escape") clearJump();
};
detail.onclose = () => {
  cancelSwipe();
  $("#metric-guide").open = false;
  anchor = current;
  const scenePage = Math.floor(current / pageSize);
  if (scenePage !== page) renderPage(scenePage);
  grid.children[current % pageSize]?.focus({preventScroll: true});
};
$("#prev").onclick = () => showScene(current - 1);
$("#next").onclick = () => showScene(current + 1);
$("#data-email").href = $("#about-request").href = requestLink();
$("#about-link").onclick = () => {
  $("#gallery-guide").open = false;
  about.showModal();
  about.scrollTop = 0;
};
for (const dialog of [detail, about]) {
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
}
document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.altKey || event.ctrlKey || about.open) return;
  if (!detail.open && event.key === "/" && event.target !== query) {
    event.preventDefault();
    query.focus();
    return;
  }
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  if (event.shiftKey || event.target.matches("input, textarea, select") || event.target.isContentEditable) return;
  event.preventDefault();
  const step = event.key === "ArrowLeft" ? -1 : 1;
  if (detail.open) showScene(current + step);
  else turnPage(page + step);
});
loadGallery();
