function buildReportRows() {
  const parcelRows = plots.map((plot) => {
    const index = getIrrigationIndex(plot);

    return {
      parcela: plot.name,
      cultivo: plot.crop,
      etapa: plot.cropStage,
      tipo_suelo: plot.soilType,
      perfil_ambiental: environmentProfiles[plot.environmentProfile]?.label || plot.environmentProfile,
      zona_referencia: environmentProfiles[plot.environmentProfile]?.zoneReference || "",
      humedad_calibrada_suelo: plot.soilMoisture,
      capacidad_campo: plot.fieldCapacity,
      punto_marchitez: plot.wiltingPoint,
      agua_disponible_porcentaje: index.availableWater,
      agua_disponible_mm: index.currentAvailableWaterMm,
      agua_total_disponible_mm: index.totalAvailableWaterMm,
      deficit_objetivo_mm: index.deficitToTargetMm,
      temperatura_suelo: plot.soilTemperature,
      temperatura_ambiente: plot.temperature,
      humedad_ambiente: plot.airHumidity,
      radiacion: plot.radiation,
      viento: plot.windSpeed,
      humedad_objetivo: plot.targetMoisture,
      humedad_critica: plot.criticalMoisture,
      sensibilidad: plot.sensitivity,
      raiz_cm: plot.rootDepthCm,
      kc: plot.cropCoefficient,
      horas_desde_ultimo_riego: plot.hoursSinceLastIrrigation,
      intervalo_minimo: plot.minimumIrrigationInterval,
      eficiencia: plot.irrigationEfficiency,
      caudal_lpm: plot.flowLpm,
      area_m2: plot.areaM2,
      evapotranspiracion_mm_dia: index.evapotranspiration,
      indice_riego: index.score,
      estado: index.status,
      decision: index.decision,
      lamina_neta_mm: index.netRequiredMm,
      lamina_bruta_mm: index.grossRequiredMm,
      minutos_recomendados: index.recommendedMinutes,
      agua_recomendada_litros: index.recommendedWater,
      agua_convencional_litros: index.conventionalWater,
      ahorro_litros: index.waterSaved,
    };
  });

  const readingsRows = getAllReadings().map((row) => ({
    parcela: row.plotName,
    timestamp: row.timestamp,
    hora_dia: row.hourOfDay,
    semana: row.weekOfYear,
    mes: row.month,
    año: row.year,
    hora_simulada: row.simulationHour,
    humedad_calibrada_suelo: row.soilMoisture,
    temperatura: row.temperature,
    humedad_ambiente: row.airHumidity,
    temperatura_suelo: row.soilTemperature,
    radiacion: row.radiation,
    viento: row.windSpeed,
    riego_aplicado: row.irrigationApplied ? "Sí" : "No",
    agua_aplicada: row.waterApplied || 0,
  }));

  const statisticsRows = groupReadings(selectedReadingsAggregationPeriod).map((item) => ({
    periodo: item.periodKey,
    muestras: item.samples,
    humedad_promedio: item.avgSoil,
    humedad_minima: item.minSoil,
    humedad_maxima: item.maxSoil,
    temperatura_promedio: item.avgTemp,
    humedad_ambiente_promedio: item.avgAir,
    radiacion_promedio: item.avgRadiation,
    viento_promedio: item.avgWind,
    variacion_humedad: item.deltaSoil,
    tendencia: item.trend,
  }));

  const logRows = (irrigationRecords.length ? irrigationRecords : irrigationLog).map((entry) => ({
    parcela: entry.plotName || entry.plot,
    decision: entry.decision,
    nota: entry.reason || entry.note,
    tiempo: entry.timestamp || entry.time,
    volumen_litros: entry.appliedWaterLiters ?? entry.volume,
    recomendado_litros: entry.recommendedWaterLiters ?? entry.volume,
    convencional_litros: entry.conventionalWaterLiters ?? "",
    ahorro_litros: entry.waterSavedLiters ?? entry.saved,
    simulacion_id: entry.simulationRunId || "",
  }));

  const waterRows = getAggregatedIrrigationEvents(selectedIrrigationAggregationPeriod).map((event) => ({
    periodo: event.period,
    eventos: event.events,
    litros_optimizados: event.optimizedLiters,
    litros_convencionales: event.conventionalLiters,
    ahorro_litros: Math.max(0, event.conventionalLiters - event.optimizedLiters),
  }));

  const summary = calculateDashboardSummary();

  const summaryRows = [
    {
      parcelas: summary.totalPlots,
      muestras: summary.sampleCount,
      periodo_analisis: getAggregationPeriodLabel(selectedReadingsAggregationPeriod),
      intervalo_muestra_min: selectedSampleInterval,
      modo_simulacion: getSimulationModeLabel(),
      perfil_simulacion: environmentProfiles[selectedEnvironmentProfile]?.label,
      indice_promedio: summary.riskScore,
      agua_convencional_litros: summary.totalConventional,
      agua_optimizada_litros: summary.totalOptimized,
      ahorro_litros: summary.saved,
      ahorro_porcentaje: summary.savedPercent,
      alertas_activas: summary.activeAlerts,
      fuente_datos: dataSource,
      progreso_simulacion: `${simulationState.step}/${getSimulationTotalSteps()}`,
    },
  ];

  const simulationRunRows = typeof getSimulationRunsForExport === "function"
    ? getSimulationRunsForExport()
    : [];

  return {
    resumen: summaryRows,
    parcelas: parcelRows,
    lecturas: readingsRows,
    estadisticas: statisticsRows,
    historial_riego: logRows,
    consumo: waterRows,
    ejecuciones_simulacion: simulationRunRows,
  };
}

function downloadReport() {
  downloadWorkbook("reporte_riego_inteligente.xlsx", buildReportRows());
}
