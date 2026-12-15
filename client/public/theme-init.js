// Load the saved theme without requiring inline scripts in the production CSP.
(function () {
  try {
    var theme = localStorage.getItem('hmwssb-theme');
    if (!theme) { theme = 'light'; localStorage.setItem('hmwssb-theme', theme); }
    if (theme === 'dark') document.documentElement.classList.add('dark');
  } catch (_) {}
})();
