let plotRegistrationOptionsBuilt = false;
let plotRegistrationEventsBound = false;
let plotRegistrationHasTriedSubmit = false;
let plotRegistrationActiveStep = "basic";
let plotRegistrationMode = "manual";
let plotManualBatchGroups = [];

const plotRegistrationSteps = ["basic", "readings", "technical", "irrigation", "preview"];

const plotRegistrationNumericRules = {
  soilMoisture: {
    label: "Humedad calibrada del suelo",
    min: 0,
    max: 100,
    decimals: 0,
  },
  soilTemperature: {
    label: "Temperatura del suelo",
    min: 0,
    max: 45,
    decimals: 0,
  },
  temperature: {
    label: "Temperatura ambiente",
    min: 0,
    max: 50,
    decimals: 0,
  },
  airHumidity: {
    label: "Humedad ambiente",
    min: 0,
    max: 100,
    decimals: 0,
  },
  radiation: {
    label: "Radiación solar",
    min: 0,
    max: 100,
    decimals: 0,
  },
  windSpeed: {
    label: "Velocidad del viento",
    min: 0,
    max: 50,
    decimals: 1,
  },
  fieldCapacity: {
    label: "Capacidad de campo",
    min: 10,
    max: 90,
    decimals: 0,
  },
  wiltingPoint: {
    label: "Punto de marchitez",
    min: 0,
    max: 70,
    decimals: 0,
  },
  targetMoisture: {
    label: "Humedad objetivo",
    min: 20,
    max: 90,
    decimals: 0,
  },
  criticalMoisture: {
    label: "Humedad crítica",
    min: 5,
    max: 80,
    decimals: 0,
  },
  sensitivity: {
    label: "Sensibilidad del cultivo",
    min: 0.5,
    max: 2,
    decimals: 2,
  },
  rootDepthCm: {
    label: "Profundidad de raíz",
    min: 5,
    max: 150,
    decimals: 0,
  },
  cropCoefficient: {
    label: "Coeficiente del cultivo Kc",
    min: 0.2,
    max: 1.5,
    decimals: 2,
  },
  hoursSinceLastIrrigation: {
    label: "Horas desde último riego",
    min: 0,
    max: 336,
    decimals: 1,
  },
  minimumIrrigationInterval: {
    label: "Intervalo mínimo de riego",
    min: 1,
    max: 48,
    decimals: 1,
  },
  irrigationEfficiency: {
    label: "Eficiencia del riego",
    min: 0.2,
    max: 1,
    decimals: 2,
  },
  flowLpm: {
    label: "Caudal",
    min: 1,
    max: 10000,
    decimals: 1,
  },
  areaM2: {
    label: "Área de riego",
    min: 1,
    max: 1000000,
    decimals: 0,
  },
};

function getPlotFormField(key) {
  return dom.plotRegistrationForm?.querySelector(`[data-plot-field="${key}"]`) || null;
}

function setPlotFormValue(key, value) {
  const field = getPlotFormField(key);
  if (!field) return;
  field.value = value;
}

function getPlotFormValue(key) {
  const field = getPlotFormField(key);
  return field ? field.value : "";
}

function getPlotFormNumber(key, fallback = 0) {
  const rawValue = String(getPlotFormValue(key) ?? "").trim();

  if (rawValue === "") return fallback;

  const number = Number(rawValue.replace(",", "."));

  return Number.isFinite(number) ? number : fallback;
}

function parsePlotNumber(key) {
  const rawValue = String(getPlotFormValue(key) ?? "").trim();

  if (rawValue === "") return null;

  const number = Number(rawValue.replace(",", "."));

  return Number.isFinite(number) ? number : null;
}

function getPlotRegistrationStepSections() {
  return Array.from(dom.plotRegistrationForm?.querySelectorAll("[data-plot-step]") || []);
}

function getPlotRegistrationStepTabs() {
  return Array.from(dom.plotRegistrationForm?.querySelectorAll("[data-plot-step-target]") || []);
}

function getPlotRegistrationModeButtons() {
  return Array.from(dom.plotRegistrationForm?.querySelectorAll("[data-plot-mode]") || []);
}

function updatePlotRegistrationOptionalSections() {
  const readingsEnabled = Boolean(dom.plotCustomizeReadings?.checked);
  const technicalEnabled = Boolean(dom.plotCustomizeTechnical?.checked);

  dom.plotRegistrationForm?.querySelectorAll('[data-optional-body="readings"]').forEach((section) => {
    section.hidden = !readingsEnabled;
  });

  dom.plotRegistrationForm?.querySelectorAll('[data-optional-message="readings"]').forEach((section) => {
    section.hidden = readingsEnabled;
  });

  dom.plotRegistrationForm?.querySelectorAll('[data-optional-body="technical"]').forEach((section) => {
    section.hidden = !technicalEnabled;
  });

  dom.plotRegistrationForm?.querySelectorAll('[data-optional-message="technical"]').forEach((section) => {
    section.hidden = technicalEnabled;
  });
}

function setPlotRegistrationMode(mode = "manual") {
  const safeMode = mode === "generated" ? "generated" : "manual";
  plotRegistrationMode = safeMode;

  if (dom.plotManualModePanel) dom.plotManualModePanel.hidden = safeMode !== "manual";
  if (dom.plotGeneratedModePanel) dom.plotGeneratedModePanel.hidden = safeMode !== "generated";

  getPlotRegistrationModeButtons().forEach((button) => {
    const active = button.dataset.plotMode === safeMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });

  if (dom.plotRegistrationErrors) {
    dom.plotRegistrationErrors.hidden = true;
    dom.plotRegistrationErrors.innerHTML = "";
  }

  if (safeMode === "manual") {
    setPlotRegistrationStep(plotRegistrationActiveStep);
    renderPlotRegistrationPreview();
  } else {
    showPlotRegistrationErrors([]);
  }
}

function setPlotRegistrationStep(step) {
  const safeStep = plotRegistrationSteps.includes(step) ? step : "basic";
  plotRegistrationActiveStep = safeStep;

  getPlotRegistrationStepSections().forEach((section) => {
    section.hidden = section.dataset.plotStep !== safeStep;
  });

  getPlotRegistrationStepTabs().forEach((button) => {
    const active = button.dataset.plotStepTarget === safeStep;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "step" : "false");
  });

  const currentIndex = plotRegistrationSteps.indexOf(safeStep);

  if (dom.plotRegistrationPrevStepBtn) {
    dom.plotRegistrationPrevStepBtn.disabled = currentIndex <= 0;
  }

  if (dom.plotRegistrationNextStepBtn) {
    dom.plotRegistrationNextStepBtn.hidden = safeStep === "preview";
  }

  if (dom.plotRegistrationSubmitBtn) {
    const batchEnabled = Boolean(dom.plotManualBatchToggle?.checked);
    dom.plotRegistrationSubmitBtn.hidden = safeStep !== "preview";
    dom.plotRegistrationSubmitBtn.textContent = batchEnabled ? "Guardar parcelas" : "Guardar parcela";
  }

  if (safeStep === "preview") {
    renderPlotRegistrationPreview();
  }

  updatePlotRegistrationOptionalSections();
}

function movePlotRegistrationStep(direction = 1) {
  const currentIndex = plotRegistrationSteps.indexOf(plotRegistrationActiveStep);
  const nextIndex = clamp(currentIndex + direction, 0, plotRegistrationSteps.length - 1);
  setPlotRegistrationStep(plotRegistrationSteps[nextIndex]);
}

function setSelectOptions(select, values, getLabel = (value) => value) {
  if (!select) return;

  select.innerHTML = values
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(getLabel(value))}</option>`)
    .join("");
}

function getSelectOptionsHtml(values, selectedValue, getLabel = (value) => value) {
  return values
    .map((value) => {
      const selected = String(value) === String(selectedValue) ? "selected" : "";
      return `<option value="${escapeHtml(value)}" ${selected}>${escapeHtml(getLabel(value))}</option>`;
    })
    .join("");
}

function populatePlotRegistrationOptions() {
  if (!dom.plotRegistrationForm || plotRegistrationOptionsBuilt) return;

  setSelectOptions(getPlotFormField("crop"), Object.keys(cropProfiles));
  setSelectOptions(getPlotFormField("cropStage"), ["inicial", "desarrollo", "media", "maduracion"]);
  setSelectOptions(getPlotFormField("soilType"), Object.keys(soilProfiles));

  setSelectOptions(
    getPlotFormField("environmentProfile"),
    Object.keys(environmentProfiles),
    (key) => environmentProfiles[key]?.label || key
  );

  plotRegistrationOptionsBuilt = true;
}

function getMidpoint(range, decimals = 0) {
  if (!Array.isArray(range) || range.length < 2) return 0;

  const value = (Number(range[0]) + Number(range[1])) / 2;

  return decimals ? round(value, decimals) : Math.round(value);
}

function getPlotRegistrationSelectedProfiles() {
  const cropKey = getPlotFormValue("crop") || "Hortalizas";
  const cropStage = getPlotFormValue("cropStage") || "media";
  const soilKey = getPlotFormValue("soilType") || "Franco";
  const environmentKey = getPlotFormValue("environmentProfile") || selectedEnvironmentProfile || "templadoEstable";

  return {
    cropKey: cropProfiles[cropKey] ? cropKey : "Hortalizas",
    cropStage,
    soilKey: soilProfiles[soilKey] ? soilKey : "Franco",
    environmentKey: environmentProfiles[environmentKey] ? environmentKey : "templadoEstable",
  };
}

function getSuggestedSoilMoisture(crop, soil) {
  const target = Number(crop?.targetMoisture || 45);
  const fieldCapacity = Number(soil?.fieldCapacity || 50);
  const wiltingPoint = Number(soil?.wiltingPoint || 18);

  return Math.round(
    clamp(
      Math.min(target - 7, fieldCapacity - 2),
      wiltingPoint + 3,
      fieldCapacity - 1
    )
  );
}

function getPlotRegistrationCoherentMoistureValues(cropKey, soilKey) {
  if (typeof getCoherentMoistureSettings === "function") {
    return getCoherentMoistureSettings(cropKey, soilKey);
  }

  const crop = cropProfiles[cropKey] || cropProfiles.Hortalizas;
  const soil = soilProfiles[soilKey] || soilProfiles.Franco;
  const fieldCapacity = Number(soil.fieldCapacity || 52);
  const wiltingPoint = Number(soil.wiltingPoint || 22);
  const targetMoisture = Math.round(clamp(crop.targetMoisture, wiltingPoint + 3, fieldCapacity - 1));
  const criticalMoisture = Math.round(clamp(crop.criticalMoisture, wiltingPoint + 1, targetMoisture - 1));

  return { fieldCapacity, wiltingPoint, targetMoisture, criticalMoisture };
}

function applyPlotRegistrationDefaults(scope = "all") {
  if (!dom.plotRegistrationForm) return;

  const { cropKey, cropStage, soilKey, environmentKey } = getPlotRegistrationSelectedProfiles();

  const crop = cropProfiles[cropKey] || cropProfiles.Hortalizas;
  const soil = soilProfiles[soilKey] || soilProfiles.Franco;
  const environment = environmentProfiles[environmentKey] || environmentProfiles.templadoEstable;
  const moistureDefaults = getPlotRegistrationCoherentMoistureValues(cropKey, soilKey);

  if (scope === "all") {
    if (!getPlotFormValue("name")) {
      setPlotFormValue("name", `Parcela ${plots.length + 1}`);
    }

    setPlotFormValue("crop", cropKey);
    setPlotFormValue("cropStage", cropStage);
    setPlotFormValue("soilType", soilKey);
    setPlotFormValue("environmentProfile", environmentKey);
  }

  if (["all", "crop"].includes(scope)) {
    setPlotFormValue("targetMoisture", moistureDefaults.targetMoisture);
    setPlotFormValue("criticalMoisture", moistureDefaults.criticalMoisture);
    setPlotFormValue("sensitivity", crop.sensitivity);
    setPlotFormValue("rootDepthCm", crop.rootDepthCm);
    setPlotFormValue("cropCoefficient", getCropCoefficientFromProfile(cropKey, cropStage));
    setPlotFormValue("soilMoisture", getSuggestedSoilMoisture({ ...crop, targetMoisture: moistureDefaults.targetMoisture }, soil));
  }

  if (["all", "cropStage"].includes(scope)) {
    setPlotFormValue("cropCoefficient", getCropCoefficientFromProfile(cropKey, cropStage));
  }

  if (["all", "soil"].includes(scope)) {
    setPlotFormValue("fieldCapacity", moistureDefaults.fieldCapacity);
    setPlotFormValue("wiltingPoint", moistureDefaults.wiltingPoint);
    setPlotFormValue("targetMoisture", moistureDefaults.targetMoisture);
    setPlotFormValue("criticalMoisture", moistureDefaults.criticalMoisture);
    setPlotFormValue("minimumIrrigationInterval", soil.minimumIrrigationInterval);
    setPlotFormValue("soilMoisture", getSuggestedSoilMoisture({ ...crop, targetMoisture: moistureDefaults.targetMoisture }, soil));
  }

  if (["all", "environment"].includes(scope)) {
    setPlotFormValue("temperature", getMidpoint(environment.temperature));
    setPlotFormValue("airHumidity", getMidpoint(environment.airHumidity));
    setPlotFormValue("soilTemperature", getMidpoint(environment.soilTemperature));
    setPlotFormValue("radiation", getMidpoint(environment.radiation));
    setPlotFormValue("windSpeed", getMidpoint(environment.windSpeed, 1));
  }

  if (scope === "all") {
    setPlotFormValue("hoursSinceLastIrrigation", Math.max(soil.minimumIrrigationInterval + 1, 6));
    setPlotFormValue("irrigationEfficiency", 0.82);
    setPlotFormValue("flowLpm", 100);
    setPlotFormValue("areaM2", 300);
  }

  updatePlotRegistrationValidationState();
  renderPlotRegistrationPreview();
  renderPlotManualBatchSummary();
}

function normalizePlotDraftRelations(draft) {
  const normalized = { ...draft };

  if (normalized.fieldCapacity <= normalized.wiltingPoint) {
    normalized.fieldCapacity = Math.min(90, normalized.wiltingPoint + 1);
  }

  if (normalized.criticalMoisture <= normalized.wiltingPoint) {
    normalized.criticalMoisture = Math.min(80, normalized.wiltingPoint + 2);
  }

  if (normalized.targetMoisture <= normalized.criticalMoisture) {
    normalized.targetMoisture = Math.min(90, normalized.criticalMoisture + 1);
  }

  if (normalized.targetMoisture > normalized.fieldCapacity) {
    normalized.targetMoisture = Math.max(normalized.criticalMoisture + 1, normalized.fieldCapacity - 1);
  }

  normalized.soilMoisture = clamp(normalized.soilMoisture, 0, 100);
  normalized.lastIrrigation = `${normalized.hoursSinceLastIrrigation} h atrás`;

  return normalized;
}

function getPlotRegistrationDraft(options = {}) {
  const { normalizeRelations = true } = options;
  const { cropKey, cropStage, soilKey, environmentKey } = getPlotRegistrationSelectedProfiles();

  const crop = cropProfiles[cropKey] || cropProfiles.Hortalizas;
  const soil = soilProfiles[soilKey] || soilProfiles.Franco;

  const draft = {
    id: Date.now(),
    name: String(getPlotFormValue("name") || "").trim(),
    crop: cropKey,
    cropStage,
    soilType: soilKey,
    environmentProfile: environmentKey,
    soilMoisture: Math.round(clamp(getPlotFormNumber("soilMoisture", crop.targetMoisture), 0, 100)),
    fieldCapacity: Math.round(clamp(getPlotFormNumber("fieldCapacity", soil.fieldCapacity), 10, 90)),
    wiltingPoint: Math.round(clamp(getPlotFormNumber("wiltingPoint", soil.wiltingPoint), 0, 70)),
    soilTemperature: Math.round(clamp(getPlotFormNumber("soilTemperature", 23), 0, 45)),
    temperature: Math.round(clamp(getPlotFormNumber("temperature", 26), 0, 50)),
    airHumidity: Math.round(clamp(getPlotFormNumber("airHumidity", 55), 0, 100)),
    radiation: Math.round(clamp(getPlotFormNumber("radiation", 70), 0, 100)),
    windSpeed: round(clamp(getPlotFormNumber("windSpeed", 9), 0, 50), 1),
    targetMoisture: Math.round(clamp(getPlotFormNumber("targetMoisture", crop.targetMoisture), 20, 90)),
    criticalMoisture: Math.round(clamp(getPlotFormNumber("criticalMoisture", crop.criticalMoisture), 5, 80)),
    sensitivity: round(clamp(getPlotFormNumber("sensitivity", crop.sensitivity), 0.5, 2), 2),
    rootDepthCm: Math.round(clamp(getPlotFormNumber("rootDepthCm", crop.rootDepthCm), 5, 150)),
    cropCoefficient: round(
      clamp(getPlotFormNumber("cropCoefficient", getCropCoefficientFromProfile(cropKey, cropStage)), 0.2, 1.5),
      2
    ),
    hoursSinceLastIrrigation: round(clamp(getPlotFormNumber("hoursSinceLastIrrigation", 8), 0, 336), 1),
    minimumIrrigationInterval: round(
      clamp(getPlotFormNumber("minimumIrrigationInterval", soil.minimumIrrigationInterval), 1, 48),
      1
    ),
    irrigationEfficiency: round(clamp(getPlotFormNumber("irrigationEfficiency", 0.82), 0.2, 1), 2),
    flowLpm: round(clamp(getPlotFormNumber("flowLpm", 100), 1, 10000), 1),
    areaM2: Math.round(clamp(getPlotFormNumber("areaM2", 300), 1, 1000000)),
    lastSimulationIrrigationStep: null,
    source: "manual",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    history: [],
  };

  draft.lastIrrigation = `${draft.hoursSinceLastIrrigation} h atrás`;

  if (normalizeRelations && typeof normalizePlotTechnicalProfile === "function") {
    normalizePlotTechnicalProfile(draft);
  }

  return normalizeRelations ? normalizePlotDraftRelations(draft) : draft;
}

function createDefaultPlotBatchGroup(index = plotManualBatchGroups.length + 1) {
  const { cropKey, cropStage, soilKey, environmentKey } = getPlotRegistrationSelectedProfiles();

  return {
    id: `batch-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    namePrefix: `Grupo ${index}`,
    count: 1,
    crop: cropKey,
    cropStage,
    soilType: soilKey,
    environmentProfile: environmentKey,
    areaM2: getPlotFormNumber("areaM2", 300),
    flowLpm: getPlotFormNumber("flowLpm", 100),
    irrigationEfficiency: getPlotFormNumber("irrigationEfficiency", 0.82),
  };
}

function readPlotManualBatchGroupsFromDOM() {
  if (!dom.plotManualBatchList) return plotManualBatchGroups;

  const cards = Array.from(dom.plotManualBatchList.querySelectorAll("[data-batch-group-id]"));

  return cards.map((card, index) => {
    const getValue = (field, fallback = "") => {
      const input = card.querySelector(`[data-batch-field="${field}"]`);
      return input ? input.value : fallback;
    };

    return {
      id: card.dataset.batchGroupId,
      namePrefix: String(getValue("namePrefix", `Grupo ${index + 1}`)).trim(),
      count: Math.max(1, Math.round(Number(getValue("count", 1)) || 1)),
      crop: getValue("crop", "Hortalizas"),
      cropStage: getValue("cropStage", "media"),
      soilType: getValue("soilType", "Franco"),
      environmentProfile: getValue("environmentProfile", selectedEnvironmentProfile || "templadoEstable"),
      areaM2: Math.max(1, Number(getValue("areaM2", 300)) || 300),
      flowLpm: Math.max(1, Number(getValue("flowLpm", 100)) || 100),
      irrigationEfficiency: clamp(Number(getValue("irrigationEfficiency", 0.82)) || 0.82, 0.2, 1),
    };
  });
}

function getPlotManualBatchGroups() {
  plotManualBatchGroups = readPlotManualBatchGroupsFromDOM();
  return plotManualBatchGroups;
}

function renderPlotManualBatchSummary() {
  if (!dom.plotManualBatchSummary) return;

  const groups = getPlotManualBatchGroups();
  const total = groups.reduce((sum, group) => sum + Number(group.count || 0), 0);

  dom.plotManualBatchSummary.textContent = groups.length
    ? `${groups.length} grupo(s) · ${total} parcela(s) por crear.`
    : "Sin grupos configurados.";
}

function renderPlotManualBatchGroups() {
  if (!dom.plotManualBatchList) return;

  if (!plotManualBatchGroups.length) {
    plotManualBatchGroups = [createDefaultPlotBatchGroup(1)];
  }

  const cropOptions = Object.keys(cropProfiles);
  const stageOptions = ["inicial", "desarrollo", "media", "maduracion"];
  const soilOptions = Object.keys(soilProfiles);
  const environmentOptions = Object.keys(environmentProfiles);

  dom.plotManualBatchList.innerHTML = plotManualBatchGroups
    .map((group, index) => `
      <article class="manual-batch-card" data-batch-group-id="${escapeHtml(group.id)}">
        <div class="manual-batch-card-head">
          <strong>Grupo ${index + 1}</strong>
          <button class="ghost-btn small-btn" type="button" data-remove-batch-group="${escapeHtml(group.id)}">
            Quitar
          </button>
        </div>

        <div class="manual-batch-grid">
          <label>
            Nombre base
            <input type="text" data-batch-field="namePrefix" value="${escapeHtml(group.namePrefix)}" />
          </label>

          <label>
            Cantidad
            <input type="number" data-batch-field="count" min="1" max="100" step="1" value="${group.count}" />
          </label>

          <label>
            Cultivo
            <select data-batch-field="crop">
              ${getSelectOptionsHtml(cropOptions, group.crop)}
            </select>
          </label>

          <label>
            Etapa
            <select data-batch-field="cropStage">
              ${getSelectOptionsHtml(stageOptions, group.cropStage)}
            </select>
          </label>

          <label>
            Suelo
            <select data-batch-field="soilType">
              ${getSelectOptionsHtml(soilOptions, group.soilType)}
            </select>
          </label>

          <label>
            Ambiente
            <select data-batch-field="environmentProfile">
              ${getSelectOptionsHtml(environmentOptions, group.environmentProfile, (key) => environmentProfiles[key]?.label || key)}
            </select>
          </label>

          <label>
            Área (m²)
            <input type="number" data-batch-field="areaM2" min="1" max="1000000" step="1" value="${group.areaM2}" />
          </label>

          <label>
            Caudal (L/min)
            <input type="number" data-batch-field="flowLpm" min="1" max="10000" step="1" value="${group.flowLpm}" />
          </label>

          <label>
            Eficiencia
            <input type="number" data-batch-field="irrigationEfficiency" min="0.2" max="1" step="0.01" value="${group.irrigationEfficiency}" />
          </label>
        </div>
      </article>
    `)
    .join("");

  dom.plotManualBatchList.querySelectorAll("[data-remove-batch-group]").forEach((button) => {
    button.addEventListener("click", () => {
      plotManualBatchGroups = getPlotManualBatchGroups().filter((group) => group.id !== button.dataset.removeBatchGroup);
      if (!plotManualBatchGroups.length) plotManualBatchGroups = [createDefaultPlotBatchGroup(1)];
      renderPlotManualBatchGroups();
      renderPlotRegistrationPreview();
    });
  });

  dom.plotManualBatchList.querySelectorAll("[data-batch-field]").forEach((field) => {
    field.addEventListener("input", () => {
      plotManualBatchGroups = getPlotManualBatchGroups();
      renderPlotManualBatchSummary();
      renderPlotRegistrationPreview();
    });

    field.addEventListener("change", () => {
      plotManualBatchGroups = getPlotManualBatchGroups();
      renderPlotManualBatchSummary();
      renderPlotRegistrationPreview();
    });
  });

  renderPlotManualBatchSummary();
}

function updatePlotManualBatchVisibility() {
  const enabled = Boolean(dom.plotManualBatchToggle?.checked);

  if (dom.plotManualBatchBuilder) {
    dom.plotManualBatchBuilder.hidden = !enabled;
  }

  if (enabled && !plotManualBatchGroups.length) {
    plotManualBatchGroups = [createDefaultPlotBatchGroup(1)];
  }

  if (enabled) {
    renderPlotManualBatchGroups();
  }

  if (dom.plotRegistrationSubmitBtn) {
    dom.plotRegistrationSubmitBtn.textContent = enabled ? "Guardar parcelas" : "Guardar parcela";
  }

  renderPlotRegistrationPreview();
}

function createPlotDraftFromBatchGroup(group, indexInGroup = 0) {
  const cropKey = cropProfiles[group.crop] ? group.crop : "Hortalizas";
  const cropStage = group.cropStage || "media";
  const soilKey = soilProfiles[group.soilType] ? group.soilType : "Franco";
  const environmentKey = environmentProfiles[group.environmentProfile]
    ? group.environmentProfile
    : selectedEnvironmentProfile || "templadoEstable";

  const crop = cropProfiles[cropKey] || cropProfiles.Hortalizas;
  const soil = soilProfiles[soilKey] || soilProfiles.Franco;
  const environment = environmentProfiles[environmentKey] || environmentProfiles.templadoEstable;
  const moistureDefaults = getPlotRegistrationCoherentMoistureValues(cropKey, soilKey);

  const customizeReadings = Boolean(dom.plotCustomizeReadings?.checked);
  const customizeTechnical = Boolean(dom.plotCustomizeTechnical?.checked);

  const groupName = group.count > 1
    ? `${group.namePrefix} ${indexInGroup + 1}`
    : group.namePrefix;

  const draft = {
    id: Date.now() + indexInGroup,
    name: String(groupName || "").trim(),
    crop: cropKey,
    cropStage,
    soilType: soilKey,
    environmentProfile: environmentKey,

    soilMoisture: customizeReadings
      ? Math.round(clamp(getPlotFormNumber("soilMoisture", crop.targetMoisture), 0, 100))
      : getSuggestedSoilMoisture({ ...crop, targetMoisture: moistureDefaults.targetMoisture }, soil),

    soilTemperature: customizeReadings
      ? Math.round(clamp(getPlotFormNumber("soilTemperature", getMidpoint(environment.soilTemperature)), 0, 45))
      : getMidpoint(environment.soilTemperature),

    temperature: customizeReadings
      ? Math.round(clamp(getPlotFormNumber("temperature", getMidpoint(environment.temperature)), 0, 50))
      : getMidpoint(environment.temperature),

    airHumidity: customizeReadings
      ? Math.round(clamp(getPlotFormNumber("airHumidity", getMidpoint(environment.airHumidity)), 0, 100))
      : getMidpoint(environment.airHumidity),

    radiation: customizeReadings
      ? Math.round(clamp(getPlotFormNumber("radiation", getMidpoint(environment.radiation)), 0, 100))
      : getMidpoint(environment.radiation),

    windSpeed: customizeReadings
      ? round(clamp(getPlotFormNumber("windSpeed", getMidpoint(environment.windSpeed, 1)), 0, 50), 1)
      : getMidpoint(environment.windSpeed, 1),

    fieldCapacity: customizeTechnical
      ? Math.round(clamp(getPlotFormNumber("fieldCapacity", moistureDefaults.fieldCapacity), 10, 90))
      : moistureDefaults.fieldCapacity,

    wiltingPoint: customizeTechnical
      ? Math.round(clamp(getPlotFormNumber("wiltingPoint", moistureDefaults.wiltingPoint), 0, 70))
      : moistureDefaults.wiltingPoint,

    targetMoisture: customizeTechnical
      ? Math.round(clamp(getPlotFormNumber("targetMoisture", moistureDefaults.targetMoisture), 20, 90))
      : moistureDefaults.targetMoisture,

    criticalMoisture: customizeTechnical
      ? Math.round(clamp(getPlotFormNumber("criticalMoisture", moistureDefaults.criticalMoisture), 5, 80))
      : moistureDefaults.criticalMoisture,

    sensitivity: customizeTechnical
      ? round(clamp(getPlotFormNumber("sensitivity", crop.sensitivity), 0.5, 2), 2)
      : crop.sensitivity,

    rootDepthCm: customizeTechnical
      ? Math.round(clamp(getPlotFormNumber("rootDepthCm", crop.rootDepthCm), 5, 150))
      : crop.rootDepthCm,

    cropCoefficient: customizeTechnical
      ? round(clamp(getPlotFormNumber("cropCoefficient", getCropCoefficientFromProfile(cropKey, cropStage)), 0.2, 1.5), 2)
      : round(getCropCoefficientFromProfile(cropKey, cropStage), 2),

    hoursSinceLastIrrigation: round(clamp(getPlotFormNumber("hoursSinceLastIrrigation", Math.max(soil.minimumIrrigationInterval + 1, 6)), 0, 336), 1),
    minimumIrrigationInterval: round(clamp(getPlotFormNumber("minimumIrrigationInterval", soil.minimumIrrigationInterval), 1, 48), 1),
    irrigationEfficiency: round(clamp(Number(group.irrigationEfficiency || 0.82), 0.2, 1), 2),
    flowLpm: round(clamp(Number(group.flowLpm || 100), 1, 10000), 1),
    areaM2: Math.round(clamp(Number(group.areaM2 || 300), 1, 1000000)),

    lastSimulationIrrigationStep: null,
    source: "manual-batch",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    history: [],
  };

  draft.lastIrrigation = `${draft.hoursSinceLastIrrigation} h atrás`;

  if (typeof normalizePlotTechnicalProfile === "function") {
    normalizePlotTechnicalProfile(draft);
  }

  return normalizePlotDraftRelations(draft);
}

function validatePlotManualBatchGroups(groups) {
  const errors = [];

  if (!groups.length) {
    errors.push({
      field: "manualBatch",
      message: "Agrega al menos un grupo de parcelas.",
    });
    return errors;
  }

  groups.forEach((group, index) => {
    const groupLabel = `Grupo ${index + 1}`;

    if (!String(group.namePrefix || "").trim()) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: el nombre base es obligatorio.`,
      });
    }

    if (!Number.isFinite(Number(group.count)) || Number(group.count) < 1) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: la cantidad debe ser mayor o igual a 1.`,
      });
    }

    if (!cropProfiles[group.crop]) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: cultivo inválido.`,
      });
    }

    if (!soilProfiles[group.soilType]) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: suelo inválido.`,
      });
    }

    if (!environmentProfiles[group.environmentProfile]) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: ambiente inválido.`,
      });
    }

    if (Number(group.areaM2) <= 0) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: el área debe ser mayor a cero.`,
      });
    }

    if (Number(group.flowLpm) <= 0) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: el caudal debe ser mayor a cero.`,
      });
    }

    if (Number(group.irrigationEfficiency) < 0.2 || Number(group.irrigationEfficiency) > 1) {
      errors.push({
        field: "manualBatch",
        message: `${groupLabel}: la eficiencia debe estar entre 0.2 y 1.`,
      });
    }
  });

  return errors;
}

function getPlotRegistrationValidationErrors() {
  const errors = [];
  const rawDraft = getPlotRegistrationDraft({ normalizeRelations: false });
  const name = String(getPlotFormValue("name") || "").trim();

  if (!name && !dom.plotManualBatchToggle?.checked) {
    errors.push({
      field: "name",
      message: "El nombre de la parcela es obligatorio.",
    });
  }

  Object.entries(plotRegistrationNumericRules).forEach(([fieldKey, rule]) => {
    const value = parsePlotNumber(fieldKey);

    if (value === null) {
      errors.push({
        field: fieldKey,
        message: `${rule.label} es obligatorio y debe ser un número válido.`,
      });
      return;
    }

    if (value < rule.min || value > rule.max) {
      errors.push({
        field: fieldKey,
        message: `${rule.label} debe estar entre ${rule.min} y ${rule.max}.`,
      });
    }
  });

  if (rawDraft.fieldCapacity <= rawDraft.wiltingPoint) {
    errors.push({
      field: "fieldCapacity",
      message: "La capacidad de campo debe ser mayor que el punto de marchitez.",
    });
  }

  if (rawDraft.criticalMoisture <= rawDraft.wiltingPoint) {
    errors.push({
      field: "criticalMoisture",
      message: "La humedad crítica debe ser mayor que el punto de marchitez.",
    });
  }

  if (rawDraft.targetMoisture <= rawDraft.criticalMoisture) {
    errors.push({
      field: "targetMoisture",
      message: "La humedad objetivo debe ser mayor que la humedad crítica.",
    });
  }

  if (rawDraft.targetMoisture > rawDraft.fieldCapacity) {
    errors.push({
      field: "targetMoisture",
      message: "La humedad objetivo no debe superar la capacidad de campo.",
    });
  }

  if (rawDraft.soilMoisture < rawDraft.wiltingPoint) {
    errors.push({
      field: "soilMoisture",
      message: "La humedad inicial no debería estar por debajo del punto de marchitez.",
    });
  }

  if (dom.plotManualBatchToggle?.checked) {
    errors.push(...validatePlotManualBatchGroups(getPlotManualBatchGroups()));
  }

  return errors;
}

function getPlotRegistrationWarnings(plot) {
  const warnings = [];

  if (!plot.name) {
    warnings.push("Escribe un nombre para identificar esta parcela dentro del dashboard.");
  }

  if (plot.soilMoisture <= plot.criticalMoisture) {
    warnings.push("La parcela entrará al sistema en posible estado crítico por humedad baja.");
  }

  if (plot.soilMoisture >= plot.fieldCapacity) {
    warnings.push("La humedad inicial está cerca o por encima de capacidad de campo; probablemente no se recomendará riego.");
  }

  if (plot.hoursSinceLastIrrigation < plot.minimumIrrigationInterval) {
    warnings.push("El intervalo mínimo todavía no se cumple; el modelo podría retener el riego aunque exista demanda.");
  }

  if (plot.irrigationEfficiency < 0.55) {
    warnings.push("La eficiencia de riego es baja. El volumen bruto requerido puede aumentar considerablemente.");
  }

  if (plot.areaM2 > 50000 && plot.flowLpm < 50) {
    warnings.push("El área es alta frente al caudal. El tiempo de riego sugerido podría ser elevado.");
  }

  return warnings;
}

function setPlotRegistrationFieldErrorStates(errors) {
  if (!dom.plotRegistrationForm) return;

  const errorFields = new Set(errors.map((error) => error.field));

  dom.plotRegistrationForm.querySelectorAll("[data-plot-field]").forEach((field) => {
    const hasError = errorFields.has(field.dataset.plotField);

    field.classList.toggle("is-invalid", hasError);
    field.setAttribute("aria-invalid", hasError ? "true" : "false");
  });
}

function showPlotRegistrationErrors(errors = []) {
  setPlotRegistrationFieldErrorStates(errors);

  if (!dom.plotRegistrationErrors) {
    if (errors.length) showToast(errors[0].message);
    return;
  }

  if (!errors.length) {
    dom.plotRegistrationErrors.hidden = true;
    dom.plotRegistrationErrors.innerHTML = "";
    return;
  }

  dom.plotRegistrationErrors.hidden = false;
  dom.plotRegistrationErrors.innerHTML = `
    <strong>No se pudo registrar la parcela</strong>
    <p>Revisa los siguientes puntos antes de guardar:</p>
    <ul>
      ${errors.map((error) => `<li>${escapeHtml(error.message)}</li>`).join("")}
    </ul>
  `;
}

function updatePlotRegistrationValidationState() {
  if (!plotRegistrationHasTriedSubmit) {
    setPlotRegistrationFieldErrorStates([]);
    return;
  }

  const errors = getPlotRegistrationValidationErrors();
  showPlotRegistrationErrors(errors);
}

function renderPlotRegistrationSinglePreview() {
  const rawDraft = getPlotRegistrationDraft({ normalizeRelations: false });
  const draft = normalizePlotDraftRelations(rawDraft);
  const index = getIrrigationIndex(draft);
  const soil = soilProfiles[draft.soilType] || soilProfiles.Franco;
  const crop = cropProfiles[draft.crop] || cropProfiles.Hortalizas;
  const profile = environmentProfiles[draft.environmentProfile] || environmentProfiles.templadoEstable;
  const hardErrors = getPlotRegistrationValidationErrors();
  const warnings = getPlotRegistrationWarnings(rawDraft);

  return `
    <div class="preview-head">
      <div>
        <strong>${escapeHtml(draft.name || "Parcela sin nombre")}</strong>
        <span>
          ${escapeHtml(draft.crop)} · etapa ${escapeHtml(draft.cropStage)} ·
          ${escapeHtml(draft.soilType)} · ${escapeHtml(profile.label)}
        </span>
      </div>
      <span class="status-pill ${getStatusClass(index.status)}">${index.status}</span>
    </div>

    <div class="preview-decision-card ${getDecisionClass(index.decision)}">
      <span>Decisión inicial estimada</span>
      <strong>${escapeHtml(index.decision)}</strong>
      <p>
        INR ${index.score}/100 · Agua disponible ${index.availableWater}% ·
        Déficit ${index.deficitToTargetMm} mm.
      </p>
    </div>

    <div class="preview-grid">
      <div><span>Humedad actual</span><strong>${draft.soilMoisture}%</strong></div>
      <div><span>Humedad objetivo</span><strong>${draft.targetMoisture}%</strong></div>
      <div><span>Humedad crítica</span><strong>${draft.criticalMoisture}%</strong></div>
      <div><span>Capacidad de campo</span><strong>${draft.fieldCapacity}%</strong></div>

      <div><span>Punto de marchitez</span><strong>${draft.wiltingPoint}%</strong></div>
      <div><span>Profundidad raíz</span><strong>${draft.rootDepthCm} cm</strong></div>
      <div><span>Coeficiente Kc</span><strong>${draft.cropCoefficient}</strong></div>
      <div><span>Sensibilidad</span><strong>${draft.sensitivity}</strong></div>

      <div><span>Temperatura ambiente</span><strong>${draft.temperature}°C</strong></div>
      <div><span>Humedad ambiente</span><strong>${draft.airHumidity}%</strong></div>
      <div><span>Radiación</span><strong>${draft.radiation}/100</strong></div>
      <div><span>Viento</span><strong>${draft.windSpeed} km/h</strong></div>

      <div><span>Área</span><strong>${formatNumber.format(draft.areaM2)} m²</strong></div>
      <div><span>Caudal</span><strong>${draft.flowLpm} L/min</strong></div>
      <div><span>Eficiencia</span><strong>${Math.round(draft.irrigationEfficiency * 100)}%</strong></div>
      <div><span>Intervalo mínimo</span><strong>${draft.minimumIrrigationInterval} h</strong></div>

      <div><span>ETc estimada</span><strong>${index.evapotranspiration} mm/día</strong></div>
      <div><span>Lámina neta</span><strong>${index.netRequiredMm} mm</strong></div>
      <div><span>Volumen sugerido</span><strong>${formatLiters(index.recommendedWater)}</strong></div>
      <div><span>Tiempo sugerido</span><strong>${index.recommendedMinutes} min</strong></div>
    </div>

    <div class="preview-technical-note">
      <strong>Lectura técnica</strong>
      <p>
        ${escapeHtml(soil.soilBehaviorProfile || "Perfil de suelo configurado")}.
        Cultivo ${escapeHtml(draft.crop)} con objetivo de humedad ${crop.targetMoisture}%.
        El volumen depende del área, la eficiencia y el déficit hídrico calculado.
      </p>
    </div>

    ${
      index.reasons?.length
        ? `
          <div class="preview-reasons">
            <strong>Motivos de la decisión</strong>
            ${index.reasons.map((reason) => `<p>${escapeHtml(reason)}</p>`).join("")}
          </div>
        `
        : ""
    }

    ${
      hardErrors.length
        ? `<div class="preview-error">${hardErrors.map((error) => escapeHtml(error.message)).join("<br>")}</div>`
        : warnings.length
          ? `<div class="preview-warning">${warnings.map(escapeHtml).join("<br>")}</div>`
          : `<div class="preview-ok">Los datos técnicos son coherentes para guardar la parcela.</div>`
    }
  `;
}

function renderPlotRegistrationBatchPreview() {
  const groups = getPlotManualBatchGroups();
  const errors = getPlotRegistrationValidationErrors();

  if (!groups.length) {
    return `<div class="preview-warning">Agrega al menos un grupo para crear parcelas por lote.</div>`;
  }

  const totalPlots = groups.reduce((sum, group) => sum + Number(group.count || 0), 0);

  const groupRows = groups.map((group, index) => {
    const firstDraft = createPlotDraftFromBatchGroup(group, 0);
    const irrigationIndex = getIrrigationIndex(firstDraft);
    const profile = environmentProfiles[firstDraft.environmentProfile] || environmentProfiles.templadoEstable;

    return `
      <p>
        <strong>${escapeHtml(group.namePrefix || `Grupo ${index + 1}`)}</strong>:
        ${group.count} parcela(s) · ${escapeHtml(firstDraft.crop)} · ${escapeHtml(firstDraft.soilType)} ·
        ${escapeHtml(profile.label)} · INR estimado ${irrigationIndex.score}/100 · ${escapeHtml(irrigationIndex.decision)}.
      </p>
    `;
  }).join("");

  return `
    <div class="preview-batch-summary">
      <strong>Resumen de creación por grupos</strong>
      <p>Se crearán ${totalPlots} parcela(s) distribuidas en ${groups.length} grupo(s).</p>
      ${groupRows}
    </div>

    ${
      errors.length
        ? `<div class="preview-error">${errors.map((error) => escapeHtml(error.message)).join("<br>")}</div>`
        : `<div class="preview-ok">Los grupos están listos para guardarse.</div>`
    }
  `;
}

function renderPlotRegistrationPreview() {
  if (!dom.plotRegistrationModal || dom.plotRegistrationModal.hidden || !dom.plotRegistrationPreview) return;

  dom.plotRegistrationPreview.innerHTML = dom.plotManualBatchToggle?.checked
    ? renderPlotRegistrationBatchPreview()
    : renderPlotRegistrationSinglePreview();
}

function openPlotRegistrationModal() {
  if (!dom.plotRegistrationModal || !dom.plotRegistrationForm) return;

  populatePlotRegistrationOptions();
  populatePlotGeneratorControls();

  plotRegistrationHasTriedSubmit = false;
  plotRegistrationMode = "manual";
  plotManualBatchGroups = [];

  dom.plotRegistrationForm.reset();

  setPlotFormValue("crop", "Hortalizas");
  setPlotFormValue("cropStage", "media");
  setPlotFormValue("soilType", "Franco");
  setPlotFormValue("environmentProfile", selectedEnvironmentProfile || "templadoEstable");

  applyPlotRegistrationDefaults("all");

  if (dom.plotCustomizeReadings) dom.plotCustomizeReadings.checked = false;
  if (dom.plotCustomizeTechnical) dom.plotCustomizeTechnical.checked = false;
  if (dom.plotManualBatchToggle) dom.plotManualBatchToggle.checked = false;

  updatePlotManualBatchVisibility();
  showPlotRegistrationErrors([]);

  dom.plotRegistrationModal.hidden = false;

  setPlotRegistrationMode("manual");
  setPlotRegistrationStep("basic");
  renderPlotRegistrationPreview();

  const nameField = getPlotFormField("name");
  if (nameField) nameField.focus();
}

function closePlotRegistrationModal() {
  if (!dom.plotRegistrationModal) return;

  dom.plotRegistrationModal.hidden = true;
  plotRegistrationHasTriedSubmit = false;
  showPlotRegistrationErrors([]);
  setPlotRegistrationMode("manual");
  setPlotRegistrationStep("basic");
}

function focusFirstPlotRegistrationError(errors = []) {
  const firstError = errors[0];
  if (!firstError) return;

  const field = getPlotFormField(firstError.field);
  field?.focus();
}

function createSingleRegisteredPlot() {
  const draft = getPlotRegistrationDraft({ normalizeRelations: true });
  const newId = Math.max(0, ...plots.map((plot) => Number(plot.id) || 0)) + 1;

  const newPlot = {
    ...draft,
    id: newId,
    name: draft.name || `Parcela ${newId}`,
    source: "manual",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    history: [],
    lastSimulationIrrigationStep: null,
  };

  plots.push(newPlot);
  selectedPlotId = newPlot.id;

  seedPlotReadingHistory(newPlot, generateHistoricalReadings(newPlot), "manual");

  setActiveDataSourceMode("base", `Parcela registrada manualmente · ${newPlot.name}`);

  recordSimulationRun(
    "Registro",
    `Parcela registrada · ${newPlot.name}`,
    null,
    getSummarySnapshot("Después del registro"),
    `Cultivo ${newPlot.crop}, suelo ${newPlot.soilType}, ambiente ${environmentProfiles[newPlot.environmentProfile]?.label || newPlot.environmentProfile}.`
  );

  return [newPlot];
}

function createBatchRegisteredPlots() {
  const groups = getPlotManualBatchGroups();
  const createdPlots = [];
  let nextId = Math.max(0, ...plots.map((plot) => Number(plot.id) || 0)) + 1;

  groups.forEach((group) => {
    const count = Math.max(1, Math.round(Number(group.count) || 1));

    for (let index = 0; index < count; index += 1) {
      const draft = createPlotDraftFromBatchGroup(group, index);

      const newPlot = {
        ...draft,
        id: nextId,
        name: draft.name || `Parcela ${nextId}`,
        source: "manual-batch",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        history: [],
        lastSimulationIrrigationStep: null,
      };

      nextId += 1;
      createdPlots.push(newPlot);
    }
  });

  plots.push(...createdPlots);

  createdPlots.forEach((plot) => seedPlotReadingHistory(plot, generateHistoricalReadings(plot), "manual-batch"));

  if (createdPlots[0]) {
    selectedPlotId = createdPlots[0].id;
  }

  setActiveDataSourceMode("base", `${createdPlots.length} parcelas registradas por grupos`);

  recordSimulationRun(
    "Registro",
    `Registro por grupos · ${createdPlots.length} parcelas`,
    null,
    getSummarySnapshot("Después del registro por grupos"),
    `Se crearon ${createdPlots.length} parcelas distribuidas en ${groups.length} grupo(s).`
  );

  return createdPlots;
}

function createRegisteredPlot() {
  plotRegistrationHasTriedSubmit = true;

  const errors = getPlotRegistrationValidationErrors();

  if (errors.length) {
    showPlotRegistrationErrors(errors);
    renderPlotRegistrationPreview();
    focusFirstPlotRegistrationError(errors);
    showToast("Revisa los campos marcados antes de guardar.");
    return;
  }

  const createdPlots = dom.plotManualBatchToggle?.checked
    ? createBatchRegisteredPlots()
    : createSingleRegisteredPlot();

  commitAppDataMutation?.({
    render: false,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  closePlotRegistrationModal();
  setActiveSection("plots");

  showToast(createdPlots.length === 1
    ? `Parcela registrada: ${createdPlots[0].name}`
    : `${createdPlots.length} parcelas registradas correctamente.`
  );
}

function handlePlotRegistrationFieldInput(event) {
  if (!event.target?.matches?.("[data-plot-field]")) return;

  updatePlotRegistrationValidationState();
  renderPlotRegistrationPreview();
  renderPlotManualBatchSummary();
}

function populatePlotGeneratorControls() {
  const fill = (select, entries, currentValue) => {
    if (!select) return;
    select.innerHTML = entries
      .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
      .join("");
    select.value = currentValue;
  };

  const environmentEntries = Object.entries(environmentProfiles).map(([key, profile]) => [key, profile.label]);
  const soilEntries = Object.keys(soilProfiles).map((soil) => [soil, soil]);
  const cropEntries = Object.keys(cropProfiles).map((crop) => [crop, crop]);

  fill(dom.plotGeneratedEnvironmentSelect, environmentEntries, selectedEnvironmentProfile || "templadoEstable");
  fill(dom.plotGeneratedSoilSelect, soilEntries, "Franco");
  fill(dom.plotGeneratedCropSelect, cropEntries, "Hortalizas");
}

function createGeneratedPlotsFromRegistration() {
  if (typeof addGeneratedParcels !== "function") {
    showToast("El generador todavía no está listo. Intenta nuevamente en unos segundos.");
    return;
  }

  addGeneratedParcels("plot");
  closePlotRegistrationModal();
  setActiveSection("plots");
}

function initPlotRegistrationEvents() {
  populatePlotRegistrationOptions();
  populatePlotGeneratorControls();
  updatePlotRegistrationOptionalSections();
  setPlotRegistrationStep(plotRegistrationActiveStep);

  if (plotRegistrationEventsBound) return;
  plotRegistrationEventsBound = true;

  if (dom.addPlotButton) {
    dom.addPlotButton.addEventListener("click", openPlotRegistrationModal);
  }

  if (dom.closePlotRegistrationModalBtn) {
    dom.closePlotRegistrationModalBtn.addEventListener("click", closePlotRegistrationModal);
  }

  if (dom.cancelPlotRegistrationBtn) {
    dom.cancelPlotRegistrationBtn.addEventListener("click", closePlotRegistrationModal);
  }

  if (dom.cancelGeneratedPlotRegistrationBtn) {
    dom.cancelGeneratedPlotRegistrationBtn.addEventListener("click", closePlotRegistrationModal);
  }

  getPlotRegistrationModeButtons().forEach((button) => {
    button.addEventListener("click", () => setPlotRegistrationMode(button.dataset.plotMode));
  });

  if (dom.plotRegistrationDefaultsBtn) {
    dom.plotRegistrationDefaultsBtn.addEventListener("click", () => {
      applyPlotRegistrationDefaults("all");
      showToast("Valores sugeridos cargados según cultivo, suelo y perfil ambiental.");
    });
  }

  getPlotRegistrationStepTabs().forEach((button) => {
    button.addEventListener("click", () => setPlotRegistrationStep(button.dataset.plotStepTarget));
  });

  if (dom.plotRegistrationPrevStepBtn) {
    dom.plotRegistrationPrevStepBtn.addEventListener("click", () => movePlotRegistrationStep(-1));
  }

  if (dom.plotRegistrationNextStepBtn) {
    dom.plotRegistrationNextStepBtn.addEventListener("click", () => movePlotRegistrationStep(1));
  }

  [dom.plotCustomizeReadings, dom.plotCustomizeTechnical].forEach((checkbox) => {
    if (!checkbox) return;
    checkbox.addEventListener("change", () => {
      updatePlotRegistrationOptionalSections();
      renderPlotRegistrationPreview();
    });
  });

  if (dom.plotManualBatchToggle) {
    dom.plotManualBatchToggle.addEventListener("change", updatePlotManualBatchVisibility);
  }

  if (dom.plotAddManualBatchGroupBtn) {
    dom.plotAddManualBatchGroupBtn.addEventListener("click", () => {
      plotManualBatchGroups = getPlotManualBatchGroups();
      plotManualBatchGroups.push(createDefaultPlotBatchGroup(plotManualBatchGroups.length + 1));
      renderPlotManualBatchGroups();
      renderPlotRegistrationPreview();
    });
  }

  if (dom.plotGenerateParcelsBtn) {
    dom.plotGenerateParcelsBtn.addEventListener("click", createGeneratedPlotsFromRegistration);
  }

  if (dom.plotRegistrationModal) {
    dom.plotRegistrationModal.addEventListener("click", (event) => {
      if (event.target === dom.plotRegistrationModal) closePlotRegistrationModal();
    });
  }

  if (dom.plotRegistrationForm) {
    dom.plotRegistrationForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (plotRegistrationMode === "manual") {
        createRegisteredPlot();
      }
    });

    dom.plotRegistrationForm.addEventListener("input", handlePlotRegistrationFieldInput);

    const cropSelect = getPlotFormField("crop");
    const stageSelect = getPlotFormField("cropStage");
    const soilSelect = getPlotFormField("soilType");
    const environmentSelect = getPlotFormField("environmentProfile");

    if (cropSelect) {
      cropSelect.addEventListener("change", () => applyPlotRegistrationDefaults("crop"));
    }

    if (stageSelect) {
      stageSelect.addEventListener("change", () => applyPlotRegistrationDefaults("cropStage"));
    }

    if (soilSelect) {
      soilSelect.addEventListener("change", () => applyPlotRegistrationDefaults("soil"));
    }

    if (environmentSelect) {
      environmentSelect.addEventListener("change", () => applyPlotRegistrationDefaults("environment"));
    }
  }
}