import { isPlainClick } from "./app.js";

const views = [...document.querySelectorAll("[data-resource-view]")];
if (views.length) {
  const links = document.querySelectorAll("[data-resource-view-link]");
  let activeView;

  const showView = () => {
    const requested = location.hash.slice(1);
    const next = views.find((view) => view.dataset.resourceView === requested) ?? views[0];
    if (activeView === next) return;
    const moveFocus = activeView?.contains(document.activeElement);
    activeView = next;
    for (const view of views) view.hidden = view !== activeView;
    for (const link of links) {
      if (link.dataset.resourceViewLink === activeView.dataset.resourceView) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
    if (moveFocus) {
      const heading = activeView.querySelector("h2");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  };

  for (const link of links) {
    link.addEventListener("click", (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      showView();
    });
  }

  const main = document.querySelector("#main");
  for (const link of document.querySelectorAll('.skip-link[href="#main"], [data-back-to-top][href="#main"]')) {
    link.addEventListener("click", (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      main.focus({ preventScroll: true });
      main.scrollIntoView();
    });
  }

  addEventListener("hashchange", showView);
  showView();
}
