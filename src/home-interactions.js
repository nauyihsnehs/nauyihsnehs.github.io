import "./app.js";
import { watchPopover } from "./popover-position.js";

const app = document.querySelector("#app");
const hoverPointer = matchMedia("(hover: hover) and (pointer: fine)");

const setupContact = (area) => {
  const buttons = area.querySelectorAll("[data-qr-contact]");
  if (!buttons.length) return;
  let trigger;
  let panel;
  let stopWatching;
  const close = (restoreFocus = false) => {
    if (!panel) return;
    stopWatching();
    panel.remove();
    trigger.removeAttribute("aria-controls");
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
    trigger = null;
    panel = null;
  };
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const alreadyOpen = trigger === button;
      close();
      if (alreadyOpen) return;
      const anchor = button.closest("[data-contact-anchor]");
      trigger = button;
      panel = anchor.querySelector("template").content.firstElementChild.cloneNode(true);
      anchor.append(panel);
      button.setAttribute("aria-controls", panel.id);
      button.setAttribute("aria-expanded", "true");
      stopWatching = watchPopover(button, panel, close);
      const dismiss = panel.querySelector("[data-contact-close]");
      dismiss.addEventListener("click", () => close(true));
      dismiss.focus({ preventScroll: true });
    });
    button.disabled = false;
  }
  return close;
};

const loadPortrait = (source) => new Promise((resolve) => {
  const image = new Image();
  image.decoding = "async";
  image.onload = async () => {
    try { await image.decode(); } catch { /* A loaded portrait can still be displayed. */ }
    resolve(true);
  };
  image.onerror = () => resolve(false);
  image.src = source;
});

const setupPortrait = (button) => {
  const sources = JSON.parse(button.dataset.portraitSources);
  if (sources.length < 2) return;
  const portrait = button.querySelector("[data-portrait-image]");
  let pending;
  const findNextPortrait = async () => {
    const current = Number(button.dataset.portraitIndex);
    for (let offset = 1; offset < sources.length; offset += 1) {
      const index = (current + offset) % sources.length;
      if (await loadPortrait(sources[index])) return index;
    }
    pending = null;
    return null;
  };
  const nextPortrait = () => pending ??= findNextPortrait();
  button.addEventListener("pointerenter", (event) => {
    if (hoverPointer.matches && event.pointerType !== "touch") nextPortrait();
  });
  button.addEventListener("focus", nextPortrait);
  button.addEventListener("click", async () => {
    if (button.hasAttribute("aria-busy")) return;
    button.setAttribute("aria-busy", "true");
    const index = await nextPortrait();
    if (index !== null) {
      portrait.src = sources[index];
      button.dataset.portraitIndex = String(index);
    }
    pending = null;
    button.removeAttribute("aria-busy");
  });
  button.disabled = false;
};

const setupMedia = (buttons) => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let active;
  const unloadVideo = (video) => {
    video.removeAttribute("src");
    video.load();
  };
  const stop = () => {
    if (!active) return;
    const { button, alternate, controller } = active;
    const loading = button.hasAttribute("aria-busy");
    active = null;
    controller.abort();
    button.dataset.active = "false";
    button.setAttribute("aria-pressed", "false");
    button.removeAttribute("aria-busy");
    if (alternate instanceof HTMLVideoElement) {
      alternate.pause();
      if (loading || alternate.error) unloadVideo(alternate);
    } else {
      alternate.removeAttribute("src");
    }
  };
  const start = (button, alternate, pinned = false) => {
    if (document.hidden || button.disabled) return;
    if (!pinned && (reducedMotion.matches || active?.pinned)) return;
    if (active?.button === button) {
      if (pinned) {
        active.pinned = true;
        button.setAttribute("aria-pressed", "true");
      }
      return;
    }
    stop();
    const controller = new AbortController();
    const { signal } = controller;
    active = { button, alternate, pinned, controller };
    button.setAttribute("aria-pressed", String(pinned));
    button.setAttribute("aria-busy", "true");
    const ready = () => {
      if (signal.aborted) return;
      button.removeAttribute("aria-busy");
      button.dataset.active = "true";
    };
    const fail = (permanent) => {
      if (signal.aborted) return;
      stop();
      if (permanent) {
        button.dataset.failed = "true";
        button.disabled = true;
      }
    };
    if (alternate instanceof HTMLVideoElement) {
      const unusableVideo = () => alternate.error?.code === MediaError.MEDIA_ERR_DECODE ||
        alternate.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED;
      alternate.addEventListener("error", () => fail(unusableVideo()), { once: true, signal });
      if (!alternate.hasAttribute("src")) alternate.src = alternate.dataset.src;
      if (alternate.readyState > 0) alternate.currentTime = 0;
      alternate.play().then(ready, (error) => fail(unusableVideo() || error.name === "NotSupportedError"));
    } else {
      alternate.addEventListener("error", () => fail(true), { once: true, signal });
      alternate.addEventListener("load", () => {
        alternate.decode().then(ready, () => fail(true));
      }, { once: true, signal });
      alternate.src = alternate.dataset.src;
    }
  };
  for (const button of buttons) {
    const alternate = button.querySelector("[data-motion-image], [data-motion-video]");
    button.addEventListener("pointerenter", (event) => {
      if (hoverPointer.matches && event.pointerType !== "touch") start(button, alternate);
    });
    button.addEventListener("pointerleave", () => {
      if (active?.button === button && !active.pinned && !button.matches(":focus-visible")) stop();
    });
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible")) start(button, alternate);
    });
    button.addEventListener("blur", () => {
      if (active?.button === button && !active.pinned && !(hoverPointer.matches && button.matches(":hover"))) stop();
    });
    button.addEventListener("click", (event) => {
      if (event.defaultPrevented) return;
      if (active?.button === button && active.pinned) stop();
      else start(button, alternate, true);
    });
    button.disabled = false;
  }
  document.addEventListener("click", (event) => {
    if (active && !event.defaultPrevented && !active.button.contains(event.target)) stop();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") stop(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) stop(); });

  return (panel) => {
    if (active && panel.contains(active.button)) stop();
    // Paused previews can still be buffering after the pointer has left.
    for (const video of panel.querySelectorAll("[data-motion-video][src]")) unloadVideo(video);
  };
};

const sectionMotion = matchMedia("(prefers-reduced-motion: no-preference)");
const folded = { height: "0px", marginTop: "0px", opacity: 0 };
const sectionFrame = (panel) => {
  if (panel.hidden) return folded;
  const { height, marginTop, opacity } = getComputedStyle(panel);
  return { height, marginTop, opacity };
};

const setupSection = (toggle, releaseMedia) => {
  const panel = document.getElementById(toggle.getAttribute("aria-controls"));
  const contact = panel.querySelector("[data-contact-area]");
  const closeContact = contact && setupContact(contact);
  let expanded = true;
  let animation;

  const finish = () => {
    panel.hidden = !expanded;
    panel.inert = false;
    animation?.cancel();
    animation = null;
  };
  sectionMotion.addEventListener("change", finish);

  toggle.addEventListener("click", () => {
    expanded = !expanded;
    if (!expanded) {
      if (panel.contains(document.activeElement)) toggle.focus({ preventScroll: true });
      closeContact?.();
      releaseMedia?.(panel);
    }
    // Read the visible frame before changing the layout or reversing an active slide.
    const animate = sectionMotion.matches && typeof panel.animate === "function";
    const from = animate && sectionFrame(panel);
    toggle.setAttribute("aria-expanded", String(expanded));
    if (!animate) {
      finish();
      return;
    }

    animation?.cancel();
    panel.inert = true;
    panel.hidden = false;
    const to = expanded ? sectionFrame(panel) : folded;
    const easing = getComputedStyle(panel).getPropertyValue("--motion-ease").trim() || "ease-out";
    const duration = 280;
    animation = panel.animate([
      { ...from, easing },
      { offset: 200 / duration, opacity: to.opacity },
      to,
    ], { duration, fill: "both" });
    animation.onfinish = (event) => {
      if (event.target === animation) finish();
    };
  });
  toggle.disabled = false;
};

if (app.querySelector(".publication-item, .education-item, .project-item")) {
  app.addEventListener("click", (event) => {
    const row = event.target.closest(".publication-item, .education-item, .project-item");
    if (!row || event.detail === 0) return;
    const selection = getSelection();
    if (selection && !selection.isCollapsed &&
        (row.contains(selection.anchorNode) || row.contains(selection.focusNode))) event.preventDefault();
  }, { capture: true });
}
const portrait = app.querySelector("[data-portrait-carousel]");
if (portrait) setupPortrait(portrait);
const previews = app.querySelectorAll("[data-swap-media]");
const releaseMedia = previews.length ? setupMedia(previews) : null;
for (const toggle of app.querySelectorAll(".section-toggle")) setupSection(toggle, releaseMedia);

const researchCards = app.querySelectorAll("[data-research-card]");
if (researchCards.length) {
  const revealOnFocus = matchMedia("(width > 720px) and (hover: hover) and (pointer: fine)");
  const updateTabStops = () => {
    for (const card of researchCards) {
      if (revealOnFocus.matches) card.tabIndex = 0;
      else card.removeAttribute("tabindex");
    }
  };
  revealOnFocus.addEventListener("change", updateTabStops);
  updateTabStops();
}
