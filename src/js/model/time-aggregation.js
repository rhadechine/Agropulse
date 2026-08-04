const aggregationPeriodOptions = {
  hour: "Hora",
  day: "Día",
  week: "Semana",
  month: "Mes",
  year: "Año",
};

function getSupportedAggregationPeriod(period, fallback = "day") {
  return aggregationPeriodOptions[period] ? period : fallback;
}

function getAggregationPeriodLabel(period) {
  return aggregationPeriodOptions[getSupportedAggregationPeriod(period)] || "Día";
}

function getDateFromValue(value) {
  const date = value instanceof Date ? value : new Date(value || new Date().toISOString());
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function padDatePart(value) {
  return String(value).padStart(2, "0");
}

function getIsoDateKey(date) {
  const safeDate = getDateFromValue(date);
  return [
    safeDate.getFullYear(),
    padDatePart(safeDate.getMonth() + 1),
    padDatePart(safeDate.getDate()),
  ].join("-");
}

function getIsoHourKey(date) {
  const safeDate = getDateFromValue(date);
  return `${getIsoDateKey(safeDate)} ${padDatePart(safeDate.getHours())}:00`;
}

function getIsoMonthKey(date) {
  const safeDate = getDateFromValue(date);
  return `${safeDate.getFullYear()}-${padDatePart(safeDate.getMonth() + 1)}`;
}

function getIsoYearKey(date) {
  return String(getDateFromValue(date).getFullYear());
}

function getWeekYearAndNumber(date) {
  const safeDate = getDateFromValue(date);
  const utcDate = new Date(Date.UTC(safeDate.getFullYear(), safeDate.getMonth(), safeDate.getDate()));
  const dayNumber = utcDate.getUTCDay() || 7;

  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNumber);

  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil((((utcDate - yearStart) / 86400000) + 1) / 7);

  return {
    year: utcDate.getUTCFullYear(),
    week: weekNumber,
  };
}

function getIsoWeekKey(date) {
  const { year, week } = getWeekYearAndNumber(date);
  return `${year}-W${padDatePart(week)}`;
}

function getPeriodKeyFromDate(date, period = "day") {
  const safePeriod = getSupportedAggregationPeriod(period);
  const safeDate = getDateFromValue(date);

  if (safePeriod === "hour") return getIsoHourKey(safeDate);
  if (safePeriod === "day") return getIsoDateKey(safeDate);
  if (safePeriod === "week") return getIsoWeekKey(safeDate);
  if (safePeriod === "month") return getIsoMonthKey(safeDate);
  if (safePeriod === "year") return getIsoYearKey(safeDate);

  return getIsoDateKey(safeDate);
}

function getPeriodStartDate(date, period = "day") {
  const safePeriod = getSupportedAggregationPeriod(period);
  const safeDate = getDateFromValue(date);

  if (safePeriod === "hour") {
    return new Date(
      safeDate.getFullYear(),
      safeDate.getMonth(),
      safeDate.getDate(),
      safeDate.getHours(),
      0,
      0,
      0
    );
  }

  if (safePeriod === "day") {
    return new Date(
      safeDate.getFullYear(),
      safeDate.getMonth(),
      safeDate.getDate(),
      0,
      0,
      0,
      0
    );
  }

  if (safePeriod === "week") {
    const start = new Date(
      safeDate.getFullYear(),
      safeDate.getMonth(),
      safeDate.getDate(),
      0,
      0,
      0,
      0
    );

    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);

    return start;
  }

  if (safePeriod === "month") {
    return new Date(safeDate.getFullYear(), safeDate.getMonth(), 1, 0, 0, 0, 0);
  }

  if (safePeriod === "year") {
    return new Date(safeDate.getFullYear(), 0, 1, 0, 0, 0, 0);
  }

  return safeDate;
}

function getPeriodLabelFromKey(periodKey, period = "day") {
  const safePeriod = getSupportedAggregationPeriod(period);

  if (!periodKey || periodKey === "Sin fecha") return "Sin fecha";

  if (safePeriod === "hour") {
    return periodKey;
  }

  if (safePeriod === "day") {
    const date = getDateFromValue(`${periodKey}T00:00:00`);
    return date.toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  if (safePeriod === "week") {
    return `Semana ${periodKey}`;
  }

  if (safePeriod === "month") {
    const [year, month] = String(periodKey).split("-");
    const date = new Date(Number(year), Number(month) - 1, 1);
    return date.toLocaleDateString("es-CO", {
      month: "short",
      year: "numeric",
    });
  }

  if (safePeriod === "year") {
    return String(periodKey);
  }

  return String(periodKey);
}

function getCompactPeriodLabel(periodKey, period = "day") {
  const safePeriod = getSupportedAggregationPeriod(period);

  if (!periodKey || periodKey === "Sin fecha") return "Sin fecha";

  if (safePeriod === "hour") {
    return String(periodKey).slice(5);
  }

  if (safePeriod === "day") {
    return String(periodKey).slice(5);
  }

  if (safePeriod === "week") {
    return String(periodKey).replace("-", " ");
  }

  if (safePeriod === "month") {
    return String(periodKey);
  }

  if (safePeriod === "year") {
    return String(periodKey);
  }

  return String(periodKey);
}

function groupRowsByPeriod(rows = [], period = "day", timestampKey = "timestamp") {
  const safePeriod = getSupportedAggregationPeriod(period);
  const groups = new Map();

  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const date = getDateFromValue(row?.[timestampKey]);
    const periodKey = getPeriodKeyFromDate(date, safePeriod);
    const periodStart = getPeriodStartDate(date, safePeriod).toISOString();

    if (!groups.has(periodKey)) {
      groups.set(periodKey, {
        periodKey,
        period,
        periodLabel: getPeriodLabelFromKey(periodKey, safePeriod),
        compactLabel: getCompactPeriodLabel(periodKey, safePeriod),
        timestamp: periodStart,
        rows: [],
      });
    }

    groups.get(periodKey).rows.push(row);
  });

  return [...groups.values()].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

function getNumericValues(rows = [], key) {
  return rows
    .map((row) => Number(row?.[key]))
    .filter((value) => Number.isFinite(value));
}

function sumNumericValues(rows = [], key) {
  return getNumericValues(rows, key).reduce((sum, value) => sum + value, 0);
}

function averageNumericValues(rows = [], key) {
  const values = getNumericValues(rows, key);
  if (!values.length) return 0;

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function minNumericValue(rows = [], key) {
  const values = getNumericValues(rows, key);
  return values.length ? Math.min(...values) : 0;
}

function maxNumericValue(rows = [], key) {
  const values = getNumericValues(rows, key);
  return values.length ? Math.max(...values) : 0;
}

function getTrendLabel(delta) {
  if (delta > 2) return "Sube";
  if (delta < -2) return "Baja";
  return "Estable";
}

function aggregateReadingsByPeriod(readings = [], period = "day") {
  return groupRowsByPeriod(readings, period, "timestamp").map((group) => {
    const sortedRows = [...group.rows].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const first = sortedRows[0] || {};
    const last = sortedRows[sortedRows.length - 1] || {};
    const deltaSoil = Number(last.soilMoisture || 0) - Number(first.soilMoisture || 0);

    return {
      period: group.periodKey,
      periodKey: group.periodKey,
      periodLabel: group.periodLabel,
      compactLabel: group.compactLabel,
      timestamp: group.timestamp,
      samples: sortedRows.length,
      avgSoil: round(averageNumericValues(sortedRows, "soilMoisture"), 1),
      minSoil: round(minNumericValue(sortedRows, "soilMoisture"), 1),
      maxSoil: round(maxNumericValue(sortedRows, "soilMoisture"), 1),
      avgTemp: round(averageNumericValues(sortedRows, "temperature"), 1),
      avgAir: round(averageNumericValues(sortedRows, "airHumidity"), 1),
      avgRadiation: round(averageNumericValues(sortedRows, "radiation"), 1),
      avgWind: round(averageNumericValues(sortedRows, "windSpeed"), 1),
      irrigationAppliedCount: sortedRows.filter((row) => Boolean(row.irrigationApplied)).length,
      waterApplied: round(sumNumericValues(sortedRows, "waterApplied"), 1),
      deltaSoil: round(deltaSoil, 1),
      trend: getTrendLabel(deltaSoil),
      soilSeries: sortedRows.map((row) => round(Number(row.soilMoisture || 0), 1)),
    };
  });
}

function aggregateIrrigationByPeriod(records = [], period = "day") {
  return groupRowsByPeriod(records, period, "timestamp").map((group) => {
    const rows = group.rows;

    return {
      period: group.periodKey,
      periodKey: group.periodKey,
      periodLabel: group.periodLabel,
      compactLabel: group.compactLabel,
      timestamp: group.timestamp,
      events: rows.length,
      optimizedLiters: Math.round(sumNumericValues(rows, "appliedWaterLiters")),
      conventionalLiters: Math.round(sumNumericValues(rows, "conventionalWaterLiters")),
      savedLiters: Math.round(sumNumericValues(rows, "waterSavedLiters")),
      durationMinutes: Math.round(sumNumericValues(rows, "durationMinutes")),
      avgIndex: Math.round(averageNumericValues(rows, "irrigationIndex")),
    };
  });
}

function getAggregationSummaryLabel(period) {
  return `Agrupado por ${getAggregationPeriodLabel(period).toLowerCase()}`;
}