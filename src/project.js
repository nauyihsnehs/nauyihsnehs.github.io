import "./app.js";

const fullPaper = document.querySelector("[data-full-paper]");
if (fullPaper) {
  // Old links to the article used the project URL with a reader fragment.
  const followPaperFragment = () => {
    if (!/^#(?:section-[a-z0-9-]+|(?:figure|table|equation|reference)-s?\d+)$/.test(location.hash)) return;
    const target = new URL(fullPaper.href);
    target.search = location.search;
    target.hash = location.hash;
    location.replace(target.href);
  };
  followPaperFragment();
  addEventListener("hashchange", followPaperFragment);
}

const copy = document.querySelector("[data-copy-bibtex]");
if (copy) {
  const code = document.querySelector("[data-bibtex]");
  const status = document.querySelector("[data-copy-status]");
  const label = copy.textContent;
  let reset;
  copy.hidden = false;
  copy.addEventListener("click", async () => {
    clearTimeout(reset);
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = "Copied";
      status.textContent = "BibTeX copied to clipboard.";
    } catch {
      window.getSelection()?.selectAllChildren(code);
      copy.textContent = "Copy manually";
      status.textContent = "Could not copy automatically. Please copy the selected BibTeX.";
    }
    reset = setTimeout(() => { copy.textContent = label; }, 2500);
  });
}
