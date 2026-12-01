import "./app.js";
import { positionPopover } from "./popover-position.js";

const app = document.querySelector("#app");
const isPlainClick = (event) => !event.defaultPrevented && event.button === 0 &&
  !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

const focusFragment = (link) => {
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
};

const contents = app.querySelector("[data-paper-contents]");
if (contents) {
  contents.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !isPlainClick(event)) return;
    contents.open = false;
    focusFragment(link);
  });
  document.addEventListener("click", (event) => {
    if (contents.open && !contents.contains(event.target)) contents.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (!contents.open || event.key !== "Escape") return;
    event.preventDefault();
    contents.open = false;
    contents.querySelector("summary").focus({ preventScroll: true });
  });
}

const setupReferences = () => {
  let trigger;
  let popover;
  let listeners;
  const close = (restoreFocus = false) => {
    if (!popover) return;
    listeners.abort();
    popover.remove();
    trigger.removeAttribute("aria-controls");
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
    trigger = null;
    popover = null;
  };
  const show = (link, entries) => {
    trigger = link;
    popover = document.createElement("div");
    popover.id = "paper-reference-popover";
    popover.className = "paper-reference-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-labelledby", "paper-reference-popover-title");
    const header = document.createElement("div");
    header.className = "paper-reference-popover-header";
    const title = document.createElement("strong");
    title.id = "paper-reference-popover-title";
    title.textContent = `References ${link.textContent}`;
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "contact-popover-close";
    dismiss.setAttribute("aria-label", "Close references");
    dismiss.textContent = "×";
    dismiss.addEventListener("click", () => close(true));
    header.append(title, dismiss);
    const body = document.createElement("div");
    body.className = "paper-reference-popover-body";
    for (const entry of entries) {
      const copy = entry.cloneNode(true);
      copy.removeAttribute("id");
      copy.removeAttribute("data-paper-reference");
      copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      body.append(copy);
    }
    popover.append(header, body);
    document.body.append(popover);
    positionPopover(link, popover);
    const initialAnchor = link.getBoundingClientRect();
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-controls", popover.id);
    link.setAttribute("aria-expanded", "true");
    dismiss.focus({ preventScroll: true });
    listeners = new AbortController();
    const { signal } = listeners;
    document.addEventListener("click", (event) => {
      if (!popover.contains(event.target) && !link.contains(event.target)) close(popover.contains(document.activeElement));
    }, { signal });
    popover.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      } else if (event.key === "Tab") {
        const controls = popover.querySelectorAll("button, a[href]");
        const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1];
        if (event.target === boundary) {
          event.preventDefault();
          close(true);
        }
      }
    });
    document.addEventListener("focusin", (event) => {
      if (!popover.contains(event.target) && event.target !== link) close();
    }, { signal });
    document.addEventListener("scroll", (event) => {
      if (popover.contains(event.target)) return;
      const anchor = link.getBoundingClientRect();
      if (anchor.top !== initialAnchor.top || anchor.left !== initialAnchor.left) {
        close(popover.contains(document.activeElement));
      }
    }, { capture: true, passive: true, signal });
    window.addEventListener("resize", () => close(popover.contains(document.activeElement)), { signal });
  };

  app.addEventListener("focusin", (event) => {
    const link = event.target.closest("[data-paper-citation]");
    if (link) link.setAttribute("aria-haspopup", "dialog");
  });
  app.addEventListener("click", (event) => {
    if (!isPlainClick(event)) return;
    const citation = event.target.closest("[data-paper-citation]");
    if (citation) {
      const entries = citation.dataset.paperCitation.split(",")
        .map((number) => document.getElementById(`reference-${number.toLowerCase()}`));
      if (entries.some((entry) => !entry)) return;
      event.preventDefault();
      const alreadyOpen = trigger === citation;
      close();
      if (!alreadyOpen) show(citation, entries);
      return;
    }
    const crossref = event.target.closest("[data-paper-crossref]");
    if (crossref) focusFragment(crossref);
  });
};
if (app.querySelector("[data-paper-citation], [data-paper-crossref]")) setupReferences();
