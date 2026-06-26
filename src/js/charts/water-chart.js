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

function drawWaterChartSummaryBox(ctx, totals, width, padding) {
  if (width < 620) return;

  const boxWidth = 250;
  const boxHeight = 118;
  const x = width - padding.right - boxWidth;
  const y = 48;

  ctx.save();

  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x, y, boxWidth, boxHeight, 16);
  ctx.fill();

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, boxWidth, boxHeight, 16);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "800 12px Inter, Arial, sans-serif";
  ctx.fillText("Resumen filtrado", x + 14, y + 22);

  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";
  ctx.fillText(`Eventos: ${totals.eventCount}`, x + 14, y + 44);
  ctx.fillText(`Optimizado: ${formatLiters(totals.totalOptimized)}`, x + 14, y + 62);
  ctx.fillText(`Riego fijo: ${formatLiters(totals.totalConventional)}`, x + 14, y + 80);
  ctx.fillText(`Ahorro: ${formatLiters(totals.totalSaved)} · ${totals.savedPercent}%`, x + 14, y + 98);
  ctx.fillText(`INR prom.: ${totals.avgIndex}/100 · ${totals.totalDuration} min`, x + 14, y + 116);

  ctx.restore();
}

function drawWaterChartAxisLabels(ctx, height, padding, maxLiters) {
  ctx.save();

  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";
  ctx.fillText(formatLiters(maxLiters), 8, padding.top + 4);
  ctx.fillText(formatLiters(Math.round(maxLiters / 2)), 8, padding.top + (height - padding.top - padding.bottom) / 2 + 4);
  ctx.fillText("0 L", 20, height - padding.bottom);

  ctx.restore();
}

function drawWaterChartLabels(ctx, items, points, height) {
  const step = items.length > 14 ? Math.ceil(items.length / 8) : 1;

  ctx.save();

  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";

  items.forEach((item, index) => {
    if (index % step !== 0 && index !== items.length - 1) return;

    const point = points[index];
    if (!point) return;

    ctx.save();
    ctx.translate(point.x - 8, height - 16);
    ctx.rotate(items.length > 8 ? -0.45 : 0);
    ctx.fillText(item.compactLabel || item.periodLabel || item.period, 0, 0);
    ctx.restore();
  });

  ctx.restore();
}

function drawWaterChartEventLine(ctx, chartEvents, width, height, padding) {
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxEvents = Math.max(
    ...chartEvents.map((item) => Number(item.events || 0)),
    1,
  );

  const points = chartEvents.map((item, index) => {
    const events = Number(item.events || 0);
    const x =
      padding.left +
      (chartWidth / Math.max(chartEvents.length - 1, 1)) * index;
    const y =
      padding.top +
      chartHeight -
      (events / maxEvents) * chartHeight;

    return {
      x,
      y,
      value: events,
      label: item.compactLabel || item.periodLabel || item.period,
    };
  });

  if (!points.length) return points;

  drawLine(ctx, points, "#2563eb", 2.5);

  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 10.5px Inter, Arial, sans-serif";

  points.forEach((point, index) => {
    if (
      chartEvents.length > 12 &&
      index !== 0 &&
      index !== points.length - 1
    ) {
      return;
    }

    const text = `${point.value}`;
    const textWidth = ctx.measureText(text).width;
    const boxWidth = textWidth + 12;
    const boxHeight = 20;
    const x = Math.min(Math.max(point.x - boxWidth / 2, 6), width - boxWidth - 6);
    const y = Math.max(padding.top + 4, point.y - 28);

    ctx.fillStyle = "#ffffff";
    roundRect(ctx, x, y, boxWidth, boxHeight, 8);
    ctx.fill();

    ctx.strokeStyle = "#bfdbfe";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, boxWidth, boxHeight, 8);
    ctx.stroke();

    ctx.fillStyle = "#1d4ed8";
    ctx.fillText(text, x + 6, y + 14);
  });

  ctx.restore();

  return points;
}

function drawWaterChartBars(ctx, chartEvents, width, height, padding, maxLiters) {
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const groupWidth = chartWidth / Math.max(chartEvents.length, 1);
  const barWidth = Math.max(8, Math.min(20, groupWidth / 4));

  chartEvents.forEach((item, index) => {
    const centerX = padding.left + index * groupWidth + groupWidth / 2;
    const conventionalLiters = Number(item.conventionalLiters || 0);
    const optimizedLiters = Number(item.optimizedLiters || 0);
    const savedLiters = Number(item.savedLiters || 0);

    const conventionalHeight = (conventionalLiters / maxLiters) * chartHeight;
    const optimizedHeight = (optimizedLiters / maxLiters) * chartHeight;
    const savedHeight = (savedLiters / maxLiters) * chartHeight;

    const conventionalY = padding.top + chartHeight - conventionalHeight;
    const optimizedY = padding.top + chartHeight - optimizedHeight;
    const savedY = padding.top + chartHeight - savedHeight;

    ctx.fillStyle = "#f59e0b";
    roundRect(
      ctx,
      centerX - barWidth - 4,
      conventionalY,
      barWidth,
      conventionalHeight,
      8,
    );
    ctx.fill();

    ctx.fillStyle = "#16a34a";
    roundRect(
      ctx,
      centerX,
      optimizedY,
      barWidth,
      optimizedHeight,
      8,
    );
    ctx.fill();

    ctx.fillStyle = "rgba(37, 99, 235, 0.45)";
    roundRect(
      ctx,
      centerX + barWidth + 4,
      savedY,
      barWidth,
      savedHeight,
      8,
    );
    ctx.fill();
  });
}

function drawWaterChart() {
  const canvas = document.getElementById("waterChart");
  if (!canvas) return;

  const { ctx, width, height } = setupCanvas(canvas, 320);
  const period = getValidAggregationPeriod(selectedIrrigationAggregationPeriod, "day");
  const records = getWaterChartRecords();
  const chartEvents = getWaterChartGroupedEvents(period).slice(-36);

  const padding = {
    top: 52,
    right: width >= 720 ? 32 : 24,
    bottom: chartEvents.length > 10 ? 64 : 52,
    left: 58,
  };

  const chartHeight = height - padding.top - padding.bottom;

  if (!records.length || !chartEvents.length) {
    drawEmptyChartMessage(
      ctx,
      width,
      height,
      "Sin riegos para analizar",
      "El gráfico se llenará cuando existan eventos de riego dentro de los filtros actuales.",
    );
    return;
  }

  const totals = calculateWaterChartTotals(records);

  const maxLiters = Math.max(
    ...chartEvents.flatMap((item) => [
      Number(item.conventionalLiters || 0),
      Number(item.optimizedLiters || 0),
      Number(item.savedLiters || 0),
    ]),
    1000,
  );

  drawGrid(ctx, width, height, padding);
  drawWaterChartAxisLabels(ctx, height, padding, maxLiters);

  ctx.save();

  ctx.fillStyle = "#0f172a";
  ctx.font = "800 13px Inter, Arial, sans-serif";
  ctx.fillText(
    `Riego fijo vs optimizado · eventos por periodo · ${getAggregationSummaryLabel(period)}`,
    padding.left,
    20,
  );

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Inter, Arial, sans-serif";
  ctx.fillText(getWaterChartFilterSummary(), padding.left, 38);

  ctx.restore();

  drawWaterChartBars(ctx, chartEvents, width, height, padding, maxLiters);
  const eventPoints = drawWaterChartEventLine(
    ctx,
    chartEvents,
    width,
    height,
    padding,
  );

  drawWaterChartLabels(ctx, chartEvents, eventPoints, height);
  drawWaterChartSummaryBox(ctx, totals, width, padding);

  drawLegend(
    ctx,
    [
      { label: "Riego fijo", color: "#f59e0b" },
      { label: "Optimizado", color: "#16a34a" },
      { label: "Ahorro", color: "#2563eb" },
      { label: "Eventos", color: "#1d4ed8" },
    ],
    padding.left,
    height - 4,
  );

  ctx.save();
  ctx.fillStyle = "#64748b";
  ctx.font = "11px Inter, Arial, sans-serif";
  ctx.fillText("Litros", 10, padding.top + chartHeight / 2);
  ctx.fillText("La línea azul representa número de eventos por periodo.", padding.left, height - 22);
  ctx.restore();
}