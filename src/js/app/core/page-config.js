const pageMeta = {
  overview: {
    title: "Resumen del sistema",
    description:
      "Vista general del estado de riego, alertas, ahorro estimado, balance hídrico y muestras históricas.",
  },

  plots: {
    title: "Monitoreo por parcelas",
    description:
      "Consulta cada zona, compara estados y revisa el índice calculado con humedad calibrada, agua disponible y ETc.",
  },

  readings: {
    title: "Lecturas y muestras",
    description:
      "Visualiza humedad, temperatura, humedad ambiental, radiación, viento y estadísticas por periodo.",
  },

  irrigation: {
    title: "Riegos y ahorro de agua",
    description:
      "Revisa eventos de riego, consumo optimizado, consumo convencional y alertas operativas.",
  },

  reports: {
    title: "Reportes e importación",
    description:
      "Carga archivos Excel o CSV y descarga reportes con lecturas, estadísticas, decisiones, consumo y ahorro.",
  },

  data: {
    title: "Datos y escenarios",
    description:
      "Administra fuentes de datos, escenarios predefinidos, parcelas sorteadas, historial de pruebas y trazabilidad.",
  },

  settings: {
    title: "Configuración de la simulación",
    description:
      "Define cómo se comporta el modelo en el tiempo: lectura por hora, día, semana, mes o año; resolución base y duración de la simulación.",
  },

  help: {
    title: "Ayuda y sobre el sistema",
    description:
      "Consulta las guías de uso, el flujo recomendado, los criterios de decisión, las variables manipuladas y los conceptos técnicos del dashboard.",
  },
};

const sectionGuides = {
  overview: {
    title: "Empieza por el estado general",
    text:
      "Esta vista responde la pregunta principal: si el sistema está estable, qué parcelas requieren atención y cuánto ahorro estimado se está logrando frente a un riego fijo.",
    steps: [
      "Lee la recomendación global y el porcentaje de necesidad promedio.",
      "Revisa las alertas prioritarias para saber qué parcela mirar primero.",
      "Abre el detalle rápido o entra a Parcelas para justificar la decisión.",
    ],
  },

  plots: {
    title: "Filtra antes de interpretar",
    text:
      "Esta vista es el centro operativo. Usa los filtros para reducir la tabla y encontrar parcelas por estado, decisión, cultivo, suelo, ambiente o rango del índice de necesidad de riego.",
    steps: [
      "Filtra por Estado o Decisión para encontrar zonas críticas o recomendadas para riego.",
      "Haz clic en una tarjeta para ver los motivos del modelo.",
      "Compara humedad, agua disponible, déficit y ETc antes de aceptar la recomendación.",
    ],
  },

  readings: {
    title: "Confirma la decisión con tendencias",
    text:
      "Las lecturas muestran si la humedad está bajando, si el ambiente está acelerando la pérdida de agua y si el comportamiento coincide con la decisión del modelo.",
    steps: [
      "Selecciona una parcela en la tabla de Parcelas.",
      "Observa si la humedad baja o sube después del riego.",
      "Cambia la lectura del modelo en Configuración de la simulación para ver hora, día, semana, mes o año.",
    ],
  },

  irrigation: {
    title: "Revisa eventos y ahorro",
    text:
      "Esta vista explica qué riegos se aplicaron, qué eventos generó la simulación y cuánto consumo se evitó frente a un esquema de riego fijo.",
    steps: [
      "Consulta la bitácora para ver cuándo se regó cada parcela.",
      "Compara riego fijo contra riego optimizado.",
      "Usa los filtros para revisar el historial por parcela, fuente, decisión y periodo.",
    ],
  },

  reports: {
    title: "Exporta evidencia del análisis",
    text:
      "Esta zona sirve para cargar datos externos, descargar una plantilla o generar un reporte con parcelas, lecturas, estadísticas, historial de riego y consumo estimado.",
    steps: [
      "Descarga la plantilla si quieres simular con tus propios datos.",
      "Sube un Excel o CSV compatible.",
      "Descarga el reporte para presentar resultados y trazabilidad.",
    ],
  },

  data: {
    title: "Usa fuentes y escenarios sin perder trazabilidad",
    text:
      "Esta vista separa datos propios, importados, generados, manuales y automáticos. Así el usuario entiende de dónde salió cada comportamiento y puede comparar pruebas.",
    steps: [
      "Revisa la fuente activa para saber qué datos alimentan el panel.",
      "Aplica un escenario rápido o crea parcelas sorteadas para probar comportamientos.",
      "Consulta el historial de ejecuciones para guardar evidencia de cada prueba.",
    ],
  },

  settings: {
    title: "Configura el comportamiento temporal",
    text:
      "Aquí no se cambian perfiles de riego ni valores ambientales. Esta vista solo define cómo avanza el modelo durante la simulación y cómo se agrupan sus lecturas en el tiempo.",
    steps: [
      "Elige si el análisis se leerá por hora, día, semana, mes o año.",
      "Define la resolución base: cada 15 minutos, 30 minutos, hora, día, semana, mes o año.",
      "Selecciona la duración total de la simulación: 12 minutos, 24 minutos, horas, días, meses o año completo.",
    ],
  },

  help: {
    title: "Centro de ayuda del sistema",
    text:
      "Esta sección concentra la documentación visual del dashboard para que las pantallas principales se mantengan limpias y fáciles de usar.",
    steps: [
      "Usa el flujo recomendado si estás revisando el sistema por primera vez.",
      "Consulta las guías por módulo para saber qué revisar en cada sección.",
      "Apóyate en el glosario y en los criterios de decisión para interpretar los resultados.",
    ],
  },
};