// Dashboard panel - KPIs and summary charts
import { getState } from '../state.js';
import { simulate, computeKPIs } from '../engine/simulator.js';
import { renderLineChart, renderBarChart, renderDoughnutChart } from './charts.js';
import { formatCurrency, formatMonthLabel } from './forms.js';

let lastTimeline = null;

export function getLastTimeline() {
  return lastTimeline;
}

export function renderDashboard() {
  const state = getState();
  const container = document.getElementById('panel-dashboard');
  if (!container) return;

  const timeline = simulate(state);
  lastTimeline = timeline;
  const kpis = computeKPIs(timeline, state);

  // Render KPIs
  const kpiSection = container.querySelector('.dashboard-kpis');
  if (kpiSection) {
    const hasDebt = state.debts.length > 0;
    kpiSection.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Net Worth (Now)</div>
        <div class="kpi-value ${kpis.currentNetWorth >= 0 ? 'kpi-positive' : 'kpi-negative'}">${formatCurrency(kpis.currentNetWorth)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Net Worth (End)</div>
        <div class="kpi-value ${kpis.endingNetWorth >= 0 ? 'kpi-positive' : 'kpi-negative'}">${formatCurrency(kpis.endingNetWorth)}</div>
        <div class="kpi-sub">${formatMonthLabel(timeline[timeline.length - 1]?.month)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Avg Monthly Cash Flow</div>
        <div class="kpi-value ${kpis.avgMonthlyCashFlow >= 0 ? 'kpi-positive' : 'kpi-negative'}">${formatCurrency(kpis.avgMonthlyCashFlow)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${hasDebt ? 'Debt-Free Date' : 'Total Debt'}</div>
        <div class="kpi-value ${hasDebt ? (kpis.debtFreeDate ? 'kpi-positive' : 'kpi-warning') : 'kpi-positive'}">
          ${hasDebt ? (kpis.debtFreeDate ? formatMonthLabel(kpis.debtFreeDate) : 'Not in horizon') : formatCurrency(0)}
        </div>
        ${hasDebt && kpis.monthsToDebtFree ? `<div class="kpi-sub">${kpis.monthsToDebtFree} months</div>` : ''}
      </div>
    `;
  }

  // Render charts
  if (timeline.length === 0) {
    const chartArea = container.querySelector('.dashboard-charts');
    if (chartArea) {
      chartArea.innerHTML = `
        <div class="card grid-full">
          <div class="empty-state">
            <div class="empty-icon">&#x1F4CA;</div>
            <p>Add income streams and expenses to see your projections.</p>
          </div>
        </div>
      `;
    }
    return;
  }

  // Sample labels (show every Nth month for readability)
  const step = Math.max(1, Math.floor(timeline.length / 24));
  const labels = timeline.map((s, i) => i % step === 0 ? formatMonthLabel(s.month) : '');
  const allLabels = timeline.map(s => formatMonthLabel(s.month));

  // Net Worth chart
  renderLineChart('chart-networth', {
    labels: allLabels,
    datasets: [
      {
        label: 'Net Worth',
        data: timeline.map(s => Math.round(s.netWorth)),
        fill: true,
        color: timeline[timeline.length - 1].netWorth >= 0 ? '#22c55e' : '#ef4444',
        fillColor: timeline[timeline.length - 1].netWorth >= 0 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
      },
    ],
    title: 'Net Worth',
  });

  // Monthly cash flow chart
  renderLineChart('chart-cashflow', {
    labels: allLabels,
    datasets: [
      { label: 'Net Income', data: timeline.map(s => Math.round(s.netIncome)), color: '#22c55e' },
      { label: 'Expenses', data: timeline.map(s => Math.round(s.totalExpenses)), color: '#ef4444' },
      { label: 'Cash Flow', data: timeline.map(s => Math.round(s.netCashFlow)), color: '#3b82f6' },
    ],
    title: 'Monthly ($)',
  });

  // Debt chart (if applicable)
  if (state.debts.length > 0) {
    const debtChartContainer = document.getElementById('chart-debt')?.parentElement;
    if (debtChartContainer) debtChartContainer.style.display = '';

    renderLineChart('chart-debt', {
      labels: allLabels,
      datasets: [
        { label: 'Total Debt', data: timeline.map(s => Math.round(s.totalDebt)), color: '#ef4444', fill: true, fillColor: 'rgba(239, 68, 68, 0.1)' },
        { label: 'Total Savings', data: timeline.map(s => Math.round(s.totalAccountBalance)), color: '#22c55e' },
      ],
      title: 'Balance ($)',
    });
  } else {
    const debtChartContainer = document.getElementById('chart-debt')?.parentElement;
    if (debtChartContainer) debtChartContainer.style.display = 'none';
  }

  // Expense breakdown doughnut (from first month with expenses)
  const firstWithExpenses = timeline.find(s => s.expenseBreakdown.length > 0);
  if (firstWithExpenses) {
    // Aggregate by category
    const catTotals = {};
    for (const e of firstWithExpenses.expenseBreakdown) {
      const cat = e.category || 'other';
      catTotals[cat] = (catTotals[cat] || 0) + e.amount;
    }
    const catLabels = Object.keys(catTotals);
    const catData = catLabels.map(k => Math.round(catTotals[k]));

    if (catData.length > 0) {
      renderDoughnutChart('chart-expenses-breakdown', {
        labels: catLabels.map(c => c.charAt(0).toUpperCase() + c.slice(1)),
        data: catData,
      });
    }
  }

  // Render monthly table summary (last 3 months + yearly summaries)
  renderSummaryTable(container, timeline);
}

function renderSummaryTable(container, timeline) {
  const tableBody = container.querySelector('.dashboard-table tbody');
  if (!tableBody) return;

  // Show yearly summaries
  const yearly = {};
  for (const snap of timeline) {
    const year = snap.month.slice(0, 4);
    if (!yearly[year]) {
      yearly[year] = { income: 0, expenses: 0, taxes: 0, debtPayments: 0, netCashFlow: 0, endNetWorth: 0 };
    }
    yearly[year].income += snap.grossIncome;
    yearly[year].expenses += snap.totalExpenses;
    yearly[year].taxes += snap.taxes;
    yearly[year].debtPayments += snap.debtPayments;
    yearly[year].netCashFlow += snap.netCashFlow;
    yearly[year].endNetWorth = snap.netWorth;
  }

  tableBody.innerHTML = Object.entries(yearly).map(([year, data]) => `
    <tr>
      <td>${year}</td>
      <td class="num">${formatCurrency(data.income)}</td>
      <td class="num">${formatCurrency(data.taxes)}</td>
      <td class="num">${formatCurrency(data.expenses)}</td>
      <td class="num">${formatCurrency(data.debtPayments)}</td>
      <td class="num ${data.netCashFlow >= 0 ? 'positive' : 'negative'}">${formatCurrency(data.netCashFlow)}</td>
      <td class="num ${data.endNetWorth >= 0 ? 'positive' : 'negative'}">${formatCurrency(data.endNetWorth)}</td>
    </tr>
  `).join('');
}
