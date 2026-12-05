/* Island Lab interface: map, controls, charts, bottom sheet. */
(function () {
  "use strict";
  const { Sim, REGIONS, OUTLINE, DEFAULTS } = window.IslandSim;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const lang = () => document.documentElement.dataset.lang || "zh";
  const T = (zh, en) => (lang() === "zh" ? zh : en);
  const START = Date.UTC(2027, 0, 1);
  const MAX_DAY = 1095;

  // ------------------------------------------------------------ spring (Apple-style: damping ratio + response)
  function spring(from, to, velocity, opts, onUpdate, onDone) {
    const response = opts.response || 0.35, damping = opts.damping == null ? 1 : opts.damping;
    const k = Math.pow((2 * Math.PI) / response, 2), c = (4 * Math.PI * damping) / response;
    let x = from, v = velocity || 0, last = performance.now(), raf = 0, done = false;
    if (reduceMotion.matches) { onUpdate(to); onDone && onDone(); return { stop() {}, value: () => to }; }
    const tick = now => {
      let dt = Math.min(0.032, (now - last) / 1000); last = now;
      const sub = 4; dt /= sub;
      for (let i = 0; i < sub; i++) { const a = -k * (x - to) - c * v; v += a * dt; x += v * dt; }
      onUpdate(x);
      if (Math.abs(v) < 2 && Math.abs(x - to) < 0.4) { onUpdate(to); done = true; onDone && onDone(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return { stop() { cancelAnimationFrame(raf); }, value: () => x, velocity: () => v, get done() { return done; } };
  }
  const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
  const rubber = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));

  // ------------------------------------------------------------ language
  function setLang(l) {
    document.documentElement.dataset.lang = l;
    document.documentElement.lang = l === "zh" ? "zh-Hant-TW" : "en";
    try { localStorage.setItem("il-lang", l); } catch (e) {}
    $$('[data-seg="lang"] button').forEach(b => b.setAttribute("aria-pressed", b.dataset.v === l));
    $$(".seg").forEach(placeThumb);
    document.dispatchEvent(new CustomEvent("langchange"));
  }

  // ------------------------------------------------------------ segmented controls
  function placeThumb(seg) {
    const th = $(".thumb", seg), on = $('button[aria-pressed="true"]', seg);
    if (!th || !on) return;
    th.style.width = on.offsetWidth + "px";
    th.style.transform = `translateX(${on.offsetLeft}px)`;
  }
  function initSeg(seg, onPick) {
    if (!$(".thumb", seg)) { const t = document.createElement("span"); t.className = "thumb"; seg.prepend(t); }
    const th = $(".thumb", seg);
    seg.addEventListener("pointerdown", e => { const b = e.target.closest("button"); if (b) pick(b); });
    seg.addEventListener("click", e => { const b = e.target.closest("button"); if (b && e.detail === 0) pick(b); });
    function pick(b) {
      if (b.getAttribute("aria-pressed") === "true") return;
      $$("button", seg).forEach(x => x.setAttribute("aria-pressed", x === b));
      th.style.transition = reduceMotion.matches ? "none" : "transform 320ms var(--ease), width 320ms var(--ease)";
      placeThumb(seg);
      onPick && onPick(b.dataset.v);
    }
    requestAnimationFrame(() => { th.style.transition = "none"; placeThumb(seg); });
    return { set(v) { const b = $(`button[data-v="${v}"]`, seg); if (b) { $$("button", seg).forEach(x => x.setAttribute("aria-pressed", x === b)); placeThumb(seg); } }, value: () => ($('button[aria-pressed="true"]', seg) || {}).dataset?.v };
  }
  addEventListener("resize", () => $$(".seg").forEach(placeThumb));

  // press feedback on pointer-down for every button
  document.addEventListener("pointerdown", e => { const b = e.target.closest(".btn"); if (b) { b.classList.add("is-down"); const up = () => { b.classList.remove("is-down"); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); }; addEventListener("pointerup", up); addEventListener("pointercancel", up); } });

  // language toggle exists on every page
  const segLang = $('[data-seg="lang"]');
  if (segLang) initSeg(segLang, v => setLang(v));
  setLang(document.documentElement.dataset.lang || "zh");

  const labRoot = $("#lab");
  if (!labRoot) return;

  // ------------------------------------------------------------ formatting
  const fmtInt = n => Math.round(n).toLocaleString("en-US");
  function fmtPeople(n) {
    if (lang() === "zh") return n >= 1e8 ? (n / 1e8).toFixed(2) + " 億" : n >= 1e4 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + " 萬" : fmtInt(n);
    return n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + "k" : fmtInt(n);
  }
  const sign = n => (n > 0 ? "+" : n < 0 ? "−" : "");
  const pct = (n, d = 1) => sign(n) + Math.abs(n).toFixed(d) + "%";
  function fmtBudget(bn) {
    return lang() === "zh" ? sign(bn) + fmtInt(Math.abs(bn * 10)) + " 億/年" : sign(bn) + "NT$" + fmtInt(Math.abs(bn)) + "bn/yr";
  }
  function dateOf(day) {
    const d = new Date(START + day * 86400000);
    return lang() === "zh" ? `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日` : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  }
  const dayLabel = d => T(`第 ${d} 天`, `Day ${d}`);

  // ------------------------------------------------------------ state
  const SLIDERS = {
    mw: { min: 20000, max: 60000, step: 500, fmt: v => "NT$" + fmtInt(v) },
    tax: { min: 0, max: 70, step: 1, fmt: v => v + "%" },
    vat: { min: 0, max: 25, step: 1, fmt: v => v + "%" },
    ubi: { min: 0, max: 20000, step: 500, fmt: v => (v ? "NT$" + fmtInt(v) : T("無", "None")) },
    ub: { min: 0, max: 100, step: 5, fmt: v => v + "%" },
    vax: { min: 0, max: 2, step: 0.1, fmt: v => (+v ? (+v).toFixed(1) + T("%/天", "%/day") : T("不施打", "Off")) }
  };
  const EVENTS = {
    flu: s => s.release("flu", 3), covid: s => s.release("covid", 3), measles: s => s.release("measles", 3), deadly: s => s.release("deadly", 3),
    "ty-n": s => s.typhoon("north"), "ty-e": s => s.typhoon("east"), "ty-s": s => s.typhoon("south"),
    quake: s => { s.quake(); quakeAt = performance.now(); }, chip: s => s.chipBoom(), rec: s => s.recession()
  };
  let quakeAt = -1e9;

  const q = new URLSearchParams(location.search);
  const params = Object.assign({}, DEFAULTS);
  for (const k of Object.keys(DEFAULTS)) if (q.has(k) && !isNaN(+q.get(k))) params[k] = +q.get(k);
  let scheduled = (q.get("ev") || "").split(",").filter(Boolean).map(x => { const [k, d] = x.split("."); return { k, d: +d || 0 }; }).filter(e => EVENTS[e.k]);
  const seed = +q.get("seed") || 2027;
  let evLog = [];
  let sim, playing = false, speed = 5, acc = 0, lastNews = 0, dirty = true;

  function newSim() {
    sim = new Sim({ seed });
    sim.set(params);
    evLog = []; lastNews = 0; acc = 0;
    $("#news-list").innerHTML = "";
    renderNews(); updateClock(); updateStats(true); dirty = true;
    mapLayout();
  }

  function fire(k) {
    if (!EVENTS[k]) return;
    EVENTS[k](sim);
    evLog.push({ k, d: sim.day });
    renderNews(); dirty = true;
  }

  // ------------------------------------------------------------ controls
  $$(".range input").forEach(inp => {
    const k = inp.name, cfg = SLIDERS[k];
    Object.assign(inp, { min: cfg.min, max: cfg.max, step: cfg.step });
    inp.value = params[k];
    const out = $(`output[for="${inp.id}"]`);
    const tick = inp.parentElement.querySelector(".today");
    if (tick) tick.style.left = `calc(11px + (100% - 22px) * ${(DEFAULTS[k] - cfg.min) / (cfg.max - cfg.min)})`;
    const show = () => {
      inp.style.setProperty("--fill", ((inp.value - cfg.min) / (cfg.max - cfg.min)) * 100 + "%");
      out.textContent = cfg.fmt(+inp.value);
    };
    inp.addEventListener("input", () => { params[k] = +inp.value; sim.set({ [k]: +inp.value }); show(); });
    document.addEventListener("langchange", show);
    show();
  });
  const segs = {};
  $$("#lab .seg[data-seg]").forEach(seg => {
    const name = seg.dataset.seg;
    segs[name] = initSeg(seg, v => {
      if (name === "npi" || name === "border") { params[name] = +v; sim.set({ [name]: +v }); }
      if (name === "speed") speed = +v;
      if (name === "view") { view = v; drawLegend(); dirty = true; }
    });
  });
  segs.npi.set(params.npi); segs.border.set(params.border);

  const playBtn = $("#play");
  const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  function setPlaying(p) {
    playing = p && sim.day < MAX_DAY;
    playBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    playBtn.setAttribute("aria-label", playing ? T("暫停", "Pause") : T("播放", "Play"));
  }
  playBtn.addEventListener("click", () => setPlaying(!playing));
  $("#restart").addEventListener("click", () => { scheduled = []; newSim(); setPlaying(false); });
  $("#reset-policy").addEventListener("click", () => {
    Object.assign(params, DEFAULTS); sim.set(params);
    $$(".range input").forEach(inp => { inp.value = params[inp.name]; inp.dispatchEvent(new Event("input")); });
    segs.npi.set(0); segs.border.set(0);
  });
  $("#release").addEventListener("click", () => { fire(segs.virus.value()); if (!playing) setPlaying(true); });
  $("#typhoon").addEventListener("click", () => { fire("ty-" + segs.storm.value()); if (!playing) setPlaying(true); });
  $$("[data-event]").forEach(b => b.addEventListener("click", () => { fire(b.dataset.event); if (!playing) setPlaying(true); }));

  function shareUrl() {
    const u = new URL(location.href.split("?")[0]);
    for (const k of Object.keys(DEFAULTS)) if (params[k] !== DEFAULTS[k]) u.searchParams.set(k, params[k]);
    const ev = evLog.concat(scheduled).map(e => e.k + "." + e.d);
    if (ev.length) u.searchParams.set("ev", ev.join(","));
    return u.toString();
  }
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2200);
  }
  $("#share").addEventListener("click", async () => {
    const url = shareUrl();
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: document.title, text: T("看看我設計的台灣", "See the Taiwan I set up"), url }); return; } catch (e) { return; }
    }
    try { await navigator.clipboard.writeText(url); toast(T("連結已複製，貼給朋友就能重播這個情境", "Link copied. Anyone who opens it replays this setup.")); }
    catch (e) { prompt(T("複製這個連結", "Copy this link"), url); }
  });

  // ------------------------------------------------------------ map
  const cvs = $("#map"), ctx = cvs.getContext("2d");
  const tip = $("#tip");
  let view = "health", px = null, py = null, proj = null, colors = {};
  const BOUNDS = { lon0: 119.85, lon1: 122.15, lat0: 21.8, lat1: 25.4 }, KX = Math.cos((23.6 * Math.PI) / 180);

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    for (const k of ["sea", "land", "coast", "dot", "vax", "rose", "rose-soft", "jade", "jade-soft", "amber", "ink", "ink-2", "ink-3", "line", "surface"]) colors[k] = cs.getPropertyValue("--" + k).trim();
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColors(); drawLegend(); dirty = true; updateStats(true); });

  function mapLayout() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = cvs.clientWidth, h = cvs.clientHeight;
    cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
    const padT = 70, padB = 44, padX = 18;
    const gw = (BOUNDS.lon1 - BOUNDS.lon0) * KX, gh = BOUNDS.lat1 - BOUNDS.lat0;
    const s = Math.min((w - padX * 2) / gw, (h - padT - padB) / gh);
    const ox = (w - gw * s) / 2, oy = padT + (h - padT - padB - gh * s) / 2;
    proj = { s, ox, oy, dpr };
    const N = sim.N;
    px = new Float32Array(N); py = new Float32Array(N);
    for (let i = 0; i < N; i++) { const p = toPx(sim.lon[i], sim.lat[i]); px[i] = p[0]; py[i] = p[1]; }
    dirty = true;
  }
  const toPx = (lon, lat) => [proj.ox + (lon - BOUNDS.lon0) * KX * proj.s, proj.oy + (BOUNDS.lat1 - lat) * proj.s];
  const toGeo = (x, y) => [(x - proj.ox) / proj.s / KX + BOUNDS.lon0, BOUNDS.lat1 - (y - proj.oy) / proj.s];

  const LABELS = [[0, 0.02, -0.03], [3, -0.12, 0.04], [4, -0.13, 0], [7, -0.19, 0], [13, -0.17, 0], [14, -0.2, 0], [17, 0.02, 0], [15, 0.08, -0.05]];

  function colorFor(i) {
    const h = sim.h[i];
    if (view === "health") {
      if (h === 1) return 1; if (h === 2) return 2; if (h === 3) return 3;
      return sim.vac[i] ? 4 : 0;
    }
    if (view === "jobs") return sim.lf[i] ? (sim.emp[i] ? 3 : 5) : 6;
    if (view === "income") {
      const v = sim.disp[i] / (sim.P / sim.Pbase);
      return v <= 0 ? 6 : v < 25000 ? 7 : v < 40000 ? 8 : v < 60000 ? 9 : 10;
    }
    const m = sim.mood[i];
    return m < 45 ? 2 : m < 55 ? 1 : m < 65 ? 0 : m < 72 ? 11 : 3;
  }
  function palette() {
    return [colors.dot, mix(colors.rose, colors.land, 0.45), colors.rose, colors.jade, colors.vax, colors.amber, mix(colors.dot, colors.land, 0.55), mix(colors.jade, colors.land, 0.75), mix(colors.jade, colors.land, 0.5), mix(colors.jade, colors.land, 0.22), colors.jade, mix(colors.jade, colors.land, 0.5)];
  }
  function mix(a, b, t) {
    const p = c => { c = c.replace("#", ""); if (c.length === 3) c = c.replace(/./g, "$&$&"); return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); };
    const A = p(a), B = p(b);
    return "rgb(" + A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(",") + ")";
  }

  function drawMap(now) {
    const { dpr } = proj, W = cvs.width, H = cvs.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.sea; ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    OUTLINE.forEach((p, k) => { const q2 = toPx(p[0], p[1]); k ? ctx.lineTo(q2[0], q2[1]) : ctx.moveTo(q2[0], q2[1]); });
    ctx.closePath(); ctx.fillStyle = colors.land; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = colors.coast; ctx.stroke();

    const pal = palette(), N = sim.N;
    const r = Math.max(1.3, Math.min(2.6, proj.s / 95));
    const buckets = pal.map(() => []);
    for (let i = 0; i < N; i++) { if (sim.h[i] === 4) continue; buckets[colorFor(i)].push(i); }
    const order = view === "health" ? [0, 4, 3, 1, 2] : view === "jobs" ? [6, 3, 5] : view === "income" ? [6, 7, 8, 9, 10] : [0, 11, 3, 1, 2];
    for (const c of order) {
      const b = buckets[c]; if (!b.length) continue;
      const rr = view === "health" && (c === 1 || c === 2) ? r * 1.35 : view === "jobs" && c === 5 ? r * 1.25 : r;
      ctx.fillStyle = pal[c]; ctx.beginPath();
      for (const i of b) { ctx.moveTo(px[i] + rr, py[i]); ctx.arc(px[i], py[i], rr, 0, 6.2832); }
      ctx.fill();
    }
    // city labels
    ctx.font = `500 ${Math.max(10, Math.min(12, proj.s / 26))}px system-ui, -apple-system, "PingFang TC", sans-serif`;
    ctx.fillStyle = colors["ink-3"]; ctx.textAlign = "left";
    for (const [k, dx, dy] of LABELS) {
      const R = REGIONS[k], p = toPx(R[2] + dx + (dx < 0 ? -0.0 : 0.09), R[3] + dy);
      const name = lang() === "zh" ? R[0].replace(/[市縣]$/, "") : R[1].replace(" City", "").replace(" County", "");
      ctx.textAlign = dx < 0 ? "right" : "left";
      ctx.fillText(name, p[0], p[1]);
    }
    // typhoon
    const st = sim.storm;
    if (st && st.x != null) {
      const [x, y] = toPx(st.x, st.y), rad = 0.42 * proj.s, rot = reduceMotion.matches ? 0 : now / 600;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-rot);
      ctx.strokeStyle = colors.vax; ctx.lineCap = "round";
      for (let a = 0; a < 3; a++) {
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.04) { const ang = a * 2.094 + t * 3.4, rr = rad * (0.18 + t * 0.82); ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
        ctx.globalAlpha = 0.75; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.fillStyle = colors.vax; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.28); ctx.fill();
      ctx.restore();
    }
    // earthquake ring
    const qa = (now - quakeAt) / 1600;
    if (qa >= 0 && qa < 1) {
      const [x, y] = toPx(121.6, 23.95);
      ctx.strokeStyle = colors.amber; ctx.lineWidth = 2; ctx.globalAlpha = 1 - qa;
      for (const k of [0, 0.35]) { const t = qa - k; if (t > 0) { ctx.beginPath(); ctx.arc(x, y, 6 + t * proj.s * 0.6, 0, 6.28); ctx.stroke(); } }
      ctx.globalAlpha = 1;
    }
  }

  const LEGENDS = {
    health: [[0, "未感染", "Healthy"], [4, "已接種", "Vaccinated"], [1, "潛伏期", "Incubating"], [2, "感染中", "Infected"], [3, "康復", "Recovered"]],
    jobs: [[3, "有工作", "Working"], [5, "失業", "Unemployed"], [6, "學生、退休、家管", "Kids, retired, at home"]],
    income: [[7, "< 2.5 萬", "< 25k"], [8, "2.5–4 萬", "25–40k"], [9, "4–6 萬", "40–60k"], [10, "> 6 萬", "> 60k"], [6, "無收入", "No income"]],
    mood: [[2, "很差", "Miserable"], [1, "不太好", "Low"], [0, "普通", "OK"], [11, "不錯", "Good"], [3, "很好", "Great"]]
  };
  function drawLegend() {
    const pal = palette();
    $("#legend").innerHTML = LEGENDS[view].map(([c, zh, en]) => `<span><i style="background:${pal[c]}"></i>${T(zh, en)}</span>`).join("") + (view === "income" ? `<span>${T("每月可支配所得", "monthly take-home")}</span>` : "");
  }
  document.addEventListener("langchange", () => { drawLegend(); renderNews(true); updateClock(); updateStats(true); dirty = true; if (sim) setPlaying(playing); });

  // region tooltip
  function regionAt(x, y) {
    const [lon, lat] = toGeo(x, y);
    let best = -1, bd = 0.28;
    REGIONS.forEach((R, k) => { const d = Math.hypot((R[2] - lon) * KX, R[3] - lat) - R[5] * 0.4; if (d < bd) { bd = d; best = k; } });
    return best;
  }
  function showTip(x, y) {
    const k = regionAt(x, y);
    if (k < 0) { tip.classList.remove("on"); return; }
    let n = 0, inf = 0, lf = 0, un = 0, mood = 0;
    for (const i of sim.byReg[k]) { if (sim.h[i] === 4) continue; n++; if (sim.h[i] === 1 || sim.h[i] === 2) inf++; if (sim.lf[i]) { lf++; if (!sim.emp[i]) un++; } mood += sim.mood[i]; }
    const R = REGIONS[k];
    tip.innerHTML = `<b>${T(R[0], R[1])}</b>
      <div><span>${T("人口", "People")}</span><span>${fmtPeople(n * sim.scale)}</span></div>
      <div><span>${T("感染中", "Infected")}</span><span>${n ? ((inf / n) * 100).toFixed(1) : 0}%</span></div>
      <div><span>${T("失業率", "Unemployment")}</span><span>${lf ? ((un / lf) * 100).toFixed(1) : 0}%</span></div>
      <div><span>${T("民心", "Mood")}</span><span>${n ? (mood / n).toFixed(0) : "–"}</span></div>`;
    const w = cvs.clientWidth;
    tip.style.left = Math.min(x + 14, w - 186) + "px"; tip.style.top = y + 14 + "px";
    tip.classList.add("on");
  }
  cvs.addEventListener("pointermove", e => { if (e.pointerType === "mouse") showTip(e.offsetX, e.offsetY); });
  cvs.addEventListener("pointerleave", () => tip.classList.remove("on"));
  cvs.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") { showTip(e.offsetX, e.offsetY); clearTimeout(showTip.h); showTip.h = setTimeout(() => tip.classList.remove("on"), 2600); } });
  new ResizeObserver(() => { if (sim) mapLayout(); }).observe(cvs);

  // ------------------------------------------------------------ stats
  const STATS = [
    { k: "inf", zh: "感染中", en: "Infected now", fmt: v => fmtPeople(v), d: (v, h) => sim.virus ? T("醫院負載 ", "Hospitals ") + Math.round(sim.hist.hosp[sim.hist.hosp.length - 1] || 0) + "%" : T("目前沒有疫情", "No outbreak"), hue: "rose", bad: () => sim.hist.hosp[sim.hist.hosp.length - 1] > 100 },
    { k: "dead", zh: "累計死亡", en: "Deaths", fmt: v => fmtPeople(v), d: () => "", hue: "rose" },
    { k: "unemp", zh: "失業率", en: "Unemployment", fmt: v => v.toFixed(1) + "%", d: (v, h0) => vs(v - h0, "pt", true), hue: "amber" },
    { k: "gdp", zh: "經濟產出", en: "Economic output", fmt: v => pct(v - 100), d: () => T("和平常相比", "vs normal"), hue: "jade", dir: 1 },
    { k: "inc", zh: "實質月薪（上班族）", en: "Real take-home pay", fmt: v => "NT$" + fmtInt(v), d: (v, h0) => vs(((v - h0) / h0) * 100, "%", false), hue: "jade" },
    { k: "price", zh: "物價", en: "Prices", fmt: v => pct(v), d: () => T("和第 0 天相比", "vs day 0"), hue: "amber" },
    { k: "bal", zh: "政府收支", en: "Government budget", fmt: v => fmtBudget(v), d: () => T("新增負債 ", "Debt added ") + (lang() === "zh" ? fmtInt(Math.max(0, sim.debt * sim.scale) / 1e8) + " 億" : "NT$" + fmtInt(Math.max(0, sim.debt * sim.scale) / 1e9) + "bn"), hue: "jade" },
    { k: "gini", zh: "貧富差距（吉尼）", en: "Inequality (Gini)", fmt: v => v.toFixed(3), d: (v, h0) => vs((v - h0) * 100, "", true, 1), hue: "jade" },
    { k: "mood", zh: "民心指數", en: "Public mood", fmt: v => v.toFixed(0) + " / 100", d: (v, h0) => vs(v - h0, "", false, 1), hue: "jade" }
  ];
  function vs(delta, unit, upIsBad, dp = 1) {
    if (Math.abs(delta) < 0.05) return { t: T("和第 0 天差不多", "same as day 0"), c: "" };
    const bad = upIsBad ? delta > 0 : delta < 0;
    const u = unit === "pt" ? T(" 個百分點", " pts") : unit;
    return { t: sign(delta) + Math.abs(delta).toFixed(dp) + u + T(" vs 第 0 天", " vs day 0"), c: bad ? "bad" : "good" };
  }
  const statsEl = $("#stats");
  statsEl.insertAdjacentHTML("afterbegin", STATS.map(s => `<div class="panel stat" data-k="${s.k}"><div class="k">${s.zh}</div><div class="v">–</div><div class="d"></div><canvas aria-hidden="true"></canvas></div>`).join(""));
  function spark(c, arr, hue) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const n = arr.length; if (n < 2) return;
    let lo = Infinity, hi = -Infinity;
    for (const v of arr) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    const span = Math.max(n - 1, 60);
    const X = i => (i / span) * w, Y = v => h - ((v - lo) / (hi - lo)) * h;
    g.strokeStyle = colors.line; g.setLineDash([3, 3]); g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, Y(arr[0])); g.lineTo(w, Y(arr[0])); g.stroke(); g.setLineDash([]);
    g.strokeStyle = colors[hue]; g.lineWidth = 1.6; g.lineJoin = "round"; g.beginPath();
    const step = Math.max(1, Math.floor(n / w));
    for (let i = 0; i < n; i += step) { i ? g.lineTo(X(i), Y(arr[i])) : g.moveTo(X(i), Y(arr[i])); }
    g.lineTo(X(n - 1), Y(arr[n - 1])); g.stroke();
  }
  function updateStats(full) {
    if (!sim) return;
    for (const s of STATS) {
      const el = $(`[data-k="${s.k}"]`, statsEl), H = sim.hist[s.k], v = H[H.length - 1], h0 = H[0];
      if (full) $(".k", el).textContent = T(s.zh, s.en);
      $(".v", el).textContent = s.fmt(v);
      let d = s.d(v, h0); if (typeof d === "string") d = { t: d, c: s.bad && s.bad() ? "bad" : "" };
      const de = $(".d", el); de.textContent = d.t; de.className = "d " + d.c;
      spark($("canvas", el), H, s.hue);
    }
  }

  // ------------------------------------------------------------ news + clock
  function renderNews(all) {
    const ol = $("#news-list"), empty = $("#news-empty");
    if (all) { ol.innerHTML = ""; lastNews = 0; }
    for (; lastNews < sim.news.length; lastNews++) {
      const n = sim.news[lastNews];
      const li = document.createElement("li"); li.className = n.kind;
      li.innerHTML = `<time>${dayLabel(n.day)}</time><span>${T(n.zh, n.en)}</span>`;
      ol.prepend(li);
    }
    empty.hidden = sim.news.length > 0;
  }
  function updateClock() {
    $("#day").textContent = dayLabel(sim.day);
    $("#date").textContent = dateOf(sim.day);
    $("#map-day").textContent = dayLabel(sim.day);
    $("#map-date").textContent = dateOf(sim.day);
  }

  // ------------------------------------------------------------ main loop
  let last = performance.now(), lastStatDay = -1;
  function frame(now) {
    const dt = Math.min(100, now - last); last = now;
    if (playing) {
      acc += (dt / 1000) * speed;
      let n = 0;
      while (acc >= 1 && n < 6) {
        for (const e of scheduled.filter(e => e.d === sim.day)) fire(e.k);
        scheduled = scheduled.filter(e => e.d > sim.day);
        sim.step(); acc -= 1; n++; dirty = true;
        if (sim.day >= MAX_DAY) { setPlaying(false); toast(T("三年過去了。按重來再玩一次。", "Three years have passed. Press restart to play again.")); break; }
      }
      if (acc > 6) acc = 0;
    }
    if (sim.day !== lastStatDay) { lastStatDay = sim.day; updateStats(false); updateClock(); renderNews(); }
    if (dirty || sim.storm || now - quakeAt < 1700) { drawMap(now); dirty = false; }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ bottom sheet (phones)
  const sheet = $("#sheet"), scrim = $("#scrim"), body = $(".sheet-body", sheet);
  const small = matchMedia("(max-width: 760px)");
  let sheetY = 0, anim = null;
  const detents = () => { const H = sheet.offsetHeight; return [0, H - innerHeight * 0.5, H - 92]; };
  function setY(y) {
    sheetY = y; sheet.style.transform = `translateY(${y}px)`;
    const [full, half] = detents();
    const o = Math.max(0, Math.min(1, (half - y) / Math.max(1, half - full)));
    scrim.style.opacity = o; scrim.style.pointerEvents = o > 0.05 ? "auto" : "none";
  }
  function snapTo(target, v = 0) {
    anim && anim.stop();
    anim = spring(sheetY, target, v, { response: 0.32, damping: Math.abs(v) > 600 ? 0.82 : 1 }, setY);
  }
  function sheetSetup() {
    if (small.matches) { setY(detents()[2]); } else { anim && anim.stop(); sheet.style.transform = ""; scrim.style.opacity = 0; scrim.style.pointerEvents = "none"; }
  }
  small.addEventListener("change", sheetSetup);
  addEventListener("resize", () => { if (small.matches && !drag) { const d = detents(); setY(d.reduce((a, b) => (Math.abs(b - sheetY) < Math.abs(a - sheetY) ? b : a))); } });
  let drag = null;
  sheet.addEventListener("pointerdown", e => {
    if (!small.matches) return;
    const inBody = body.contains(e.target);
    if (inBody && body.scrollTop > 0) return;
    if (e.target.closest("input[type=range]")) return;
    anim && anim.stop();
    drag = { id: e.pointerId, y0: e.clientY, s0: sheetY, active: false, inBody, hist: [[e.clientY, performance.now()]] };
  });
  addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y0;
    if (!drag.active) {
      if (Math.abs(dy) < 8) return;
      const [full] = detents();
      if (drag.inBody && (dy < 0 && drag.s0 <= full + 1)) { drag = null; return; } // let the content scroll
      drag.active = true; sheet.setPointerCapture(e.pointerId);
    }
    const [full, , peek] = detents();
    let y = drag.s0 + dy;
    if (y < full) y = full - rubber(full - y, innerHeight);
    if (y > peek) y = peek + rubber(y - peek, innerHeight);
    setY(y);
    drag.hist.push([e.clientY, performance.now()]); if (drag.hist.length > 6) drag.hist.shift();
    e.preventDefault();
  }, { passive: false });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.active) {
      const h = drag.hist, a = h[0], b = h[h.length - 1];
      const v = b[1] - a[1] > 0 ? ((b[0] - a[0]) / (b[1] - a[1])) * 1000 : 0;
      const end = sheetY + project(v);
      const d = detents();
      const target = d.reduce((m, x) => (Math.abs(x - end) < Math.abs(m - end) ? x : m));
      snapTo(target, v);
      const cancel = ev => { ev.stopPropagation(); ev.preventDefault(); };
      sheet.addEventListener("click", cancel, { capture: true, once: true });
      setTimeout(() => sheet.removeEventListener("click", cancel, { capture: true }), 50);
    }
    drag = null;
  };
  addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
  scrim.addEventListener("click", () => snapTo(detents()[2]));
  $(".grab", sheet).addEventListener("click", () => { const d = detents(); snapTo(sheetY > d[1] + 5 ? d[1] : d[2]); });

  // ------------------------------------------------------------ boot
  readColors();
  newSim();
  drawLegend();
  sheetSetup();
  segs.speed.set(speed);
  setPlaying(scheduled.length > 0 || Object.keys(DEFAULTS).some(k => params[k] !== DEFAULTS[k]));
  requestAnimationFrame(frame);
})();
