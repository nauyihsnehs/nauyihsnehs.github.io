export const applyAppearance = (mode) => {
  const root = document.documentElement;
  root.dataset.mode = mode;
  root.dataset.resolvedMode = mode === "auto"
    ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : mode;
};
