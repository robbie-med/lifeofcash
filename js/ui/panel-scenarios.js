// Scenarios panel - decision tools and what-if comparisons
import { getState } from '../state.js';
import { compareScenarios, pslfVsRefinance, moonlightingImpact, snowballVsAvalanche } from '../engine/scenarios.js';
import { rentVsBuy } from '../engine/housing.js';
import { renderLineChart } from './charts.js';
import { formatCurrency, formatPercent, formatMonthLabel, formGroup, numberInput, esc } from './forms.js';

let currentComparison = null;

export function renderScenarios() {
  const state = getState();
  const container = document.getElementById('panel-scenarios');
  if (!container) return;

  const hasDebts = (state.debts || []).length > 0;
  const hasStudentLoans = (state.debts || []).some(d => d.type === 'student_loan');

  const content = container.querySelector('.scenarios-content');
  content.innerHTML = `
    <div class="card mb-4">
      <div class="card-header">
        <h3>Decision Tools</h3>
      </div>
      <p class="text-sm text-muted mb-3">Run pre-built financial comparisons based on your current data.</p>
      <div class="grid-2 gap-3">
        ${hasStudentLoans ? `
        <button class="btn btn-secondary w-full" id="scenario-pslf" style="padding: 16px; text-align: left;">
          <div>
            <strong>PSLF vs Refinance</strong><br>
            <span class="text-xs text-muted">Compare keeping IDR/PSLF track vs refinancing to a lower rate</span>
          </div>
        </button>
        ` : ''}
        ${hasDebts ? `
        <button class="btn btn-secondary w-full" id="scenario-debt-strategy" style="padding: 16px; text-align: left;">
          <div>
            <strong>Snowball vs Avalanche</strong><br>
            <span class="text-xs text-muted">Compare debt payoff strategies side by side</span>
          </div>
        </button>
        ` : ''}
        <button class="btn btn-secondary w-full" id="scenario-moonlighting" style="padding: 16px; text-align: left;">
          <div>
            <strong>Should I Moonlight?</strong><br>
            <span class="text-xs text-muted">See moonlighting impact after self-employment tax</span>
          </div>
        </button>
        <button class="btn btn-secondary w-full" id="scenario-rent-buy" style="padding: 16px; text-align: left;">
          <div>
            <strong>Rent vs Buy</strong><br>
            <span class="text-xs text-muted">Compare renting vs purchasing with physician mortgage</span>
          </div>
        </button>
      </div>
    </div>

    <div id="scenario-results"></div>
  `;

  // Wire scenario buttons
  if (hasStudentLoans) {
    content.querySelector('#scenario-pslf')?.addEventListener('click', () => runPSLFComparison(state, content));
  }
  if (hasDebts) {
    content.querySelector('#scenario-debt-strategy')?.addEventListener('click', () => runDebtStrategyComparison(state, content));
  }
  content.querySelector('#scenario-moonlighting')?.addEventListener('click', () => runMoonlightingComparison(state, content));
  content.querySelector('#scenario-rent-buy')?.addEventListener('click', () => runRentVsBuyComparison(state, content));
}

function runPSLFComparison(state, container) {
  const result = pslfVsRefinance(state, 0.05, 10);
  if (!result) {
    renderNoData(container, 'No student loans found. Add student loans in the Debts panel first.');
    return;
  }
  currentComparison = result;
  renderComparisonResults(container, result, 'PSLF vs Refinance');
}

function runDebtStrategyComparison(state, container) {
  const result = snowballVsAvalanche(state);
  currentComparison = result;
  renderComparisonResults(container, result, 'Debt Strategy Comparison');
}

function runMoonlightingComparison(state, container) {
  const result = moonlightingImpact(state, 5000);
  currentComparison = result;
  renderComparisonResults(container, result, 'Moonlighting Impact ($5,000/mo, 1099)');
}

function runRentVsBuyComparison(state, container) {
  const resultsDiv = container.querySelector('#scenario-results');

  // Run rent vs buy for multiple scenarios
  const scenarios = [
    { years: 3, label: '3 Years (Residency)', physicianMortgage: true },
    { years: 5, label: '5 Years', physicianMortgage: true },
    { years: 7, label: '7 Years', physicianMortgage: true },
    { years: 10, label: '10 Years', physicianMortgage: false },
  ];

  const results = scenarios.map(s => ({
    ...s,
    result: rentVsBuy({
      homePrice: 400000,
      downPaymentPercent: s.physicianMortgage ? 0 : 0.20,
      mortgageRate: s.physicianMortgage ? 0.07 : 0.065,
      termYears: 30,
      propertyTaxRate: 0.012,
      monthlyInsurance: 200,
      maintenancePercent: 0.01,
      appreciationRate: 0.03,
      monthlyRent: 2000,
      rentIncreaseRate: 0.03,
      investmentReturn: 0.07,
      years: s.years,
      physicianMortgage: s.physicianMortgage,
    }),
  }));

  resultsDiv.innerHTML = `
    <div class="card mb-4">
      <div class="card-header"><h3>Rent vs Buy Analysis ($400k home, $2k/mo rent)</h3></div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Scenario</th>
              <th class="num">Buy Net Cost</th>
              <th class="num">Rent Net Cost</th>
              <th class="num">Difference</th>
              <th>Better Option</th>
            </tr>
          </thead>
          <tbody>
            ${results.map(s => {
              const diff = s.result.rentNetCost - s.result.buyNetCost;
              const better = diff > 0 ? 'Buy' : 'Rent';
              const betterClass = diff > 0 ? 'positive' : 'negative';
              return `
              <tr>
                <td><strong>${s.label}</strong>${s.physicianMortgage ? ' <span class="badge badge-info">Physician Mortgage</span>' : ''}</td>
                <td class="num">${formatCurrency(s.result.buyNetCost)}</td>
                <td class="num">${formatCurrency(s.result.rentNetCost)}</td>
                <td class="num ${betterClass}">${formatCurrency(Math.abs(diff))} ${better === 'Buy' ? 'saved buying' : 'saved renting'}</td>
                <td><span class="badge ${betterClass === 'positive' ? 'badge-success' : 'badge-warning'}">${better}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <p class="form-help mt-3">
        Physician mortgage: 0% down, no PMI, but slightly higher rate (7% vs 6.5%).
        Assumes 3% annual appreciation, 3% annual rent increase, 7% investment returns on savings difference.
        <strong>Key takeaway:</strong> For residency (3 years), renting is almost always better. For 5+ years, buying starts to make sense.
      </p>
    </div>
  `;
}

function renderComparisonResults(container, result, title) {
  const { base, alt, comparison } = result;
  const resultsDiv = container.querySelector('#scenario-results');

  const betterNW = comparison.netWorthDiff > 0 ? alt.label : base.label;
  const nwDiff = Math.abs(comparison.netWorthDiff);

  resultsDiv.innerHTML = `
    <div class="card mb-4">
      <div class="card-header"><h3>${esc(title)}</h3></div>

      <div class="grid-2 gap-4 mb-4">
        <div class="kpi-card">
          <div class="kpi-label">${esc(base.label)}</div>
          <div class="kpi-value ${base.kpis.endingNetWorth >= 0 ? 'kpi-positive' : 'kpi-negative'}">${formatCurrency(base.kpis.endingNetWorth)}</div>
          <div class="kpi-sub">ending net worth &middot; ${formatPercent(base.kpis.avgSavingsRate)} savings rate</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${esc(alt.label)}</div>
          <div class="kpi-value ${alt.kpis.endingNetWorth >= 0 ? 'kpi-positive' : 'kpi-negative'}">${formatCurrency(alt.kpis.endingNetWorth)}</div>
          <div class="kpi-sub">ending net worth &middot; ${formatPercent(alt.kpis.avgSavingsRate)} savings rate</div>
        </div>
      </div>

      <div class="kpi-card mb-4" style="background: var(--accent-light);">
        <div class="kpi-label">Net Worth Advantage</div>
        <div class="kpi-value kpi-positive">${formatCurrency(nwDiff)} better with ${esc(betterNW)}</div>
        ${comparison.debtFreeDateDiff != null ? `<div class="kpi-sub">Debt-free ${Math.abs(comparison.debtFreeDateDiff)} months ${comparison.debtFreeDateDiff > 0 ? 'sooner' : 'later'} with alternative</div>` : ''}
        ${comparison.totalDebtPaidDiff !== 0 ? `<div class="kpi-sub">${formatCurrency(Math.abs(comparison.totalDebtPaidDiff))} ${comparison.totalDebtPaidDiff > 0 ? 'less' : 'more'} in total interest</div>` : ''}
      </div>

      <div style="position: relative; height: 300px; width: 100%;">
        <canvas id="chart-scenario-compare"></canvas>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h3>Year-by-Year Comparison</h3></div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Year</th>
              <th class="num">${esc(base.label)} Net Worth</th>
              <th class="num">${esc(alt.label)} Net Worth</th>
              <th class="num">Difference</th>
            </tr>
          </thead>
          <tbody>
            ${buildYearlyComparison(base.timeline, alt.timeline)}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Render comparison chart
  const allLabels = base.timeline.map(s => formatMonthLabel(s.month));
  renderLineChart('chart-scenario-compare', {
    labels: allLabels,
    datasets: [
      { label: base.label, data: base.timeline.map(s => Math.round(s.netWorth)), color: '#3b82f6' },
      { label: alt.label, data: alt.timeline.map(s => Math.round(s.netWorth)), color: '#22c55e' },
    ],
    title: 'Net Worth Comparison',
  });
}

function buildYearlyComparison(baseTL, altTL) {
  const baseYears = {};
  const altYears = {};

  for (const snap of baseTL) {
    const year = snap.month.slice(0, 4);
    baseYears[year] = snap.netWorth;
  }
  for (const snap of altTL) {
    const year = snap.month.slice(0, 4);
    altYears[year] = snap.netWorth;
  }

  const allYears = [...new Set([...Object.keys(baseYears), ...Object.keys(altYears)])].sort();
  return allYears.map(year => {
    const baseNW = baseYears[year] || 0;
    const altNW = altYears[year] || 0;
    const diff = altNW - baseNW;
    return `
      <tr>
        <td>${year}</td>
        <td class="num">${formatCurrency(baseNW)}</td>
        <td class="num">${formatCurrency(altNW)}</td>
        <td class="num ${diff >= 0 ? 'positive' : 'negative'}">${diff >= 0 ? '+' : ''}${formatCurrency(diff)}</td>
      </tr>
    `;
  }).join('');
}

function renderNoData(container, message) {
  const resultsDiv = container.querySelector('#scenario-results');
  resultsDiv.innerHTML = `
    <div class="card">
      <div class="empty-state">
        <div class="empty-icon">&#x1F914;</div>
        <p>${message}</p>
      </div>
    </div>
  `;
}
