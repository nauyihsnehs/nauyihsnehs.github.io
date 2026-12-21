import "./app.js";

const gallery = document.querySelector("#main");
const manifestUrl = new URL(gallery.dataset.manifest, document.baseURI);
const cardTemplate = document.querySelector("#card");
const dataEmail = document.querySelector("#data-email");
const requestAddress = dataEmail.getAttribute("href");
const datasetName = document.querySelector("h1").textContent;
const selection = document.querySelector("#selection");
const notice = document.querySelector("#notice");
const filters = document.querySelectorAll("[data-filter]");
const query = document.querySelector("#query");
const detail = document.querySelector("#detail");
const detailImages = detail.querySelector(".pair");
const panorama = detail.querySelector("#detail-erp");
const probe = detail.querySelector("#detail-balls");
const previousScene = detail.querySelector("#prev");
const nextScene = detail.querySelector("#next");
const about = document.querySelector("#about");
const modeButtons = document.querySelectorAll("#modes button");
const columnOptions = document.querySelectorAll("#columns input");
const phone = matchMedia("(max-width: 680px)");
const tablet = matchMedia("(max-width: 950px)");
const allowMotion = matchMedia("(prefers-reduced-motion: no-preference)");
const viewport = document.querySelector("#viewport");
const grid = document.querySelector("#grid");
const measure = document.querySelector("#measure .card");
const pageList = document.querySelector("#page-list");
const pageJump = document.querySelector("#page-jump");
const pageNumber = document.querySelector("#page-number");
const goButton = pageJump.querySelector("button");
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

const sceneLabel = (scene) => scene.category === "indoor" ? "Indoor" : "Outdoor";
const previewUrl = (path) => new URL(path, manifestUrl).href;
const pageCount = () => Math.ceil(matches.length / pageSize);

const requestLink = (id = "") => {
  const subject = `${datasetName} Dataset Request${id ? ` — ${id}` : ""}`;
  const body = `Dear ${datasetName} Team,

I would like to request access to the original HDR panoramas from ${datasetName}.

Scene IDs: ${id}
Name:
Affiliation:
Research purpose:

Best regards,
`;
  return `${requestAddress}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

const showCapture = (capture) => {
  document.querySelector("#capture").hidden = !capture;
  if (!capture) return;
  const { date, time, duration_s: duration, iso, shutter, views, per_view: perView } = capture;
  const captureDate = document.querySelector("#capture-date");
  captureDate.dateTime = date;
  captureDate.textContent = date;
  const [start, end] = time.split("–");
  document.querySelector("#capture-time").textContent = end < start ? `${time} (+1\u00a0day)` : time;
  const seconds = String(duration % 60).padStart(2, "0");
  document.querySelector("#capture-duration").textContent = `${Math.floor(duration / 60)}m ${seconds}s`;
  document.querySelector("#capture-iso").textContent = iso;
  document.querySelector("#capture-shutter").textContent = `${shutter.join("–")}s`;
  document.querySelector("#capture-images").textContent = `${views}×${perView}=${views * perView}`;
};

const showScene = (index, scrollTop = 0) => {
  current = (index + matches.length) % matches.length;
  const scene = matches[current];
  document.querySelector("#scene-title").textContent = scene.id;
  document.querySelector("#scene-category").textContent = sceneLabel(scene);
  panorama.alt = `Equirectangular panorama of ${scene.id}`;
  panorama.src = previewUrl(scene.erp);
  probe.alt = `Diffuse, rough metal and chrome spheres lit by ${scene.id}`;
  probe.src = previewUrl(scene.balls);
  document.querySelector("#dr").textContent = `${scene.dr998_ev.toFixed(2)} EV`;
  document.querySelector("#top").textContent = `${(100 * scene.top1_share).toFixed(1)}%`;
  document.querySelector("#upper").textContent = `${(100 * scene.upper_share).toFixed(1)}%`;
  showCapture(scene.capture);
  document.querySelector("#position").textContent = `${current + 1} / ${matches.length}`;
  previousScene.disabled = matches.length === 1;
  nextScene.disabled = matches.length === 1;
  document.querySelector("#request").href = requestLink(scene.id);
  if (!detail.open) detail.showModal();
  detail.scrollTop = scrollTop;
};

const createCard = (scene, index) => {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  const probeFirst = grid.dataset.mode === "probe";
  card.querySelector(".base").src = previewUrl(probeFirst ? scene.balls : scene.erp);
  card.querySelector("strong").textContent = scene.id;
  card.querySelector(".caption span").textContent = sceneLabel(scene);
  card.addEventListener("click", () => showScene(index));
  const alternate = card.querySelector(".alternate");
  if (grid.dataset.mode === "stacked") {
    alternate.src = previewUrl(scene.balls);
    return card;
  }

  alternate.addEventListener("load", () => alternate.classList.add("ready"));
  alternate.addEventListener("error", () => alternate.removeAttribute("src"));
  const loadAlternate = () => {
    if (alternate.hasAttribute("src")) return;
    alternate.src = previewUrl(probeFirst ? scene.erp : scene.balls);
  };
  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "touch") loadAlternate();
  });
  card.addEventListener("focus", () => {
    if (card.matches(":focus-visible")) loadAlternate();
  });
  return card;
};

const showNotice = (message, action, handler) => {
  if (!scenes.length) selection.textContent = message;
  notice.hidden = false;
  notice.querySelector("span").textContent = message;
  const button = notice.querySelector("button");
  button.hidden = !action;
  button.textContent = action || "";
  button.onclick = handler ?? null;
};

const updateJump = () => {
  const value = pageNumber.value.trim();
  const valid = /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= pageCount();
  goButton.disabled = pageNumber.disabled || !valid;
  pageNumber.setAttribute("aria-invalid", value !== "" && !valid);
};

const clearJump = () => {
  pageNumber.value = "";
  pageNumber.blur();
  updateJump();
};

const renderPagination = () => {
  const pages = pageCount();
  const start = Math.max(0, Math.min(page - 2, pages - 5));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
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
    button.addEventListener("click", () => turnPage(index));
    pageList.append(button);
  }
  if (keyboardFocus) pageList.querySelector("[aria-current]")?.focus({ preventScroll: true });
  for (const button of pageButtons) {
    const target = page + Number(button.dataset.step);
    button.disabled = target < 0 || target >= pages;
  }
  pageNumber.disabled = pages < 2;
  pageNumber.title = pages > 1 ? `Enter a page from 1 to ${pages}` : "";
  if (pageNumber.disabled || !pageJump.contains(document.activeElement)) pageNumber.value = "";
  updateJump();
};

const renderPage = (number) => {
  cancelSwipe();
  page = number;
  const start = page * pageSize;
  const visible = matches.slice(start, start + pageSize);
  grid.replaceChildren(...visible.map((scene, i) => createCard(scene, start + i)));
  const total = numberFormat.format(matches.length);
  const range = `${numberFormat.format(start + 1)}–${numberFormat.format(start + visible.length)}`;
  selection.textContent = matches.length ? `Showing ${range} of ${total}` : "No matching scenes";
  notice.hidden = true;
  if (!matches.length) {
    showNotice("No scenes match this search.", "Clear search and filters", () => {
      query.value = "";
      filterScenes("all");
    });
  }
  renderPagination();
};

const filterScenes = (nextCategory) => {
  category = nextCategory;
  const term = query.value.trim().toLowerCase();
  for (const button of filters) {
    button.setAttribute("aria-pressed", button.dataset.filter === category);
  }
  matches = scenes.filter((scene) =>
    (category === "all" || scene.category === category) && scene.id.toLowerCase().includes(term),
  );
  anchor = 0;
  renderPage(0);
};

const turnPage = (number) => {
  const last = pageCount() - 1;
  const target = Math.max(0, Math.min(number, last));
  if (target === page) return;
  const focused = Array.from(grid.children).indexOf(document.activeElement);
  anchor = target * pageSize;
  renderPage(target);
  if (focused >= 0) {
    grid.children[Math.min(focused, grid.children.length - 1)].focus({ preventScroll: true });
  }
};

const cancelSwipe = () => {
  swipeAnimation?.cancel();
  swipeAnimation = null;
  if (swipe?.dragging) swipe.track.style.removeProperty("translate");
  swipe = null;
};

const startSwipe = (event) => {
  // A second finger can land outside the image area.
  cancelSwipe();
  if (event.touches.length !== 1 || window.visualViewport?.scale > 1) return;
  if (detail.open) {
    if (!detailImages.contains(event.target) || matches.length < 2) return;
  } else if (pageCount() < 2 || (event.target !== viewport && !grid.contains(event.target))) {
    return;
  }
  const { clientX: x, clientY: y } = event.touches[0];
  // Leave the screen edges to the browser's back and forward gestures.
  if (x < 18 || x > innerWidth - 18) return;
  swipe = { track: detail.open ? detailImages : grid, x, y, time: event.timeStamp, dragging: false };
};

const handleSwipe = (event) => {
  if (!swipe) return;
  const moving = event.type === "touchmove";
  const { track, x, y, time } = swipe;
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
    swipeAnimation = track.animate([{ translate: from }, { translate: "0px" }], {
      duration: 160,
      easing: "ease-out",
    });
  }
};

const fitGallery = () => {
  const mode = document.querySelector("#modes [aria-pressed=true]").dataset.mode;
  const modeChanged = grid.dataset.mode !== mode;
  grid.dataset.mode = mode;
  // Measure the caption at the chosen column width, including its narrow two-line layout.
  const { width, height: caption } = measure.getBoundingClientRect();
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
  if (focused >= 0) grid.children[anchor % pageSize]?.focus({ preventScroll: true });
};

const setColumns = (count) => {
  columns = count;
  viewport.style.setProperty("--columns", columns);
  fitGallery();
};

const restoreColumns = () => {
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
};

const loadGallery = async () => {
  showNotice("Loading panoramas…");
  try {
    const response = await fetch(manifestUrl);
    if (!response.ok) throw new Error(response.status);
    scenes = await response.json();
  } catch {
    showNotice("The gallery could not be loaded.", "Try again", loadGallery);
    return;
  }
  for (const button of filters) {
    button.addEventListener("click", () => filterScenes(button.dataset.filter));
  }
  query.addEventListener("input", () => filterScenes(category));
  filterScenes(category);
};

for (const button of modeButtons) {
  button.addEventListener("click", () => {
    for (const option of modeButtons) option.setAttribute("aria-pressed", option === button);
    fitGallery();
  });
}
document.querySelector("#columns").addEventListener("change", (event) => {
  setColumns(Number(event.target.value));
  try {
    localStorage.setItem(layoutKey, JSON.stringify({ columns }));
  } catch {
    // Changing the grid doesn't require storage.
  }
});

document.querySelector("#app").classList.add("is-interactive");
phone.addEventListener("change", restoreColumns);
tablet.addEventListener("change", restoreColumns);
restoreColumns();
const resizeObserver = new ResizeObserver(fitGallery);
resizeObserver.observe(viewport);
resizeObserver.observe(measure);

document.addEventListener("touchstart", startSwipe, { passive: true });
document.addEventListener("touchcancel", cancelSwipe, { passive: true });
document.addEventListener("visibilitychange", cancelSwipe);
for (const area of [viewport, detailImages]) {
  area.addEventListener("touchmove", handleSwipe, { passive: false });
  area.addEventListener("touchend", handleSwipe, { passive: false });
}

for (const button of pageButtons) {
  button.addEventListener("click", () => turnPage(page + Number(button.dataset.step)));
}
pageNumber.addEventListener("input", updateJump);
pageJump.addEventListener("submit", (event) => {
  event.preventDefault();
  if (goButton.disabled) return;
  const target = Number(pageNumber.value) - 1;
  clearJump();
  turnPage(target);
});
pageNumber.addEventListener("keydown", (event) => {
  if (!event.isComposing && event.key === "Escape") clearJump();
});

detail.addEventListener("close", () => {
  cancelSwipe();
  document.querySelector("#metric-guide").open = false;
  anchor = current;
  const scenePage = Math.floor(current / pageSize);
  if (scenePage !== page) renderPage(scenePage);
  grid.children[current % pageSize]?.focus({ preventScroll: true });
});
previousScene.addEventListener("click", () => showScene(current - 1));
nextScene.addEventListener("click", () => showScene(current + 1));
dataEmail.href = requestLink();
document.querySelector("#about-request").href = dataEmail.href;
document.querySelector("#about-link").addEventListener("click", () => {
  document.querySelector("#gallery-guide").open = false;
  about.showModal();
  about.scrollTop = 0;
});
for (const dialog of [detail, about]) {
  dialog.querySelector(".dismiss").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

document.addEventListener("keydown", (event) => {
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
