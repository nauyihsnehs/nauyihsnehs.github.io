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

const views = [...document.querySelectorAll("[data-resource-view]")];
if (views.length) {
  const viewLinks = document.querySelectorAll("[data-resource-view-link]");
  let activeView;
  const showView = (requested) => {
    if (requested === "main" && activeView) return;
    activeView = views.find((view) => view.dataset.resourceView === requested) ?? views[0];
    for (const view of views) view.hidden = view !== activeView;
    for (const link of viewLinks) {
      if (link.dataset.resourceViewLink === activeView.dataset.resourceView) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  };
  for (const link of viewLinks) {
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      showView(link.dataset.resourceViewLink);
    });
  }
  addEventListener("hashchange", () => showView(location.hash.slice(1)));
  showView(location.hash.slice(1));
}
