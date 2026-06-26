const plotSeeds = [];

function buildInitialPlotsFromSeeds() {
  return [];
}

let plots = [];
let sensorReadings = [];
let irrigationEvents = [];
let irrigationRecords = [];
let irrigationLog = [];
let dataImports = [];
let selectedPlotId = null;
let simulationTimer = null;
let selectedEnvironmentProfile = "templadoEstable";
let selectedAggregationPeriod = "day";
let selectedSampleInterval = 60;
let selectedSimulationPreset = "demo12h";
let dataSource = "Sin datos cargados";
let currentSection = "overview";

let simulationState = {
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
