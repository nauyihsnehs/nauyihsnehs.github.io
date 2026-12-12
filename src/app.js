import { applyAppearance } from "./appearance.js";

const root = document.documentElement;
const modeToggle = document.querySelector("[data-mode-toggle]");
if (modeToggle) {
  const modes = JSON.parse(modeToggle.dataset.modes);
  const labels = JSON.parse(modeToggle.dataset.modeLabels);
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const updateAppearance = (mode = root.dataset.mode) => {
    applyAppearance(mode);
    modeToggle.setAttribute("aria-label", labels[mode]);
    themeColor.content = getComputedStyle(root).getPropertyValue("--canvas").trim();
  };
  modeToggle.addEventListener("click", () => {
    const mode = modes[(modes.indexOf(root.dataset.mode) + 1) % modes.length];
    updateAppearance(mode);
    try {
      localStorage.setItem("academic-color-mode", mode);
    } catch { /* Appearance still works when storage is unavailable. */ }
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (root.dataset.mode === "auto") updateAppearance();
  });
  updateAppearance();
  modeToggle.disabled = false;
}

const backToTop = document.querySelector("[data-back-to-top]");
if (backToTop) {
  const updateBackToTop = () => {
    const visible = String(scrollY > innerHeight * 0.75);
    if (backToTop.dataset.visible !== visible) backToTop.dataset.visible = visible;
  };
  addEventListener("scroll", updateBackToTop, { passive: true });
  addEventListener("resize", updateBackToTop);
  updateBackToTop();
}

export const isPlainClick = (event) => !event.defaultPrevented && event.button === 0 &&
  !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
