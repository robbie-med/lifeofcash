// Student loan specific calculations: IDR plans, PSLF tracking

// Federal Poverty Level (2025, continental US)
const FPL_BASE = 15650;     // for 1 person
const FPL_PER_PERSON = 5580; // each additional person

/**
 * Get the Federal Poverty Level for a household size.
 */
export function getFederalPovertyLevel(householdSize = 1) {
  return FPL_BASE + FPL_PER_PERSON * Math.max(0, householdSize - 1);
}

/**
 * Calculate IDR monthly payment.
 *
 * SAVE/REPAYE: 10% of discretionary income (for grad loans)
 * PAYE/IBR (new): 10% of discretionary income
 * IBR (old): 15% of discretionary income
 * ICR: 20% of discretionary income
 *
 * Discretionary income = AGI - (150% of FPL) for most plans
 * SAVE uses 225% of FPL for undergrad, 150% for grad
 *
 * @param {number} agi - Adjusted Gross Income (annual)
 * @param {string} plan - IDR plan name
 * @param {number} householdSize
 * @returns {number} Monthly payment
 */
export function calcIDRPayment(agi, plan = 'idr_save', householdSize = 1) {
  const fpl = getFederalPovertyLevel(householdSize);

  let discretionaryMultiplier;
  let incomePercent;

  switch (plan) {
    case 'idr_save':
      discretionaryMultiplier = 2.25; // 225% FPL for undergrad (use higher for grad: 150%)
      incomePercent = 0.10; // 10% for grad school loans
      // For graduate loans, SAVE uses 150% FPL
      discretionaryMultiplier = 1.50;
      break;
    case 'idr_paye':
      discretionaryMultiplier = 1.50;
      incomePercent = 0.10;
      break;
    case 'idr_ibr':
      discretionaryMultiplier = 1.50;
      incomePercent = 0.10; // new borrowers after 2014
      break;
    case 'idr_icr':
      discretionaryMultiplier = 1.00;
      incomePercent = 0.20;
      break;
    default:
      return 0; // not on IDR
  }

  const discretionaryIncome = Math.max(0, agi - fpl * discretionaryMultiplier);
  return (discretionaryIncome * incomePercent) / 12;
}

/**
 * Check if a month qualifies for PSLF.
 * Requirements:
 * - On qualifying IDR plan
 * - Working full-time for qualifying employer (govt, nonprofit, military)
 * - Made a qualifying payment that month
 */
export function isPSLFQualifying(repaymentPlan, employerType) {
  const qualifyingPlans = ['idr_save', 'idr_paye', 'idr_ibr', 'idr_icr', 'standard'];
  const qualifyingEmployers = ['government', 'nonprofit', 'military', 'va', 'public_hospital'];

  return qualifyingPlans.includes(repaymentPlan) &&
    qualifyingEmployers.includes(employerType);
}

/**
 * Standard repayment plan payment (10-year fixed).
 */
export function calcStandardPayment(balance, interestRate) {
  if (balance <= 0) return 0;
  const r = interestRate / 12;
  const n = 120; // 10 years
  if (r === 0) return balance / n;
  return balance * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

// PSLF forgiveness threshold
export const PSLF_QUALIFYING_PAYMENTS = 120; // 10 years of payments
