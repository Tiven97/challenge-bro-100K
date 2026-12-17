// ⬇️ Colle ici le lien CSV de l'onglet « Public » (Fichier → Partager → Publier sur le Web)
const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWdAI__gURXK_zzpfCiykf-4dftQsoHwT5uL1g0xfccG33nVnAC5qlQiz763UiYcI0zYDawpO28Uai/pub?gid=442276529&single=true&output=csv";
const OBJECTIF = 100000;

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString("fr-FR");
const esc = s => s.replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num = x => Number(String(x || "").replace(/\s/g, "").replace(",", "."));
const dayKey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const longDate = d => d.toLocaleDateString("fr-FR", {day: "numeric", month: "long", year: "numeric"});
let S = null;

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

// Graduations « rondes » pour l'axe vertical
function ticks(max) {
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = Math.max((f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag, 1);
  const t = []; for (let v = 0; v <= Math.ceil(max / step) * step + 1e-9; v += step) t.push(v);
  return {t, top: t[t.length - 1]};
}

// Courbe ou barres, avec axe vertical gradué et dates en abscisse
function chart(el, items, kind) {
  const W = Math.max(el.clientWidth, 280), H = kind === "line" ? 240 : 200;
  const L = 48, R = 8, T = 10, B = 26, pw = W - L - R, ph = H - T - B, n = items.length;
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
      s += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(T + ph - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="#ee7203" opacity="${it.v ? 1 : .3}"><title>${it.d.toLocaleDateString("fr-FR")} : ${it.v}</title></rect>`;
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
  chart($("days"), S.recent.map(x => ({d: x.d, v: x.n})), "bars");
}

// Classement complet : barres, nombre de bières et part du total
function list(rank) {
  const tot = rank.reduce((s, r) => s + r[1], 0);
  return rank.map(([w, n], i) =>
    `<div class="row"><span class="pos">${i + 1}</span><span class="who">${esc(w)}</span><div class="track"><i style="width:${n / rank[0][1] * 100}%"></i></div><b>${fmt(n)} <small>${(n / tot * 100).toLocaleString("fr-FR", {maximumFractionDigits: 1})} %</small></b></div>`).join("");
}

// Top 3 de la page d'accueil
function podium(rank) {
  return rank.slice(0, 3).map(([w, n], i) =>
    `<div class="pod"><span class="medal">${i + 1}</span><span class="pw">${esc(w)}</span><b>${fmt(n)}</b></div>`).join("");
}

function render(data) {
  // Classement par personne (présent sur l'accueil en top 3 et sur la page classement)
  const by = {}; data.forEach(x => by[x.who] = (by[x.who] || 0) + x.n);
  const rank = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if ($("rank")) $("rank").innerHTML = list(rank);
  if ($("sum")) $("sum").textContent = fmt(data.reduce((s, x) => s + x.n, 0)) + " bières comptées, " + rank.length + " participants";
  if ($("top3")) $("top3").innerHTML = podium(rank);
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
  const perDay = {}, lastT = {};
  data.forEach(x => { const k = dayKey(x.d); perDay[k] = (perDay[k] || 0) + x.n; if (x.t) lastT[k] = x.t; });
  const start = new Date(data[0].d.getFullYear(), data[0].d.getMonth(), data[0].d.getDate());
  const end = new Date(); end.setHours(0, 0, 0, 0);
  const all = []; let run = 0;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = dayKey(d); run = lastT[k] || run;
    all.push({d: new Date(d), n: perDay[k] || 0, t: run});
  }

  // Rythme et date d'arrivée estimée
  const recent = all.slice(-30);
  const rate = recent.reduce((s, x) => s + x.n, 0) / recent.length;
  $("rate").textContent = rate.toLocaleString("fr-FR", {maximumFractionDigits: 1});
  if (total >= OBJECTIF) { $("eta").textContent = "Objectif atteint"; $("etaSub").textContent = "bravo à tous"; }
  else if (rate > 0) {
    const eta = new Date(); eta.setDate(eta.getDate() + Math.ceil((OBJECTIF - total) / rate));
    $("eta").textContent = longDate(eta);
    $("etaSub").textContent = "arrivée estimée à 100 000, au rythme actuel";
  } else $("eta").textContent = "…";

  // Records
  const best = all.reduce((a, b) => b.n > a.n ? b : a);
  $("best").textContent = fmt(best.n) + " bières";
  $("bestSub").textContent = "meilleure journée, le " + best.d.toLocaleDateString("fr-FR");
  let streak = 0, cur = 0;
  all.forEach(x => { cur = x.n > 0 ? cur + 1 : 0; streak = Math.max(streak, cur); });
  $("streak").textContent = streak + (streak > 1 ? " jours" : " jour");

  S = {all, recent};
  drawCharts();
}

let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawCharts, 150); });
load();
