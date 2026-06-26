function getMoistureDeficit(plot) {
  const denominator = Math.max(plot.targetMoisture - plot.criticalMoisture, 1);

  return clamp(
    ((plot.targetMoisture - plot.soilMoisture) / denominator) * 100,
    0,
    100
  );
}

function getAvailableWaterRisk(plot) {
  const balance = getWaterBalance(plot);
  return clamp(100 - balance.availableWaterPercent, 0, 100);
}

function getThermalStress(plot) {
  const airStress = clamp(((plot.temperature - 26) / 12) * 100, 0, 100);
  const soilStress = clamp(((plot.soilTemperature - 28) / 10) * 100, 0, 100);

  return round(airStress * 0.72 + soilStress * 0.28);
}

function getAirHumidityDeficit(plot) {
  return round(clamp(((62 - plot.airHumidity) / 34) * 100, 0, 100));
}

function getRadiationWindStress(plot) {
  const radiationStress = clamp(((plot.radiation - 55) / 45) * 100, 0, 100);
  const windStress = clamp((plot.windSpeed / 30) * 100, 0, 100);

  return round(radiationStress * 0.62 + windStress * 0.38);
}

function getCropSensitivityScore(plot) {
  const rootProtection = clamp(plot.rootDepthCm / 80, 0.15, 1);
  const sensitivity = clamp(((plot.sensitivity - 0.75) / 0.65) * 100, 0, 100);

  return round(sensitivity * (1.1 - rootProtection * 0.25));
}

function getIntervalStatus(plot) {
  const minimum =
    plot.minimumIrrigationInterval || getSoilProfile(plot).minimumIrrigationInterval || 6;

  const hours = Number(plot.hoursSinceLastIrrigation || 0);

  return {
    minimum,
    hours,
    ready: hours >= minimum,
    remaining: Math.max(0, minimum - hours),
  };
}

function hasRealHydricDeficit(plot, balance = getWaterBalance(plot)) {
  return (
    Number(balance.deficitToTargetMm || 0) > 0 &&
    Number(plot.soilMoisture || 0) < Number(plot.targetMoisture || 0) &&
    Number(plot.soilMoisture || 0) < Number(plot.fieldCapacity || 100)
  );
}

function calculateIrrigationRequirement(plot, indexLike = null) {
  const soil = getSoilProfile(plot);
  const balance = getWaterBalance(plot);

  const efficiency = clamp(Number(plot.irrigationEfficiency || 0.8), 0.35, 1);
  const areaM2 = Math.max(Number(plot.areaM2 || 0), 0);
  const flowLpm = Math.max(Number(plot.flowLpm || 0), 1);

  const decisionAllowsWater =
    indexLike &&
    ["Riego recomendado", "Riego urgente"].includes(indexLike.decision);

  const shouldApplyWater =
    decisionAllowsWater &&
    hasRealHydricDeficit(plot, balance);

  const maxNetApplicationMm = Number(soil.maxNetApplicationMm || 10);

  const netRequiredMm = shouldApplyWater
    ? clamp(balance.deficitToTargetMm, 0, maxNetApplicationMm)
    : 0;

  const grossRequiredMm = netRequiredMm / efficiency;
  const requiredLiters = grossRequiredMm * areaM2;
  const recommendedMinutes = requiredLiters / flowLpm;

  const conventionalBaseDepthMm = Math.max(10, maxNetApplicationMm * 1.15);
  const fieldRefillDepthMm = Math.max(0, balance.deficitToFieldCapacityMm * 0.7);
  const comparableConventionalNetMm = shouldApplyWater
    ? clamp(Math.max(conventionalBaseDepthMm, fieldRefillDepthMm, netRequiredMm + 2), netRequiredMm, 28)
    : 0;

  const conventionalLiters =
    (comparableConventionalNetMm / efficiency) * areaM2;

  const roundedRequiredLiters = Math.round(requiredLiters);
  const roundedConventionalLiters = Math.round(Math.max(conventionalLiters, requiredLiters));

  return {
    netRequiredMm: round(netRequiredMm, 1),
    grossRequiredMm: round(grossRequiredMm, 1),
    requiredLiters: roundedRequiredLiters,
    recommendedMinutes: Math.round(clamp(recommendedMinutes, 0, 180)),
    conventionalLiters: roundedConventionalLiters,
    waterSaved: Math.max(0, roundedConventionalLiters - roundedRequiredLiters),
  };
}

function getStatusFromScore(score, decision) {
  if (decision === "No regar") {
    if (score >= 58) return "Monitoreo";
    return "Óptimo";
  }

  if (decision === "Esperar intervalo") return "Monitoreo";
  if (score >= 78) return "Crítico";
  if (score >= 58) return "Atención";
  if (score >= 35) return "Monitoreo";
  return "Óptimo";
}

function buildDecisionReasons(plot, metrics) {
  const soil = getSoilProfile(plot);
  const interval = getIntervalStatus(plot);
  const reasons = [];

  if (plot.soilMoisture >= plot.fieldCapacity) {
    reasons.push(
      `La humedad alcanzó o superó la capacidad de campo (${plot.fieldCapacity}%). No se debe añadir agua.`
    );
  } else if (plot.soilMoisture >= plot.targetMoisture) {
    reasons.push(
      `La humedad calibrada está en rango suficiente: ${plot.soilMoisture}% frente al objetivo de ${plot.targetMoisture}%.`
    );
  } else if (plot.soilMoisture <= plot.criticalMoisture) {
    reasons.push(
      `Humedad crítica: ${plot.soilMoisture}% frente a ${plot.criticalMoisture}% para ${plot.crop}.`
    );
  } else {
    reasons.push(
      `Déficit frente al objetivo: faltan ${metrics.deficitToTargetMm} mm para alcanzar la humedad objetivo.`
    );
  }

  if (metrics.availableWater <= 35 && metrics.deficitToTargetMm > 0) {
    reasons.push(
      `Agua disponible baja: ${metrics.availableWater}% del agua aprovechable en la zona radicular.`
    );
  }

  if (metrics.evapotranspiration >= 5) {
    reasons.push(
      `Demanda ambiental alta: ETc estimada de ${metrics.evapotranspiration} mm/día.`
    );
  }

  if (plot.temperature >= 30 || plot.soilTemperature >= 30) {
    reasons.push(
      `Estrés térmico: ${plot.temperature}°C ambiente y ${plot.soilTemperature}°C en suelo.`
    );
  }

  if (plot.airHumidity <= 45 || plot.radiation >= 80 || plot.windSpeed >= 18) {
    reasons.push(
      `Pérdida de humedad favorecida por HR ${plot.airHumidity}%, radiación ${plot.radiation}/100 y viento ${plot.windSpeed} km/h.`
    );
  }

  if (!interval.ready && ["Esperar intervalo", "Riego recomendado", "Riego urgente"].includes(metrics.decision)) {
    reasons.push(
      `Intervalo mínimo no cumplido: faltan ${round(interval.remaining, 1)} h para poder regar de nuevo.`
    );
  }

  if (metrics.netRequiredMm > 0) {
    reasons.push(
      `Riego calculado: ${metrics.netRequiredMm} mm netos, ${formatLiters(metrics.recommendedWater)} durante ${metrics.recommendedMinutes} min.`
    );
  }

  if (metrics.decision === "No regar" && metrics.deficitToTargetMm <= 0) {
    reasons.push("No hay déficit hídrico real frente al objetivo del cultivo.");
  }

  reasons.push(`Comportamiento de suelo: ${soil.soilBehaviorProfile.toLowerCase()}.`);

  return reasons.slice(0, 5);
}

function getIrrigationIndex(plot) {
  const balance = getWaterBalance(plot);
  const interval = getIntervalStatus(plot);
  const realHydricDeficit = hasRealHydricDeficit(plot, balance);

  const etc = calculateEvapotranspiration(plot);
  const moistureDeficit = getMoistureDeficit(plot);
  const availableWaterRisk = getAvailableWaterRisk(plot);
  const evapotranspirationScore = clamp(((etc - 0.5) / 8) * 100, 0, 100);
  const thermalStress = getThermalStress(plot);
  const airHumidityDeficit = getAirHumidityDeficit(plot);
  const radiationWind = getRadiationWindStress(plot);
  const cropSensitivity = getCropSensitivityScore(plot);

  let score =
    moistureDeficit * MODEL_WEIGHTS.moistureDeficit +
    availableWaterRisk * MODEL_WEIGHTS.availableWaterRisk +
    evapotranspirationScore * MODEL_WEIGHTS.evapotranspiration +
    thermalStress * MODEL_WEIGHTS.thermalStress +
    airHumidityDeficit * MODEL_WEIGHTS.airHumidityDeficit +
    radiationWind * MODEL_WEIGHTS.radiationWind +
    cropSensitivity * MODEL_WEIGHTS.cropSensitivity;

  if (realHydricDeficit && plot.soilMoisture <= plot.criticalMoisture) score += 14;
  if (realHydricDeficit && plot.soilMoisture <= plot.wiltingPoint + 5) score += 10;

  if (!realHydricDeficit) {
    score = Math.min(score, 34);
  }

  if (plot.soilMoisture >= plot.fieldCapacity) {
    score = Math.min(score, 20);
  }

  if (!interval.ready && realHydricDeficit) {
    score = Math.max(0, score - 10);
  }

  score = Math.round(clamp(score, 0, 100));

  let decision = "No regar";

  if (realHydricDeficit) {
    if (score >= 80) decision = "Riego urgente";
    else if (score >= 60) decision = "Riego recomendado";
    else if (score >= 35) decision = "Monitorear";

    if (!interval.ready && ["Riego urgente", "Riego recomendado", "Monitorear"].includes(decision)) {
      decision = "Esperar intervalo";
    }
  }

  if (plot.soilMoisture >= plot.targetMoisture || plot.soilMoisture >= plot.fieldCapacity || balance.deficitToTargetMm <= 0) {
    decision = "No regar";
  }

  const irrigationRequirement = calculateIrrigationRequirement(plot, {
    score,
    decision,
  });

  const status = getStatusFromScore(score, decision);

  const metrics = {
    score,
    decision,
    status,
    availableWater: balance.availableWaterPercent,
    totalAvailableWaterMm: balance.totalAvailableWaterMm,
    currentAvailableWaterMm: balance.currentAvailableWaterMm,
    deficitToTargetMm: balance.deficitToTargetMm,
    deficitToFieldCapacityMm: balance.deficitToFieldCapacityMm,
    evapotranspiration: etc,
    moistureDeficit: round(moistureDeficit),
    availableWaterRisk: round(availableWaterRisk),
    thermalStress: round(thermalStress),
    airHumidityDeficit: round(airHumidityDeficit),
    radiationWind: round(radiationWind),
    cropSensitivity: round(cropSensitivity),
    intervalReady: interval.ready,
    intervalRemaining: round(interval.remaining, 1),
    minimumIrrigationInterval: interval.minimum,
    netRequiredMm: irrigationRequirement.netRequiredMm,
    grossRequiredMm: irrigationRequirement.grossRequiredMm,
    recommendedWater: irrigationRequirement.requiredLiters,
    recommendedMinutes: irrigationRequirement.recommendedMinutes,
    conventionalWater: irrigationRequirement.conventionalLiters,
    waterSaved: irrigationRequirement.waterSaved,
  };

  return {
    ...metrics,
    reasons: buildDecisionReasons(plot, metrics),
  };
}