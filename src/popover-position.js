const positionPopover = (anchor, popover) => {
  const panel = popover.getBoundingClientRect();
  const edge = 12;
  const gap = 8;
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const below = height - anchor.bottom - gap - edge;
  const above = anchor.top - gap - edge;
  const top = panel.height <= below || below >= above
    ? anchor.bottom + gap
    : anchor.top - panel.height - gap;
  const left = anchor.left + (anchor.width - panel.width) / 2;
  popover.style.left = `${Math.max(edge, Math.min(left, width - panel.width - edge))}px`;
  popover.style.top = `${Math.max(edge, Math.min(top, height - panel.height - edge))}px`;
};

export const watchPopover = (trigger, popover, close) => {
  const controller = new AbortController();
  const { signal } = controller;
  const inside = (target) => trigger.contains(target) || popover.contains(target);
  const dismiss = () => close(popover.contains(document.activeElement));
  let frame;

  positionPopover(trigger.getBoundingClientRect(), popover);
  document.addEventListener("click", (event) => {
    if (!inside(event.target)) dismiss();
  }, { signal });
  document.addEventListener("focusin", (event) => {
    if (!inside(event.target)) close();
  }, { signal });
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.key !== "Escape" || !inside(event.target)) return;
    event.preventDefault();
    close(true);
  }, { signal });

  const reposition = () => {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const anchor = trigger.getBoundingClientRect();
      if (anchor.bottom <= 0 || anchor.top >= innerHeight ||
          anchor.right <= 0 || anchor.left >= document.documentElement.clientWidth) dismiss();
      else positionPopover(anchor, popover);
    });
  };
  document.addEventListener("scroll", (event) => {
    if (!popover.contains(event.target)) reposition();
  }, { capture: true, passive: true, signal });
  window.addEventListener("resize", reposition, { signal });

  return () => {
    controller.abort();
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
};
