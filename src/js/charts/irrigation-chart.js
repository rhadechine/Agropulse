function drawIrrigationChart() {
  const canvas = document.getElementById("irrigationChart");

  if (!canvas) return;

  const { ctx, width, height } = setupCanvas(canvas, 280);
  const period = getValidAggregationPeriod(
    selectedIrrigationAggregationPeriod,
    "day",
  );

  const chartEvents =
    typeof getFilteredIrrigationRecords === "function"
      ? aggregateIrrigationByPeriod(getFilteredIrrigationRecords(), period).slice(-36)
      : getAggregatedIrrigationEvents(period).slice(-36);

  if (!chartEvents.length) {
    drawEmptyChartMessage(
      ctx,
      width,
      height,
      "Sin eventos de riego",
      "Los eventos aparecerán cuando la simulación aplique agua o se importen riegos reales.",
    );
    return;
  }

  drawEmptyChartMessage(
    ctx,
    width,
    height,
    "Gráfico integrado",
    "Los eventos por periodo ahora se muestran dentro del análisis de riego optimizado.",
  );
}