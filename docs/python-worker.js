const runtimeUrl = "https://cdn.jsdelivr.net/pyodide/v0.29.4/full/";
let calculate;

async function loadSolver() {
  importScripts(runtimeUrl + "pyodide.js");
  const runtime = await loadPyodide({ indexURL: runtimeUrl });
  const [, source] = await Promise.all([
    runtime.loadPackage("numpy"),
    fetch("./data/wave_solver.py").then(response => {
      if (!response.ok) throw new Error(`Python source: HTTP ${response.status}`);
      return response.text();
    }),
  ]);
  runtime.FS.writeFile("wave_solver.py", source);
  return runtime.runPython("from wave_solver import visualization_json\nvisualization_json");
}

self.onmessage = async ({ data: { upper, lower } }) => {
  try {
    calculate ??= await loadSolver();
    const json = calculate(upper.densityKgM3, lower.densityKgM3, upper.depthM, lower.depthM);
    self.postMessage({ packet: JSON.parse(json) });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
