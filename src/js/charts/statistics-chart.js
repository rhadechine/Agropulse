function drawStatisticsChart() {
  const canvas = document.getElementById("statisticsChart");

  if (!canvas) return;

  const { ctx, width, height } = setupCanvas(canvas, 280);

  drawEmptyChartMessage(
    ctx,
    width,
    height,
    "Gráfico retirado",
    "El promedio por periodo fue reemplazado por la línea de tiempo y el resumen estadístico."
  );
}