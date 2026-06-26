function getCropProfile(plot) {
  return cropProfiles[plot.crop] || cropProfiles.Hortalizas;
}

function getSoilProfile(plot) {
  return soilProfiles[plot.soilType] || soilProfiles.Franco;
}

function getEnvironmentProfile(plot) {
  return (
    environmentProfiles[plot.environmentProfile] ||
    environmentProfiles[selectedEnvironmentProfile] ||
    environmentProfiles.templadoEstable
  );
}

function getCropCoefficient(plot) {
  const profile = getCropProfile(plot);
  return profile.cropCoefficient[plot.cropStage] || plot.cropCoefficient || 0.9;
}

function getTechnicalProfilesFromKeys(cropKey = "Hortalizas", soilKey = "Franco") {
  const crop = cropProfiles[cropKey] || cropProfiles.Hortalizas;
  const soil = soilProfiles[soilKey] || soilProfiles.Franco;

  return { crop, soil };
}

function getCoherentMoistureSettings(cropKey = "Hortalizas", soilKey = "Franco") {
  const { crop, soil } = getTechnicalProfilesFromKeys(cropKey, soilKey);
  const fieldCapacity = Number(soil.fieldCapacity || 52);
  const wiltingPoint = Number(soil.wiltingPoint || 22);

  const maxTarget = Math.max(wiltingPoint + 3, fieldCapacity - 1);
  let criticalMoisture = Math.round(
    clamp(Number(crop.criticalMoisture || wiltingPoint + 8), wiltingPoint + 1, Math.max(wiltingPoint + 2, maxTarget - 1))
  );

  let targetMoisture = Math.round(
    clamp(Number(crop.targetMoisture || maxTarget), criticalMoisture + 1, maxTarget)
  );

  if (criticalMoisture >= targetMoisture) {
    criticalMoisture = Math.max(wiltingPoint + 1, targetMoisture - 1);
  }

  return {
    fieldCapacity,
    wiltingPoint,
    targetMoisture,
    criticalMoisture,
  };
}

function normalizePlotTechnicalProfile(plot) {
  if (!plot) return plot;

  const cropKey = cropProfiles[plot.crop] ? plot.crop : "Hortalizas";
  const soilKey = soilProfiles[plot.soilType] ? plot.soilType : "Franco";
  const crop = cropProfiles[cropKey] || cropProfiles.Hortalizas;
  const soil = soilProfiles[soilKey] || soilProfiles.Franco;
  const coherent = getCoherentMoistureSettings(cropKey, soilKey);

  plot.crop = cropKey;
  plot.soilType = soilKey;
  plot.cropStage = plot.cropStage || "media";
  plot.environmentProfile = environmentProfiles[plot.environmentProfile]
    ? plot.environmentProfile
    : selectedEnvironmentProfile || "templadoEstable";

  plot.fieldCapacity = Number(plot.fieldCapacity ?? coherent.fieldCapacity);
  plot.wiltingPoint = Number(plot.wiltingPoint ?? coherent.wiltingPoint);

  if (plot.fieldCapacity <= plot.wiltingPoint) {
    plot.fieldCapacity = Math.min(90, plot.wiltingPoint + 8);
  }

  plot.criticalMoisture = Number(plot.criticalMoisture ?? coherent.criticalMoisture);
  plot.targetMoisture = Number(plot.targetMoisture ?? coherent.targetMoisture);

  plot.criticalMoisture = Math.round(
    clamp(plot.criticalMoisture, plot.wiltingPoint + 1, Math.max(plot.wiltingPoint + 2, plot.fieldCapacity - 2))
  );

  plot.targetMoisture = Math.round(
    clamp(plot.targetMoisture, plot.criticalMoisture + 1, plot.fieldCapacity - 1)
  );

  if (plot.targetMoisture <= plot.criticalMoisture) {
    plot.targetMoisture = Math.min(plot.fieldCapacity - 1, plot.criticalMoisture + 1);
  }

  if (plot.targetMoisture >= plot.fieldCapacity) {
    plot.targetMoisture = Math.max(plot.criticalMoisture + 1, plot.fieldCapacity - 1);
  }

  plot.sensitivity = Number(plot.sensitivity ?? crop.sensitivity);
  plot.rootDepthCm = Number(plot.rootDepthCm ?? crop.rootDepthCm);
  plot.cropCoefficient = Number(
    plot.cropCoefficient ?? getCropCoefficientFromProfile(cropKey, plot.cropStage || "media")
  );
  plot.minimumIrrigationInterval = Number(plot.minimumIrrigationInterval ?? soil.minimumIrrigationInterval);
  plot.soilMoisture = Math.round(clamp(Number(plot.soilMoisture ?? plot.targetMoisture), plot.wiltingPoint, plot.fieldCapacity));

  return plot;
}
