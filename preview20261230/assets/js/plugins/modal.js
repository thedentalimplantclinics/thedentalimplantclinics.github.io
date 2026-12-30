// ------------------------------------------------------------
// Modal, popup and drawer plugin (from prototype/plugins/modal-popup-dialog)
//
// <button command="show-modal" commandfor="my-popup">Open</button>
// <dialog id="my-popup" class="modal modal-center" closedby="any" data-animated-dialog>
//   ... <button command="close" commandfor="my-popup">Close</button>
// </dialog>
//
// Positions: modal, modal-left, modal-top-right ... or drawer drawer-left / right / top / bottom.
// Styles: _sass/plugins/_modal.scss
// ------------------------------------------------------------
(() => {
  document.querySelectorAll('dialog[data-animated-dialog]').forEach((dialog) => {
    function closeDialog() {
      if (!dialog.open || dialog.classList.contains('is-closing')) return;
      dialog.classList.add('is-closing');

      const finish = () => {
        dialog.classList.remove('is-closing');
        dialog.close();
      };
      // No animation (e.g. "reduce motion" is on): there is no animationend, so close now
      if (getComputedStyle(dialog).animationName === 'none') { finish(); return; }

      dialog.addEventListener('animationend', function done(event) {
        if (event.target !== dialog) return; // an animation inside the dialog
        dialog.removeEventListener('animationend', done);
        finish();
      });
    }

    // Escape key, and closedby="any" in browsers that have it
    dialog.addEventListener('cancel', (event) => {
      if (event.target !== dialog) return;
      event.preventDefault();
      closeDialog();
    });

    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[command="close"], [data-close-btn]')) {
        event.preventDefault();
        closeDialog();
        return;
      }
      // Click on the dark area. The dialog's own padding does not count.
      if (event.target === dialog) {
        const box = dialog.getBoundingClientRect();
        const inside = event.clientX >= box.left && event.clientX <= box.right
          && event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) closeDialog();
      }
    });

    // <form method="dialog">
    dialog.addEventListener('submit', (event) => {
      if (event.target.getAttribute('method') !== 'dialog') return;
      event.preventDefault();
      closeDialog();
    });

    // Coming back with the browser's Back button: do not show the page with the dialog still open
    window.addEventListener('pageshow', (event) => {
      if (event.persisted && dialog.open) dialog.close();
    });
  });

  // Browsers without command / commandfor (e.g. older iPhones)
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('button[command="show-modal"][commandfor]');
      const dialog = button && document.getElementById(button.getAttribute('commandfor'));
      if (dialog && !dialog.open) dialog.showModal();
    });
  }
})();
