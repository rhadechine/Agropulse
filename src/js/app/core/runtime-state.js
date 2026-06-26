const APP_DATA_STORAGE_KEY = "agropulseAppDataState:v4";
const LEGACY_APP_DATA_STORAGE_KEYS = [
  "agropulseAppDataState",
  "agropulseAppDataState:v3",
];
const SIMULATION_RUNS_STORAGE_KEY = "agropulseSimulationRuns:v4";
const LEGACY_SIMULATION_RUNS_STORAGE_KEYS = [
  "agropulseSimulationRuns",
  "agropulseSimulationRuns:v3",
];
const DATA_CENTER_PREFS_STORAGE_KEY = "agropulseDataCenterPreferences";
const NOTIFICATION_INBOX_PERSISTENCE_KEY = "agropulseNotificationInbox:v1";
const MAX_STORED_READINGS_PER_PLOT = 360;

const DEFAULT_SIMULATION_PRESET = "duration12m";

let simulationCountdownTimer = null;

let automaticRunSnapshot = null;
let lastScenarioComparison = null;
let activeDataSourceMode = "base";
let simulationRuns = loadSimulationRunsFromStorage();
let appDataStateSaveTimer = null;
let dataCenterControlPreferences = loadDataCenterControlPreferences();

let selectedReadingsAggregationPeriod =
  typeof selectedAggregationPeriod !== "undefined"
    ? selectedAggregationPeriod
    : "day";

let selectedIrrigationAggregationPeriod =
  typeof selectedAggregationPeriod !== "undefined"
    ? selectedAggregationPeriod
    : "day";

function getValidAggregationPeriod(period, fallback = "day") {
  if (typeof getSupportedAggregationPeriod === "function") {
    return getSupportedAggregationPeriod(period, fallback);
  }

  const valid = ["hour", "day", "week", "month", "year"];
  return valid.includes(period) ? period : fallback;
}

function syncLegacyAggregationPeriod() {
  selectedReadingsAggregationPeriod = getValidAggregationPeriod(
    selectedReadingsAggregationPeriod,
    "day",
  );

  selectedIrrigationAggregationPeriod = getValidAggregationPeriod(
    selectedIrrigationAggregationPeriod,
    "day",
  );

  selectedAggregationPeriod = selectedReadingsAggregationPeriod;
}

const dataSourceModes = {
  base: {
    label: "Sistema vacío / datos propios",
    detail:
      "El sistema inicia sin parcelas ni registros. Los datos aparecen cuando el usuario registra, importa, genera o simula información.",
  },
  imported: {
    label: "Datos importados",
    detail:
      "Información cargada desde Excel o CSV para probar el modelo con datos externos.",
  },
  automatic: {
    label: "Simulación automática",
    detail:
      "Lecturas generadas por avance temporal, balance hídrico y decisiones automáticas de riego.",
  },
  manual: {
    label: "Simulación manual",
    detail:
      "Valores modificados por el usuario desde el panel flotante para observar respuesta inmediata del sistema.",
  },
  scenario: {
    label: "Escenario predefinido",
    detail:
      "Comportamientos creados a partir de combinaciones realistas de suelo, cultivo, ambiente y estado hídrico.",
  },
  generated: {
    label: "Datos generados controlados",
    detail:
      "Datos sorteados dentro de rangos coherentes, no números aleatorios sin contexto.",
  },
};

const simulationModePresets = {
  duration12m: {
    label: "12 minutos",
    description:
      "Simula un tramo corto de 12 minutos. Útil para validar ejecución rápida del modelo.",
    durationMinutes: 12,
    periodHint: "hour",
    realIntervalMs: 1000,
  },

  duration24m: {
    label: "24 minutos",
    description:
      "Simula 24 minutos de comportamiento temporal con pocas muestras.",
    durationMinutes: 24,
    periodHint: "hour",
    realIntervalMs: 1000,
  },

  duration1h: {
    label: "1 hora",
    description:
      "Simula una hora completa. Útil para observar avance por minutos o bloques cortos.",
    durationMinutes: 60,
    periodHint: "hour",
    realIntervalMs: 900,
  },

  duration12h: {
    label: "12 horas",
    description:
      "Simula medio día de comportamiento. Útil para observar cambios entre mañana, tarde o noche.",
    durationMinutes: 12 * 60,
    periodHint: "hour",
    realIntervalMs: 850,
  },

  duration24h: {
    label: "24 horas",
    description:
      "Simula un día completo. Útil para revisar comportamiento diario y eventos de riego.",
    durationMinutes: 24 * 60,
    periodHint: "day",
    realIntervalMs: 800,
  },

  duration7d: {
    label: "7 días",
    description:
      "Simula una semana completa. Útil para revisar frecuencia de muestras, riegos y evolución semanal.",
    durationMinutes: 7 * 24 * 60,
    periodHint: "week",
    realIntervalMs: 700,
  },

  duration30d: {
    label: "30 días",
    description:
      "Simula un mes operativo. Útil para analizar patrones acumulados sin cambiar perfiles de riego.",
    durationMinutes: 30 * 24 * 60,
    periodHint: "month",
    realIntervalMs: 650,
  },

  duration12mo: {
    label: "12 meses",
    description:
      "Simula doce meses de comportamiento temporal. Útil para análisis anual por bloques.",
    durationMinutes: 12 * 30 * 24 * 60,
    periodHint: "month",
    realIntervalMs: 600,
  },

  duration1y: {
    label: "1 año",
    description:
      "Simula un año completo de operación. La cantidad de muestras depende de la resolución base.",
    durationMinutes: 365 * 24 * 60,
    periodHint: "year",
    realIntervalMs: 600,
  },
};

function getActiveSimulationConfig() {
  return (
    simulationModePresets[selectedSimulationPreset] ||
    simulationModePresets[DEFAULT_SIMULATION_PRESET]
  );
}

function getSimulationDurationMinutes() {
  return Number(getActiveSimulationConfig().durationMinutes || 12);
}

function getSimulationResolutionMinutes() {
  const value = Number(selectedSampleInterval || 15);
  return Number.isFinite(value) && value > 0 ? value : 15;
}

function getSimulationTotalSteps() {
  const durationMinutes = getSimulationDurationMinutes();
  const resolutionMinutes = getSimulationResolutionMinutes();

  return Math.max(1, Math.ceil(durationMinutes / resolutionMinutes));
}

function getSimulationRealIntervalMs() {
  return Number(getActiveSimulationConfig().realIntervalMs || 1000);
}

function getSimulationSimulatedStepMinutes() {
  const durationMinutes = getSimulationDurationMinutes();
  const resolutionMinutes = getSimulationResolutionMinutes();

  if (durationMinutes < resolutionMinutes) {
    return durationMinutes;
  }

  return resolutionMinutes;
}

function getSimulationModeLabel() {
  return getActiveSimulationConfig().label;
}

function formatSimulationDuration(minutes = 0) {
  const value = Number(minutes || 0);

  if (value < 60) {
    return `${value} min`;
  }

  if (value < 24 * 60) {
    const hours = value / 60;
    return `${Number.isInteger(hours) ? hours : round(hours, 1)} h`;
  }

  if (value < 30 * 24 * 60) {
    const days = value / (24 * 60);
    return `${Number.isInteger(days) ? days : round(days, 1)} días`;
  }

  if (value < 365 * 24 * 60) {
    const months = value / (30 * 24 * 60);
    return `${Number.isInteger(months) ? months : round(months, 1)} meses`;
  }

  const years = value / (365 * 24 * 60);
  return `${Number.isInteger(years) ? years : round(years, 1)} año(s)`;
}

function getSimulationResolutionLabel() {
  return sampleIntervals[getSimulationResolutionMinutes()] || "Personalizada";
}

function getSimulationScaleLabel() {
  const totalSteps = getSimulationTotalSteps();
  const stepMinutes = getSimulationSimulatedStepMinutes();

  return `${totalSteps} muestra(s) · ${formatSimulationDuration(stepMinutes)} por muestra`;
}

const scenarioPresets = [
  {
    id: "normalDay",
    icon: "🌤️",
    title: "Día normal",
    type: "Normal",
    environmentProfile: "templadoEstable",
    moistureMode: "normal",
    hoursMode: "ready",
    description:
      "Condiciones estables para validar que el sistema no recomiende riego innecesario.",
    tags: ["estable", "control", "base"],
  },
  {
    id: "warmDryDay",
    icon: "☀️",
    title: "Cálido seco",
    type: "Estrés ambiental",
    environmentProfile: "calidoSeco",
    moistureMode: "dry",
    hoursMode: "ready",
    description:
      "Temperatura y radiación altas con humedad ambiental baja para elevar ETc y déficit.",
    tags: ["calor", "radiación", "ETc alta"],
  },
  {
    id: "mildDeficit",
    icon: "🌱",
    title: "Déficit leve",
    type: "Hídrico",
    environmentProfile: "templadoSeco",
    moistureMode: "dry",
    hoursMode: "ready",
    description:
      "Humedad por debajo del objetivo, pero no necesariamente crítica. Sirve para ver monitoreo o riego recomendado.",
    tags: ["déficit", "monitoreo", "riego selectivo"],
  },
  {
    id: "severeDeficit",
    icon: "🚨",
    title: "Estrés severo",
    type: "Crítico",
    environmentProfile: "calidoSeco",
    moistureMode: "critical",
    hoursMode: "ready",
    description:
      "Baja humedad, ambiente exigente y tiempo suficiente desde el último riego. Debe generar alertas fuertes.",
    tags: ["crítico", "urgente", "alertas"],
  },
  {
    id: "sandyCritical",
    icon: "🏜️",
    title: "Suelo arenoso crítico",
    type: "Suelo",
    environmentProfile: "calidoSeco",
    soilType: "Arenoso",
    moistureMode: "critical",
    hoursMode: "ready",
    description:
      "Muestra cómo un suelo con baja retención acelera la pérdida de humedad.",
    tags: ["arenoso", "retención baja", "rápido"],
  },
  {
    id: "sensitiveCrop",
    icon: "🌺",
    title: "Cultivo sensible",
    type: "Cultivo",
    environmentProfile: "templadoSeco",
    crop: "Flores",
    cropStage: "media",
    moistureMode: "dry",
    hoursMode: "ready",
    description:
      "Aumenta sensibilidad del cultivo para observar cómo cambia la decisión antes del punto crítico.",
    tags: ["flores", "sensibilidad", "Kc"],
  },
  {
    id: "recentIrrigation",
    icon: "⏳",
    title: "Riego reciente",
    type: "Intervalo",
    environmentProfile: "calidoSeco",
    moistureMode: "dry",
    hoursMode: "recent",
    description:
      "Genera demanda moderada pero fuerza la regla de esperar intervalo mínimo.",
    tags: ["intervalo", "esperar", "seguridad"],
  },
  {
    id: "greenhouseStable",
    icon: "🏡",
    title: "Invernadero estable",
    type: "Controlado",
    environmentProfile: "invernadero",
    moistureMode: "normal",
    hoursMode: "ready",
    description:
      "Ambiente protegido con variables suaves para validar estabilidad y bajo riesgo.",
    tags: ["invernadero", "estable", "baja variación"],
  },
];

function loadSimulationRunsFromStorage() {
  try {
    LEGACY_SIMULATION_RUNS_STORAGE_KEYS.forEach((key) =>
      localStorage.removeItem(key),
    );

    const raw = localStorage.getItem(SIMULATION_RUNS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];

    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch (error) {
    return [];
  }
}

function saveSimulationRunsToStorage() {
  try {
    localStorage.setItem(
      SIMULATION_RUNS_STORAGE_KEY,
      JSON.stringify(simulationRuns.slice(0, 30)),
    );
  } catch (error) {
    // localStorage puede fallar en entornos restringidos. El sistema sigue funcionando en memoria.
  }
}

function loadDataCenterControlPreferences() {
  try {
    const raw = localStorage.getItem(DATA_CENTER_PREFS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};

    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    return {};
  }
}

function saveDataCenterControlPreferences(
  preferences = dataCenterControlPreferences,
) {
  dataCenterControlPreferences = {
    ...dataCenterControlPreferences,
    ...preferences,
  };

  try {
    localStorage.setItem(
      DATA_CENTER_PREFS_STORAGE_KEY,
      JSON.stringify(dataCenterControlPreferences),
    );
  } catch (error) {
    // La preferencia queda en memoria si el almacenamiento no está disponible.
  }
}

function sanitizeStoredPlot(plot) {
  if (!plot || typeof plot !== "object") return null;

  const fallbackSoil = soilProfiles[plot.soilType] || soilProfiles.Franco;
  const fallbackCrop = cropProfiles[plot.crop] || cropProfiles.Hortalizas;
  const history = Array.isArray(plot.history)
    ? plot.history.slice(-MAX_STORED_READINGS_PER_PLOT)
    : [];

  const sanitized = {
    ...plot,
    id: Number(plot.id),
    name: String(plot.name || "Parcela sin nombre"),
    soilType: soilProfiles[plot.soilType] ? plot.soilType : "Franco",
    crop: cropProfiles[plot.crop] ? plot.crop : "Hortalizas",
    cropStage: plot.cropStage || "media",
    environmentProfile: environmentProfiles[plot.environmentProfile]
      ? plot.environmentProfile
      : "templadoEstable",
    fieldCapacity: Number(plot.fieldCapacity ?? fallbackSoil.fieldCapacity),
    wiltingPoint: Number(plot.wiltingPoint ?? fallbackSoil.wiltingPoint),
    targetMoisture: Number(plot.targetMoisture ?? fallbackCrop.targetMoisture),
    criticalMoisture: Number(
      plot.criticalMoisture ?? fallbackCrop.criticalMoisture,
    ),
    sensitivity: Number(plot.sensitivity ?? fallbackCrop.sensitivity),
    rootDepthCm: Number(plot.rootDepthCm ?? fallbackCrop.rootDepthCm),
    cropCoefficient: Number(
      plot.cropCoefficient ??
        getCropCoefficientFromProfile(plot.crop, plot.cropStage || "media"),
    ),
    minimumIrrigationInterval: Number(
      plot.minimumIrrigationInterval ?? fallbackSoil.minimumIrrigationInterval,
    ),
    areaM2: Number(plot.areaM2 || 1),
    flowLpm: Number(plot.flowLpm || 1),
    irrigationEfficiency: Number(plot.irrigationEfficiency || 0.8),
    hoursSinceLastIrrigation: Number(plot.hoursSinceLastIrrigation || 0),
    lastSimulationIrrigationStep: plot.lastSimulationIrrigationStep ?? null,
    history,
  };

  normalizePlotTechnicalProfile?.(sanitized);

  return sanitized;
}

function getSerializableAppDataState() {
  syncLegacyAggregationPeriod();

  return {
    version: 4,
    savedAt: new Date().toISOString(),

    plots: plots.map((plot) => ({
      ...plot,
      history: Array.isArray(plot.history)
        ? plot.history.slice(-MAX_STORED_READINGS_PER_PLOT)
        : [],
    })),

    sensorReadings: sensorReadings.slice(
      -MAX_STORED_READINGS_PER_PLOT * Math.max(plots.length, 1),
    ),
    irrigationEvents: irrigationEvents.slice(-120),
    irrigationRecords: irrigationRecords.slice(-500),
    irrigationLog: irrigationLog.slice(0, 60),
    simulationRuns: simulationRuns.slice(0, 30),
    dataImports: dataImports.slice(0, 20),

    selectedPlotId,
    selectedEnvironmentProfile,

    selectedAggregationPeriod,
    selectedReadingsAggregationPeriod,
    selectedIrrigationAggregationPeriod,

    selectedSampleInterval,
    selectedSimulationPreset,

    dataSource,
    activeDataSourceMode,
    lastScenarioComparison,

    simulationState: {
      running: false,
      step: simulationState?.step || 0,
      startedAt: null,
      endsAt: null,
      stoppedAt: null,
      paused: false,
      pausedAt: null,
      runId: null,
      simulatedStartedAt: null,
    },
  };
}

function saveAppDataStateToStorage() {
  try {
    const state = getSerializableAppDataState();

    localStorage.setItem(APP_DATA_STORAGE_KEY, JSON.stringify(state));

    if (typeof saveOperationalSnapshotToDatabase === "function") {
      saveOperationalSnapshotToDatabase(state);
    }
  } catch (error) {
    try {
      const compactState = getSerializableAppDataState();

      compactState.plots = compactState.plots.map((plot) => ({
        ...plot,
        history: Array.isArray(plot.history) ? plot.history.slice(-90) : [],
      }));

      localStorage.setItem(APP_DATA_STORAGE_KEY, JSON.stringify(compactState));
    } catch (innerError) {
      // El sistema continúa en memoria aunque no pueda persistir.
    }
  }
}

function scheduleAppDataStateSave(delay = 250) {
  window.clearTimeout(appDataStateSaveTimer);
  appDataStateSaveTimer = window.setTimeout(saveAppDataStateToStorage, delay);
}

function ensureSelectedPlotId() {
  if (!plots.length) {
    selectedPlotId = null;
    return null;
  }

  const exists = plots.some(
    (plot) => Number(plot.id) === Number(selectedPlotId),
  );

  if (!exists) selectedPlotId = plots[0].id;

  return selectedPlotId;
}

function clearLegacyPersistedAppDataState() {
  try {
    LEGACY_APP_DATA_STORAGE_KEYS.forEach((key) =>
      localStorage.removeItem(key),
    );
  } catch (error) {
    // Sin acción necesaria.
  }
}

async function restoreAppDataStateFromStorage() {
  clearLegacyPersistedAppDataState();

  try {
    const dbState =
      typeof loadOperationalSnapshotFromDatabase === "function"
        ? await loadOperationalSnapshotFromDatabase()
        : null;

    const raw = localStorage.getItem(APP_DATA_STORAGE_KEY);
    const parsed = dbState || (raw ? JSON.parse(raw) : null);

    if (!parsed || parsed.version !== 4 || !Array.isArray(parsed.plots)) {
      return false;
    }

    const restoredPlots = parsed.plots.map(sanitizeStoredPlot).filter(Boolean);

    plots = restoredPlots;
    sensorReadings = Array.isArray(parsed.sensorReadings)
      ? parsed.sensorReadings
      : [];
    irrigationEvents = Array.isArray(parsed.irrigationEvents)
      ? parsed.irrigationEvents
      : [];
    irrigationRecords = Array.isArray(parsed.irrigationRecords)
      ? parsed.irrigationRecords
      : [];
    irrigationLog = Array.isArray(parsed.irrigationLog)
      ? parsed.irrigationLog
      : [];
    simulationRuns = Array.isArray(parsed.simulationRuns)
      ? parsed.simulationRuns.slice(0, 30)
      : simulationRuns;
    dataImports = Array.isArray(parsed.dataImports)
      ? parsed.dataImports.slice(0, 20)
      : [];

    if (!sensorReadings.length) {
      sensorReadings = restoredPlots.flatMap((plot) =>
        (Array.isArray(plot.history) ? plot.history : []).map((reading) => ({
          ...reading,
          id:
            reading.id ||
            `${plot.id}-${reading.timestamp || Date.now()}-${Math.random()
              .toString(16)
              .slice(2)}`,
          plotId: plot.id,
          plotName: plot.name,
          source: reading.source || "legacy",
        })),
      );
    }

    selectedPlotId = restoredPlots.some(
      (plot) => Number(plot.id) === Number(parsed.selectedPlotId),
    )
      ? parsed.selectedPlotId
      : null;

    ensureSelectedPlotId();

    selectedEnvironmentProfile = environmentProfiles[
      parsed.selectedEnvironmentProfile
    ]
      ? parsed.selectedEnvironmentProfile
      : selectedEnvironmentProfile;

    selectedAggregationPeriod = getValidAggregationPeriod(
      parsed.selectedAggregationPeriod || selectedAggregationPeriod,
      "day",
    );

    selectedReadingsAggregationPeriod = getValidAggregationPeriod(
      parsed.selectedReadingsAggregationPeriod ||
        parsed.selectedAggregationPeriod ||
        selectedAggregationPeriod,
      "day",
    );

    selectedIrrigationAggregationPeriod = getValidAggregationPeriod(
      parsed.selectedIrrigationAggregationPeriod ||
        parsed.selectedAggregationPeriod ||
        selectedAggregationPeriod,
      "day",
    );

    syncLegacyAggregationPeriod();

    selectedSampleInterval = Number(
      parsed.selectedSampleInterval || selectedSampleInterval || 15,
    );

    selectedSimulationPreset = simulationModePresets[
      parsed.selectedSimulationPreset
    ]
      ? parsed.selectedSimulationPreset
      : DEFAULT_SIMULATION_PRESET;

    dataSource =
      parsed.dataSource ||
      (plots.length ? "Datos restaurados del navegador" : "Sin datos cargados");

    activeDataSourceMode = dataSourceModes[parsed.activeDataSourceMode]
      ? parsed.activeDataSourceMode
      : activeDataSourceMode;

    lastScenarioComparison = parsed.lastScenarioComparison || null;

    simulationState = {
      running: false,
      step: parsed.simulationState?.step || 0,
      startedAt: null,
      endsAt: null,
      stoppedAt: null,
      paused: false,
      pausedAt: null,
      runId: null,
      simulatedStartedAt: null,
    };

    return true;
  } catch (error) {
    return false;
  }
}

function clearProjectLocalStorage() {
  try {
    const explicitKeys = [
      APP_DATA_STORAGE_KEY,
      SIMULATION_RUNS_STORAGE_KEY,
      DATA_CENTER_PREFS_STORAGE_KEY,
      NOTIFICATION_INBOX_PERSISTENCE_KEY,
      ...LEGACY_APP_DATA_STORAGE_KEYS,
      ...LEGACY_SIMULATION_RUNS_STORAGE_KEYS,
    ];

    explicitKeys.forEach((key) => localStorage.removeItem(key));

    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("agropulse")) {
        localStorage.removeItem(key);
      }
    });
  } catch (error) {
    // Sin acción necesaria.
  }
}

function clearPersistedAppDataState() {
  clearProjectLocalStorage();

  try {
    if (typeof clearAgroPulseDatabase === "function") {
      clearAgroPulseDatabase();
    }
  } catch (error) {
    // Sin acción necesaria.
  }
}

function resetRuntimeStateToEmpty() {
  plots = [];
  sensorReadings = [];
  irrigationEvents = [];
  irrigationRecords = [];
  irrigationLog = [];
  dataImports = [];

  selectedPlotId = null;
  selectedEnvironmentProfile = "templadoEstable";

  selectedAggregationPeriod = "day";
  selectedReadingsAggregationPeriod = "day";
  selectedIrrigationAggregationPeriod = "day";

  selectedSampleInterval = 15;
  selectedSimulationPreset = DEFAULT_SIMULATION_PRESET;

  dataSource = "Sin datos cargados";
  activeDataSourceMode = "base";
  lastScenarioComparison = null;
  automaticRunSnapshot = null;
  simulationRuns = [];
  dataCenterControlPreferences = {};

  simulationState = {
    running: false,
    step: 0,
    startedAt: null,
    endsAt: null,
    stoppedAt: null,
    paused: false,
    pausedAt: null,
    runId: null,
    simulatedStartedAt: null,
  };

  if (typeof notificationInbox !== "undefined") {
    notificationInbox = [];
  }

  if (typeof notificationInboxOpen !== "undefined") {
    notificationInboxOpen = false;
  }

  syncLegacyAggregationPeriod();
}

function syncResetStateWithControls() {
  if (dom.environmentProfileSelect) {
    dom.environmentProfileSelect.value = selectedEnvironmentProfile;
  }

  if (dom.aggregationPeriodSelect) {
    dom.aggregationPeriodSelect.value = selectedAggregationPeriod;
  }

  if (dom.readingsAggregationSelect) {
    dom.readingsAggregationSelect.value = selectedReadingsAggregationPeriod;
  }

  if (dom.irrigationAggregationSelect) {
    dom.irrigationAggregationSelect.value = selectedIrrigationAggregationPeriod;
  }

  if (dom.sampleIntervalSelect) {
    dom.sampleIntervalSelect.value = String(selectedSampleInterval);
  }

  if (dom.simulationModeSelect) {
    dom.simulationModeSelect.value = selectedSimulationPreset;
  }

  if (dom.notificationDrawer) dom.notificationDrawer.hidden = true;
  if (dom.notificationDrawerBackdrop) dom.notificationDrawerBackdrop.hidden = true;
  if (dom.dataQuickAccessPanel) dom.dataQuickAccessPanel.hidden = true;

  if (typeof refreshCropFilterOptions === "function") refreshCropFilterOptions();
  if (typeof populateManualPlotSelect === "function") populateManualPlotSelect();
  if (typeof populateIrrigationAuditPlotFilter === "function") {
    populateIrrigationAuditPlotFilter();
  }
  if (typeof renderNotificationInbox === "function") renderNotificationInbox();
}

function syncRuntimeControlsAfterMutation() {
  syncLegacyAggregationPeriod?.();

  if (dom.environmentProfileSelect) {
    dom.environmentProfileSelect.value = selectedEnvironmentProfile;
  }

  if (dom.aggregationPeriodSelect) {
    dom.aggregationPeriodSelect.value = selectedReadingsAggregationPeriod;
  }

  if (dom.readingsAggregationSelect) {
    dom.readingsAggregationSelect.value = selectedReadingsAggregationPeriod;
  }

  if (dom.irrigationAggregationSelect) {
    dom.irrigationAggregationSelect.value = selectedIrrigationAggregationPeriod;
  }

  if (dom.sampleIntervalSelect) {
    dom.sampleIntervalSelect.value = String(selectedSampleInterval);
  }

  if (dom.simulationModeSelect) {
    dom.simulationModeSelect.value = selectedSimulationPreset;
  }

  if (typeof refreshCropFilterOptions === "function") refreshCropFilterOptions();
  if (typeof populateManualPlotSelect === "function") populateManualPlotSelect();
  if (typeof populateIrrigationAuditPlotFilter === "function") {
    populateIrrigationAuditPlotFilter();
  }
  if (typeof renderNotificationInbox === "function") renderNotificationInbox();
}

function commitAppDataMutation(options = {}) {
  const {
    render = true,
    save = true,
    syncControls = true,
    rebuildIrrigation = true,
  } = options;

  ensureSelectedPlotId?.();
  syncLegacyAggregationPeriod?.();

  if (
    rebuildIrrigation &&
    typeof rebuildIrrigationEventSummary === "function"
  ) {
    rebuildIrrigationEventSummary(selectedIrrigationAggregationPeriod);
  }

  if (syncControls) {
    syncRuntimeControlsAfterMutation();
  }

  if (save) {
    scheduleAppDataStateSave?.();
  }

  if (render && typeof renderAll === "function") {
    renderAll();
  }
}

async function hardResetSystemData(options = {}) {
  const { reload = false } = options;

  try {
    if (typeof stopSimulation === "function") {
      stopSimulation({ silent: true });
    }
  } catch (error) {
    // Si el motor todavía no está listo, el reset continúa.
  }

  window.clearTimeout(appDataStateSaveTimer);
  appDataStateSaveTimer = null;

  resetRuntimeStateToEmpty();
  clearProjectLocalStorage();

  try {
    if (typeof hardResetAgroPulseDatabase === "function") {
      await hardResetAgroPulseDatabase();
    } else if (typeof clearAgroPulseDatabase === "function") {
      await clearAgroPulseDatabase();
    }
  } catch (error) {
    console.warn("No se pudo ejecutar el reset completo de IndexedDB:", error);
  }

  syncResetStateWithControls();

  if (!reload) {
    if (typeof renderAll === "function") renderAll();
    showToast(
      "Sistema reseteado por completo. No hay parcelas ni registros guardados.",
    );
    return;
  }

  showToast("Sistema reseteado por completo. Recargando estado limpio...");

  window.setTimeout(() => {
    window.location.reload();
  }, 650);
}

function resetSystemDataToInitialState() {
  return hardResetSystemData({ reload: false });
}

function resetSystemDataToEmptyState() {
  return hardResetSystemData({ reload: false });
}

function getSummarySnapshot(label = "snapshot") {
  const summary = calculateDashboardSummary();

  return {
    label,
    timestamp: new Date().toISOString(),
    totalPlots: summary.totalPlots,
    riskScore: summary.riskScore,
    activeAlerts: summary.activeAlerts,
    recommendedCount: summary.recommendedCount,
    urgentCount: summary.urgentCount,
    waitCount: summary.waitCount,
    avgSoil: summary.avgSoil,
    avgAvailableWater: summary.avgAvailableWater,
    avgEtc: summary.avgEtc,
    avgDeficitMm: summary.avgDeficitMm,
    totalOptimized: summary.totalOptimized,
    totalConventional: summary.totalConventional,
    saved: summary.saved,
    savedPercent: summary.savedPercent,
    sampleCount: summary.sampleCount,
    irrigationCount: summary.irrigationCount || 0,
  };
}

function compareSnapshots(before, after) {
  if (!before || !after) return null;

  return {
    riskDelta: after.riskScore - before.riskScore,
    alertDelta: after.activeAlerts - before.activeAlerts,
    deficitDelta: round(after.avgDeficitMm - before.avgDeficitMm, 1),
    waterDelta: after.totalOptimized - before.totalOptimized,
    savedDelta: after.saved - before.saved,
    soilDelta: after.avgSoil - before.avgSoil,
    sampleDelta: (after.sampleCount || 0) - (before.sampleCount || 0),
    irrigationDelta: (after.irrigationCount || 0) - (before.irrigationCount || 0),
    before,
    after,
  };
}

function recordSimulationRun(
  type,
  label,
  before = null,
  after = null,
  detail = "",
) {
  const safeAfter = after || getSummarySnapshot(label);
  const comparison = before ? compareSnapshots(before, safeAfter) : null;

  const run = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    label,
    detail,
    timestamp: new Date().toISOString(),
    source: dataSource,
    mode: activeDataSourceMode,
    before,
    after: safeAfter,
    comparison,
  };

  simulationRuns = [run, ...simulationRuns].slice(0, 30);

  saveSimulationRunsToStorage();

  lastScenarioComparison = comparison || lastScenarioComparison;

  saveAppDataStateToStorage();

  return run;
}

function getSimulationRunsForExport() {
  return simulationRuns.map((run) => ({
    fecha: new Date(run.timestamp).toLocaleString("es-CO"),
    tipo: run.type,
    nombre: run.label,
    detalle: run.detail,
    fuente: run.source,
    modo: dataSourceModes[run.mode]?.label || run.mode,
    parcelas: run.after?.totalPlots ?? "",
    muestras: run.after?.sampleCount ?? "",
    riegos: run.after?.irrigationCount ?? "",
    inr_final: run.after?.riskScore ?? "",
    inr_delta: run.comparison?.riskDelta ?? "",
    alertas_finales: run.after?.activeAlerts ?? "",
    alertas_delta: run.comparison?.alertDelta ?? "",
    deficit_promedio_final_mm: run.after?.avgDeficitMm ?? "",
    deficit_delta_mm: run.comparison?.deficitDelta ?? "",
    ahorro_final_litros: run.after?.saved ?? "",
    ahorro_delta_litros: run.comparison?.savedDelta ?? "",
  }));
}