(function () {
  const partialSelector = "[data-html-partial]";

  const scripts = [
    { src: "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js", optional: true },

    { src: "src/js/data/catalogs.js" },
    { src: "src/js/data/generators.js" },
    { src: "src/js/data/initial-state.js" },
    { src: "src/js/data/data-repository.js" },

    { src: "src/js/model/formatters.js" },
    { src: "src/js/model/profile-accessors.js" },
    { src: "src/js/model/water-balance.js" },
    { src: "src/js/model/irrigation-index.js" },
    { src: "src/js/model/time-aggregation.js" },
    { src: "src/js/model/dashboard-summary.js" },

    { src: "src/js/charts/canvas-utils.js" },
    { src: "src/js/charts/moisture-chart.js" },
    { src: "src/js/charts/environment-chart.js" },
    { src: "src/js/charts/water-chart.js" },
    { src: "src/js/charts/irrigation-chart.js" },
    { src: "src/js/charts/statistics-chart.js" },
    { src: "src/js/charts/draw-visible-charts.js" },

    { src: "src/js/files/csv-workbook.js" },
    { src: "src/js/files/template-export.js" },
    { src: "src/js/files/report-export.js" },
    { src: "src/js/files/import-normalizers.js" },
    { src: "src/js/files/import-controller.js" },

    { src: "src/js/app/core/page-config.js" },
    { src: "src/js/app/core/dom.js" },
    { src: "src/js/app/core/runtime-state.js" },
    { src: "src/js/app/ui/notifications.js" },
    { src: "src/js/app/simulation/engine.js" },
    { src: "src/js/app/ui/filters.js" },
    { src: "src/js/app/ui/renderers.js" },
    { src: "src/js/app/features/plot-registration.js" },
    { src: "src/js/app/features/manual-simulator.js" },
    { src: "src/js/app/features/data-center.js" },
    { src: "src/js/app/main.js" },
  ];

  async function loadHtmlPartial(node) {
    const url = node.dataset.htmlPartial;
    const response = await fetch(url, { cache: "no-cache" });

    if (!response.ok) {
      throw new Error(`No se pudo cargar el módulo HTML: ${url}`);
    }

    node.outerHTML = await response.text();
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src = src;
      script.async = false;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`No se pudo cargar el script: ${src}`));

      document.body.appendChild(script);
    });
  }

  async function loadApplicationScripts() {
    for (const item of scripts) {
      try {
        await loadScript(item.src);
      } catch (error) {
        if (item.optional) {
          console.warn(error.message);
          continue;
        }

        throw error;
      }
    }
  }

  function renderBootError(error) {
    console.error(error);

    document.body.innerHTML = `
      <main class="boot-error">
        <h1>No se pudo iniciar el dashboard</h1>
        <p>El proyecto ahora carga el HTML por módulos. Para verlo correctamente, ejecútalo desde un servidor local.</p>
        <p>Desde la carpeta del proyecto puedes usar: <code>npm start</code></p>
        <pre>${String(error.message || error)}</pre>
      </main>
    `;
  }

  async function boot() {
    try {
      const partials = Array.from(document.querySelectorAll(partialSelector));

      await Promise.all(partials.map(loadHtmlPartial));
      await loadApplicationScripts();

      document.body.classList.add("app-ready");
    } catch (error) {
      renderBootError(error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();