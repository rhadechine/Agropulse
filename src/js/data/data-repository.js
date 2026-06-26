const AGROPULSE_DB_NAME = "agropulseOperationalDb";
const AGROPULSE_DB_VERSION = 1;
const APP_STATE_STORE = "appState";
const PLOTS_STORE = "plots";
const READINGS_STORE = "readings";
const IRRIGATION_STORE = "irrigationEvents";
const SIMULATION_STORE = "simulationRuns";
const NOTIFICATIONS_STORE = "notifications";
const IMPORTS_STORE = "imports";

let agropulseDbPromise = null;

function openAgroPulseDatabase() {
  if (agropulseDbPromise) return agropulseDbPromise;

  agropulseDbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB no está disponible en este navegador."));
      return;
    }

    const request = indexedDB.open(AGROPULSE_DB_NAME, AGROPULSE_DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(APP_STATE_STORE)) {
        db.createObjectStore(APP_STATE_STORE, { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains(PLOTS_STORE)) {
        db.createObjectStore(PLOTS_STORE, { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains(READINGS_STORE)) {
        const store = db.createObjectStore(READINGS_STORE, { keyPath: "id" });
        store.createIndex("plotId", "plotId", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
        store.createIndex("simulationRunId", "simulationRunId", { unique: false });
      }

      if (!db.objectStoreNames.contains(IRRIGATION_STORE)) {
        const store = db.createObjectStore(IRRIGATION_STORE, { keyPath: "id" });
        store.createIndex("plotId", "plotId", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
        store.createIndex("simulationRunId", "simulationRunId", { unique: false });
      }

      if (!db.objectStoreNames.contains(SIMULATION_STORE)) {
        const store = db.createObjectStore(SIMULATION_STORE, { keyPath: "id" });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }

      if (!db.objectStoreNames.contains(NOTIFICATIONS_STORE)) {
        const store = db.createObjectStore(NOTIFICATIONS_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }

      if (!db.objectStoreNames.contains(IMPORTS_STORE)) {
        const store = db.createObjectStore(IMPORTS_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("No se pudo abrir IndexedDB."));
  });

  return agropulseDbPromise;
}

function idbRequestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllFromStore(storeName) {
  const db = await openAgroPulseDatabase();
  const tx = db.transaction(storeName, "readonly");
  const store = tx.objectStore(storeName);
  return idbRequestToPromise(store.getAll());
}

async function getFromStore(storeName, key) {
  const db = await openAgroPulseDatabase();
  const tx = db.transaction(storeName, "readonly");
  const store = tx.objectStore(storeName);
  return idbRequestToPromise(store.get(key));
}

async function replaceStoreItems(storeName, rows = []) {
  const db = await openAgroPulseDatabase();
  const tx = db.transaction(storeName, "readwrite");
  const store = tx.objectStore(storeName);

  store.clear();

  rows.forEach((row) => {
    if (row && row.id !== undefined && row.id !== null) {
      store.put(row);
    }
  });

  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function putStoreItem(storeName, row) {
  if (!row || row.id === undefined || row.id === null) return null;

  const db = await openAgroPulseDatabase();
  const tx = db.transaction(storeName, "readwrite");

  tx.objectStore(storeName).put(row);

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(row);
    tx.onerror = () => reject(tx.error);
  });
}

function getOperationalStoreNames(db) {
  return [
    APP_STATE_STORE,
    PLOTS_STORE,
    READINGS_STORE,
    IRRIGATION_STORE,
    SIMULATION_STORE,
    NOTIFICATIONS_STORE,
    IMPORTS_STORE,
  ].filter((storeName) => db.objectStoreNames.contains(storeName));
}

async function clearAgroPulseDatabase() {
  try {
    const db = await openAgroPulseDatabase();
    const stores = getOperationalStoreNames(db);

    if (!stores.length) return true;

    const tx = db.transaction(stores, "readwrite");

    stores.forEach((storeName) => {
      tx.objectStore(storeName).clear();
    });

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("La limpieza de IndexedDB fue abortada."));
    });
  } catch (error) {
    console.warn("No se pudo limpiar IndexedDB:", error);
    return false;
  }
}

async function closeAgroPulseDatabaseConnection() {
  try {
    if (!agropulseDbPromise) return;

    const db = await agropulseDbPromise.catch(() => null);

    if (db && typeof db.close === "function") {
      db.close();
    }
  } catch (error) {
    // No es crítico. La limpieza puede continuar.
  } finally {
    agropulseDbPromise = null;
  }
}

async function deleteAgroPulseDatabase() {
  if (!window.indexedDB) return false;

  await closeAgroPulseDatabaseConnection();

  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(AGROPULSE_DB_NAME);

    request.onsuccess = () => resolve(true);
    request.onerror = () => {
      console.warn("No se pudo eliminar IndexedDB:", request.error);
      resolve(false);
    };
    request.onblocked = () => {
      console.warn("La eliminación de IndexedDB fue bloqueada por una conexión abierta.");
      resolve(false);
    };
  });
}

async function hardResetAgroPulseDatabase() {
  /*
    Primero intenta limpiar los almacenes. Después cierra la conexión y
    elimina la base. Esto deja el navegador sin residuos operativos del
    prototipo, incluso si la estructura cambia más adelante.
  */
  await clearAgroPulseDatabase();
  const deleted = await deleteAgroPulseDatabase();

  if (!deleted) {
    await clearAgroPulseDatabase();
  }

  return true;
}

async function saveOperationalSnapshotToDatabase(state) {
  try {
    const savedAt = new Date().toISOString();
    const db = await openAgroPulseDatabase();
    const stores = [
      APP_STATE_STORE,
      PLOTS_STORE,
      READINGS_STORE,
      IRRIGATION_STORE,
      SIMULATION_STORE,
      IMPORTS_STORE,
    ];

    const tx = db.transaction(stores, "readwrite");

    const appState = {
      ...state,
      id: "current",
      savedAt,
    };

    tx.objectStore(APP_STATE_STORE).put(appState);

    const plotsStore = tx.objectStore(PLOTS_STORE);
    const readingsStore = tx.objectStore(READINGS_STORE);
    const irrigationStore = tx.objectStore(IRRIGATION_STORE);
    const simulationStore = tx.objectStore(SIMULATION_STORE);
    const importsStore = tx.objectStore(IMPORTS_STORE);

    plotsStore.clear();
    readingsStore.clear();
    irrigationStore.clear();
    simulationStore.clear();
    importsStore.clear();

    (state.plots || []).forEach((plot) => plotsStore.put(plot));
    (state.sensorReadings || []).forEach((reading) => readingsStore.put(reading));
    (state.irrigationRecords || []).forEach((event) => irrigationStore.put(event));
    (state.simulationRuns || []).forEach((run) => simulationStore.put(run));
    (state.dataImports || []).forEach((item) => importsStore.put(item));

    return new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (error) {
    // localStorage queda como respaldo cuando IndexedDB no esté disponible.
    return null;
  }
}

async function loadOperationalSnapshotFromDatabase() {
  try {
    const state = await getFromStore(APP_STATE_STORE, "current");
    if (!state) return null;

    const [storedPlots, storedReadings, storedIrrigation, storedRuns, storedImports] = await Promise.all([
      getAllFromStore(PLOTS_STORE),
      getAllFromStore(READINGS_STORE),
      getAllFromStore(IRRIGATION_STORE),
      getAllFromStore(SIMULATION_STORE),
      getAllFromStore(IMPORTS_STORE),
    ]);

    return {
      ...state,
      plots: storedPlots && storedPlots.length ? storedPlots : state.plots || [],
      sensorReadings: storedReadings && storedReadings.length ? storedReadings : state.sensorReadings || [],
      irrigationRecords: storedIrrigation && storedIrrigation.length ? storedIrrigation : state.irrigationRecords || [],
      simulationRuns: storedRuns && storedRuns.length ? storedRuns : state.simulationRuns || [],
      dataImports: storedImports && storedImports.length ? storedImports : state.dataImports || [],
    };
  } catch (error) {
    return null;
  }
}