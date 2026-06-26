function calculateEvapotranspiration(plot) {
  const kc = getCropCoefficient(plot);

  const tempFactor = clamp((plot.temperature - 18) / 18, 0, 1.4);
  const humidityDeficit = clamp((70 - plot.airHumidity) / 45, 0, 1.25);
  const radiationFactor = clamp(plot.radiation / 100, 0, 1.15);
  const windFactor = clamp(plot.windSpeed / 30, 0, 1.15);

  const et0 =
    1.1 +
    2.75 * tempFactor +
    2.0 * humidityDeficit +
    1.65 * radiationFactor +
    1.1 * windFactor;

  return round(clamp(et0 * kc, 0.5, 8.5), 1);
}

function getWaterBalance(plot) {
  const rootDepthMm = plot.rootDepthCm * 10;
  const availableRangePercent = Math.max(plot.fieldCapacity - plot.wiltingPoint, 1);

  const totalAvailableWaterMm = (availableRangePercent / 100) * rootDepthMm;

  const currentAvailableWaterMm = clamp(
    ((plot.soilMoisture - plot.wiltingPoint) / 100) * rootDepthMm,
    0,
    totalAvailableWaterMm
  );

  const targetAvailableWaterMm = clamp(
    ((plot.targetMoisture - plot.wiltingPoint) / 100) * rootDepthMm,
    0,
    totalAvailableWaterMm
  );

  const criticalAvailableWaterMm = clamp(
    ((plot.criticalMoisture - plot.wiltingPoint) / 100) * rootDepthMm,
    0,
    totalAvailableWaterMm
  );

  const availableWaterPercent = totalAvailableWaterMm
    ? (currentAvailableWaterMm / totalAvailableWaterMm) * 100
    : 0;

  const deficitToTargetMm = Math.max(0, targetAvailableWaterMm - currentAvailableWaterMm);

  const deficitToFieldCapacityMm = Math.max(
    0,
    totalAvailableWaterMm - currentAvailableWaterMm
  );

  return {
    rootDepthMm: round(rootDepthMm, 1),
    totalAvailableWaterMm: round(totalAvailableWaterMm, 1),
    currentAvailableWaterMm: round(currentAvailableWaterMm, 1),
    targetAvailableWaterMm: round(targetAvailableWaterMm, 1),
    criticalAvailableWaterMm: round(criticalAvailableWaterMm, 1),
    availableWaterPercent: round(availableWaterPercent),
    deficitToTargetMm: round(deficitToTargetMm, 1),
    deficitToFieldCapacityMm: round(deficitToFieldCapacityMm, 1),
  };
}

