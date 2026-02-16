// One-time events panel
import { getState, addItem, updateItem, removeItem } from '../state.js';
import { showModal, closeModal, confirm } from './modal.js';
import { formGroup, numberInput, textInput, monthInput, getFormValues, formatCurrency, esc } from './forms.js';

export function renderEvents() {
  const state = getState();
  const container = document.getElementById('panel-events');
  if (!container) return;

  const events = state.events || [];
  const positiveEvents = events.filter(e => e.amount >= 0).sort((a, b) => a.date?.localeCompare(b.date));
  const negativeEvents = events.filter(e => e.amount < 0).sort((a, b) => a.date?.localeCompare(b.date));

  const content = container.querySelector('.events-content');
  content.innerHTML = `
    <div class="flex justify-between items-center mb-4">
      <div></div>
      <button class="btn btn-primary" id="add-event-btn">+ Add Event</button>
    </div>

    ${positiveEvents.length > 0 ? `
      <h4 class="text-sm text-muted mb-3" style="text-transform:uppercase; letter-spacing:0.05em;">Incoming (Bonuses, Gifts, etc.)</h4>
      <div class="item-list mb-4">
        ${positiveEvents.map(e => renderEventCard(e)).join('')}
      </div>
    ` : ''}

    ${negativeEvents.length > 0 ? `
      <h4 class="text-sm text-muted mb-3" style="text-transform:uppercase; letter-spacing:0.05em;">Outgoing (Purchases, Payments, etc.)</h4>
      <div class="item-list mb-4">
        ${negativeEvents.map(e => renderEventCard(e)).join('')}
      </div>
    ` : ''}

    ${events.length === 0 ? `
      <div class="empty-state">
        <div class="empty-icon">&#x1F4C5;</div>
        <p>Add one-time financial events like bonuses, large purchases, or windfalls.</p>
        <button class="btn btn-primary" id="add-event-empty">+ Add Event</button>
      </div>
    ` : ''}
  `;

  content.querySelector('#add-event-btn')?.addEventListener('click', () => showEventModal());
  content.querySelector('#add-event-empty')?.addEventListener('click', () => showEventModal());

  content.querySelectorAll('[data-edit-event]').forEach(btn => {
    btn.addEventListener('click', () => showEventModal(btn.dataset.editEvent));
  });
  content.querySelectorAll('[data-delete-event]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('Delete Event', 'Remove this event?');
      if (ok) removeItem('events', btn.dataset.deleteEvent);
    });
  });
}

function renderEventCard(event) {
  const isPositive = event.amount >= 0;
  const icon = isPositive ? '\u{2B06}' : '\u{2B07}';

  return `
    <div class="item-card">
      <div class="item-icon" style="background: ${isPositive ? 'var(--success-light)' : 'var(--danger-light)'}; color: ${isPositive ? 'var(--success)' : 'var(--danger)'};">${icon}</div>
      <div class="item-body">
        <div class="item-name">${esc(event.label || 'Unnamed Event')}</div>
        <div class="item-detail">${event.date || 'No date set'}</div>
      </div>
      <div class="item-amount ${isPositive ? 'kpi-positive' : 'kpi-negative'}">${isPositive ? '+' : ''}${formatCurrency(event.amount)}</div>
      <div class="item-actions">
        <button class="btn btn-ghost btn-sm" data-edit-event="${event.id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete-event="${event.id}">&#x2715;</button>
      </div>
    </div>
  `;
}

function showEventModal(editId = null) {
  const state = getState();
  const existing = editId ? state.events.find(e => e.id === editId) : null;
  const isEdit = !!existing;

  const defaults = existing || {
    label: '',
    date: '',
    amount: '',
  };

  const body = `
    ${formGroup('Event Description', textInput('label', defaults.label, 'e.g., Signing bonus, Car purchase'))}
    <div class="form-row">
      ${formGroup('Date', monthInput('date', defaults.date))}
      ${formGroup('Amount ($)', numberInput('amount', defaults.amount, '0', 'step="100"'),
        'Positive for income (bonus), negative for expense (purchase)')}
    </div>
  `;

  showModal({
    title: isEdit ? 'Edit Event' : 'Add One-Time Event',
    body,
    buttons: [
      { label: 'Cancel', class: 'btn-secondary', action: 'cancel', onClick: () => closeModal() },
      {
        label: isEdit ? 'Save' : 'Add',
        class: 'btn-primary',
        action: 'save',
        onClick: (modal) => {
          const values = getFormValues(modal);
          if (!values.label?.trim()) {
            modal.querySelector('[name="label"]').focus();
            return;
          }
          const data = {
            label: values.label.trim(),
            date: values.date || '',
            amount: values.amount || 0,
          };
          if (isEdit) {
            updateItem('events', editId, data);
          } else {
            addItem('events', data);
          }
          closeModal();
        },
      },
    ],
  });
}
