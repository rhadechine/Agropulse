const MODEL_WEIGHTS = {
  moistureDeficit: 0.32,
  availableWaterRisk: 0.22,
  evapotranspiration: 0.18,
  thermalStress: 0.1,
  airHumidityDeficit: 0.07,
  radiationWind: 0.07,
  cropSensitivity: 0.04,
};

const cropProfiles = {
  Papa: {
    targetMoisture: 62,
    criticalMoisture: 34,
    optimalMoistureRange: [50, 66],
    rootDepthCm: 45,
    sensitivity: 1.15,
    cropWaterProfile: "Alta demanda en etapa media",
    cropCoefficient: {
      inicial: 0.5,
      desarrollo: 0.85,
      media: 1.1,
      maduracion: 0.75,
    },
  },

  Flores: {
    targetMoisture: 58,
    criticalMoisture: 36,
    optimalMoistureRange: [48, 64],
    rootDepthCm: 32,
    sensitivity: 1.25,
    cropWaterProfile: "Alta sensibilidad al estrés hídrico",
    cropCoefficient: {
      inicial: 0.6,
      desarrollo: 0.85,
      media: 1.0,
      maduracion: 0.8,
    },
  },

  Pasto: {
    targetMoisture: 52,
    criticalMoisture: 30,
    optimalMoistureRange: [42, 58],
    rootDepthCm: 25,
    sensitivity: 0.95,
    cropWaterProfile: "Demanda moderada con raíces superficiales",
    cropCoefficient: {
      inicial: 0.55,
      desarrollo: 0.75,
      media: 0.95,
      maduracion: 0.85,
    },
  },

  Hortalizas: {
    targetMoisture: 60,
    criticalMoisture: 35,
    optimalMoistureRange: [48, 66],
    rootDepthCm: 35,
    sensitivity: 1.1,
    cropWaterProfile: "Demanda media alta y respuesta rápida",
    cropCoefficient: {
      inicial: 0.65,
      desarrollo: 0.9,
      media: 1.05,
      maduracion: 0.8,
    },
  },
};

const soilProfiles = {
  Arenoso: {
    fieldCapacity: 38,
    wiltingPoint: 14,
    infiltration: "Alta",
    waterRetention: "Baja",
    soilBehaviorProfile: "Pierde humedad rápido y retiene poca agua",
    retentionFactor: 0.72,
    depletionFactor: 1.28,
    irrigationResponseFactor: 0.78,
    minimumIrrigationInterval: 4,
    maxNetApplicationMm: 7,
  },

  "Franco arenoso": {
    fieldCapacity: 45,
    wiltingPoint: 18,
    infiltration: "Media alta",
    waterRetention: "Media baja",
    soilBehaviorProfile: "Retención media baja",
    retentionFactor: 0.85,
    depletionFactor: 1.12,
    irrigationResponseFactor: 0.88,
    minimumIrrigationInterval: 5,
    maxNetApplicationMm: 8,
  },

  Franco: {
    fieldCapacity: 52,
    wiltingPoint: 22,
    infiltration: "Media",
    waterRetention: "Media",
    soilBehaviorProfile: "Balanceado",
    retentionFactor: 1,
    depletionFactor: 1,
    irrigationResponseFactor: 1,
    minimumIrrigationInterval: 6,
    maxNetApplicationMm: 10,
  },

  "Franco limoso": {
    fieldCapacity: 58,
    wiltingPoint: 25,
    infiltration: "Media",
    waterRetention: "Media alta",
    soilBehaviorProfile: "Buena retención",
    retentionFactor: 1.12,
    depletionFactor: 0.88,
    irrigationResponseFactor: 1.08,
    minimumIrrigationInterval: 7,
    maxNetApplicationMm: 11,
  },

  "Franco arcilloso": {
    fieldCapacity: 62,
    wiltingPoint: 30,
    infiltration: "Media baja",
    waterRetention: "Alta",
    soilBehaviorProfile: "Retiene bastante agua",
    retentionFactor: 1.22,
    depletionFactor: 0.78,
    irrigationResponseFactor: 1.15,
    minimumIrrigationInterval: 8,
    maxNetApplicationMm: 9,
  },

  Arcilloso: {
    fieldCapacity: 68,
    wiltingPoint: 34,
    infiltration: "Baja",
    waterRetention: "Alta",
    soilBehaviorProfile: "Retiene mucho, pero infiltra lento",
    retentionFactor: 1.32,
    depletionFactor: 0.68,
    irrigationResponseFactor: 1.2,
    minimumIrrigationInterval: 10,
    maxNetApplicationMm: 7,
  },
};

const environmentProfiles = {
  frioHumedo: {
    label: "Frío húmedo",
    zoneReference: "Altiplano / zona fría húmeda",
    temperature: [8, 18],
    airHumidity: [65, 90],
    soilTemperature: [8, 16],
    radiation: [10, 45],
    windSpeed: [0, 12],
    behavior: "La humedad baja lentamente",
  },

  frioSeco: {
    label: "Frío seco",
    zoneReference: "Altiplano seco / montaña ventilada",
    temperature: [8, 20],
    airHumidity: [35, 60],
    soilTemperature: [8, 17],
    radiation: [20, 55],
    windSpeed: [5, 18],
    behavior: "La humedad baja moderadamente",
  },

  templadoEstable: {
    label: "Templado estable",
    zoneReference: "Valle interandino templado",
    temperature: [18, 26],
    airHumidity: [50, 75],
    soilTemperature: [16, 24],
    radiation: [35, 70],
    windSpeed: [4, 16],
    behavior: "La humedad baja de forma normal",
  },

  templadoSeco: {
    label: "Templado seco",
    zoneReference: "Valle interandino seco",
    temperature: [20, 30],
    airHumidity: [35, 60],
    soilTemperature: [18, 27],
    radiation: [50, 85],
    windSpeed: [8, 24],
    behavior: "La humedad baja rápido",
  },

  calidoHumedo: {
    label: "Cálido húmedo",
    zoneReference: "Caribe húmedo / zona tropical húmeda",
    temperature: [26, 34],
    airHumidity: [65, 90],
    soilTemperature: [24, 31],
    radiation: [55, 90],
    windSpeed: [4, 18],
    behavior: "La humedad baja moderadamente",
  },

  calidoSeco: {
    label: "Cálido seco",
    zoneReference: "Caribe seco / bosque seco tropical",
    temperature: [28, 40],
    airHumidity: [20, 50],
    soilTemperature: [25, 36],
    radiation: [70, 100],
    windSpeed: [10, 30],
    behavior: "La humedad baja muy rápido",
  },

  invernadero: {
    label: "Invernadero controlado",
    zoneReference: "Ambiente protegido",
    temperature: [20, 30],
    airHumidity: [55, 80],
    soilTemperature: [18, 28],
    radiation: [35, 75],
    windSpeed: [0, 8],
    behavior: "La humedad baja de forma controlada",
  },

  sombra: {
    label: "Zona de sombra",
    zoneReference: "Jardín sombreado / cobertura vegetal",
    temperature: [18, 30],
    airHumidity: [55, 85],
    soilTemperature: [17, 27],
    radiation: [5, 40],
    windSpeed: [0, 10],
    behavior: "La humedad baja lentamente",
  },
};

const aggregationPeriods = {
  hour: "Por hora",
  day: "Por día",
  week: "Por semana",
  month: "Por mes",
  year: "Por año",
};

const sampleIntervals = {
  15: "Cada 15 minutos",
  30: "Cada 30 minutos",
  60: "Cada hora",
  1440: "Cada día",
  10080: "Cada semana",
  43200: "Cada mes",
  525600: "Cada año",
};

const SIMULATION_TOTAL_STEPS = 12;
const SIMULATION_INTERVAL_MS = 60 * 1000;

const HISTORICAL_DAYS = 365;
const HISTORICAL_SAMPLES_PER_DAY = 4;