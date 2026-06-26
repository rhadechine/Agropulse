function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);

  if (!lines.length) return [];

  const headers = lines[0]
    .split(",")
    .map((header) => header.trim().replace(/^"|"$/g, ""));

  return lines.slice(1).map((line) => {
    const values = line.match(/("[^"]*(?:""[^"]*)*"|[^,]+)/g) || [];

    return headers.reduce((row, header, index) => {
      row[header] = (values[index] || "")
        .trim()
        .replace(/^"|"$/g, "")
        .replaceAll('""', '"');

      return row;
    }, {});
  });
}

function handleImportedRows(rows) {
  if (!rows.length) {
    showToast("El archivo no contiene filas válidas.");
    return;
  }

  stopSimulation({ silent: true });

  const imported = rows.map(normalizeImportedPlot).filter(Boolean);

  if (!imported.length) {
    showToast("El archivo no contiene parcelas válidas.");
    return;
  }

  plots = imported;
  selectedPlotId = plots[0]?.id || null;
  sensorReadings = [];
  imported.forEach(initializeImportedHistory);

  irrigationEvents = [];
  irrigationRecords = [];
  irrigationLog = [];
  dataImports = [
    {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      createdAt: new Date().toISOString(),
      rows: rows.length,
      plots: imported.length,
      source: "Archivo importado por el usuario",
    },
    ...dataImports,
  ].slice(0, 20);
  lastScenarioComparison = null;
  if (typeof setActiveDataSourceMode === "function") {
    setActiveDataSourceMode("imported", "Archivo importado por el usuario");
  } else {
    dataSource = "Archivo importado por el usuario";
  }
  simulationState.step = 0;

  if (typeof recordSimulationRun === "function") {
    recordSimulationRun("Importación", "Archivo importado", null, getSummarySnapshot("Después de importación"), `Se importaron ${plots.length} parcela(s) desde archivo.`);
  }

  refreshCropFilterOptions();
  populateManualPlotSelect();
  renderAll();
  showToast(`Archivo cargado: ${plots.length} parcela(s) importadas.`);
}

function handleExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const extension = file.name.split(".").pop().toLowerCase();
  const reader = new FileReader();

  reader.onload = (loadEvent) => {
    try {
      if (extension === "csv" || !window.XLSX) {
        handleImportedRows(parseCsv(String(loadEvent.target.result || "")));
      } else {
        const workbook = XLSX.read(loadEvent.target.result, { type: "array" });
        const firstSheet = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheet];
        const rows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

        handleImportedRows(rows);
      }
    } catch (error) {
      console.error(error);
      showToast("No se pudo leer el archivo. Revisa el formato de la plantilla.");
    } finally {
      event.target.value = "";
    }
  };

  if (extension === "csv" || !window.XLSX) reader.readAsText(file);
  else reader.readAsArrayBuffer(file);
}