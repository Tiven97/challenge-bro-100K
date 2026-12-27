// Suivi des visites (GoatCounter)
const gc = document.createElement("script");
gc.async = true;
gc.src = "//gc.zgo.at/count.js";
gc.dataset.goatcounter = "https://defi100k.goatcounter.com/count";
document.head.appendChild(gc);

const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWdAI__gURXK_zzpfCiykf-4dftQsoHwT5uL1g0xfccG33nVnAC5qlQiz763UiYcI0zYDawpO28Uai/pub?gid=442276529&single=true&output=csv";
const NEWS_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWdAI__gURXK_zzpfCiykf-4dftQsoHwT5uL1g0xfccG33nVnAC5qlQiz763UiYcI0zYDawpO28Uai/pub?gid=1212762042&single=true&output=csv";
const RECRUITS_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWdAI__gURXK_zzpfCiykf-4dftQsoHwT5uL1g0xfccG33nVnAC5qlQiz763UiYcI0zYDawpO28Uai/pub?gid=53965282&single=true&output=csv";
const OBJECTIF = 100000;

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString("fr-FR");
const esc = s => s.replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num = x => Number(String(x || "").replace(/\s/g, "").replace(",", "."));
const dayKey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const shortDate = d => d.toLocaleDateString("fr-FR", {day: "2-digit", month: "2-digit", year: "numeric"});
let S = null;
let newsLoaded = false, newsLoading = false;
let recruitsLoaded = false, recruitsLoading = false;
const RANK_PAGE_SIZE = 50;
const rankPages = {drinks: 1, recruits: 1};

function parseCSV(t) {
  const rows = []; let r = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { r.push(c); c = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; r.push(c); rows.push(r); r = []; c = ""; }
    else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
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
  if (NEWS_CSV_URL.startsWith("COLLE")) {
    status.textContent = "Ajoute le lien CSV de l’onglet News dans assets/app.js pour afficher les actualités.";
    return;
  }

  newsLoading = true;
  status.textContent = "Chargement des actualités…";
  try {
    const res = await fetch(NEWS_CSV_URL + (NEWS_CSV_URL.includes("?") ? "&" : "?") + "t=" + Date.now());
    if (!res.ok) throw new Error("erreur " + res.status + ", vérifie que l’onglet News est publié en CSV");
    const rows = parseCSV(await res.text()).slice(1);
    if (!rows.length) {
      status.textContent = "Aucune actualité publiée pour le moment.";
      newsLoaded = true;
      return;
    }
    const news = rows
      .map(r => ({d: parseNewsDate((r[0] || "").trim()), title: (r[1] || "").trim(), text: (r[2] || "").trim()}))
      .filter(x => x.d && x.title && x.text)
      .sort((a, b) => b.d - a.d)
      .slice(0, 2);
    if (!news.length) throw new Error("aucune actualité exploitable; vérifie les colonnes Date, Titre et Texte");
    list.innerHTML = news.map(x =>
      `<article class="news-item"><time datetime="${x.d.toISOString()}">${x.d.toLocaleDateString("fr-FR")}</time><div><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></div></article>`
    ).join("");
    $("newsCount").textContent = news.length + (news.length === 1 ? " actu" : " actus");
    status.textContent = "";
    newsLoaded = true;
  } catch (e) {
    status.textContent = "Impossible de charger les actualités : " + e.message + ".";
  } finally {
    newsLoading = false;
  }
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
  if (!res.ok) throw new Error("erreur " + res.status + ", vérifie que l’onglet des recrutements est publié en CSV");
  const rows = parseCSV(await res.text()).slice(1);
  const by = {};
  rows.forEach(r => {
    const who = (r[0] || "").trim(), count = num(r[1]);
    if (who && Number.isFinite(count) && count >= 0) by[who] = (by[who] || 0) + count;
  });
  const rank = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (!rank.length) throw new Error("aucune ligne exploitable dans le CSV");
  return rank;
}

async function loadRecruits() {
  const status = $("recruitsStatus");
  if (!status || recruitsLoaded || recruitsLoading) return;

  recruitsLoading = true;
  status.textContent = "Chargement du classement des recrutements…";
  try {
    const rank = await fetchRecruitmentRank();
    const total = rank.reduce((sum, [, count]) => sum + count, 0);
    renderRank(rank, "recruitsRank", "recruitsPagination", "recruits");
    $("recruitsSum").textContent = fmt(total) + " recrues, " + rank.length + " recruteurs";
    status.textContent = "";
    recruitsLoaded = true;
  } catch (e) {
    status.textContent = "Impossible de charger les données de recrutement : " + e.message + ".";
  } finally {
    recruitsLoading = false;
  }
}

async function loadRecruitmentTop3() {
  const status = $("recruitmentTop3Status");
  if (!status) return;
  try {
    $("recruitsTop3").innerHTML = podium(await fetchRecruitmentRank());
    status.textContent = "";
  } catch (e) {
    status.textContent = "Impossible de charger les données de recrutement : " + e.message + ".";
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
    if (CSV_URL.startsWith("COLLE")) throw new Error("le lien CSV n'est pas encore renseigné dans app.js");
    const res = await fetch(CSV_URL + (CSV_URL.includes("?") ? "&" : "?") + "t=" + Date.now());
    if (!res.ok) throw new Error("erreur " + res.status + ", vérifie que l'onglet Public est bien publié en CSV");
    const rows = parseCSV(await res.text()).slice(1);
    const data = rows
      .map(r => ({d: parseDate(r[0] || ""), who: (r[1] || "").trim(), n: num(r[2]), t: num(r[3])}))
      .filter(x => x.d && x.who && x.n > 0)
      .sort((a, b) => a.d - b.d);
    if (!data.length) throw new Error("aucune ligne exploitable dans le CSV");
    render(data);
  } catch (e) {
    $("err").textContent = "Impossible de charger les données : " + e.message + ".";
  }
}

// Graduations
function ticks(max) {
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = Math.max((f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag, 1);
  const t = []; for (let v = 0; v <= Math.ceil(max / step) * step + 1e-9; v += step) t.push(v);
  return {t, top: t[t.length - 1]};
}

// Courbe ou barres
function chart(el, items, kind, extra) {
  const L = 48, R = 8, n = items.length;
  const narrow = window.matchMedia("(max-width: 500px)").matches;
  const W = Math.max(el.clientWidth, 280);
  const H = kind === "line" ? 240 : 200;
  const T = kind === "bars" ? 22 : 10, B = 26, pw = W - L - R, ph = H - T - B;
  const {t, top} = ticks(Math.max(...items.map(x => x.v), 1));
  const y = v => T + ph - v / top * ph;
  const x = i => kind === "line" ? L + (n > 1 ? i * pw / (n - 1) : pw / 2) : L + (i + .5) * pw / n;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`;
  t.forEach(v => s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e6ddd3"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`);
  if (kind === "line") {
    const pts = items.map((it, i) => [x(i), y(it.v)]);
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    const lp = pts[n - 1];
    s += `<path d="${d}L${lp[0]} ${y(0)}L${pts[0][0]} ${y(0)}Z" fill="#ee7203" opacity=".15"/><path d="${d}" fill="none" stroke="#ee7203" stroke-width="3" stroke-linejoin="round"/><circle cx="${lp[0]}" cy="${lp[1]}" r="5" fill="#1b110a"/>`;
  } else {
    const bw = Math.max(pw / n - 3, 2);
    items.forEach((it, i) => {
      const h = Math.max(it.v / top * ph, 2);
      const hp = extra ? Math.min(extra[i], it.v) / top * ph : 0; // partie basse : participants
      const tip = it.d.toLocaleDateString("fr-FR") + " : " + it.v + " bières" + (extra ? ", " + extra[i] + " participant" + (extra[i] > 1 ? "s" : "") : "");
      s += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(T + ph - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="#ee7203" opacity="${it.v ? 1 : .3}"><title>${tip}</title></rect>`;
      if (hp) s += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(T + ph - hp).toFixed(1)}" width="${bw.toFixed(1)}" height="${hp.toFixed(1)}" fill="#1b110a"><title>${tip}</title></rect>`;
      // Nombres sur les barres : seulement si la barre est assez large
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
    s += `<text class="ax" x="${x(i)}" y="${H - 6}" text-anchor="${j === 0 ? "start" : j === k - 1 ? "end" : "middle"}">${items[i].d.toLocaleDateString("fr-FR", f)}</text>`;
  }
  el.innerHTML = s + "</svg>";
}

function drawCharts() {
  if (!S || !$("curve")) return;
  chart($("curve"), S.all.map(x => ({d: x.d, v: x.t})), "line");
  chart($("days"), S.recent.map(x => ({d: x.d, v: x.n})), "bars", S.recent.map(x => x.a));
}

// Classement complet
function list(rank, offset = 0, fullRank = rank) {
  const tot = fullRank.reduce((s, r) => s + r[1], 0);
  const max = fullRank.length ? fullRank[0][1] : 0;
  return rank.map(([w, n], i) =>
    `<div class="row"><span class="pos">${i + offset + 1}</span><span class="who">${esc(w)}</span><div class="track"><i style="width:${max ? n / max * 100 : 0}%"></i></div><b><span class="rank-value">${fmt(n)}</span><small class="rank-share">${(tot ? n / tot * 100 : 0).toLocaleString("fr-FR", {maximumFractionDigits: 1})} %</small></b></div>`).join("");
}

function renderRank(rank, listId, paginationId, pageKey) {
  const pageCount = Math.max(1, Math.ceil(rank.length / RANK_PAGE_SIZE));
  const page = Math.min(rankPages[pageKey], pageCount);
  rankPages[pageKey] = page;
  const offset = (page - 1) * RANK_PAGE_SIZE;
  $(listId).innerHTML = list(rank.slice(offset, page * RANK_PAGE_SIZE), offset, rank);

  const controls = $(paginationId);
  controls.hidden = pageCount <= 1;
  controls.innerHTML = `<button type="button" data-page="previous" ${page === 1 ? "disabled" : ""}>Précédent</button><span aria-live="polite">Page ${page} / ${pageCount}</span><button type="button" data-page="next" ${page === pageCount ? "disabled" : ""}>Suivant</button>`;
  controls.querySelector('[data-page="previous"]').addEventListener("click", () => {
    rankPages[pageKey]--;
    renderRank(rank, listId, paginationId, pageKey);
  });
  controls.querySelector('[data-page="next"]').addEventListener("click", () => {
    rankPages[pageKey]++;
    renderRank(rank, listId, paginationId, pageKey);
  });
}

// Top 3 de la page d'accueil
function podium(rank) {
  return rank.slice(0, 3).map(([w, n], i) =>
    `<div class="pod"><span class="medal">${i + 1}</span><span class="pw">${esc(w)}</span><b>${fmt(n)}</b></div>`).join("");
}

const J = v => v > 1 ? "jours" : "jour", B = v => v > 1 ? "bières" : "bière";

// Une carte de records : le top 3
function card(title, rows, unit) {
  rows.sort((a, b) => b.v - a.v);
  return `<div class="rec"><h3>${title}</h3><ol>` + rows.slice(0, 3).map(r =>
    `<li><span>${esc(r.who)}<small>${r.sub}</small></span><b>${fmt(r.v)} ${unit(r.v)}</b></li>`).join("") + "</ol></div>";
}

function recordsPage(data) {
  const dI = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const iS = i => new Date(i * 864e5).toLocaleDateString("fr-FR", {timeZone: "UTC"});
  // Plus longue série de jours consécutifs
  const run = idx => {
    let b = {len: 0, end: 0}, l = 0;
    idx.forEach((i, k) => { l = k && i === idx[k - 1] + 1 ? l + 1 : 1; if (l > b.len) b = {len: l, end: i}; });
    return {...b, last: l};
  };
  const span = b => iS(b.end - b.len + 1) + " → " + iS(b.end);

  // Par personne
  const by = {};
  data.forEach(x => (by[x.who] = by[x.who] || []).push(x));
  const R = {s: [], h: []};
  Object.entries(by).forEach(([who, ev]) => {
    const per = {}; ev.forEach(x => per[dI(x.d)] = (per[dI(x.d)] || 0) + x.n);
    const idx = Object.keys(per).map(Number).sort((a, b) => a - b), s = run(idx);
    R.s.push({who, v: s.len, sub: span(s)});
    // Fenêtre glissante de 24 h
    let sum = 0, l = 0, bw = {v: 0, t: ev[0].d};
    ev.forEach(x => { sum += x.n; while (x.d - ev[l].d >= 864e5) sum -= ev[l++].n; if (sum > bw.v) bw = {v: sum, t: ev[l].d}; });
    R.h.push({who, v: bw.v, sub: "dès le " + bw.t.toLocaleDateString("fr-FR", {day: "numeric", month: "numeric"}) + " à " + bw.t.toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"})});
  });
   $("recs").innerHTML = card("Série de jours consécutifs", R.s, J) + card("Le plus de bières en 24 h", R.h, B);
}

function render(data) {
  // Classement 
  const by = {}; data.forEach(x => by[x.who] = (by[x.who] || 0) + x.n);
  const rank = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if ($("rank")) renderRank(rank, "rank", "drinksPagination", "drinks");
  if ($("sum")) $("sum").textContent = fmt(data.reduce((s, x) => s + x.n, 0)) + " bières comptées, " + rank.length + " participants";
  if ($("top3")) $("top3").innerHTML = podium(rank);
  if ($("recs")) recordsPage(data);
  if (!$("total")) return;

  // Total du compteur et progression
  const total = Math.max(...data.map(x => x.t || 0));
  const pct = total / OBJECTIF * 100;
  $("total").textContent = fmt(total);
  requestAnimationFrame(() => $("bar").style.width = Math.min(pct, 100) + "%");
  $("pct").textContent = pct.toLocaleString("fr-FR", {maximumFractionDigits: 2}) + " % de l'objectif";
  const lastD = data[data.length - 1].d;
  $("last").textContent = "Dernière actualisation le " + lastD.toLocaleDateString("fr-FR") + " à " + lastD.toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"});

  // Série de jours, du premier message à aujourd'hui
    const perDay = {}, lastT = {}, whoDay = {};
  data.forEach(x => {
    const k = dayKey(x.d); perDay[k] = (perDay[k] || 0) + x.n; if (x.t) lastT[k] = x.t;
    (whoDay[k] = whoDay[k] || new Set()).add(x.who); // personnes ayant posté ce jour-là
  });
  const start = new Date(data[0].d.getFullYear(), data[0].d.getMonth(), data[0].d.getDate());
  const end = new Date(); end.setHours(0, 0, 0, 0);
  const firstDay = {}; data.forEach(x => { if (!(x.who in firstDay)) firstDay[x.who] = dayKey(x.d); });
  const joins = Object.values(firstDay);
  $("people").textContent = joins.length;
  const all = []; let run = 0;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = dayKey(d); run = lastT[k] || run;
    all.push({d: new Date(d), n: perDay[k] || 0, t: run, p: joins.filter(j => j <= k).length, a: whoDay[k] ? whoDay[k].size : 0});
  }

  // Rythme moyen global et date de fin estimée
  const recent = all.slice(-15);
  const rate = all.reduce((s, x) => s + x.n, 0) / all.length;
  $("rate").textContent = rate.toLocaleString("fr-FR", {maximumFractionDigits: 1});
  if (total >= OBJECTIF) { $("eta").textContent = "Objectif atteint"; $("etaSub").textContent = "bravo à tous"; }
  else if (rate > 0) {
    const eta = new Date(); eta.setDate(eta.getDate() + Math.ceil((OBJECTIF - total) / rate));
    $("eta").textContent = shortDate(eta);
    $("etaSub").textContent = "au rythme actuel";
  } else $("eta").textContent = "…";

  // Records
  const best = all.reduce((a, b) => b.n > a.n ? b : a);
  $("best").textContent = fmt(best.n) + " bières";
  $("bestSub").textContent = best.d.toLocaleDateString("fr-FR", {weekday: "long", day: "2-digit", month: "2-digit", year: "numeric"});

  S = {all, recent};
  drawCharts();
}

let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawCharts, 150); });
setupNews();
setupRankingTabs();
load();
loadRecruitmentTop3();
