function rowsToWorksheet(rows) {
  if (!window.XLSX) return null;
  return XLSX.utils.json_to_sheet(rows);
}

function downloadCsv(filename, rows) {
  if (!rows.length) return;

  const headers = Object.keys(rows[0]);

  const csvRows = [headers.join(",")].concat(
    rows.map((row) =>
      headers
        .map((header) => {
          const value = row[header] ?? "";
          const escaped = String(value).replaceAll('"', '""');
          return `"${escaped}"`;
        })
        .join(",")
    )
  );

  const blob = new Blob([csvRows.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

function downloadWorkbook(filename, sheets) {
  if (!window.XLSX) {
    const firstSheet = Object.values(sheets)[0] || [];
    downloadCsv(filename.replace(/\.xlsx$/i, ".csv"), firstSheet);
    showToast("SheetJS no cargó. Se descargó un CSV como alternativa.");
    return;
  }

  const workbook = XLSX.utils.book_new();

  Object.entries(sheets).forEach(([sheetName, rows]) => {
    const worksheet = rowsToWorksheet(rows);
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  });

  XLSX.writeFile(workbook, filename);
}
