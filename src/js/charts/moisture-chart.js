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

function getMoistureY(value, minValue, maxValue, padding, chartHeight) {
  const safeValue = Number(value || 0);
  const range = Math.max(maxValue - minValue, 1);

  return (
    padding.top +
    chartHeight -
    ((safeValue - minValue) / range) * chartHeight
  );
}

function drawMoistureThresholdLabel(ctx, x, y, label, value, color) {
  const text = `${label}: ${value}%`;
  const textWidth = ctx.measureText(text).width;
  const boxWidth = textWidth + 14;
  const boxHeight = 22;

  ctx.save();

  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x, y, boxWidth, boxHeight, 9);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, boxWidth, boxHeight, 9);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = "700 11px Inter, Arial, sans-serif";
  ctx.fillText(text, x + 7, y + 15);

  ctx.restore();

  return boxWidth;
}

function drawMoistureThresholdLine(ctx, width, padding, y, label, value, color, index) {
  const sideLeft = index % 2 === 0;
  const labelX = sideLeft ? padding.left + 6 : width - padding.right - 120;
  const labelY = Math.max(padding.top + 2, y - 26);

  ctx.save();

  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.moveTo(padding.left, y);
  ctx.lineTo(width - padding.right, y);
  ctx.stroke();

  ctx.setLineDash([]);

  drawMoistureThresholdLabel(ctx, labelX, labelY, label, value, color);

  ctx.restore();
}

function drawMoisturePointValue(ctx, point, index, width) {
  const text = `${point.value}%`;
  const textWidth = ctx.measureText(text).width;
  const boxWidth = textWidth + 12;
  const boxHeight = 20;
  const offsetY = index % 2 === 0 ? -30 : 12;

  const x = Math.min(Math.max(point.x - boxWidth / 2, 6), width - boxWidth - 6);
  const y = Math.max(26, point.y + offsetY);

  ctx.save();

  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x, y, boxWidth, boxHeight, 8);
  ctx.fill();

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, boxWidth, boxHeight, 8);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 10.5px Inter, Arial, sans-serif";
  ctx.fillText(text, x + 6, y + 14);

  ctx.restore();
}

function drawMoistureLabels(ctx, data, points, height, padding) {
  ctx.save();

  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";

  const step = data.length > 14 ? Math.ceil(data.length / 8) : 1;

  data.forEach((item, index) => {
    if (index % step !== 0 && index !== data.length - 1) return;

    const point = points[index];
    if (!point) return;

    ctx.save();
    ctx.translate(point.x - 8, height - 16);
    ctx.rotate(data.length > 8 ? -0.45 : 0);
    ctx.fillText(item.label || item.compactLabel || item.periodKey, 0, 0);
    ctx.restore();
  });

  ctx.restore();
}

function drawMoistureChart() {
  const canvas = document.getElementById("moistureChart");
  if (!canvas) return;

  const { ctx, width, height } = setupCanvas(canvas, 300);
  const plot = getSelectedPlotViewModel ? getSelectedPlotViewModel() : getSelectedPlot();

  if (!plot) {
    drawEmptyChartMessage(
      ctx,
      width,
      height,
      "Sin parcela seleccionada",
      "Agrega o genera parcelas para ver humedad del suelo."
    );
    return;
  }

  const period = getValidAggregationPeriod(selectedReadingsAggregationPeriod, "day");
  const data = getMoistureChartData(plot, period).slice(-36);

  if (!data.length) {
    drawEmptyChartMessage(
      ctx,
      width,
      height,
      "Sin lecturas registradas",
      "Cambia el rango, ejecuta una simulación, importa datos o guarda una lectura manual."
    );
    return;
  }

  const padding = {
    top: 44,
    right: 30,
    bottom: data.length > 10 ? 60 : 48,
    left: 48,
  };

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const { minValue, maxValue } = getMoistureChartBounds(plot, data);

  const points = data.map((item, index) => {
    const value = Number(item.soilMoisture || 0);
    const x =
      padding.left +
      (chartWidth / Math.max(data.length - 1, 1)) * index;
    const y = getMoistureY(value, minValue, maxValue, padding, chartHeight);

    return {
      x,
      y,
      value,
      label: item.label || item.compactLabel || item.periodKey,
    };
  });

  drawGrid(ctx, width, height, padding);

  ctx.save();

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 13px Inter, Arial, sans-serif";
  ctx.fillText(
    `${plot.name} · humedad promedio · ${getAggregationSummaryLabel(period)}`,
    padding.left,
    18
  );

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, Arial, sans-serif";
  ctx.fillText(
    `Rango: ${getMoistureChartRangeLabel()}`,
    padding.left,
    36
  );

  ctx.restore();

  const thresholds = [
    {
      label: "Marchitez",
      value: plot.wiltingPoint,
      color: "#991b1b",
    },
    {
      label: "Crítico",
      value: plot.criticalMoisture,
      color: "#dc2626",
    },
    {
      label: "Objetivo",
      value: plot.targetMoisture,
      color: "#2563eb",
    },
    {
      label: "Campo",
      value: plot.fieldCapacity,
      color: "#0891b2",
    },
  ];

  thresholds.forEach((item, index) => {
    const value = Number(item.value);
    if (!Number.isFinite(value)) return;

    const y = getMoistureY(value, minValue, maxValue, padding, chartHeight);
    if (y < padding.top || y > padding.top + chartHeight) return;

    drawMoistureThresholdLine(
      ctx,
      width,
      padding,
      y,
      item.label,
      value,
      item.color,
      index
    );
  });

  const gradient = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom);
  gradient.addColorStop(0, "rgba(37, 99, 235, 0.18)");
  gradient.addColorStop(1, "rgba(37, 99, 235, 0.02)");

  ctx.beginPath();
  ctx.moveTo(points[0].x, height - padding.bottom);
  points.forEach((point) => ctx.lineTo(point.x, point.y));
  ctx.lineTo(points[points.length - 1].x, height - padding.bottom);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  drawLine(ctx, points, "#2563eb", 3);

  points.forEach((point) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  ctx.font = "700 10.5px Inter, Arial, sans-serif";

  if (points.length <= 12) {
    points.forEach((point, index) => {
      drawMoisturePointValue(ctx, point, index, width);
    });
  } else {
    drawMoisturePointValue(ctx, points[0], 0, width);
    drawMoisturePointValue(ctx, points[points.length - 1], points.length - 1, width);
  }

  drawMoistureLabels(ctx, data, points, height, padding);

  ctx.save();
  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";
  ctx.fillText(`${maxValue}%`, 10, padding.top + 4);
  ctx.fillText(`${minValue}%`, 10, padding.top + chartHeight);
  ctx.restore();

  drawLegend(
    ctx,
    [
      { label: "Humedad prom.", color: "#2563eb" },
      { label: "Umbrales", color: "#dc2626" },
    ],
    padding.left,
    height - 2
  );
}