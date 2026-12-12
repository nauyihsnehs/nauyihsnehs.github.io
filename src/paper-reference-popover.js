import { isPlainClick } from "./app.js";
import { watchPopover } from "./popover-position.js";

const app = document.querySelector("#app");

const focusFragment = (link) => {
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
};

const contents = app.querySelector("[data-paper-contents]");
if (contents) {
  const summary = contents.querySelector("summary");
  const close = (restoreFocus = false) => {
    contents.open = false;
    if (restoreFocus) summary.focus({ preventScroll: true });
  };
  contents.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !isPlainClick(event)) return;
    focusFragment(link);
    close();
  });
  document.addEventListener("click", (event) => {
    if (contents.open && !contents.contains(event.target)) close(contents.contains(document.activeElement));
  });
  document.addEventListener("focusin", (event) => {
    if (contents.open && !contents.contains(event.target)) close();
  });
  document.addEventListener("keydown", (event) => {
    if (!contents.open || event.defaultPrevented || event.key !== "Escape" || !contents.contains(event.target)) return;
    event.preventDefault();
    close(true);
  });
}

const setupReferences = () => {
  let trigger;
  let popover;
  let stopWatching;
  const close = (restoreFocus = false) => {
    if (!popover) return;
    stopWatching();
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
    stopWatching = watchPopover(link, popover, close);
    link.setAttribute("aria-controls", popover.id);
    link.setAttribute("aria-expanded", "true");
    dismiss.focus({ preventScroll: true });
    popover.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const controls = popover.querySelectorAll("button, a[href]");
      const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1];
      if (event.target === boundary) {
        event.preventDefault();
        close(true);
      }
    });
  };

  for (const link of app.querySelectorAll("[data-paper-citation]")) {
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-expanded", "false");
  }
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
