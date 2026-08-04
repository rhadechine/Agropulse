function getMoistureChartReadings(plot) {
  if (!plot) return [];

  if (typeof getFilteredReadingsForPlot === "function") {
    return getFilteredReadingsForPlot(plot.id);
  }

  return getReadingsForPlot(plot.id);
}

function getMoistureChartData(plot, period = selectedReadingsAggregationPeriod) {
  if (!plot) return [];

  const readings = getMoistureChartReadings(plot);
  const grouped = aggregateReadingsByPeriod(readings, period);

  return grouped.map((item) => ({
    ...item,
    label: item.compactLabel || item.periodLabel || item.periodKey,
    soilMoisture: item.avgSoil,
  }));
}

function getMoistureChartRangeLabel() {
  if (typeof getReadingsRangeLabelFromValue === "function") {
    return getReadingsRangeLabelFromValue();
  }

  return "todo el historial";
}

function getMoistureChartBounds(plot, data) {
  const values = [
    Number(plot.wiltingPoint),
    Number(plot.criticalMoisture),
    Number(plot.targetMoisture),
    Number(plot.fieldCapacity),
    ...data.map((item) => Number(item.soilMoisture || 0)),
  ].filter((value) => Number.isFinite(value));

  if (!values.length) {
    return {
      minValue: 0,
      maxValue: 100,
    };
  }

  const minValue = Math.max(0, Math.floor(Math.min(...values) - 8));
  const maxValue = Math.min(100, Math.ceil(Math.max(...values) + 8));

  if (maxValue - minValue < 24) {
    return {
      minValue: Math.max(0, minValue - 10),
      maxValue: Math.min(100, maxValue + 10),
    };
  }

  return {
    minValue,
    maxValue,
  };
}

function buildMoistureThresholdDataset(label, value, color, pointCount) {
  return {
    label,
    data: new Array(pointCount).fill(value),
    borderColor: color,
    borderDash: [6, 6],
    borderWidth: 1.5,
    pointRadius: 0,
    fill: false,
    tension: 0,
    order: 0,
  };
}

function drawMoistureChart() {
  const canvas = document.getElementById("moistureChart");
  if (!canvas) return;

  const plot = getSelectedPlotViewModel ? getSelectedPlotViewModel() : getSelectedPlot();

  if (!plot) {
    drawEmptyChartMessage(
      canvas,
      "Sin parcela seleccionada",
      "Agrega o genera parcelas para ver humedad del suelo.",
    );
    return;
  }

  const period = getValidAggregationPeriod(selectedReadingsAggregationPeriod, "day");
  const data = getMoistureChartData(plot, period).slice(-36);

  if (!data.length) {
    drawEmptyChartMessage(
      canvas,
      "Sin lecturas registradas",
      "Cambia el rango, ejecuta una simulación, importa datos o guarda una lectura manual.",
    );
    return;
  }

  const { minValue, maxValue } = getMoistureChartBounds(plot, data);
  const labels = data.map((item) => item.label);

  const thresholds = [
    { label: "Marchitez", value: Number(plot.wiltingPoint), color: "#991b1b" },
    { label: "Crítico", value: Number(plot.criticalMoisture), color: "#dc2626" },
    { label: "Objetivo", value: Number(plot.targetMoisture), color: "#2563eb" },
    { label: "Campo", value: Number(plot.fieldCapacity), color: "#0891b2" },
  ].filter((item) => Number.isFinite(item.value));

  renderChartInstance(canvas, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Humedad prom.",
          data: data.map((item) => Number(item.soilMoisture || 0)),
          borderColor: "#2563eb",
          backgroundColor: (context) => {
            const { chart } = context;
            const { ctx, chartArea } = chart;
            if (!chartArea) return "rgba(37, 99, 235, 0.12)";

            return createVerticalGradient(ctx, chartArea, [
              [0, "rgba(37, 99, 235, 0.22)"],
              [1, "rgba(37, 99, 235, 0.02)"],
            ]);
          },
          borderWidth: 3,
          pointRadius: 3.5,
          pointBackgroundColor: "#ffffff",
          pointBorderColor: "#2563eb",
          pointBorderWidth: 2,
          fill: "origin",
          tension: 0.25,
          order: 1,
        },
        ...thresholds.map((item) =>
          buildMoistureThresholdDataset(item.label, item.value, item.color, data.length),
        ),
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
          min: minValue,
          max: maxValue,
          ticks: { callback: (value) => `${value}%` },
          grid: { color: "rgba(148, 163, 184, 0.22)" },
        },
      },
      plugins: {
        title: {
          display: true,
          text: `${plot.name} · humedad promedio · ${getAggregationSummaryLabel(period)}`,
          align: "start",
          color: "#0f172a",
          font: { weight: "700", size: 13 },
          padding: { bottom: 2 },
        },
        subtitle: {
          display: true,
          text: `Rango: ${getMoistureChartRangeLabel()}`,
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
            label: (context) => `${context.dataset.label}: ${context.formattedValue}%`,
          },
        },
      },
    },
  });
}
