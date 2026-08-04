function getReportIndexStatusColor(status) {
  const colors = {
    Óptimo: "#16a34a",
    Monitoreo: "#2563eb",
    Atención: "#d97706",
    Crítico: "#dc2626",
  };

  return colors[status] || "#64748b";
}

function drawReportWaterChart() {
  const canvas = document.getElementById("reportWaterChart");
  if (!canvas) return;

  const audit = calculateIrrigationAuditSummary();

  if (!audit.totalApplied && !audit.totalConventional) {
    drawEmptyChartMessage(
      canvas,
      "Sin riegos para resumir",
      "El balance de agua aparecerá cuando existan eventos de riego registrados.",
    );
    return;
  }

  renderChartInstance(canvas, {
    type: "bar",
    data: {
      labels: ["Litros aplicados", "Riego fijo estimado", "Ahorro total"],
      datasets: [
        {
          label: "Litros",
          data: [audit.totalApplied, audit.totalConventional, audit.totalSaved],
          backgroundColor: ["#16a34a", "#f59e0b", "#2563eb"],
          borderRadius: 8,
          barPercentage: 0.6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: "y",
      scales: {
        x: {
          beginAtZero: true,
          ticks: { callback: (value) => formatLiters(value) },
          grid: { color: "rgba(148, 163, 184, 0.22)" },
        },
        y: { grid: { display: false } },
      },
      plugins: {
        title: {
          display: true,
          text: "Balance de agua del reporte",
          align: "start",
          color: "#0f172a",
          font: { weight: "700", size: 13 },
          padding: { bottom: 2 },
        },
        subtitle: {
          display: true,
          text: `Ahorro: ${audit.savedPercent ?? 0}% frente al riego fijo`,
          align: "start",
          color: "#64748b",
          font: { size: 12, weight: "400" },
          padding: { bottom: 12 },
        },
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => formatLiters(context.raw),
          },
        },
      },
    },
  });
}

function drawReportPlotIndexChart() {
  const canvas = document.getElementById("reportPlotIndexChart");
  if (!canvas) return;

  const plotViewModels = typeof getPlotViewModels === "function" ? getPlotViewModels() : [];

  if (!plotViewModels.length) {
    drawEmptyChartMessage(
      canvas,
      "Sin parcelas registradas",
      "El índice de riego por parcela aparecerá cuando existan parcelas en el sistema.",
    );
    return;
  }

  const rows = plotViewModels
    .map((plot) => {
      const index = getIrrigationIndex(plot);
      return { name: plot.name, score: index.score, status: index.status };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  renderChartInstance(canvas, {
    type: "bar",
    data: {
      labels: rows.map((row) => row.name),
      datasets: [
        {
          label: "INR",
          data: rows.map((row) => row.score),
          backgroundColor: rows.map((row) => getReportIndexStatusColor(row.status)),
          borderRadius: 8,
          barPercentage: 0.6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: "y",
      scales: {
        x: {
          min: 0,
          max: 100,
          ticks: { callback: (value) => `${value}` },
          grid: { color: "rgba(148, 163, 184, 0.22)" },
        },
        y: { grid: { display: false } },
      },
      plugins: {
        title: {
          display: true,
          text: "Índice de riego (INR) por parcela",
          align: "start",
          color: "#0f172a",
          font: { weight: "700", size: 13 },
          padding: { bottom: 2 },
        },
        subtitle: {
          display: true,
          text: rows.length === 20 ? "Mostrando las 20 parcelas con mayor índice" : "0 a 100 · mayor índice, mayor urgencia de riego",
          align: "start",
          color: "#64748b",
          font: { size: 12, weight: "400" },
          padding: { bottom: 12 },
        },
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => {
              const row = rows[context.dataIndex];
              return `${row.status} · ${row.score}/100`;
            },
          },
        },
      },
    },
  });
}
