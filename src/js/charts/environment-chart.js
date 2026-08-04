function getEnvironmentChartReadings(plot) {
  if (!plot) return [];

  if (typeof getFilteredReadingsForPlot === "function") {
    return getFilteredReadingsForPlot(plot.id);
  }

  return getReadingsForPlot(plot.id);
}

function getEnvironmentChartData(plot, period = selectedReadingsAggregationPeriod) {
  if (!plot) return [];

  const readings = getEnvironmentChartReadings(plot);
  const groups = groupRowsByPeriod(readings, period, "timestamp");

  return groups.map((group) => {
    const rows = group.rows;

    return {
      period: group.periodKey,
      periodKey: group.periodKey,
      periodLabel: group.periodLabel,
      compactLabel: group.compactLabel,
      label: group.compactLabel || group.periodLabel || group.periodKey,
      timestamp: group.timestamp,
      samples: rows.length,
      radiation: round(averageNumericValues(rows, "radiation"), 1),
      airHumidity: round(averageNumericValues(rows, "airHumidity"), 1),
      temperature: round(averageNumericValues(rows, "temperature"), 1),
      soilTemperature: round(averageNumericValues(rows, "soilTemperature"), 1),
      windSpeed: round(averageNumericValues(rows, "windSpeed"), 1),
    };
  });
}

function normalizeEnvironmentSeriesValue(value, max = 100) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return 0;

  return Math.max(0, Math.min(100, (numeric / max) * 100));
}

function getEnvironmentNormalizedData(data) {
  return data.map((item) => ({
    ...item,
    radiationNorm: normalizeEnvironmentSeriesValue(item.radiation, 100),
    airHumidityNorm: normalizeEnvironmentSeriesValue(item.airHumidity, 100),
    temperatureNorm: normalizeEnvironmentSeriesValue(item.temperature, 45),
    soilTemperatureNorm: normalizeEnvironmentSeriesValue(item.soilTemperature, 45),
  }));
}

const environmentLatestSummaryPlugin = {
  id: "environmentLatestSummary",
  afterDraw(chart) {
    const latest = chart.options.plugins?.environmentLatestSummary?.latest;
    if (!latest || chart.chartArea.right - chart.chartArea.left < 560) return;

    const { ctx, chartArea } = chart;
    const boxWidth = 140;
    const boxHeight = 86;
    const x = chartArea.right - boxWidth;
    const y = chartArea.top + 6;

    ctx.save();

    ctx.fillStyle = "#ffffff";
    roundRect(ctx, x, y, boxWidth, boxHeight, 12);
    ctx.fill();

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, boxWidth, boxHeight, 12);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "700 11px Inter, Arial, sans-serif";
    ctx.fillText("Último periodo", x + 10, y + 18);

    ctx.fillStyle = "#64748b";
    ctx.font = "10.5px Inter, Arial, sans-serif";
    ctx.fillText(`Temp: ${latest.temperature}°C`, x + 10, y + 36);
    ctx.fillText(`HR: ${latest.airHumidity}%`, x + 10, y + 52);
    ctx.fillText(`Rad: ${latest.radiation}/100`, x + 10, y + 68);
    ctx.fillText(`Suelo: ${latest.soilTemperature}°C`, x + 10, y + 84);

    ctx.restore();
  },
};

function drawEnvironmentChart() {
  const canvas = document.getElementById("environmentChart");
  if (!canvas) return;

  const plot = getSelectedPlotViewModel ? getSelectedPlotViewModel() : getSelectedPlot();

  if (!plot) {
    drawEmptyChartMessage(
      canvas,
      "Sin parcela seleccionada",
      "Agrega o genera parcelas para analizar ambiente.",
    );
    return;
  }

  const period = getValidAggregationPeriod(selectedReadingsAggregationPeriod, "day");
  const data = getEnvironmentNormalizedData(
    getEnvironmentChartData(plot, period).slice(-36),
  );

  if (!data.length) {
    drawEmptyChartMessage(
      canvas,
      "Sin lecturas ambientales",
      "Cambia el rango, simula, importa o guarda lecturas para analizar el ambiente.",
    );
    return;
  }

  const labels = data.map((item) => item.label);
  const rangeLabel =
    typeof getReadingsRangeLabelFromValue === "function"
      ? getReadingsRangeLabelFromValue()
      : "todo el historial";

  const series = [
    { key: "radiationNorm", label: "Radiación", color: "#f59e0b" },
    { key: "airHumidityNorm", label: "H. ambiente", color: "#2563eb" },
    { key: "temperatureNorm", label: "Temp.", color: "#dc2626" },
    { key: "soilTemperatureNorm", label: "Temp. suelo", color: "#16a34a" },
  ];

  renderChartInstance(canvas, {
    type: "line",
    data: {
      labels,
      datasets: series.map((item) => ({
        label: item.label,
        data: data.map((row) => row[item.key]),
        borderColor: item.color,
        pointRadius: 2,
        pointBackgroundColor: item.color,
        borderWidth: 2.5,
        fill: false,
        tension: 0.2,
      })),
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
          min: 0,
          max: 100,
          ticks: { callback: (value) => value },
          grid: { color: "rgba(148, 163, 184, 0.22)" },
        },
      },
      plugins: {
        title: {
          display: true,
          text: `${plot.name} · ambiente promedio · ${getAggregationSummaryLabel(period)}`,
          align: "start",
          color: "#0f172a",
          font: { weight: "700", size: 13 },
          padding: { bottom: 2 },
        },
        subtitle: {
          display: true,
          text: `Rango: ${rangeLabel} · escala normalizada`,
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
              const row = data[context.dataIndex];
              const rawKeys = {
                Radiación: `${row.radiation}/100`,
                "H. ambiente": `${row.airHumidity}%`,
                "Temp.": `${row.temperature}°C`,
                "Temp. suelo": `${row.soilTemperature}°C`,
              };
              return `${context.dataset.label}: ${rawKeys[context.dataset.label]}`;
            },
          },
        },
        environmentLatestSummary: {
          latest: data[data.length - 1],
        },
      },
    },
    plugins: [environmentLatestSummaryPlugin],
  });
}
