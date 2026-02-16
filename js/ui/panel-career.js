// Career timeline panel
import { getState, addItem, updateItem, removeItem } from '../state.js';
import { showModal, closeModal, confirm } from './modal.js';
import { formGroup, textInput, selectInput, monthInput, getFormValues, formatCurrency, esc } from './forms.js';
import { CAREER_PRESETS, SALARY_DEFAULTS } from '../data/career-presets.js';

const PHASE_TYPES = [
  { value: 'medical_school', label: 'Medical School' },
  { value: 'residency', label: 'Residency' },
  { value: 'fellowship', label: 'Fellowship' },
  { value: 'attending', label: 'Attending' },
  { value: 'military_active', label: 'Active Duty' },
  { value: 'custom', label: 'Custom' },
];

const MILITARY_COMPONENTS = [
  { value: '', label: 'None' },
  { value: 'national_guard', label: 'National Guard' },
  { value: 'reserve', label: 'Reserve' },
  { value: 'active', label: 'Active Duty' },
];

const RANK_OPTIONS = [
  { value: '', label: 'N/A' },
  { value: 'O-1', label: 'O-1 (2LT/ENS)' },
  { value: 'O-1E', label: 'O-1E (Prior Enlisted)' },
  { value: 'O-2', label: 'O-2 (1LT/LTJG)' },
  { value: 'O-2E', label: 'O-2E (Prior Enlisted)' },
  { value: 'O-3', label: 'O-3 (CPT/LT)' },
  { value: 'O-3E', label: 'O-3E (Prior Enlisted)' },
  { value: 'O-4', label: 'O-4 (MAJ/LCDR)' },
  { value: 'O-5', label: 'O-5 (LTC/CDR)' },
  { value: 'O-6', label: 'O-6 (COL/CAPT)' },
];

const PHASE_COLORS = {
  medical_school: '#3b82f6',
  residency: '#8b5cf6',
  fellowship: '#06b6d4',
  attending: '#22c55e',
  military_active: '#4d7c0f',
  custom: '#64748b',
};

export function renderCareer() {
  const state = getState();
  const container = document.getElementById('panel-career');
  if (!container) return;

  const phases = state.careerPhases || [];

  const content = container.querySelector('.career-content');
  content.innerHTML = `
    <div class="flex justify-between items-center mb-4">
      <div class="flex gap-2">
        <button class="btn btn-secondary" id="load-preset-btn">Load Career Preset</button>
      </div>
      <button class="btn btn-primary" id="add-phase-btn">+ Add Phase</button>
    </div>

    ${phases.length > 0 ? `
      <div class="card mb-4" style="padding: 16px;">
        <div style="display: flex; gap: 2px; height: 32px; border-radius: var(--radius); overflow: hidden;">
          ${phases.map(p => {
            const color = PHASE_COLORS[p.type] || PHASE_COLORS.custom;
            const months = getPhaseMonths(p);
            const totalMonths = phases.reduce((s, ph) => s + getPhaseMonths(ph), 0);
            const widthPct = totalMonths > 0 ? (months / totalMonths * 100) : (100 / phases.length);
            return `<div style="background: ${color}; width: ${widthPct}%; display: flex; align-items: center; justify-content: center; color: white; font-size: 11px; font-weight: 600; min-width: 30px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 4px;" title="${esc(p.label)}">${esc(p.label)}</div>`;
          }).join('')}
        </div>
      </div>

      <div class="item-list">
        ${phases.map(p => renderPhaseCard(p)).join('')}
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-icon">&#x1F3EB;</div>
        <p>Define your career timeline to model income changes over time.</p>
        <button class="btn btn-primary" id="load-preset-empty">Load Career Preset</button>
      </div>
    `}
  `;

  // Wire buttons
  content.querySelector('#add-phase-btn')?.addEventListener('click', () => showPhaseModal());
  content.querySelector('#load-preset-btn')?.addEventListener('click', showPresetModal);
  content.querySelector('#load-preset-empty')?.addEventListener('click', showPresetModal);

  content.querySelectorAll('[data-edit-phase]').forEach(btn => {
    btn.addEventListener('click', () => showPhaseModal(btn.dataset.editPhase));
  });
  content.querySelectorAll('[data-delete-phase]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('Delete Phase', 'Remove this career phase?');
      if (ok) removeItem('careerPhases', btn.dataset.deletePhase);
    });
  });
}

function getPhaseMonths(phase) {
  if (!phase.startDate || !phase.endDate) return 48; // default for open-ended
  const [sy, sm] = phase.startDate.split('-').map(Number);
  const [ey, em] = phase.endDate.split('-').map(Number);
  return (ey - sy) * 12 + (em - sm);
}

function renderPhaseCard(phase) {
  const color = PHASE_COLORS[phase.type] || PHASE_COLORS.custom;
  const typeLabel = PHASE_TYPES.find(t => t.value === phase.type)?.label || phase.type;
  const milComp = phase.militaryComponent
    ? MILITARY_COMPONENTS.find(m => m.value === phase.militaryComponent)?.label
    : null;

  return `
    <div class="item-card">
      <div class="item-icon" style="background: ${color}20; color: ${color};">
        <div style="width: 10px; height: 10px; border-radius: 50%; background: ${color};"></div>
      </div>
      <div class="item-body">
        <div class="item-name">${esc(phase.label)}</div>
        <div class="item-detail">
          ${typeLabel}
          ${milComp ? ` &middot; <span class="badge badge-military">${milComp}</span>` : ''}
          ${phase.militaryRank ? ` &middot; ${phase.militaryRank}` : ''}
          ${phase.pgyLevel ? ` &middot; PGY-${phase.pgyLevel}` : ''}
          &middot; ${phase.startDate || '?'} to ${phase.endDate || 'ongoing'}
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-ghost btn-sm" data-edit-phase="${phase.id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete-phase="${phase.id}">&#x2715;</button>
      </div>
    </div>
  `;
}

function showPhaseModal(editId = null) {
  const state = getState();
  const existing = editId ? state.careerPhases.find(p => p.id === editId) : null;
  const isEdit = !!existing;

  const defaults = existing || {
    label: '',
    type: 'residency',
    startDate: '',
    endDate: '',
    militaryRank: '',
    militaryComponent: '',
    pgyLevel: '',
  };

  const pgyOptions = [
    { value: '', label: 'N/A' },
    ...Array.from({ length: 7 }, (_, i) => ({ value: String(i + 1), label: `PGY-${i + 1}` })),
  ];

  const body = `
    ${formGroup('Phase Label', textInput('label', defaults.label, 'e.g., Internal Medicine Residency'))}
    <div class="form-row">
      ${formGroup('Type', selectInput('type', PHASE_TYPES, defaults.type))}
      ${formGroup('PGY Level (start)', selectInput('pgyLevel', pgyOptions, defaults.pgyLevel || ''))}
    </div>
    <div class="form-row">
      ${formGroup('Start Date', monthInput('startDate', defaults.startDate))}
      ${formGroup('End Date', monthInput('endDate', defaults.endDate))}
    </div>
    <div class="form-row">
      ${formGroup('Military Component', selectInput('militaryComponent', MILITARY_COMPONENTS, defaults.militaryComponent || ''))}
      ${formGroup('Military Rank', selectInput('militaryRank', RANK_OPTIONS, defaults.militaryRank || ''))}
    </div>
  `;

  showModal({
    title: isEdit ? 'Edit Career Phase' : 'Add Career Phase',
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
            type: values.type,
            startDate: values.startDate || '',
            endDate: values.endDate || '',
            militaryRank: values.militaryRank || '',
            militaryComponent: values.militaryComponent || '',
            pgyLevel: values.pgyLevel ? Number(values.pgyLevel) : null,
          };
          if (isEdit) {
            updateItem('careerPhases', editId, data);
          } else {
            addItem('careerPhases', data);
          }
          closeModal();
        },
      },
    ],
  });
}

function showPresetModal() {
  const specialtyOptions = [
    { value: 'attending_primary_care', label: 'Primary Care ($275k)' },
    { value: 'attending_hospitalist', label: 'Hospitalist ($310k)' },
    { value: 'attending_emergency', label: 'Emergency Medicine ($350k)' },
    { value: 'attending_general_surgery', label: 'General Surgery ($400k)' },
    { value: 'attending_anesthesiology', label: 'Anesthesiology ($420k)' },
    { value: 'attending_radiology', label: 'Radiology ($450k)' },
    { value: 'attending_dermatology', label: 'Dermatology ($450k)' },
    { value: 'attending_cardiology', label: 'Cardiology ($500k)' },
    { value: 'attending_orthopedics', label: 'Orthopedics ($550k)' },
  ];

  const body = `
    <p class="text-sm text-muted mb-3">Select a career template. This will replace existing career phases and create linked income streams.</p>
    ${formGroup('Attending Specialty', selectInput('specialty', specialtyOptions, 'attending_primary_care'),
      'Sets the attending salary for auto-generated income streams')}
    <div class="item-list mt-3">
      ${Object.entries(CAREER_PRESETS).map(([key, preset]) => `
        <div class="item-card" style="cursor: pointer;" data-preset="${key}">
          <div class="item-body">
            <div class="item-name">${preset.name}</div>
            <div class="item-detail">${preset.description}</div>
            <div class="item-detail mt-2">
              ${preset.phases.map(p => `<span class="badge" style="background: ${PHASE_COLORS[p.type] || PHASE_COLORS.custom}20; color: ${PHASE_COLORS[p.type] || PHASE_COLORS.custom}; margin-right: 4px;">${p.label}</span>`).join('')}
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  showModal({
    title: 'Load Career Preset',
    body,
    buttons: [
      { label: 'Cancel', class: 'btn-secondary', action: 'cancel', onClick: () => closeModal() },
    ],
    onMount: (modal) => {
      modal.querySelectorAll('[data-preset]').forEach(el => {
        el.addEventListener('click', async () => {
          const key = el.dataset.preset;
          const preset = CAREER_PRESETS[key];
          if (!preset) return;

          const ok = await confirm('Load Preset', `Load "${preset.name}"? This will replace your current career phases and create linked income streams.`);
          if (!ok) return;

          const specialty = modal.querySelector('[name="specialty"]')?.value || 'attending_primary_care';
          const attendingSalary = SALARY_DEFAULTS[specialty] || 275000;

          const state = getState();
          const start = state.settings.startDate || new Date().toISOString().slice(0, 7);
          let currentDate = start;

          // Remove existing phases
          const existingPhases = [...(state.careerPhases || [])];
          for (const p of existingPhases) {
            removeItem('careerPhases', p.id);
          }

          // Remove phase-linked income streams
          const linkedStreams = (state.incomeStreams || []).filter(s => s.linkedPhaseId);
          for (const s of linkedStreams) {
            removeItem('incomeStreams', s.id);
          }

          // Add new phases and linked income streams
          for (const phase of preset.phases) {
            const endDate = phase.durationMonths
              ? addMonthsToString(currentDate, phase.durationMonths)
              : '';

            addItem('careerPhases', {
              label: phase.label,
              type: phase.type,
              startDate: currentDate,
              endDate,
              militaryRank: phase.militaryRank || '',
              militaryComponent: phase.militaryComponent || '',
              pgyLevel: phase.pgyLevel || null,
            });

            // Get the phase ID that was just created
            const updatedState = getState();
            const newPhase = updatedState.careerPhases[updatedState.careerPhases.length - 1];

            // Auto-generate income stream for this phase
            const income = getPhaseIncome(phase, attendingSalary);
            if (income) {
              addItem('incomeStreams', {
                name: income.name,
                type: income.type,
                amount: income.amount,
                frequency: income.frequency,
                isTaxable: income.isTaxable,
                is1099: false,
                annualRaise: income.annualRaise || 0,
                startDate: currentDate,
                endDate,
                linkedPhaseId: newPhase.id,
              });
            }

            if (phase.durationMonths) {
              currentDate = addMonthsToString(currentDate, phase.durationMonths);
            }
          }

          closeModal();
        });
      });
    },
  });
}

/**
 * Determine income stream parameters for a career phase.
 */
function getPhaseIncome(phase, attendingSalary) {
  switch (phase.type) {
    case 'medical_school':
      // No salary unless MDSSP/HPSP (those are separate streams)
      return null;
    case 'residency': {
      const pgy = phase.pgyLevel || 1;
      const salaryKey = `residency_pgy${pgy}`;
      const salary = SALARY_DEFAULTS[salaryKey] || 64000;
      return {
        name: `${phase.label} Salary`,
        type: 'salary',
        amount: Math.round(salary / 12),
        frequency: 'monthly',
        isTaxable: true,
        annualRaise: 3, // PGY step increase ~$2-3k/yr
      };
    }
    case 'fellowship': {
      const salary = SALARY_DEFAULTS.fellowship || 80000;
      return {
        name: `${phase.label} Salary`,
        type: 'salary',
        amount: Math.round(salary / 12),
        frequency: 'monthly',
        isTaxable: true,
        annualRaise: 3,
      };
    }
    case 'attending':
      return {
        name: `${phase.label} Salary`,
        type: 'salary',
        amount: Math.round(attendingSalary / 12),
        frequency: 'monthly',
        isTaxable: true,
        annualRaise: 3,
      };
    case 'military_active':
      return {
        name: `${phase.label} Base Pay`,
        type: 'salary',
        amount: Math.round(attendingSalary * 0.5 / 12), // rough estimate for military physician
        frequency: 'monthly',
        isTaxable: true,
        annualRaise: 2.5,
      };
    default:
      return null;
  }
}

function addMonthsToString(dateStr, months) {
  const [y, m] = dateStr.split('-').map(Number);
  const d = new Date(y, m - 1 + months, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
