function setTextById(id, value) {
  const element = document.getElementById(id);

  if (!element) return;

  const nextValue = String(value);

  if (element.textContent !== nextValue) {
    element.textContent = nextValue;
    pulseValue(element);
  }
}

function pulseValue(element) {
  if (!element) return;

  element.classList.remove("value-pulse");
  // Forzar reflow para poder reiniciar la animación en cambios consecutivos.
  void element.offsetWidth;
  element.classList.add("value-pulse");
}

function setHtmlWithPulse(element, html) {
  if (!element) return;

  const changed = element.innerHTML !== html;

  element.innerHTML = html;

  if (changed) {
    element.classList.remove("list-refresh-pulse");
    void element.offsetWidth;
    element.classList.add("list-refresh-pulse");
  }
}

function getEmptySystemActionsHtml(
  message = "No hay parcelas registradas todavía.",
) {
  return `
    <div class="empty-state empty-state-panel">
      <strong>${escapeHtml(message)}</strong>
      <p>Agrega una parcela propia, importa un archivo o crea parcelas sorteadas desde Datos y escenarios.</p>
      <div class="empty-actions">
        <button class="primary-btn small-btn" type="button" data-empty-action="add-plot">Agregar parcela</button>
        <button class="ghost-btn small-btn" type="button" data-empty-action="quick-data">Crear parcelas sorteadas</button>
      </div>
    </div>
  `;
}

function bindEmptyStateActions(root = document) {
  root
    .querySelectorAll?.('[data-empty-action="add-plot"]')
    .forEach((button) => {
      button.addEventListener("click", openPlotRegistrationModal);
    });

  root
    .querySelectorAll?.('[data-empty-action="quick-data"]')
    .forEach((button) => {
      button.addEventListener("click", openDataQuickAccessPanel);
    });
}

function renderAggregationLabels() {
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
}

function populateOverviewDetailPlotSelect() {
  if (!dom.overviewDetailPlotSelect) return;

  ensureSelectedPlotId?.();

  const availablePlots = Array.isArray(plots) ? plots : [];

  if (!availablePlots.length) {
    dom.overviewDetailPlotSelect.innerHTML =
      '<option value="">Sin parcelas</option>';
    dom.overviewDetailPlotSelect.value = "";
    dom.overviewDetailPlotSelect.disabled = true;
    return;
  }

  const currentValue = selectedPlotId
    ? String(selectedPlotId)
    : String(availablePlots[0].id);

  dom.overviewDetailPlotSelect.disabled = false;
  dom.overviewDetailPlotSelect.innerHTML = availablePlots
    .map(
      (plot) =>
        `<option value="${escapeHtml(plot.id)}">${escapeHtml(plot.name || `Parcela ${plot.id}`)}</option>`,
    )
    .join("");

  const exists = [...dom.overviewDetailPlotSelect.options].some(
    (option) => option.value === currentValue,
  );

  dom.overviewDetailPlotSelect.value = exists
    ? currentValue
    : String(availablePlots[0].id);
}

function renderKPIs() {
  const summary = calculateDashboardSummary();

  renderAggregationLabels();

  setTextById("totalPlots", summary.totalPlots);
  setTextById("activeAlerts", summary.activeAlerts);
  setTextById("estimatedSavingsLiters", formatLiters(summary.saved));
  setTextById(
    "estimatedSavingsPercent",
    `${summary.savedPercent}% vs riego fijo`,
  );
  setTextById("avgSoilMoisture", `${summary.avgSoil}%`);
  setTextById("avgAvailableWater", `${summary.avgAvailableWater}%`);
  setTextById("avgTemperature", `${summary.avgTemp}°C`);
  setTextById("avgAirHumidity", `${summary.avgAir}%`);
  setTextById("avgEtc", `${summary.avgEtc} mm/día`);
  setTextById("avgDeficitMm", `${summary.avgDeficitMm} mm`);
  setTextById("sampleCount", summary.sampleCount);
  setTextById("riskScore", summary.riskScore);

  const riskRing = document.getElementById("riskRing");
  if (riskRing) {
    const nextScore = `${summary.riskScore}%`;
    if (riskRing.style.getPropertyValue("--score") !== nextScore) {
      riskRing.style.setProperty("--score", nextScore);
      pulseValue(riskRing);
    }
  }

  setTextById(
    "sidebarProfileLabel",
    environmentProfiles[selectedEnvironmentProfile]?.label || "Sin perfil",
  );
  setTextById("sidebarDataSourceLabel", dataSource);
  setTextById("sidebarSimulationProgress", getSimulationProgressText());

  const sidebarCountdownLabel = document.getElementById(
    "sidebarSimulationCountdown",
  );
  if (sidebarCountdownLabel)
    sidebarCountdownLabel.textContent = getSimulationCountdownLabel();

  const scenarioLabel = document.getElementById("currentProfileLabel");
  const dataSourceLabel = document.getElementById("dataSourceLabel");
  const lastUpdateLabel = document.getElementById("lastUpdateLabel");
  const simulationProgressLabel = document.getElementById(
    "simulationProgressLabel",
  );

  if (scenarioLabel)
    scenarioLabel.textContent =
      environmentProfiles[selectedEnvironmentProfile]?.label || "Sin perfil";
  if (dataSourceLabel) dataSourceLabel.textContent = dataSource;
  if (lastUpdateLabel) lastUpdateLabel.textContent = nowLabel();
  if (simulationProgressLabel)
    simulationProgressLabel.textContent = getSimulationProgressText();

  const simulationCountdownLabel = document.getElementById(
    "simulationCountdownLabel",
  );
  if (simulationCountdownLabel)
    simulationCountdownLabel.textContent = getSimulationCountdownLabel();

  const simulationConfig = getActiveSimulationConfig();

  if (dom.simulationModeLabel)
    dom.simulationModeLabel.textContent = simulationConfig.label;

  if (dom.simulationScaleLabel) {
    const stepHours = simulationConfig.simulatedStepMinutes / 60;
    const stepLabel =
      stepHours >= 24
        ? `${round(stepHours / 24, 1)} día(s) por muestra`
        : `${round(stepHours, 1)} h por muestra`;

    dom.simulationScaleLabel.textContent = `${simulationConfig.totalSteps} muestras · ${stepLabel}`;
  }

  renderSimulationTimer();

  const title = document.getElementById("globalRecommendationTitle");
  const text = document.getElementById("globalRecommendationText");
  const meta = document.getElementById("globalRecommendationMeta");

  if (title && text) {
    if (summary.totalPlots === 0) {
      title.textContent = "El sistema está listo para cargar parcelas";
      text.textContent =
        "Aún no hay datos activos. Registra una parcela propia, importa un archivo o genera parcelas sorteadas para comenzar.";
    } else if (summary.urgentCount > 0) {
      title.textContent = `${summary.urgentCount} parcela(s) requieren riego urgente`;
      text.textContent =
        "El modelo detectó déficit hídrico crítico usando humedad calibrada, agua disponible y balance hídrico.";
    } else if (summary.recommendedCount > 0) {
      title.textContent = "El sistema recomienda riego selectivo";
      text.textContent = `${summary.recommendedCount} parcela(s) superan el umbral de riego. Las demás zonas se mantienen en monitoreo.`;
    } else if (summary.waitCount > 0) {
      title.textContent = "Hay parcelas esperando intervalo mínimo";
      text.textContent = `${summary.waitCount} parcela(s) presentan demanda, pero el riego reciente evita aplicar agua nuevamente.`;
    } else {
      title.textContent = "Las parcelas se encuentran estables";
      text.textContent =
        "No se detectan riesgos inmediatos de estrés hídrico con las lecturas actuales.";
    }
  }

  if (meta) {
    meta.innerHTML = `
      <span>Promedio INR: ${summary.riskScore}/100</span>
      <span>Muestras: ${summary.sampleCount}</span>
      <span>Manual: ${summary.manualSampleCount || 0}</span>
      <span>Automática: ${summary.automaticSampleCount || 0}</span>
      <span>Riegos: ${summary.irrigationCount || 0}</span>
      <span>Lecturas: ${getAggregationPeriodLabel(selectedReadingsAggregationPeriod)}</span>
      <span>Riegos: ${getAggregationPeriodLabel(selectedIrrigationAggregationPeriod)}</span>
    `;
  }
}

function buildDetailHtml(plot, compact = false) {
  const index = getIrrigationIndex(plot);
  const soil = getSoilProfile(plot);
  const profile =
    environmentProfiles[plot.environmentProfile] ||
    environmentProfiles.templadoEstable;
  const latestReading = plot.latestReading;
  const latestIrrigation = plot.latestIrrigation;

  const compactMetrics = compact
    ? `
      <div class="metric-grid">
        <div class="metric-box"><span>Humedad calibrada</span><strong>${plot.soilMoisture}%</strong></div>
        <div class="metric-box"><span>Agua disponible</span><strong>${index.availableWater}%</strong></div>
        <div class="metric-box"><span>Déficit</span><strong>${index.deficitToTargetMm} mm</strong></div>
        <div class="metric-box"><span>INR</span><strong>${index.score}/100</strong></div>
      </div>
    `
    : `
      <div class="metric-grid">
        <div class="metric-box"><span>Humedad calibrada</span><strong>${plot.soilMoisture}%</strong></div>
        <div class="metric-box"><span>Agua disponible</span><strong>${index.availableWater}%</strong></div>
        <div class="metric-box"><span>Agua disponible actual</span><strong>${index.currentAvailableWaterMm} mm</strong></div>
        <div class="metric-box"><span>Déficit al objetivo</span><strong>${index.deficitToTargetMm} mm</strong></div>
        <div class="metric-box"><span>ETc estimada</span><strong>${index.evapotranspiration} mm/día</strong></div>
        <div class="metric-box"><span>Temperatura ambiente</span><strong>${plot.temperature}°C</strong></div>
        <div class="metric-box"><span>Radiación</span><strong>${plot.radiation}/100</strong></div>
        <div class="metric-box"><span>Viento</span><strong>${plot.windSpeed} km/h</strong></div>
      </div>
    `;

  return `
    <div class="detail-grid">
      <div class="detail-top">
        <div>
          <h4>${escapeHtml(plot.crop)} · etapa ${escapeHtml(plot.cropStage)}</h4>
          <p>${formatNumber.format(plot.areaM2)} m² · ${escapeHtml(plot.soilType)} · ${escapeHtml(profile.label)}</p>
        </div>
        <span class="status-pill ${getStatusClass(index.status)}">${index.status}</span>
      </div>

      <div class="decision-box ${getDecisionClass(index.decision)}">
        <span>Decisión actual</span>
        <strong>${index.decision}</strong>
        <p>Índice de necesidad de riego: ${index.score}/100</p>
      </div>

      ${compactMetrics}

      <div class="moisture-range-block">
        <span class="eyebrow">Humedad calibrada frente al perfil suelo/cultivo</span>
        <div class="progress-shell">
          <div class="progress-bar" style="width: ${Math.min(plot.soilMoisture, 100)}%"></div>
          <span class="progress-marker marker-critical" style="left: ${plot.criticalMoisture}%" title="Crítico"></span>
          <span class="progress-marker" style="left: ${plot.targetMoisture}%" title="Objetivo"></span>
          <span class="progress-marker marker-field" style="left: ${plot.fieldCapacity}%" title="Capacidad de campo"></span>
        </div>
        <div class="range-labels">
          <span><strong>Marchitez</strong>${plot.wiltingPoint}%</span>
          <span><strong>Crítico</strong>${plot.criticalMoisture}%</span>
          <span><strong>Objetivo</strong>${plot.targetMoisture}%</span>
          <span><strong>Campo</strong>${plot.fieldCapacity}%</span>
        </div>
      </div>

      ${
        compact
          ? ""
          : `
        <div class="metric-grid">
          <div class="metric-box">
            <span>Lecturas registradas</span>
            <strong>${plot.readingsCount || 0}</strong>
          </div>
          <div class="metric-box">
            <span>Última lectura</span>
            <strong>${latestReading ? getNotificationTimeLabel(latestReading.timestamp) : "Sin lecturas"}</strong>
          </div>
          <div class="metric-box">
            <span>Último riego</span>
            <strong>${latestIrrigation ? getNotificationTimeLabel(latestIrrigation.timestamp) : escapeHtml(plot.lastIrrigation || "Sin riego")}</strong>
          </div>
          <div class="metric-box">
            <span>Intervalo mínimo</span>
            <strong>${plot.minimumIrrigationInterval} h</strong>
          </div>
          <div class="metric-box">
            <span>Lámina neta calculada</span>
            <strong>${index.netRequiredMm} mm</strong>
          </div>
          <div class="metric-box">
            <span>Riego sugerido</span>
            <strong>${index.recommendedMinutes} min · ${formatLiters(index.recommendedWater)}</strong>
          </div>
        </div>

        <div class="soil-note">
          <strong>Perfil de suelo:</strong>
          <span>${escapeHtml(soil.soilBehaviorProfile)}. Retención ${escapeHtml(soil.waterRetention)}, infiltración ${escapeHtml(soil.infiltration)}.</span>
        </div>
      `
      }

      <div class="explain-list">
        <strong>Motivos de la decisión</strong>
        ${
          index.reasons?.length
            ? index.reasons
                .map((reason) => `<p>${escapeHtml(reason)}</p>`)
                .join("")
            : "<p>Sin motivos adicionales para mostrar.</p>"
        }
      </div>
    </div>
  `;
}

function openPlotDetailModal(plot = getSelectedPlotViewModel()) {
  if (!dom.plotDetailModal || !plot) return;

  if (dom.plotDetailModalTitle)
    dom.plotDetailModalTitle.textContent = plot.name;
  if (dom.plotDetailModalCard)
    dom.plotDetailModalCard.innerHTML = buildDetailHtml(plot, false);

  dom.plotDetailModal.hidden = false;
  dom.closePlotDetailModalBtn?.focus();
}

function closePlotDetailModal() {
  if (!dom.plotDetailModal) return;
  dom.plotDetailModal.hidden = true;
}

function renderDetails() {
  populateOverviewDetailPlotSelect();
  const plot = getSelectedPlotViewModel();

  if (!plot) {
    if (dom.overviewDetailTitle) {
      dom.overviewDetailTitle.textContent = "Sin parcela seleccionada";
    }

    if (dom.overviewDetailCard) {
      dom.overviewDetailCard.innerHTML = getEmptySystemActionsHtml();
      bindEmptyStateActions(dom.overviewDetailCard);
    }

    if (dom.plotDetailTitle) {
      dom.plotDetailTitle.textContent = "Sin parcelas registradas";
    }

    if (dom.plotDetailCard) {
      dom.plotDetailCard.innerHTML = getEmptySystemActionsHtml();
      bindEmptyStateActions(dom.plotDetailCard);
    }

    if (dom.plotDetailModal && !dom.plotDetailModal.hidden) {
      closePlotDetailModal();
    }

    return;
  }

  if (dom.overviewDetailTitle) dom.overviewDetailTitle.textContent = plot.name;
  if (dom.overviewDetailCard) {
    dom.overviewDetailCard.innerHTML = buildDetailHtml(plot, true);
  }

  if (dom.plotDetailTitle) dom.plotDetailTitle.textContent = plot.name;
  if (dom.plotDetailCard) {
    dom.plotDetailCard.innerHTML = buildDetailHtml(plot, false);
  }

  if (dom.plotDetailModal && !dom.plotDetailModal.hidden) {
    openPlotDetailModal(plot);
  }
}

function selectPlotAndRender(plotId) {
  const normalizedId = Number(plotId);
  const exists = plots.some((plot) => Number(plot.id) === normalizedId);

  if (!exists) return;

  selectedPlotId = normalizedId;

  commitAppDataMutation({
    render: true,
    save: true,
    syncControls: true,
    rebuildIrrigation: true,
  });

  if (currentSection === "plots") {
    openPlotDetailModal(getSelectedPlotViewModel());
  }
}

function updatePlotsSectionSummary(filteredPlots = []) {
  const allPlotViewModels =
    typeof getPlotViewModels === "function"
      ? getPlotViewModels()
      : Array.isArray(plots)
        ? plots
        : [];

  const indexes = allPlotViewModels.map((plot) => getIrrigationIndex(plot));
  const criticalCount = indexes.filter((index) => index.status === "Crítico").length;
  const irrigationCount = indexes.filter((index) =>
    ["Riego recomendado", "Riego urgente"].includes(index.decision),
  ).length;

  setTextById("plotsTotalCount", allPlotViewModels.length);
  setTextById("plotsVisibleCount", filteredPlots.length);
  setTextById("plotsCriticalCount", criticalCount);
  setTextById("plotsIrrigationCount", irrigationCount);
}

function getPlotCardHtml(plot) {
  const index = getIrrigationIndex(plot);
  const latestIrrigation = plot.latestIrrigation;
  const profile =
    environmentProfiles[plot.environmentProfile] ||
    environmentProfiles.templadoEstable;
  const isActive = Number(plot.id) === Number(selectedPlotId);

  return `
    <button
      class="plot-summary-card ${isActive ? "active" : ""}"
      type="button"
      data-plot-id="${plot.id}"
      aria-label="Abrir detalle técnico de ${escapeHtml(plot.name)}"
    >
      <span class="plot-summary-top">
        <span>
          <strong>${escapeHtml(plot.name)}</strong>
          <small>${escapeHtml(plot.crop)} · etapa ${escapeHtml(plot.cropStage || "media")}</small>
        </span>
        <em class="status-pill ${getStatusClass(index.status)}">${index.status}</em>
      </span>

      <span class="plot-summary-subtitle">
        ${escapeHtml(plot.soilType)} · ${escapeHtml(profile.label)} · ${formatNumber.format(plot.areaM2 || 0)} m²
      </span>

      <span class="plot-summary-decision ${getDecisionClass(index.decision)}">
        ${escapeHtml(index.decision)}
      </span>

      <span class="plot-summary-metrics">
        <span><b>${plot.soilMoisture}%</b><small>Humedad</small></span>
        <span><b>${index.availableWater}%</b><small>Agua disp.</small></span>
        <span><b>${index.deficitToTargetMm} mm</b><small>Déficit</small></span>
        <span><b>${index.score}/100</b><small>INR</small></span>
        <span><b>${index.evapotranspiration}</b><small>ETc mm/día</small></span>
        <span><b>${plot.readingsCount || 0}</b><small>Lecturas</small></span>
      </span>

      <small class="plot-summary-footer">
        ${latestIrrigation ? `Último riego ${getNotificationTimeLabel(latestIrrigation.timestamp)}` : "Sin riego registrado"}
      </small>
    </button>
  `;
}

function renderTable() {
  ensureSelectedPlotId?.();

  const filteredPlots = getFilteredPlots();

  renderFilterState(filteredPlots.length);
  updatePlotsSectionSummary(filteredPlots);

  const plotsSection = document.getElementById("section-plots");
  if (plotsSection) bindEmptyStateActions(plotsSection);

  if (dom.plotsTableBody) {
    dom.plotsTableBody.innerHTML = "";
  }

  if (!dom.plotsCardsGrid) return;

  if (!plots.length) {
    dom.plotsCardsGrid.innerHTML = getEmptySystemActionsHtml();
    bindEmptyStateActions(dom.plotsCardsGrid);
    return;
  }

  if (!filteredPlots.length) {
    dom.plotsCardsGrid.innerHTML = `
      <div class="empty-state empty-state-panel plots-empty-state">
        <strong>No hay parcelas para los filtros actuales</strong>
        <p>Limpia los filtros o usa una búsqueda más amplia para volver a ver las parcelas registradas.</p>
        <div class="empty-actions">
          <button class="ghost-btn small-btn" type="button" data-empty-action="clear-filters">Limpiar filtros</button>
        </div>
      </div>
    `;

    dom.plotsCardsGrid
      .querySelector('[data-empty-action="clear-filters"]')
      ?.addEventListener("click", resetPlotFilters);

    return;
  }

  setHtmlWithPulse(
    dom.plotsCardsGrid,
    filteredPlots.map(getPlotCardHtml).join(""),
  );

  dom.plotsCardsGrid.querySelectorAll("[data-plot-id]").forEach((card) => {
    card.addEventListener("click", () =>
      selectPlotAndRender(card.dataset.plotId),
    );
  });
}

function getAlertData() {
  return getPlotViewModels()
    .flatMap((plot) => {
      const index = getIrrigationIndex(plot);
      const alerts = [];

      if (index.status === "Crítico" || index.status === "Atención") {
        alerts.push({
          title: plot.name,
          crop: plot.crop,
          priority: index.status === "Crítico" ? "high" : "medium",
          message: `${index.decision}: humedad ${plot.soilMoisture}%, agua disponible ${index.availableWater}%, déficit ${index.deficitToTargetMm} mm, INR ${index.score}/100.`,
          tag: index.status,
        });
      }

      if (!index.intervalReady && index.score >= 45) {
        alerts.push({
          title: plot.name,
          crop: plot.crop,
          priority: "watch",
          message: `La parcela aún no cumple el intervalo mínimo de riego. Faltan ${index.intervalRemaining} h.`,
          tag: "Intervalo",
        });
      }

      if (plot.soilMoisture <= plot.wiltingPoint + 5) {
        alerts.push({
          title: plot.name,
          crop: plot.crop,
          priority: "high",
          message: `La humedad calibrada está cerca del punto de marchitez (${plot.wiltingPoint}%).`,
          tag: "Suelo",
        });
      }

      if (
        plot.temperature >= 33 ||
        plot.radiation >= 90 ||
        plot.windSpeed >= 24
      ) {
        alerts.push({
          title: plot.name,
          crop: plot.crop,
          priority: "watch",
          message: `Condiciones ambientales exigentes: ${plot.temperature}°C, radiación ${plot.radiation}/100, viento ${plot.windSpeed} km/h.`,
          tag: "Ambiente",
        });
      }

      return alerts;
    })
    .sort((a, b) => {
      const order = { high: 0, medium: 1, watch: 2, low: 3 };
      return order[a.priority] - order[b.priority];
    });
}

function renderAlerts() {
  const alertData = getAlertData();

  const html = alertData.length
    ? alertData
        .map(
          (alert) => `
          <article class="alert-item alert-priority-${alert.priority}">
            <strong>${escapeHtml(alert.title)} · ${escapeHtml(alert.crop)}</strong>
            <p>${escapeHtml(alert.message)}</p>
            <span>${escapeHtml(alert.tag)}</span>
          </article>
        `,
        )
        .join("")
    : '<p class="empty-state">No hay alertas activas con las condiciones actuales.</p>';

  if (dom.alertsList) setHtmlWithPulse(dom.alertsList, html);

  if (dom.priorityAlertsList) {
    setHtmlWithPulse(
      dom.priorityAlertsList,
      alertData.length
        ? html
        : '<p class="empty-state">No hay alertas prioritarias.</p>',
    );
  }
}

/* =========================================================
   Historial de riego auditable
   ========================================================= */

function getIrrigationSourceLabel(source) {
  const labels = {
    automatic: "Simulación automática",
    manual: "Manual",
    scenario: "Escenario",
    generated: "Generación controlada",
    imported: "Importación",
    system: "Sistema",
    base: "Sistema base",
  };

  return labels[source] || source || "Sistema";
}

function getIrrigationPeriodFilterRange(period) {
  const now = new Date();

  if (period === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);

    return { start, end: now };
  }

  if (period === "week") {
    const start = new Date(now);
    start.setDate(start.getDate() - 7);

    return { start, end: now };
  }

  if (period === "month") {
    const start = new Date(now);
    start.setDate(start.getDate() - 30);

    return { start, end: now };
  }

  if (period === "year") {
    const start = new Date(now);
    start.setFullYear(start.getFullYear() - 1);

    return { start, end: now };
  }

  return null;
}

function getIrrigationAuditFilterState() {
  return {
    plotId: dom.irrigationPlotFilter?.value || "all",
    source: dom.irrigationSourceFilter?.value || "all",
    decision: dom.irrigationDecisionFilter?.value || "all",
    period: dom.irrigationPeriodFilter?.value || "all",
  };
}

function populateIrrigationAuditPlotFilter() {
  if (!dom.irrigationPlotFilter) return;

  const current = dom.irrigationPlotFilter.value || "all";

  dom.irrigationPlotFilter.innerHTML = `
    <option value="all">Todas</option>
    ${(Array.isArray(plots) ? plots : [])
      .map(
        (plot) =>
          `<option value="${plot.id}">${escapeHtml(plot.name)}</option>`,
      )
      .join("")}
  `;

  const exists = [...dom.irrigationPlotFilter.options].some(
    (option) => option.value === current,
  );
  dom.irrigationPlotFilter.value = exists ? current : "all";
}

function getFilteredIrrigationRecords() {
  const filters = getIrrigationAuditFilterState();
  const range = getIrrigationPeriodFilterRange(filters.period);

  return getAllIrrigationRecords().filter((record) => {
    const recordDate = new Date(record.timestamp);

    const matchesPlot =
      filters.plotId === "all" ||
      Number(record.plotId) === Number(filters.plotId);

    const matchesSource =
      filters.source === "all" || record.source === filters.source;

    const matchesDecision =
      filters.decision === "all" ||
      record.decision === filters.decision ||
      record.modelDecision === filters.decision;

    const matchesPeriod =
      !range || (recordDate >= range.start && recordDate <= range.end);

    return matchesPlot && matchesSource && matchesDecision && matchesPeriod;
  });
}

function getIrrigationActiveFilterLabels() {
  const filters = getIrrigationAuditFilterState();
  const labels = [];

  if (filters.plotId !== "all") {
    const plot = getExistingPlotById(filters.plotId);
    labels.push(`Parcela: ${plot?.name || filters.plotId}`);
  }

  if (filters.source !== "all") {
    labels.push(`Fuente: ${getIrrigationSourceLabel(filters.source)}`);
  }

  if (filters.decision !== "all") {
    labels.push(`Decisión: ${filters.decision}`);
  }

  if (filters.period !== "all") {
    const periodLabels = {
      today: "Hoy",
      week: "Últimos 7 días",
      month: "Últimos 30 días",
      year: "Último año",
    };

    labels.push(`Rango: ${periodLabels[filters.period] || filters.period}`);
  }

  labels.push(
    `Agrupación: ${getAggregationPeriodLabel(selectedIrrigationAggregationPeriod)}`,
  );

  return labels;
}

function renderIrrigationFilterState(filteredCount, totalCount) {
  const labels = getIrrigationActiveFilterLabels();

  if (dom.irrigationFilteredResultsLabel) {
    dom.irrigationFilteredResultsLabel.textContent = labels.length
      ? `Mostrando ${filteredCount} de ${totalCount} evento(s)`
      : `Historial completo (${totalCount} evento(s))`;
  }

  if (dom.irrigationActiveFilterChips) {
    dom.irrigationActiveFilterChips.innerHTML = labels.length
      ? labels.map((label) => `<span>${escapeHtml(label)}</span>`).join("")
      : '<span class="muted-chip">Sin filtros activos</span>';
  }
}

function renderIrrigationAuditSummary(records) {
  if (!dom.irrigationAuditSummary) return;

  const audit = calculateIrrigationAuditSummary(records);
  const grouped = aggregateIrrigationByPeriod(
    records,
    selectedIrrigationAggregationPeriod,
  );

  dom.irrigationAuditSummary.innerHTML = `
    <div class="data-source-pill">
      <span>Eventos filtrados</span>
      <strong>${audit.eventCount}</strong>
    </div>
    <div class="data-source-pill">
      <span>Grupos visibles</span>
      <strong>${grouped.length}</strong>
    </div>
    <div class="data-source-pill">
      <span>Agrupación</span>
      <strong>${getAggregationPeriodLabel(selectedIrrigationAggregationPeriod)}</strong>
    </div>
    <div class="data-source-pill">
      <span>Litros aplicados</span>
      <strong>${formatLiters(audit.totalApplied)}</strong>
    </div>
    <div class="data-source-pill">
      <span>Riego fijo estimado</span>
      <strong>${formatLiters(audit.totalConventional)}</strong>
    </div>
    <div class="data-source-pill">
      <span>Ahorro estimado</span>
      <strong>${formatLiters(audit.totalSaved)}</strong>
    </div>
    <div class="data-source-pill">
      <span>Ahorro porcentual</span>
      <strong>${audit.savedPercent}%</strong>
    </div>
    <div class="data-source-pill">
      <span>Duración total</span>
      <strong>${audit.totalDuration} min</strong>
    </div>
    <div class="data-source-pill">
      <span>INR promedio</span>
      <strong>${audit.avgIndex}/100</strong>
    </div>
  `;
}

function renderIrrigationAuditRecord(record) {
  const time = record.timestamp
    ? new Date(record.timestamp).toLocaleString("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Sin fecha";

  const sourceLabel = getIrrigationSourceLabel(record.source);
  const savedPercent = record.conventionalWaterLiters
    ? Math.round(
        (record.waterSavedLiters / record.conventionalWaterLiters) * 100,
      )
    : 0;

  return `
    <article class="log-item irrigation-audit-item">
      <div class="log-head">
        <div>
          <strong>${escapeHtml(record.plotName || "Parcela sin nombre")}</strong>
          <p>${escapeHtml(time)}</p>
        </div>
        <span class="status-pill ${getDecisionClass(record.modelDecision || record.decision)}">
          ${escapeHtml(record.modelDecision || record.decision || "Riego registrado")}
        </span>
      </div>

      <div class="irrigation-audit-body">
        <div class="irrigation-audit-reason">
          <span>Motivo auditable</span>
          <p>${escapeHtml(record.reason || "Sin motivo registrado.")}</p>
        </div>

        <div class="irrigation-audit-metrics">
          <div><span>Fuente</span><strong>${escapeHtml(sourceLabel)}</strong></div>
          <div><span>Decisión registrada</span><strong>${escapeHtml(record.decision || "Riego registrado")}</strong></div>
          <div><span>Litros aplicados</span><strong>${formatLiters(record.appliedWaterLiters)}</strong></div>
          <div><span>Litros convencionales</span><strong>${formatLiters(record.conventionalWaterLiters)}</strong></div>
          <div><span>Ahorro</span><strong>${formatLiters(record.waterSavedLiters)} · ${savedPercent}%</strong></div>
          <div><span>Duración</span><strong>${record.durationMinutes} min</strong></div>
          <div><span>INR</span><strong>${record.irrigationIndex}/100</strong></div>
          <div><span>Déficit</span><strong>${record.deficitToTargetMm} mm</strong></div>
          <div><span>Lámina neta</span><strong>${record.netRequiredMm} mm</strong></div>
          <div><span>Agua disponible</span><strong>${record.availableWater}%</strong></div>
        </div>
      </div>
    </article>
  `;
}

function renderLog() {
  if (!dom.irrigationLog) return;

  populateIrrigationAuditPlotFilter();

  const allRecords = getAllIrrigationRecords();
  const records = getFilteredIrrigationRecords();

  renderIrrigationFilterState(records.length, allRecords.length);
  renderIrrigationAuditSummary(records);

  if (!allRecords.length) {
    setHtmlWithPulse(
      dom.irrigationLog,
      `
      <div class="empty-state empty-state-panel">
        <strong>No hay riegos registrados todavía</strong>
        <p>
          El historial se llenará únicamente cuando exista un evento real de riego:
          simulación automática con decisión de riego, importación o registro futuro de riego manual.
        </p>
      </div>
    `,
    );
    return;
  }

  if (!records.length) {
    setHtmlWithPulse(
      dom.irrigationLog,
      `
      <div class="empty-state empty-state-panel">
        <strong>No hay eventos para los filtros actuales</strong>
        <p>Limpia los filtros o cambia la parcela, fuente, decisión o rango seleccionado.</p>
      </div>
    `,
    );
    return;
  }

  setHtmlWithPulse(
    dom.irrigationLog,
    records.slice(0, 120).map(renderIrrigationAuditRecord).join(""),
  );
}

function resetIrrigationAuditFilters() {
  if (dom.irrigationPlotFilter) dom.irrigationPlotFilter.value = "all";
  if (dom.irrigationSourceFilter) dom.irrigationSourceFilter.value = "all";
  if (dom.irrigationDecisionFilter) dom.irrigationDecisionFilter.value = "all";
  if (dom.irrigationPeriodFilter) dom.irrigationPeriodFilter.value = "all";

  renderAll();

  showToast("Filtros del historial de riego limpiados.");
}

function getIrrigationAuditExportRows(
  records = getFilteredIrrigationRecords(),
) {
  return records.map((record) => ({
    fecha: new Date(record.timestamp).toLocaleString("es-CO"),
    periodo_agrupacion: getAggregationPeriodLabel(
      selectedIrrigationAggregationPeriod,
    ),
    periodo: getPeriodKeyFromDate(
      record.timestamp,
      selectedIrrigationAggregationPeriod,
    ),
    parcela: record.plotName,
    fuente: getIrrigationSourceLabel(record.source),
    decision_registrada: record.decision,
    decision_modelo: record.modelDecision,
    motivo: record.reason,
    litros_aplicados: record.appliedWaterLiters,
    litros_convencionales: record.conventionalWaterLiters,
    ahorro_litros: record.waterSavedLiters,
    duracion_minutos: record.durationMinutes,
    inr: record.irrigationIndex,
    deficit_mm: record.deficitToTargetMm,
    lamina_neta_mm: record.netRequiredMm,
    agua_disponible_porcentaje: record.availableWater,
    humedad_suelo_porcentaje: record.soilMoisture,
    simulacion_id: record.simulationRunId || "",
  }));
}

function exportIrrigationAuditHistory() {
  const rows = getIrrigationAuditExportRows();

  if (!rows.length) {
    showToast("No hay eventos de riego para exportar.");
    return;
  }

  downloadCsv("historial_riego_auditable.csv", rows);
  showToast("Historial de riego exportado.");
}

/* =========================================================
   Lecturas / Interpretación textual y filtros por rango
   ========================================================= */

function getActiveReadingsRange() {
  return dom.readingsRangeSelect?.value || "all";
}

function getReadingsRangeLabelFromValue(value = getActiveReadingsRange()) {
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

function getReadingsRangeStartDate(value = getActiveReadingsRange()) {
  const now = new Date();

  if (value === "24h") {
    const start = new Date(now);
    start.setHours(start.getHours() - 24);
    return start;
  }

  if (value === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 7);
    return start;
  }

  if (value === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 30);
    return start;
  }

  if (value === "12m") {
    const start = new Date(now);
    start.setFullYear(start.getFullYear() - 1);
    return start;
  }

  if (value === "year") {
    return new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
  }

  return null;
}

function filterReadingsByActiveRange(readings = []) {
  const start = getReadingsRangeStartDate();

  if (!start) return Array.isArray(readings) ? readings : [];

  return (Array.isArray(readings) ? readings : []).filter((reading) => {
    const date = new Date(reading.timestamp);
    return !Number.isNaN(date.getTime()) && date >= start;
  });
}

function getFilteredReadingsForPlot(plotId) {
  if (typeof getReadingsForPlot !== "function") return [];
  return filterReadingsByActiveRange(getReadingsForPlot(plotId));
}

function getFilteredAllReadings() {
  if (typeof getAllReadings !== "function") return [];
  return filterReadingsByActiveRange(getAllReadings());
}

function getReadingInterpretationSelection() {
  return dom.readingInterpretationPlotSelect?.value || "selected";
}

function populateReadingInterpretationPlotSelect() {
  if (!dom.readingInterpretationPlotSelect) return;

  const current = dom.readingInterpretationPlotSelect.value || "selected";
  const plotViewModels =
    typeof getPlotViewModels === "function" ? getPlotViewModels() : [];

  const selectedPlot = getSelectedPlotViewModel();

  dom.readingInterpretationPlotSelect.innerHTML = `
    <option value="selected">Parcela seleccionada${selectedPlot ? `: ${escapeHtml(selectedPlot.name)}` : ""}</option>
    <option value="all">Resumen general</option>
    ${plotViewModels
      .map(
        (plot) =>
          `<option value="${escapeHtml(plot.id)}">${escapeHtml(plot.name)}</option>`,
      )
      .join("")}
  `;

  const exists = [...dom.readingInterpretationPlotSelect.options].some(
    (option) => option.value === current,
  );

  dom.readingInterpretationPlotSelect.value = exists ? current : "selected";
}

function getTrendFromReadings(readings = []) {
  const sorted = [...(Array.isArray(readings) ? readings : [])].sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp),
  );

  if (sorted.length < 2) {
    return {
      delta: 0,
      label: "Sin tendencia suficiente",
      description: "No hay suficientes muestras en el rango seleccionado para estimar una tendencia.",
    };
  }

  const first = Number(sorted[0].soilMoisture || 0);
  const last = Number(sorted[sorted.length - 1].soilMoisture || 0);
  const delta = round(last - first, 1);

  if (delta > 2) {
    return {
      delta,
      label: "Recuperación",
      description: `La humedad subió ${delta}% en el rango seleccionado. La parcela muestra recuperación o efecto de riego reciente.`,
    };
  }

  if (delta < -2) {
    return {
      delta,
      label: "Secamiento",
      description: `La humedad bajó ${Math.abs(delta)}% en el rango seleccionado. La parcela está perdiendo agua y conviene vigilar su déficit.`,
    };
  }

  return {
    delta,
    label: "Estable",
    description: `La humedad se mantuvo prácticamente estable (${delta}%). No hay una variación fuerte en el rango seleccionado.`,
  };
}

function getLatestGroupedReadingLabel(readings = []) {
  const grouped = aggregateReadingsByPeriod(
    readings,
    selectedReadingsAggregationPeriod,
  );

  const latestGroup = grouped[grouped.length - 1];

  return latestGroup ? latestGroup.periodLabel : "";
}

function buildPlotBehaviorText(plot, readings = []) {
  const index = getIrrigationIndex(plot);
  const trend = getTrendFromReadings(readings);
  const latestGroupLabel = getLatestGroupedReadingLabel(readings);
  const sampleText = readings.length === 1 ? "1 muestra" : `${readings.length} muestras`;

  return `
    <strong>${escapeHtml(plot.name)} · ${escapeHtml(index.decision)}</strong>
    <p>
      En ${escapeHtml(getReadingsRangeLabelFromValue())}, la parcela tiene ${sampleText} registradas.
      Su humedad calibrada actual es ${plot.soilMoisture}%, con ${index.availableWater}% de agua disponible
      y un déficit de ${index.deficitToTargetMm} mm frente al objetivo.
    </p>
    <p>
      Comportamiento detectado: <strong>${escapeHtml(trend.label)}</strong>.
      ${escapeHtml(trend.description)}
    </p>
    <p>
      El modelo calcula un INR de ${index.score}/100. La ETc estimada es ${index.evapotranspiration} mm/día,
      considerando temperatura, humedad ambiental, radiación, viento y coeficiente del cultivo.
    </p>
    <p>
      Agua sugerida: ${formatLiters(index.recommendedWater)}. Tiempo sugerido:
      ${index.recommendedMinutes} min. Agua bajo riego fijo:
      ${formatLiters(index.conventionalWater)}. Ahorro potencial:
      ${formatLiters(index.waterSaved)}.
    </p>
    ${
      readings.length
        ? `<p><strong>Último grupo visible:</strong> ${escapeHtml(latestGroupLabel || "Sin grupo")}. Vista actual: ${getAggregationSummaryLabel(selectedReadingsAggregationPeriod)}.</p>`
        : "<p><strong>Sin muestras en este rango:</strong> cambia el rango de tiempo o genera nuevas lecturas para ver el comportamiento.</p>"
    }
  `;
}

function renderReadingGlobalSummary() {
  if (!dom.readingGlobalSummary) return;

  const plotViewModels =
    typeof getPlotViewModels === "function" ? getPlotViewModels() : [];
  const allReadings = getFilteredAllReadings();

  if (!plotViewModels.length) {
    dom.readingGlobalSummary.innerHTML = getEmptySystemActionsHtml(
      "No hay parcelas para analizar todavía.",
    );
    bindEmptyStateActions(dom.readingGlobalSummary);
    return;
  }

  const indexes = plotViewModels.map((plot) => ({
    plot,
    index: getIrrigationIndex(plot),
    readings: getFilteredReadingsForPlot(plot.id),
  }));

  const critical = indexes.filter((item) => item.index.status === "Crítico");
  const attention = indexes.filter((item) => item.index.status === "Atención");
  const irrigation = indexes.filter((item) =>
    ["Riego recomendado", "Riego urgente"].includes(item.index.decision),
  );
  const stable = indexes.filter((item) =>
    ["Óptimo", "Monitoreo"].includes(item.index.status),
  );

  const drying = indexes.filter((item) => getTrendFromReadings(item.readings).delta < -2);
  const recovering = indexes.filter((item) => getTrendFromReadings(item.readings).delta > 2);

  const mostRelevant = [...indexes]
    .sort((a, b) => b.index.score - a.index.score)
    .slice(0, 3);

  dom.readingGlobalSummary.innerHTML = `
    <strong>Resumen general · ${escapeHtml(getReadingsRangeLabelFromValue())}</strong>
    <p>
      Hay ${plotViewModels.length} parcela(s) activas y ${allReadings.length} muestra(s) visibles en el rango seleccionado.
      ${critical.length} parcela(s) están en estado crítico, ${attention.length} requieren atención y
      ${irrigation.length} tienen riego recomendado o urgente.
    </p>
    <p>
      En comportamiento temporal, ${drying.length} parcela(s) muestran tendencia de secamiento,
      ${recovering.length} muestran recuperación y ${stable.length} se mantienen entre óptimo y monitoreo.
    </p>
    <div class="reading-summary-list">
      ${mostRelevant
        .map(
          ({ plot, index, readings }) => {
            const trend = getTrendFromReadings(readings);
            return `
              <span>
                <strong>${escapeHtml(plot.name)}</strong>
                INR ${index.score}/100 · ${escapeHtml(index.status)} · ${escapeHtml(trend.label)}
              </span>
            `;
          },
        )
        .join("")}
    </div>
  `;
}

function renderReadingInterpretation() {
  populateReadingInterpretationPlotSelect();
  renderReadingGlobalSummary();

  if (!dom.readingInterpretation) return;

  const plotViewModels =
    typeof getPlotViewModels === "function" ? getPlotViewModels() : [];

  if (!plotViewModels.length) {
    dom.readingInterpretation.innerHTML = getEmptySystemActionsHtml(
      "No hay lecturas porque no hay parcelas registradas.",
    );
    bindEmptyStateActions(dom.readingInterpretation);
    return;
  }

  const selection = getReadingInterpretationSelection();

  if (selection === "all") {
    const items = plotViewModels
      .map((plot) => {
        const readings = getFilteredReadingsForPlot(plot.id);
        const index = getIrrigationIndex(plot);
        const trend = getTrendFromReadings(readings);

        return `
          <article class="reading-behavior-item">
            <strong>${escapeHtml(plot.name)} · ${escapeHtml(index.status)}</strong>
            <p>
              ${escapeHtml(index.decision)}. Humedad ${plot.soilMoisture}%,
              agua disponible ${index.availableWater}%, déficit ${index.deficitToTargetMm} mm,
              INR ${index.score}/100. ${escapeHtml(trend.description)}
            </p>
          </article>
        `;
      })
      .join("");

    dom.readingInterpretation.innerHTML = `
      <strong>Comportamiento por parcela</strong>
      <p>
        Vista textual general de todas las parcelas según el rango
        ${escapeHtml(getReadingsRangeLabelFromValue())} y la agrupación
        ${escapeHtml(getAggregationPeriodLabel(selectedReadingsAggregationPeriod).toLowerCase())}.
      </p>
      <div class="reading-behavior-list">
        ${items}
      </div>
    `;
    return;
  }

  let plot = getSelectedPlotViewModel();

  if (selection !== "selected") {
    const selectedByControl = plotViewModels.find(
      (item) => Number(item.id) === Number(selection),
    );

    if (selectedByControl) plot = selectedByControl;
  }

  if (!plot) {
    dom.readingInterpretation.innerHTML = getEmptySystemActionsHtml(
      "No hay parcela seleccionada para interpretar.",
    );
    bindEmptyStateActions(dom.readingInterpretation);
    return;
  }

  const readings = getFilteredReadingsForPlot(plot.id);
  dom.readingInterpretation.innerHTML = buildPlotBehaviorText(plot, readings);
}

function buildTrendSparklineSvg(series = [], trend = "Estable") {
  const values = Array.isArray(series) && series.length ? series : [0];
  const width = 64;
  const height = 24;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);
  const stepX = values.length > 1 ? width / (values.length - 1) : 0;

  const points = values
    .map((value, index) => `${round(index * stepX, 1)},${round(height - ((value - min) / span) * height, 1)}`)
    .join(" ");

  const color = trend === "Sube" ? "#16a34a" : trend === "Baja" ? "#dc2626" : "#64748b";

  return `
    <svg class="trend-sparkline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Tendencia: ${escapeHtml(trend)}">
      <polyline points="${points}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;
}

function renderStatisticsTable() {
  const rows = aggregateReadingsByPeriod(
    getFilteredAllReadings(),
    selectedReadingsAggregationPeriod,
  ).slice(-35);

  if (!dom.statisticsTableBody) return;

  if (!rows.length) {
    setHtmlWithPulse(
      dom.statisticsTableBody,
      '<tr><td colspan="7" class="empty-state">Sin muestras registradas para el rango seleccionado. Cambia el rango, simula, importa o guarda lecturas.</td></tr>',
    );
    return;
  }

  const html = rows
    .map(
      (item) => `
      <tr>
        <td data-label="Periodo">
          <strong>${escapeHtml(item.periodLabel || item.periodKey)}</strong>
          <small>${escapeHtml(item.periodKey)}</small>
        </td>
        <td data-label="Muestras">${item.samples}</td>
        <td data-label="Humedad prom.">${item.avgSoil}%</td>
        <td data-label="Mín.">${item.minSoil}%</td>
        <td data-label="Máx.">${item.maxSoil}%</td>
        <td data-label="Variación">${item.deltaSoil}%</td>
        <td data-label="Tendencia" class="trend-cell">
          ${buildTrendSparklineSvg(item.soilSeries, item.trend)}
          <small>${escapeHtml(item.trend)}</small>
        </td>
      </tr>
    `,
    )
    .join("");

  setHtmlWithPulse(dom.statisticsTableBody, html);
}

function renderProfileSummary() {
  if (!dom.profileSummary) return;

  const profile =
    environmentProfiles[selectedEnvironmentProfile] ||
    environmentProfiles.templadoEstable;

  dom.profileSummary.innerHTML = `
    <div><span>Perfil ambiental</span><strong>${profile.label}</strong></div>
    <div><span>Zona de referencia</span><strong>${profile.zoneReference}</strong></div>
    <div><span>Temperatura</span><strong>${profile.temperature[0]}°C - ${profile.temperature[1]}°C</strong></div>
    <div><span>Humedad ambiente</span><strong>${profile.airHumidity[0]}% - ${profile.airHumidity[1]}%</strong></div>
    <div><span>Radiación</span><strong>${profile.radiation[0]} - ${profile.radiation[1]}</strong></div>
    <div><span>Viento</span><strong>${profile.windSpeed[0]} - ${profile.windSpeed[1]} km/h</strong></div>
    <div><span>Comportamiento esperado</span><strong>${profile.behavior}</strong></div>
  `;
}

function renderReportSummary() {
  if (!dom.reportSummary) return;

  const summary = calculateDashboardSummary();
  const audit = calculateIrrigationAuditSummary();

  dom.reportSummary.innerHTML = `
    <div><span>Parcelas evaluadas</span><strong>${summary.totalPlots}</strong></div>
    <div><span>Muestras históricas</span><strong>${summary.sampleCount}</strong></div>
    <div><span>Lecturas manuales</span><strong>${summary.manualSampleCount || 0}</strong></div>
    <div><span>Lecturas automáticas</span><strong>${summary.automaticSampleCount || 0}</strong></div>
    <div><span>Eventos de riego</span><strong>${summary.irrigationCount || 0}</strong></div>
    <div><span>Agrupación lecturas</span><strong>${getAggregationPeriodLabel(selectedReadingsAggregationPeriod)}</strong></div>
    <div><span>Agrupación riegos</span><strong>${getAggregationPeriodLabel(selectedIrrigationAggregationPeriod)}</strong></div>
    <div><span>Índice promedio</span><strong>${summary.riskScore}/100</strong></div>
    <div><span>Litros aplicados</span><strong>${formatLiters(audit.totalApplied)}</strong></div>
    <div><span>Riego fijo estimado</span><strong>${formatLiters(audit.totalConventional)}</strong></div>
    <div><span>Ahorro total</span><strong>${formatLiters(audit.totalSaved)}</strong></div>
    <div><span>Ahorro porcentual</span><strong>${audit.savedPercent}%</strong></div>
  `;
}

function renderModelWeights() {
  if (!dom.weightsGrid) return;

  const labelMap = {
    moistureDeficit: "Déficit humedad",
    availableWaterRisk: "Riesgo agua disp.",
    evapotranspiration: "ETc",
    thermalStress: "Estrés térmico",
    airHumidityDeficit: "Déficit HR",
    radiationWind: "Radiación + viento",
    cropSensitivity: "Sensibilidad cultivo",
  };

  dom.weightsGrid.innerHTML = Object.entries(MODEL_WEIGHTS)
    .map(
      ([key, weight]) => `
      <div class="weight-item">
        <span>${labelMap[key]}</span>
        <strong>+${Math.round(weight * 100)}%</strong>
        <small>aporta al índice</small>
      </div>
    `,
    )
    .join("");
}