const NOTIFICATION_INBOX_STORAGE_KEY = "agropulseNotificationInbox:v1";
const MAX_NOTIFICATION_INBOX_ITEMS = 120;

let notificationInbox = loadNotificationInboxFromStorage();
let notificationInboxOpen = false;
let simulationTimerPanelMinimized = false;
let simulationTimerPanelClosed = false;
let simulationTimerPanelEventsBound = false;
let simulationTimerOverlayObserverBound = false;

function setActiveDataSourceMode(mode, sourceText = null) {
  activeDataSourceMode = dataSourceModes[mode] ? mode : "base";
  if (sourceText) dataSource = sourceText;

  if (typeof scheduleAppDataStateSave === "function") {
    scheduleAppDataStateSave();
  }
}

function showToast(message) {
  if (!dom.toast) return;

  dom.toast.textContent = message;
  dom.toast.classList.add("visible");

  window.clearTimeout(showToast.timeoutId);

  showToast.timeoutId = window.setTimeout(() => {
    dom.toast.classList.remove("visible");
  }, 3600);
}

function renderSectionGuide() {
  const guide = sectionGuides[currentSection] || sectionGuides.overview;

  if (dom.sectionGuideTitle) dom.sectionGuideTitle.textContent = guide.title;
  if (dom.sectionGuideText) dom.sectionGuideText.textContent = guide.text;

  if (dom.sectionGuideSteps) {
    dom.sectionGuideSteps.innerHTML = guide.steps
      .map(
        (step, index) => `
          <div class="guide-step-pill">
            <span>${index + 1}</span>
            <p>${escapeHtml(step)}</p>
          </div>
        `
      )
      .join("");
  }
}

function getNotificationIcon(type) {
  const icons = {
    analysis: "AN",
    warning: "AL",
    danger: "CR",
    irrigation: "RG",
    success: "OK",
    info: "IN",
  };

  return icons[type] || icons.info;
}

function getNotificationTypeLabel(type) {
  const labels = {
    analysis: "Análisis",
    warning: "Alerta",
    danger: "Crítico",
    irrigation: "Riego",
    success: "Correcto",
    info: "Información",
  };

  return labels[type] || labels.info;
}

function getNotificationTimeLabel(timestamp) {
  if (!timestamp) return "Ahora";

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Ahora";

  return date.toLocaleString("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function loadNotificationInboxFromStorage() {
  try {
    const raw = localStorage.getItem(NOTIFICATION_INBOX_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item) => item && typeof item === "object")
      .slice(0, MAX_NOTIFICATION_INBOX_ITEMS);
  } catch (error) {
    return [];
  }
}

function saveNotificationInboxToStorage() {
  try {
    localStorage.setItem(
      NOTIFICATION_INBOX_STORAGE_KEY,
      JSON.stringify(notificationInbox.slice(0, MAX_NOTIFICATION_INBOX_ITEMS))
    );
  } catch (error) {
    // Si localStorage falla, el buzón continúa funcionando en memoria.
  }
}

function createNotificationRecord(options = {}) {
  const {
    type = "info",
    title = "Evento del sistema",
    message = "",
    meta = "",
    source = "system",
  } = options;

  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    title,
    message,
    meta,
    source,
    read: false,
    createdAt: new Date().toISOString(),
  };
}

function getUnreadNotificationCount() {
  return notificationInbox.filter((item) => !item.read).length;
}

function updateNotificationBadge() {
  const unreadCount = getUnreadNotificationCount();
  const totalCount = notificationInbox.length;

  if (dom.notificationUnreadBadge) {
    dom.notificationUnreadBadge.hidden = unreadCount === 0;
    dom.notificationUnreadBadge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
  }

  if (dom.notificationDrawerSummary) {
    if (!totalCount) {
      dom.notificationDrawerSummary.textContent = "Sin notificaciones";
    } else if (unreadCount) {
      dom.notificationDrawerSummary.textContent = `${unreadCount} sin leer`;
    } else {
      dom.notificationDrawerSummary.textContent = `${totalCount} registradas`;
    }
  }

  if (dom.notificationInboxButton) {
    dom.notificationInboxButton.setAttribute("aria-expanded", notificationInboxOpen ? "true" : "false");
  }
}

function renderNotificationInbox() {
  updateNotificationBadge();

  if (!dom.notificationInboxList) return;

  const hasNotifications = notificationInbox.length > 0;

  if (dom.notificationEmptyState) {
    dom.notificationEmptyState.hidden = hasNotifications;
  }

  dom.notificationInboxList.innerHTML = notificationInbox
    .map((item) => {
      const typeLabel = getNotificationTypeLabel(item.type);
      const timeLabel = getNotificationTimeLabel(item.createdAt);

      return `
        <article
          class="notification-inbox-item ${item.read ? "is-read" : "is-unread"} notification-${escapeHtml(item.type)}"
          data-notification-id="${escapeHtml(item.id)}"
        >
          <div class="notification-inbox-marker" aria-hidden="true">
            ${escapeHtml(getNotificationIcon(item.type))}
          </div>

          <div class="notification-inbox-content">
            <div class="notification-inbox-meta">
              <span>${escapeHtml(typeLabel)}</span>
              <time datetime="${escapeHtml(item.createdAt)}">${escapeHtml(timeLabel)}</time>
            </div>

            <strong>${escapeHtml(item.title)}</strong>
            <p>${escapeHtml(item.message)}</p>

            ${
              item.meta
                ? `<small>${escapeHtml(item.meta)}</small>`
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");
}

function markNotificationAsRead(notificationId) {
  notificationInbox = notificationInbox.map((item) =>
    item.id === notificationId ? { ...item, read: true } : item
  );

  saveNotificationInboxToStorage();
  renderNotificationInbox();
}

function markAllNotificationsAsRead(options = {}) {
  const { silent = false } = options;

  notificationInbox = notificationInbox.map((item) => ({
    ...item,
    read: true,
  }));

  saveNotificationInboxToStorage();

  if (!silent) {
    showToast("Notificaciones marcadas como leídas.");
  }

  renderNotificationInbox();
}

function clearNotificationInbox() {
  notificationInbox = [];
  saveNotificationInboxToStorage();
  renderNotificationInbox();
  showToast("Buzón de notificaciones limpiado.");
}

function openNotificationDrawer() {
  notificationInboxOpen = true;

  if (dom.notificationDrawer) {
    dom.notificationDrawer.hidden = false;
    dom.notificationDrawer.removeAttribute("hidden");
  }

  if (dom.notificationDrawerBackdrop) {
    dom.notificationDrawerBackdrop.hidden = false;
    dom.notificationDrawerBackdrop.removeAttribute("hidden");
  }

  markAllNotificationsAsRead({ silent: true });
  renderNotificationInbox();
  renderSimulationTimer();

  window.setTimeout(() => {
    dom.closeNotificationDrawerBtn?.focus();
  }, 0);
}

function closeNotificationDrawer() {
  notificationInboxOpen = false;

  if (dom.notificationDrawer) {
    dom.notificationDrawer.hidden = true;
    dom.notificationDrawer.setAttribute("hidden", "");
  }

  if (dom.notificationDrawerBackdrop) {
    dom.notificationDrawerBackdrop.hidden = true;
    dom.notificationDrawerBackdrop.setAttribute("hidden", "");
  }

  updateNotificationBadge();
  renderSimulationTimer();
}

function initNotificationCenterEvents() {
  renderNotificationInbox();
  initSimulationTimerPanelEvents();
  initSimulationTimerOverlayObserver();

  if (dom.notificationInboxButton) {
    dom.notificationInboxButton.addEventListener("click", openNotificationDrawer);
  }

  if (dom.closeNotificationDrawerBtn) {
    dom.closeNotificationDrawerBtn.addEventListener("click", closeNotificationDrawer);
  }

  if (dom.notificationDrawerBackdrop) {
    dom.notificationDrawerBackdrop.addEventListener("click", closeNotificationDrawer);
  }

  if (dom.markNotificationsReadBtn) {
    dom.markNotificationsReadBtn.addEventListener("click", () => {
      markAllNotificationsAsRead();
    });
  }

  if (dom.clearNotificationsBtn) {
    dom.clearNotificationsBtn.addEventListener("click", clearNotificationInbox);
  }

  if (dom.notificationInboxList) {
    dom.notificationInboxList.addEventListener("click", (event) => {
      const item = event.target.closest("[data-notification-id]");
      if (!item) return;

      markNotificationAsRead(item.dataset.notificationId);
    });
  }
}

function removeSimulationNotification(card) {
  if (!card || !card.parentElement) return;
  card.remove();
}


function clearSimulationNotifications() {
  if (dom.simulationNotificationStack) {
    dom.simulationNotificationStack.innerHTML = "";
  }

  renderNotificationInbox();
}

function emitSimulationNotification(options) {
  const record = createNotificationRecord({
    ...options,
    source: "simulation",
  });

  notificationInbox = [record, ...notificationInbox].slice(0, MAX_NOTIFICATION_INBOX_ITEMS);

  saveNotificationInboxToStorage();
  renderNotificationInbox();
}

function formatCountdown(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const rest = safeSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

function getSimulationTotalSeconds() {
  return Math.round((getSimulationTotalSteps() * getSimulationRealIntervalMs()) / 1000);
}

function getSimulationTimestamp(value) {
  if (!value) return null;

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }

  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getSimulationElapsedSeconds() {
  const total = getSimulationTotalSeconds();

  if (simulationState.running) {
    const startedAt = getSimulationTimestamp(simulationState.startedAt);

    if (!startedAt) {
      return Math.min(
        total,
        Math.max(0, simulationState.step * (getSimulationRealIntervalMs() / 1000))
      );
    }

    return clamp((Date.now() - startedAt) / 1000, 0, total);
  }

  if (simulationState.paused) {
    return clamp(
      simulationState.step * (getSimulationRealIntervalMs() / 1000),
      0,
      total
    );
  }

  if (simulationState.step >= getSimulationTotalSteps()) {
    return total;
  }

  return clamp(
    simulationState.step * (getSimulationRealIntervalMs() / 1000),
    0,
    total
  );
}

function getSimulationRemainingSeconds() {
  const total = getSimulationTotalSeconds();

  if (simulationState.step >= getSimulationTotalSteps()) {
    return 0;
  }

  if (simulationState.paused) {
    return Math.max(
      0,
      (getSimulationTotalSteps() - simulationState.step) * (getSimulationRealIntervalMs() / 1000)
    );
  }

  if (simulationState.running) {
    const endsAt = getSimulationTimestamp(simulationState.endsAt);

    if (endsAt) {
      return clamp((endsAt - Date.now()) / 1000, 0, total);
    }

    const elapsed = getSimulationElapsedSeconds();
    return clamp(total - elapsed, 0, total);
  }

  return Math.max(
    0,
    (getSimulationTotalSteps() - simulationState.step) * (getSimulationRealIntervalMs() / 1000)
  );
}

function getSimulationCountdownLabel() {
  return formatCountdown(getSimulationRemainingSeconds());
}

function isElementVisible(element) {
  if (!element) return false;

  if (element.hidden) return false;
  if (element.getAttribute("hidden") !== null) return false;

  const style = window.getComputedStyle(element);

  return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}

function hasBlockingPopupOpenForSimulationTimer() {
  const blockingElements = [
    dom.plotRegistrationModal,
    dom.simulationModal,
    dom.plotDetailModal,
    dom.dataQuickAccessPanel,
    dom.manualSimulatorPanel,
    dom.notificationDrawer,
    document.getElementById("notificationDrawerBackdrop"),
  ];

  return blockingElements.some(isElementVisible);
}

function initSimulationTimerOverlayObserver() {
  if (simulationTimerOverlayObserverBound) return;
  simulationTimerOverlayObserverBound = true;

  const observedElements = [
    dom.plotRegistrationModal,
    dom.simulationModal,
    dom.plotDetailModal,
    dom.dataQuickAccessPanel,
    dom.manualSimulatorPanel,
    dom.notificationDrawer,
    document.getElementById("notificationDrawerBackdrop"),
  ].filter(Boolean);

  if (!observedElements.length || typeof MutationObserver !== "function") return;

  const observer = new MutationObserver(() => {
    renderSimulationTimer();
  });

  observedElements.forEach((element) => {
    observer.observe(element, {
      attributes: true,
      attributeFilter: ["hidden", "class", "style", "aria-hidden"],
    });
  });
}

function initSimulationTimerPanelEvents() {
  if (simulationTimerPanelEventsBound) return;
  simulationTimerPanelEventsBound = true;

  const minimizeButton = document.getElementById("simulationTimerMinimizeBtn");
  const closeButton = document.getElementById("simulationTimerCloseBtn");

  if (minimizeButton) {
    minimizeButton.addEventListener("click", () => {
      simulationTimerPanelMinimized = !simulationTimerPanelMinimized;

      if (dom.simulationTimerFloating) {
        dom.simulationTimerFloating.classList.toggle("is-minimized", simulationTimerPanelMinimized);
      }

      minimizeButton.textContent = simulationTimerPanelMinimized ? "+" : "−";
      minimizeButton.setAttribute(
        "aria-label",
        simulationTimerPanelMinimized ? "Expandir temporizador" : "Minimizar temporizador"
      );
    });
  }

  if (closeButton) {
    closeButton.addEventListener("click", () => {
      simulationTimerPanelClosed = true;

      if (dom.simulationTimerFloating) {
        dom.simulationTimerFloating.hidden = true;
      }
    });
  }
}

function resetSimulationTimerPanelVisibility() {
  simulationTimerPanelClosed = false;
  simulationTimerPanelMinimized = false;

  if (dom.simulationTimerFloating) {
    dom.simulationTimerFloating.classList.remove("is-minimized");
  }

  const minimizeButton = document.getElementById("simulationTimerMinimizeBtn");
  if (minimizeButton) {
    minimizeButton.textContent = "−";
    minimizeButton.setAttribute("aria-label", "Minimizar temporizador");
  }
}

function shouldShowSimulationTimerPanel() {
  const hasSimulationData =
    simulationState.running ||
    simulationState.paused ||
    simulationState.step > 0;

  return Boolean(
    hasSimulationData &&
    !simulationTimerPanelClosed &&
    !hasBlockingPopupOpenForSimulationTimer()
  );
}

function renderSimulationTimer() {
  initSimulationTimerPanelEvents();

  const remaining = getSimulationRemainingSeconds();
  const total = getSimulationTotalSeconds();
  const elapsed = getSimulationElapsedSeconds();
  const progress = total ? clamp((elapsed / total) * 100, 0, 100) : 0;

  const status = simulationState.running
    ? "En ejecución"
    : simulationState.paused
      ? "Pausada"
      : simulationState.step >= getSimulationTotalSteps()
        ? "Completada"
        : simulationState.step > 0
          ? "Detenida"
          : "Sin iniciar";

  const countdown = formatCountdown(remaining);

  if (dom.simulationCountdownValue) dom.simulationCountdownValue.textContent = countdown;

  if (dom.simulationTimerStep) {
    dom.simulationTimerStep.textContent = `${simulationState.step}/${getSimulationTotalSteps()} muestras`;
  }

  if (dom.simulationTimerStatus) dom.simulationTimerStatus.textContent = status;
  if (dom.simulationTimerProgress) dom.simulationTimerProgress.style.width = `${progress}%`;

  if (dom.simulationTimerSavings && typeof calculateDashboardSummary === "function") {
    const summary = calculateDashboardSummary();
    dom.simulationTimerSavings.textContent = `Ahorro estimado: ${formatLiters(summary.saved)} · ${summary.savedPercent}%`;
  }

  if (dom.simulationTimerFloating) {
    dom.simulationTimerFloating.hidden = !shouldShowSimulationTimerPanel();
    dom.simulationTimerFloating.classList.toggle("is-minimized", simulationTimerPanelMinimized);
  }

  const sidebarCountdown = document.getElementById("sidebarSimulationCountdown");
  const settingsCountdown = document.getElementById("simulationCountdownLabel");

  if (sidebarCountdown) sidebarCountdown.textContent = countdown;
  if (settingsCountdown) settingsCountdown.textContent = countdown;
}

function startSimulationCountdown() {
  if (simulationCountdownTimer) window.clearInterval(simulationCountdownTimer);

  resetSimulationTimerPanelVisibility();
  renderSimulationTimer();

  simulationCountdownTimer = window.setInterval(() => {
    renderSimulationTimer();
  }, 1000);
}

function stopSimulationCountdown() {
  if (simulationCountdownTimer) {
    window.clearInterval(simulationCountdownTimer);
    simulationCountdownTimer = null;
  }

  renderSimulationTimer();
}

function getParameterBehaviorNotifications(plot, index) {
  const notifications = [];
  const meta = `${plot.name} · muestra ${simulationState.step}/${getSimulationTotalSteps()}`;

  if (plot.soilMoisture <= plot.criticalMoisture) {
    notifications.push({
      priority: 1,
      type: "danger",
      title: "Humedad crítica detectada",
      message: `${plot.name} está en ${plot.soilMoisture}% de humedad calibrada. El límite crítico para ${plot.crop} es ${plot.criticalMoisture}%.`,
      meta,
    });
  } else if (plot.soilMoisture < plot.targetMoisture - 6) {
    notifications.push({
      priority: 2,
      type: "warning",
      title: "Humedad por debajo del objetivo",
      message: `${plot.name} está en ${plot.soilMoisture}%. El objetivo para ${plot.crop} es ${plot.targetMoisture}%.`,
      meta,
    });
  }

  if (index.availableWater <= 30) {
    notifications.push({
      priority: 1,
      type: "danger",
      title: "Agua disponible baja",
      message: `${plot.name} conserva solo ${index.availableWater}% del agua aprovechable en la zona radicular.`,
      meta,
    });
  }

  if (index.deficitToTargetMm >= 5) {
    notifications.push({
      priority: 2,
      type: "warning",
      title: "Déficit hídrico relevante",
      message: `${plot.name} necesita aproximadamente ${index.deficitToTargetMm} mm para alcanzar la humedad objetivo.`,
      meta,
    });
  }

  if (plot.temperature >= 33) {
    notifications.push({
      priority: 3,
      type: "warning",
      title: "Temperatura alta",
      message: `${plot.name} registra ${plot.temperature}°C. La demanda de agua del cultivo puede aumentar.`,
      meta,
    });
  }

  if (plot.airHumidity <= 35) {
    notifications.push({
      priority: 3,
      type: "warning",
      title: "Humedad ambiental baja",
      message: `${plot.name} registra ${plot.airHumidity}% de humedad ambiente. Esto favorece pérdida de agua.`,
      meta,
    });
  }

  if (plot.radiation >= 88) {
    notifications.push({
      priority: 3,
      type: "warning",
      title: "Radiación elevada",
      message: `${plot.name} registra radiación ${plot.radiation}/100. Puede acelerar la evapotranspiración.`,
      meta,
    });
  }

  if (plot.windSpeed >= 22) {
    notifications.push({
      priority: 3,
      type: "warning",
      title: "Viento alto",
      message: `${plot.name} registra ${plot.windSpeed} km/h. El suelo podría perder humedad más rápido.`,
      meta,
    });
  }

  if (!index.intervalReady && index.score >= 45) {
    notifications.push({
      priority: 4,
      type: "info",
      title: "Riego retenido por intervalo",
      message: `${plot.name} muestra demanda, pero faltan ${index.intervalRemaining} h para cumplir el intervalo mínimo.`,
      meta,
    });
  }

  return notifications;
}

function emitAutomaticSimulationInsights(irrigatedPlots) {
  emitSimulationNotification({
    type: "analysis",
    title: "Analizando parámetros",
    message: `Se evaluaron ${plots.length} parcelas con humedad, agua disponible, ETc, temperatura, radiación, viento e intervalo mínimo.`,
    meta: `Muestra ${simulationState.step}/${getSimulationTotalSteps()} · ${getSimulationCountdownLabel()} restantes`,
  });

  const parameterNotifications = plots
    .flatMap((plot) => getParameterBehaviorNotifications(plot, getIrrigationIndex(plot)))
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 3);

  parameterNotifications.forEach((notification, index) => {
    window.setTimeout(() => emitSimulationNotification(notification), 420 * (index + 1));
  });

  if (irrigatedPlots.length) {
    irrigatedPlots.forEach((item, index) => {
      window.setTimeout(() => {
        emitSimulationNotification({
          type: "irrigation",
          title: "Riego aplicado",
          message: `Se regó ${item.plotName} a las ${nowLabel()}. Volumen aplicado: ${formatLiters(item.volume)} durante ${item.minutes} min. Ahorro estimado: ${formatLiters(item.saved || 0)}.`,
          meta: `${getSimulationTimeLabel()} · muestra ${simulationState.step}/${getSimulationTotalSteps()}`,
        });
      }, 700 + index * 450);
    });
  } else if (!parameterNotifications.length) {
    window.setTimeout(() => {
      emitSimulationNotification({
        type: "success",
        title: "Lectura estable",
        message: "No se detectaron parámetros fuera de rango ni necesidad de riego en esta muestra.",
        meta: `Muestra ${simulationState.step}/${getSimulationTotalSteps()}`,
      });
    }, 520);
  }
}