#!/usr/bin/env python3
"""Builds the Island Lab site: lab page, scenario pages, how-it-works, privacy, sitemap.

Run:  node _build/scenarios.js && python3 _build/build.py
scenarios.js runs the real engine (assets/sim.js) and writes _build/results.json,
which this script turns into the result tables on each scenario page.
"""
import hashlib
import html
import json
import os
from datetime import date
from urllib.parse import urlencode

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, "_build")

CONFIG = {
    "site_url": "https://someone7414.github.io/island-lab/",
    "bmc_id": "oscarkuo",
    "adsense_client": "",
}
SITE_ZH, SITE_EN = "島嶼實驗室", "Island Lab"
SISTERS = [
    ("https://someone7414.github.io/taiwan-calculators/", "台灣生活計算機", "Taiwan Life Calculators"),
    ("https://someone7414.github.io/elsewhere/", "Elsewhere 世界數據", "Elsewhere world data"),
    ("https://someone7414.github.io/taiwan-admissions/", "大學落點查詢", "Admissions explorer"),
]


def Z(zh, en, tag="span", cls=""):
    c = f' class="{cls}"' if cls else ""
    return f'<{tag} lang="zh-Hant"{c}>{zh}</{tag}><{tag} lang="en"{c}>{en}</{tag}>'


# ------------------------------------------------------------------ logo from the island outline
def outline():
    src = open(os.path.join(ROOT, "assets", "sim.js"), encoding="utf-8").read()
    start = src.index("const OUTLINE = ") + len("const OUTLINE = ")
    return json.loads(src[start:src.index(";", start)])


def island_path(size=24, pad=3.2):
    pts = outline()
    kx = 0.915
    xs = [p[0] * kx for p in pts]
    ys = [p[1] for p in pts]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    s = (size - pad * 2) / max(w, h)
    ox = (size - w * s) / 2
    oy = (size - h * s) / 2
    d = []
    for i, (x, y) in enumerate(zip(xs, ys)):
        X = ox + (x - min(xs)) * s
        Y = oy + (max(ys) - y) * s
        d.append(("M" if i == 0 else "L") + f"{X:.2f} {Y:.2f}")
    return "".join(d) + "Z"


ISLAND = island_path()
LOGO = (f'<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6.5" fill="var(--jade)"/>'
        f'<path d="{ISLAND}" fill="var(--land)"/><circle cx="14.6" cy="7.4" r="1.6" fill="var(--rose)"/></svg>')
FAVICON = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6.5" fill="#0b6e69"/>'
           f'<path d="{ISLAND}" fill="#f9fbf8"/><circle cx="14.6" cy="7.4" r="1.6" fill="#cf3b60"/></svg>')

# ------------------------------------------------------------------ page shell
PAGES = []  # (path, priority) for the sitemap


def shell(path, depth, title_zh, title_en, desc_zh, desc_en, body, current="", scripts=("ui.js",), ld=None):
    root = "../" * depth
    url = CONFIG["site_url"] + path
    bmc = (f'<script data-name="BMC-Widget" data-cfasync="false" src="https://cdnjs.buymeacoffee.com/1.0.0/widget.prod.min.js" '
           f'data-id="{CONFIG["bmc_id"]}" data-description="Support Island Lab on Buy Me a Coffee" data-message="" '
           f'data-color="#0b6e69" data-position="Right" data-x_margin="18" data-y_margin="18"></script>') if CONFIG["bmc_id"] else ""
    ads = (f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={CONFIG["adsense_client"]}" crossorigin="anonymous"></script>'
           if CONFIG["adsense_client"] else "")
    nav = [("", "實驗室", "Lab"), ("scenarios/", "情境", "Scenarios"), ("how-it-works/", "原理", "How it works")]
    nav_html = "".join(
        f'<a href="{root}{p or "./"}"{" aria-current=page" if current == p else ""}>{Z(zh, en)}</a>' for p, zh, en in nav)
    js = "".join(f'<script src="{root}assets/{s}?v={VERSION}" defer></script>' for s in scripts)
    ld_html = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ""
    sisters = " · ".join(f'<a href="{u}">{Z(zh, en)}</a>' for u, zh, en in SISTERS)
    page = f"""<!doctype html>
<html lang="zh-Hant-TW" data-lang="zh">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{html.escape(title_zh)} | {SITE_ZH} {SITE_EN}</title>
<meta name="description" content="{html.escape(desc_zh)} {html.escape(desc_en)}">
<link rel="canonical" href="{url}">
<link rel="icon" href="{root}assets/icon.svg" type="image/svg+xml">
<meta name="theme-color" content="#edf1ee" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0c1514" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:title" content="{html.escape(title_zh)} | {SITE_ZH}">
<meta property="og:description" content="{html.escape(desc_zh)}">
<meta property="og:url" content="{url}">
<link rel="stylesheet" href="{root}assets/style.css?v={VERSION}">
<script>try{{var l=localStorage.getItem("il-lang");if(l)document.documentElement.dataset.lang=l;else if(!/^zh/i.test(navigator.language||""))document.documentElement.dataset.lang="en"}}catch(e){{}}</script>
{ads}{ld_html}
</head>
<body>
<header class="bar">
  <a class="brand" href="{root}./">{LOGO}<span>{Z(SITE_ZH, SITE_EN)}<small>{Z("台灣模擬器", "a Taiwan simulator")}</small></span></a>
  <nav class="nav" aria-label="{SITE_EN}">{nav_html}</nav>
  <div class="seg" data-seg="lang" role="group" aria-label="Language"><button type="button" data-v="zh" aria-pressed="true">中</button><button type="button" data-v="en" aria-pressed="false">EN</button></div>
</header>
{body}
<footer class="foot">
  <p>{Z("島嶼實驗室是一個簡化的模型，用來思考政策取捨，不是預測。", "Island Lab is a simplified model for thinking about trade-offs. It is not a forecast.")}</p>
  <p><a href="{root}how-it-works/">{Z("模型原理", "How the model works")}</a> · <a href="{root}privacy/">{Z("隱私權", "Privacy")}</a> · {sisters}</p>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="{root}assets/sim.js?v={VERSION}" defer></script>{js}
{bmc}
</body>
</html>
"""
    out = os.path.join(ROOT, path, "index.html") if not path.endswith(".html") else os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(page)
    if not path.endswith("404.html"):
        PAGES.append(path)


# ------------------------------------------------------------------ icons (lucide-style line icons)
def icon(d):
    return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>'


I_RESTART = icon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>')
I_SHARE = icon('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>')
I_UNDO = icon('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>')


def slider(name, zh, en, note_zh="", note_en=""):
    note = f'<div class="ctl-note">{Z(note_zh, note_en)}</div>' if note_zh else ""
    return f"""<div class="ctl"><div class="ctl-head"><label for="s-{name}">{Z(zh, en)}</label><output for="s-{name}"></output></div>
<div class="range"><input type="range" id="s-{name}" name="{name}"><span class="today" title="今日台灣 / Taiwan today"></span></div>{note}</div>"""


def seg(name, opts, label, cls=""):
    b = "".join(f'<button type="button" data-v="{v}" aria-pressed="{"true" if i == 0 else "false"}">{Z(zh, en)}</button>' for i, (v, zh, en) in enumerate(opts))
    return f'<div class="seg {cls}" data-seg="{name}" role="group" aria-label="{label}">{b}</div>'


# ------------------------------------------------------------------ lab page
def lab_page(results, scen):
    controls = f"""
<aside class="panel controls" id="sheet" aria-label="Controls">
  <div class="grab" role="button" aria-label="Open controls"></div>
  <div class="playbar">
    <button class="btn primary play" id="play" type="button" aria-label="Play"></button>
    <div class="clock"><b id="day" class="num">第 0 天</b><span id="date">2027年1月1日</span></div>
    {seg("speed", [("1", "1×", "1×"), ("5", "5×", "5×"), ("20", "20×", "20×")], "Speed")}
    <button class="btn icon-btn" id="restart" type="button" aria-label="Restart">{I_RESTART}</button>
  </div>
  <div class="sheet-body">
    <section class="group">
      <h2>{Z("經濟政策", "Economy")}<small>{Z("拖動滑桿，改變會立刻生效。刻度標示今天的台灣。", "Drag a slider and it applies at once. The tick marks Taiwan today.")}</small></h2>
      {slider("mw", "基本工資（月）", "Minimum wage (monthly)", "2026 年為 29,500 元，2027 年起 30,900 元", "NT$29,500 in 2026, NT$30,900 from 2027")}
      {slider("tax", "所得稅最高稅率", "Top income tax rate", "其他級距跟著同比例調整", "Lower brackets scale with it")}
      {slider("vat", "營業稅", "Sales tax (VAT)")}
      {slider("ubi", "每人每月發現金", "Cash for everyone, monthly")}
      {slider("ub", "失業給付（薪資比例）", "Jobless pay (share of wage)", "最多領 6 個月", "Paid for up to 6 months")}
    </section>
    <section class="group">
      <h2>{Z("防疫政策", "Health rules")}</h2>
      <div class="ctl"><div class="ctl-head">{Z("防疫規定", "Rules")}</div>{seg("npi", [("0", "無", "None"), ("1", "口罩", "Masks"), ("2", "社交距離", "Distancing"), ("3", "封城", "Lockdown")], "Rules", "wide")}</div>
      <div class="ctl"><div class="ctl-head">{Z("邊境", "Border")}</div>{seg("border", [("0", "開放", "Open"), ("1", "入境檢疫", "Quarantine"), ("2", "封鎖", "Closed")], "Border", "wide")}</div>
      {slider("vax", "疫苗施打速度", "Vaccination speed", "疫苗在病毒出現 90 天後才會研發完成", "A vaccine is ready 90 days after a virus appears")}
    </section>
    <section class="group">
      <h2>{Z("事件", "Events")}<small>{Z("隨時都能觸發，模擬會自動開始。", "Trigger any time. The clock starts by itself.")}</small></h2>
      <div class="events">
        <div class="event-row">{seg("virus", [("covid", "新冠型", "COVID-like"), ("flu", "流感型", "Flu-like"), ("measles", "麻疹型", "Measles-like"), ("deadly", "高致死", "Deadly")], "Virus")}<button class="btn" id="release" type="button">{Z("釋放病毒", "Release")}</button></div>
        <div class="event-row">{seg("storm", [("e", "東部", "East"), ("s", "南部", "South"), ("n", "北部", "North")], "Typhoon path")}<button class="btn" id="typhoon" type="button">{Z("颱風", "Typhoon")}</button></div>
        <div class="chips">
          <button class="btn" type="button" data-event="quake">{Z("花蓮地震", "Hualien quake")}</button>
          <button class="btn" type="button" data-event="chip">{Z("晶片大爆發", "Chip boom")}</button>
          <button class="btn" type="button" data-event="rec">{Z("全球衰退", "Global recession")}</button>
        </div>
      </div>
    </section>
    <section class="group">
      <div class="chips"><button class="btn" id="reset-policy" type="button">{I_UNDO}{Z("政策恢復現況", "Reset policies")}</button></div>
    </section>
  </div>
</aside>"""

    stage = f"""
<section class="stage">
  <div class="panel map-card">
    <canvas id="map" aria-label="台灣地圖，每一點代表約 3,900 人 / Map of Taiwan, each dot is about 3,900 people" role="img"></canvas>
    <div class="map-top">
      <div class="date-chip"><b id="map-day">第 0 天</b><span id="map-date"></span></div>
      {seg("view", [("health", "健康", "Health"), ("jobs", "工作", "Jobs"), ("income", "收入", "Income"), ("mood", "民心", "Mood")], "Map view")}
    </div>
    <div class="legend" id="legend"></div>
    <div class="tip" id="tip" aria-hidden="true"></div>
  </div>
  <div class="panel news">
    <h2>{Z("新聞快報", "News")}</h2>
    <p class="empty" id="news-empty">{Z("目前風平浪靜。試著釋放一種病毒，或把基本工資調高，再按播放。", "All quiet so far. Release a virus or raise the minimum wage, then press play.")}</p>
    <ol id="news-list"></ol>
  </div>
</section>"""

    stats = f"""
<aside class="stats" id="stats" aria-live="off">
  <div class="share-row"><button class="btn" id="share" type="button">{I_SHARE}{Z("分享這個情境", "Share this setup")}</button></div>
</aside>"""

    cards = "".join(scen_card(s, "") for s in scen)
    about = f"""
<section class="about-lab">
  <div class="card"><h2>{Z("這是什麼？", "What is this?")}</h2>
    <p lang="zh-Hant">一個在瀏覽器裡跑的虛擬台灣。6,000 個模擬居民住在 19 個縣市，有年齡、工作、薪水和存款。他們會上班、消費、生病、失業、被傳染，也會因為你的政策而開心或生氣。</p>
    <p lang="en">A virtual Taiwan that runs in your browser. 6,000 simulated residents live in 19 cities and counties, each with an age, a job, a wage and savings. They work, spend, catch viruses, lose jobs, and react to whatever rules you set.</p></div>
  <div class="card"><h2>{Z("怎麼玩？", "How to play")}</h2>
    <p lang="zh-Hant">按播放讓時間前進，再拖動左邊的政策，或丟一個事件進去。右邊的指標和地圖會即時變化。點地圖上的縣市可以看當地狀況，按「分享」可以把整個設定傳給朋友。</p>
    <p lang="en">Press play to move time forward, then drag a policy or throw in an event. The map and the numbers react as you go. Tap a city to see how it is doing, and use Share to send your exact setup to a friend.</p></div>
  <div class="card"><h2>{Z("準不準？", "Is it accurate?")}</h2>
    <p lang="zh-Hant">它是一個玩具模型：人口、工資、稅率用的是台灣的真實數字，但經濟和傳染病的規則都經過大幅簡化。拿來比較「這樣做和那樣做」很有用，拿來預測未來就不行。<a href="how-it-works/">看模型怎麼運作</a>。</p>
    <p lang="en">It is a toy model. Population, wages and tax rates use real Taiwan figures, but the economic and disease rules are heavily simplified. It is good for comparing one choice with another, not for predicting the future. <a href="how-it-works/">See how the model works</a>.</p></div>
</section>
<section class="about-lab" style="padding-top:0"><div style="grid-column:1/-1"><h2 style="font-size:1.25rem;margin:8px 0 0">{Z("先從一個情境開始", "Start from a scenario")}</h2><div class="scen-grid">{cards}</div></div></section>"""

    body = f'<main class="lab" id="lab">{controls}{stage}{stats}</main><div class="scrim" id="scrim"></div>{about}'
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": f"{SITE_ZH} {SITE_EN}", "url": CONFIG["site_url"],
          "applicationCategory": "EducationalApplication", "operatingSystem": "Any", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TWD"},
          "description": "在瀏覽器裡模擬台灣：調整基本工資、稅率、防疫政策，或丟進病毒和颱風，看 6,000 位居民如何反應。"}
    shell("", 0, "台灣經濟與疫情模擬器", "Taiwan economy and pandemic simulator",
          "在瀏覽器裡模擬台灣：調整基本工資、稅率、全民基本收入與防疫政策，或丟進病毒、颱風、地震，看 6,000 位虛擬居民如何反應。",
          "Run a virtual Taiwan in your browser: set the minimum wage, taxes and health rules, release a virus or a typhoon, and watch 6,000 residents react.",
          body, current="", ld=ld)


# ------------------------------------------------------------------ scenarios
TEXT = json.load(open(os.path.join(B, "scenario_text.json"), encoding="utf-8"))
TAGS = {"econ": ("經濟", "Economy"), "virus": ("疫情", "Outbreak"), "storm": ("天災", "Disaster")}


def lab_link(run, root):
    q = dict(run.get("params", {}))
    if run.get("ev"):
        q["ev"] = ",".join(run["ev"])
    return root + ("./?" + urlencode(q, safe=",.") if q else "./")


def scen_card(s, root):
    t = TEXT[s["slug"]]
    tz, te = TAGS[s["tag"]]
    return (f'<a class="scen" href="{root}scenarios/{s["slug"]}/"><span class="tag {s["tag"]}">{Z(tz, te)}</span>'
            f'<b>{Z(t["h1_zh"], t["h1_en"])}</b><span>{Z(t["card_zh"], t["card_en"])}</span></a>')


def fmt_people(n):
    if n < 50:
        return "0", "0"
    zh = f"{n / 1e4:,.1f} 萬" if n < 1e6 else f"{n / 1e4:,.0f} 萬"
    en = f"{n / 1e3:,.0f}k" if n < 1e6 else f"{n / 1e6:,.2f}M"
    return zh, en


def signed(v, d=1, unit=""):
    s = "+" if v > 0.05 else "−" if v < -0.05 else ""
    return f"{s}{abs(v):.{d}f}{unit}"


def result_table(s, res):
    runs = s["runs"]
    months = round(s["days"] / 30.4)
    head = "".join(f"<th>{Z(r['zh'], r['en'])}</th>" for r in runs)
    rows = []

    def row(zh, en, cells):
        rows.append(f"<tr><th>{Z(zh, en)}</th>{''.join(cells)}</tr>")

    def cell(txt_zh, txt_en=None, cls=""):
        c = f' class="{cls}"' if cls else ""
        if txt_en is None:
            return f"<td{c}>{txt_zh}</td>"
        return f"<td{c}>{Z(txt_zh, txt_en)}</td>"

    base = res[0]
    row(f"{months} 個月後失業率（最高）", f"Unemployment after {months} months (peak)",
        [cell(f"{r['unemp']:.1f}% ({r['unempMax']:.1f}%)", cls="bad" if r["unemp"] > base["unemp"] + 0.5 else "good" if r["unemp"] < base["unemp"] - 0.5 else "") for r in res])
    row("經濟產出 vs 平常（最低點）", "Output vs normal (lowest)",
        [cell(f"{signed(r['gdp'] - 100)}% ({signed(r['gdpMin'] - 100)}%)", cls="bad" if r["gdp"] < base["gdp"] - 0.8 else "good" if r["gdp"] > base["gdp"] + 0.8 else "") for r in res])
    row("上班族實質月薪", "Real take-home pay", [cell(f"NT${r['inc']:,.0f} ({signed((r['inc'] / r['inc0'] - 1) * 100)}%)") for r in res])
    row("物價", "Prices", [cell(f"{signed(r['price'])}%", cls="bad" if r["price"] > 3 else "") for r in res])
    if any(r["dead"] > 50 for r in res):
        cells = []
        for r in res:
            zh, en = fmt_people(r["dead"])
            cells.append(cell(zh, en, "bad" if r["dead"] > 1000 else ""))
        row("死亡人數", "Deaths", cells)
    cells = []
    for r in res:
        d = r["debt"]
        cells.append(cell(f"{signed(d / 1e8, 0)} 億", f"{signed(d / 1e9, 0)}bn", "bad" if d > 2e11 else ""))
    row("政府新增負債", "New government debt", cells)
    row("民心（滿分 100）", "Public mood (of 100)", [cell(f"{r['mood']:.0f}", cls="bad" if r["mood"] < base["mood"] - 3 else "") for r in res])
    row("貧富差距（吉尼）", "Inequality (Gini)", [cell(f"{r['gini']:.3f}") for r in res])
    return f'<div class="table-scroll" style="overflow-x:auto"><table class="result-table"><tr><th></th>{head}</tr>{"".join(rows)}</table></div>'


def scenario_pages(results, scen):
    for s in scen:
        t = TEXT[s["slug"]]
        root = "../../"
        res = results[s["slug"]]
        link_run = next((r for r in s["runs"] if r.get("link")), s["runs"][-1])
        others = [r for r in s["runs"] if r is not link_run and (r.get("params") or r.get("ev")) and not r.get("at")]
        sections = "".join(f"<h2>{Z(h[0], h[1])}</h2>" + Z(h[2], h[3], "p") for h in t["sections"])
        more = "".join(scen_card(x, root) for x in scen if x is not s)
        other_links = "".join(f'<a class="btn" href="{lab_link(r, root)}">{Z("打開：" + r["zh"], "Open: " + r["en"])}</a>' for r in others)
        body = f"""
<main class="prose">
  <p class="crumb"><a href="../">{Z("情境", "Scenarios")}</a> / {Z(TAGS[s["tag"]][0], TAGS[s["tag"]][1])}</p>
  <h1>{Z(t["h1_zh"], t["h1_en"])}</h1>
  {Z(t["lede_zh"], t["lede_en"], "p", "lede")}
  <div class="card">
    {result_table(s, res)}
    <p style="font-size:.84rem;color:var(--ink-3);margin:12px 0 0">{Z("用網站上同一個模型跑三次（三個亂數種子）取平均。括號內是期間的最高或最低值。", "Same engine as the lab, averaged over three runs with different random seeds. Brackets show the peak or the low point.")}</p>
  </div>
  <div class="cta"><a class="btn primary" href="{lab_link(link_run, root)}">{Z("在實驗室打開：" + link_run["zh"], "Open in the lab: " + link_run["en"])}</a>{other_links}</div>
  {sections}
  <h2>{Z("其他情境", "More scenarios")}</h2>
  <div class="scen-grid">{more}</div>
</main>"""
        ld = {"@context": "https://schema.org", "@type": "Article", "headline": t["h1_zh"], "inLanguage": ["zh-Hant", "en"],
              "description": t["desc_zh"], "dateModified": date.today().isoformat(), "author": {"@type": "Organization", "name": SITE_EN}}
        shell(f"scenarios/{s['slug']}/", 2, t["h1_zh"], t["h1_en"], t["desc_zh"], t["desc_en"], body, current="scenarios/", ld=ld)

    cards = "".join(scen_card(s, "../") for s in scen)
    body = f"""
<main class="prose" style="max-width:1080px">
  <h1>{Z("如果台灣這樣做，會怎樣？", "What if Taiwan did this?")}</h1>
  {Z("每個情境都用同一個模型跑過，附上結果比較表。看完可以直接在實驗室打開，自己改參數。", "Each scenario was run through the same model as the lab, with a results table. Open any of them in the lab and change the settings yourself.", "p", "lede")}
  <div class="scen-grid">{cards}</div>
</main>"""
    shell("scenarios/", 1, "政策情境：基本工資、全民基本收入、疫情、颱風", "Policy scenarios",
          "如果基本工資調到四萬、每人每月發一萬、新病毒來了要不要封城？用虛擬台灣模擬的結果比較。",
          "What happens if Taiwan raises the minimum wage, pays a basic income, or locks down for a new virus? Results from a simulated Taiwan.",
          body, current="scenarios/")


# ------------------------------------------------------------------ static pages
def text_page(path, depth, key, current=""):
    t = TEXT["_pages"][key]
    secs = "".join(f"<h2>{Z(h[0], h[1])}</h2>" + Z(h[2], h[3], "p") for h in t["sections"])
    body = f'<main class="prose"><h1>{Z(t["h1_zh"], t["h1_en"])}</h1>{Z(t["lede_zh"], t["lede_en"], "p", "lede")}{secs}</main>'
    shell(path, depth, t["h1_zh"], t["h1_en"], t["desc_zh"], t["desc_en"], body, current=current)


def main():
    global VERSION
    results = json.load(open(os.path.join(B, "results.json"), encoding="utf-8"))
    scen = json.load(open(os.path.join(B, "scenarios.json"), encoding="utf-8"))
    VERSION = hashlib.sha1(b"".join(open(os.path.join(ROOT, "assets", n), "rb").read() for n in ("ui.js", "sim.js", "style.css"))).hexdigest()[:8]
    with open(os.path.join(ROOT, "assets", "icon.svg"), "w", encoding="utf-8") as f:
        f.write(FAVICON)
    lab_page(results, scen)
    scenario_pages(results, scen)
    text_page("how-it-works/", 1, "how", current="how-it-works/")
    text_page("privacy/", 1, "privacy")
    body404 = f'<main class="prose"><h1>{Z("這一頁不存在", "This page does not exist")}</h1><p><a class="btn primary" href="/island-lab/">{Z("回到實驗室", "Back to the lab")}</a></p></main>'
    shell("404.html", 0, "找不到頁面", "Not found", "找不到頁面。", "Page not found.", body404.replace('href="/island-lab/"', f'href="{CONFIG["site_url"]}"'))
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        for p in PAGES:
            f.write(f"  <url><loc>{CONFIG['site_url']}{p}</loc><lastmod>{date.today().isoformat()}</lastmod></url>\n")
        f.write("</urlset>\n")
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\nSitemap: {CONFIG['site_url']}sitemap.xml\n")
    print(f"built {len(PAGES)} pages")


VERSION = "1"
if __name__ == "__main__":
    main()
