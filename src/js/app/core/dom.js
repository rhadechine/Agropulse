const dom = {
  navItems: document.querySelectorAll(".nav-item"),
  pageSections: document.querySelectorAll(".page-section"),
  pageTitle: document.getElementById("pageTitle"),
  pageDescription: document.getElementById("pageDescription"),

  sectionGuidePanel: document.getElementById("sectionGuidePanel"),
  sectionGuideTitle: document.getElementById("sectionGuideTitle"),
  sectionGuideText: document.getElementById("sectionGuideText"),
  sectionGuideSteps: document.getElementById("sectionGuideSteps"),
  quickGuideButton: document.getElementById("quickGuideButton"),

  searchInput: document.getElementById("searchInput"),
  plotSearchInput: document.getElementById("plotSearchInput"),

  cropFilter: document.getElementById("cropFilter"),
  statusFilter: document.getElementById("statusFilter"),
  decisionFilter: document.getElementById("decisionFilter"),
  environmentFilter: document.getElementById("environmentFilter"),
  soilFilter: document.getElementById("soilFilter"),
  minIndexFilter: document.getElementById("minIndexFilter"),
  maxIndexFilter: document.getElementById("maxIndexFilter"),
  resetFiltersButton: document.getElementById("resetFiltersButton"),
  filteredResultsLabel: document.getElementById("filteredResultsLabel"),
  activeFilterChips: document.getElementById("activeFilterChips"),

  environmentProfileSelect: document.getElementById("environmentProfileSelect"),
  aggregationPeriodSelect: document.getElementById("aggregationPeriodSelect"),
  sampleIntervalSelect: document.getElementById("sampleIntervalSelect"),
  simulationModeSelect: document.getElementById("simulationModeSelect"),
  simulationModeLabel: document.getElementById("simulationModeLabel"),
  simulationScaleLabel: document.getElementById("simulationScaleLabel"),

  readingsAggregationSelect: document.getElementById(
    "readingsAggregationSelect",
  ),
  readingsAggregationLabel: document.getElementById("readingsAggregationLabel"),
  readingsRangeSelect: document.getElementById("readingsRangeSelect"),
  readingInterpretationPlotSelect: document.getElementById(
    "readingInterpretationPlotSelect",
  ),
  readingGlobalSummary: document.getElementById("readingGlobalSummary"),

  irrigationAggregationSelect: document.getElementById(
    "irrigationAggregationSelect",
  ),
  irrigationAggregationLabel: document.getElementById(
    "irrigationAggregationLabel",
  ),

  plotsCardsGrid: document.getElementById("plotsCardsGrid"),
  plotsTableBody: document.getElementById("plotsTableBody"),
  plotDetailTitle: document.getElementById("plotDetailTitle"),
  plotDetailCard: document.getElementById("plotDetailCard"),
  plotDetailModal: document.getElementById("plotDetailModal"),
  plotDetailModalTitle: document.getElementById("plotDetailModalTitle"),
  plotDetailModalCard: document.getElementById("plotDetailModalCard"),
  closePlotDetailModalBtn: document.getElementById("closePlotDetailModalBtn"),
  overviewDetailTitle: document.getElementById("overviewDetailTitle"),
  overviewDetailPlotSelect: document.getElementById("overviewDetailPlotSelect"),
  overviewDetailCard: document.getElementById("overviewDetailCard"),

  priorityAlertsList: document.getElementById("priorityAlertsList"),
  alertsList: document.getElementById("alertsList"),

  irrigationLog: document.getElementById("irrigationLog"),
  irrigationAuditSummary: document.getElementById("irrigationAuditSummary"),
  irrigationPlotFilter: document.getElementById("irrigationPlotFilter"),
  irrigationSourceFilter: document.getElementById("irrigationSourceFilter"),
  irrigationDecisionFilter: document.getElementById("irrigationDecisionFilter"),
  irrigationPeriodFilter: document.getElementById("irrigationPeriodFilter"),
  irrigationFilteredResultsLabel: document.getElementById(
    "irrigationFilteredResultsLabel",
  ),
  irrigationActiveFilterChips: document.getElementById(
    "irrigationActiveFilterChips",
  ),
  resetIrrigationFiltersBtn: document.getElementById(
    "resetIrrigationFiltersBtn",
  ),
  exportIrrigationAuditBtn: document.getElementById("exportIrrigationAuditBtn"),

  readingInterpretation: document.getElementById("readingInterpretation"),
  statisticsTableBody: document.getElementById("statisticsTableBody"),
  profileSummary: document.getElementById("profileSummary"),
  reportSummary: document.getElementById("reportSummary"),
  weightsGrid: document.getElementById("weightsGrid"),

  activeDatasetSummary: document.getElementById("activeDatasetSummary"),
  dataSourceActiveCard: document.getElementById("dataSourceActiveCard"),
  dataSourceModeList: document.getElementById("dataSourceModeList"),
  dataCatalogSummary: document.getElementById("dataCatalogSummary"),
  scenarioScopeSelect: document.getElementById("scenarioScopeSelect"),
  scenarioTargetChecklist: document.getElementById("scenarioTargetChecklist"),
  scenarioIntensityRange: document.getElementById("scenarioIntensityRange"),
  scenarioIntensityLabel: document.getElementById("scenarioIntensityLabel"),
  scenarioCardsContainer: document.getElementById("scenarioCardsContainer"),
  scenarioSelectedActionPanel: document.getElementById(
    "scenarioSelectedActionPanel",
  ),
  scenarioSelectedScenarioLabel: document.getElementById(
    "scenarioSelectedScenarioLabel",
  ),
  applySelectedScenarioBtn: document.getElementById("applySelectedScenarioBtn"),

  controlledEnvironmentSelect: document.getElementById(
    "controlledEnvironmentSelect",
  ),
  controlledMoistureSelect: document.getElementById("controlledMoistureSelect"),
  controlledSoilSelect: document.getElementById("controlledSoilSelect"),
  controlledCropSelect: document.getElementById("controlledCropSelect"),
  generatedPlotCount: document.getElementById("generatedPlotCount"),
  randomizeExistingBtn: document.getElementById("randomizeExistingBtn"),
  addGeneratedParcelsBtn: document.getElementById("addGeneratedParcelsBtn"),
  scenarioCompareSummary: document.getElementById("scenarioCompareSummary"),
  simulationRunHistory: document.getElementById("simulationRunHistory"),
  exportRunsButton: document.getElementById("exportRunsButton"),
  clearRunsButton: document.getElementById("clearRunsButton"),
  hardResetSystemBtn: document.getElementById("hardResetSystemBtn"),

  simulationButton: document.getElementById("simulationButton"),
  pauseSimulationButton: document.getElementById("pauseSimulationButton"),
  manualSimulationButton: document.getElementById("manualSimulationButton"),
  dataQuickAccessButton: document.getElementById("dataQuickAccessButton"),
  addPlotButton: document.getElementById("addPlotButton"),

  plotRegistrationModal: document.getElementById("plotRegistrationModal"),
  plotRegistrationForm: document.getElementById("plotRegistrationForm"),
  plotRegistrationPreview: document.getElementById("plotRegistrationPreview"),
  plotRegistrationErrors: document.getElementById("plotRegistrationErrors"),
  closePlotRegistrationModalBtn: document.getElementById(
    "closePlotRegistrationModalBtn",
  ),
  cancelPlotRegistrationBtn: document.getElementById(
    "cancelPlotRegistrationBtn",
  ),
  cancelGeneratedPlotRegistrationBtn: document.getElementById(
    "cancelGeneratedPlotRegistrationBtn",
  ),
  plotRegistrationDefaultsBtn: document.getElementById(
    "plotRegistrationDefaultsBtn",
  ),
  plotRegistrationPrevStepBtn: document.getElementById(
    "plotRegistrationPrevStepBtn",
  ),
  plotRegistrationNextStepBtn: document.getElementById(
    "plotRegistrationNextStepBtn",
  ),
  plotRegistrationSubmitBtn: document.getElementById(
    "plotRegistrationSubmitBtn",
  ),
  plotManualModePanel: document.getElementById("plotManualModePanel"),
  plotGeneratedModePanel: document.getElementById("plotGeneratedModePanel"),
  plotManualBatchToggle: document.getElementById("plotManualBatchToggle"),
  plotManualBatchBuilder: document.getElementById("plotManualBatchBuilder"),
  plotManualBatchList: document.getElementById("plotManualBatchList"),
  plotAddManualBatchGroupBtn: document.getElementById(
    "plotAddManualBatchGroupBtn",
  ),
  plotManualBatchSummary: document.getElementById("plotManualBatchSummary"),
  plotCustomizeReadings: document.getElementById("plotCustomizeReadings"),
  plotCustomizeTechnical: document.getElementById("plotCustomizeTechnical"),
  plotGeneratedEnvironmentSelect: document.getElementById(
    "plotGeneratedEnvironmentSelect",
  ),
  plotGeneratedMoistureSelect: document.getElementById(
    "plotGeneratedMoistureSelect",
  ),
  plotGeneratedSoilSelect: document.getElementById("plotGeneratedSoilSelect"),
  plotGeneratedCropSelect: document.getElementById("plotGeneratedCropSelect"),
  plotGeneratedCount: document.getElementById("plotGeneratedCount"),
  plotGenerateParcelsBtn: document.getElementById("plotGenerateParcelsBtn"),

  dataQuickAccessPanel: document.getElementById("dataQuickAccessPanel"),
  dataQuickAccessCloseBtn: document.getElementById("dataQuickAccessCloseBtn"),
  dataQuickAccessSummary: document.getElementById("dataQuickAccessSummary"),
  quickScenarioScopeSelect: document.getElementById("quickScenarioScopeSelect"),
  quickScenarioTargetChecklist: document.getElementById(
    "quickScenarioTargetChecklist",
  ),
  quickScenarioIntensityRange: document.getElementById(
    "quickScenarioIntensityRange",
  ),
  quickScenarioIntensityLabel: document.getElementById(
    "quickScenarioIntensityLabel",
  ),
  quickControlledEnvironmentSelect: document.getElementById(
    "quickControlledEnvironmentSelect",
  ),
  quickControlledMoistureSelect: document.getElementById(
    "quickControlledMoistureSelect",
  ),
  quickControlledSoilSelect: document.getElementById(
    "quickControlledSoilSelect",
  ),
  quickControlledCropSelect: document.getElementById(
    "quickControlledCropSelect",
  ),
  quickGeneratedPlotCount: document.getElementById("quickGeneratedPlotCount"),
  quickRandomizeExistingBtn: document.getElementById(
    "quickRandomizeExistingBtn",
  ),
  quickAddGeneratedParcelsBtn: document.getElementById(
    "quickAddGeneratedParcelsBtn",
  ),
  quickOpenPlotGeneratorBtn: document.getElementById(
    "quickOpenPlotGeneratorBtn",
  ),
  quickOpenDataCenterBtn: document.getElementById("quickOpenDataCenterBtn"),
  quickImportFileBtn: document.getElementById("quickImportFileBtn"),
  quickDownloadTemplateBtn: document.getElementById("quickDownloadTemplateBtn"),
  quickDownloadReportBtn: document.getElementById("quickDownloadReportBtn"),
  quickExportRunsButton: document.getElementById("quickExportRunsButton"),
  quickResetBaseDataBtn: document.getElementById("quickResetBaseDataBtn"),

  manualSimulatorPanel: document.getElementById("manualSimulatorPanel"),
  manualSimulatorDragHandle: document.getElementById(
    "manualSimulatorDragHandle",
  ),
  manualSimulatorBody: document.getElementById("manualSimulatorBody"),
  manualSimulatorCloseBtn: document.getElementById("manualSimulatorCloseBtn"),
  manualSimulatorMinimizeBtn: document.getElementById(
    "manualSimulatorMinimizeBtn",
  ),
  manualHelpBtn: document.getElementById("manualHelpBtn"),
  manualHelpPanel: document.getElementById("manualHelpPanel"),
  manualHelpCloseBtn: document.getElementById("manualHelpCloseBtn"),
  manualSelectedPlotInfoBtn: document.getElementById(
    "manualSelectedPlotInfoBtn",
  ),
  manualSelectedPlotTooltip: document.getElementById(
    "manualSelectedPlotTooltip",
  ),
  manualApplyScopeSelect: document.getElementById("manualApplyScopeSelect"),
  manualTargetChecklistCard: document.getElementById(
    "manualTargetChecklistCard",
  ),
  manualTargetChecklist: document.getElementById("manualTargetChecklist"),
  manualTargetCounter: document.getElementById("manualTargetCounter"),
  manualPlotSelect: document.getElementById("manualPlotSelect"),
  manualSyncSelectedBtn: document.getElementById("manualSyncSelectedBtn"),
  manualProfileResetBtn: document.getElementById("manualProfileResetBtn"),
  manualSaveReadingBtn: document.getElementById("manualSaveReadingBtn"),
  manualSimulationSummary: document.getElementById("manualSimulationSummary"),
  manualControlsContainer: document.getElementById("manualControlsContainer"),

  simulationModal: document.getElementById("simulationModal"),
  startSimulationBtn: document.getElementById("startSimulationBtn"),
  simulationPlanSelect: document.getElementById("simulationPlanSelect"),
  simulationPlanDescription: document.getElementById(
    "simulationPlanDescription",
  ),
  cancelSimulationBtn: document.getElementById("cancelSimulationBtn"),
  closeSimulationModalBtn: document.getElementById("closeSimulationModalBtn"),

  downloadTemplateBtn: document.getElementById("downloadTemplateBtn"),
  downloadReportBtn: document.getElementById("downloadReportBtn"),
  excelInput: document.getElementById("excelInput"),

  notificationInboxButton: document.getElementById("notificationInboxButton"),
  notificationUnreadBadge: document.getElementById("notificationUnreadBadge"),
  notificationDrawer: document.getElementById("notificationDrawer"),
  notificationDrawerBackdrop: document.getElementById(
    "notificationDrawerBackdrop",
  ),
  notificationDrawerSummary: document.getElementById(
    "notificationDrawerSummary",
  ),
  notificationInboxList: document.getElementById("notificationInboxList"),
  notificationEmptyState: document.getElementById("notificationEmptyState"),
  closeNotificationDrawerBtn: document.getElementById(
    "closeNotificationDrawerBtn",
  ),
  markNotificationsReadBtn: document.getElementById("markNotificationsReadBtn"),
  clearNotificationsBtn: document.getElementById("clearNotificationsBtn"),

  simulationNotificationStack: document.getElementById(
    "simulationNotificationStack",
  ),
  simulationTimerFloating: document.getElementById("simulationTimerFloating"),
  simulationCountdownValue: document.getElementById("simulationCountdownValue"),
  simulationTimerStep: document.getElementById("simulationTimerStep"),
  simulationTimerSavings: document.getElementById("simulationTimerSavings"),
  simulationTimerStatus: document.getElementById("simulationTimerStatus"),
  simulationTimerProgress: document.getElementById("simulationTimerProgress"),

  toast: document.getElementById("toast"),
};