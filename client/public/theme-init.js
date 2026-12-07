// Runs before the app so the first paint already has the saved theme and language.
// Kept in its own file because the server's CSP allows scripts from this site only.
try {
  var t = localStorage.getItem('theme');
  if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');
  if (localStorage.getItem('lang') === 'bn') document.documentElement.lang = 'bn';
} catch (e) {}
