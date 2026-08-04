let dataCenterControlsInitialized = false;
let dataQuickAccessEventsBound = false;
let selectedScenarioBySource = {
  main: null,
  quick: null,
};

function normalizeScenarioScope(scope) {
  return scope === "checked" || scope === "selected" ? "checked" : "all";
}

function getScenarioIntensityLabel(value = Number(dom.scenarioIntensityRange?.value || 2)) {
  if (value <= 1) return "Suave";
  if (value >= 3) return "Alta";
  return "Media";
}

function getScenarioPresetById(scenarioId) {
  return scenarioPresets.find((item) => item.id === scenarioId) || null;
}

function getMainScenarioScope() {
  return normalizeScenarioScope(dom.scenarioScopeSelect?.value || "all");
}

function shouldUseMainScenarioApplyPanel() {
  return getMainScenarioScope() === "checked";
}

function updateMainScenarioActionPanel() {
  if (!dom.scenarioSelectedActionPanel) return;

  const usePanel = shouldUseMainScenarioApplyPanel();
  dom.scenarioSelectedActionPanel.hidden = !usePanel;

  if (!usePanel) return;

  const scenario = getScenarioPresetById(selectedScenarioBySource.main);
  const targets = getScenarioTargets("main");
  const selectedCount = getCheckedScenarioTargetIds("main").length;

  if (dom.scenarioSelectedScenarioLabel) {
    dom.scenarioSelectedScenarioLabel.textContent = scenario
      ? `${scenario.title} · ${selectedCount} parcela(s) seleccionada(s)`
      : "Selecciona un escenario";
  }

  if (dom.applySelectedScenarioBtn) {
    const disabled = !plots.length || !scenario || !targets.length;
    dom.applySelectedScenarioBtn.disabled = disabled;

    if (!plots.length) {
      dom.applySelectedScenarioBtn.title = "Primero crea, registra o importa parcelas.";
    } else if (!scenario) {
      dom.applySelectedScenarioBtn.title = "Selecciona un escenario climático.";
    } else if (!targets.length) {
      dom.applySelectedScenarioBtn.title = "Selecciona al menos una parcela.";
    } else {
      dom.applySelectedScenarioBtn.title = "";
    }
  }
}

function getCheckedScenarioTargetIds(source = "main") {
  const checklist = source === "quick" ? dom.quickScenarioTargetChecklist : dom.scenarioTargetChecklist;

  return Array.from(checklist?.querySelectorAll("input[data-scenario-target-id]:checked") || [])
    .map((input) => Number(input.dataset.scenarioTargetId))
    .filter((id) => Number.isFinite(id));
}

function getScenarioTargets(source = "main") {
  const isQuick = source === "quick";
  const scope = normalizeScenarioScope(
    isQuick ? dom.quickScenarioScopeSelect?.value : dom.scenarioScopeSelect?.value,
  );

  if (!plots.length) return [];

  if (scope === "checked") {
    const checkedIds = getCheckedScenarioTargetIds(source);
    return plots.filter((plot) => checkedIds.includes(Number(plot.id)));
  }

  return plots;
}

function applyScenarioCrop(plot, cropKey, cropStage = "media") {
  if (!plot || !cropKey || !cropProfiles[cropKey]) return;

  const crop = cropProfiles[cropKey];

  plot.crop = cropKey;
  plot.cropStage = cropStage;
  plot.targetMoisture = crop.targetMoisture;
  plot.criticalMoisture = crop.criticalMoisture;
  plot.sensitivity = crop.sensitivity;
  plot.rootDepthCm = crop.rootDepthCm;
  plot.cropCoefficient = getCropCoefficientFromProfile(cropKey, cropStage);
  normalizePlotTechnicalProfile?.(plot);
  plot.updatedAt = new Date().toISOString();
}

function applyScenarioSoil(plot, soilKey) {
  if (!plot || !soilKey || !soilProfiles[soilKey]) return;

  const soil = soilProfiles[soilKey];

  plot.soilType = soilKey;
  plot.fieldCapacity = soil.fieldCapacity;
  plot.wiltingPoint = soil.wiltingPoint;
  plot.minimumIrrigationInterval = soil.minimumIrrigationInterval;
  normalizePlotTechnicalProfile?.(plot);
  plot.updatedAt = new Date().toISOString();
}

function getMoistureForMode(plot, mode, intensity = 2) {
  const spread = intensity * 2;

  if (mode === "wet") {
    return Math.round(clamp(plot.targetMoisture + 6 + spread, plot.wiltingPoint + 2, plot.fieldCapacity));
  }

  if (mode === "critical") {
    return Math.round(clamp(plot.criticalMoisture - 2 - spread, plot.wiltingPoint + 1, plot.fieldCapacity - 1));
  }

  if (mode === "dry") {
    return Math.round(clamp(plot.targetMoisture - 8 - spread, plot.wiltingPoint + 2, plot.fieldCapacity - 1));
  }

  return Math.round(clamp(plot.targetMoisture - 2 + randomBetween(-2, 2), plot.wiltingPoint + 2, plot.fieldCapacity - 1));
}

function applyEnvironmentRangeToPlot(plot, environmentKey, intensity = 2) {
  if (!plot) return;

  const profile = environmentProfiles[environmentKey] || environmentProfiles.templadoEstable;
  const hotBias = environmentKey.toLowerCase().includes("calido") || environmentKey === "templadoSeco";
  const calmBias = environmentKey === "invernadero" || environmentKey === "sombra" || environmentKey === "frioHumedo";

  const pick = (range, bias = 0.5) => {
    const [min, max] = range;
    const raw = min + (max - min) * bias + randomBetween(-1, 1) * ((max - min) * 0.12);
    return raw;
  };

  const heatBias = hotBias ? 0.65 + intensity * 0.09 : calmBias ? 0.38 : 0.5;
  const humidityBias = hotBias ? 0.28 : calmBias ? 0.65 : 0.52;
  const radiationBias = hotBias ? 0.72 : calmBias ? 0.42 : 0.55;
  const windBias = hotBias ? 0.62 : calmBias ? 0.35 : 0.48;

  plot.environmentProfile = environmentKey;
  plot.temperature = Math.round(clamp(pick(profile.temperature, heatBias), 0, 45));
  plot.airHumidity = Math.round(clamp(pick(profile.airHumidity, humidityBias), 0, 100));
  plot.soilTemperature = Math.round(clamp(pick(profile.soilTemperature, heatBias), 0, 45));
  plot.radiation = Math.round(clamp(pick(profile.radiation, radiationBias), 0, 100));
  plot.windSpeed = round(clamp(pick(profile.windSpeed, windBias), 0, 50), 1);
  plot.updatedAt = new Date().toISOString();
}

function applyScenarioToPlot(plot, scenario, intensity = 2) {
  if (!plot || !scenario) return null;

  if (scenario.crop) {
    applyScenarioCrop(plot, scenario.crop, scenario.cropStage || "media");
  }

  if (scenario.soilType) {
    applyScenarioSoil(plot, scenario.soilType);
  }

  applyEnvironmentRangeToPlot(plot, scenario.environmentProfile || plot.environmentProfile, intensity);

  plot.soilMoisture = getMoistureForMode(plot, scenario.moistureMode, intensity);

  if (scenario.hoursMode === "recent") {
    plot.hoursSinceLastIrrigation = round(randomBetween(0.5, Math.max(1, plot.minimumIrrigationInterval - 1)), 1);
    plot.lastIrrigation = `${plot.hoursSinceLastIrrigation} h atrás`;
  } else {
    plot.hoursSinceLastIrrigation = round(randomBetween(plot.minimumIrrigationInterval + 1, plot.minimumIrrigationInterval + 10), 1);
    plot.lastIrrigation = `${plot.hoursSinceLastIrrigation} h atrás`;
  }

  normalizePlotTechnicalProfile?.(plot);
  plot.updatedAt = new Date().toISOString();

  const index = getIrrigationIndex(plot);
  const date = new Date();

  appendSensorReading(
    plot,
    createReading(plot, date, {
      label: "Escenario",
      soilMoisture: plot.soilMoisture,
      temperature: plot.temperature,
      airHumidity: plot.airHumidity,
      soilTemperature: plot.soilTemperature,
      radiation: plot.radiation,
      windSpeed: plot.windSpeed,
      irrigationApplied: false,
      waterApplied: 0,
      irrigationIndex: index.score,
      decision: index.decision,
      source: "scenario",
    }),
    "scenario",
  );

  return index;
}

function setSelectedScenarioVisualState(scenarioId, source = "main") {
  selectedScenarioBySource[source] = scenarioId;

  if (source === "main") {
    const usePanel = shouldUseMainScenarioApplyPanel();

    document.querySelectorAll("[data-scenario-id]").forEach((button) => {
      const isActive = button.dataset.scenarioId === scenarioId;
      const card = button.closest(".scenario-card");

      card?.classList.toggle("active", isActive);
      card?.classList.toggle("scenario-card-active", isActive);
      button.textContent = isActive ? "Escenario aplicado" : "Aplicar escenario";
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    document.querySelectorAll("[data-scenario-card-id]").forEach((card) => {
      const isActive = card.dataset.scenarioCardId === scenarioId;

      card.classList.toggle("active", isActive);
      card.classList.toggle("scenario-card-active", isActive);
      card.setAttribute("aria-pressed", isActive ? "true" : "false");

      const hint = card.querySelector("[data-scenario-selected-label]");
      if (hint) {
        hint.textContent = isActive ? "Escenario elegido" : "Selecciona esta tarjeta";
      }
    });

    if (usePanel) {
      updateMainScenarioActionPanel();
    }
  }

  if (source === "quick") {
    document.querySelectorAll("[data-quick-scenario-id]").forEach((button) => {
      const isActive = button.dataset.quickScenarioId === scenarioId;
      button.classList.toggle("active", isActive);
      button.classList.toggle("scenario-button-active", isActive);
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }
}

function selectMainScenarioPreset(scenarioId) {
  const scenario = getScenarioPresetById(scenarioId);

  if (!scenario) return;

  if (!plots.length) {
    showToast("No hay parcelas para aplicar escenarios. Agrega, importa o crea parcelas primero.");
    return;
  }

  setSelectedScenarioVisualState(scenarioId, "main");
  showToast(`Escenario seleccionado: ${scenario.title}`);
}

function handleMainScenarioAction(scenarioId) {
  if (shouldUseMainScenarioApplyPanel()) {
    selectMainScenarioPreset(scenarioId);
    return;
  }

  applyScenarioPreset(scenarioId, "main");
}

function applySelectedMainScenarioFromPanel() {
  const scenarioId = selectedScenarioBySource.main;
  const scenario = getScenarioPresetById(scenarioId);

  if (!scenario) {
    showToast("Selecciona un escenario antes de aplicar cambios.");
    return;
  }

  if (!getCheckedScenarioTargetIds("main").length) {
    showToast("Selecciona al menos una parcela para aplicar el escenario.");
    updateMainScenarioActionPanel();
    return;
  }

  applyScenarioPreset(scenarioId, "main");
}

function applyScenarioPreset(scenarioId, source = "main") {
  const scenario = scenarioPresets.find((item) => item.id === scenarioId);

  if (!scenario) return;

  stopSimulation({ silent: true });

  const before = getSummarySnapshot("Antes del escenario");
  const intensity = source === "quick"
    ? Number(dom.quickScenarioIntensityRange?.value || 2)
    : Number(dom.scenarioIntensityRange?.value || 2);

  const scope = normalizeScenarioScope(
    source === "quick" ? dom.quickScenarioScopeSelect?.value : dom.scenarioScopeSelect?.value,
  );

  const targets = getScenarioTargets(source);

  if (!plots.length) {
    showToast("No hay parcelas para aplicar escenarios. Agrega, importa o crea parcelas primero.");
    return;
  }

  if (scope === "checked" && !targets.length) {
    showToast("Selecciona al menos una parcela para aplicar el escenario.");
    return;
  }

  if (!targets.length) {
    showToast("No hay parcelas disponibles para aplicar el escenario.");
    return;
  }

  setSelectedScenarioVisualState(scenarioId, source);

  targets.forEach((plot) => applyScenarioToPlot(plot, scenario, intensity));

  selectedEnvironmentProfile = scenario.environmentProfile || selectedEnvironmentProfile;

  if (dom.environmentProfileSelect) {
    dom.environmentProfileSelect.value = selectedEnvironmentProfile;
  }

  setActiveDataSourceMode(
    "scenario",
    `Escenario aplicado · ${scenario.title} · intensidad ${getScenarioIntensityLabel(intensity)}`,
  );

  const after = getSummarySnapshot(`Después de ${scenario.title}`);

  lastScenarioComparison = compareSnapshots(before, after);

  recordSimulationRun(
    "Escenario",
    scenario.title,
    before,
    after,
    `Aplicado a ${targets.length} parcela(s) con intensidad ${getScenarioIntensityLabel(intensity)}.`,
  );

  emitSimulationNotification({
    type: scenario.id === "severeDeficit" ? "warning" : "analysis",
    title: `Escenario aplicado: ${scenario.title}`,
    message: `Se actualizaron ${targets.length} parcela(s). Revisa el historial en Datos y escenarios.`,
    meta: `INR ${before.riskScore} → ${after.riskScore} · Alertas ${before.activeAlerts} → ${after.activeAlerts}`,
    timeout: 8500,
  });

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  setSelectedScenarioVisualState(scenarioId, source);
  showToast(`Escenario aplicado: ${scenario.title}`);
}

function getControlledGeneratorSelection(source = "main") {
  if (source === "quick") {
    return {
      environmentProfile: dom.quickControlledEnvironmentSelect?.value || selectedEnvironmentProfile || "templadoEstable",
      moistureMode: dom.quickControlledMoistureSelect?.value || "normal",
      soilType: dom.quickControlledSoilSelect?.value || "Franco",
      crop: dom.quickControlledCropSelect?.value || "Hortalizas",
      count: Math.round(clamp(Number(dom.quickGeneratedPlotCount?.value || 3), 1, 50)),
    };
  }

  if (source === "plot") {
    return {
      environmentProfile: dom.plotGeneratedEnvironmentSelect?.value || selectedEnvironmentProfile || "templadoEstable",
      moistureMode: dom.plotGeneratedMoistureSelect?.value || "normal",
      soilType: dom.plotGeneratedSoilSelect?.value || "Franco",
      crop: dom.plotGeneratedCropSelect?.value || "Hortalizas",
      count: Math.round(clamp(Number(dom.plotGeneratedCount?.value || 3), 1, 50)),
    };
  }

  return {
    environmentProfile: dom.controlledEnvironmentSelect?.value || selectedEnvironmentProfile || "templadoEstable",
    moistureMode: dom.controlledMoistureSelect?.value || "normal",
    soilType: dom.controlledSoilSelect?.value || "Franco",
    crop: dom.controlledCropSelect?.value || "Hortalizas",
    count: Math.round(clamp(Number(dom.generatedPlotCount?.value || 3), 1, 50)),
  };
}

function buildGeneratedPlot(seedIndex = 0, selectionOverride = null) {
  const selection = selectionOverride || getControlledGeneratorSelection();
  const cropStageOptions = ["inicial", "desarrollo", "media", "maduracion"];
  const cropStage = cropStageOptions[Math.floor(randomBetween(0, cropStageOptions.length))] || "media";
  const crop = cropProfiles[selection.crop] || cropProfiles.Hortalizas;
  const soil = soilProfiles[selection.soilType] || soilProfiles.Franco;
  const newId = Math.max(0, ...plots.map((plot) => Number(plot.id) || 0)) + 1 + seedIndex;
  const moistureSettings = getCoherentMoistureSettings(selection.crop, selection.soilType);

  const generated = {
    id: newId,
    name: `Parcela sorteada ${newId}`,
    crop: selection.crop,
    cropStage,
    soilType: selection.soilType,
    environmentProfile: selection.environmentProfile,
    fieldCapacity: moistureSettings.fieldCapacity,
    wiltingPoint: moistureSettings.wiltingPoint,
    targetMoisture: moistureSettings.targetMoisture,
    criticalMoisture: moistureSettings.criticalMoisture,
    sensitivity: crop.sensitivity,
    rootDepthCm: crop.rootDepthCm,
    cropCoefficient: getCropCoefficientFromProfile(selection.crop, cropStage),
    minimumIrrigationInterval: soil.minimumIrrigationInterval,
    areaM2: Math.round(randomBetween(120, 620)),
    flowLpm: Math.round(randomBetween(55, 180)),
    irrigationEfficiency: round(randomBetween(0.72, 0.92), 2),
    hoursSinceLastIrrigation: round(randomBetween(soil.minimumIrrigationInterval - 1, soil.minimumIrrigationInterval + 10), 1),
    lastSimulationIrrigationStep: null,
    source: "generated",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    history: [],
  };

  normalizePlotTechnicalProfile?.(generated);
  generated.soilMoisture = getMoistureForMode(generated, selection.moistureMode, 2);
  generated.lastIrrigation = `${Math.max(0, generated.hoursSinceLastIrrigation)} h atrás`;

  applyEnvironmentRangeToPlot(generated, selection.environmentProfile, 2);
  normalizePlotTechnicalProfile?.(generated);

  seedPlotReadingHistory(generated, generateHistoricalReadings(generated), "generated");

  return generated;
}

function applyControlledGenerationToExisting(source = "main") {
  if (!plots.length) {
    showToast("No hay parcelas existentes. Usa ‘Agregar parcela’ para registrar o crear parcelas sorteadas primero.");
    return;
  }

  stopSimulation({ silent: true });

  const before = getSummarySnapshot("Antes de aplicar datos controlados");
  const selection = getControlledGeneratorSelection(source);
  const scope = normalizeScenarioScope(
    source === "quick" ? dom.quickScenarioScopeSelect?.value : dom.scenarioScopeSelect?.value,
  );
  const targets = getScenarioTargets(source);

  if (scope === "checked" && !targets.length) {
    showToast("Selecciona al menos una parcela para aplicar los datos.");
    return;
  }

  if (!targets.length) {
    showToast("No hay parcelas disponibles para aplicar los datos.");
    return;
  }

  targets.forEach((plot) => {
    const scenario = {
      environmentProfile: selection.environmentProfile,
      soilType: selection.soilType,
      crop: selection.crop,
      cropStage: plot.cropStage || "media",
      moistureMode: selection.moistureMode,
      hoursMode: "ready",
    };

    applyScenarioToPlot(plot, scenario, 2);
  });

  selectedEnvironmentProfile = selection.environmentProfile;

  if (dom.environmentProfileSelect) {
    dom.environmentProfileSelect.value = selectedEnvironmentProfile;
  }

  setActiveDataSourceMode(
    "generated",
    `Datos aplicados a ${targets.length} parcela(s) · ${environmentProfiles[selection.environmentProfile]?.label || selection.environmentProfile}`,
  );

  const after = getSummarySnapshot("Después de aplicar datos controlados");

  lastScenarioComparison = compareSnapshots(before, after);

  recordSimulationRun(
    "Datos controlados",
    "Aplicados a parcelas existentes",
    before,
    after,
    `Actualizadas ${targets.length} parcela(s). Cultivo ${selection.crop}, suelo ${selection.soilType}, condición ${selection.moistureMode}.`,
  );

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  showToast(`Datos aplicados a ${targets.length} parcela(s).`);
}

function addGeneratedParcels(source = "main") {
  stopSimulation({ silent: true });

  const before = getSummarySnapshot("Antes de crear parcelas sorteadas");
  const selection = getControlledGeneratorSelection(source);
  const generatedPlots = Array.from({ length: selection.count }, (_, index) => buildGeneratedPlot(index, selection));

  plots.push(...generatedPlots);

  selectedPlotId = generatedPlots[0]?.id || selectedPlotId;
  selectedEnvironmentProfile = selection.environmentProfile;

  if (dom.environmentProfileSelect) {
    dom.environmentProfileSelect.value = selectedEnvironmentProfile;
  }

  setActiveDataSourceMode(
    "generated",
    `${selection.count} parcela(s) sorteadas · ${selection.crop} · ${selection.soilType}`,
  );

  const after = getSummarySnapshot("Después de crear parcelas sorteadas");

  lastScenarioComparison = compareSnapshots(before, after);

  recordSimulationRun(
    "Generación de parcelas",
    "Parcelas sorteadas",
    before,
    after,
    `${selection.count} parcela(s) nuevas con ambiente ${environmentProfiles[selection.environmentProfile]?.label}.`,
  );

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  showToast(`${selection.count} parcela(s) sorteadas agregadas al sistema.`);
}

function getDataCenterControlDefaults() {
  return {
    scenarioScope: "all",
    scenarioIntensity: 2,
    environmentProfile: selectedEnvironmentProfile || "templadoEstable",
    moistureMode: "normal",
    soilType: "Franco",
    crop: "Hortalizas",
    count: 3,
  };
}

function getDataCenterControlsFromMain() {
  return {
    scenarioScope: normalizeScenarioScope(dom.scenarioScopeSelect?.value || "all"),
    scenarioIntensity: Number(dom.scenarioIntensityRange?.value || 2),
    environmentProfile: dom.controlledEnvironmentSelect?.value || selectedEnvironmentProfile || "templadoEstable",
    moistureMode: dom.controlledMoistureSelect?.value || "normal",
    soilType: dom.controlledSoilSelect?.value || "Franco",
    crop: dom.controlledCropSelect?.value || "Hortalizas",
    count: Math.round(clamp(Number(dom.generatedPlotCount?.value || 3), 1, 50)),
  };
}

function getDataCenterControlsFromQuick() {
  return {
    scenarioScope: normalizeScenarioScope(dom.quickScenarioScopeSelect?.value || "all"),
    scenarioIntensity: Number(dom.quickScenarioIntensityRange?.value || 2),
    environmentProfile: dom.quickControlledEnvironmentSelect?.value || selectedEnvironmentProfile || "templadoEstable",
    moistureMode: dom.quickControlledMoistureSelect?.value || "normal",
    soilType: dom.quickControlledSoilSelect?.value || "Franco",
    crop: dom.quickControlledCropSelect?.value || "Hortalizas",
    count: Math.round(clamp(Number(dom.quickGeneratedPlotCount?.value || 3), 1, 50)),
  };
}

function applyDataCenterControlsToMain(state) {
  if (!state) return;

  if (dom.scenarioScopeSelect) dom.scenarioScopeSelect.value = normalizeScenarioScope(state.scenarioScope || "all");
  if (dom.scenarioIntensityRange) dom.scenarioIntensityRange.value = String(state.scenarioIntensity || 2);
  if (dom.controlledEnvironmentSelect) dom.controlledEnvironmentSelect.value = state.environmentProfile || selectedEnvironmentProfile;
  if (dom.controlledMoistureSelect) dom.controlledMoistureSelect.value = state.moistureMode || "normal";
  if (dom.controlledSoilSelect) dom.controlledSoilSelect.value = state.soilType || "Franco";
  if (dom.controlledCropSelect) dom.controlledCropSelect.value = state.crop || "Hortalizas";
  if (dom.generatedPlotCount) dom.generatedPlotCount.value = String(state.count || 3);

  if (dom.scenarioIntensityLabel) {
    dom.scenarioIntensityLabel.textContent = getScenarioIntensityLabel(Number(dom.scenarioIntensityRange?.value || 2));
  }
}

function applyDataCenterControlsToQuick(state) {
  if (!state) return;

  if (dom.quickScenarioScopeSelect) dom.quickScenarioScopeSelect.value = normalizeScenarioScope(state.scenarioScope || "all");
  if (dom.quickScenarioIntensityRange) dom.quickScenarioIntensityRange.value = String(state.scenarioIntensity || 2);
  if (dom.quickControlledEnvironmentSelect) dom.quickControlledEnvironmentSelect.value = state.environmentProfile || selectedEnvironmentProfile;
  if (dom.quickControlledMoistureSelect) dom.quickControlledMoistureSelect.value = state.moistureMode || "normal";
  if (dom.quickControlledSoilSelect) dom.quickControlledSoilSelect.value = state.soilType || "Franco";
  if (dom.quickControlledCropSelect) dom.quickControlledCropSelect.value = state.crop || "Hortalizas";
  if (dom.quickGeneratedPlotCount) dom.quickGeneratedPlotCount.value = String(state.count || 3);

  if (dom.quickScenarioIntensityLabel) {
    dom.quickScenarioIntensityLabel.textContent = getScenarioIntensityLabel(Number(dom.quickScenarioIntensityRange?.value || 2));
  }
}

function rememberDataCenterControls(state = getDataCenterControlsFromMain()) {
  if (typeof saveDataCenterControlPreferences === "function") {
    saveDataCenterControlPreferences({
      ...state,
      scenarioScope: normalizeScenarioScope(state.scenarioScope),
    });
  }
}

function syncQuickControlsFromMain() {
  const state = getDataCenterControlsFromMain();

  applyDataCenterControlsToQuick(state);
  renderDataQuickAccessSummary();
}

function syncMainControlsFromQuick() {
  const state = getDataCenterControlsFromQuick();

  applyDataCenterControlsToMain(state);
  rememberDataCenterControls(state);
}

function populateDataCenterControls() {
  const fillSelect = (select, entries, currentValue) => {
    if (!select || select.dataset.ready === "true") return;

    select.innerHTML = entries
      .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
      .join("");

    select.value = currentValue;
    select.dataset.ready = "true";
  };

  const environmentEntries = Object.entries(environmentProfiles).map(([key, profile]) => [key, profile.label]);
  const soilEntries = Object.keys(soilProfiles).map((soil) => [soil, soil]);
  const cropEntries = Object.keys(cropProfiles).map((crop) => [crop, crop]);
  const defaults = {
    ...getDataCenterControlDefaults(),
    ...dataCenterControlPreferences,
    scenarioScope: normalizeScenarioScope(dataCenterControlPreferences?.scenarioScope || "all"),
  };

  fillSelect(dom.controlledEnvironmentSelect, environmentEntries, defaults.environmentProfile);
  fillSelect(dom.controlledSoilSelect, soilEntries, defaults.soilType);
  fillSelect(dom.controlledCropSelect, cropEntries, defaults.crop);

  fillSelect(dom.quickControlledEnvironmentSelect, environmentEntries, defaults.environmentProfile);
  fillSelect(dom.quickControlledSoilSelect, soilEntries, defaults.soilType);
  fillSelect(dom.quickControlledCropSelect, cropEntries, defaults.crop);

  if (!dataCenterControlsInitialized) {
    applyDataCenterControlsToMain(defaults);
    applyDataCenterControlsToQuick(defaults);
    dataCenterControlsInitialized = true;
  }
}

function renderActiveDatasetSummary() {
  if (!dom.activeDatasetSummary) return;

  const summary = calculateDashboardSummary();
  const allReadings = getAllReadings();

  dom.activeDatasetSummary.innerHTML = `
    <div class="data-source-pill"><span>Fuente activa</span><strong>${escapeHtml(dataSourceModes[activeDataSourceMode]?.label || "Datos")}</strong></div>
    <div class="data-source-pill"><span>Parcelas</span><strong>${summary.totalPlots}</strong></div>
    <div class="data-source-pill"><span>Lecturas registradas</span><strong>${formatNumber.format(allReadings.length)}</strong></div>
    <div class="data-source-pill"><span>Riegos</span><strong>${summary.irrigationCount || 0}</strong></div>
    <div class="data-source-pill"><span>Historial de pruebas</span><strong>${simulationRuns.length}</strong></div>
  `;
}

function renderDataQuickAccessSummary() {
  if (!dom.dataQuickAccessSummary) return;

  const summary = calculateDashboardSummary();
  const mode = dataSourceModes[activeDataSourceMode] || dataSourceModes.base;

  dom.dataQuickAccessSummary.innerHTML = `
    <div><span>Fuente</span><strong>${escapeHtml(mode.label)}</strong></div>
    <div><span>Parcelas</span><strong>${summary.totalPlots}</strong></div>
    <div><span>INR promedio</span><strong>${summary.riskScore}/100</strong></div>
    <div><span>Lecturas</span><strong>${summary.sampleCount}</strong></div>
  `;
}

function renderDataSourcePanel() {
  if (dom.dataSourceActiveCard) {
    const mode = dataSourceModes[activeDataSourceMode] || dataSourceModes.base;

    dom.dataSourceActiveCard.innerHTML = `
      <span>Modo activo</span>
      <strong>${escapeHtml(mode.label)}</strong>
      <p>${escapeHtml(dataSource)}</p>
      <p>${escapeHtml(mode.detail)}</p>
    `;
  }

  if (dom.dataSourceModeList) {
    dom.dataSourceModeList.innerHTML = Object.entries(dataSourceModes)
      .map(
        ([key, mode]) => `
        <div class="source-mode-card ${key === activeDataSourceMode ? "active" : ""}">
          <span>${key === activeDataSourceMode ? "Activo" : "Disponible"}</span>
          <strong>${escapeHtml(mode.label)}</strong>
          <p>${escapeHtml(mode.detail)}</p>
        </div>
      `,
      )
      .join("");
  }
}

function renderCatalogSummary() {
  if (!dom.dataCatalogSummary) return;

  const cropItems = Object.entries(cropProfiles)
    .map(([name, crop]) => `<li>${escapeHtml(name)} · objetivo ${crop.targetMoisture}% · crítico ${crop.criticalMoisture}%</li>`)
    .join("");

  const soilItems = Object.entries(soilProfiles)
    .map(([name, soil]) => `<li>${escapeHtml(name)} · campo ${soil.fieldCapacity}% · marchitez ${soil.wiltingPoint}%</li>`)
    .join("");

  const envItems = Object.entries(environmentProfiles)
    .map(
      ([_, profile]) =>
        `<li>${escapeHtml(profile.label)} · ${profile.temperature[0]}-${profile.temperature[1]}°C · HR ${profile.airHumidity[0]}-${profile.airHumidity[1]}%</li>`,
    )
    .join("");

  dom.dataCatalogSummary.innerHTML = `
    <div class="catalog-card"><span>Cultivos</span><strong>${Object.keys(cropProfiles).length} perfiles</strong><ul>${cropItems}</ul></div>
    <div class="catalog-card"><span>Suelos</span><strong>${Object.keys(soilProfiles).length} tipos</strong><ul>${soilItems}</ul></div>
    <div class="catalog-card"><span>Ambientes</span><strong>${Object.keys(environmentProfiles).length} perfiles</strong><ul>${envItems}</ul></div>
    <div class="catalog-card"><span>Variables del modelo</span><strong>22 parámetros</strong><ul><li>Suelo, cultivo, ambiente, intervalo, eficiencia, caudal y área.</li><li>El área calcula volumen, no decide si regar.</li></ul></div>
  `;
}

function buildScenarioTargetChecklistHtml(source = "main") {
  const checkedIds = new Set(getCheckedScenarioTargetIds(source));

  if (!checkedIds.size && selectedPlotId) {
    checkedIds.add(Number(selectedPlotId));
  }

  const selectedCount = plots.filter((plot) => checkedIds.has(Number(plot.id))).length;

  const counterHtml = `
    <div class="scenario-target-counter">
      <span>Parcelas seleccionadas</span>
      <strong>${selectedCount} de ${plots.length}</strong>
    </div>
  `;

  const listHtml = plots
    .map((plot) => {
      const index = getIrrigationIndex(plot);
      const profile = environmentProfiles[plot.environmentProfile];
      const isChecked = checkedIds.has(Number(plot.id)) ? "checked" : "";

      return `
        <label class="scenario-target-item">
          <input type="checkbox" data-scenario-target-id="${plot.id}" ${isChecked} />
          <span>
            <strong>${escapeHtml(plot.name)}</strong>
            <small>${escapeHtml(plot.crop)} · ${escapeHtml(plot.soilType)} · ${escapeHtml(profile?.label || plot.environmentProfile)}</small>
            <em>Humedad ${plot.soilMoisture}% · INR ${index.score}/100 · ${escapeHtml(index.decision)}</em>
          </span>
        </label>
      `;
    })
    .join("");

  return counterHtml + listHtml;
}

function bindScenarioTargetChecklistEvents(checklist, source = "main") {
  if (!checklist) return;

  checklist.querySelectorAll("input[data-scenario-target-id]").forEach((input) => {
    input.addEventListener("change", () => {
      const counter = checklist.querySelector(".scenario-target-counter strong");

      if (counter) {
        const selectedCount = getCheckedScenarioTargetIds(source).length;
        counter.textContent = `${selectedCount} de ${plots.length}`;
      }

      if (source === "main") {
        updateMainScenarioActionPanel();
      }
    });
  });
}

function renderScenarioTargetChecklist() {
  if (!dom.scenarioTargetChecklist) return;

  const scope = normalizeScenarioScope(dom.scenarioScopeSelect?.value || "all");
  dom.scenarioTargetChecklist.hidden = scope !== "checked";

  if (scope !== "checked") {
    updateMainScenarioActionPanel();
    return;
  }

  if (!plots.length) {
    dom.scenarioTargetChecklist.innerHTML = `<p class="empty-state">No hay parcelas para seleccionar.</p>`;
    updateMainScenarioActionPanel();
    return;
  }

  dom.scenarioTargetChecklist.innerHTML = buildScenarioTargetChecklistHtml("main");
  bindScenarioTargetChecklistEvents(dom.scenarioTargetChecklist, "main");
  updateMainScenarioActionPanel();
}

function renderQuickScenarioTargetChecklist() {
  if (!dom.quickScenarioTargetChecklist) return;

  const scope = normalizeScenarioScope(dom.quickScenarioScopeSelect?.value || "all");
  dom.quickScenarioTargetChecklist.hidden = scope !== "checked";

  if (scope !== "checked") return;

  if (!plots.length) {
    dom.quickScenarioTargetChecklist.innerHTML = `<p class="empty-state">No hay parcelas para seleccionar.</p>`;
    return;
  }

  dom.quickScenarioTargetChecklist.innerHTML = buildScenarioTargetChecklistHtml("quick");
  bindScenarioTargetChecklistEvents(dom.quickScenarioTargetChecklist, "quick");
}

function renderScenarioCards() {
  if (!dom.scenarioCardsContainer) return;

  const usePanel = shouldUseMainScenarioApplyPanel();

  dom.scenarioCardsContainer.innerHTML = scenarioPresets
    .map((scenario) => {
      const isActive = selectedScenarioBySource.main === scenario.id;
      const cardAttributes = usePanel
        ? `role="button" tabindex="0" data-scenario-card-id="${escapeHtml(scenario.id)}" aria-pressed="${isActive ? "true" : "false"}"`
        : "";

      return `
        <article class="scenario-card ${usePanel ? "scenario-card-selectable" : ""} ${isActive ? "active scenario-card-active" : ""}" ${cardAttributes}>
          <div class="scenario-card-head">
            <div>
              <strong>${escapeHtml(scenario.title)}</strong>
              <p>${escapeHtml(scenario.type)}</p>
            </div>
            <span>${scenario.icon}</span>
          </div>
          <p>${escapeHtml(scenario.description)}</p>
          <div class="scenario-tags">
            ${scenario.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}
          </div>
          ${
            usePanel
              ? `
                <div class="scenario-tags">
                  <span data-scenario-selected-label>${isActive ? "Escenario elegido" : "Selecciona esta tarjeta"}</span>
                </div>
              `
              : `
                <button
                  class="ghost-btn small-btn"
                  type="button"
                  data-scenario-id="${scenario.id}"
                  aria-pressed="${isActive ? "true" : "false"}"
                  ${!plots.length ? "disabled" : ""}
                >
                  ${isActive ? "Escenario aplicado" : "Aplicar escenario"}
                </button>
              `
          }
        </article>
      `;
    })
    .join("");

  dom.scenarioCardsContainer.querySelectorAll("[data-scenario-id]").forEach((button) => {
    button.addEventListener("click", () => handleMainScenarioAction(button.dataset.scenarioId));
  });

  dom.scenarioCardsContainer.querySelectorAll("[data-scenario-card-id]").forEach((card) => {
    const selectCard = () => handleMainScenarioAction(card.dataset.scenarioCardId);

    card.addEventListener("click", selectCard);
    card.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      selectCard();
    });
  });

  updateMainScenarioActionPanel();
}

function renderQuickScenarioButtons() {
  document.querySelectorAll("[data-quick-scenario-id]").forEach((button) => {
    const isActive = selectedScenarioBySource.quick === button.dataset.quickScenarioId;

    button.classList.toggle("active", isActive);
    button.classList.toggle("scenario-button-active", isActive);
    button.setAttribute("aria-pressed", isActive ? "true" : "false");
  });
}

function renderSimulationRunHistory() {
  if (!dom.simulationRunHistory) return;

  if (!simulationRuns.length) {
    dom.simulationRunHistory.innerHTML = `<p class="empty-state">Todavía no hay ejecuciones guardadas. Aplica un escenario, guarda una lectura manual o ejecuta una simulación automática.</p>`;
    return;
  }

  dom.simulationRunHistory.innerHTML = simulationRuns
    .map((run) => {
      const date = new Date(run.timestamp).toLocaleString("es-CO", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

      const riskDelta = run.comparison ? `${run.comparison.riskDelta >= 0 ? "+" : ""}${run.comparison.riskDelta}` : "—";
      const alertDelta = run.comparison ? `${run.comparison.alertDelta >= 0 ? "+" : ""}${run.comparison.alertDelta}` : "—";

      return `
        <article class="run-card">
          <div>
            <div class="run-card-header">
              <span class="run-type-badge">${escapeHtml(run.type)}</span>
              <strong>${escapeHtml(run.label)}</strong>
              <span>${escapeHtml(date)}</span>
            </div>
            <p>${escapeHtml(run.detail || run.source || "Ejecución registrada.")}</p>
            <div class="run-card-metrics">
              <span class="run-meta-chip">INR final: ${run.after?.riskScore ?? "—"}</span>
              <span class="run-meta-chip">Δ INR: ${riskDelta}</span>
              <span class="run-meta-chip">Alertas: ${run.after?.activeAlerts ?? "—"}</span>
              <span class="run-meta-chip">Δ alertas: ${alertDelta}</span>
              <span class="run-meta-chip">Muestras: ${run.after?.sampleCount ?? "—"}</span>
              <span class="run-meta-chip">Riegos: ${run.after?.irrigationCount ?? "—"}</span>
              <span class="run-meta-chip">Ahorro: ${formatLiters(run.after?.saved || 0)}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function updateDataActionAvailability() {
  const hasPlots = plots.length > 0;

  [dom.randomizeExistingBtn, dom.quickRandomizeExistingBtn].forEach((button) => {
    if (!button) return;

    button.disabled = !hasPlots;
    button.title = hasPlots ? "" : "Primero crea, registra o importa parcelas.";
  });

  [dom.scenarioScopeSelect, dom.quickScenarioScopeSelect].forEach((select) => {
    if (!select) return;

    select.disabled = !hasPlots;

    if (!hasPlots) {
      select.value = "all";
    }
  });

  document.querySelectorAll("[data-quick-scenario-id]").forEach((button) => {
    button.disabled = !hasPlots;
    button.title = hasPlots ? "" : "Primero crea, registra o importa parcelas.";
  });

  updateMainScenarioActionPanel();
}

function renderDataCenter() {
  populateDataCenterControls();
  renderActiveDatasetSummary();
  renderDataSourcePanel();
  renderCatalogSummary();
  renderScenarioCards();
  renderSimulationRunHistory();
  syncQuickControlsFromMain();
  renderScenarioTargetChecklist();
  renderQuickScenarioTargetChecklist();
  renderQuickScenarioButtons();
  updateDataActionAvailability();

  if (dom.scenarioIntensityLabel) {
    dom.scenarioIntensityLabel.textContent = getScenarioIntensityLabel();
  }
}

function openDataQuickAccessPanel() {
  if (!dom.dataQuickAccessPanel) return;

  populateDataCenterControls();
  syncQuickControlsFromMain();
  renderQuickScenarioTargetChecklist();
  renderQuickScenarioButtons();
  dom.dataQuickAccessPanel.hidden = false;
}

function closeDataQuickAccessPanel() {
  if (!dom.dataQuickAccessPanel) return;

  dom.dataQuickAccessPanel.hidden = true;
}

function bindDataCenterPreferenceListeners() {
  const controls = [
    dom.scenarioScopeSelect,
    dom.scenarioIntensityRange,
    dom.controlledEnvironmentSelect,
    dom.controlledMoistureSelect,
    dom.controlledSoilSelect,
    dom.controlledCropSelect,
    dom.generatedPlotCount,
  ];

  controls.forEach((control) => {
    if (!control || control.dataset.prefBound === "true") return;

    control.dataset.prefBound = "true";

    control.addEventListener("change", () => {
      rememberDataCenterControls();

      if (control === dom.scenarioScopeSelect) {
        renderScenarioTargetChecklist();
        renderScenarioCards();
        updateMainScenarioActionPanel();
      }

      syncQuickControlsFromMain();
      renderQuickScenarioTargetChecklist();
      saveAppDataStateToStorage?.();
    });

    control.addEventListener("input", () => {
      if (control === dom.scenarioIntensityRange && dom.scenarioIntensityLabel) {
        dom.scenarioIntensityLabel.textContent = getScenarioIntensityLabel();
      }

      rememberDataCenterControls();
      syncQuickControlsFromMain();
      saveAppDataStateToStorage?.();
    });
  });
}

async function confirmAndHardResetSystem() {
  const confirmed = window.confirm(
    "¿Resetear todo el sistema?\n\nSe eliminarán parcelas, lecturas, riegos, simulaciones, importaciones, notificaciones, preferencias, localStorage e IndexedDB.\n\nEsta acción no se puede deshacer.",
  );

  if (!confirmed) return;

  closeDataQuickAccessPanel();

  showToast("Ejecutando reset completo del sistema...");

  await hardResetSystemData({ reload: true });
}

function initDataQuickAccessEvents() {
  if (dataQuickAccessEventsBound) return;
  dataQuickAccessEventsBound = true;

  populateDataCenterControls();
  bindDataCenterPreferenceListeners();

  if (dom.dataQuickAccessButton) {
    dom.dataQuickAccessButton.addEventListener("click", openDataQuickAccessPanel);
  }

  if (dom.dataQuickAccessCloseBtn) {
    dom.dataQuickAccessCloseBtn.addEventListener("click", closeDataQuickAccessPanel);
  }

  if (dom.quickScenarioIntensityRange) {
    dom.quickScenarioIntensityRange.addEventListener("input", () => {
      if (dom.quickScenarioIntensityLabel) {
        dom.quickScenarioIntensityLabel.textContent = getScenarioIntensityLabel(Number(dom.quickScenarioIntensityRange.value || 2));
      }

      syncMainControlsFromQuick();
      saveAppDataStateToStorage?.();
    });
  }

  [
    dom.quickScenarioScopeSelect,
    dom.quickControlledEnvironmentSelect,
    dom.quickControlledMoistureSelect,
    dom.quickControlledSoilSelect,
    dom.quickControlledCropSelect,
    dom.quickGeneratedPlotCount,
  ].forEach((control) => {
    if (!control) return;

    control.addEventListener("change", () => {
      syncMainControlsFromQuick();

      if (control === dom.quickScenarioScopeSelect) {
        renderQuickScenarioTargetChecklist();
        renderScenarioTargetChecklist();
      }

      saveAppDataStateToStorage?.();
    });
  });

  document.querySelectorAll("[data-quick-scenario-id]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!plots.length) {
        showToast("No hay parcelas para aplicar escenarios. Crea parcelas sorteadas, registra una parcela o importa un archivo.");
        return;
      }

      syncMainControlsFromQuick();
      applyScenarioPreset(button.dataset.quickScenarioId, "quick");
      renderDataQuickAccessSummary();
      renderQuickScenarioTargetChecklist();
      renderQuickScenarioButtons();
    });
  });

  if (dom.quickRandomizeExistingBtn) {
    dom.quickRandomizeExistingBtn.addEventListener("click", () => {
      syncMainControlsFromQuick();
      applyControlledGenerationToExisting("quick");
      renderDataQuickAccessSummary();
      renderQuickScenarioTargetChecklist();
    });
  }

  if (dom.quickAddGeneratedParcelsBtn) {
    dom.quickAddGeneratedParcelsBtn.addEventListener("click", () => {
      syncMainControlsFromQuick();
      addGeneratedParcels("quick");
      renderDataQuickAccessSummary();
      renderQuickScenarioTargetChecklist();
    });
  }

  if (dom.quickOpenDataCenterBtn) {
    dom.quickOpenDataCenterBtn.addEventListener("click", () => {
      closeDataQuickAccessPanel();
      setActiveSection("data");
    });
  }

  if (dom.quickImportFileBtn) {
    dom.quickImportFileBtn.addEventListener("click", () => {
      closeDataQuickAccessPanel();
      dom.excelInput?.click();
    });
  }

  if (dom.quickDownloadTemplateBtn) {
    dom.quickDownloadTemplateBtn.addEventListener("click", downloadTemplate);
  }

  if (dom.quickDownloadReportBtn) {
    dom.quickDownloadReportBtn.addEventListener("click", downloadReport);
  }

  if (dom.quickExportRunsButton) {
    dom.quickExportRunsButton.addEventListener("click", exportSimulationRunHistory);
  }

  if (dom.quickResetBaseDataBtn) {
    dom.quickResetBaseDataBtn.addEventListener("click", confirmAndHardResetSystem);
  }

  if (dom.applySelectedScenarioBtn) {
    dom.applySelectedScenarioBtn.addEventListener("click", applySelectedMainScenarioFromPanel);
  }

  if (dom.hardResetSystemBtn) {
    dom.hardResetSystemBtn.addEventListener("click", confirmAndHardResetSystem);
  }
}

function clearSimulationRunHistory() {
  simulationRuns = [];
  lastScenarioComparison = null;

  saveSimulationRunsToStorage();

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  showToast("Historial de ejecuciones limpiado.");
}

function exportSimulationRunHistory() {
  const rows = getSimulationRunsForExport();

  if (!rows.length) {
    showToast("No hay ejecuciones para exportar.");
    return;
  }

  downloadCsv("historial_ejecuciones_simulacion.csv", rows);
}