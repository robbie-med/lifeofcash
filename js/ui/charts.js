// Chart.js wrapper - manages chart instances and theming

const charts = {};

function getChartTheme() {
  const style = getComputedStyle(document.documentElement);
  return {
    gridColor: style.getPropertyValue('--chart-grid').trim(),
    textColor: style.getPropertyValue('--chart-text').trim(),
    line1: style.getPropertyValue('--chart-line-1').trim(),
    line2: style.getPropertyValue('--chart-line-2').trim(),
    line3: style.getPropertyValue('--chart-line-3').trim(),
    line4: style.getPropertyValue('--chart-line-4').trim(),
    line5: style.getPropertyValue('--chart-line-5').trim(),
    fill1: style.getPropertyValue('--chart-fill-1').trim(),
    fill2: style.getPropertyValue('--chart-fill-2').trim(),
  };
}

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#a78bfa', '#06b6d4', '#ec4899', '#84cc16'];

/**
 * Create or update a line chart.
 */
export function renderLineChart(canvasId, { labels, datasets, yFormat = 'currency', title = '' }) {
  const theme = getChartTheme();
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  if (charts[canvasId]) {
    charts[canvasId].destroy();
  }

  const chartDatasets = datasets.map((ds, i) => ({
    label: ds.label,
    data: ds.data,
    borderColor: ds.color || COLORS[i % COLORS.length],
    backgroundColor: ds.fill ? (ds.fillColor || COLORS[i % COLORS.length] + '1a') : 'transparent',
    fill: ds.fill || false,
    borderWidth: 2,
    pointRadius: 0,
    pointHoverRadius: 4,
    tension: 0.2,
    ...ds.chartOptions,
  }));

  charts[canvasId] = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: chartDatasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: datasets.length > 1,
          labels: { color: theme.textColor, usePointStyle: true, pointStyle: 'circle', padding: 16, font: { size: 12 } },
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.9)',
          titleColor: '#f1f5f9',
          bodyColor: '#cbd5e1',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => {
              const val = ctx.parsed.y;
              const formatted = yFormat === 'currency' ? formatCurrencyShort(val) : val.toFixed(1) + '%';
              return `${ctx.dataset.label}: ${formatted}`;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: theme.textColor, maxTicksLimit: 12, font: { size: 11 } },
          grid: { color: theme.gridColor, lineWidth: 0.5 },
        },
        y: {
          ticks: {
            color: theme.textColor,
            font: { size: 11 },
            callback: (v) => yFormat === 'currency' ? formatCurrencyShort(v) : v + '%',
          },
          grid: { color: theme.gridColor, lineWidth: 0.5 },
          title: title ? { display: true, text: title, color: theme.textColor, font: { size: 12 } } : undefined,
        },
      },
    },
  });

  return charts[canvasId];
}

/**
 * Create or update a bar chart.
 */
export function renderBarChart(canvasId, { labels, datasets, stacked = false, yFormat = 'currency' }) {
  const theme = getChartTheme();
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  if (charts[canvasId]) {
    charts[canvasId].destroy();
  }

  const chartDatasets = datasets.map((ds, i) => ({
    label: ds.label,
    data: ds.data,
    backgroundColor: ds.color || COLORS[i % COLORS.length],
    borderRadius: 4,
    maxBarThickness: 40,
    ...ds.chartOptions,
  }));

  charts[canvasId] = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: chartDatasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: datasets.length > 1,
          labels: { color: theme.textColor, usePointStyle: true, pointStyle: 'rectRounded', padding: 16, font: { size: 12 } },
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.9)',
          titleColor: '#f1f5f9',
          bodyColor: '#cbd5e1',
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${formatCurrencyShort(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          stacked,
          ticks: { color: theme.textColor, maxTicksLimit: 12, font: { size: 11 } },
          grid: { display: false },
        },
        y: {
          stacked,
          ticks: {
            color: theme.textColor,
            font: { size: 11 },
            callback: (v) => formatCurrencyShort(v),
          },
          grid: { color: theme.gridColor, lineWidth: 0.5 },
        },
      },
    },
  });

  return charts[canvasId];
}

/**
 * Create or update a doughnut chart.
 */
export function renderDoughnutChart(canvasId, { labels, data, colors }) {
  const theme = getChartTheme();
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  if (charts[canvasId]) {
    charts[canvasId].destroy();
  }

  charts[canvasId] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors || COLORS.slice(0, data.length),
        borderWidth: 0,
        hoverOffset: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: theme.textColor, usePointStyle: true, pointStyle: 'circle', padding: 12, font: { size: 12 } },
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.9)',
          titleColor: '#f1f5f9',
          bodyColor: '#cbd5e1',
          callbacks: {
            label: (ctx) => `${ctx.label}: ${formatCurrencyShort(ctx.parsed)}`,
          },
        },
      },
    },
  });

  return charts[canvasId];
}

/**
 * Destroy all charts (for cleanup).
 */
export function destroyAllCharts() {
  for (const key of Object.keys(charts)) {
    charts[key].destroy();
    delete charts[key];
  }
}

/**
 * Update all chart themes (call after theme toggle).
 */
export function updateChartsTheme() {
  for (const key of Object.keys(charts)) {
    const chart = charts[key];
    const theme = getChartTheme();

    if (chart.options.scales?.x) {
      chart.options.scales.x.ticks.color = theme.textColor;
      if (chart.options.scales.x.grid) chart.options.scales.x.grid.color = theme.gridColor;
    }
    if (chart.options.scales?.y) {
      chart.options.scales.y.ticks.color = theme.textColor;
      if (chart.options.scales.y.grid) chart.options.scales.y.grid.color = theme.gridColor;
    }
    if (chart.options.plugins?.legend?.labels) {
      chart.options.plugins.legend.labels.color = theme.textColor;
    }

    chart.update('none');
  }
}

function formatCurrencyShort(n) {
  if (n == null || isNaN(n)) return '$0';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e6) return sign + '$' + (abs / 1e6).toFixed(1) + 'M';
  if (abs >= 1e3) return sign + '$' + (abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1) + 'k';
  return sign + '$' + abs.toFixed(0);
}
