function dataClamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function dataRandomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function dataRound(value, decimals = 0) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function getWeekNumber(date) {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNumber = target.getUTCDay() || 7;

  target.setUTCDate(target.getUTCDate() + 4 - dayNumber);

  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));

  return Math.ceil(((target - yearStart) / 86400000 + 1) / 7);
}

function getCropCoefficientFromProfile(crop, cropStage) {
  const profile = cropProfiles[crop] || cropProfiles.Hortalizas;
  return profile.cropCoefficient[cropStage] || 0.9;
}

function getDayMomentFactor(hour) {
  if (hour >= 11 && hour <= 15) return 1.18;
  if (hour >= 8 && hour <= 10) return 0.95;
  if (hour >= 16 && hour <= 18) return 0.82;
  return 0.58;
}

function createReading(plot, date, overrides = {}) {
  return {
    label:
      overrides.label ||
      date.toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "short",
      }),
    timestamp: date.toISOString(),
    hourOfDay: date.getHours(),
    day: date.getDate(),
    weekOfYear: getWeekNumber(date),
    month: date.getMonth() + 1,
    year: date.getFullYear(),
    simulationHour: overrides.simulationHour || null,
    soilMoisture: overrides.soilMoisture ?? plot.soilMoisture,
    temperature: overrides.temperature ?? plot.temperature,
    airHumidity: overrides.airHumidity ?? plot.airHumidity,
    soilTemperature: overrides.soilTemperature ?? plot.soilTemperature,
    radiation: overrides.radiation ?? plot.radiation,
    windSpeed: overrides.windSpeed ?? plot.windSpeed,
    irrigationApplied: overrides.irrigationApplied || false,
    waterApplied: overrides.waterApplied || 0,
    plotId: plot.id,
  };
}

function estimateEtcForHistoricalReading(plot, env) {
  const kc = getCropCoefficientFromProfile(plot.crop, plot.cropStage);

  const tempFactor = dataClamp((env.temperature - 18) / 18, 0, 1.4);
  const humidityDeficit = dataClamp((70 - env.airHumidity) / 45, 0, 1.25);
  const radiationFactor = dataClamp(env.radiation / 100, 0, 1.15);
  const windFactor = dataClamp(env.windSpeed / 30, 0, 1.15);

  const et0 =
    1.1 +
    2.75 * tempFactor +
    2.0 * humidityDeficit +
    1.65 * radiationFactor +
    1.1 * windFactor;

  return dataRound(dataClamp(et0 * kc, 0.5, 8.5), 1);
}

function generateHistoricalReadings(plot) {
  const profile = environmentProfiles[plot.environmentProfile] || environmentProfiles.templadoEstable;
  const soil = soilProfiles[plot.soilType] || soilProfiles.Franco;
  const readings = [];

  let simulatedMoisture = dataClamp(
    plot.soilMoisture + dataRandomBetween(4, 14),
    plot.criticalMoisture + 4,
    plot.fieldCapacity
  );

  for (let dayOffset = HISTORICAL_DAYS; dayOffset >= 0; dayOffset -= 1) {
    for (let sample = 0; sample < HISTORICAL_SAMPLES_PER_DAY; sample += 1) {
      const date = new Date();
      date.setDate(date.getDate() - dayOffset);
      date.setHours(6 + sample * 4, 0, 0, 0);

      const momentFactor = getDayMomentFactor(date.getHours());

      const temperature = dataRound(
        dataClamp(dataRandomBetween(...profile.temperature) * momentFactor, 0, 45)
      );

      const airHumidity = dataRound(
        dataClamp(dataRandomBetween(...profile.airHumidity) / Math.max(momentFactor, 0.72), 10, 100)
      );

      const soilTemperature = dataRound(
        dataClamp(dataRandomBetween(...profile.soilTemperature) * (0.9 + momentFactor * 0.1), 0, 45)
      );

      const radiation = dataRound(
        dataClamp(dataRandomBetween(...profile.radiation) * momentFactor, 0, 100)
      );

      const windSpeed = dataRound(
        dataClamp(dataRandomBetween(...profile.windSpeed), 0, 50),
        1
      );

      const etcDay = estimateEtcForHistoricalReading(plot, {
        temperature,
        airHumidity,
        radiation,
        windSpeed,
      });

      const periodHours = 24 / HISTORICAL_SAMPLES_PER_DAY;
      const rootDepthMm = plot.rootDepthCm * 10;

      const lossMm = (etcDay / 24) * periodHours * soil.depletionFactor;
      const lossPercent = (lossMm / rootDepthMm) * 100;

      simulatedMoisture -= lossPercent;

      const shouldHistoricallyIrrigate =
        simulatedMoisture <= plot.criticalMoisture ||
        simulatedMoisture <= plot.targetMoisture - 8 ||
        Math.random() < 0.025;

      let irrigationApplied = false;
      let waterApplied = 0;

      if (shouldHistoricallyIrrigate) {
        const netIrrigationMm = dataRandomBetween(3, soil.maxNetApplicationMm);
        const grossIrrigationMm = netIrrigationMm / Math.max(plot.irrigationEfficiency, 0.35);

        waterApplied = Math.round(grossIrrigationMm * plot.areaM2);

        const gainPercent = ((netIrrigationMm * soil.irrigationResponseFactor) / rootDepthMm) * 100;

        simulatedMoisture = dataClamp(
          simulatedMoisture + gainPercent,
          plot.criticalMoisture + 3,
          plot.fieldCapacity
        );

        irrigationApplied = true;
      }

      simulatedMoisture = dataClamp(
        simulatedMoisture + dataRandomBetween(-0.25, 0.25),
        plot.wiltingPoint + 2,
        plot.fieldCapacity + 2
      );

      readings.push(
        createReading(plot, date, {
          soilMoisture: dataRound(simulatedMoisture),
          temperature,
          airHumidity,
          soilTemperature,
          radiation,
          windSpeed,
          irrigationApplied,
          waterApplied,
        })
      );
    }
  }

  const lastReading = readings[readings.length - 1];

  plot.soilMoisture = lastReading.soilMoisture;
  plot.temperature = lastReading.temperature;
  plot.airHumidity = lastReading.airHumidity;
  plot.soilTemperature = lastReading.soilTemperature;
  plot.radiation = lastReading.radiation;
  plot.windSpeed = lastReading.windSpeed;

  return readings;
}
