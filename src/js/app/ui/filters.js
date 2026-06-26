function getOptionalNumberFromControl(control) {
  if (!control) return null;

  const raw = String(control.value ?? "").trim();
  if (raw === "") return null;

  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function getPlotSearchControl() {
  return dom.plotSearchInput || dom.searchInput || null;
}

function normalizeSearchText(value = "") {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s.%/-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const plotSearchAliasMap = {
  agua: [
    "riego",
    "humedad",
    "deficit",
    "hidrico",
    "hidratar",
    "seco",
    "regar",
    "necesita agua",
    "riego recomendado",
    "riego urgente",
  ],
  regar: ["riego", "agua", "humedad", "deficit", "urgente", "recomendado"],
  riego: ["regar", "agua", "humedad", "deficit", "urgente", "recomendado"],
  seca: ["seco", "deficit", "humedad baja", "riego", "urgente", "critico"],
  seco: ["seca", "deficit", "humedad baja", "riego", "urgente", "critico"],
  sed: ["seco", "deficit", "humedad baja", "riego", "agua"],
  critica: ["critico", "urgente", "riesgo alto", "alerta", "atencion"],
  critico: ["critica", "urgente", "riesgo alto", "alerta", "atencion"],
  urgente: ["critico", "riego urgente", "alerta", "necesita agua", "riesgo alto"],
  alerta: ["atencion", "critico", "urgente", "revisar", "riesgo"],
  revisar: [
    "monitoreo",
    "atencion",
    "alerta",
    "esperar",
    "verificar",
    "seguimiento",
    "observacion",
  ],
  revision: ["monitoreo", "atencion", "alerta", "esperar", "verificar"],
  cuidado: ["atencion", "monitoreo", "alerta", "revisar"],
  estable: ["optimo", "normal", "no regar", "humedad suficiente"],
  normal: ["optimo", "estable", "no regar", "monitoreo"],
  bien: ["optimo", "estable", "no regar"],
  optima: ["optimo", "estable", "no regar"],
  optimo: ["optima", "estable", "no regar"],
  calor: ["temperatura", "calido", "radiacion", "evapotranspiracion", "etc", "seco"],
  caliente: ["temperatura", "calido", "radiacion", "evapotranspiracion", "etc"],
  sol: ["radiacion", "calor", "temperatura", "evapotranspiracion"],
  viento: ["wind", "aire", "perdida humedad", "evapotranspiracion"],
  ambiente: ["perfil ambiental", "temperatura", "humedad ambiente", "radiacion", "viento"],
  suelo: ["tipo de suelo", "arenoso", "franco", "arcilloso", "retencion", "infiltracion"],
  cultivo: ["plantacion", "siembra", "etapa", "crop", "hortalizas", "flores", "frutales"],
  esperar: ["intervalo", "riego reciente", "monitorear", "no regar todavia"],
  intervalo: ["esperar", "riego reciente", "horas", "monitorear"],
  bajo: ["baja", "deficit", "seco", "riesgo"],
  baja: ["bajo", "deficit", "seco", "riesgo"],
  alto: ["alta", "critico", "urgente", "riesgo"],
  alta: ["alto", "critico", "urgente", "riesgo"],
};

function getExpandedSearchGroups(query = "") {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];

  return normalizedQuery
    .split(" ")
    .filter(Boolean)
    .map((token) => {
      const aliases = plotSearchAliasMap[token] || [];
      return [token, ...aliases.map(normalizeSearchText)].filter(Boolean);
    });
}

function getPlotSemanticSearchText(plot, index, profileLabel = "") {
  const terms = [
    plot.name,
    plot.crop,
    plot.cropStage,
    plot.soilType,
    profileLabel,
    index.status,
    index.decision,
    `inr ${index.score}`,
    `humedad ${plot.soilMoisture}`,
    `agua disponible ${index.availableWater}`,
    `deficit ${index.deficitToTargetMm}`,
    `temperatura ${plot.temperature}`,
    `radiacion ${plot.radiation}`,
    `viento ${plot.windSpeed}`,
  ];

  if (index.decision === "Riego urgente") {
    terms.push(
      "urgente",
      "critico",
      "riego",
      "regar",
      "necesita agua",
      "deficit alto",
      "humedad baja",
      "seco",
    );
  }

  if (index.decision === "Riego recomendado") {
    terms.push(
      "riego",
      "recomendado",
      "agua",
      "necesita agua",
      "deficit",
      "seco",
      "humedad baja",
    );
  }

  if (index.decision === "Esperar intervalo") {
    terms.push("esperar", "intervalo", "riego reciente", "monitorear", "revisar despues");
  }

  if (index.decision === "Monitorear" || index.status === "Monitoreo") {
    terms.push("monitorear", "monitoreo", "revisar", "seguimiento", "observacion");
  }

  if (index.decision === "No regar" || index.status === "Óptimo") {
    terms.push("estable", "optimo", "normal", "bien", "no regar", "humedad suficiente");
  }

  if (index.status === "Atención") {
    terms.push("atencion", "alerta", "cuidado", "revisar", "riesgo medio");
  }

  if (index.status === "Crítico") {
    terms.push("critico", "urgente", "alerta", "riesgo alto", "revisar", "riego urgente");
  }

  if (Number(plot.soilMoisture) <= Number(plot.criticalMoisture)) {
    terms.push("humedad critica", "suelo seco", "seco", "deficit", "agua");
  }

  if (Number(plot.temperature) >= 30) {
    terms.push("calor", "caliente", "temperatura alta", "ambiente calido");
  }

  if (Number(plot.radiation) >= 80) {
    terms.push("sol", "radiacion alta", "ambiente exigente");
  }

  if (Number(plot.windSpeed) >= 18) {
    terms.push("viento", "viento alto", "perdida humedad");
  }

  return normalizeSearchText(terms.filter(Boolean).join(" "));
}

function matchesSemanticPlotSearch(plot, index, query) {
  const groups = getExpandedSearchGroups(query);
  if (!groups.length) return true;

  const profileLabel = environmentProfiles[plot.environmentProfile]?.label || "";
  const haystack = getPlotSemanticSearchText(plot, index, profileLabel);

  return groups.every((group) => group.some((term) => haystack.includes(term)));
}

function populateCropFilter() {
  if (!dom.cropFilter) return;

  const current = dom.cropFilter.value || "all";
  const cropTypes = [
    ...new Set(
      (Array.isArray(plots) ? plots : [])
        .map((plot) => plot.crop)
        .filter(Boolean),
    ),
  ].sort((a, b) => String(a).localeCompare(String(b), "es"));

  dom.cropFilter.innerHTML = '<option value="all">Todos</option>';

  cropTypes.forEach((crop) => {
    const option = document.createElement("option");
    option.value = crop;
    option.textContent = crop;
    dom.cropFilter.appendChild(option);
  });

  dom.cropFilter.value = [...dom.cropFilter.options].some(
    (option) => option.value === current,
  )
    ? current
    : "all";
}

function populateAdvancedFilters() {
  if (dom.environmentFilter) {
    const current = dom.environmentFilter.value || "all";
    dom.environmentFilter.innerHTML = '<option value="all">Todos</option>';

    Object.entries(environmentProfiles).forEach(([key, profile]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = profile.label;
      dom.environmentFilter.appendChild(option);
    });

    dom.environmentFilter.value = [...dom.environmentFilter.options].some(
      (option) => option.value === current,
    )
      ? current
      : "all";
  }

  if (dom.soilFilter) {
    const current = dom.soilFilter.value || "all";
    dom.soilFilter.innerHTML = '<option value="all">Todos</option>';

    Object.keys(soilProfiles).forEach((soilType) => {
      const option = document.createElement("option");
      option.value = soilType;
      option.textContent = soilType;
      dom.soilFilter.appendChild(option);
    });

    dom.soilFilter.value = [...dom.soilFilter.options].some(
      (option) => option.value === current,
    )
      ? current
      : "all";
  }
}

function populateProfileSelects() {
  /*
    El selector environmentProfileSelect se conserva solo por compatibilidad
    con módulos antiguos u overlays que todavía lo tengan.
    La nueva sección Configuración de la simulación ya no lo muestra.
  */
  if (
    dom.environmentProfileSelect &&
    dom.environmentProfileSelect.dataset.ready !== "true"
  ) {
    dom.environmentProfileSelect.innerHTML = "";

    Object.entries(environmentProfiles).forEach(([key, profile]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = profile.label;
      dom.environmentProfileSelect.appendChild(option);
    });

    dom.environmentProfileSelect.dataset.ready = "true";
  }

  if (
    dom.aggregationPeriodSelect &&
    dom.aggregationPeriodSelect.dataset.ready !== "true"
  ) {
    dom.aggregationPeriodSelect.innerHTML = "";

    Object.entries(aggregationPeriods).forEach(([key, label]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = label;
      dom.aggregationPeriodSelect.appendChild(option);
    });

    dom.aggregationPeriodSelect.dataset.ready = "true";
  }

  if (
    dom.sampleIntervalSelect &&
    dom.sampleIntervalSelect.dataset.ready !== "true"
  ) {
    dom.sampleIntervalSelect.innerHTML = "";

    Object.entries(sampleIntervals).forEach(([key, label]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = label;
      dom.sampleIntervalSelect.appendChild(option);
    });

    dom.sampleIntervalSelect.dataset.ready = "true";
  }

  if (
    dom.simulationModeSelect &&
    dom.simulationModeSelect.dataset.ready !== "true"
  ) {
    dom.simulationModeSelect.innerHTML = "";

    Object.entries(simulationModePresets).forEach(([key, preset]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = preset.label;
      dom.simulationModeSelect.appendChild(option);
    });

    dom.simulationModeSelect.dataset.ready = "true";
  }

  if (dom.environmentProfileSelect) {
    dom.environmentProfileSelect.value = selectedEnvironmentProfile;
  }

  if (dom.aggregationPeriodSelect) {
    dom.aggregationPeriodSelect.value = selectedReadingsAggregationPeriod;
  }

  if (dom.sampleIntervalSelect) {
    dom.sampleIntervalSelect.value = String(selectedSampleInterval);
  }

  if (dom.simulationModeSelect) {
    dom.simulationModeSelect.value = selectedSimulationPreset;
  }
}

function refreshCropFilterOptions() {
  populateCropFilter();
  populateAdvancedFilters();
}

function getFilterState() {
  const searchControl = getPlotSearchControl();
  const queryRaw = searchControl?.value.trim() || "";

  return {
    crop: dom.cropFilter?.value || "all",
    status: dom.statusFilter?.value || "all",
    decision: dom.decisionFilter?.value || "all",
    environment: dom.environmentFilter?.value || "all",
    soil: dom.soilFilter?.value || "all",
    minIndex: getOptionalNumberFromControl(dom.minIndexFilter),
    maxIndex: getOptionalNumberFromControl(dom.maxIndexFilter),
    query: normalizeSearchText(queryRaw),
    queryRaw,
  };
}

function getFilteredPlots() {
  const filters = getFilterState();
  const sourcePlots = Array.isArray(plots) ? plots : [];

  return sourcePlots
    .map((plot) =>
      typeof getPlotViewModel === "function" ? getPlotViewModel(plot) : plot,
    )
    .filter(Boolean)
    .filter((plot) => {
      const index = getIrrigationIndex(plot);

      const matchesCrop = filters.crop === "all" || plot.crop === filters.crop;
      const matchesStatus =
        filters.status === "all" || index.status === filters.status;
      const matchesDecision =
        filters.decision === "all" || index.decision === filters.decision;
      const matchesEnvironment =
        filters.environment === "all" ||
        plot.environmentProfile === filters.environment;
      const matchesSoil =
        filters.soil === "all" || plot.soilType === filters.soil;
      const matchesMinIndex =
        filters.minIndex === null || index.score >= filters.minIndex;
      const matchesMaxIndex =
        filters.maxIndex === null || index.score <= filters.maxIndex;
      const matchesSearch = matchesSemanticPlotSearch(
        plot,
        index,
        filters.query,
      );

      return (
        matchesCrop &&
        matchesStatus &&
        matchesDecision &&
        matchesEnvironment &&
        matchesSoil &&
        matchesMinIndex &&
        matchesMaxIndex &&
        matchesSearch
      );
    });
}

function getActiveFilterLabels() {
  const filters = getFilterState();
  const labels = [];

  if (filters.queryRaw) labels.push(`Búsqueda: ${filters.queryRaw}`);
  if (filters.crop !== "all") labels.push(`Cultivo: ${filters.crop}`);
  if (filters.status !== "all") labels.push(`Estado: ${filters.status}`);
  if (filters.decision !== "all") labels.push(`Decisión: ${filters.decision}`);

  if (filters.environment !== "all") {
    labels.push(
      `Ambiente: ${
        environmentProfiles[filters.environment]?.label || filters.environment
      }`,
    );
  }

  if (filters.soil !== "all") labels.push(`Suelo: ${filters.soil}`);
  if (filters.minIndex !== null) labels.push(`INR ≥ ${filters.minIndex}`);
  if (filters.maxIndex !== null) labels.push(`INR ≤ ${filters.maxIndex}`);

  return labels;
}

function renderFilterState(filteredCount = getFilteredPlots().length) {
  const activeLabels = getActiveFilterLabels();
  const total = Array.isArray(plots) ? plots.length : 0;

  if (dom.filteredResultsLabel) {
    if (!total) {
      dom.filteredResultsLabel.textContent = "No hay parcelas registradas";
    } else if (activeLabels.length) {
      dom.filteredResultsLabel.textContent = `Mostrando ${filteredCount} de ${total} parcela(s)`;
    } else {
      dom.filteredResultsLabel.textContent = `Mostrando todas las parcelas (${total})`;
    }
  }

  if (dom.activeFilterChips) {
    dom.activeFilterChips.innerHTML = activeLabels.length
      ? activeLabels.map((label) => `<span>${escapeHtml(label)}</span>`).join("")
      : '<span class="muted-chip">Sin filtros activos</span>';
  }
}

function resetPlotFilters() {
  const searchControl = getPlotSearchControl();

  if (searchControl) searchControl.value = "";
  if (dom.cropFilter) dom.cropFilter.value = "all";
  if (dom.statusFilter) dom.statusFilter.value = "all";
  if (dom.decisionFilter) dom.decisionFilter.value = "all";
  if (dom.environmentFilter) dom.environmentFilter.value = "all";
  if (dom.soilFilter) dom.soilFilter.value = "all";
  if (dom.minIndexFilter) dom.minIndexFilter.value = "";
  if (dom.maxIndexFilter) dom.maxIndexFilter.value = "";

  renderAll();
  showToast("Filtros limpiados. Se muestran todas las parcelas.");
}