function drawVisibleCharts() {
  if (currentSection === "readings") {
    drawMoistureChart();
    drawEnvironmentChart();
  }

  if (currentSection === "irrigation") {
    drawWaterChart();
  }

  if (currentSection === "reports") {
    drawReportWaterChart();
    drawReportPlotIndexChart();
  }
}