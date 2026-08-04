const chartInstanceRegistry = {};

function destroyChartInstance(id) {
  if (chartInstanceRegistry[id]) {
    chartInstanceRegistry[id].destroy();
    delete chartInstanceRegistry[id];
  }
}

function renderChartInstance(canvas, config) {
  const existing = chartInstanceRegistry[canvas.id];

  if (existing && existing.config.type === config.type) {
    existing.data = config.data;
    existing.options = config.options;
    existing.update();

    return existing;
  }

  destroyChartInstance(canvas.id);

  const chart = new Chart(canvas, config);
  chartInstanceRegistry[canvas.id] = chart;

  return chart;
}

function roundRect(ctx, x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width / 2, Math.max(height / 2, 0));

  ctx.beginPath();
  ctx.moveTo(x + safeRadius, y);
  ctx.lineTo(x + width - safeRadius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  ctx.lineTo(x + width, y + height - safeRadius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  ctx.lineTo(x + safeRadius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  ctx.lineTo(x, y + safeRadius);
  ctx.quadraticCurveTo(x, y, x + safeRadius, y);
  ctx.closePath();
}

function drawEmptyChartMessage(
  canvas,
  title = "Sin datos para graficar",
  detail = "Registra, importa o simula datos para construir esta vista.",
) {
  destroyChartInstance(canvas.id);

  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 480;
  const height = Number(canvas.getAttribute("height")) || 280;

  canvas.width = width * ratio;
  canvas.height = height * ratio;

  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  ctx.textAlign = "center";

  ctx.fillStyle = "#475569";
  ctx.font = "700 14px Inter, Arial, sans-serif";
  ctx.fillText(title, width / 2, height / 2 - 8);

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, Arial, sans-serif";
  ctx.fillText(detail, width / 2, height / 2 + 16);

  ctx.restore();
}

function createVerticalGradient(ctx, chartArea, colorStops) {
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);

  colorStops.forEach(([offset, color]) => gradient.addColorStop(offset, color));

  return gradient;
}
