let colsChart = null;
let verChart = null;

export function renderAnalyticsCharts(tables, versions) {
  const colCanvas = document.getElementById("colsPerTableChart");
  const verCanvas = document.getElementById("versionsTrendChart");
  if (typeof Chart === "undefined") return;

  if (colsChart) colsChart.destroy();
  if (verChart) verChart.destroy();

  if (colCanvas) {
    colsChart = new Chart(colCanvas, {
      type: "bar",
      data: {
        labels: tables.map((t) => t.name),
        datasets: [{
          label: "Columns",
          data: tables.map((t) => (t.columns || []).length),
          backgroundColor: "rgba(56, 189, 248, 0.7)",
          borderRadius: 4
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }

  if (verCanvas) {
    const ordered = [...(versions || [])].reverse();
    verChart = new Chart(verCanvas, {
      type: "line",
      data: {
        labels: ordered.length ? ordered.map((v) => v.label || `v${v.version_number}`) : ["v1"],
        datasets: [{
          label: "Tables in Snapshot",
          data: ordered.length ? ordered.map((v) => (v.schema_json?.tables || []).length) : [tables.length],
          borderColor: "#34d399",
          backgroundColor: "rgba(52, 211, 153, 0.18)",
          fill: true,
          tension: 0.35
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }
}
