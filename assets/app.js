// Suivi des visites avec GoatCounter.
const gc = document.createElement("script");
gc.async = true;
gc.src = "//gc.zgo.at/count.js";
gc.dataset.goatcounter = "https://defi100k.goatcounter.com/count";
document.head.appendChild(gc);

// Configuration des sources et état partagé.
const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWdAI__gURXK_zzpfCiykf-4dftQsoHwT5uL1g0xfccG33nVnAC5qlQiz763UiYcI0zYDawpO28Uai/pub?gid=442276529&single=true&output=csv";
const NEWS_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWdAI__gURXK_zzpfCiykf-4dftQsoHwT5uL1g0xfccG33nVnAC5qlQiz763UiYcI0zYDawpO28Uai/pub?gid=1212762042&single=true&output=csv";
const RECRUITS_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWdAI__gURXK_zzpfCiykf-4dftQsoHwT5uL1g0xfccG33nVnAC5qlQiz763UiYcI0zYDawpO28Uai/pub?gid=53965282&single=true&output=csv";
const OBJECTIF = 100000;

const i18n = window.BrolalaI18n;
let language = i18n.current;
const locale = i18n.locale;
const t = i18n.t;

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString(locale());
const esc = s => s.replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num = x => Number(String(x || "").replace(/\s/g, "").replace(",", "."));
const dayKey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const shortDate = d => d.toLocaleDateString(locale(), {day: "2-digit", month: "2-digit", year: "numeric"});
let chartData = null;
let newsLoaded = false, newsLoading = false;
let recruitsLoaded = false, recruitsLoading = false;
const RANK_PAGE_SIZE = 50;
const rankPages = {drinks: 1, recruits: 1};
const rankSearchQueries = {drinks: "", recruits: ""};
let currentData = [];
let currentNews = [];
let recruitmentRank = null;
let drinksRank = [];
let drinksMovement = null;

function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function parseDate(s) {
  const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0));
  const d = new Date(s); return isNaN(d) ? null : d;
}

function parseNewsDate(s) {
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) {
    const d = new Date(s);
    return isNaN(d) ? null : d;
  }
  const d = new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? d : null;
}

async function loadNews() {
  const status = $("newsStatus"), list = $("newsList");
  if (!status || !list || newsLoaded || newsLoading) return;
  status.removeAttribute("data-i18n");
  if (NEWS_CSV_URL.startsWith("COLLE")) {
    status.textContent = t("newsConfigError");
    return;
  }

  newsLoading = true;
  status.textContent = t("loadingNews");
  try {
    const res = await fetch(NEWS_CSV_URL + (NEWS_CSV_URL.includes("?") ? "&" : "?") + "t=" + Date.now());
    if (!res.ok) throw new Error("HTTP " + res.status);
    const rows = parseCSV(await res.text()).slice(1);
    if (!rows.length) {
      status.textContent = t("noNews");
      newsLoaded = true;
      return;
    }
    const news = rows
      .map(r => ({d: parseNewsDate((r[0] || "").trim()), title: (r[1] || "").trim(), text: (r[2] || "").trim()}))
      .filter(x => x.d && x.title && x.text)
      .sort((a, b) => b.d - a.d)
      .slice(0, 2);
    if (!news.length) throw new Error(t("newsNoUsable"));
    currentNews = news;
    renderNews();
    status.textContent = "";
    newsLoaded = true;
  } catch (e) {
    status.textContent = t("newsError") + " : " + e.message + ".";
  } finally {
    newsLoading = false;
  }

}

function renderNews() {
  const list = $("newsList");
  if (!list || !currentNews.length) return;
  list.innerHTML = currentNews.map(x =>
    `<article class="news-item"><time datetime="${x.d.toISOString()}">${x.d.toLocaleDateString(locale())}</time><div><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></div></article>`
  ).join("");
  $("newsCount").textContent = currentNews.length + (currentNews.length === 1
    ? (language === "en" ? " news item" : " actu")
    : (language === "en" ? " news items" : " actus"));
}

function setupNews() {
  const button = $("newsToggle"), panel = $("newsPanel");
  if (!button || !panel) return;
  button.addEventListener("click", () => {
    const open = panel.hidden;
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) loadNews();
  });
}

async function fetchRecruitmentRank() {
  const res = await fetch(RECRUITS_CSV_URL + "&t=" + Date.now());
  if (!res.ok) throw new Error("HTTP " + res.status);
  const rows = parseCSV(await res.text()).slice(1);
  const by = Object.create(null);
  rows.forEach(r => {
    const who = (r[0] || "").trim(), count = num(r[1]);
    if (who && Number.isFinite(count) && count >= 0) by[who] = (by[who] || 0) + count;
  });
  const rank = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (!rank.length) throw new Error(t("noRecruitmentRows"));
  recruitmentRank = rank;
  return rank;
}

async function loadRecruits() {
  const status = $("recruitsStatus");
  if (!status || recruitsLoaded || recruitsLoading) return;
  status.removeAttribute("data-i18n");

  recruitsLoading = true;
  status.textContent = t("loadingRecruitments");
  try {
    const rank = await fetchRecruitmentRank();
    renderRank(rank, "recruitsRank", "recruitsPagination", "recruits", null, rankSearchQueries.recruits, "recruitsNoResults");
    renderRecruitmentSummary(rank);
    status.textContent = "";
    recruitsLoaded = true;
  } catch (e) {
    status.textContent = t("recruitmentError") + " : " + e.message + ".";
  } finally {
    recruitsLoading = false;
  }
}

function renderRecruitmentSummary(rank) {
  const summary = $("recruitsSum");
  if (!summary) return;
  const total = rank.reduce((sum, [, count]) => sum + count, 0);
  summary.textContent = fmt(total) + " " + t("recruitsUnit") + ", " + rank.length + " " + (rank.length > 1 ? t("recruiterUnitPlural") : t("recruiterUnit"));
}

async function loadRecruitmentTop3() {
  const status = $("recruitmentTop3Status");
  if (!status) return;
  status.removeAttribute("data-i18n");
  try {
    $("recruitsTop3").innerHTML = podium(await fetchRecruitmentRank(), t("recruitsUnit"));
    status.textContent = "";
  } catch (e) {
    status.textContent = t("recruitmentError") + " : " + e.message + ".";
  }
}

function setupRankingTabs() {
  const tabs = [$("drinksTab"), $("recruitsTab")];
  const panels = [$("drinksPanel"), $("recruitsPanel")];
  if (tabs.some(tab => !tab) || panels.some(panel => !panel)) return;
  tabs.forEach((tab, i) => tab.addEventListener("click", () => {
    tabs.forEach((item, index) => {
      const selected = index === i;
      item.setAttribute("aria-selected", String(selected));
      item.tabIndex = selected ? 0 : -1;
      panels[index].hidden = !selected;
    });
    if (i === 1) loadRecruits();
  }));
  tabs.forEach((tab, i) => tab.addEventListener("keydown", event => {
    const next = event.key === "ArrowRight" ? (i + 1) % tabs.length
      : event.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length
      : event.key === "Home" ? 0
      : event.key === "End" ? tabs.length - 1
      : -1;
    if (next < 0) return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  }));
}

async function load() {
  try {
    if (CSV_URL.startsWith("COLLE")) throw new Error(t("csvMissing"));
    const res = await fetch(CSV_URL + (CSV_URL.includes("?") ? "&" : "?") + "t=" + Date.now());
    if (!res.ok) throw new Error("HTTP " + res.status);
    const rows = parseCSV(await res.text()).slice(1);
    const data = rows
      .map(r => ({d: parseDate(r[0] || ""), who: (r[1] || "").trim(), n: num(r[2]), t: num(r[3])}))
      .filter(x => x.d && x.who && x.n > 0)
      .sort((a, b) => a.d - b.d);
    if (!data.length) throw new Error(t("noData"));
    currentData = data;
    render(data);
  } catch (e) {
    $("err").textContent = t("dataError") + " : " + e.message + ".";
  }
}

// Échelles des graphiques.
function ticks(max) {
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = Math.max((f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag, 1);
  const t = []; for (let v = 0; v <= Math.ceil(max / step) * step + 1e-9; v += step) t.push(v);
  return {t, top: t[t.length - 1]};
}

// Génère un graphique SVG.
function chart(el, items, kind, extra) {
  const L = 48, R = 8, n = items.length;
  const narrow = window.matchMedia("(max-width: 500px)").matches;
  const W = Math.max(el.clientWidth, 280);
  const H = kind === "line" ? 240 : 200;
  const T = kind === "bars" ? 22 : 10, B = 26, pw = W - L - R, ph = H - T - B;
  const {t: tickValues, top} = ticks(Math.max(...items.map(x => x.v), 1));
  const y = v => T + ph - v / top * ph;
  const x = i => kind === "line" ? L + (n > 1 ? i * pw / (n - 1) : pw / 2) : L + (i + .5) * pw / n;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`;
  tickValues.forEach(v => s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e6ddd3"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`);
  if (kind === "line") {
    const pts = items.map((it, i) => [x(i), y(it.v)]);
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    const lp = pts[n - 1];
    s += `<path d="${d}L${lp[0]} ${y(0)}L${pts[0][0]} ${y(0)}Z" fill="#ee7203" opacity=".15"/><path d="${d}" fill="none" stroke="#ee7203" stroke-width="3" stroke-linejoin="round"/><circle cx="${lp[0]}" cy="${lp[1]}" r="5" fill="#1b110a"/>`;
  } else {
    const bw = Math.max(pw / n - 3, 2);
    items.forEach((it, i) => {
      const h = Math.max(it.v / top * ph, 2);
      const hp = extra ? Math.min(extra[i], it.v) / top * ph : 0; // Part des participants dans chaque barre.
      const tip = it.d.toLocaleDateString(locale()) + " : " + it.v + " " + (it.v > 1 ? t("beersUnit") : t("beerUnit")) + (extra ? ", " + extra[i] + " " + (extra[i] > 1 ? t("participantUnitPlural") : t("participantUnit")) : "");
      s += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(T + ph - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="#ee7203" opacity="${it.v ? 1 : .3}"><title>${tip}</title></rect>`;
      if (hp) s += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(T + ph - hp).toFixed(1)}" width="${bw.toFixed(1)}" height="${hp.toFixed(1)}" fill="#1b110a"><title>${tip}</title></rect>`;
      // Masque les étiquettes quand les barres sont trop étroites.
      if ((narrow ? bw >= 11.5 : bw >= 16) && it.v) {
        s += `<text class="lbl" x="${x(i).toFixed(1)}" y="${(T + ph - h - 4).toFixed(1)}" text-anchor="middle">${it.v}</text>`;
      }
      if (extra && bw >= (narrow ? 11.5 : 16) && hp >= (narrow ? 10 : 14)) {
        s += `<text class="lbl in" x="${x(i).toFixed(1)}" y="${(T + ph - hp / 2 + (narrow ? 3 : 4)).toFixed(1)}" text-anchor="middle">${extra[i]}</text>`;
      }
    });
  }
  s += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#1b110a" stroke-width="2"/>`;
  const k = Math.min(n, W < 420 ? 3 : 5), years = new Set(items.map(it => it.d.getFullYear())).size > 1;
  const f = years ? {day: "numeric", month: "short", year: "2-digit"} : {day: "numeric", month: "short"};
  for (let j = 0; j < k; j++) {
    const i = k === 1 ? 0 : Math.round(j * (n - 1) / (k - 1));
    s += `<text class="ax" x="${x(i)}" y="${H - 6}" text-anchor="${j === 0 ? "start" : j === k - 1 ? "end" : "middle"}">${items[i].d.toLocaleDateString(locale(), f)}</text>`;
  }
  el.innerHTML = s + "</svg>";
}

function drawCharts() {
  if (!chartData || !$("curve")) return;
  chart($("curve"), chartData.all.map(x => ({d: x.d, v: x.t})), "line");
  chart($("days"), chartData.recent.map(x => ({d: x.d, v: x.n})), "bars", chartData.recent.map(x => x.a));
}

// Génération des lignes de classement.
function list(rank, offset = 0, fullRank = rank, movement = null) {
  const tot = fullRank.reduce((s, r) => s + r[1], 0);
  const max = fullRank.length ? fullRank[0][1] : 0;
  return rank.map((entry, i) => {
    const [w, n, originalIndex] = entry;
    const position = competitionPosition(fullRank, originalIndex === undefined ? i + offset : originalIndex);
    const hasPrevious = movement && movement.has(w);
    const change = hasPrevious ? movement.get(w) : null;
    const movementCount = Math.abs(change || 0);
    const trend = !movement ? ""
      : !hasPrevious ? `<span class="rank-movement rank-movement-new" title="${t("rankNewTitle")}" aria-label="${t("rankNewTitle")}">${t("rankNew")}</span>`
      : change > 0 ? `<span class="rank-movement rank-movement-up" title="${t(movementCount === 1 ? "rankUpOne" : "rankUpMany").replace("{count}", movementCount)}" aria-label="${t(movementCount === 1 ? "rankUpOne" : "rankUpMany").replace("{count}", movementCount)}">&#9650; ${movementCount}</span>`
      : change < 0 ? `<span class="rank-movement rank-movement-down" title="${t(movementCount === 1 ? "rankDownOne" : "rankDownMany").replace("{count}", movementCount)}" aria-label="${t(movementCount === 1 ? "rankDownOne" : "rankDownMany").replace("{count}", movementCount)}">&#9660; ${movementCount}</span>`
      : `<span class="rank-movement rank-movement-same" title="${t("rankSameTitle")}" aria-label="${t("rankSameTitle")}">—</span>`;
    return `<div class="row"><span class="pos"><span class="rank-position">${position}</span>${trend}</span><span class="who">${esc(w)}</span><div class="track"><i style="width:${max ? n / max * 100 : 0}%"></i></div><b><span class="rank-value">${fmt(n)}</span><small class="rank-share">${(tot ? n / tot * 100 : 0).toLocaleString(locale(), {maximumFractionDigits: 1})} %</small></b></div>`;
  }).join("");
}

function competitionPosition(rank, index) {
  let firstTie = index;
  while (firstTie > 0 && rank[firstTie][1] === rank[firstTie - 1][1]) firstTie--;
  return firstTie + 1;
}

function normalizeRankSearch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase(locale()).trim();
}

function renderRank(rank, listId, paginationId, pageKey, movement = null, query = "", emptyId = null) {
  const listElement = $(listId);
  if (!listElement) throw new Error(t("rankingContainerMissing") + " #" + listId);
  const controls = $(paginationId);
  const emptyState = emptyId ? $(emptyId) : null;
  const normalizedQuery = normalizeRankSearch(query);
  const indexedRank = rank.map(([who, count], index) => [who, count, index]);
  const filteredRank = normalizedQuery.length >= 2
    ? indexedRank.filter(([who]) => normalizeRankSearch(who).includes(normalizedQuery))
    : indexedRank;
  if (emptyState) {
    emptyState.hidden = filteredRank.length > 0;
    emptyState.textContent = filteredRank.length ? "" : t("rankingSearchNoResults");
  }
  if (!filteredRank.length) {
    listElement.innerHTML = "";
    if (controls) controls.hidden = true;
    return;
  }
  if (!controls) {
    listElement.innerHTML = list(filteredRank, 0, rank, movement);
    if ($("err")) $("err").textContent = t("paginationMissing") + " #" + paginationId + ".";
    return;
  }

  const pageCount = Math.max(1, Math.ceil(filteredRank.length / RANK_PAGE_SIZE));
  const page = Math.min(rankPages[pageKey], pageCount);
  rankPages[pageKey] = page;
  const offset = (page - 1) * RANK_PAGE_SIZE;
  listElement.innerHTML = list(filteredRank.slice(offset, page * RANK_PAGE_SIZE), offset, rank, movement);

  controls.hidden = pageCount <= 1;
  controls.innerHTML = `<button type="button" data-page="previous" ${page === 1 ? "disabled" : ""}>${t("previous")}</button><span aria-live="polite">${t("page")} ${page} / ${pageCount}</span><button type="button" data-page="next" ${page === pageCount ? "disabled" : ""}>${t("next")}</button>`;
  controls.querySelector('[data-page="previous"]').addEventListener("click", () => {
    rankPages[pageKey]--;
    renderRank(rank, listId, paginationId, pageKey, movement, query, emptyId);
  });
  controls.querySelector('[data-page="next"]').addEventListener("click", () => {
    rankPages[pageKey]++;
    renderRank(rank, listId, paginationId, pageKey, movement, query, emptyId);
  });
}

// Génération du top 3.
function podium(rank, unit) {
  const entries = rank.slice(0, 3).map(([who, count], i) => ({who, count, position: competitionPosition(rank, i)}));
  return entries.map(({who, count, position}) =>
    `<div class="pod"><span class="medal">${position}</span><span class="pw">${esc(who)}</span><b>${fmt(count)} <small>${unit}</small></b></div>`).join("");
}

const dayUnit = value => value > 1 ? t("dayUnitPlural") : t("dayUnit");
const beerUnit = value => value > 1 ? t("beersUnit") : t("beerUnit");

// Génération des cartes de records.
function card(title, rows, unit) {
  rows.sort((a, b) => b.v - a.v);
  return `<div class="rec"><h3>${title}</h3><ol>` + rows.slice(0, 3).map(r =>
    `<li><span>${esc(r.who)}<small>${r.sub}</small></span><b>${fmt(r.v)} ${unit(r.v)}</b></li>`).join("") + "</ol></div>";
}

function recordsPage(data) {
  const dayIndex = date => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
  const formatDayIndex = index => new Date(index * 864e5).toLocaleDateString(locale(), {timeZone: "UTC"});

  // Calcule la plus longue série de jours consécutifs.
  const longestStreak = indices => {
    let best = {length: 0, end: 0}, currentLength = 0;
    indices.forEach((day, index) => {
      currentLength = index && day === indices[index - 1] + 1 ? currentLength + 1 : 1;
      if (currentLength > best.length) best = {length: currentLength, end: day};
    });
    return best;
  };
  const formatStreak = streak => formatDayIndex(streak.end - streak.length + 1) + " → " + formatDayIndex(streak.end);

  // Records par personne.
  const eventsByPerson = Object.create(null);
  data.forEach(event => (eventsByPerson[event.who] = eventsByPerson[event.who] || []).push(event));
  const records = {streaks: [], daily24h: []};
  Object.entries(eventsByPerson).forEach(([person, events]) => {
    const beersByDay = Object.create(null);
    events.forEach(event => {
      const day = dayIndex(event.d);
      beersByDay[day] = (beersByDay[day] || 0) + event.n;
    });
    const activeDays = Object.keys(beersByDay).map(Number).sort((a, b) => a - b);
    const streak = longestStreak(activeDays);
    records.streaks.push({who: person, v: streak.length, sub: formatStreak(streak)});

    // Fenêtre glissante de 24 h.
    let windowTotal = 0, windowStart = 0, bestWindow = {total: 0, start: events[0].d};
    events.forEach(event => {
      windowTotal += event.n;
      while (event.d - events[windowStart].d >= 864e5) windowTotal -= events[windowStart++].n;
      if (windowTotal > bestWindow.total) bestWindow = {total: windowTotal, start: events[windowStart].d};
    });
    records.daily24h.push({
      who: person,
      v: bestWindow.total,
      sub: t("sinceThe") + " " + bestWindow.start.toLocaleDateString(locale(), {day: "numeric", month: "numeric"}) + " " + t("at") + " " + bestWindow.start.toLocaleTimeString(locale(), {hour: "2-digit", minute: "2-digit"})
    });
  });
  $("recs").innerHTML = card(t("consecutiveDays"), records.streaks, dayUnit) + card(t("mostBeers24h"), records.daily24h, beerUnit);
}

function aggregateDrinkRank(data) {
  const by = Object.create(null);
  data.forEach(x => by[x.who] = (by[x.who] || 0) + x.n);
  return Object.entries(by).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], locale()));
}

function drinkRankMovement(data, currentRank) {
  const cutoff = new Date(Date.now() - 7 * 864e5);
  const previousRank = aggregateDrinkRank(data.filter(x => x.d <= cutoff));
  const previousPositions = new Map(previousRank.map(([who], index) => [who, competitionPosition(previousRank, index)]));
  return new Map(currentRank.flatMap(([who], index) => {
    const previousPosition = previousPositions.get(who);
    return previousPosition === undefined ? [] : [[who, previousPosition - competitionPosition(currentRank, index)]];
  }));
}

function render(data) {
  // Classement des boissons.
  const rank = aggregateDrinkRank(data);
  drinksRank = rank;
  drinksMovement = $("rank") ? drinkRankMovement(data, rank) : null;
  if ($("rank")) renderRank(rank, "rank", "drinksPagination", "drinks", drinksMovement, rankSearchQueries.drinks, "drinksNoResults");
  if ($("sum")) $("sum").textContent = fmt(data.reduce((s, x) => s + x.n, 0)) + " " + t("drinksCounted") + ", " + rank.length + " " + (rank.length > 1 ? t("participantUnitPlural") : t("participantUnit"));
  if ($("top3")) $("top3").innerHTML = podium(rank, t("beersUnit"));
  if ($("recs")) recordsPage(data);
  if (!$("total")) return;

  // Progression du total.
  const total = Math.max(...data.map(x => x.t || 0));
  const pct = total / OBJECTIF * 100;
  $("total").textContent = fmt(total);
  requestAnimationFrame(() => $("bar").style.width = Math.min(pct, 100) + "%");
  $("pct").textContent = "(" + pct.toLocaleString(locale(), {maximumFractionDigits: 2}) + " %)";
  $("equivLitres").textContent = (total / 2).toLocaleString(locale(), {maximumFractionDigits: 1}) + " L";
  const kegUnit = language === "en" ? "kegs" : "fûts";
  $("equivFuts").textContent = (total / 40).toLocaleString(locale(), {maximumFractionDigits: 1}) + " " + kegUnit;
  $("priceEstimate").textContent = (total * 6.25).toLocaleString(locale(), {style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0});
  const lastD = data[data.length - 1].d;
  $("last").textContent = t("lastUpdate") + " " + lastD.toLocaleDateString(locale()) + " " + t("at") + " " + lastD.toLocaleTimeString(locale(), {hour: "2-digit", minute: "2-digit"});

  // Série quotidienne et inscriptions cumulées.
  const perDay = Object.create(null), lastT = Object.create(null), whoDay = Object.create(null), firstDay = Object.create(null);
  data.forEach(x => {
    const k = dayKey(x.d); perDay[k] = (perDay[k] || 0) + x.n; if (x.t) lastT[k] = x.t;
    (whoDay[k] = whoDay[k] || new Set()).add(x.who);
    if (firstDay[x.who] === undefined) firstDay[x.who] = k;
  });
  const start = new Date(data[0].d.getFullYear(), data[0].d.getMonth(), data[0].d.getDate());
  const end = new Date(); end.setHours(0, 0, 0, 0);
  // Cumule les nouveaux participants sans reparcourir toute la liste chaque jour.
  const joinsByDay = Object.create(null);
  Object.values(firstDay).forEach(day => joinsByDay[day] = (joinsByDay[day] || 0) + 1);
  $("people").textContent = Object.keys(firstDay).length;
  const all = []; let run = 0, peopleCount = 0;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = dayKey(d); run = lastT[k] || run;
    peopleCount += joinsByDay[k] || 0;
    all.push({d: new Date(d), n: perDay[k] || 0, t: run, p: peopleCount, a: whoDay[k] ? whoDay[k].size : 0});
  }

  // Rythme moyen et date de fin estimée.
  const recent = all.slice(-15);
  const rate = all.reduce((s, x) => s + x.n, 0) / all.length;
  $("rate").textContent = rate.toLocaleString(locale(), {maximumFractionDigits: 1});
  if (total >= OBJECTIF) { $("eta").textContent = t("goalReached"); $("etaSub").textContent = t("congratulations"); }
  else if (rate > 0) {
    const eta = new Date(); eta.setDate(eta.getDate() + Math.ceil((OBJECTIF - total) / rate));
    $("eta").textContent = shortDate(eta);
    $("etaSub").textContent = t("atCurrentRate");
  } else $("eta").textContent = "…";

  // Records et série chronologique.
  const best = all.reduce((a, b) => b.n > a.n ? b : a);
  $("best").textContent = fmt(best.n) + " " + t("beersUnit");
  $("bestSub").textContent = best.d.toLocaleDateString(locale(), {weekday: "long", day: "2-digit", month: "2-digit", year: "numeric"});

  chartData = {all, recent};
  drawCharts();
}


function setupLanguage() {
  i18n.applyLanguage();
  const button = $("languageToggle");
  if (!button) return;
  button.addEventListener("click", () => {
    i18n.setLanguage(language === "fr" ? "en" : "fr");
    language = i18n.current;
    i18n.applyLanguage();
    if (currentData.length) render(currentData);
    if (currentNews.length) renderNews();
    if (recruitmentRank) {
      if ($("recruitsRank")) renderRank(recruitmentRank, "recruitsRank", "recruitsPagination", "recruits", null, rankSearchQueries.recruits, "recruitsNoResults");
      if ($("recruitsTop3")) $("recruitsTop3").innerHTML = podium(recruitmentRank, t("recruitsUnit"));
      renderRecruitmentSummary(recruitmentRank);
    }
  });
}

function setupRankingSearches() {
  const searches = [
    {input: $("drinksSearch"), key: "drinks", listId: "rank", paginationId: "drinksPagination", emptyId: "drinksNoResults"},
    {input: $("recruitsSearch"), key: "recruits", listId: "recruitsRank", paginationId: "recruitsPagination", emptyId: "recruitsNoResults"}
  ];
  searches.forEach(({input, key, listId, paginationId, emptyId}) => {
    if (!input) return;
    input.addEventListener("input", () => {
      const value = input.value.trim();
      rankSearchQueries[key] = normalizeRankSearch(value).length >= 2 ? value : "";
      rankPages[key] = 1;
      const rank = key === "drinks" ? drinksRank : recruitmentRank;
      if (rank && rank.length) {
        renderRank(rank, listId, paginationId, key, key === "drinks" ? drinksMovement : null, rankSearchQueries[key], emptyId);
      }
    });
  });
}

let resizeTimer;
addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(drawCharts, 150);
});
setupLanguage();
setupNews();
setupRankingTabs();
setupRankingSearches();
load();
loadRecruitmentTop3();
