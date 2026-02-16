// Insurance needs calculators: disability, life, SGLI/VGLI

// SGLI/VGLI constants
export const SGLI = {
  maxCoverage: 500000,
  monthlyCost: 25, // $500k coverage at $25/month (as of 2025)
  incrementAmount: 50000,
};

/**
 * Calculate disability insurance need.
 * Rule of thumb: replace 60-70% of gross income, minus existing coverage.
 *
 * @param {number} annualGrossIncome
 * @param {number} existingMonthlyBenefit - current disability coverage monthly benefit
 * @param {number} replacementPercent - target replacement rate (default 0.60)
 * @returns {{ monthlyNeed, monthlyGap, annualNeed, isAdequate }}
 */
export function calcDisabilityNeed(annualGrossIncome, existingMonthlyBenefit = 0, replacementPercent = 0.60) {
  const monthlyNeed = (annualGrossIncome * replacementPercent) / 12;
  const monthlyGap = Math.max(0, monthlyNeed - existingMonthlyBenefit);
  return {
    monthlyNeed: Math.round(monthlyNeed),
    monthlyGap: Math.round(monthlyGap),
    annualNeed: Math.round(monthlyNeed * 12),
    isAdequate: existingMonthlyBenefit >= monthlyNeed,
  };
}

/**
 * Calculate life insurance need.
 * Formula: debts + income replacement (years * annual need) - existing assets - existing coverage
 *
 * @param {object} params
 * @param {number} params.totalDebts - total outstanding debts
 * @param {number} params.annualIncome - current gross annual income
 * @param {number} params.incomeReplacementYears - how many years of income to replace (typically 10-15)
 * @param {number} params.annualExpensesNeed - annual family expenses to cover
 * @param {number} params.existingAssets - liquid assets + investments available
 * @param {number} params.existingCoverage - current life insurance coverage (SGLI, employer, etc.)
 * @param {number} params.futureCosts - education, funeral, other future costs
 * @returns {{ totalNeed, existingResources, gap, isAdequate }}
 */
export function calcLifeInsuranceNeed({
  totalDebts = 0,
  annualIncome = 0,
  incomeReplacementYears = 10,
  annualExpensesNeed = 0,
  existingAssets = 0,
  existingCoverage = 0,
  futureCosts = 0,
} = {}) {
  // Use income replacement if no expense figure provided
  const incomeNeed = annualExpensesNeed > 0
    ? annualExpensesNeed * incomeReplacementYears
    : annualIncome * incomeReplacementYears;

  const totalNeed = totalDebts + incomeNeed + futureCosts;
  const existingResources = existingAssets + existingCoverage;
  const gap = Math.max(0, totalNeed - existingResources);

  return {
    totalNeed: Math.round(totalNeed),
    existingResources: Math.round(existingResources),
    gap: Math.round(gap),
    isAdequate: existingResources >= totalNeed,
  };
}

/**
 * Calculate SGLI premium for a given coverage amount.
 * SGLI comes in $50,000 increments up to $500,000.
 *
 * @param {number} coverageAmount
 * @returns {{ monthlyCost, coverageAmount }}
 */
export function calcSGLIPremium(coverageAmount = 500000) {
  const capped = Math.min(coverageAmount, SGLI.maxCoverage);
  const increments = Math.ceil(capped / SGLI.incrementAmount);
  // $0.07 per $1,000 of coverage per month = $3.50 per $50k increment
  const monthlyCost = increments * 3.50;
  return {
    monthlyCost: Math.round(monthlyCost * 100) / 100,
    coverageAmount: increments * SGLI.incrementAmount,
  };
}

/**
 * Determine insurance adequacy summary for display.
 *
 * @param {object} params - same as calcLifeInsuranceNeed params
 * @param {number} annualGrossIncome - for disability calc
 * @param {number} existingDisabilityBenefit - monthly
 * @param {boolean} hasSGLI - is member military with SGLI
 * @returns {{ disability, life, sgli }}
 */
export function calcInsuranceSummary({
  totalDebts = 0,
  annualIncome = 0,
  incomeReplacementYears = 10,
  existingAssets = 0,
  existingLifeCoverage = 0,
  existingDisabilityBenefit = 0,
  hasSGLI = false,
} = {}) {
  const sgliCoverage = hasSGLI ? SGLI.maxCoverage : 0;
  const totalLifeCoverage = existingLifeCoverage + sgliCoverage;

  const disability = calcDisabilityNeed(annualIncome, existingDisabilityBenefit);
  const life = calcLifeInsuranceNeed({
    totalDebts,
    annualIncome,
    incomeReplacementYears,
    existingAssets,
    existingCoverage: totalLifeCoverage,
  });
  const sgli = hasSGLI ? calcSGLIPremium() : null;

  return { disability, life, sgli };
}
