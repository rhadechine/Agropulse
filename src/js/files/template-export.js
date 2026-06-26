function downloadTemplate() {
  const rows = [
    {
      timestamp: new Date().toISOString(),
      parcela: "Parcela Demo",
      cultivo: "Papa",
      etapa_cultivo: "media",
      tipo_suelo: "Franco",
      perfil_ambiental: "templadoEstable",
      humedad_calibrada_suelo: 42,
      capacidad_campo: 52,
      punto_marchitez: 22,
      temperatura_suelo: 23,
      temperatura_ambiente: 28,
      humedad_ambiente: 52,
      radiacion_solar: 76,
      velocidad_viento: 10,
      humedad_objetivo: 62,
      humedad_critica: 34,
      sensibilidad: 1.15,
      profundidad_raiz_cm: 45,
      coeficiente_cultivo: 1.1,
      horas_desde_ultimo_riego: 8,
      intervalo_minimo_riego: 6,
      eficiencia_riego: 0.82,
      caudal_lpm: 130,
      area_riego_m2: 420,
    },
  ];

  downloadWorkbook("plantilla_parametros_riego.xlsx", {
    lecturas_simuladas: rows,
  });
}
