// Federal income tax + FICA + self-employment tax + state tax calculator
import { TAX_BRACKETS, STANDARD_DEDUCTION, FICA, SE_TAX } from '../data/tax-brackets.js';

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
 * Calculate annual FICA taxes (Social Security + Medicare) for W-2 wages only.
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
 * Calculate annual self-employment tax for 1099 income.
 * SE tax = 15.3% on 92.35% of net SE income (12.4% SS up to cap + 2.9% Medicare)
 * Half of SE tax is deductible from AGI.
 *
 * @param {number} annualSEIncome - Annual 1099/self-employment income
 * @param {number} annualW2Wages - W-2 wages (reduces SS cap available for SE)
 * @param {string} filingStatus
 * @returns {{ seTax: number, seDeduction: number, ssSE: number, medicareSE: number }}
 */
export function calcSelfEmploymentTax(annualSEIncome, annualW2Wages = 0, filingStatus = 'single') {
  if (annualSEIncome <= 0) return { seTax: 0, seDeduction: 0, ssSE: 0, medicareSE: 0 };

  const netSE = annualSEIncome * SE_TAX.taxablePercent;

  // Social Security portion: 12.4% up to remaining cap after W-2 wages
  const ssCapRemaining = Math.max(0, FICA.socialSecurityCap - annualW2Wages);
  const ssSE = Math.min(netSE, ssCapRemaining) * SE_TAX.socialSecurityRate;

  // Medicare portion: 2.9% on all net SE income
  let medicareSE = netSE * SE_TAX.medicareRate;

  // Additional Medicare: 0.9% above threshold (combined W-2 + SE)
  const threshold = FICA.additionalMedicareThreshold[filingStatus] || 200000;
  const totalWages = annualW2Wages + netSE;
  if (totalWages > threshold) {
    const seAboveThreshold = Math.max(0, totalWages - Math.max(annualW2Wages, threshold));
    medicareSE += seAboveThreshold * SE_TAX.additionalMedicareRate;
  }

  const seTax = ssSE + medicareSE;
  const seDeduction = seTax / 2; // half is deductible from AGI

  return { seTax, seDeduction, ssSE, medicareSE };
}

/**
 * Calculate total monthly tax burden from annualized income streams.
 *
 * @param {number} annualTaxableIncome - Total annual taxable income (W-2 + 1099)
 * @param {number} annualW2Wages - Wages subject to W-2 FICA
 * @param {number} annual1099Income - Self-employment/1099 income
 * @param {string} filingStatus
 * @param {number} stateTaxRate - Flat effective state tax rate (0-0.133)
 * @returns {{ federalIncomeTax, fica, seTax, seDeduction, stateTax, totalMonthly, effectiveRate }}
 */
export function calcMonthlyTax(annualTaxableIncome, annualW2Wages, filingStatus = 'single', annual1099Income = 0, stateTaxRate = 0) {
  // Calculate SE tax first (it affects AGI via the deduction)
  const se = calcSelfEmploymentTax(annual1099Income, annualW2Wages, filingStatus);

  // AGI is reduced by half of SE tax
  const adjustedTaxableIncome = Math.max(0, annualTaxableIncome - se.seDeduction);

  const federalAnnual = calcFederalIncomeTax(adjustedTaxableIncome, filingStatus);
  const ficaAnnual = calcFICA(annualW2Wages, filingStatus);

  // State tax: flat rate on taxable income (simplified)
  const stateAnnual = adjustedTaxableIncome * Math.max(0, stateTaxRate);

  const totalAnnual = federalAnnual + ficaAnnual.total + se.seTax + stateAnnual;
  const totalMonthly = totalAnnual / 12;

  const effectiveRate = annualTaxableIncome > 0
    ? totalAnnual / annualTaxableIncome
    : 0;

  return {
    federalIncomeTax: federalAnnual / 12,
    fica: ficaAnnual.total / 12,
    seTax: se.seTax / 12,
    seDeduction: se.seDeduction / 12,
    stateTax: stateAnnual / 12,
    totalMonthly,
    effectiveRate,
  };
}
