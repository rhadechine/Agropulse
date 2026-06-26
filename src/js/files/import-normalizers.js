function normalizeRowKey(row, aliases) {
  for (const alias of aliases) {
    if (Object.prototype.hasOwnProperty.call(row, alias)) return row[alias];
  }

  const lowerMap = Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key.toLowerCase().trim(), value])
  );

  for (const alias of aliases) {
    const normalized = alias.toLowerCase().trim();

    if (Object.prototype.hasOwnProperty.call(lowerMap, normalized)) {
      return lowerMap[normalized];
    }
  }

  return undefined;
}

function toNumber(value, fallback) {
  const number = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(number) ? number : fallback;
}

function getEnvironmentKey(value) {
  if (!value) return selectedEnvironmentProfile;

  const normalized = String(value).trim().toLowerCase();

  const match = Object.entries(environmentProfiles).find(
    ([key, profile]) =>
      key.toLowerCase() === normalized || profile.label.toLowerCase() === normalized
  );

  return match ? match[0] : selectedEnvironmentProfile;
}

function normalizeImportedPlot(row, index) {
  const name =
    normalizeRowKey(row, ["parcela", "nombre", "name", "plot"]) ||
    `Parcela importada ${index + 1}`;

  const crop = normalizeRowKey(row, ["cultivo", "crop"]) || "Hortalizas";
  const soilType =
    normalizeRowKey(row, ["tipo_suelo", "suelo", "soilType", "soil_type"]) || "Franco";

  const safeCrop = cropProfiles[crop] ? crop : "Hortalizas";
  const safeSoil = soilProfiles[soilType] ? soilType : "Franco";
  const cropProfile = cropProfiles[safeCrop];
  const soilProfile = soilProfiles[safeSoil];

  const cropStage = String(
    normalizeRowKey(row, ["etapa_cultivo", "etapa", "cropStage"]) || "media"
  ).toLowerCase();

  return {
    id: Date.now() + index,
    name: String(name),
    crop: safeCrop,
    cropStage,
    soilType: safeSoil,
    environmentProfile: getEnvironmentKey(
      normalizeRowKey(row, ["perfil_ambiental", "environmentProfile"])
    ),
    soilMoisture: Math.round(
      clamp(
        toNumber(
          normalizeRowKey(row, [
            "humedad_calibrada_suelo",
            "humedad_suelo",
            "soilMoisture",
          ]),
          45
        ),
        0,
        100
      )
    ),
    fieldCapacity: Math.round(
      clamp(
        toNumber(normalizeRowKey(row, ["capacidad_campo", "fieldCapacity"]), soilProfile.fieldCapacity),
        10,
        90
      )
    ),
    wiltingPoint: Math.round(
      clamp(
        toNumber(normalizeRowKey(row, ["punto_marchitez", "wiltingPoint"]), soilProfile.wiltingPoint),
        0,
        70
      )
    ),
    soilTemperature: Math.round(
      clamp(toNumber(normalizeRowKey(row, ["temperatura_suelo", "soilTemperature"]), 23), 0, 45)
    ),
    temperature: Math.round(
      clamp(toNumber(normalizeRowKey(row, ["temperatura_ambiente", "temperature"]), 26), 0, 50)
    ),
    airHumidity: Math.round(
      clamp(toNumber(normalizeRowKey(row, ["humedad_ambiente", "airHumidity"]), 55), 0, 100)
    ),
    radiation: Math.round(
      clamp(toNumber(normalizeRowKey(row, ["radiacion_solar", "radiation"]), 70), 0, 100)
    ),
    windSpeed: round(
      clamp(toNumber(normalizeRowKey(row, ["velocidad_viento", "windSpeed"]), 9), 0, 50),
      1
    ),
    targetMoisture: Math.round(
      clamp(
        toNumber(normalizeRowKey(row, ["humedad_objetivo", "targetMoisture"]), cropProfile.targetMoisture),
        20,
        90
      )
    ),
    criticalMoisture: Math.round(
      clamp(
        toNumber(normalizeRowKey(row, ["humedad_critica", "criticalMoisture"]), cropProfile.criticalMoisture),
        5,
        80
      )
    ),
    sensitivity: round(
      clamp(toNumber(normalizeRowKey(row, ["sensibilidad", "sensitivity"]), cropProfile.sensitivity), 0.5, 2),
      2
    ),
    rootDepthCm: Math.round(
      clamp(
        toNumber(normalizeRowKey(row, ["profundidad_raiz_cm", "rootDepthCm"]), cropProfile.rootDepthCm),
        5,
        150
      )
    ),
    cropCoefficient: round(
      clamp(
        toNumber(
          normalizeRowKey(row, ["coeficiente_cultivo", "cropCoefficient"]),
          cropProfile.cropCoefficient[cropStage] || 0.9
        ),
        0.2,
        1.5
      ),
      2
    ),
    hoursSinceLastIrrigation: round(
      clamp(
        toNumber(normalizeRowKey(row, ["horas_desde_ultimo_riego", "hoursSinceLastIrrigation"]), 8),
        0,
        336
      ),
      1
    ),
    minimumIrrigationInterval: round(
      clamp(
        toNumber(
          normalizeRowKey(row, ["intervalo_minimo_riego", "minimumIrrigationInterval"]),
          soilProfile.minimumIrrigationInterval
        ),
        1,
        48
      ),
      1
    ),
    irrigationEfficiency: round(
      clamp(
        toNumber(normalizeRowKey(row, ["eficiencia_riego", "irrigationEfficiency"]), 0.82),
        0.2,
        1
      ),
      2
    ),
    flowLpm: round(
      clamp(toNumber(normalizeRowKey(row, ["caudal_lpm", "flowLpm", "caudal"]), 100), 1, 10000),
      1
    ),
    areaM2: Math.round(
      clamp(toNumber(normalizeRowKey(row, ["area_riego_m2", "areaM2", "area"]), 300), 1, 1000000)
    ),
    lastIrrigation: "Sin registro importado",
    lastSimulationIrrigationStep: null,
    history: [],
  };
}

function initializeImportedHistory(plot) {
  plot.history = [];

  appendSensorReading(
    plot,
    createReading(plot, new Date(), {
      label: "Importado",
      soilMoisture: plot.soilMoisture,
      temperature: plot.temperature,
      airHumidity: plot.airHumidity,
      soilTemperature: plot.soilTemperature,
      radiation: plot.radiation,
      windSpeed: plot.windSpeed,
      irrigationApplied: false,
      waterApplied: 0,
    }),
    "imported"
  );
}
