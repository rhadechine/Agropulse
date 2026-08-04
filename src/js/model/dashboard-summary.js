function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function safeAverage(values = [], fallback = 0) {
  const valid = values.map((value) => Number(value)).filter(Number.isFinite);

  if (!valid.length) return fallback;

  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

function getSafeDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value || new Date().toISOString());

  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function getExistingPlotById(plotId) {
  const normalizedId = Number(plotId);

  return (Array.isArray(plots) ? plots : []).find((plot) => Number(plot.id) === normalizedId) || null;
}

function calculateWaterForMinutes(plot, minutes) {
  if (!plot || !minutes) return 0;

  return Math.round(safeNumber(plot.flowLpm) * safeNumber(minutes));
}

function calculateConventionalWater(plot) {
  if (!plot || typeof calculateIrrigationRequirement !== "function") return 0;

  return calculateIrrigationRequirement(plot, {
    decision: "Riego recomendado",
    score: 60,
  }).conventionalLiters;
}

function normalizeReadingForStore(plot, reading = {}, source = "system") {
  const safePlot = plot || getExistingPlotById(reading.plotId);
  const safeDate = getSafeDate(reading.timestamp);
  const plotId = safePlot?.id ?? reading.plotId ?? null;
  const index = safePlot && typeof getIrrigationIndex === "function" ? getIrrigationIndex(safePlot) : null;

  return {
    id: reading.id || `${plotId || "plot"}-${safeDate.getTime()}-${Math.random().toString(16).slice(2)}`,
    plotId,
    plotName: safePlot?.name || reading.plotName || "Parcela sin nombre",
    source: reading.source || source,
    simulationRunId: reading.simulationRunId || simulationState?.runId || null,
    label: reading.label || safeDate.toLocaleDateString("es-CO", { day: "2-digit", month: "short" }),
    timestamp: safeDate.toISOString(),
    hourOfDay: safeDate.getHours(),
    day: safeDate.getDate(),
    weekOfYear: typeof getWeekNumber === "function" ? getWeekNumber(safeDate) : null,
    month: safeDate.getMonth() + 1,
    year: safeDate.getFullYear(),
    simulationHour: reading.simulationHour ?? null,
    soilMoisture: safeNumber(reading.soilMoisture ?? safePlot?.soilMoisture),
    temperature: safeNumber(reading.temperature ?? safePlot?.temperature),
    airHumidity: safeNumber(reading.airHumidity ?? safePlot?.airHumidity),
    soilTemperature: safeNumber(reading.soilTemperature ?? safePlot?.soilTemperature),
    radiation: safeNumber(reading.radiation ?? safePlot?.radiation),
    windSpeed: safeNumber(reading.windSpeed ?? safePlot?.windSpeed),
    irrigationApplied: Boolean(reading.irrigationApplied),
    waterApplied: safeNumber(reading.waterApplied),
    irrigationIndex: reading.irrigationIndex ?? index?.score ?? null,
    decision: reading.decision || index?.decision || null,
  };
}

function dedupeRowsById(rows = []) {
  const seen = new Set();

  return rows.filter((row) => {
    if (!row || !row.id) return false;
    if (seen.has(row.id)) return false;

    seen.add(row.id);
    return true;
  });
}

function appendSensorReading(plot, reading = {}, source = "system") {
  if (!plot) return null;

  const row = normalizeReadingForStore(plot, reading, source);
  const limit = MAX_STORED_READINGS_PER_PLOT * Math.max((Array.isArray(plots) ? plots.length : 0), 1);

  sensorReadings = dedupeRowsById([row, ...(Array.isArray(sensorReadings) ? sensorReadings : [])])
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .slice(-limit);

  plot.history = dedupeRowsById([...(Array.isArray(plot.history) ? plot.history : []), row])
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .slice(-MAX_STORED_READINGS_PER_PLOT);

  syncPlotCurrentStateFromReading(plot, row);

  if (typeof scheduleAppDataStateSave === "function") scheduleAppDataStateSave();

  return row;
}

function seedPlotReadingHistory(plot, rawReadings = [], source = "system") {
  if (!plot || !Array.isArray(rawReadings) || !rawReadings.length) return [];

  const normalized = rawReadings.map((reading) => normalizeReadingForStore(plot, reading, reading.source || source));

  plot.history = normalized.slice(-MAX_STORED_READINGS_PER_PLOT);

  sensorReadings = dedupeRowsById([...(Array.isArray(sensorReadings) ? sensorReadings : []), ...normalized]).sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp),
  );

  syncPlotCurrentStateFromReading(plot, normalized[normalized.length - 1]);

  if (typeof scheduleAppDataStateSave === "function") scheduleAppDataStateSave();

  return normalized;
}

function syncPlotCurrentStateFromReading(plot, reading) {
  if (!plot || !reading) return plot;

  plot.soilMoisture = safeNumber(reading.soilMoisture, plot.soilMoisture);
  plot.temperature = safeNumber(reading.temperature, plot.temperature);
  plot.airHumidity = safeNumber(reading.airHumidity, plot.airHumidity);
  plot.soilTemperature = safeNumber(reading.soilTemperature, plot.soilTemperature);
  plot.radiation = safeNumber(reading.radiation, plot.radiation);
  plot.windSpeed = safeNumber(reading.windSpeed, plot.windSpeed);
  plot.updatedAt = reading.timestamp || new Date().toISOString();

  return plot;
}

function rebuildSensorReadingsFromPlotHistory(source = "legacy") {
  sensorReadings = (Array.isArray(plots) ? plots : []).flatMap((plot) =>
    (Array.isArray(plot.history) ? plot.history : []).map((reading) =>
      normalizeReadingForStore(plot, reading, reading.source || source)
    )
  );

  sensorReadings = dedupeRowsById(sensorReadings)
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  if (typeof scheduleAppDataStateSave === "function") scheduleAppDataStateSave();

  return sensorReadings;
}

function getAllReadings() {
  const plotIds = new Set((Array.isArray(plots) ? plots : []).map((plot) => Number(plot.id)));
  const storedReadings = Array.isArray(sensorReadings) ? sensorReadings : [];

  if (storedReadings.length) {
    return storedReadings
      .map((reading) => {
        const plot = getExistingPlotById(reading.plotId);
        return normalizeReadingForStore(plot, reading, reading.source || "system");
      })
      .filter((reading) => reading.plotId !== null && plotIds.has(Number(reading.plotId)))
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  }

  return (Array.isArray(plots) ? plots : [])
    .flatMap((plot) =>
      (Array.isArray(plot.history) ? plot.history : []).map((reading) =>
        normalizeReadingForStore(plot, reading, reading.source || "legacy")
      )
    )
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

function getReadingsForPlot(plotId) {
  const normalizedId = Number(plotId);

  return getAllReadings().filter((reading) => Number(reading.plotId) === normalizedId);
}

function getLatestReadingForPlot(plotId) {
  const readings = getReadingsForPlot(plotId);

  return readings.length ? readings[readings.length - 1] : null;
}

function getReadingsForSelectedPlot() {
  const selected = getSelectedPlot();

  if (!selected) return [];

  return getReadingsForPlot(selected.id);
}

function getAggregatedReadingsForSelectedPlot(period = selectedReadingsAggregationPeriod) {
  return aggregateReadingsByPeriod(getReadingsForSelectedPlot(), period);
}

function normalizeIrrigationRecord(record = {}) {
  const safeDate = getSafeDate(record.timestamp);
  const plot = getExistingPlotById(record.plotId);

  const appliedWaterLiters = Math.max(0, safeNumber(record.appliedWaterLiters ?? record.volume));
  const rawConventionalWaterLiters = Math.max(
    0,
    safeNumber(record.conventionalWaterLiters ?? record.conventionalLiters)
  );

  const conventionalWaterLiters = Math.max(appliedWaterLiters, rawConventionalWaterLiters);
  const maxPossibleSaved = Math.max(0, conventionalWaterLiters - appliedWaterLiters);
  const rawSaved = safeNumber(record.waterSavedLiters ?? record.saved ?? maxPossibleSaved);
  const waterSavedLiters = Math.min(Math.max(0, rawSaved), maxPossibleSaved);

  return {
    id: record.id || `${record.plotId || "plot"}-${safeDate.getTime()}-${Math.random().toString(16).slice(2)}`,
    plotId: record.plotId ?? plot?.id ?? null,
    plotName: record.plotName || plot?.name || record.plot || "Parcela sin nombre",
    timestamp: safeDate.toISOString(),
    source: record.source || activeDataSourceMode || "system",
    decision: record.decision || record.modelDecision || "Riego registrado",
    modelDecision: record.modelDecision || record.decision || "Riego registrado",
    reason: record.reason || record.note || "Evento de riego generado por el sistema.",
    recommendedWaterLiters: Math.max(0, safeNumber(record.recommendedWaterLiters ?? record.volume)),
    appliedWaterLiters,
    conventionalWaterLiters,
    waterSavedLiters,
    durationMinutes: Math.max(0, safeNumber(record.durationMinutes ?? record.minutes)),
    irrigationIndex: safeNumber(record.irrigationIndex),
    deficitToTargetMm: Math.max(0, safeNumber(record.deficitToTargetMm)),
    netRequiredMm: Math.max(0, safeNumber(record.netRequiredMm)),
    availableWater: safeNumber(record.availableWater),
    soilMoisture: safeNumber(record.soilMoisture ?? plot?.soilMoisture),
    simulationRunId: record.simulationRunId || simulationState?.runId || null,
    createdAt: record.createdAt || safeDate.toISOString(),
  };
}

function getAllIrrigationRecords() {
  const plotIds = new Set((Array.isArray(plots) ? plots : []).map((plot) => Number(plot.id)));

  return (Array.isArray(irrigationRecords) ? irrigationRecords : [])
    .map((record) => normalizeIrrigationRecord(record))
    .filter((record) => record.plotId !== null && plotIds.has(Number(record.plotId)))
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

function getLatestIrrigationForPlot(plotId) {
  const normalizedId = Number(plotId);

  const records = getAllIrrigationRecords()
    .filter((event) => Number(event.plotId) === normalizedId)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return records[0] || null;
}

function getPlotViewModel(plot) {
  if (!plot) return null;

  const latestReading = getLatestReadingForPlot(plot.id);
  const latestIrrigation = getLatestIrrigationForPlot(plot.id);
  const readingsCount = getReadingsForPlot(plot.id).length;

  return {
    ...plot,
    soilMoisture: safeNumber(latestReading?.soilMoisture ?? plot.soilMoisture),
    temperature: safeNumber(latestReading?.temperature ?? plot.temperature),
    airHumidity: safeNumber(latestReading?.airHumidity ?? plot.airHumidity),
    soilTemperature: safeNumber(latestReading?.soilTemperature ?? plot.soilTemperature),
    radiation: safeNumber(latestReading?.radiation ?? plot.radiation),
    windSpeed: safeNumber(latestReading?.windSpeed ?? plot.windSpeed),
    latestReading,
    latestIrrigation,
    readingsCount,
  };
}

function getPlotViewModels() {
  return (Array.isArray(plots) ? plots : []).map(getPlotViewModel).filter(Boolean);
}

function getSelectedPlotViewModel() {
  const selected = getSelectedPlot();

  return selected ? getPlotViewModel(selected) : null;
}

function appendIrrigationRecord(record = {}) {
  const row = normalizeIrrigationRecord(record);

  irrigationRecords = dedupeRowsById([row, ...(Array.isArray(irrigationRecords) ? irrigationRecords : [])])
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 500);

  rebuildIrrigationEventSummary();

  if (typeof scheduleAppDataStateSave === "function") scheduleAppDataStateSave();

  return row;
}

function rebuildIrrigationEventSummary(period = selectedIrrigationAggregationPeriod) {
  const grouped = aggregateIrrigationByPeriod(getAllIrrigationRecords(), period);

  irrigationEvents = grouped.map((item) => ({
    period: item.period,
    periodKey: item.periodKey,
    periodLabel: item.periodLabel,
    compactLabel: item.compactLabel,
    timestamp: item.timestamp,
    events: item.events,
    optimizedLiters: item.optimizedLiters,
    conventionalLiters: item.conventionalLiters,
    savedLiters: item.savedLiters,
    durationMinutes: item.durationMinutes,
    avgIndex: item.avgIndex,
  }));

  return irrigationEvents;
}

function getAggregatedIrrigationEvents(period = selectedIrrigationAggregationPeriod) {
  if (Array.isArray(irrigationRecords) && irrigationRecords.length) {
    return rebuildIrrigationEventSummary(period);
  }

  return Array.isArray(irrigationEvents) ? irrigationEvents : [];
}

function groupReadings(period = selectedReadingsAggregationPeriod) {
  return aggregateReadingsByPeriod(getAllReadings(), period);
}

function calculateIrrigationAuditSummary(records = getAllIrrigationRecords()) {
  const normalizedRecords = records.map((record) => normalizeIrrigationRecord(record));

  const totalApplied = normalizedRecords.reduce((sum, item) => sum + safeNumber(item.appliedWaterLiters), 0);
  const totalConventional = normalizedRecords.reduce((sum, item) => sum + safeNumber(item.conventionalWaterLiters), 0);
  const totalSaved = normalizedRecords.reduce((sum, item) => sum + safeNumber(item.waterSavedLiters), 0);
  const totalDuration = normalizedRecords.reduce((sum, item) => sum + safeNumber(item.durationMinutes), 0);
  const avgIndex = Math.round(safeAverage(normalizedRecords.map((item) => item.irrigationIndex)));

  return {
    eventCount: normalizedRecords.length,
    totalApplied,
    totalConventional,
    totalSaved,
    totalDuration,
    avgIndex,
    savedPercent: totalConventional ? Math.round((totalSaved / totalConventional) * 100) : 0,
  };
}

function calculateDashboardSummary() {
  const plotViewModels = getPlotViewModels();
  const indexes = plotViewModels.map((plot) => getIrrigationIndex(plot));
  const allRecords = getAllIrrigationRecords();
  const aggregatedIrrigationEvents = getAggregatedIrrigationEvents(selectedIrrigationAggregationPeriod);
  const allReadings = getAllReadings();

  const totalConventional = aggregatedIrrigationEvents.reduce(
    (sum, item) => sum + safeNumber(item.conventionalLiters),
    0
  );

  const totalOptimized = aggregatedIrrigationEvents.reduce(
    (sum, item) => sum + safeNumber(item.optimizedLiters),
    0
  );

  const saved = Math.max(0, totalConventional - totalOptimized);
  const savedPercent = totalConventional ? Math.round((saved / totalConventional) * 100) : 0;

  if (!plotViewModels.length) {
    return {
      indexes: [],
      totalPlots: 0,
      totalConventional: 0,
      totalOptimized: 0,
      saved: 0,
      savedPercent: 0,
      avgSoil: 0,
      avgAvailableWater: 0,
      avgTemp: 0,
      avgAir: 0,
      avgEtc: 0,
      avgDeficitMm: 0,
      riskScore: 0,
      urgentCount: 0,
      recommendedCount: 0,
      waitCount: 0,
      activeAlerts: 0,
      sampleCount: allReadings.length,
      manualSampleCount: allReadings.filter((item) => item.source === "manual").length,
      automaticSampleCount: allReadings.filter((item) => item.source === "automatic").length,
      scenarioSampleCount: allReadings.filter((item) => item.source === "scenario" || item.source === "generated").length,
      irrigationCount: allRecords.length,
    };
  }

  return {
    indexes,
    totalPlots: plotViewModels.length,
    totalConventional,
    totalOptimized,
    saved,
    savedPercent,
    avgSoil: Math.round(safeAverage(plotViewModels.map((plot) => plot.soilMoisture))),
    avgAvailableWater: Math.round(safeAverage(indexes.map((item) => item.availableWater))),
    avgTemp: Math.round(safeAverage(plotViewModels.map((plot) => plot.temperature))),
    avgAir: Math.round(safeAverage(plotViewModels.map((plot) => plot.airHumidity))),
    avgEtc: round(safeAverage(indexes.map((item) => item.evapotranspiration)), 1),
    avgDeficitMm: round(safeAverage(indexes.map((item) => item.deficitToTargetMm)), 1),
    riskScore: Math.round(safeAverage(indexes.map((item) => item.score))),
    urgentCount: indexes.filter((item) => item.decision === "Riego urgente").length,
    recommendedCount: indexes.filter((item) => item.decision === "Riego recomendado").length,
    waitCount: indexes.filter((item) => item.decision === "Esperar intervalo").length,
    activeAlerts: indexes.filter((item) => item.status === "Crítico" || item.status === "Atención").length,
    sampleCount: allReadings.length,
    manualSampleCount: allReadings.filter((item) => item.source === "manual").length,
    automaticSampleCount: allReadings.filter((item) => item.source === "automatic").length,
    scenarioSampleCount: allReadings.filter((item) => item.source === "scenario" || item.source === "generated").length,
    irrigationCount: allRecords.length,
  };
}

function getStatusClass(status) {
  if (status === "Crítico") return "status-critico";
  if (status === "Atención") return "status-atencion";
  if (status === "Monitoreo") return "status-monitor";

  return "status-optimo";
}

function getDecisionClass(decision) {
  if (decision === "Riego urgente") return "rec-now";
  if (decision === "Riego recomendado") return "rec-soon";
  if (decision === "Esperar intervalo") return "rec-wait";
  if (decision === "Monitorear") return "rec-monitor";

  return "rec-ok";
}