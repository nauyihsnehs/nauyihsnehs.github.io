export const positionPopover = (trigger, popover) => {
  const anchor = trigger.getBoundingClientRect();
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
