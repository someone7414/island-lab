/* Island Lab simulation engine. Pure logic, no DOM, so it also runs in Node. */
(function (root) {
  "use strict";

  // Main island outline (Natural Earth 1:50m, lon/lat)
  const OUTLINE = [[121.01,22.62],[120.95,22.5],[120.9,22.38],[120.88,22.26],[120.88,22.14],[120.87,22.03],[120.84,21.92],[120.74,21.96],[120.69,22.03],[120.68,22.16],[120.61,22.31],[120.58,22.36],[120.48,22.44],[120.39,22.49],[120.32,22.55],[120.27,22.63],[120.23,22.72],[120.15,22.97],[120.12,23.04],[120.08,23.09],[120.07,23.15],[120.08,23.21],[120.12,23.3],[120.14,23.4],[120.12,23.53],[120.13,23.65],[120.16,23.71],[120.63,24.48],[120.76,24.64],[120.84,24.72],[120.9,24.81],[120.96,24.93],[121.04,25.03],[121.1,25.07],[121.37,25.16],[121.45,25.25],[121.52,25.28],[121.59,25.28],[121.64,25.23],[121.69,25.18],[121.73,25.15],[121.85,25.1],[121.91,25.06],[121.93,24.97],[121.86,24.89],[121.82,24.82],[121.81,24.75],[121.83,24.64],[121.83,24.53],[121.74,24.29],[121.64,24.13],[121.61,24.05],[121.58,23.86],[121.52,23.67],[121.48,23.42],[121.4,23.17],[121.35,23.07],[121.29,22.97],[121.16,22.78]];

  // name zh, name en, lon, lat, population (thousands), spread (deg), sector multipliers [farm, factory, build, shops, office, care]
  const REGIONS = [
    ["臺北市", "Taipei", 121.55, 25.05, 2480, 0.05, [0.05, 0.3, 0.8, 1.1, 2.0, 1.2]],
    ["新北市", "New Taipei", 121.47, 25.0, 4050, 0.11, [0.2, 0.9, 1.1, 1.1, 1.2, 0.9]],
    ["基隆市", "Keelung", 121.72, 25.11, 360, 0.04, [0.3, 0.6, 1, 1.3, 0.9, 1.1]],
    ["桃園市", "Taoyuan", 121.25, 24.95, 2330, 0.09, [0.4, 1.5, 1, 1, 0.8, 0.8]],
    ["新竹市", "Hsinchu City", 120.97, 24.8, 460, 0.035, [0.2, 1.9, 0.8, 0.8, 1.3, 0.9]],
    ["新竹縣", "Hsinchu County", 121.08, 24.76, 590, 0.07, [0.6, 1.8, 1, 0.8, 1, 0.8]],
    ["苗栗縣", "Miaoli", 120.85, 24.53, 530, 0.08, [1.5, 1.4, 1, 0.8, 0.5, 0.8]],
    ["臺中市", "Taichung", 120.68, 24.17, 2860, 0.1, [0.6, 1.3, 1.1, 1, 0.9, 0.9]],
    ["彰化縣", "Changhua", 120.5, 24.02, 1240, 0.07, [1.8, 1.4, 1, 0.9, 0.5, 0.8]],
    ["南投縣", "Nantou", 120.8, 23.88, 480, 0.1, [3, 0.8, 1.1, 1.2, 0.5, 1]],
    ["雲林縣", "Yunlin", 120.4, 23.7, 660, 0.08, [3.5, 1, 1, 0.8, 0.4, 0.9]],
    ["嘉義縣", "Chiayi County", 120.35, 23.43, 480, 0.08, [3.5, 0.9, 1, 0.8, 0.4, 1]],
    ["嘉義市", "Chiayi City", 120.45, 23.48, 260, 0.025, [0.6, 0.7, 1, 1.2, 0.8, 1.3]],
    ["臺南市", "Tainan", 120.24, 23.02, 1850, 0.09, [1.2, 1.3, 1, 0.9, 0.7, 0.9]],
    ["高雄市", "Kaohsiung", 120.33, 22.67, 2730, 0.09, [0.8, 1.2, 1.1, 1, 0.8, 1]],
    ["屏東縣", "Pingtung", 120.55, 22.6, 790, 0.1, [3, 0.7, 1, 1, 0.5, 1]],
    ["宜蘭縣", "Yilan", 121.73, 24.68, 450, 0.06, [2, 0.7, 1.1, 1.3, 0.6, 1]],
    ["花蓮縣", "Hualien", 121.55, 23.85, 315, 0.12, [2, 0.5, 1.1, 1.6, 0.5, 1.2]],
    ["臺東縣", "Taitung", 121.12, 22.85, 210, 0.12, [3, 0.4, 1.1, 1.5, 0.4, 1.3]]
  ];
  const REAL_POP = 23_400_000;

  // sectors: base employment share, median monthly productivity (NT$), demand mix [domestic, export, government]
  const SECTORS = [
    { zh: "農業", en: "Farming", share: 0.045, prod: 48000, mix: [0.85, 0.1, 0.05] },
    { zh: "製造", en: "Factories", share: 0.27, prod: 95000, mix: [0.25, 0.75, 0] },
    { zh: "營造", en: "Construction", share: 0.085, prod: 74000, mix: [0.4, 0, 0.6] },
    { zh: "商店餐飲", en: "Shops & food", share: 0.25, prod: 54000, mix: [0.9, 0.1, 0] },
    { zh: "辦公室", en: "Offices", share: 0.2, prod: 90000, mix: [0.6, 0.35, 0.05] },
    { zh: "醫療教育", en: "Care & schools", share: 0.15, prod: 74000, mix: [0.4, 0, 0.6] }
  ];
  // share of household spending going to each sector
  const SPEND_SPLIT = [0.06, 0.1, 0.04, 0.4, 0.25, 0.15];

  const VIRUSES = {
    flu: { zh: "流感型", en: "Flu-like", r0: 1.5, ifr: 0.0008 },
    covid: { zh: "新冠型", en: "COVID-like", r0: 3.0, ifr: 0.005 },
    measles: { zh: "麻疹型", en: "Measles-like", r0: 8, ifr: 0.002 },
    deadly: { zh: "高致死", en: "Deadly", r0: 2.2, ifr: 0.03 }
  };
  // contact multiplier and how open each sector is under each rule level
  const NPI = [
    { contact: 1, spend: 1, open: [1, 1, 1, 1, 1, 1] },
    { contact: 0.78, spend: 0.99, open: [1, 1, 1, 0.97, 1, 1] },
    { contact: 0.52, spend: 0.93, open: [1, 0.97, 0.92, 0.72, 0.96, 0.97] },
    { contact: 0.28, spend: 0.88, open: [0.97, 0.88, 0.72, 0.5, 0.9, 0.95] }
  ];
  const BORDER = [{ imp: 0.35, tour: 1 }, { imp: 0.05, tour: 0.5 }, { imp: 0, tour: 0.15 }];

  const DEFAULTS = { mw: 29500, tax: 40, vat: 5, ubi: 0, ub: 60, npi: 0, vax: 0, border: 0 };
  const LATENT = 3, INFECTIOUS = 7, PENSION = 18000, HOSP_BEDS_REAL = 22000;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function inside(x, y) {
    let c = false;
    for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
      const [xi, yi] = OUTLINE[i], [xj, yj] = OUTLINE[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  // monthly income tax on gross pay; bands scale with the top rate (40% today)
  function incomeTax(gross, top) {
    const t = top / 100;
    const bands = [[35000, 0], [80000, 0.125], [150000, 0.3], [250000, 0.5], [450000, 0.75], [Infinity, 1]];
    let tax = 0, prev = 0;
    for (const [lim, f] of bands) {
      if (gross > prev) tax += (Math.min(gross, lim) - prev) * f * t;
      prev = lim;
    }
    return tax;
  }

  class Sim {
    constructor(opts = {}) {
      this.N = opts.n || 6000;
      this.seed = opts.seed || 2027;
      this.p = Object.assign({}, DEFAULTS, opts.params || {});
      this.scale = REAL_POP / this.N;
      this.init();
    }

    init() {
      const N = this.N, R = rng(this.seed);
      this.R = R;
      const gauss = () => { let u = 0, v = 0; while (!u) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      this.gauss = gauss;
      this.lon = new Float32Array(N); this.lat = new Float32Array(N);
      this.reg = new Uint8Array(N); this.age = new Uint8Array(N);
      this.lf = new Uint8Array(N);           // in labour force
      this.sec = new Int8Array(N).fill(-1);  // sector (kept while unemployed)
      this.emp = new Uint8Array(N);
      this.prod = new Float32Array(N);       // monthly productivity at today's prices
      this.wage = new Float32Array(N);
      this.lastWage = new Float32Array(N);
      this.uDays = new Uint16Array(N);
      this.sav = new Float32Array(N);
      this.disp = new Float32Array(N);       // disposable income, monthly
      this.h = new Uint8Array(N);            // 0 S, 1 E, 2 I, 3 R, 4 dead
      this.ht = new Uint8Array(N);
      this.sev = new Uint8Array(N);
      this.vac = new Uint8Array(N);
      this.mood = new Float32Array(N);

      const totalPop = REGIONS.reduce((s, r) => s + r[4], 0);
      const regCum = []; let acc = 0;
      for (const r of REGIONS) { acc += r[4] / totalPop; regCum.push(acc); }
      this.byReg = REGIONS.map(() => []);
      const ageBands = [[0, 14, 0.11], [15, 24, 0.095], [25, 44, 0.28], [45, 64, 0.3], [65, 95, 0.215]];
      const lfp = a => a < 15 ? 0 : a < 20 ? 0.08 : a < 25 ? 0.55 : a < 55 ? 0.88 : a < 65 ? 0.58 : a < 70 ? 0.15 : 0;

      for (let i = 0; i < N; i++) {
        let u = R(), r = 0;
        while (u > regCum[r]) r++;
        const reg = REGIONS[r];
        let x = reg[2], y = reg[3];
        for (let k = 0; k < 40; k++) {
          const tx = reg[2] + gauss() * reg[5], ty = reg[3] + gauss() * reg[5] * 1.15;
          if (inside(tx, ty)) { x = tx; y = ty; break; }
        }
        this.lon[i] = x; this.lat[i] = y; this.reg[i] = r; this.byReg[r].push(i);
        u = R(); let b = 0, ca = 0;
        for (; b < ageBands.length; b++) { ca += ageBands[b][2]; if (u <= ca) break; }
        const band = ageBands[Math.min(b, 4)];
        const age = band[0] + Math.floor(R() * (band[1] - band[0] + 1));
        this.age[i] = age;
        if (R() < lfp(age)) {
          this.lf[i] = 1;
          const w = SECTORS.map((s, k) => s.share * reg[6][k]);
          const ws = w.reduce((a2, b2) => a2 + b2, 0);
          let v = R() * ws, s = 0;
          while (v > w[s]) { v -= w[s]; s++; }
          this.sec[i] = s;
          const bonus = (r === 0 || r === 4) ? 1.12 : 1;
          this.prod[i] = Math.max(34000, SECTORS[s].prod * bonus * Math.exp(gauss() * 0.38));
          this.emp[i] = R() > 0.027 ? 1 : 0;
          if (!this.emp[i]) this.uDays[i] = Math.floor(R() * 120);
        }
        this.mood[i] = 62;
      }
      this.W = SECTORS.map(() => 1);              // sector wage index
      this.cap = REGIONS.map(() => SECTORS.map(() => 1)); // damage factor by region x sector
      this.P = 1;
      for (let i = 0; i < N; i++) {
        if (this.lf[i]) {
          this.wage[i] = this.payFor(i);
          this.lastWage[i] = this.wage[i];
        }
        const base = this.lf[i] ? this.wage[i] : this.age[i] >= 65 ? PENSION : 8000;
        this.sav[i] = base * Math.exp(Math.log(this.age[i] >= 65 ? 30 : 6) + gauss() * 0.8);
      }

      this.day = 0;
      this.X = 1;          // export demand index
      this.shocks = [];    // {kind, t0, ...}
      this.gExtra = 0;     // extra government building, NT$/day per agent units
      this.virus = null; this.virusDay = -1;
      this.storm = null;
      this.news = [];
      this.flags = {};
      this.debt = 0;
      this.deaths = 0;
      this.hist = { inf: [], dead: [], unemp: [], gdp: [], inc: [], gini: [], bal: [], price: [], mood: [], hosp: [] };

      // calibrate baseline demand, let the economy settle, then start the clock
      this.stepEconomy(true);
      for (let k = 0; k < 90; k++) this.stepEconomy(false);
      this.otherRev -= this.balDay / this.P;
      this.gdp0 = this.gdpNow; this.Pbase = this.P; this.debt = 0;
      this.medDisp0 = this.adultIncomes().med;
      for (const k in this.hist) this.hist[k].length = 0;
      this.news.length = 0; this.flags = {};
      this.record(true);
    }

    payFor(i) {
      const s = this.sec[i];
      return Math.max(this.p.mw, 0.6 * this.prod[i] * this.W[s]);
    }

    set(params) { Object.assign(this.p, params); }

    say(zh, en, kind) { this.news.push({ day: this.day, zh, en, kind: kind || "info" }); }

    // ------------------------------------------------------------------ events
    release(kind, regionIdx) {
      const v = VIRUSES[kind]; if (!v) return;
      this.virus = Object.assign({ key: kind }, v); this.virusDay = this.day;
      this.flags.vaccineReady = false; this.flags.hospFull = false; this.flags.firstDeath = false;
      const r = regionIdx != null ? regionIdx : 0;
      const pool = this.byReg[r];
      let seeded = 0;
      for (let k = 0; k < 200 && seeded < 6; k++) {
        const i = pool[Math.floor(this.R() * pool.length)];
        if (this.h[i] === 0) { this.h[i] = 1; this.ht[i] = 0; seeded++; }
      }
      this.say(`${REGIONS[r][0]}出現新病毒（${v.zh}，R0 約 ${v.r0}）。`, `A new ${v.en.toLowerCase()} virus appears in ${REGIONS[r][1]} (R0 about ${v.r0}).`, "virus");
    }

    typhoon(path) {
      const paths = {
        east: [[123.2, 23.2], [121.6, 23.9], [120.3, 24.5], [119.2, 25.0]],
        south: [[122.6, 21.6], [120.9, 22.4], [119.9, 23.2], [119.0, 24.0]],
        north: [[123.0, 24.2], [121.7, 25.0], [120.8, 25.5], [119.8, 26.0]]
      };
      const pts = paths[path] || paths.east;
      this.storm = { pts, t0: this.day, len: 3, path, hit: {} };
      const name = { east: ["東部", "the east coast"], south: ["南部", "the south"], north: ["北部", "the north"] }[path] || ["東部", "the east coast"];
      this.say(`強烈颱風逼近，預計從${name[0]}登陸。`, `A strong typhoon is heading for ${name[1]}.`, "storm");
    }

    quake() {
      this.rebuild(this.damage(121.6, 23.95, 0.55, 1.0));
      this.say("花蓮外海規模 7.2 地震，東部道路與工廠受損。", "A magnitude 7.2 earthquake off Hualien damages roads and plants in the east.", "storm");
    }

    chipBoom() {
      this.shocks.push({ kind: "x", t0: this.day, amp: 0.22, decay: 0.0025 });
      this.say("全球 AI 晶片訂單暴增，出口接單創新高。", "Global AI chip orders surge and export orders hit a record.", "econ");
    }

    recession() {
      this.shocks.push({ kind: "x", t0: this.day, amp: -0.2, hold: 240, decay: 0.006 });
      this.say("全球景氣衰退，海外訂單大幅減少。", "A global recession hits and overseas orders dry up.", "econ");
    }

    // rebuilding: extra government construction spending over a few months
    rebuild(hurt) {
      if (hurt > 0) this.shocks.push({ kind: "g", t0: this.day, amp: Math.min(0.2, hurt / 15000), decay: 0.015 });
    }

    damage(lon, lat, rad, strength) {
      let hurt = 0;
      REGIONS.forEach((r, k) => {
        const d = Math.hypot((r[2] - lon) * 0.92, r[3] - lat);
        if (d > rad * 1.6) return;
        const f = strength * Math.max(0, 1 - d / (rad * 1.6));
        const c = this.cap[k];
        const hitF = [0.85, 0.3, 0.45, 0.5, 0.2, 0.15];
        for (let s = 0; s < 6; s++) c[s] = Math.min(c[s], 1 - hitF[s] * f);
        for (const i of this.byReg[k]) this.sav[i] -= 9000 * f * (0.5 + this.R());
        hurt += r[4] * f;
      });
      return hurt;
    }

    // ------------------------------------------------------------------ step
    step() {
      this.day++;
      this.stepStorm();
      this.stepHealth();
      this.stepEconomy(false);
      this.record();
    }

    stepStorm() {
      const st = this.storm; if (!st) return;
      const t = (this.day - st.t0) / st.len;
      if (t > 1.3) { this.rebuild(st.hurt || 0); this.storm = null; return; }
      const pos = this.stormPos(Math.min(1, t));
      st.x = pos[0]; st.y = pos[1];
      if (t <= 1) {
        const hurt = this.damage(pos[0], pos[1], 0.45, 0.8);
        st.hurt = (st.hurt || 0) + hurt;
        if (hurt > 300 && !st.landed) { st.landed = true; this.say("颱風登陸，農作物與道路受創，部分地區停班停課。", "The typhoon makes landfall. Crops and roads are damaged and some areas close offices and schools.", "storm"); }
      }
    }

    stormPos(t) {
      const pts = this.storm.pts, n = pts.length - 1;
      const f = Math.min(n - 1e-6, t * n), k = Math.floor(f), u = f - k;
      return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u];
    }

    stepHealth() {
      const N = this.N, R = this.R, v = this.virus, p = this.p;
      if (!v) return;
      const npi = NPI[p.npi];
      const beta = (v.r0 / INFECTIOUS) * npi.contact;
      const newInf = [];
      const pois = lam => { let L = Math.exp(-lam), k = 0, q = 1; do { k++; q *= R(); } while (q > L); return k - 1; };
      for (let i = 0; i < N; i++) {
        if (this.h[i] !== 2) continue;
        const n = pois(beta * (this.sev[i] ? 0.3 : 1));
        for (let c = 0; c < n; c++) {
          let j;
          if (R() < 0.72) { const pool = this.byReg[this.reg[i]]; j = pool[Math.floor(R() * pool.length)]; }
          else j = Math.floor(R() * N);
          if (this.h[j] === 0 && R() > (this.vac[j] ? 0.6 : 0)) newInf.push(j);
        }
      }
      // imported cases
      if (R() < BORDER[p.border].imp) { const j = Math.floor(R() * N); if (this.h[j] === 0) newInf.push(j); }

      const ageF = a => (a < 20 ? 0.05 : a < 50 ? 0.3 : a < 65 ? 1.6 : 6) / 1.78;
      let sevNow = 0;
      for (let i = 0; i < N; i++) if (this.h[i] === 2 && this.sev[i]) sevNow++;
      const beds = HOSP_BEDS_REAL / this.scale;
      const overload = sevNow > beds ? 2.5 : 1;
      for (let i = 0; i < N; i++) {
        const st = this.h[i];
        if (st === 1) {
          if (++this.ht[i] >= LATENT) {
            this.h[i] = 2; this.ht[i] = 0;
            const sevP = Math.min(0.9, 4 * v.ifr * ageF(this.age[i]) * (this.vac[i] ? 0.2 : 1));
            this.sev[i] = R() < sevP ? 1 : 0;
          }
        } else if (st === 2) {
          if (R() < 1 / INFECTIOUS) {
            const dieP = this.sev[i] ? 0.25 * overload : 0;
            if (R() < dieP) {
              this.h[i] = 4; this.deaths++;
              this.emp[i] = 0; this.lf[i] = 0;
              if (!this.flags.firstDeath) { this.flags.firstDeath = true; this.say("出現第一起死亡病例。", "The first death is reported.", "virus"); }
            } else { this.h[i] = 3; this.ht[i] = 0; }
            this.sev[i] = 0;
          }
        } else if (st === 3) {
          if (R() < 1 / 300) this.h[i] = 0;
        }
      }
      for (const j of newInf) if (this.h[j] === 0) { this.h[j] = 1; this.ht[j] = 0; }

      // vaccines become available 90 days after the virus appears
      if (this.day - this.virusDay >= 90) {
        if (!this.flags.vaccineReady) { this.flags.vaccineReady = true; this.say("疫苗上市，可以開始施打。", "A vaccine is approved and ready to roll out.", "virus"); }
        if (p.vax > 0) {
          let n = Math.round(N * p.vax / 100), tries = 0;
          while (n > 0 && tries < N * 3) {
            tries++;
            const i = Math.floor(R() * N);
            if (this.vac[i] || this.h[i] === 4) continue;
            if (this.age[i] < 65 && R() < 0.6 && tries < N) continue; // elderly first
            this.vac[i] = 1; n--;
          }
        }
      }
      this.sevNow = sevNow; this.beds = beds;
      if (sevNow > beds && !this.flags.hospFull) { this.flags.hospFull = true; this.say("醫院病床滿載，重症死亡率上升。", "Hospitals are full, so more severe cases die.", "virus"); }
      if (sevNow < beds * 0.6) this.flags.hospFull = false;
    }

    stepEconomy(calibrate) {
      const N = this.N, p = this.p, R = this.R;
      const npi = NPI[p.npi], border = BORDER[p.border];
      const vat = p.vat / 100;

      // export and government indices from shocks
      let X = 1, G = 1;
      this.shocks = this.shocks.filter(s => {
        const age = this.day - s.t0;
        const held = s.hold && age < s.hold;
        const amp = held ? s.amp : s.amp * Math.exp(-(age - (s.hold || 0)) * s.decay);
        if (Math.abs(amp) < 0.002 && age > 5) return false;
        if (s.kind === "x") X += amp; else G += amp;
        return true;
      });
      this.X = X; this.G = G;
      // damaged capacity slowly recovers
      for (const c of this.cap) for (let s = 0; s < 6; s++) c[s] += (1 - c[s]) * 0.035;

      // incomes and spending
      let spend = 0, taxRev = 0, transfers = 0;
      for (let i = 0; i < N; i++) {
        if (this.h[i] === 4) { this.disp[i] = 0; continue; }
        let gross = 0;
        if (this.emp[i]) { this.wage[i] = this.payFor(i); gross = this.wage[i]; this.lastWage[i] = gross; this.uDays[i] = 0; }
        else if (this.lf[i]) {
          this.uDays[i] = Math.min(65000, this.uDays[i] + 1);
          if (this.uDays[i] <= 180) { gross = Math.min(this.lastWage[i], 45800) * p.ub / 100; transfers += gross / 30; }
        } else if (this.age[i] >= 65) { gross = PENSION; transfers += PENSION / 30; }
        const tax = incomeTax(gross, p.tax);
        taxRev += tax / 30;
        const disp = gross - tax + p.ubi;
        transfers += p.ubi / 30;
        this.disp[i] = disp;
        const day = disp / 30;
        // people with no income of their own are fed by their household's spending
        const floor = (this.lf[i] || this.age[i] >= 65) ? 260 * this.P : 0;
        const mpc = day < 1000 ? 0.88 : day < 2500 ? 0.7 : 0.5;
        let s = day >= floor ? floor + mpc * (day - floor) : (this.sav[i] > 0 ? floor : Math.max(day, floor * 0.6));
        s *= npi.spend;
        this.sav[i] += day - s;
        spend += s;
      }
      const realC = spend / (this.P * (1 + vat));
      const vatRev = spend * vat / (1 + vat);

      // capacity per sector (staffed = incl. sick; present = people at work)
      const staffed = [0, 0, 0, 0, 0, 0], present = [0, 0, 0, 0, 0, 0], wageBill = [0, 0, 0, 0, 0, 0], heads = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < N; i++) {
        if (!this.emp[i]) continue;
        const s = this.sec[i], c = this.cap[this.reg[i]][s];
        const q = this.prod[i] / 30;
        staffed[s] += q; heads[s]++;
        if (this.h[i] !== 2) present[s] += q * c * npi.open[s];
        wageBill[s] += this.wage[i] / 30;
      }
      if (calibrate) {
        this.D0 = staffed.slice(); this.C0 = realC; this.ULC0 = wageBill.reduce((a, b) => a + b) / staffed.reduce((a, b) => a + b);
        this.spend0 = spend;
        // other revenue (corporate tax etc.) set so the budget starts balanced
        this.gov0 = this.D0.reduce((a, d, s) => a + d * SECTORS[s].mix[2], 0) * 0.35;
        this.otherRev = transfers + this.gov0 - taxRev - vatRev;
        this.gdp0 = staffed.reduce((a, b) => a + b);
        const meds = this.adultIncomes(); this.medInc0 = meds.med;
        this.medDisp0 = meds.med;
        return;
      }
      const Cidx = realC / this.C0;
      // costlier labour makes exports less competitive
      const comp = Math.pow((this.ulc || this.ULC0) / this.ULC0, -0.8);
      const demand = SECTORS.map((sec, s) => {
        const m = sec.mix;
        let dom = m[0] * Cidx * (s === 3 ? npi.open[3] * 0.9 + 0.1 : 1);
        if (s === 4) dom *= 1 + (1 - npi.open[3]) * 0.12; // some spending moves online
        let ex = m[1] * (s === 1 || s === 4 ? X * comp : 1);
        if (s === 3) ex = m[1] * border.tour;
        if (s === 0 && X < 1) ex *= X;
        const gov = m[2] * (s === 2 ? G : 1);
        return this.D0[s] * (dom + ex + gov);
      });

      // labour market: hire when demand beats capacity, shed when it falls short
      const util = demand.map((d, s) => d / Math.max(1, staffed[s]));
      this.util = util;
      const unemployed = [];
      for (let i = 0; i < N; i++) if (this.lf[i] && !this.emp[i] && this.h[i] !== 4) unemployed.push(i);
      for (let s = 0; s < 6; s++) {
        const avgQ = staffed[s] / Math.max(1, heads[s]);
        if (util[s] > 1.003) {
          let need = (demand[s] - staffed[s] * 1.001) / avgQ * 0.2;
          let tries = 0;
          while (need > 0 && unemployed.length && tries < 200) {
            tries++;
            if (need < 1 && R() > need) break;
            const k = Math.floor(R() * unemployed.length), i = unemployed[k];
            if (this.uDays[i] < 10) continue;
            // switching sector costs some productivity
            const same = this.sec[i] === s;
            if (!same && R() < 0.5) continue;
            const prod = same ? this.prod[i] : Math.max(34000, this.prod[i] * SECTORS[s].prod / SECTORS[this.sec[i]].prod);
            if (Math.max(p.mw, 0.6 * prod * this.W[s]) > 1.02 * prod * this.W[s] && R() > 0.2) continue;
            this.sec[i] = s; this.prod[i] = prod; this.emp[i] = 1;
            unemployed[k] = unemployed[unemployed.length - 1]; unemployed.pop();
            need -= 1;
          }
        } else if (util[s] < 0.99) {
          let cut = (staffed[s] * 0.996 - demand[s]) / avgQ * 0.05;
          let tries = 0;
          while (cut > 0 && tries < 400) {
            tries++;
            if (cut < 1 && R() > cut) break;
            const i = Math.floor(R() * N);
            if (!this.emp[i] || this.sec[i] !== s) continue;
            // the least profitable jobs go first
            const ratio = this.wage[i] / (this.prod[i] * this.W[s]);
            if (R() > Math.min(1, ratio * 1.4)) continue;
            this.emp[i] = 0; cut -= 1;
          }
        }
        // wages drift with how tight the sector is, and with prices
        const tight = util[s] > 1.02 ? util[s] - 1.02 : util[s] < 0.97 ? util[s] - 0.97 : 0;
        this.W[s] *= 1 + 0.0003 * Math.max(-1, Math.min(1, tight * 10)) + (this.infl || 0) * 0.5;
      }
      // natural churn and jobs that cost more than they earn
      for (let i = 0; i < N; i++) {
        if (!this.emp[i]) continue;
        if (R() < 0.0006) { this.emp[i] = 0; continue; }
        const ratio = this.wage[i] / (this.prod[i] * this.W[this.sec[i]]);
        if (ratio > 0.95 && R() < 0.0012 * Math.min(1, (ratio - 0.95) / 0.3)) this.emp[i] = 0;
      }
      // retire very long-term unemployed from the count after 2 years
      for (const i of unemployed) if (this.uDays[i] > 730 && R() < 0.002) this.lf[i] = 0;

      // output and prices
      let gdp = 0;
      for (let s = 0; s < 6; s++) gdp += Math.min(demand[s], present[s]);
      this.gdpNow = gdp;
      const aggUtil = demand.reduce((a, b) => a + b) / Math.max(1, staffed.reduce((a, b) => a + b));
      const ulc = wageBill.reduce((a, b) => a + b) / Math.max(1, staffed.reduce((a, b) => a + b));
      this.ulc = ulc;
      const target = (0.45 + 0.55 * ulc / this.ULC0) * (1 + 0.6 * Math.max(-0.08, Math.min(0.25, aggUtil - 1))) * (1 + vat) / 1.05;
      const P1 = this.P + (target - this.P) * 0.012;
      this.infl = P1 / this.P - 1; this.P = P1;

      // government
      const govSpend = this.gov0 * (G * 0.4 + 0.6) * this.P;
      const otherRev = this.otherRev * (gdp / this.gdp0) * this.P;
      const bal = taxRev + vatRev + otherRev - transfers - govSpend;
      this.balDay = bal; this.debt -= bal;
    }

    adultIncomes() {
      const v = [];
      for (let i = 0; i < this.N; i++) if (this.age[i] >= 20 && this.h[i] !== 4) v.push(this.disp[i]);
      v.sort((a, b) => a - b);
      let ws = 0, wn = 0;
      for (let i = 0; i < this.N; i++) if (this.emp[i] && this.h[i] !== 4) { ws += this.disp[i]; wn++; }
      let cum = 0, tot = 0;
      for (let k = 0; k < v.length; k++) { tot += v[k]; cum += v[k] * (k + 1); }
      const n = v.length;
      const gini = tot > 0 ? (2 * cum) / (n * tot) - (n + 1) / n : 0;
      return { med: v[Math.floor(n / 2)], pay: wn ? ws / wn : 0, gini };
    }

    record(first) {
      const N = this.N, H = this.hist, sc = this.scale;
      let inf = 0, lf = 0, un = 0, moodSum = 0, alive = 0;
      const inc = this.adultIncomes();
      const fear = Math.min(14, 0);
      let act = 0;
      for (let i = 0; i < N; i++) if (this.h[i] === 1 || this.h[i] === 2) act++;
      const scare = Math.min(16, act / N * 260);
      const npi = this.p.npi;
      for (let i = 0; i < N; i++) {
        const h = this.h[i];
        if (h === 4) continue;
        alive++;
        if (h === 1 || h === 2) inf++;
        if (this.lf[i]) { lf++; if (!this.emp[i]) un++; }
        let m = 64 + 9 * Math.log(Math.max(0.2, this.disp[i] / (this.P / this.Pbase) / Math.max(1, this.medDisp0)));
        if (this.age[i] < 20) m = 66;
        if (this.lf[i] && !this.emp[i]) m -= 16;
        if (h === 2) m -= 10;
        if (this.sav[i] < 0) m -= 8;
        m -= npi * 5 + scare + fear;
        m -= Math.max(0, (this.P / this.Pbase - 1) * 120);
        this.mood[i] = Math.max(0, Math.min(100, m));
        moodSum += this.mood[i];
      }
      const gdpIdx = first ? 100 : this.gdpNow / this.gdp0 * 100;
      H.inf.push(inf * sc);
      H.dead.push(this.deaths * sc);
      H.unemp.push(lf ? un / lf * 100 : 0);
      H.gdp.push(gdpIdx);
      H.inc.push(inc.pay / (this.P / this.Pbase));
      H.gini.push(inc.gini);
      H.bal.push(first ? 0 : this.balDay * 365 * sc / 1e9);
      H.price.push((this.P / this.Pbase - 1) * 100);
      H.mood.push(moodSum / Math.max(1, alive));
      H.hosp.push(this.beds ? this.sevNow / this.beds * 100 : 0);
      if (!first) this.headlines();
    }

    headlines() {
      const H = this.hist, f = this.flags, n = H.unemp.length - 1;
      const u = H.unemp[n], g = H.gdp[n], pr = H.price[n];
      const once = (key, cond, zh, en, kind) => { if (cond && !f[key]) { f[key] = true; this.say(zh, en, kind); } };
      once("u5", u > 5, "失業率突破 5%。", "Unemployment passes 5%.", "econ");
      once("u8", u > 8, "失業率突破 8%，創下歷史新高。", "Unemployment passes 8%, a record high.", "econ");
      once("rec", n > 30 && g < 97, "經濟產出比平常少 3%，進入衰退。", "Output is 3% below normal: a recession.", "econ");
      once("boom", n > 30 && g > 103, "經濟產出比平常多 3%，景氣過熱。", "Output is 3% above normal: a boom.", "econ");
      once("p3", pr > 3, "物價比年初上漲 3%。", "Prices are up 3% since the start.", "econ");
      once("p8", pr > 8, "物價比年初上漲 8%，民怨四起。", "Prices are up 8% and people are angry.", "econ");
      once("debt", this.debt * this.scale > 1e12, "政府新增負債超過 1 兆元。", "New government debt passes NT$1 trillion.", "econ");
      if (this.virus) {
        const inf = H.inf[n], prev = H.inf[Math.max(0, n - 7)];
        once("k100", inf > 100000, "同時感染人數超過 10 萬人。", "More than 100,000 people are infected at once.", "virus");
        once("k1m", inf > 1000000, "同時感染人數超過 100 萬人。", "More than a million people are infected at once.", "virus");
        once("peak", f.k100 && inf < prev * 0.8 && n > 20, "疫情高峰已過，感染人數開始下降。", "The outbreak has peaked and cases are falling.", "virus");
        if (inf === 0 && n - this.virusDay > 20 && !f.over) { f.over = true; this.say("最後一位患者康復，疫情結束。", "The last patient recovers. The outbreak is over.", "virus"); }
      }
    }

    // summary used by scenario pages and the share card
    summary() {
      const H = this.hist, n = H.unemp.length - 1;
      const maxOf = a => a.reduce((m, v) => Math.max(m, v), -Infinity);
      const minOf = a => a.reduce((m, v) => Math.min(m, v), Infinity);
      return {
        days: n, unemp0: H.unemp[0], unemp: H.unemp[n], unempMax: maxOf(H.unemp),
        gdp: H.gdp[n], gdpMin: minOf(H.gdp.slice(1)), gdpMax: maxOf(H.gdp.slice(1)),
        inc0: H.inc[0], inc: H.inc[n], gini0: H.gini[0], gini: H.gini[n], price: H.price[n],
        mood0: H.mood[0], mood: H.mood[n], dead: H.dead[n], infMax: maxOf(H.inf), bal: H.bal[n], debt: this.debt * this.scale
      };
    }
  }

  const api = { Sim, REGIONS, SECTORS, VIRUSES, OUTLINE, DEFAULTS, incomeTax };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IslandSim = api;
})(typeof self !== "undefined" ? self : this);
