// Modal dialog utility

let _overlay = null;

function ensureOverlay() {
  if (_overlay) return _overlay;
  _overlay = document.createElement('div');
  _overlay.className = 'modal-overlay';
  _overlay.addEventListener('click', (e) => {
    if (e.target === _overlay) closeModal();
  });
  document.body.appendChild(_overlay);
  return _overlay;
}

/**
 * Show a modal dialog.
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.body - HTML content
 * @param {Array} options.buttons - [{ label, class, onClick }]
 * @param {Function} options.onMount - called with modal element after render
 * @returns {HTMLElement} modal element
 */
export function showModal({ title, body, buttons = [], onMount = null }) {
  const overlay = ensureOverlay();

  const buttonsHtml = buttons.map(b =>
    `<button class="btn ${b.class || 'btn-secondary'}" data-action="${b.action || ''}">${b.label}</button>`
  ).join('');

  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="btn btn-ghost btn-icon" data-close>&times;</button>
      </div>
      <div class="modal-body">${body}</div>
      ${buttonsHtml ? `<div class="modal-footer">${buttonsHtml}</div>` : ''}
    </div>
  `;

  // Wire close button
  overlay.querySelector('[data-close]')?.addEventListener('click', closeModal);

  // Wire action buttons
  for (const btn of buttons) {
    const el = overlay.querySelector(`[data-action="${btn.action}"]`);
    if (el && btn.onClick) {
      el.addEventListener('click', () => btn.onClick(overlay.querySelector('.modal')));
    }
  }

  overlay.classList.add('visible');

  // Focus first input if present
  const firstInput = overlay.querySelector('input, select, textarea');
  if (firstInput) {
    setTimeout(() => firstInput.focus(), 50);
  }

  if (onMount) {
    onMount(overlay.querySelector('.modal'));
  }

  // Close on Escape
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);

  return overlay.querySelector('.modal');
}

/**
 * Close the current modal.
 */
export function closeModal() {
  if (_overlay) {
    _overlay.classList.remove('visible');
    _overlay.innerHTML = '';
  }
}

/**
 * Show a confirmation dialog.
 */
export function confirm(title, message) {
  return new Promise((resolve) => {
    showModal({
      title,
      body: `<p>${message}</p>`,
      buttons: [
        { label: 'Cancel', class: 'btn-secondary', action: 'cancel', onClick: () => { closeModal(); resolve(false); } },
        { label: 'Confirm', class: 'btn-primary', action: 'confirm', onClick: () => { closeModal(); resolve(true); } },
      ],
    });
  });
}
