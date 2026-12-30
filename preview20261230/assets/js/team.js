// About page: the profile popups are for screens under 1024px. If the window is made wider while one
// is open, close it, because the full text is on the page again. The popup itself is the modal plugin.
window.matchMedia('(min-width: 1024px)').addEventListener('change', (event) => {
  if (event.matches) document.querySelectorAll('dialog.profile[open]').forEach((dialog) => dialog.close());
});
