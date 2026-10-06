export const setupPaperReferences = (app) => {
  const citations = [...app.querySelectorAll("[data-paper-citation]")];
  const crossrefs = app.querySelectorAll("[data-paper-crossref]");
  if (!citations.length && !crossrefs.length) return;
  const references = new Map([...app.querySelectorAll("[data-paper-reference]")].map(
    (entry) => [entry.dataset.paperReference, entry],
  ));
  citations.forEach((button) => {
    button.disabled = !button.dataset.paperCitation.split(",").every((number) => references.has(number));
  });
  let trigger;
  let popover;

  const close = (restoreFocus = false) => {
    if (!popover) return;
    popover.remove();
    popover = null;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
    trigger = null;
  };

  const toggle = (button) => {
    const alreadyOpen = trigger === button;
    close();
    if (alreadyOpen) return;
    const entries = button.dataset.paperCitation.split(",").map((number) => references.get(number));
    if (entries.some((entry) => !entry)) return;
    trigger = button;
    popover = document.createElement("div");
    popover.id = "paper-reference-popover";
    popover.className = "paper-reference-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-modal", "false");
    popover.setAttribute("aria-labelledby", "paper-reference-popover-title");
    const header = document.createElement("div");
    header.className = "paper-reference-popover-header";
    const title = document.createElement("strong");
    title.id = "paper-reference-popover-title";
    title.textContent = `References ${button.textContent}`;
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
    const anchor = button.getBoundingClientRect();
    const panel = popover.getBoundingClientRect();
    const edge = 12;
    const gap = 8;
    const below = innerHeight - anchor.bottom - gap - edge;
    const above = anchor.top - gap - edge;
    const top = panel.height <= below || below >= above
      ? anchor.bottom + gap
      : anchor.top - panel.height - gap;
    popover.style.left = `${Math.max(edge, Math.min(anchor.left + (anchor.width - panel.width) / 2, innerWidth - panel.width - edge))}px`;
    popover.style.top = `${Math.max(edge, Math.min(top, innerHeight - panel.height - edge))}px`;
    button.setAttribute("aria-expanded", "true");
    dismiss.focus({ preventScroll: true });
  };

  app.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    const citation = event.target.closest("[data-paper-citation]");
    if (citation && !citation.disabled) {
      toggle(citation);
      return;
    }
    const crossref = event.target.closest("[data-paper-crossref]");
    if (!crossref || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(crossref.hash.slice(1));
    if (target) {
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  });
  document.addEventListener("click", (event) => {
    if (!popover || popover.contains(event.target) || event.target.closest("[data-paper-citation]")) return;
    close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !popover) return;
    event.preventDefault();
    close(true);
  });
  document.addEventListener("scroll", (event) => {
    if (!popover || (event.target instanceof Node && popover.contains(event.target))) return;
    close(popover.contains(document.activeElement));
  }, { capture: true, passive: true });
  window.addEventListener("resize", () => {
    if (popover) close(popover.contains(document.activeElement));
  });
};
