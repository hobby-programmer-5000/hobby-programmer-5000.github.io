// Applies the saved theme before first paint so the page does not flash.
// It lives in its own file so that the pages can forbid inline scripts (see the
// Content-Security-Policy meta tag). Load it without "defer", ahead of the stylesheets' first paint.
try {
  const t = localStorage.getItem("theme");
  if (t === "auto" || t === "light" || t === "dark") document.documentElement.dataset.theme = t;
} catch (e) {}
