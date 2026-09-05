import { applyAppearance } from "./appearance.js";

const root = document.documentElement;
const app = document.querySelector("#app");
const systemMode = matchMedia("(prefers-color-scheme: dark)");
const hoverPointer = matchMedia("(hover: hover) and (pointer: fine)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const settings = app.querySelector("[data-settings]");
const settingsToggle = app.querySelector("[data-settings-toggle]");
const settingsPanel = app.querySelector("#settings-panel");
const appearanceButtons = app.querySelectorAll(".theme-option, .mode-option");
const themeColor = document.querySelector('meta[name="theme-color"]');
const backToTop = app.querySelector("[data-back-to-top]");
const views = [...app.querySelectorAll("[data-resource-view]")];
const viewLinks = app.querySelectorAll("[data-resource-view-link]");
const portraits = new Map([...app.querySelectorAll("[data-portrait-carousel]")].map(
  (portrait) => [portrait, JSON.parse(portrait.dataset.portraitSources)],
));
const mediaStates = new Map([...app.querySelectorAll("[data-swap-media]")].map(
  (media) => [media, {
    alternate: media.querySelector("[data-motion-image], [data-motion-video]"),
    controller: null,
  }],
));
let settingsOpen = false;
let settingsPinned = false;
let contactTrigger;
let contactPopover;
let activeView;

const updateAppearance = () => {
  applyAppearance(root.dataset.theme, root.dataset.mode);
  appearanceButtons.forEach((button) => {
    const key = button.classList.contains("theme-option") ? "theme" : "mode";
    button.setAttribute("aria-pressed", String(button.dataset[key] === root.dataset[key]));
  });
  themeColor.content = getComputedStyle(root).getPropertyValue("--canvas").trim();
};

const updateSettings = (open) => {
  settingsOpen = open;
  settings.dataset.open = String(open);
  settings.dataset.pinned = String(settingsPinned);
  settingsPanel.inert = !open;
  settingsToggle.setAttribute("aria-expanded", String(open));
  settingsToggle.setAttribute("aria-label", settingsPinned
    ? settingsToggle.dataset.closeLabel : settingsToggle.dataset.openLabel);
};

const closeContact = (restoreFocus = false) => {
  if (!contactPopover) return;
  contactPopover.remove();
  contactPopover = null;
  contactTrigger.setAttribute("aria-expanded", "false");
  if (restoreFocus) contactTrigger.focus();
  contactTrigger = null;
};

const toggleContact = (button) => {
  const open = contactTrigger === button;
  closeContact();
  if (open) return;
  const template = app.querySelector(`[data-contact-template="${button.dataset.qrContact}"]`);
  contactTrigger = button;
  contactPopover = template.content.firstElementChild.cloneNode(true);
  button.closest("[data-contact-anchor]").append(contactPopover);
  button.setAttribute("aria-expanded", "true");
};

const updateBackToTop = () => {
  const visible = String(scrollY > innerHeight * 0.75);
  if (backToTop.dataset.visible !== visible) backToTop.dataset.visible = visible;
};

const updateResourceView = () => {
  if (!views.length) return;
  const requested = location.hash.slice(1);
  if (requested === "main" && activeView) return;
  activeView = views.find(({ dataset }) => dataset.resourceView === requested) ?? views[0];
  views.forEach((view) => (view.hidden = view !== activeView));
  viewLinks.forEach((link) => {
    if (link.dataset.resourceViewLink === activeView.dataset.resourceView) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
};

const portraitLoads = new Map();
const loadPortrait = (source) => {
  if (portraitLoads.has(source)) return portraitLoads.get(source);
  const image = new Image();
  image.decoding = "async";
  const ready = new Promise((resolve) => {
    image.onload = async () => {
      try { await image.decode(); } catch { /* A loaded image can still be displayed. */ }
      resolve(true);
    };
    image.onerror = () => resolve(false);
  });
  image.src = source;
  portraitLoads.set(source, ready);
  return ready;
};

const cyclePortrait = async (portrait) => {
  if (portrait.getAttribute("aria-busy") === "true") return;
  const sources = portraits.get(portrait);
  const index = (Number(portrait.dataset.portraitIndex) + 1) % sources.length;
  portrait.setAttribute("aria-busy", "true");
  const loaded = await loadPortrait(sources[index]);
  portrait.removeAttribute("aria-busy");
  if (!loaded) {
    portraitLoads.delete(sources[index]);
    return;
  }
  portrait.dataset.portraitIndex = String(index);
  portrait.querySelector("[data-portrait-image]").src = sources[index];
};

const stopMedia = (media) => {
  const state = mediaStates.get(media);
  state.controller?.abort();
  state.controller = null;
  media.dataset.active = "false";
  media.dataset.pinned = "false";
  media.setAttribute("aria-pressed", "false");
  media.removeAttribute("aria-busy");
  if (state.alternate instanceof HTMLVideoElement) {
    state.alternate.pause();
  } else {
    state.alternate.removeAttribute("src");
  }
};

const resetMedia = (except) => {
  mediaStates.forEach((state, media) => {
    if (media !== except && state.controller) stopMedia(media);
  });
};

const startMedia = (media, explicit = false) => {
  const state = mediaStates.get(media);
  if (document.hidden || media.dataset.failed === "true") return;
  if (!explicit && (reducedMotion.matches || state.controller)) return;
  resetMedia(media);
  stopMedia(media);
  const controller = new AbortController();
  const { signal } = controller;
  const { alternate } = state;
  state.controller = controller;
  media.dataset.pinned = String(explicit);
  media.setAttribute("aria-busy", "true");
  const ready = () => {
    if (signal.aborted) return;
    media.removeAttribute("aria-busy");
    media.dataset.active = "true";
    media.setAttribute("aria-pressed", "true");
  };
  const fail = (permanent = false) => {
    if (signal.aborted) return;
    stopMedia(media);
    if (permanent) {
      media.dataset.failed = "true";
      media.setAttribute("aria-disabled", "true");
    }
  };
  alternate.addEventListener("error", () => fail(true), { once: true, signal });
  if (alternate instanceof HTMLVideoElement) {
    if (!alternate.hasAttribute("src")) alternate.src = alternate.dataset.src;
    if (alternate.readyState > 0) alternate.currentTime = 0;
    alternate.play().then(ready, () => fail());
  } else {
    alternate.addEventListener("load", async () => {
      try {
        await alternate.decode();
        ready();
      } catch {
        fail(true);
      }
    }, { once: true, signal });
    alternate.src = alternate.dataset.src;
  }
};

const hasSelection = (target) => {
  const selection = getSelection();
  return target.closest(".publication-item, .education-item, .project-item") &&
    selection && !selection.isCollapsed &&
    (target.closest("article").contains(selection.anchorNode) ||
      target.closest("article").contains(selection.focusNode));
};

app.addEventListener("click", (event) => {
  const target = event.target;
  if (hasSelection(target)) {
    event.preventDefault();
    return;
  }
  const contactButton = target.closest("[data-qr-contact]");
  const appearance = target.closest(".theme-option, .mode-option");
  const portrait = target.closest("[data-portrait-carousel]");
  const media = target.closest("[data-swap-media]");
  if (target.closest("[data-settings-toggle]")) {
    settingsPinned = !settingsPinned;
    updateSettings(settingsPinned);
  } else if (target.closest("[data-contact-close]")) {
    closeContact(true);
  } else if (contactButton) {
    toggleContact(contactButton);
  } else if (portrait) {
    cyclePortrait(portrait);
  } else if (media) {
    startMedia(media, true);
  } else if (appearance) {
    const key = appearance.classList.contains("theme-option") ? "theme" : "mode";
    root.dataset[key] = appearance.dataset[key];
    try {
      localStorage.setItem(key === "theme" ? "academic-theme" : "academic-color-mode", root.dataset[key]);
    } catch { /* Appearance still works when storage is unavailable. */ }
    updateAppearance();
  }
});

const pointerState = (event, entered) => {
  if (!hoverPointer.matches) return;
  if (settings.contains(event.target) && !settings.contains(event.relatedTarget)) {
    if (entered) updateSettings(true);
    else if (!settingsPinned && !settings.contains(document.activeElement)) updateSettings(false);
  }
  const media = event.target.closest("[data-swap-media]");
  if (!media || media.contains(event.relatedTarget)) return;
  if (entered) startMedia(media);
  else if (media.dataset.pinned !== "true" && !media.contains(document.activeElement)) stopMedia(media);
};
app.addEventListener("pointerover", (event) => pointerState(event, true));
app.addEventListener("pointerout", (event) => pointerState(event, false));
app.addEventListener("focusin", (event) => {
  if (settings.contains(event.target)) updateSettings(true);
  const media = event.target.closest("[data-swap-media]");
  if (media) startMedia(media);
});
app.addEventListener("focusout", (event) => {
  if (settings.contains(event.target) && !settings.contains(event.relatedTarget) && !settingsPinned) {
    updateSettings(hoverPointer.matches && settings.matches(":hover"));
  }
  const media = event.target.closest("[data-swap-media]");
  if (media && !media.contains(event.relatedTarget) && media.dataset.pinned !== "true" &&
      !(hoverPointer.matches && media.matches(":hover"))) stopMedia(media);
});
app.addEventListener("keydown", (event) => {
  if (!["Enter", " "].includes(event.key) || event.repeat) return;
  const portrait = event.target.closest("[data-portrait-carousel]");
  const media = event.target.closest("[data-swap-media]");
  if (!portrait && !media) return;
  event.preventDefault();
  if (portrait) cyclePortrait(portrait);
  else startMedia(media, true);
});

document.addEventListener("click", (event) => {
  if (hasSelection(event.target)) return;
  if (settingsOpen && !settings.contains(event.target)) {
    settingsPinned = false;
    updateSettings(false);
  }
  if (!event.target.closest("[data-contact-anchor]")) closeContact();
  if (!event.target.closest("[data-swap-media]")) resetMedia();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const restoreSettings = settingsOpen && settings.contains(document.activeElement) && !contactTrigger;
  closeContact(true);
  resetMedia();
  settingsPinned = false;
  // Focus can open the panel, so restore it before applying the closed state.
  if (restoreSettings) settingsToggle.focus();
  updateSettings(false);
});
document.addEventListener("visibilitychange", () => { if (document.hidden) resetMedia(); });
reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) resetMedia(); });
systemMode.addEventListener("change", () => { if (root.dataset.mode === "auto") updateAppearance(); });
addEventListener("scroll", updateBackToTop, { passive: true });
addEventListener("resize", updateBackToTop);
addEventListener("hashchange", updateResourceView);

updateAppearance();
updateResourceView();
updateBackToTop();
if (portraits.size) {
  const preload = () => portraits.forEach((sources) => sources.forEach(loadPortrait));
  if (window.requestIdleCallback) requestIdleCallback(preload, { timeout: 1500 });
  else setTimeout(preload, 0);
}
