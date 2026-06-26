function getSelectedPlot() {
  if (!Array.isArray(plots) || !plots.length) {
    selectedPlotId = null;
    return null;
  }

  const selected = plots.find((item) => Number(item.id) === Number(selectedPlotId));

  if (selected) return selected;

  selectedPlotId = plots[0].id;
  return plots[0];
}

function getSimulationStepHours() {
  return getSimulationSimulatedStepMinutes() / 60;
}

function getCurrentSimulationDate() {
  const base = simulationState.simulatedStartedAt
    ? new Date(simulationState.simulatedStartedAt)
    : new Date();

  base.setMinutes(base.getMinutes() + simulationState.step * getSimulationSimulatedStepMinutes());

  return base;
}

function getSimulationTimeLabel() {
  const simulatedHours = simulationState.step * getSimulationStepHours();

  if (simulatedHours < 1) {
    return `${Math.round(simulatedHours * 60)} min simulados`;
  }

  if (simulatedHours >= 24) {
    return `${round(simulatedHours / 24, 1)} días simulados`;
  }

  return `${round(simulatedHours, 1)} h simuladas`;
}

function getSimulationPlanDescription(presetKey = selectedSimulationPreset) {
  const preset = simulationModePresets[presetKey] || simulationModePresets.demo12h;
  return `${preset.label}: ${preset.description}`;
}

function syncSimulationPlanControls() {
  if (dom.simulationPlanSelect) {
    dom.simulationPlanSelect.value = simulationModePresets[selectedSimulationPreset]
      ? selectedSimulationPreset
      : "demo12h";
  }

  if (dom.simulationPlanDescription) {
    dom.simulationPlanDescription.textContent = getSimulationPlanDescription(
      dom.simulationPlanSelect?.value || selectedSimulationPreset
    );
  }
}

function getSimulationSeasonFactor(date = getCurrentSimulationDate()) {
  const safeDate = date instanceof Date ? date : new Date(date);
  const dayOfYear = Math.floor((safeDate - new Date(safeDate.getFullYear(), 0, 0)) / 86400000);
  return Math.sin(((dayOfYear - 30) / 365) * Math.PI * 2);
}

function getSimulationDayFactor(date = getCurrentSimulationDate()) {
  const hour = date.getHours() + date.getMinutes() / 60;
  return Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
}

function pickProfileValue(range, bias = 0.5, jitterRatio = 0.12) {
  const [min, max] = range;
  const span = Math.max(0, max - min);
  return min + span * clamp(bias, 0, 1) + randomBetween(-span * jitterRatio, span * jitterRatio);
}


function setActiveSection(sectionName) {
  currentSection = sectionName;

  dom.navItems.forEach((item) => {
    item.classList.toggle("active", item.dataset.section === sectionName);
  });

  dom.pageSections.forEach((section) => {
    section.classList.toggle("active", section.id === `section-${sectionName}`);
  });

  if (dom.pageTitle && pageMeta[sectionName]) {
    dom.pageTitle.textContent = pageMeta[sectionName].title;
  }

  if (dom.pageDescription && pageMeta[sectionName]) {
    dom.pageDescription.textContent = pageMeta[sectionName].description;
  }

  renderAll();
}

function openSimulationModal() {
  if (!plots.length) {
    showToast("No hay parcelas para simular. Agrega una parcela, importa datos o crea parcelas sorteadas.");

    if (typeof openPlotRegistrationModal === "function") {
      openPlotRegistrationModal();
    } else if (typeof openDataQuickAccessPanel === "function") {
      openDataQuickAccessPanel();
    }

    return;
  }

  syncSimulationPlanControls();
  dom.simulationModal.hidden = false;
  dom.simulationPlanSelect?.focus();
}

function closeSimulationModal() {
  if (dom.simulationModal) {
    dom.simulationModal.hidden = true;
  }
}

function getSimulationProgressText() {
  if (simulationState.running) {
    return `${simulationState.step}/${getSimulationTotalSteps()} muestras · ${getSimulationTimeLabel()}`;
  }

  if (simulationState.paused) {
    return `Pausada · ${simulationState.step}/${getSimulationTotalSteps()} muestras · ${getSimulationTimeLabel()}`;
  }

  if (simulationState.step >= getSimulationTotalSteps()) {
    return `Completada · ${getSimulationTimeLabel()}`;
  }

  if (simulationState.step > 0) {
    return `${simulationState.step}/${getSimulationTotalSteps()} muestras · ${getSimulationTimeLabel()}`;
  }

  return "Sin iniciar";
}

function updateSimulationButtonState() {
  if (dom.simulationButton) {
    if (simulationState.running || simulationState.paused) {
      dom.simulationButton.textContent = "Detener simulación";
      dom.simulationButton.classList.add("danger-mode");
    } else {
      dom.simulationButton.textContent = "Iniciar simulación";
      dom.simulationButton.classList.remove("danger-mode");
    }
  }

  if (dom.pauseSimulationButton) {
    const active = simulationState.running || simulationState.paused;
    dom.pauseSimulationButton.hidden = !active;
    dom.pauseSimulationButton.disabled = !active;
    dom.pauseSimulationButton.textContent = simulationState.paused ? "Reanudar" : "Pausar";
  }
}

function startSimulation() {
  if (!plots.length) {
    closeSimulationModal();
    showToast("No hay parcelas para simular. Agrega, importa o genera parcelas primero.");
    return;
  }

  if (dom.simulationPlanSelect && simulationModePresets[dom.simulationPlanSelect.value]) {
    selectedSimulationPreset = dom.simulationPlanSelect.value;
    if (dom.simulationModeSelect) dom.simulationModeSelect.value = selectedSimulationPreset;
  }

  ensureSelectedPlotId?.();
  closeSimulationModal();

  if (simulationTimer) {
    window.clearInterval(simulationTimer);
  }

  const startedAt = Date.now();

  simulationState.running = true;
  simulationState.paused = false;
  simulationState.pausedAt = null;
  simulationState.step = 0;
  simulationState.startedAt = startedAt;
  simulationState.endsAt = startedAt + getSimulationTotalSteps() * getSimulationRealIntervalMs();
  simulationState.stoppedAt = null;
  simulationState.runId = `run-${startedAt}-${Math.random().toString(16).slice(2)}`;
  simulationState.simulatedStartedAt = new Date().toISOString();

  automaticRunSnapshot = getSummarySnapshot("Antes de simulación automática");

  setActiveDataSourceMode(
    "automatic",
    `Simulación activa · ${getSimulationModeLabel()} · ${environmentProfiles[selectedEnvironmentProfile].label}`
  );

  clearSimulationNotifications();
  updateSimulationButtonState();
  startSimulationCountdown();

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  showToast(`Simulación iniciada: ${getSimulationModeLabel()}.`);

  emitSimulationNotification({
    type: "analysis",
    title: "Simulación automática iniciada",
    message: `Escala seleccionada: ${getSimulationModeLabel()}. El sistema variará clima, humedad y decisiones de riego durante la ejecución.`,
    meta: `${getSimulationTotalSteps()} muestras · ${getSimulationCountdownLabel()} restantes`,
    timeout: 6500,
  });

  simulationTimer = window.setInterval(runSimulationStep, getSimulationRealIntervalMs());
}

function stopSimulation(options = {}) {
  const { completed = false, silent = false } = options;

  if (simulationTimer) {
    window.clearInterval(simulationTimer);
    simulationTimer = null;
  }

  const wasActive = Boolean(simulationState.running || simulationState.paused);

  simulationState.running = false;
  simulationState.paused = false;
  simulationState.pausedAt = null;
  simulationState.stoppedAt = Date.now();

  if (completed) {
    simulationState.step = getSimulationTotalSteps();
    simulationState.endsAt = simulationState.stoppedAt;
    setActiveDataSourceMode("automatic", "Simulación completada");
  } else if (wasActive) {
    simulationState.endsAt = null;
    setActiveDataSourceMode("automatic", "Simulación detenida por el usuario");
  } else {
    simulationState.endsAt = null;
  }

  if (wasActive) {
    const afterSnapshot = getSummarySnapshot(
      completed ? "Después de simulación automática completada" : "Después de simulación automática detenida"
    );

    recordSimulationRun(
      "Simulación automática",
      completed ? "Ciclo automático completado" : "Ciclo automático detenido",
      automaticRunSnapshot,
      afterSnapshot,
      `${simulationState.step}/${getSimulationTotalSteps()} muestras ejecutadas.`
    );

    automaticRunSnapshot = null;
  }

  updateSimulationButtonState();
  stopSimulationCountdown();

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  if (!silent && wasActive && !completed) {
    showToast("Simulación detenida.");

    emitSimulationNotification({
      type: "info",
      title: "Simulación detenida",
      message: "El usuario detuvo la simulación automática antes de completar el ciclo.",
      meta: `${simulationState.step}/${getSimulationTotalSteps()} muestras · ${getSimulationCountdownLabel()} restantes`,
      timeout: 6500,
    });
  }

  if (!silent && completed) {
    const summary = calculateDashboardSummary();
    showToast(`Simulación completada. Ahorro estimado: ${formatLiters(summary.saved)}.`);

    emitSimulationNotification({
      type: "success",
      title: "Simulación completada",
      message: `El sistema finalizó el ciclo automático. Ahorro estimado acumulado: ${formatLiters(summary.saved)}.`,
      meta: `${getSimulationTotalSteps()}/${getSimulationTotalSteps()} muestras · 00:00 restantes`,
      timeout: 9000,
    });
  }
}

function pauseSimulation() {
  if (!simulationState.running) return;

  if (simulationTimer) {
    window.clearInterval(simulationTimer);
    simulationTimer = null;
  }

  simulationState.running = false;
  simulationState.paused = true;
  simulationState.pausedAt = Date.now();
  simulationState.endsAt = null;

  updateSimulationButtonState();
  stopSimulationCountdown();
  renderSimulationTimer();
  scheduleAppDataStateSave?.();

  showToast("Simulación pausada. Puedes reanudarla sin perder el avance.");
  emitSimulationNotification({
    type: "info",
    title: "Simulación pausada",
    message: "La simulación quedó en pausa y conserva las muestras generadas hasta el momento.",
    meta: `${simulationState.step}/${getSimulationTotalSteps()} muestras`,
  });
}

function resumeSimulation() {
  if (!simulationState.paused || simulationState.step >= getSimulationTotalSteps()) return;

  const now = Date.now();
  const elapsedBySteps = simulationState.step * getSimulationRealIntervalMs();

  simulationState.running = true;
  simulationState.paused = false;
  simulationState.pausedAt = null;
  simulationState.startedAt = now - elapsedBySteps;
  simulationState.endsAt = now + (getSimulationTotalSteps() - simulationState.step) * getSimulationRealIntervalMs();
  simulationState.stoppedAt = null;

  setActiveDataSourceMode("automatic", `Simulación reanudada · ${getSimulationModeLabel()}`);
  updateSimulationButtonState();
  startSimulationCountdown();

  if (simulationTimer) window.clearInterval(simulationTimer);
  simulationTimer = window.setInterval(runSimulationStep, getSimulationRealIntervalMs());

  scheduleAppDataStateSave?.();
  showToast("Simulación reanudada.");
  emitSimulationNotification({
    type: "analysis",
    title: "Simulación reanudada",
    message: "El motor continúa desde la última muestra generada.",
    meta: `${simulationState.step}/${getSimulationTotalSteps()} muestras · ${getSimulationCountdownLabel()} restantes`,
  });
}

function handlePauseSimulationButtonClick() {
  if (simulationState.paused) {
    resumeSimulation();
  } else {
    pauseSimulation();
  }
}

function applyEnvironmentProfileToPlot(plot) {
  if (!plot) return;

  const profile = environmentProfiles[selectedEnvironmentProfile] || getEnvironmentProfile(plot);
  const date = getCurrentSimulationDate();
  const season = getSimulationSeasonFactor(date);
  const day = getSimulationDayFactor(date);
  const longScale = ["week7d", "month30d", "year52w"].includes(selectedSimulationPreset);
  const hotSeasonBias = longScale ? (season + 1) / 2 : 0.5;

  const heatBias = clamp(0.38 + day * 0.34 + hotSeasonBias * 0.24 + randomBetween(-0.06, 0.06), 0, 1);
  const radiationBias = clamp(0.2 + day * 0.62 + hotSeasonBias * 0.18 + randomBetween(-0.06, 0.06), 0, 1);
  const humidityBias = clamp(0.76 - heatBias * 0.42 - radiationBias * 0.18 + randomBetween(-0.05, 0.05), 0, 1);
  const windBias = clamp(0.42 + Math.abs(season) * 0.16 + randomBetween(-0.12, 0.14), 0, 1);

  plot.environmentProfile = selectedEnvironmentProfile;
  plot.temperature = Math.round(clamp(pickProfileValue(profile.temperature, heatBias), 0, 45));
  plot.airHumidity = Math.round(clamp(pickProfileValue(profile.airHumidity, humidityBias), 0, 100));
  plot.radiation = Math.round(clamp(pickProfileValue(profile.radiation, radiationBias), 0, 100));
  plot.windSpeed = round(clamp(pickProfileValue(profile.windSpeed, windBias, 0.18), 0, 50), 1);

  const soilTempBase = pickProfileValue(profile.soilTemperature, clamp(heatBias * 0.82 + 0.08, 0, 1), 0.08);
  plot.soilTemperature = Math.round(clamp((soilTempBase + plot.temperature) / 2, 0, 45));
  plot.updatedAt = new Date().toISOString();
}

function applyWaterBalanceStep(plot) {
  if (!plot) return;

  const soil = getSoilProfile(plot);
  const etcMmDay = calculateEvapotranspiration(plot);
  const rootDepthMm = plot.rootDepthCm * 10;
  const hoursPerStep = getSimulationStepHours();
  const date = getCurrentSimulationDate();
  const season = getSimulationSeasonFactor(date);
  const drySeasonBoost = ["week7d", "month30d", "year52w"].includes(selectedSimulationPreset)
    ? 1 + Math.max(0, season) * 0.35
    : 1;

  const etcLossMm = (etcMmDay / 24) * hoursPerStep * soil.depletionFactor * drySeasonBoost;
  const excessMoisturePercent = Math.max(0, plot.soilMoisture - plot.fieldCapacity);
  const drainageLossMm = ((excessMoisturePercent / 100) * rootDepthMm) * 0.35 * Math.min(hoursPerStep, 24);
  const totalLossMm = etcLossMm + drainageLossMm;
  const moistureLossPercent = rootDepthMm > 0 ? (totalLossMm / rootDepthMm) * 100 : 0;

  plot.soilMoisture = Math.round(
    clamp(plot.soilMoisture - moistureLossPercent, plot.wiltingPoint + 1, 90)
  );

  plot.hoursSinceLastIrrigation = round(plot.hoursSinceLastIrrigation + hoursPerStep, 2);
  plot.lastIrrigation = `${plot.hoursSinceLastIrrigation} h atrás`;
  plot.updatedAt = new Date().toISOString();
}

function pushHistory(plot, irrigationData = null) {
  if (!plot) return null;

  const date = getCurrentSimulationDate();
  const index = getIrrigationIndex(plot);

  const row = {
    label: `M-${simulationState.step}`,
    timestamp: date.toISOString(),
    hourOfDay: date.getHours(),
    day: date.getDate(),
    weekOfYear: getWeekNumber(date),
    month: date.getMonth() + 1,
    year: date.getFullYear(),
    simulationHour: round(simulationState.step * getSimulationStepHours(), 2),
    soilMoisture: plot.soilMoisture,
    temperature: plot.temperature,
    airHumidity: plot.airHumidity,
    soilTemperature: plot.soilTemperature,
    radiation: plot.radiation,
    windSpeed: plot.windSpeed,
    irrigationApplied: Boolean(irrigationData),
    waterApplied: irrigationData?.volume || 0,
    plotId: plot.id,
    irrigationIndex: index.score,
    decision: index.decision,
    simulationRunId: simulationState.runId,
    source: "automatic",
  };

  return appendSensorReading(plot, row, "automatic");
}

function buildAutomaticIrrigationReason(plot, index) {
  const reasons = Array.isArray(index.reasons) ? index.reasons : [];

  const baseReason = [
    `INR ${index.score}/100`,
    `déficit ${index.deficitToTargetMm} mm`,
    `humedad ${plot.soilMoisture}%`,
    `agua disponible ${index.availableWater}%`,
  ].join(" · ");

  if (!reasons.length) {
    return `Riego automático aplicado por ${baseReason}.`;
  }

  return `Riego automático aplicado por ${baseReason}. Motivos del modelo: ${reasons.join(" | ")}`;
}

function shouldApplyAutomaticIrrigation(plot, index) {
  if (!plot || !index) return false;

  const decisionAllowsIrrigation =
    index.decision === "Riego urgente" || index.decision === "Riego recomendado";

  const hasWaterRequirement = Number(index.recommendedWater || 0) > 0;
  const hasNetRequirement = Number(index.netRequiredMm || 0) > 0;
  const hasRealDeficit =
    Number(index.deficitToTargetMm || 0) > 0 &&
    Number(plot.soilMoisture || 0) < Number(plot.targetMoisture || 0) &&
    Number(plot.soilMoisture || 0) < Number(plot.fieldCapacity || 100);

  const intervalAllows = index.intervalReady === true;

  return (
    decisionAllowsIrrigation &&
    hasWaterRequirement &&
    hasNetRequirement &&
    hasRealDeficit &&
    intervalAllows
  );
}

function applySimulatedIrrigation(plot, index) {
  if (!plot || !index) return null;

  const soil = getSoilProfile(plot);
  const volume = Math.max(0, Number(index.recommendedWater) || 0);
  const conventionalWater = Math.max(volume, Number(index.conventionalWater) || 0);
  const saved = Math.max(0, conventionalWater - volume);
  const rootDepthMm = plot.rootDepthCm * 10;
  const netAppliedMm = Number(index.netRequiredMm || 0) * Number(soil.irrigationResponseFactor || 1);
  const moistureGainPercent = rootDepthMm > 0 ? (netAppliedMm / rootDepthMm) * 100 : 0;

  const beforeMoisture = plot.soilMoisture;
  plot.soilMoisture = Math.round(
    clamp(plot.soilMoisture + moistureGainPercent, plot.wiltingPoint, plot.fieldCapacity)
  );

  plot.hoursSinceLastIrrigation = 0;
  plot.lastIrrigation = `Simulación · muestra ${simulationState.step}`;
  plot.lastSimulationIrrigationStep = simulationState.step;
  plot.updatedAt = new Date().toISOString();

  const reason = buildAutomaticIrrigationReason(plot, index);
  const timestamp = getCurrentSimulationDate().toISOString();

  const irrigationRecord = appendIrrigationRecord({
    plotId: plot.id,
    plotName: plot.name,
    timestamp,
    source: "automatic",
    decision: "Riego automático aplicado",
    modelDecision: index.decision,
    reason,
    recommendedWaterLiters: volume,
    appliedWaterLiters: volume,
    conventionalWaterLiters: conventionalWater,
    waterSavedLiters: saved,
    durationMinutes: index.recommendedMinutes,
    irrigationIndex: index.score,
    deficitToTargetMm: index.deficitToTargetMm,
    netRequiredMm: index.netRequiredMm,
    availableWater: index.availableWater,
    soilMoisture: plot.soilMoisture,
    simulationRunId: simulationState.runId,
  });

  irrigationLog = [
    {
      id: irrigationRecord.id,
      plot: plot.name,
      plotName: plot.name,
      plotId: plot.id,
      decision: irrigationRecord.decision,
      modelDecision: index.decision,
      note: reason,
      reason,
      time: `Simulación · ${getSimulationTimeLabel()}`,
      timestamp: irrigationRecord.timestamp,
      volume,
      appliedWaterLiters: volume,
      conventionalWaterLiters: conventionalWater,
      waterSavedLiters: saved,
      saved,
      durationMinutes: index.recommendedMinutes,
      irrigationIndex: index.score,
      source: "automatic",
    },
    ...irrigationLog,
  ].slice(0, 40);

  return {
    plotId: plot.id,
    plotName: plot.name,
    volume,
    minutes: index.recommendedMinutes,
    decision: index.decision,
    deficit: index.deficitToTargetMm,
    saved,
    conventionalWater,
    beforeMoisture,
    afterMoisture: plot.soilMoisture,
  };
}

function processIrrigationDecisions() {
  const irrigatedPlots = [];

  plots.forEach((plot) => {
    const index = getIrrigationIndex(plot);

    if (shouldApplyAutomaticIrrigation(plot, index)) {
      const irrigation = applySimulatedIrrigation(plot, index);

      if (irrigation) {
        irrigatedPlots.push(irrigation);
      }
    }
  });

  return irrigatedPlots;
}

function runSimulationStep() {
  if (!simulationState.running) return;

  if (!plots.length) {
    stopSimulation({ silent: true });
    showToast("La simulación se detuvo porque no hay parcelas registradas.");
    return;
  }

  simulationState.step += 1;

  plots.forEach((plot) => {
    applyEnvironmentProfileToPlot(plot);
    applyWaterBalanceStep(plot);
  });

  const irrigatedPlots = processIrrigationDecisions();

  plots.forEach((plot) => {
    const irrigated = irrigatedPlots.find((item) => Number(item.plotId) === Number(plot.id));
    pushHistory(plot, irrigated || null);
  });

  setActiveDataSourceMode(
    "automatic",
    `Simulación activa · muestra ${simulationState.step}/${getSimulationTotalSteps()}`
  );

  renderSimulationTimer();

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  emitAutomaticSimulationInsights(irrigatedPlots);

  if (irrigatedPlots.length) {
    showToast(
      `Muestra ${simulationState.step}/${getSimulationTotalSteps()}: riego registrado en ${irrigatedPlots
        .map((item) => item.plotName)
        .join(", ")}.`
    );
  } else {
    showToast(
      `Muestra ${simulationState.step}/${getSimulationTotalSteps()}: balance hídrico actualizado sin riego.`
    );
  }

  if (simulationState.step >= getSimulationTotalSteps()) {
    stopSimulation({ completed: true });
  }
}

function handleSimulationButtonClick() {
  if (simulationState.running || simulationState.paused) {
    stopSimulation();
  } else {
    openSimulationModal();
  }
}