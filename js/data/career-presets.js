// Medical career phase presets and common expense templates
// These help users quickly set up their financial model

export const CAREER_PRESETS = {
  guard_mdssp_physician: {
    name: 'National Guard (MDSSP) Physician',
    description: 'Med school with MDSSP stipend, civilian residency with Guard drill, then Guard obligation + civilian practice',
    phases: [
      {
        type: 'medical_school',
        label: 'Medical School (MDSSP)',
        durationMonths: 48,
        militaryRank: 'O-1',
        militaryComponent: 'national_guard',
        pgyLevel: null,
      },
      {
        type: 'residency',
        label: 'Residency (Civilian Program)',
        durationMonths: 36,
        militaryRank: 'O-3',
        militaryComponent: 'national_guard',
        pgyLevel: 1,
      },
      {
        type: 'attending',
        label: 'Attending (Civilian + Guard)',
        durationMonths: 48,
        militaryRank: 'O-4',
        militaryComponent: 'national_guard',
        pgyLevel: null,
      },
      {
        type: 'attending',
        label: 'Attending (Post-Obligation)',
        durationMonths: null,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: null,
      },
    ],
  },
  active_duty_hpsp: {
    name: 'Active Duty (HPSP) Physician',
    description: 'Med school on HPSP, military residency, active duty obligation, then civilian',
    phases: [
      {
        type: 'medical_school',
        label: 'Medical School (HPSP)',
        durationMonths: 48,
        militaryRank: 'O-1',
        militaryComponent: 'active',
        pgyLevel: null,
      },
      {
        type: 'residency',
        label: 'Residency (Military)',
        durationMonths: 36,
        militaryRank: 'O-3',
        militaryComponent: 'active',
        pgyLevel: 1,
      },
      {
        type: 'military_active',
        label: 'Active Duty Obligation',
        durationMonths: 48,
        militaryRank: 'O-4',
        militaryComponent: 'active',
        pgyLevel: null,
      },
      {
        type: 'attending',
        label: 'Civilian Attending',
        durationMonths: null,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: null,
      },
    ],
  },
  civilian_pslf: {
    name: 'Civilian Physician (PSLF Track)',
    description: 'Standard loans, residency at nonprofit, PSLF forgiveness, academic medicine',
    phases: [
      {
        type: 'medical_school',
        label: 'Medical School',
        durationMonths: 48,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: null,
      },
      {
        type: 'residency',
        label: 'Residency',
        durationMonths: 36,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: 1,
      },
      {
        type: 'attending',
        label: 'Attending (Academic/Nonprofit)',
        durationMonths: null,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: null,
      },
    ],
  },
  civilian_private: {
    name: 'Civilian Physician (Private Practice)',
    description: 'Standard loans, aggressive payoff, private practice',
    phases: [
      {
        type: 'medical_school',
        label: 'Medical School',
        durationMonths: 48,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: null,
      },
      {
        type: 'residency',
        label: 'Residency',
        durationMonths: 36,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: null,
      },
      {
        type: 'fellowship',
        label: 'Fellowship',
        durationMonths: 24,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: 4,
      },
      {
        type: 'attending',
        label: 'Attending (Private Practice)',
        durationMonths: null,
        militaryRank: null,
        militaryComponent: null,
        pgyLevel: null,
      },
    ],
  },
};

// Typical salary ranges by career phase
export const SALARY_DEFAULTS = {
  medical_school: 0,       // No salary (unless MDSSP/HPSP stipend)
  residency_pgy1: 64000,
  residency_pgy2: 66000,
  residency_pgy3: 68500,
  residency_pgy4: 71000,
  residency_pgy5: 73500,
  residency_pgy6: 76000,
  residency_pgy7: 78500,
  fellowship: 80000,
  // Attending varies enormously by specialty
  attending_primary_care: 275000,
  attending_hospitalist: 310000,
  attending_emergency: 350000,
  attending_general_surgery: 400000,
  attending_anesthesiology: 420000,
  attending_orthopedics: 550000,
  attending_cardiology: 500000,
  attending_radiology: 450000,
  attending_dermatology: 450000,
};

// Medical career expense presets
export const MEDICAL_EXPENSE_PRESETS = [
  { name: 'USMLE Step 1', category: 'education', amount: 665, frequency: 'once', note: 'One-time board exam fee' },
  { name: 'USMLE Step 2 CK', category: 'education', amount: 665, frequency: 'once', note: 'One-time board exam fee' },
  { name: 'USMLE Step 3', category: 'education', amount: 915, frequency: 'once', note: 'One-time board exam fee' },
  { name: 'COMLEX Level 1', category: 'education', amount: 660, frequency: 'once', note: 'DO board exam fee' },
  { name: 'COMLEX Level 2-CE', category: 'education', amount: 660, frequency: 'once', note: 'DO board exam fee' },
  { name: 'COMLEX Level 3', category: 'education', amount: 815, frequency: 'once', note: 'DO board exam fee' },
  { name: 'Board Certification Exam', category: 'education', amount: 2500, frequency: 'once', note: 'Specialty board certification' },
  { name: 'Medical License (State)', category: 'education', amount: 600, frequency: 'annual', note: 'State medical license renewal' },
  { name: 'DEA Registration', category: 'education', amount: 888, frequency: 'once', note: 'DEA license (3-year term, model as lump)' },
  { name: 'CME (Continuing Education)', category: 'education', amount: 2000, frequency: 'annual', note: 'CME courses and conferences' },
  { name: 'Disability Insurance (Own-Occ)', category: 'insurance', amount: 300, frequency: 'monthly', note: 'Own-occupation disability policy' },
  { name: 'Malpractice Insurance', category: 'insurance', amount: 10000, frequency: 'annual', note: 'Varies widely by specialty/state' },
  { name: 'Professional Memberships', category: 'education', amount: 800, frequency: 'annual', note: 'AMA, specialty society, etc.' },
];

// Common expense category icons (for UI)
export const CATEGORY_ICONS = {
  housing: '\u{1F3E0}',
  food: '\u{1F6D2}',
  transport: '\u{1F697}',
  utilities: '\u{26A1}',
  insurance: '\u{1F6E1}',
  pets: '\u{1F43E}',
  medical: '\u{1FA7A}',
  education: '\u{1F393}',
  entertainment: '\u{1F3AC}',
  personal: '\u{1F464}',
  military: '\u{2B50}',
  custom: '\u{1F4CB}',
};

// Account type icons
export const ACCOUNT_ICONS = {
  checking: '\u{1F3E6}',
  savings: '\u{1F4B0}',
  money_market: '\u{1F4B5}',
  brokerage: '\u{1F4C8}',
  tsp_traditional: '\u{1F1FA}\u{1F1F8}',
  tsp_roth: '\u{1F1FA}\u{1F1F8}',
  ira_traditional: '\u{1F4CA}',
  ira_roth: '\u{1F4CA}',
  '401k': '\u{1F4BC}',
  '403b': '\u{1F4BC}',
  hsa: '\u{1FA7A}',
  '529': '\u{1F393}',
  custom: '\u{1F4B3}',
};
