function getWaterChartRecords() {
  if (typeof getFilteredIrrigationRecords === "function") {
    return getFilteredIrrigationRecords();
  }

  if (typeof getAllIrrigationRecords === "function") {
    return getAllIrrigationRecords();
  }

  return [];
}

function getWaterChartGroupedEvents(period = selectedIrrigationAggregationPeriod) {
  const records = getWaterChartRecords();

  if (typeof aggregateIrrigationByPeriod === "function") {
    return aggregateIrrigationByPeriod(records, period);
  }

  return [];
}

function getWaterChartPeriodLabel() {
  const value = dom.irrigationPeriodFilter?.value || "all";

  const labels = {
    all: "todo el historial",
    today: "hoy",
    week: "últimos 7 días",
    month: "últimos 30 días",
    year: "último año",
  };

  return labels[value] || "todo el historial";
}

function getWaterChartFilterSummary() {
  const parts = [];

  if (dom.irrigationPlotFilter?.value && dom.irrigationPlotFilter.value !== "all") {
    const selectedOption =
      dom.irrigationPlotFilter.options[dom.irrigationPlotFilter.selectedIndex];
    parts.push(`Parcela: ${selectedOption?.textContent || dom.irrigationPlotFilter.value}`);
  }

  if (dom.irrigationSourceFilter?.value && dom.irrigationSourceFilter.value !== "all") {
    const selectedOption =
      dom.irrigationSourceFilter.options[dom.irrigationSourceFilter.selectedIndex];
    parts.push(`Fuente: ${selectedOption?.textContent || dom.irrigationSourceFilter.value}`);
  }

  if (dom.irrigationDecisionFilter?.value && dom.irrigationDecisionFilter.value !== "all") {
    parts.push(`Decisión: ${dom.irrigationDecisionFilter.value}`);
  }

  parts.push(`Rango: ${getWaterChartPeriodLabel()}`);

  return parts.join(" · ");
}

function calculateWaterChartTotals(records = []) {
  const totalOptimized = records.reduce(
    (sum, record) => sum + Number(record.appliedWaterLiters || 0),
    0,
  );

  const totalConventional = records.reduce(
    (sum, record) => sum + Number(record.conventionalWaterLiters || 0),
    0,
  );

  const totalSaved = records.reduce(
    (sum, record) => sum + Number(record.waterSavedLiters || 0),
    0,
  );

  const totalDuration = records.reduce(
    (sum, record) => sum + Number(record.durationMinutes || 0),
    0,
  );

  const avgIndex = records.length
    ? Math.round(
        records.reduce(
          (sum, record) => sum + Number(record.irrigationIndex || 0),
          0,
        ) / records.length,
      )
    : 0;

  const savedPercent = totalConventional
    ? Math.round((totalSaved / totalConventional) * 100)
    : 0;

  return {
    totalOptimized: Math.round(totalOptimized),
    totalConventional: Math.round(totalConventional),
    totalSaved: Math.round(totalSaved),
    totalDuration: Math.round(totalDuration),
    eventCount: records.length,
    avgIndex,
    savedPercent,
  };
}

const waterChartSummaryPlugin = {
  id: "waterChartSummary",
  afterDraw(chart) {
    const totals = chart.options.plugins?.waterChartSummary?.totals;
    if (!totals || chart.chartArea.right - chart.chartArea.left < 560) return;

    const { ctx, chartArea } = chart;
    const boxWidth = 210;
    const boxHeight = 108;
    const x = chartArea.right - boxWidth;
    const y = chartArea.top + 6;

    ctx.save();

    ctx.fillStyle = "#ffffff";
    roundRect(ctx, x, y, boxWidth, boxHeight, 14);
    ctx.fill();

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, boxWidth, boxHeight, 14);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "800 12px Inter, Arial, sans-serif";
    ctx.fillText("Resumen filtrado", x + 12, y + 20);

    ctx.fillStyle = "#64748b";
    ctx.font = "11px Inter, Arial, sans-serif";
    ctx.fillText(`Eventos: ${totals.eventCount}`, x + 12, y + 40);
    ctx.fillText(`Optimizado: ${formatLiters(totals.totalOptimized)}`, x + 12, y + 58);
    ctx.fillText(`Riego fijo: ${formatLiters(totals.totalConventional)}`, x + 12, y + 76);
    ctx.fillText(
      `Ahorro: ${formatLiters(totals.totalSaved)} · ${totals.savedPercent}%`,
      x + 12,
      y + 94,
    );

    ctx.restore();
  },
};

function drawWaterChart() {
  const canvas = document.getElementById("waterChart");
  if (!canvas) return;

  const period = getValidAggregationPeriod(selectedIrrigationAggregationPeriod, "day");
  const records = getWaterChartRecords();
  const chartEvents = getWaterChartGroupedEvents(period).slice(-36);

  if (!records.length || !chartEvents.length) {
    drawEmptyChartMessage(
      canvas,
      "Sin riegos para analizar",
      "El gráfico se llenará cuando existan eventos de riego dentro de los filtros actuales.",
    );
    return;
  }

  const totals = calculateWaterChartTotals(records);
  const labels = chartEvents.map((item) => item.compactLabel || item.periodLabel || item.period);

  renderChartInstance(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          type: "bar",
          label: "Riego fijo",
          data: chartEvents.map((item) => Number(item.conventionalLiters || 0)),
          backgroundColor: "#f59e0b",
          borderRadius: 6,
          yAxisID: "y",
          order: 3,
        },
        {
          type: "bar",
          label: "Optimizado",
          data: chartEvents.map((item) => Number(item.optimizedLiters || 0)),
          backgroundColor: "#16a34a",
          borderRadius: 6,
          yAxisID: "y",
          order: 2,
        },
        {
          type: "bar",
          label: "Ahorro",
          data: chartEvents.map((item) => Number(item.savedLiters || 0)),
          backgroundColor: "rgba(37, 99, 235, 0.45)",
          borderRadius: 6,
          yAxisID: "y",
          order: 1,
        },
        {
          type: "line",
          label: "Eventos",
          data: chartEvents.map((item) => Number(item.events || 0)),
          borderColor: "#1d4ed8",
          backgroundColor: "#1d4ed8",
          pointBackgroundColor: "#ffffff",
          pointBorderColor: "#1d4ed8",
          pointBorderWidth: 2,
          pointRadius: 3.5,
          borderWidth: 2.5,
          fill: false,
          tension: 0.25,
          yAxisID: "y1",
          order: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      scales: {
        x: {
          ticks: { autoSkip: true, maxRotation: 45, minRotation: 0 },
          grid: { display: false },
        },
        y: {
          position: "left",
          beginAtZero: true,
          ticks: { callback: (value) => formatLiters(value) },
          grid: { color: "rgba(148, 163, 184, 0.22)" },
          title: { display: true, text: "Litros", color: "#64748b" },
        },
        y1: {
          position: "right",
          beginAtZero: true,
          ticks: { precision: 0 },
          grid: { display: false },
          title: { display: true, text: "Eventos", color: "#64748b" },
        },
      },
      plugins: {
        title: {
          display: true,
          text: `Riego fijo vs optimizado · eventos por periodo · ${getAggregationSummaryLabel(period)}`,
          align: "start",
          color: "#0f172a",
          font: { weight: "800", size: 13 },
          padding: { bottom: 2 },
        },
        subtitle: {
          display: true,
          text: getWaterChartFilterSummary(),
          align: "start",
          color: "#64748b",
          font: { size: 12, weight: "400" },
          padding: { bottom: 12 },
        },
        legend: {
          position: "bottom",
          labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8 },
        },
        tooltip: {
          callbacks: {
            label: (context) => {
              if (context.dataset.label === "Eventos") {
                return `Eventos: ${context.formattedValue}`;
              }
              return `${context.dataset.label}: ${formatLiters(context.raw)}`;
            },
          },
        },
        waterChartSummary: { totals },
      },
    },
    plugins: [waterChartSummaryPlugin],
  });
}
