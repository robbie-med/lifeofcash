// Military pay and benefits engine
// Handles Guard drill pay, BAH, BAS, TSP, and special pays
import { getBasePay, getGuardDrillMonthlyPay, getGuardATMonthlyPay, BAS_OFFICER, TSP_BRS_MATCH } from '../data/military-pay.js';

/**
 * Calculate total monthly military compensation for Guard/Reserve.
 * @param {string} rank - e.g., 'O-3'
 * @param {number} yearsOfService
 * @param {object} options - { bah, includeAT, specialPays }
 * @returns {{ drillPay, atPay, bah, bas, specialPay, total, taxable, taxFree }}
 */
export function calcGuardMonthlyCompensation(rank, yearsOfService, options = {}) {
  const drillPay = getGuardDrillMonthlyPay(rank, yearsOfService);
  const atPay = options.includeAT !== false ? getGuardATMonthlyPay(rank, yearsOfService) : 0;
  const bah = options.bah || 0;     // user-provided, tax-free when on active orders
  const bas = 0; // Guard typically only gets BAS during active duty periods (AT), not drill
  const specialPay = options.specialPay || 0;

  const taxable = drillPay + atPay + specialPay;
  const taxFree = bah + bas;
  const total = taxable + taxFree;

  return { drillPay, atPay, bah, bas, specialPay, total, taxable, taxFree };
}

/**
 * Calculate active duty monthly compensation.
 * @param {string} rank
 * @param {number} yearsOfService
 * @param {object} options - { bah, specialPay }
 * @returns {{ basePay, bah, bas, specialPay, total, taxable, taxFree }}
 */
export function calcActiveDutyMonthlyCompensation(rank, yearsOfService, options = {}) {
  const basePay = getBasePay(rank, yearsOfService);
  const bah = options.bah || 0;
  const bas = BAS_OFFICER;
  const specialPay = options.specialPay || 0;

  const taxable = basePay + specialPay;
  const taxFree = bah + bas;
  const total = taxable + taxFree;

  return { basePay, bah, bas, specialPay, total, taxable, taxFree };
}

/**
 * Calculate monthly TSP employer contribution (BRS).
 * @param {number} monthlyBasePay
 * @param {number} memberContributionPercent - e.g., 5 for 5%
 * @returns {{ automatic, match, total }}
 */
export function calcTSPMatch(monthlyBasePay, memberContributionPercent) {
  const autoContribution = monthlyBasePay * TSP_BRS_MATCH.automatic;

  // Match: dollar-for-dollar up to 3%, then 50 cents on the dollar for 3-5%
  let matchPercent = 0;
  if (memberContributionPercent >= 5) {
    matchPercent = 4; // 3% + 1% (50% of 2%)
  } else if (memberContributionPercent >= 3) {
    matchPercent = 3 + (memberContributionPercent - 3) * 0.5;
  } else {
    matchPercent = memberContributionPercent;
  }

  const match = monthlyBasePay * (matchPercent / 100);
  return {
    automatic: autoContribution,
    match,
    total: autoContribution + match,
  };
}

/**
 * Calculate years of service at a given simulation month,
 * given the service start date.
 */
export function calcYearsOfService(serviceStartDate, currentDate) {
  const start = typeof serviceStartDate === 'string'
    ? new Date(serviceStartDate + '-01')
    : serviceStartDate;
  const diffMs = currentDate.getTime() - start.getTime();
  return Math.max(0, Math.floor(diffMs / (365.25 * 24 * 60 * 60 * 1000)));
}
