# Island Lab 島嶼實驗室

A virtual Taiwan that runs in the browser: 6,000 simulated residents react to minimum wage, taxes, cash handouts, health rules, viruses, typhoons and export shocks.

- `assets/sim.js` – simulation engine (no DOM, also runs in Node)
- `assets/ui.js` – map, controls, charts, bottom sheet
- `assets/style.css` – "Tidepool" palette
- `_build/scenarios.json` – scenario definitions; `_build/scenarios.js` runs them with the engine
- `_build/scenario_text.json` – page copy (zh-Hant + en)
- `_build/build.py` – generates all HTML, sitemap, robots, icon

Build locally: `node _build/scenarios.js && python3 _build/build.py`. GitHub Actions does the same on every push to main and deploys to Pages.
