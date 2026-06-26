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
    windSpeedNorm: normalizeEnvironmentSeriesValue(item.windSpeed, 35),
  }));
}

function drawEnvironmentAxisText(ctx, height, padding) {
  ctx.save();

  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";
  ctx.fillText("100", 12, padding.top + 4);
  ctx.fillText("50", 18, padding.top + (height - padding.top - padding.bottom) / 2 + 4);
  ctx.fillText("0", 24, height - padding.bottom);

  ctx.restore();
}

function drawEnvironmentLabels(ctx, data, width, height, padding) {
  const chartWidth = width - padding.left - padding.right;
  const step = data.length > 14 ? Math.ceil(data.length / 8) : 1;

  ctx.save();
  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";

  data.forEach((item, index) => {
    if (index % step !== 0 && index !== data.length - 1) return;

    const x =
      padding.left +
      (chartWidth / Math.max(data.length - 1, 1)) * index;

    ctx.save();
    ctx.translate(x - 8, height - 16);
    ctx.rotate(data.length > 8 ? -0.45 : 0);
    ctx.fillText(item.label || item.compactLabel || item.periodKey, 0, 0);
    ctx.restore();
  });

  ctx.restore();
}

function drawEnvironmentLatestSummary(ctx, data, width) {
  if (width < 620) return;

  const latest = data[data.length - 1];
  if (!latest) return;

  const x = width - 170;
  const y = 50;

  ctx.save();

  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x, y, 140, 86, 12);
  ctx.fill();

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, 140, 86, 12);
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
}

function drawEnvironmentChart() {
  const canvas = document.getElementById("environmentChart");
  if (!canvas) return;

  const { ctx, width, height } = setupCanvas(canvas, 300);
  const plot = getSelectedPlotViewModel ? getSelectedPlotViewModel() : getSelectedPlot();

  if (!plot) {
    drawEmptyChartMessage(
      ctx,
      width,
      height,
      "Sin parcela seleccionada",
      "Agrega o genera parcelas para analizar ambiente."
    );
    return;
  }

  const period = getValidAggregationPeriod(selectedReadingsAggregationPeriod, "day");
  const data = getEnvironmentNormalizedData(
    getEnvironmentChartData(plot, period).slice(-36)
  );

  if (!data.length) {
    drawEmptyChartMessage(
      ctx,
      width,
      height,
      "Sin lecturas ambientales",
      "Cambia el rango, simula, importa o guarda lecturas para analizar el ambiente."
    );
    return;
  }

  const padding = {
    top: 44,
    right: 30,
    bottom: data.length > 10 ? 60 : 48,
    left: 48,
  };

  drawGrid(ctx, width, height, padding);
  drawEnvironmentAxisText(ctx, height, padding);

  ctx.save();

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 13px Inter, Arial, sans-serif";
  ctx.fillText(
    `${plot.name} · ambiente promedio · ${getAggregationSummaryLabel(period)}`,
    padding.left,
    18
  );

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, Arial, sans-serif";
  ctx.fillText(
    `Rango: ${typeof getReadingsRangeLabelFromValue === "function" ? getReadingsRangeLabelFromValue() : "todo el historial"} · escala normalizada`,
    padding.left,
    36
  );

  ctx.restore();

  drawLine(ctx, mapPoints(data, width, height, padding, 0, 100, "radiationNorm"), "#f59e0b", 2.5);
  drawLine(ctx, mapPoints(data, width, height, padding, 0, 100, "airHumidityNorm"), "#2563eb", 2.5);
  drawLine(ctx, mapPoints(data, width, height, padding, 0, 100, "temperatureNorm"), "#dc2626", 2.5);
  drawLine(ctx, mapPoints(data, width, height, padding, 0, 100, "soilTemperatureNorm"), "#16a34a", 2.5);

  drawEnvironmentLabels(ctx, data, width, height, padding);

  drawLegend(
    ctx,
    [
      { label: "Radiación", color: "#f59e0b" },
      { label: "H. ambiente", color: "#2563eb" },
      { label: "Temp.", color: "#dc2626" },
      { label: "Temp. suelo", color: "#16a34a" },
    ],
    padding.left,
    height - 2
  );

  drawEnvironmentLatestSummary(ctx, data, width);
}