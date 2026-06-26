function renderAll() {
  ensureSelectedPlotId?.();
  syncLegacyAggregationPeriod?.();

  renderSectionGuide();
  renderKPIs();
  renderTable();
  renderDetails();
  renderAlerts();
  renderLog();
  renderReadingInterpretation();
  renderStatisticsTable();
  renderProfileSummary();
  renderReportSummary();
  renderDataCenter();
  renderManualSimulatorPanel();
  renderPlotRegistrationPreview();
  renderNotificationInbox();
  updateSimulationConfigurationLabels();
  drawVisibleCharts();
}

function buildAggregationOptionsHtml() {
  const options =
    typeof aggregationPeriods === "object"
      ? aggregationPeriods
      : typeof aggregationPeriodOptions === "object"
        ? aggregationPeriodOptions
        : {
            hour: "Por hora",
            day: "Por día",
            week: "Por semana",
            month: "Por mes",
            year: "Por año",
          };

  return Object.entries(options)
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join("");
}

function populateAggregationSelect(select, selectedValue) {
  if (!select) return;

  if (!select.options.length) {
    select.innerHTML = buildAggregationOptionsHtml();
  }

  const exists = [...select.options].some(
    (option) => option.value === selectedValue,
  );

  select.value = exists ? selectedValue : "day";
}

function updateSimulationConfigurationLabels() {
  const readingLabel = document.getElementById("simulationReadingLabel");
  const resolutionLabel = document.getElementById("simulationResolutionLabel");

  const readingText =
    aggregationPeriods?.[selectedReadingsAggregationPeriod] ||
    getAggregationPeriodLabel?.(selectedReadingsAggregationPeriod) ||
    "Por día";

  const resolutionText =
    typeof getSimulationResolutionLabel === "function"
      ? getSimulationResolutionLabel()
      : sampleIntervals?.[selectedSampleInterval] || "Cada hora";

  const modeText =
    typeof getSimulationModeLabel === "function"
      ? getSimulationModeLabel()
      : simulationModePresets?.[selectedSimulationPreset]?.label || "12 minutos";

  const scaleText =
    typeof getSimulationScaleLabel === "function"
      ? getSimulationScaleLabel()
      : "Sin escala calculada";

  if (readingLabel) {
    readingLabel.textContent = readingText;
  }

  if (resolutionLabel) {
    resolutionLabel.textContent = resolutionText;
  }

  if (dom.simulationModeLabel) {
    dom.simulationModeLabel.textContent = modeText;
  }

  if (dom.simulationScaleLabel) {
    dom.simulationScaleLabel.textContent = scaleText;
  }
}

function syncAggregationControls() {
  syncLegacyAggregationPeriod?.();

  populateAggregationSelect(
    dom.readingsAggregationSelect,
    selectedReadingsAggregationPeriod,
  );

  populateAggregationSelect(
    dom.irrigationAggregationSelect,
    selectedIrrigationAggregationPeriod,
  );

  if (dom.aggregationPeriodSelect) {
    const exists = [...dom.aggregationPeriodSelect.options].some(
      (option) => option.value === selectedReadingsAggregationPeriod,
    );

    dom.aggregationPeriodSelect.value = exists
      ? selectedReadingsAggregationPeriod
      : "day";
  }

  if (dom.sampleIntervalSelect) {
    dom.sampleIntervalSelect.value = String(selectedSampleInterval);
  }

  if (dom.simulationModeSelect) {
    dom.simulationModeSelect.value = selectedSimulationPreset;
  }

  if (dom.readingsAggregationLabel) {
    dom.readingsAggregationLabel.textContent = getAggregationSummaryLabel(
      selectedReadingsAggregationPeriod,
    );
  }

  if (dom.irrigationAggregationLabel) {
    dom.irrigationAggregationLabel.textContent = getAggregationSummaryLabel(
      selectedIrrigationAggregationPeriod,
    );
  }

  updateSimulationConfigurationLabels();
}

function handleReadingsAggregationChange(value) {
  selectedReadingsAggregationPeriod = getValidAggregationPeriod(value, "day");
  selectedAggregationPeriod = selectedReadingsAggregationPeriod;

  syncAggregationControls();

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: false,
    rebuildIrrigation: false,
  });

  showToast(
    `Lectura del modelo configurada: ${
      aggregationPeriods[selectedReadingsAggregationPeriod] || "Por día"
    }.`,
  );
}

function handleIrrigationAggregationChange(value) {
  selectedIrrigationAggregationPeriod = getValidAggregationPeriod(value, "day");

  syncAggregationControls();

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: false,
    rebuildIrrigation: true,
  });

  showToast(
    `Riegos agrupados por ${getAggregationPeriodLabel(selectedIrrigationAggregationPeriod).toLowerCase()}.`,
  );
}

function handleSampleIntervalChange(value) {
  const interval = Number(value);
  selectedSampleInterval = Number.isFinite(interval) && interval > 0 ? interval : 15;

  syncAggregationControls();

  setActiveDataSourceMode(
    "base",
    `Resolución base de simulación: ${
      sampleIntervals[selectedSampleInterval] || `${selectedSampleInterval} minutos`
    }`,
  );

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: false,
    rebuildIrrigation: false,
  });

  showToast(
    `Resolución base configurada: ${
      sampleIntervals[selectedSampleInterval] || `${selectedSampleInterval} minutos`
    }.`,
  );
}

function handleSimulationModeChange(value) {
  selectedSimulationPreset = simulationModePresets[value]
    ? value
    : DEFAULT_SIMULATION_PRESET;

  syncSimulationPlanControls?.();
  syncAggregationControls();

  const preset = getActiveSimulationConfig();

  setActiveDataSourceMode(
    "base",
    `Duración de simulación: ${preset.label}`,
  );

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: false,
    rebuildIrrigation: false,
  });

  showToast(`Duración de simulación configurada: ${preset.label}.`);
}

function getReadingsRangeLabel(value) {
  const labels = {
    all: "todo el historial",
    "24h": "últimas 24 horas",
    "7d": "últimos 7 días",
    "30d": "últimos 30 días",
    "12m": "últimos 12 meses",
    year: "año actual",
  };

  return labels[value] || "todo el historial";
}

function handleReadingsRangeChange(value) {
  renderAll();
  showToast(`Lecturas filtradas por ${getReadingsRangeLabel(value)}.`);
}

function handleReadingInterpretationPlotChange(value) {
  if (!value || value === "all" || value === "selected") {
    renderAll();
    return;
  }

  const normalizedId = Number(value);
  const exists = Array.isArray(plots)
    ? plots.some((plot) => Number(plot.id) === normalizedId)
    : false;

  if (!exists) {
    renderAll();
    return;
  }

  selectedPlotId = normalizedId;

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: false,
  });
}

function bindAggregationEvents() {
  if (
    dom.readingsAggregationSelect &&
    dom.readingsAggregationSelect.dataset.bound !== "true"
  ) {
    dom.readingsAggregationSelect.dataset.bound = "true";

    dom.readingsAggregationSelect.addEventListener("change", () => {
      handleReadingsAggregationChange(dom.readingsAggregationSelect.value);
    });
  }

  if (
    dom.irrigationAggregationSelect &&
    dom.irrigationAggregationSelect.dataset.bound !== "true"
  ) {
    dom.irrigationAggregationSelect.dataset.bound = "true";

    dom.irrigationAggregationSelect.addEventListener("change", () => {
      handleIrrigationAggregationChange(dom.irrigationAggregationSelect.value);
    });
  }
}

function bindReadingAnalysisEvents() {
  if (
    dom.readingsRangeSelect &&
    dom.readingsRangeSelect.dataset.bound !== "true"
  ) {
    dom.readingsRangeSelect.dataset.bound = "true";

    dom.readingsRangeSelect.addEventListener("change", () => {
      handleReadingsRangeChange(dom.readingsRangeSelect.value);
    });
  }

  if (
    dom.readingInterpretationPlotSelect &&
    dom.readingInterpretationPlotSelect.dataset.bound !== "true"
  ) {
    dom.readingInterpretationPlotSelect.dataset.bound = "true";

    dom.readingInterpretationPlotSelect.addEventListener("change", () => {
      handleReadingInterpretationPlotChange(
        dom.readingInterpretationPlotSelect.value,
      );
    });
  }
}

function bindSimulationPlanEvents() {
  if (
    dom.simulationPlanSelect &&
    dom.simulationPlanSelect.dataset.bound !== "true"
  ) {
    dom.simulationPlanSelect.dataset.bound = "true";

    dom.simulationPlanSelect.addEventListener("change", () => {
      selectedSimulationPreset = simulationModePresets[dom.simulationPlanSelect.value]
        ? dom.simulationPlanSelect.value
        : selectedSimulationPreset;

      if (dom.simulationPlanDescription) {
        dom.simulationPlanDescription.textContent =
          getSimulationPlanDescription(dom.simulationPlanSelect.value);
      }

      syncAggregationControls();

      commitAppDataMutation({
        render: true,
        save: true,
        syncControls: false,
        rebuildIrrigation: false,
      });
    });
  }

  if (
    dom.pauseSimulationButton &&
    dom.pauseSimulationButton.dataset.bound !== "true"
  ) {
    dom.pauseSimulationButton.dataset.bound = "true";

    dom.pauseSimulationButton.addEventListener(
      "click",
      handlePauseSimulationButtonClick,
    );
  }
}

function bindIrrigationAuditEvents() {
  const controls = [
    dom.irrigationPlotFilter,
    dom.irrigationSourceFilter,
    dom.irrigationDecisionFilter,
    dom.irrigationPeriodFilter,
  ];

  controls.forEach((control) => {
    if (!control || control.dataset.auditBound === "true") return;

    control.dataset.auditBound = "true";
    control.addEventListener("change", renderAll);
  });

  if (
    dom.resetIrrigationFiltersBtn &&
    dom.resetIrrigationFiltersBtn.dataset.auditBound !== "true"
  ) {
    dom.resetIrrigationFiltersBtn.dataset.auditBound = "true";

    dom.resetIrrigationFiltersBtn.addEventListener(
      "click",
      resetIrrigationAuditFilters,
    );
  }

  if (
    dom.exportIrrigationAuditBtn &&
    dom.exportIrrigationAuditBtn.dataset.auditBound !== "true"
  ) {
    dom.exportIrrigationAuditBtn.dataset.auditBound = "true";

    dom.exportIrrigationAuditBtn.addEventListener(
      "click",
      exportIrrigationAuditHistory,
    );
  }
}

async function initializeDashboardApp() {
  await restoreAppDataStateFromStorage();

  syncLegacyAggregationPeriod?.();

  dom.navItems.forEach((item) => {
    item.addEventListener("click", () => {
      setActiveSection(item.dataset.section);
    });
  });

  document.querySelectorAll("[data-jump]").forEach((button) => {
    button.addEventListener("click", () => {
      setActiveSection(button.dataset.jump);
    });
  });

  if (dom.quickGuideButton) {
    dom.quickGuideButton.addEventListener("click", () => {
      setActiveSection("help");

      document.getElementById("section-help")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

      showToast("Centro de ayuda abierto. Aquí están las guías del sistema.");
    });
  }

  if (dom.cropFilter) dom.cropFilter.addEventListener("change", renderAll);
  if (dom.statusFilter) dom.statusFilter.addEventListener("change", renderAll);

  if (dom.decisionFilter) {
    dom.decisionFilter.addEventListener("change", renderAll);
  }

  if (dom.environmentFilter) {
    dom.environmentFilter.addEventListener("change", renderAll);
  }

  if (dom.soilFilter) dom.soilFilter.addEventListener("change", renderAll);

  if (dom.minIndexFilter) {
    dom.minIndexFilter.addEventListener("input", renderAll);
  }

  if (dom.maxIndexFilter) {
    dom.maxIndexFilter.addEventListener("input", renderAll);
  }

  if (dom.resetFiltersButton) {
    dom.resetFiltersButton.addEventListener("click", resetPlotFilters);
  }

  if (dom.searchInput) dom.searchInput.addEventListener("input", renderAll);

  if (dom.plotSearchInput) {
    dom.plotSearchInput.addEventListener("input", renderAll);
  }

  if (dom.overviewDetailPlotSelect) {
    dom.overviewDetailPlotSelect.addEventListener("change", () => {
      if (!dom.overviewDetailPlotSelect.value) return;
      selectPlotAndRender(dom.overviewDetailPlotSelect.value);
    });
  }

  if (dom.scenarioIntensityRange) {
    dom.scenarioIntensityRange.addEventListener("input", () => {
      if (dom.scenarioIntensityLabel) {
        dom.scenarioIntensityLabel.textContent = getScenarioIntensityLabel();
      }
    });
  }

  /*
    Este botón fue retirado de la sección Datos y escenarios.
    Se conserva la validación por compatibilidad si existe en algún overlay antiguo.
  */
  if (dom.randomizeExistingBtn) {
    dom.randomizeExistingBtn.addEventListener(
      "click",
      applyControlledGenerationToExisting,
    );
  }

  if (dom.addGeneratedParcelsBtn) {
    dom.addGeneratedParcelsBtn.addEventListener("click", addGeneratedParcels);
  }

  if (dom.clearRunsButton) {
    dom.clearRunsButton.addEventListener("click", clearSimulationRunHistory);
  }

  if (dom.exportRunsButton) {
    dom.exportRunsButton.addEventListener("click", exportSimulationRunHistory);
  }

  [
    dom.controlledEnvironmentSelect,
    dom.controlledMoistureSelect,
    dom.controlledSoilSelect,
    dom.controlledCropSelect,
    dom.generatedPlotCount,
  ].forEach((control) => {
    if (!control) return;

    control.addEventListener("change", () => {
      rememberDataCenterControls?.();
      renderAll();
    });
  });

  /*
    Se conserva por compatibilidad si algún overlay antiguo todavía tiene
    environmentProfileSelect. La nueva sección Configuración de la simulación
    ya no muestra perfiles ambientales.
  */
  if (dom.environmentProfileSelect) {
    dom.environmentProfileSelect.addEventListener("change", () => {
      selectedEnvironmentProfile = dom.environmentProfileSelect.value;

      setActiveDataSourceMode(
        "base",
        `Perfil ambiental: ${environmentProfiles[selectedEnvironmentProfile].label}`,
      );

      commitAppDataMutation({
        render: true,
        save: true,
        syncControls: false,
        rebuildIrrigation: true,
      });
    });
  }

  if (dom.aggregationPeriodSelect) {
    dom.aggregationPeriodSelect.addEventListener("change", () => {
      handleReadingsAggregationChange(dom.aggregationPeriodSelect.value);
    });
  }

  if (dom.sampleIntervalSelect) {
    dom.sampleIntervalSelect.addEventListener("change", () => {
      handleSampleIntervalChange(dom.sampleIntervalSelect.value);
    });
  }

  if (dom.simulationModeSelect) {
    dom.simulationModeSelect.addEventListener("change", () => {
      handleSimulationModeChange(dom.simulationModeSelect.value);
    });
  }

  if (dom.simulationButton) {
    dom.simulationButton.addEventListener("click", handleSimulationButtonClick);
  }

  if (dom.startSimulationBtn) {
    dom.startSimulationBtn.addEventListener("click", startSimulation);
  }

  if (dom.cancelSimulationBtn) {
    dom.cancelSimulationBtn.addEventListener("click", closeSimulationModal);
  }

  if (dom.closeSimulationModalBtn) {
    dom.closeSimulationModalBtn.addEventListener("click", closeSimulationModal);
  }

  if (dom.simulationModal) {
    dom.simulationModal.addEventListener("click", (event) => {
      if (event.target === dom.simulationModal) {
        closeSimulationModal();
      }
    });
  }

  if (dom.plotDetailModal) {
    dom.plotDetailModal.addEventListener("click", (event) => {
      if (event.target === dom.plotDetailModal) {
        closePlotDetailModal();
      }
    });
  }

  if (dom.closePlotDetailModalBtn) {
    dom.closePlotDetailModalBtn.addEventListener("click", closePlotDetailModal);
  }

  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (dom.notificationDrawer && !dom.notificationDrawer.hidden) {
      closeNotificationDrawer();
      return;
    }

    if (dom.plotDetailModal && !dom.plotDetailModal.hidden) {
      closePlotDetailModal();
      return;
    }

    if (dom.plotRegistrationModal && !dom.plotRegistrationModal.hidden) {
      closePlotRegistrationModal();
      return;
    }

    if (dom.simulationModal && !dom.simulationModal.hidden) {
      closeSimulationModal();
      return;
    }

    if (dom.dataQuickAccessPanel && !dom.dataQuickAccessPanel.hidden) {
      closeDataQuickAccessPanel();
    }
  });

  if (dom.downloadTemplateBtn) {
    dom.downloadTemplateBtn.addEventListener("click", downloadTemplate);
  }

  if (dom.downloadReportBtn) {
    dom.downloadReportBtn.addEventListener("click", downloadReport);
  }

  if (dom.excelInput) {
    dom.excelInput.addEventListener("change", handleExcelUpload);
  }

  window.addEventListener("resize", drawVisibleCharts);

  initPlotRegistrationEvents();
  initManualSimulatorEvents();
  initDataQuickAccessEvents();
  initNotificationCenterEvents();

  bindAggregationEvents();
  bindReadingAnalysisEvents();
  bindSimulationPlanEvents();
  bindIrrigationAuditEvents();

  populateCropFilter();
  populateAdvancedFilters();
  populateProfileSelects();
  syncAggregationControls();
  populateIrrigationAuditPlotFilter();

  renderModelWeights();
  updateSimulationButtonState();

  commitAppDataMutation({
    render: true,
    save: false,
    syncControls: true,
    rebuildIrrigation: true,
  });
}

initializeDashboardApp().catch((error) => {
  console.error(error);

  if (typeof showToast === "function") {
    showToast("No se pudo restaurar la persistencia local del sistema.");
  }
});