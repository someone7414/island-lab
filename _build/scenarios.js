// Runs every scenario in scenarios.json with the real engine and writes results.json.
// Usage: node _build/scenarios.js
const fs = require("fs"), path = require("path");
const { Sim } = require(path.join(__dirname, "..", "assets", "sim.js"));
const scen = JSON.parse(fs.readFileSync(path.join(__dirname, "scenarios.json"), "utf8"));
const EV = {
  flu: s => s.release("flu", 3), covid: s => s.release("covid", 3), measles: s => s.release("measles", 3), deadly: s => s.release("deadly", 3),
  "ty-n": s => s.typhoon("north"), "ty-e": s => s.typhoon("east"), "ty-s": s => s.typhoon("south"),
  quake: s => s.quake(), chip: s => s.chipBoom(), rec: s => s.recession()
};
const SEEDS = [2027, 7, 1912];
const out = {};
for (const sc of scen) {
  out[sc.slug] = sc.runs.map(run => {
    const sums = [];
    for (const seed of SEEDS) {
      const s = new Sim({ seed });
      s.set(run.params || {});
      const ev = (run.ev || []).map(x => x.split(".")).map(([k, d]) => [k, +d]);
      for (let d = 0; d < sc.days; d++) {
        for (const [k, dd] of ev) if (dd === s.day) EV[k](s);
        for (const [dd, p] of run.at || []) if (dd === s.day) s.set(p);
        s.step();
      }
      sums.push(s.summary());
    }
    const avg = {};
    for (const k of Object.keys(sums[0])) avg[k] = sums.reduce((a, m) => a + m[k], 0) / sums.length;
    return avg;
  });
  process.stderr.write(sc.slug + " done\n");
}
fs.writeFileSync(path.join(__dirname, "results.json"), JSON.stringify(out, null, 1));
