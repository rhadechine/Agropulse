let manualSimulatorMinimized = false;
let manualSimulatorEventsBound = false;
let manualSimulatorDragState = {
  dragging: false,
  offsetX: 0,
  offsetY: 0,
};

let manualControlDraftValues = null;

const manualControlDefinitions = [
  {
    group: "Estado hídrico",
    key: "soilMoisture",
    label: "Humedad del suelo",
    unit: "%",
    min: 0,
    max: 100,
    step: 1,
    help: "Variable principal para determinar déficit hídrico.",
  },
  {
    group: "Ambiente",
    key: "temperature",
    label: "Temperatura ambiente",
    unit: "°C",
    min: 0,
    max: 50,
    step: 1,
    help: "Aumenta la demanda evaporativa cuando sube.",
  },
  {
    group: "Ambiente",
    key: "airHumidity",
    label: "Humedad ambiente",
    unit: "%",
    min: 0,
    max: 100,
    step: 1,
    help: "Una humedad baja aumenta el estrés ambiental.",
  },
  {
    group: "Ambiente",
    key: "soilTemperature",
    label: "Temperatura del suelo",
    unit: "°C",
    min: 0,
    max: 45,
    step: 1,
    help: "Ayuda a interpretar estrés térmico en raíz.",
  },
  {
    group: "Ambiente",
    key: "radiation",
    label: "Radiación",
    unit: "/100",
    min: 0,
    max: 100,
    step: 1,
    help: "Radiación alta eleva la ETc.",
  },
  {
    group: "Ambiente",
    key: "windSpeed",
    label: "Viento",
    unit: "km/h",
    min: 0,
    max: 50,
    step: 0.5,
    help: "Viento alto acelera pérdida de humedad.",
  },
  {
    group: "Regla de riego",
    key: "hoursSinceLastIrrigation",
    label: "Horas desde último riego",
    unit: "h",
    min: 0,
    max: 336,
    step: 0.5,
    help: "Controla la regla de intervalo mínimo.",
  },
  {
    group: "Cálculo operativo",
    key: "areaM2",
    label: "Área de riego",
    unit: "m²",
    min: 1,
    max: 1000000,
    step: 1,
    help: "No cambia la decisión; solo modifica los litros requeridos.",
  },
  {
    group: "Cálculo operativo",
    key: "flowLpm",
    label: "Caudal",
    unit: "L/min",
    min: 1,
    max: 10000,
    step: 1,
    help: "No cambia la decisión; solo modifica la duración.",
  },
  {
    group: "Cálculo operativo",
    key: "irrigationEfficiency",
    label: "Eficiencia",
    unit: "",
    min: 0.2,
    max: 1,
    step: 0.01,
    help: "No cambia la decisión; solo modifica el agua bruta requerida.",
  },
];

function getManualControlDefinition(key) {
  return manualControlDefinitions.find((definition) => definition.key === key) || null;
}

function getManualApplyScope() {
  return dom.manualApplyScopeSelect?.value === "selected" ? "selected" : "all";
}

function getManualCheckedTargetIds() {
  if (!dom.manualTargetChecklist) return [];

  return [...dom.manualTargetChecklist.querySelectorAll("[data-manual-target-id]:checked")]
    .map((input) => Number(input.dataset.manualTargetId))
    .filter((id) => Number.isFinite(id));
}

function getManualTargetPlots() {
  const sourcePlots = Array.isArray(plots) ? plots : [];

  if (getManualApplyScope() === "all") {
    return sourcePlots.slice();
  }

  const selectedIds = getManualCheckedTargetIds();

  return sourcePlots.filter((plot) => selectedIds.includes(Number(plot.id)));
}

function getManualField(key) {
  return dom.manualControlsContainer?.querySelector(`[data-manual-field="${key}"]`) || null;
}

function getManualNumberField(key) {
  return dom.manualControlsContainer?.querySelector(`[data-manual-number-field="${key}"]`) || null;
}

function clampManualValue(definition, value) {
  const number = Number(value);
  const safe = Number.isFinite(number) ? number : definition.min;
  const decimals = String(definition.step).includes(".") ? 2 : 0;

  return round(clamp(safe, definition.min, definition.max), decimals);
}

function getManualValuePercent(definition, value) {
  const range = Number(definition.max) - Number(definition.min);
  if (!range) return 0;

  return clamp(((Number(value) - Number(definition.min)) / range) * 100, 0, 100);
}

function setManualSliderFill(input) {
  const definition = getManualControlDefinition(input.dataset.manualField);
  if (!definition) return;

  const percent = getManualValuePercent(definition, input.value);
  input.style.setProperty("--manual-range-progress", `${percent}%`);
}

function getManualFieldValue(key, fallback = 0) {
  const field = getManualField(key) || getManualNumberField(key);
  if (!field) return fallback;

  const raw = String(field.value ?? "").trim();
  if (raw === "") return fallback;

  const number = Number(raw.replace(",", "."));
  return Number.isFinite(number) ? number : fallback;
}

function getAverageManualValueFromPlots(targetPlots, key) {
  const values = targetPlots
    .map((plot) => Number(plot[key]))
    .filter((value) => Number.isFinite(value));

  if (!values.length) return null;

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function buildManualBaselineFromTargetPlots(targetPlots = getManualTargetPlots()) {
  const sourcePlots = targetPlots.length ? targetPlots : Array.isArray(plots) ? plots : [];
  const baseline = {};

  manualControlDefinitions.forEach((definition) => {
    const averageValue = getAverageManualValueFromPlots(sourcePlots, definition.key);
    const fallback = definition.key === "irrigationEfficiency" ? 0.82 : definition.min;

    baseline[definition.key] = clampManualValue(
      definition,
      averageValue ?? manualControlDraftValues?.[definition.key] ?? fallback
    );
  });

  return baseline;
}

function readManualControlDraftValues() {
  const values = {};

  manualControlDefinitions.forEach((definition) => {
    values[definition.key] = clampManualValue(
      definition,
      getManualFieldValue(definition.key, manualControlDraftValues?.[definition.key] ?? definition.min)
    );
  });

  manualControlDraftValues = values;
  return values;
}

function syncManualInputPair(key, value, source = "range") {
  const definition = getManualControlDefinition(key);
  if (!definition) return;

  const cleanValue = clampManualValue(definition, value);
  const rangeInput = getManualField(key);
  const numberInput = getManualNumberField(key);

  if (rangeInput && source !== "range") rangeInput.value = cleanValue;
  if (numberInput && source !== "number") numberInput.value = cleanValue;
  if (rangeInput) setManualSliderFill(rangeInput);

  if (!manualControlDraftValues) manualControlDraftValues = {};
  manualControlDraftValues[key] = cleanValue;
}

function updateManualTargetCounter() {
  if (!dom.manualTargetCounter) return;

  const checkedCount = getManualCheckedTargetIds().length;
  dom.manualTargetCounter.textContent = `${checkedCount} seleccionada(s)`;
}

function renderManualTargetChecklist() {
  if (!dom.manualTargetChecklistCard || !dom.manualTargetChecklist) return;

  const sourcePlots = Array.isArray(plots) ? plots : [];
  const scope = getManualApplyScope();

  if (scope !== "selected") {
    dom.manualTargetChecklistCard.hidden = true;
    dom.manualTargetChecklist.innerHTML = "";
    updateManualTargetCounter();
    return;
  }

  dom.manualTargetChecklistCard.hidden = false;

  if (!sourcePlots.length) {
    dom.manualTargetChecklist.innerHTML = `
      <div class="manual-empty-state">
        <strong>No hay parcelas para seleccionar</strong>
        <p>Registra o genera parcelas antes de aplicar lecturas manuales.</p>
      </div>
    `;
    updateManualTargetCounter();
    return;
  }

  const previousIds = getManualCheckedTargetIds();
  const idsToCheck = previousIds.length
    ? previousIds
    : sourcePlots.map((plot) => Number(plot.id));

  dom.manualTargetChecklist.innerHTML = sourcePlots
    .map((plot) => {
      const viewModel = typeof getPlotViewModel === "function" ? getPlotViewModel(plot) : plot;
      const index = getIrrigationIndex(viewModel);
      const profile = environmentProfiles[viewModel.environmentProfile] || environmentProfiles.templadoEstable;
      const checked = idsToCheck.includes(Number(plot.id)) ? "checked" : "";

      return `
        <label class="manual-target-item">
          <input
            type="checkbox"
            data-manual-target-id="${plot.id}"
            ${checked}
          />
          <span>
            <strong>${escapeHtml(plot.name)}</strong>
            <small>${escapeHtml(plot.crop)} · ${escapeHtml(plot.soilType)} · ${escapeHtml(profile.label)}</small>
            <em>Humedad ${viewModel.soilMoisture}% · INR ${index.score}/100 · ${escapeHtml(index.decision)}</em>
          </span>
        </label>
      `;
    })
    .join("");

  dom.manualTargetChecklist.querySelectorAll("[data-manual-target-id]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      updateManualTargetCounter();
      renderManualSimulatorSummaryFromControls();
    });
  });

  updateManualTargetCounter();
}

function renderManualControls(values = null) {
  if (!dom.manualControlsContainer) return;

  const sourcePlots = Array.isArray(plots) ? plots : [];

  if (!sourcePlots.length) {
    dom.manualControlsContainer.innerHTML = `
      <div class="manual-empty-state">
        <strong>No hay parcelas registradas</strong>
        <p>Registra, importa o genera parcelas para usar el simulador manual.</p>
      </div>
    `;
    return;
  }

  const baseline = values || manualControlDraftValues || buildManualBaselineFromTargetPlots();

  manualControlDraftValues = { ...baseline };

  const groups = manualControlDefinitions.reduce((acc, definition) => {
    if (!acc[definition.group]) acc[definition.group] = [];
    acc[definition.group].push(definition);
    return acc;
  }, {});

  dom.manualControlsContainer.innerHTML = Object.entries(groups)
    .map(([groupName, definitions]) => `
      <section class="manual-group">
        <div class="manual-group-title">
          <strong>${escapeHtml(groupName)}</strong>
          <span>${definitions.length} parámetro(s)</span>
        </div>

        ${definitions
          .map((definition) => {
            const value = clampManualValue(definition, baseline[definition.key]);
            const percent = getManualValuePercent(definition, value);

            return `
              <div class="manual-control slider-control">
                <div class="manual-control-head">
                  <label for="manual-${definition.key}">${escapeHtml(definition.label)}</label>
                  <small>${escapeHtml(definition.help)}</small>
                </div>

                <div class="manual-slider-row">
                  <input
                    id="manual-${definition.key}"
                    type="range"
                    min="${definition.min}"
                    max="${definition.max}"
                    step="${definition.step}"
                    value="${value}"
                    data-manual-field="${definition.key}"
                    style="--manual-range-progress: ${percent}%"
                  />

                  <div class="manual-control-value">
                    <input
                      type="number"
                      min="${definition.min}"
                      max="${definition.max}"
                      step="${definition.step}"
                      value="${value}"
                      data-manual-number-field="${definition.key}"
                      aria-label="${escapeHtml(definition.label)}"
                    />
                    ${definition.unit ? `<span>${escapeHtml(definition.unit)}</span>` : ""}
                  </div>
                </div>
              </div>
            `;
          })
          .join("")}
      </section>
    `)
    .join("");

  dom.manualControlsContainer.querySelectorAll("[data-manual-field]").forEach((field) => {
    field.addEventListener("input", () => {
      syncManualInputPair(field.dataset.manualField, field.value, "range");
      renderManualSimulatorSummaryFromControls();
    });

    setManualSliderFill(field);
  });

  dom.manualControlsContainer.querySelectorAll("[data-manual-number-field]").forEach((field) => {
    field.addEventListener("input", () => {
      syncManualInputPair(field.dataset.manualNumberField, field.value, "number");
      renderManualSimulatorSummaryFromControls();
    });
  });
}

function createManualDraftForPlot(targetPlot, sourceValues) {
  if (!targetPlot || !sourceValues) return null;

  const draft = { ...targetPlot };

  manualControlDefinitions.forEach((definition) => {
    draft[definition.key] = clampManualValue(definition, sourceValues[definition.key]);
  });

  draft.updatedAt = new Date().toISOString();
  return draft;
}

function getManualPreviewStats() {
  const targetPlots = getManualTargetPlots();
  const sourceValues = readManualControlDraftValues();

  if (!targetPlots.length) {
    return {
      targetCount: 0,
      avgScore: 0,
      maxScore: 0,
      avgAvailableWater: 0,
      avgDeficit: 0,
      avgEtc: 0,
      totalRecommendedWater: 0,
      totalRecommendedMinutes: 0,
      totalWaterSaved: 0,
      decisionLabel: "Sin parcelas",
    };
  }

  const indexes = targetPlots.map((plot) => {
    const draft = createManualDraftForPlot(plot, sourceValues);
    return getIrrigationIndex(draft);
  });

  const avg = (values) => {
    const valid = values.map(Number).filter(Number.isFinite);
    if (!valid.length) return 0;
    return valid.reduce((sum, value) => sum + value, 0) / valid.length;
  };

  const maxScore = Math.max(...indexes.map((index) => Number(index.score || 0)));
  const urgentCount = indexes.filter((index) => index.decision === "Riego urgente").length;
  const recommendedCount = indexes.filter((index) => index.decision === "Riego recomendado").length;
  const waitCount = indexes.filter((index) => index.decision === "Esperar intervalo").length;

  let decisionLabel = "No regar";
  if (urgentCount) decisionLabel = "Riego urgente";
  else if (recommendedCount) decisionLabel = "Riego recomendado";
  else if (waitCount) decisionLabel = "Esperar intervalo";
  else if (indexes.some((index) => index.decision === "Monitorear")) decisionLabel = "Monitorear";

  return {
    targetCount: targetPlots.length,
    avgScore: Math.round(avg(indexes.map((index) => index.score))),
    maxScore,
    avgAvailableWater: Math.round(avg(indexes.map((index) => index.availableWater))),
    avgDeficit: round(avg(indexes.map((index) => index.deficitToTargetMm)), 1),
    avgEtc: round(avg(indexes.map((index) => index.evapotranspiration)), 1),
    totalRecommendedWater: indexes.reduce((sum, index) => sum + Number(index.recommendedWater || 0), 0),
    totalRecommendedMinutes: Math.round(avg(indexes.map((index) => index.recommendedMinutes))),
    totalWaterSaved: indexes.reduce((sum, index) => sum + Number(index.waterSaved || 0), 0),
    decisionLabel,
  };
}

function renderManualSimulatorSummaryFromControls() {
  if (!dom.manualSimulationSummary) return;

  const scope = getManualApplyScope();
  const stats = getManualPreviewStats();
  const targetLabel = scope === "all"
    ? `${stats.targetCount} parcelas`
    : `${stats.targetCount} seleccionada(s)`;

  if (!stats.targetCount) {
    dom.manualSimulationSummary.innerHTML = `
      <div class="manual-empty-state">
        <strong>Sin parcelas para aplicar</strong>
        <p>Selecciona al menos una parcela o cambia el alcance a todas las parcelas.</p>
      </div>
    `;
    return;
  }

  dom.manualSimulationSummary.innerHTML = `
    <div class="manual-summary-main">
      <div><span>Decisión estimada</span><strong>${escapeHtml(stats.decisionLabel)}</strong></div>
      <div><span>INR promedio</span><strong>${stats.avgScore}/100</strong></div>
      <div><span>INR máximo</span><strong>${stats.maxScore}/100</strong></div>
      <div><span>Alcance</span><strong>${escapeHtml(targetLabel)}</strong></div>
    </div>

    <div class="manual-summary-grid">
      <div><span>Agua disponible prom.</span><strong>${stats.avgAvailableWater}%</strong></div>
      <div><span>Déficit prom.</span><strong>${stats.avgDeficit} mm</strong></div>
      <div><span>ETc prom.</span><strong>${stats.avgEtc} mm/día</strong></div>
      <div><span>Volumen sugerido</span><strong>${formatLiters(stats.totalRecommendedWater)}</strong></div>
      <div><span>Ahorro potencial</span><strong>${formatLiters(stats.totalWaterSaved)}</strong></div>
    </div>
  `;
}

function populateManualPlotSelect() {
  renderManualTargetChecklist();

  if (!manualControlDraftValues) {
    manualControlDraftValues = buildManualBaselineFromTargetPlots();
  }

  renderManualControls(manualControlDraftValues);
  renderManualSimulatorSummaryFromControls();
}

function syncManualSimulatorFromSelectedPlot(options = {}) {
  const { silent = false } = options;

  manualControlDraftValues = buildManualBaselineFromTargetPlots();
  renderManualTargetChecklist();
  renderManualControls(manualControlDraftValues);
  renderManualSimulatorSummaryFromControls();

  if (!silent) {
    showToast("Simulador manual sincronizado.");
  }
}

function openManualSimulatorPanel() {
  if (!dom.manualSimulatorPanel) return;

  dom.manualSimulatorPanel.hidden = false;
  manualSimulatorMinimized = false;
  dom.manualSimulatorPanel.classList.remove("is-minimized");

  if (dom.manualHelpPanel) dom.manualHelpPanel.hidden = true;
  if (dom.manualApplyScopeSelect && !dom.manualApplyScopeSelect.value) {
    dom.manualApplyScopeSelect.value = "all";
  }

  manualControlDraftValues = buildManualBaselineFromTargetPlots();
  syncManualSimulatorFromSelectedPlot({ silent: true });
}

function closeManualSimulatorPanel() {
  if (!dom.manualSimulatorPanel) return;
  dom.manualSimulatorPanel.hidden = true;
}

function toggleManualSimulatorMinimized() {
  if (!dom.manualSimulatorPanel) return;

  manualSimulatorMinimized = !manualSimulatorMinimized;
  dom.manualSimulatorPanel.classList.toggle("is-minimized", manualSimulatorMinimized);
}

function toggleManualHelpPanel(force = null) {
  if (!dom.manualHelpPanel) return;

  const shouldShow = force === null ? dom.manualHelpPanel.hidden : Boolean(force);
  dom.manualHelpPanel.hidden = !shouldShow;
}

function applyManualDraftToPlot(plot, draft) {
  if (!plot || !draft) return null;

  manualControlDefinitions.forEach((definition) => {
    plot[definition.key] = draft[definition.key];
  });

  plot.updatedAt = new Date().toISOString();

  if (plot.hoursSinceLastIrrigation !== undefined) {
    plot.lastIrrigation = `${plot.hoursSinceLastIrrigation} h atrás`;
  }

  return plot;
}

function saveManualReading() {
  const targetPlots = getManualTargetPlots();

  if (!targetPlots.length) {
    showToast("Selecciona al menos una parcela para aplicar la lectura manual.");
    return;
  }

  const sourceValues = readManualControlDraftValues();
  const scope = getManualApplyScope();
  const before = getSummarySnapshot("Antes de lectura manual");
  const timestamp = new Date().toISOString();
  const savedReadings = [];
  let highestIndex = null;

  targetPlots.forEach((targetPlot) => {
    const draft = createManualDraftForPlot(targetPlot, sourceValues);
    applyManualDraftToPlot(targetPlot, draft);

    const index = getIrrigationIndex(targetPlot);
    if (!highestIndex || index.score > highestIndex.score) highestIndex = index;

    const reading = appendSensorReading(
      targetPlot,
      {
        label: scope === "all" ? "Manual · global" : "Manual · selección",
        timestamp,
        soilMoisture: targetPlot.soilMoisture,
        temperature: targetPlot.temperature,
        airHumidity: targetPlot.airHumidity,
        soilTemperature: targetPlot.soilTemperature,
        radiation: targetPlot.radiation,
        windSpeed: targetPlot.windSpeed,
        irrigationApplied: false,
        waterApplied: 0,
        irrigationIndex: index.score,
        decision: index.decision,
        source: "manual",
      },
      "manual"
    );

    savedReadings.push({ plot: targetPlot, reading, index });
  });

  selectedPlotId = targetPlots[0]?.id ?? selectedPlotId;

  const targetLabel = scope === "all"
    ? `${savedReadings.length} parcelas`
    : `${savedReadings.length} parcela(s) seleccionada(s)`;

  setActiveDataSourceMode("manual", `Lectura manual guardada · ${targetLabel}`);

  const after = getSummarySnapshot("Después de lectura manual");

  recordSimulationRun(
    "Lectura manual",
    scope === "all" ? "Lectura global aplicada" : "Lectura aplicada a parcelas seleccionadas",
    before,
    after,
    scope === "all"
      ? `Lectura manual aplicada a ${savedReadings.length} parcelas. INR máximo ${highestIndex?.score ?? 0}/100.`
      : `Lectura manual aplicada a ${savedReadings.length} parcela(s) seleccionada(s). INR máximo ${highestIndex?.score ?? 0}/100.`
  );

  emitSimulationNotification?.({
    type: highestIndex?.status === "Crítico" ? "warning" : "analysis",
    title: scope === "all" ? "Lectura manual aplicada a todas las parcelas" : "Lectura manual aplicada a parcelas seleccionadas",
    message: scope === "all"
      ? `Se registró una lectura manual en ${savedReadings.length} parcelas. INR máximo: ${highestIndex?.score ?? 0}/100.`
      : `Se registró una lectura manual en ${savedReadings.length} parcela(s) seleccionada(s). INR máximo: ${highestIndex?.score ?? 0}/100.`,
    meta: `Fuente manual · ${new Date(timestamp).toLocaleString("es-CO")}`,
    timeout: 7000,
  });

  commitAppDataMutation({ render: true, save: true, syncControls: true });
  closeManualSimulatorPanel();

  showToast(scope === "all"
    ? `Lectura manual aplicada a ${savedReadings.length} parcelas.`
    : `Lectura manual aplicada a ${savedReadings.length} parcela(s) seleccionada(s).`
  );
}

function handleManualScopeChange() {
  readManualControlDraftValues();
  renderManualTargetChecklist();
  renderManualSimulatorSummaryFromControls();
}

function preventManualBodyScrollChaining(event) {
  const body = dom.manualSimulatorBody;
  if (!body) return;

  const delta = event.deltaY;
  const atTop = body.scrollTop <= 0;
  const atBottom = Math.ceil(body.scrollTop + body.clientHeight) >= body.scrollHeight;

  if ((delta < 0 && atTop) || (delta > 0 && atBottom)) {
    event.preventDefault();
  }
}

function startManualDrag(event) {
  if (!dom.manualSimulatorPanel || event.button !== 0) return;

  const ignoreTargets = ["BUTTON", "INPUT", "SELECT", "TEXTAREA", "LABEL"];
  if (ignoreTargets.includes(event.target?.tagName)) return;

  const rect = dom.manualSimulatorPanel.getBoundingClientRect();

  manualSimulatorDragState = {
    dragging: true,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top,
  };

  document.body.classList.add("is-dragging-manual-simulator");
}

function moveManualDrag(event) {
  if (!manualSimulatorDragState.dragging || !dom.manualSimulatorPanel) return;

  const panelWidth = dom.manualSimulatorPanel.offsetWidth || 320;
  const panelHeight = dom.manualSimulatorPanel.offsetHeight || 180;

  const x = clamp(
    event.clientX - manualSimulatorDragState.offsetX,
    8,
    window.innerWidth - Math.min(panelWidth, window.innerWidth - 16)
  );

  const y = clamp(
    event.clientY - manualSimulatorDragState.offsetY,
    8,
    window.innerHeight - Math.min(panelHeight, window.innerHeight - 16)
  );

  dom.manualSimulatorPanel.style.left = `${x}px`;
  dom.manualSimulatorPanel.style.top = `${y}px`;
  dom.manualSimulatorPanel.style.right = "auto";
  dom.manualSimulatorPanel.style.bottom = "auto";
}

function stopManualDrag() {
  if (!manualSimulatorDragState.dragging) return;

  manualSimulatorDragState.dragging = false;
  document.body.classList.remove("is-dragging-manual-simulator");
}

function renderManualSimulatorPanel() {
  if (!dom.manualSimulatorPanel || dom.manualSimulatorPanel.hidden) return;

  renderManualTargetChecklist();
  renderManualSimulatorSummaryFromControls();
}

function initManualSimulatorEvents() {
  if (manualSimulatorEventsBound) return;
  manualSimulatorEventsBound = true;

  if (dom.manualSimulationButton) {
    dom.manualSimulationButton.addEventListener("click", openManualSimulatorPanel);
  }

  if (dom.manualSimulatorCloseBtn) {
    dom.manualSimulatorCloseBtn.addEventListener("click", closeManualSimulatorPanel);
  }

  if (dom.manualSimulatorMinimizeBtn) {
    dom.manualSimulatorMinimizeBtn.addEventListener("click", toggleManualSimulatorMinimized);
  }

  if (dom.manualHelpBtn) {
    dom.manualHelpBtn.addEventListener("click", () => toggleManualHelpPanel());
  }

  if (dom.manualHelpCloseBtn) {
    dom.manualHelpCloseBtn.addEventListener("click", () => toggleManualHelpPanel(false));
  }

  if (dom.manualApplyScopeSelect) {
    dom.manualApplyScopeSelect.addEventListener("change", handleManualScopeChange);
  }

  if (dom.manualSaveReadingBtn) {
    dom.manualSaveReadingBtn.addEventListener("click", saveManualReading);
  }

  if (dom.manualSimulatorBody) {
    dom.manualSimulatorBody.addEventListener("wheel", preventManualBodyScrollChaining, { passive: false });
  }

  if (dom.manualSimulatorDragHandle) {
    dom.manualSimulatorDragHandle.addEventListener("mousedown", startManualDrag);
    window.addEventListener("mousemove", moveManualDrag);
    window.addEventListener("mouseup", stopManualDrag);
  }

  renderManualTargetChecklist();
}