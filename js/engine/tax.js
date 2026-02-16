// Federal income tax + FICA calculator
import { TAX_BRACKETS, STANDARD_DEDUCTION, FICA } from '../data/tax-brackets.js';

/**
 * Calculate annual federal income tax from taxable income (after deduction).
 */
export function calcFederalIncomeTax(annualTaxableIncome, filingStatus = 'single') {
  const brackets = TAX_BRACKETS[filingStatus] || TAX_BRACKETS.single;
  const deduction = STANDARD_DEDUCTION[filingStatus] || STANDARD_DEDUCTION.single;

  const taxableAfterDeduction = Math.max(0, annualTaxableIncome - deduction);

  let tax = 0;
  for (const bracket of brackets) {
    if (taxableAfterDeduction <= bracket.min) break;
    const taxableInBracket = Math.min(taxableAfterDeduction, bracket.max) - bracket.min;
    tax += taxableInBracket * bracket.rate;
  }

  return tax;
}

/**
 * Calculate annual FICA taxes (Social Security + Medicare).
 * Note: Military base pay IS subject to FICA. BAH/BAS are not.
 */
export function calcFICA(annualFICAWages, filingStatus = 'single') {
  // Social Security: 6.2% up to wage base
  const ss = Math.min(annualFICAWages, FICA.socialSecurityCap) * FICA.socialSecurityRate;

  // Medicare: 1.45% on all wages
  let medicare = annualFICAWages * FICA.medicareRate;

  // Additional Medicare tax: 0.9% above threshold
  const threshold = FICA.additionalMedicareThreshold[filingStatus] || 200000;
  if (annualFICAWages > threshold) {
    medicare += (annualFICAWages - threshold) * FICA.additionalMedicareRate;
  }

  return { socialSecurity: ss, medicare, total: ss + medicare };
}

/**
 * Calculate total monthly tax burden from annualized income streams.
 *
 * @param {number} annualTaxableIncome - Total annual taxable income (excludes BAH, BAS)
 * @param {number} annualFICAWages - Wages subject to FICA (same as taxable for most; excludes self-employment)
 * @param {string} filingStatus
 * @returns {{ federalIncomeTax: number, fica: number, totalMonthly: number, effectiveRate: number }}
 */
export function calcMonthlyTax(annualTaxableIncome, annualFICAWages, filingStatus = 'single') {
  const federalAnnual = calcFederalIncomeTax(annualTaxableIncome, filingStatus);
  const ficaAnnual = calcFICA(annualFICAWages, filingStatus);

  const totalAnnual = federalAnnual + ficaAnnual.total;
  const totalMonthly = totalAnnual / 12;

  const effectiveRate = annualTaxableIncome > 0
    ? totalAnnual / annualTaxableIncome
    : 0;

  return {
    federalIncomeTax: federalAnnual / 12,
    fica: ficaAnnual.total / 12,
    totalMonthly,
    effectiveRate,
  };
}
