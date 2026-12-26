// Runs before the first paint, so a light theme doesn't flash dark on launch.
// App.tsx keeps the saved choice up to date.
(() => {
  const root = document.documentElement;
  let theme = "charcoal";
  try {
    theme = localStorage.getItem("ws-theme") || theme;
  } catch {
    // Storage is blocked: start dark
  }
  if (theme === "system") {
    theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "charcoal";
  }
  root.dataset.surface = theme;
  root.classList.toggle("dark", theme !== "light");
})();
