function setupCanvas(canvas, height = 280) {
  const ctx = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 480;

  canvas.width = width * ratio;
  canvas.height = height * ratio;

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  return { ctx, width, height };
}

function drawGrid(ctx, width, height, padding) {
  const chartHeight = height - padding.top - padding.bottom;

  ctx.save();

  ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (chartHeight / 4) * i;

    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
  }

  ctx.restore();
}

function drawLine(ctx, points, color, width = 3) {
  if (!points.length) return;

  ctx.save();

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  points.forEach((point) => ctx.lineTo(point.x, point.y));

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  points.forEach((point) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });

  ctx.restore();
}

function mapPoints(data, width, height, padding, minValue, maxValue, valueKey) {
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const safeMin = Number.isFinite(Number(minValue)) ? Number(minValue) : 0;
  const safeMax = Number.isFinite(Number(maxValue)) ? Number(maxValue) : 100;
  const range = Math.max(safeMax - safeMin, 1);

  return data.map((item, index) => {
    const rawValue = Number(item[valueKey]);
    const safeValue = Number.isFinite(rawValue) ? rawValue : 0;
    const x =
      padding.left +
      (chartWidth / Math.max(data.length - 1, 1)) * index;
    const y =
      padding.top +
      chartHeight -
      ((safeValue - safeMin) / range) * chartHeight;

    return {
      x,
      y,
      value: safeValue,
      label: item.label || item.periodKey,
    };
  });
}

function drawLegend(ctx, items, x, y) {
  let offsetX = x;

  ctx.save();

  items.forEach((item) => {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(offsetX, y - 4, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#64748b";
    ctx.font = "12px Inter, Arial, sans-serif";
    ctx.fillText(item.label, offsetX + 8, y);

    offsetX += item.label.length * 7 + 38;
  });

  ctx.restore();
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
  ctx,
  width,
  height,
  title = "Sin datos para graficar",
  detail = "Registra, importa o simula datos para construir esta vista.",
) {
  ctx.save();

  ctx.fillStyle = "#475569";
  ctx.font = "700 14px Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title, width / 2, height / 2 - 8);

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, Arial, sans-serif";
  ctx.fillText(detail, width / 2, height / 2 + 16);

  ctx.textAlign = "left";

  ctx.restore();
}