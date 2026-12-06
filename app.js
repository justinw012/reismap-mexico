/* Reismap Mexico — web-app (PWA). Alle gegevens blijven op dit toestel (localStorage). */
'use strict';
const KEY = 'reismap-mexico-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const NL = 'nl-NL';

// ---------- Datums (dd-mm-jjjj in invoer/opslag zoals Reismap Android) ----------
function pDate(s) {
  if (!s) return null; s = String(s).trim();
  let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); if (m) return new Date(+m[3], m[2] - 1, +m[1]);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return new Date(+m[1], m[2] - 1, +m[3]);
  return null;
}
function pDT(s) {
  const d = pDate(s); if (!d) return null;
  const m = String(s).match(/(\d{1,2}):(\d{2})/); if (m) d.setHours(+m[1], +m[2]);
  return d;
}
const fD = d => d ? `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}` : '';
const fHM = d => d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
const iso = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
const fromIso = s => s ? fD(new Date(s + 'T00:00')) : '';
const toIso = s => iso(pDate(s));
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sameDay = (a, b) => a && b && a.toDateString() === b.toDateString();
const dayDiff = (a, b) => Math.round((new Date(b.toDateString()) - new Date(a.toDateString())) / 864e5);
const today = () => new Date(new Date().toDateString());
const dayLabel = d => d.toLocaleDateString(NL, { weekday: 'short', day: 'numeric', month: 'short' });

// ---------- Opslag ----------
function blank() {
  return { name: 'Mexico', start: '', end: '', home: '', homeLeave: '', dailyBudget: 0,
    stops: [], stays: [], flights: [], legs: [], mustDos: [], expenses: [], dayNotes: {}, info: [], todos: [], stayOptions: [],
    packing: ['Paspoort', 'Creditcard', 'Wereldstekker (type A/B)', 'Zonnebrand', 'Muggenspray', 'Powerbank', 'Regenjas']
      .map(t => ({ id: uid(), text: t, done: false })) };
}
let T = load();
let undoStack = [];
function load() { try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return blank(); } }
function save(push = true) {
  if (push) { undoStack.push(localStorage.getItem(KEY)); if (undoStack.length > 30) undoStack.shift(); }
  localStorage.setItem(KEY, JSON.stringify(T)); render();
}
function undo() { const s = undoStack.pop(); if (s == null) return toast('Niets om ongedaan te maken'); localStorage.setItem(KEY, s); T = load(); render(); toast('Ongedaan gemaakt'); }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2200); }

// ---------- Planning-logica ----------
const planned = () => T.stops.filter(s => s.status !== 'idee');
function startDates() {
  const out = {}; let cur = pDate(T.start);
  for (const s of T.stops) {
    if (s.status === 'idee') continue;
    const d = pDate(s.arrive) || cur;
    if (d) { out[s.id] = d; cur = addDays(d, +s.nights || 0); }
  }
  return out;
}
function stayFor(stopId) { return T.stays.filter(x => x.stopId === stopId); }
function isFirm(s) { return s.status === 'vast' || stayFor(s.id).some(x => x.booked); }
/** Per dag: stop, nacht x/y, verblijven, vluchten, vervoer, must do's */
function buildDays() {
  const sd = startDates(), days = new Map();
  const get = d => { const k = iso(d); if (!days.has(k)) days.set(k, { date: new Date(d), stops: [], items: [] }); return days.get(k); };
  for (const s of planned()) {
    const d0 = sd[s.id]; if (!d0) continue;
    const n = Math.max(1, +s.nights || 0);
    for (let i = 0; i < n; i++) get(addDays(d0, i)).stops.push({ s, night: i + 1, nights: +s.nights || 0 });
  }
  for (const f of T.flights) { const d = pDT(f.dep); if (d) get(d).items.push({ t: d, ic: '✈️', txt: `${fHM(d)} ${f.nr} ${f.from} → ${f.to}` + (f.arr ? ` (aank. ${esc(f.arr.split(' ')[1] || f.arr)})` : '') }); }
  for (const l of T.legs) { const d = pDT(l.dep) || pDate(l.dep); if (!d) continue; const a = T.stops.find(s => s.id === l.from)?.name || l.fromName || '?', b = T.stops.find(s => s.id === l.to)?.name || l.toName || '?'; get(d).items.push({ t: d, ic: modeIcon(l.mode), leg: l, txt: `${pDT(l.dep) && /\d:\d/.test(l.dep) ? fHM(d) + ' ' : ''}${a} → ${b}${l.duration ? ' · ' + l.duration : ''}${l.booked ? ' ✓' : ''}` }); }
  for (const m of T.mustDos) { const d = pDT(m.at); if (d) get(d).items.push({ t: d, ic: '🎟️', txt: `${/\d:\d/.test(m.at) ? fHM(d) + ' ' : ''}${m.text}${m.booked ? ' ✓' : ''}` }); }
  for (const st of T.stays) { const d = pDate(st.checkOut); if (d) get(d).items.push({ t: d, ic: '🧳', txt: `Uitchecken ${st.name}` }); }
  // Reistip tussen opeenvolgende stops als er nog geen vervoer is ingevuld
  const p = planned().filter(s => sd[s.id]);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if (T.legs.some(l => (l.from === a.id && l.to === b.id))) continue;
    const t = window.MX && MX.tip(a, b); if (!t) continue;
    get(sd[b.id]).items.push({ t: new Date(sd[b.id].getTime() - 1), ic: modeIcon(t.mode), tip: true, txt: `${a.name} → ${b.name}: ${t.text}${t.alt ? ' · of ' + t.alt.toLowerCase() : ''}` });
  }
  const hl = pDT(T.homeLeave); if (hl) get(hl).items.push({ t: hl, ic: '🏠', txt: `${fHM(hl)} vertrek vanaf ${T.home || 'thuis'}` });
  const e = pDate(T.end); if (e) get(e);
  return [...days.values()].sort((a, b) => a.date - b.date).map(d => (d.items.sort((a, b) => a.t - b.t), d));
}
function overlaps() {
  const sd = startDates(), res = {}; const p = planned().filter(s => sd[s.id]);
  for (const a of p) for (const b of p) if (a !== b) {
    const as = sd[a.id], ae = addDays(as, +a.nights || 0), bs = sd[b.id], be = addDays(bs, +b.nights || 0);
    if (as < be && bs < ae) (res[a.id] ||= []).push(b.name);
  }
  return res;
}
function dayOfTrip(d) {
  const s = pDate(T.start), e = pDate(T.end); if (!s) return '';
  if (d < s) { const n = dayDiff(d, s); return `nog ${n} ${n === 1 ? 'dag' : 'dagen'}`; }
  if (e && d > e) return 'afgelopen';
  return `dag ${dayDiff(s, d) + 1}${e ? ' van ' + (dayDiff(s, e) + 1) : ''}`;
}
const modeIcon = m => ({ Bus: '🚌', Vliegtuig: '✈️', Taxi: '🚕', Uber: '🚗', Auto: '🚗', Boot: '⛴️', Trein: '🚆', Colectivo: '🚐' })[m] || '🚐';

// ---------- Koersen (MXN/EUR/USD) ----------
const RK = 'reismap-mexico-rates';
function rates() { try { return JSON.parse(localStorage.getItem(RK)) || null; } catch { return null; } }
async function refreshRates() {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/EUR'); const j = await r.json();
    if (j?.rates?.MXN) { localStorage.setItem(RK, JSON.stringify({ at: Date.now(), r: { EUR: 1, MXN: j.rates.MXN, USD: j.rates.USD } })); return true; }
  } catch {}
  return false;
}
const R = () => rates()?.r || null;
const conv = (v, from, to) => { const r = R(); return r && r[from] && r[to] ? v / r[from] * r[to] : null; };
const money = (v, c) => v == null ? '–' : (c === 'MXN' ? '$' + v.toLocaleString(NL, { maximumFractionDigits: 0 }) + ' MXN' : c === 'EUR' ? '€ ' + v.toLocaleString(NL, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'US$ ' + v.toLocaleString(NL, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const pNum = s => { s = String(s || '').trim().replace(/\s/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const n = parseFloat(s); return isNaN(n) ? null : n; };

// ---------- Weer (Open-Meteo) ----------
const weatherCache = {};
async function weather(lat, lon) {
  const k = lat.toFixed(2) + ',' + lon.toFixed(2); if (weatherCache[k]) return weatherCache[k];
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_hours,precipitation_probability_max&timezone=auto&forecast_days=7`);
    return weatherCache[k] = (await r.json()).daily;
  } catch { return null; }
}

// ---------- Zoeken plaats (Nominatim, Mexico) ----------
async function geocode(q) {
  const known = window.MX && MX.find(q); if (known) return { lat: known.lat, lon: known.lon };
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=${encodeURIComponent(q)}`, { headers: { 'Accept-Language': 'nl,en' } });
    const j = await r.json(); return j[0] ? { lat: +j[0].lat, lon: +j[0].lon } : null;
  } catch { return null; }
}

// ---------- Navigatie ----------
const TABS = [['vandaag', '☀️', 'Vandaag'], ['plan', '🗓️', 'Plan'], ['kaart', '🗺️', 'Kaart'], ['agenda', '📅', 'Agenda'], ['extras', '🧰', "Extra's"]];
let tab = location.hash.slice(1) || 'vandaag';
let extra = 'omrekenen';
const openPast = new Set();
function render() {
  $('#nav').innerHTML = TABS.map(([k, i, l]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}"><span>${i}</span>${l}</button>`).join('');
  const s = pDate(T.start), e = pDate(T.end);
  $('#title').textContent = T.name || 'Reismap Mexico';
  const nb = nightsBooked();
  $('#sub').textContent = [s && e ? `${s.toLocaleDateString(NL, { day: 'numeric', month: 'short' })} – ${e.toLocaleDateString(NL, { day: 'numeric', month: 'short' })}` : 'Importeer je reisschema om te beginnen', dayOfTrip(today()), nb.total ? `${nb.booked}/${nb.total} nachten geboekt` : ''].filter(Boolean).join(' · ');
  $('#fab').style.display = tab === 'extras' && extra === 'omrekenen' ? 'none' : '';
  ({ vandaag: vToday, plan: vPlan, kaart: vMap, agenda: vAgenda, extras: vExtras })[tab]?.();
}
function nightsBooked() {
  const s = pDate(T.start), e = pDate(T.end); if (!s || !e) return { booked: 0, total: 0 };
  let b = 0; for (let d = new Date(s); d < e; d = addDays(d, 1)) if (T.stays.some(x => x.booked && pDate(x.checkIn) <= d && d < pDate(x.checkOut))) b++;
  return { booked: b, total: dayDiff(s, e) };
}
$('#nav').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; location.hash = tab; scrollTo(0, 0); render(); } });

// ---------- Vandaag ----------
function vToday() {
  const d = today(), days = buildDays();
  const info = days.find(x => sameDay(x.date, d));
  let h = '';
  const firstFuture = days.find(x => x.date >= d);
  if (!info && firstFuture && pDate(T.start) > d) h += `<div class="card"><h3>Nog ${dayDiff(d, pDate(T.start))} dagen tot vertrek 🇲🇽</h3><div class="muted">Eerstvolgend: ${dayLabel(firstFuture.date)}</div></div>`;
  if (info) {
    const st = info.stops[0];
    if (st) {
      const stays = stayFor(st.s.id);
      h += `<div class="card"><h3>📍 ${esc(st.s.name)}</h3><div class="muted">Nacht ${st.night} van ${st.nights}${st.night === st.nights ? ' · morgen verder' : ''}</div>`;
      h += stays.length ? stays.map(x => `<div>🛏️ ${esc(x.name)} ${x.booked ? '<span class="badge">geboekt</span>' : '<span class="badge c">concept</span>'}</div>`).join('') : `<div class="warn">⚠️ Nog geen slaapplek</div>${(T.stayOptions || []).some(o => o.stopId === st.s.id) ? `<div class="muted">🛏️ ${T.stayOptions.filter(o => o.stopId === st.s.id).length} opties bij Extra's → Verblijven</div>` : ''}`;
      const pl = window.MX && MX.find(st.s.place || st.s.name); if (pl) h += `<div class="muted" style="margin-top:6px">💡 ${esc(pl.tip)}</div>`;
      h += `<div id="wx" class="muted" style="margin-top:6px"></div></div>`;
      if (st.s.lat) weather(st.s.lat, st.s.lon).then(w => { const el = $('#wx'); if (!w || !el) return; const i = w.time.indexOf(iso(d)); if (i < 0) return; const hrs = w.precipitation_hours[i]; el.textContent = `🌡️ ${Math.round(w.temperature_2m_min[i])}–${Math.round(w.temperature_2m_max[i])}°C · ` + (w.precipitation_sum[i] < 0.5 ? 'droog' : `${w.precipitation_probability_max[i]}% kans op regen, ~${Math.round(hrs)} uur`); });
    }
    if (info.items.length) h += `<div class="card"><h3>Vandaag</h3>${info.items.map(i => `<div class="item"><div class="ic">${i.ic}</div><div class="tx${i.tip ? ' muted' : ''}">${i.tip ? 'Tip: ' : ''}${esc(i.txt)}</div></div>`).join('')}</div>`;
    for (const it of info.items) if (it.leg && legHtml(it.leg)) h += `<div class="card"><h3>${it.ic} ${esc(it.txt)}</h3>${legHtml(it.leg)}</div>`;
    const dn = T.dayNotes?.[fD(d)]; if (dn) h += `<div class="card"><h3>📝 Dagplan</h3>${notesHtml(dn)}</div>`;
    if (st) { const md = T.mustDos.filter(m => m.stopId === st.s.id && !m.at && !m.done); if (md.length) h += `<div class="card"><h3>⭐ Must do's hier</h3>${md.map(m => `<div class="item"><div class="ic">☆</div><div class="tx">${esc(m.text)}</div></div>`).join('')}</div>`; }
  }
  const next = days.filter(x => x.date > d).slice(0, 3);
  if (next.length) h += `<div class="card"><h3>Komende dagen</h3>${next.map(x => `<div class="item"><div class="ic">📆</div><div class="tx"><b>${dayLabel(x.date)}</b> ${esc(x.stops.map(s => s.s.name).join(', '))}<div class="muted">${x.items.map(i => i.ic + ' ' + esc(i.txt)).join('<br>')}</div></div></div>`).join('')}</div>`;
  const r = R(); if (r) h += `<div class="card muted">💱 1 € = $${r.MXN.toFixed(1)} MXN · 1 US$ = $${(r.MXN / r.USD).toFixed(1)} MXN</div>`;
  const imp = `<label class="btn" style="display:block;text-align:center;margin-top:8px">📥 Excel importeren<input type="file" id="xls" accept=".xlsx,.xls" hidden></label><div class="muted" id="xlsmsg" style="margin-top:6px"></div>`;
  if (!T.stops.length) h = `<div class="card"><h3>Welkom 👋</h3><div class="muted">Importeer je reisschema (Excel) om te beginnen, of voeg stops toe met de +.</div>${imp}</div>` + h;
  else h = `<div class="card">${imp}<div class="muted" style="margin-top:4px">Nieuwe versie van je Excel? Importeer opnieuw; uitgaven, paklijst en must do's blijven staan.</div></div>` + h;
  $('#view').innerHTML = h;
  $('#xls').onchange = e => importExcel(e.target.files[0]);
}

// ---------- Plan ----------
function vPlan() {
  const days = buildDays(), d0 = today(), ov = overlaps();
  let h = '';
  const ideas = T.stops.filter(s => s.status === 'idee');
  for (const day of days) {
    const past = day.date < d0, open = !past || openPast.has(iso(day.date));
    h += `<div class="day ${past ? 'past' : ''}" data-day="${iso(day.date)}">${dayLabel(day.date)}${sameDay(day.date, d0) ? ' · vandaag' : ''}${past ? (open ? ' ▾' : ' ▸ ' + esc(day.stops.map(s => s.s.name).join(', '))) : ''}</div>`;
    if (!open) continue;
    let rows = '';
    for (const st of day.stops) if (st.night === 1) rows += `<div class="item" data-stop="${st.s.id}"><div class="ic">📍</div><div class="tx"><b>${esc(st.s.name)}</b> ${badge(st.s)}<div class="muted">${st.nights} nacht(en)${stayFor(st.s.id).length ? ' · ' + esc(stayFor(st.s.id).map(x => x.name).join(', ')) : ' · <span class="warn">geen verblijf</span>'}${ov[st.s.id] ? ` · <span class="warn">overlapt met ${esc(ov[st.s.id].join(', '))}</span>` : ''}</div></div></div>`;
    for (const it of day.items) rows += `<div class="item"><div class="ic">${it.ic}</div><div class="tx${it.tip ? ' muted' : ''}">${it.tip ? 'Tip: ' : ''}${esc(it.txt)}</div></div>`;
    if (!rows && day.stops.length) rows = `<div class="muted">Nacht ${day.stops[0].night}/${day.stops[0].nights} in ${esc(day.stops[0].s.name)}</div>`;
    const dn = T.dayNotes?.[fD(day.date)];
    if (dn) rows += `<details class="dn"><summary>📝 Dagplan${dn.act ? ': ' + esc(dn.act.split('\n')[0].slice(0, 60)) + (dn.act.length > 60 ? '…' : '') : ''}</summary>${notesHtml(dn)}</details>`;
    if (!rows) rows = `<div class="muted">Nog niets gepland</div>`;
    h += `<div class="card">${rows}</div>`;
  }
  const undated = T.stops.filter(s => s.status !== 'idee' && !startDates()[s.id]);
  if (undated.length) h += `<div class="day">Zonder datum</div><div class="card">${undated.map(s => `<div class="item" data-stop="${s.id}"><div class="ic">📍</div><div class="tx"><b>${esc(s.name)}</b> ${badge(s)}</div></div>`).join('')}</div>`;
  if (ideas.length) h += `<div class="day">💡 Ideeën</div><div class="card">${ideas.map((s, i) => `<div class="item" data-stop="${s.id}"><div class="ic">💡${String.fromCharCode(65 + i)}</div><div class="tx"><b>${esc(s.name)}</b><div class="muted">${s.nights} nacht(en)</div></div></div>`).join('')}</div>`;
  h += `<div class="card"><div class="row"><button class="ghost" id="undo">↶ Ongedaan maken</button></div></div>`;
  if (!days.length && !T.stops.length) h = `<div class="card muted">Nog geen planning. Tik op + om een stop toe te voegen, of importeer je Excel bij Extra's → Reis.</div>`;
  $('#view').innerHTML = h;
  $('#view').querySelectorAll('.day.past').forEach(el => el.onclick = () => { const k = el.dataset.day; openPast.has(k) ? openPast.delete(k) : openPast.add(k); vPlan(); });
  $('#view').querySelectorAll('[data-stop]').forEach(el => el.onclick = () => stopDialog(T.stops.find(s => s.id === el.dataset.stop)));
  $('#undo') && ($('#undo').onclick = undo);
  const t = $('#view').querySelector(`[data-day="${iso(d0)}"]`); if (t) t.scrollIntoView({ block: 'start' });
}
const NOTE_KEYS = [['act', '🗓️ Activiteiten'], ['travel', '🚌 Vervoer'], ['advice', '🧭 Reisadvies'], ['food', '🍽️ Eten & drinken'], ['tips', '💡 Tips']];
const nl2br = s => esc(s).replace(/\n/g, '<br>');
const notesHtml = n => NOTE_KEYS.filter(([k]) => n[k]).map(([k, l]) => `<div class="note"><b>${l}</b><div>${nl2br(n[k])}</div></div>`).join('');
const legHtml = l => [['Opties', l.options], ['Duur', l.duration], ['Kosten', l.cost], ['Advies', l.advice], ['Let op', l.note]].filter(x => x[1]).map(([k, v]) => `<div class="note"><b>${k}</b><div>${nl2br(v)}</div></div>`).join('');
const badge = s => s.status === 'idee' ? '<span class="badge i">idee</span>' : isFirm(s) ? '<span class="badge">vast</span>' : '<span class="badge c">concept</span>';

// ---------- Kaart ----------
let map, mapView = 'mijn';
const MODE_STYLE = { Vliegtuig: { color: '#2563eb', dashArray: '2 8' }, Bus: { color: '#0f766e' }, Trein: { color: '#b45309' }, Colectivo: { color: '#0f766e', dashArray: '8 6' }, Taxi: { color: '#6b7280', dashArray: '8 6' }, Uber: { color: '#6b7280', dashArray: '8 6' }, Boot: { color: '#0891b2', dashArray: '8 6' }, Auto: { color: '#6b7280' } };
function pin(lbl, bg) { return L.divIcon({ className: '', html: `<div style="background:${bg};color:#fff;border-radius:14px;min-width:26px;height:26px;padding:0 4px;display:flex;align-items:center;justify-content:center;font-weight:700;border:2px solid #fff;box-shadow:0 1px 3px #0006">${lbl}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }); }
/** Lijn tussen twee punten met vervoersicoon in het midden */
function segment(a, b, mode, html) {
  const st = Object.assign({ weight: 4, opacity: .85 }, MODE_STYLE[mode] || MODE_STYLE.Bus);
  L.polyline([[a.lat, a.lon], [b.lat, b.lon]], st).addTo(map).bindPopup(html);
  L.marker([(a.lat + b.lat) / 2, (a.lon + b.lon) / 2], { icon: L.divIcon({ className: '', html: `<div style="background:var(--card);border-radius:12px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px #0005;font-size:14px">${modeIcon(mode)}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(map).bindPopup(html);
}
function vMap() {
  const routes = (window.MX && MX.routes) || [];
  $('#view').innerHTML = `<div class="chips"><button class="chip ${mapView === 'mijn' ? 'on' : ''}" data-mv="mijn">🗺️ Mijn reis</button>${routes.map((r, i) => `<button class="chip ${mapView === String(i) ? 'on' : ''}" data-mv="${i}">🧭 ${esc(r.name.replace(/\s*\(.*\)/, ''))}</button>`).join('')}</div>
    <div id="map"></div><div class="card muted" id="mapinfo" style="margin-top:10px">Tik op een lijn of icoon voor reistijd en advies. 🚌 bus · ✈️ vlucht (stippel) · 🚆 trein · 🚐 colectivo. Kaartgegevens © OpenStreetMap.</div>`;
  $('#view').querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { mapView = b.dataset.mv; vMap(); });
  if (!window.L) { $('#map').textContent = 'Kaart niet beschikbaar (offline).'; return; }
  map = L.map('map', { zoomControl: false }).setView([21, -99], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
  const all = [];
  if (mapView !== 'mijn' && routes[+mapView]) {
    const r = routes[+mapView], pts = r.stops.map(([n, k]) => Object.assign({ name: n, k }, MX.find(n))).filter(p => p.lat);
    pts.forEach((p, i) => { L.marker([p.lat, p.lon], { icon: pin(i + 1, '#7c3aed') }).addTo(map).bindPopup(`<b>${esc(p.name)}</b> · ${p.k} nachten<br>${esc(p.tip || '')}`); all.push([p.lat, p.lon]); });
    for (let i = 1; i < pts.length; i++) { const t = MX.tip(pts[i - 1], pts[i]) || { mode: 'Bus', text: '' }; segment(pts[i - 1], pts[i], t.mode, `<b>${esc(pts[i - 1].name)} → ${esc(pts[i].name)}</b><br>${esc(t.text)}${t.alt ? '<br>Of: ' + esc(t.alt) : ''}`); }
    $('#mapinfo').innerHTML = `<b>${esc(r.name)}</b><br>${esc(r.why)}<div class="row" style="margin-top:8px"><button class="btn" id="addroute">Als ideeën in mijn Plan zetten</button></div>`;
    $('#addroute').onclick = () => { for (const [n, k] of r.stops) { if (T.stops.some(s => (s.place || s.name) === n)) continue; const p = MX.find(n); T.stops.push({ id: uid(), name: n, place: n, nights: k, arrive: '', status: 'idee', note: '', lat: p?.lat, lon: p?.lon }); } save(); toast('Toegevoegd als ideeën in Plan'); };
  } else {
    const sd = startDates(), seq = planned().filter(s => s.lat && sd[s.id]).sort((a, b) => sd[a.id] - sd[b.id]);
    let n = 0;
    for (const s of T.stops) {
      if (!s.lat) continue;
      const idea = s.status === 'idee'; if (!idea) n++;
      L.marker([s.lat, s.lon], { icon: pin(idea ? '💡' : n, idea ? '#7c3aed' : '#0f766e') }).addTo(map).on('click', () => stopDialog(s));
      all.push([s.lat, s.lon]);
    }
    for (let i = 1; i < seq.length; i++) {
      const a = seq[i - 1], b = seq[i], l = T.legs.find(x => x.from === a.id && x.to === b.id);
      if (l) segment(a, b, l.mode, `<b>${esc(a.name)} → ${esc(b.name)}</b>${l.dep ? ' · ' + esc(l.dep) : ''}${l.booked ? ' ✓ geboekt' : ''}${l.duration ? '<br>⏱️ ' + esc(l.duration) : ''}${l.cost ? '<br>💶 ' + esc(l.cost) : ''}${l.advice ? '<br>' + esc(l.advice) : ''}`);
      else { const t = (window.MX && MX.tip(a, b)) || { mode: 'Bus', text: '' }; segment(a, b, t.mode, `<b>${esc(a.name)} → ${esc(b.name)}</b><br>Tip: ${esc(t.text)}${t.alt ? '<br>Of: ' + esc(t.alt) : ''}`); }
    }
    for (const m of T.mustDos) if (m.lat) L.marker([m.lat, m.lon], { icon: L.divIcon({ className: '', html: '<div style="font-size:20px">⭐</div>', iconSize: [20, 20] }) }).addTo(map).bindPopup(esc(m.text));
  }
  if (all.length) map.fitBounds(all, { padding: [30, 30], maxZoom: 11 });
}

// ---------- Agenda (weekraster) ----------
function vAgenda() {
  const days = buildDays(); if (!days.length) { $('#view').innerHTML = `<div class="card muted">Nog niets om te tonen.</div>`; return; }
  const first = days[0].date, last = days[days.length - 1].date;
  const start = addDays(first, -((first.getDay() + 6) % 7)), end = addDays(last, 6 - ((last.getDay() + 6) % 7));
  const byKey = Object.fromEntries(days.map(d => [iso(d.date), d]));
  const idx = Object.fromEntries(planned().map((s, i) => [s.id, i]));
  const col = i => `hsl(${(i * 47) % 360} 60% 85%)`;
  let h = `<div class="card"><div class="grid">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(x => `<div class="h">${x}</div>`).join('')}`;
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    const info = byKey[iso(d)], st = info?.stops[0];
    const bg = st ? col(idx[st.s.id]) : 'transparent';
    const mark = info ? info.items.map(i => i.ic).join('') : '';
    h += `<div style="background:${bg};${sameDay(d, today()) ? 'outline:2px solid var(--p);' : ''}${info ? '' : 'opacity:.45'}"><b>${d.getDate()}</b> ${mark}<br>${st && st.night === 1 ? esc(st.s.name) : st ? '·' : ''}</div>`;
  }
  h += `</div></div>`;
  h += days.map(d => `<div class="card"><b>${dayLabel(d.date)}</b> <span class="muted">${esc(d.stops.map(s => `${s.s.name} (${s.night}/${s.nights})`).join(', '))}</span>${d.items.map(i => `<div class="muted">${i.ic} ${esc(i.txt)}</div>`).join('')}</div>`).join('');
  $('#view').innerHTML = h;
}

// ---------- Extra's ----------
const EXTRAS = [['omrekenen', '💱 Omrekenen'], ['regelen', '✅ Regelen'], ['verblijf', '🛏️ Verblijven'], ['info', 'ℹ️ Info'], ['routes', '🧭 Routes'], ['budget', '💶 Budget'], ['mustdo', "⭐ Must do's"], ['paklijst', '🎒 Paklijst'], ['reis', '⚙️ Reis']];
let convFrom = 'MXN', convIn = '';
function vExtras() {
  let h = `<div class="chips">${EXTRAS.map(([k, l]) => `<button class="chip ${k === extra ? 'on' : ''}" data-x="${k}">${l}</button>`).join('')}</div><div id="xv"></div>`;
  $('#view').innerHTML = h;
  $('#view').querySelectorAll('[data-x]').forEach(b => b.onclick = () => { extra = b.dataset.x; render(); });
  ({ omrekenen: xConv, routes: xRoutes, regelen: xTodo, verblijf: xStays, info: xInfo, budget: xBudget, mustdo: xMust, paklijst: xPack, reis: xTrip })[extra]();
}
function xConv() {
  const r = R(), at = rates()?.at;
  const quick = convFrom === 'MXN' ? [50, 100, 200, 500, 1000, 2000] : [5, 10, 20, 50, 100, 200];
  $('#xv').innerHTML = `<div class="card">
    <div class="chips">${['MXN', 'EUR', 'USD'].map(c => `<button class="chip ${c === convFrom ? 'on' : ''}" data-c="${c}">Van ${c}</button>`).join('')}</div>
    <input id="cin" inputmode="decimal" placeholder="Bedrag in ${convFrom}" value="${esc(convIn)}" style="font-size:28px">
    <div id="cout" style="margin-top:10px"></div>
    <div class="chips" style="margin-top:8px">${quick.map(q => `<button class="chip" data-q="${q}">${q}</button>`).join('')}</div>
    <div class="muted">${r ? `1 € = $${r.MXN.toFixed(2)} MXN · 1 € = US$ ${r.USD.toFixed(3)}` : 'Nog geen koers – maak verbinding met internet'}${at ? ' · koers van ' + new Date(at).toLocaleString(NL, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</div></div>`;
  const out = () => {
    convIn = $('#cin').value; const v = pNum(convIn);
    $('#cout').innerHTML = ['MXN', 'EUR', 'USD'].filter(c => c !== convFrom).map(c => `<div class="card" style="background:var(--pl);margin:6px 0"><div class="row"><b>${c}</b><div class="big" style="text-align:right">${v == null ? '–' : money(conv(v, convFrom, c), c)}</div></div></div>`).join('');
  };
  $('#cin').oninput = out; out();
  $('#xv').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { convFrom = b.dataset.c; xConv(); });
  $('#xv').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { $('#cin').value = b.dataset.q; out(); });
  if (!at || Date.now() - at > 6 * 3600e3) refreshRates().then(ok => ok && extra === 'omrekenen' && tab === 'extras' && xConv());
}
function xTodo() {
  const L = T.todos || [];
  const urg = u => /kritiek/i.test(u) ? 'warn' : /hoog/i.test(u) ? 'badge c' : 'badge';
  $('#xv').innerHTML = `<div class="card">${L.map(x => `<div class="item"><input type="checkbox" style="width:auto" data-td="${x.id}" ${x.done ? 'checked' : ''}><div class="tx"><details><summary style="${x.done ? 'text-decoration:line-through;color:var(--m)' : ''}"><b>${esc(x.text)}</b>${x.urgency && !x.done ? ` <span class="${urg(x.urgency)}">${esc(x.urgency)}</span>` : ''}</summary><div class="muted">${[x.when && '⏰ ' + esc(x.when), x.where && '📍 ' + esc(x.where), x.why && nl2br(x.why)].filter(Boolean).join('<br>')}</div></details></div></div>`).join('') || '<div class="muted">Niets te regelen. Importeer je Excel bij ⚙️ Reis.</div>'}</div>`;
  $('#xv').querySelectorAll('[data-td]').forEach(c => c.onchange = () => { T.todos.find(x => x.id === c.dataset.td).done = c.checked; save(false); xTodo(); });
}
function xStays() {
  const L = T.stayOptions || []; if (!L.length) { $('#xv').innerHTML = `<div class="card muted">Nog geen verblijfopties. Importeer je Excel bij ⚙️ Reis.</div>`; return; }
  const groups = [...new Set(L.map(x => x.dest))];
  $('#xv').innerHTML = groups.map(g => `<div class="card"><h3>${esc(g)}</h3>${L.filter(x => x.dest === g).map(x => `<details class="dn"><summary><b>${esc(x.name)}</b> ${x.booked ? '<span class="badge">geboekt</span>' : /voorkeur/i.test(x.pref) ? '<span class="badge c">voorkeur</span>' : ''}<div class="muted">${esc([x.type, x.area].filter(Boolean).join(' · '))}</div></summary>
    ${[['Prijs', x.price], ['Rating', x.rating], ['Waarom', x.why]].filter(y => y[1]).map(([k, v]) => `<div class="note"><b>${k}</b><div>${nl2br(v)}</div></div>`).join('')}
    ${/^https?:\/\//.test(x.link) ? `<a class="ghost" style="display:inline-block;margin-top:6px" href="${esc(x.link)}" target="_blank" rel="noopener">Zoeken ↗</a>` : ''}</details>`).join('')}</div>`).join('');
}
function xInfo() {
  const L = T.info || []; if (!L.length) { $('#xv').innerHTML = `<div class="card muted">Nog geen info. Importeer je Excel bij ⚙️ Reis.</div>`; return; }
  $('#xv').innerHTML = L.map(s => `<div class="card"><h3>${esc(s.title)}</h3>${s.intro ? `<div class="muted">${nl2br(s.intro)}</div>` : ''}
    ${s.items.map(it => `<details class="dn"><summary><b>${esc(it.title || '—')}</b></summary>${it.fields.map(([k, v]) => `<div class="note">${k ? `<b>${esc(k)}</b>` : ''}<div>${nl2br(v)}</div></div>`).join('')}</details>`).join('')}</div>`).join('');
}
function xRoutes() {
  const M = window.MX; if (!M) return;
  let h = M.routes.map((r, i) => `<div class="card"><h3>${esc(r.name)}</h3><div class="muted">${esc(r.why)}</div>
    <div style="margin:8px 0">${r.stops.map(([n, k], j) => `${j ? '<div class="muted" style="margin-left:26px">↓ ' + esc((M.tip({ name: r.stops[j - 1][0] }, { name: n }) || {}).text || '') + '</div>' : ''}<div>📍 <b>${esc(n)}</b> <span class="muted">${k} nachten</span></div>`).join('')}</div>
    <button class="ghost" data-route="${i}">Als ideeën toevoegen</button></div>`).join('');
  h += `<div class="card"><h3>Reistijden tussen plaatsen</h3>${M.transfers.map(t => `<div class="item"><div class="ic">${modeIcon(t[2])}</div><div class="tx"><b>${esc(t[0])} → ${esc(t[1])}</b><div class="muted">${esc(t[3])}${t[4] ? ' · of ' + esc(t[4].toLowerCase()) : ''}</div></div></div>`).join('')}
   <div class="muted" style="margin-top:8px">Richttijden. Check de actuele tijden in de ADO-app of de Tren Maya-app.</div></div>`;
  $('#xv').innerHTML = h;
  $('#xv').querySelectorAll('[data-route]').forEach(b => b.onclick = () => {
    const r = M.routes[+b.dataset.route];
    for (const [n, k] of r.stops) { if (T.stops.some(s => (s.place || s.name) === n)) continue; const p = M.find(n); T.stops.push({ id: uid(), name: n, place: n, nights: k, arrive: '', status: 'idee', note: '', lat: p?.lat, lon: p?.lon }); }
    save(); toast('Toegevoegd als ideeën in Plan');
  });
}
function xBudget() {
  const tot = T.expenses.reduce((a, x) => a + (conv(+x.amount, x.cur, 'EUR') ?? 0), 0);
  const ndays = new Set(T.expenses.map(x => toIso(x.date))).size || 1;
  $('#xv').innerHTML = `<div class="card"><h3>Uitgegeven: ${money(tot, 'EUR')}</h3><div class="muted">Gemiddeld ${money(tot / ndays, 'EUR')} per dag${T.dailyBudget ? ` · budget ${money(+T.dailyBudget, 'EUR')}/dag` : ''}</div></div>
  <div class="card"><div class="row"><input id="bam" inputmode="decimal" placeholder="Bedrag"><select id="bcur"><option>MXN</option><option>EUR</option><option>USD</option></select></div>
  <div class="row" style="margin-top:6px"><select id="bcat">${['Eten', 'Drinken', 'Verblijf', 'Vervoer', 'Activiteit', 'Overig'].map(c => `<option>${c}</option>`).join('')}</select><button class="btn" id="badd">Toevoegen</button></div></div>
  <div class="card">${T.expenses.slice().reverse().map(x => `<div class="item"><div class="ic">💶</div><div class="tx">${money(+x.amount, x.cur)} <span class="muted">${esc(x.cat)} · ${esc(x.date)} · ${money(conv(+x.amount, x.cur, 'EUR'), 'EUR')}</span></div><button class="ghost" data-del="${x.id}">✕</button></div>`).join('') || '<div class="muted">Nog geen uitgaven</div>'}</div>`;
  $('#badd').onclick = () => { const v = pNum($('#bam').value); if (!v) return; T.expenses.push({ id: uid(), date: fD(today()), amount: v, cur: $('#bcur').value, cat: $('#bcat').value }); save(); };
  $('#xv').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { T.expenses = T.expenses.filter(x => x.id !== b.dataset.del); save(); });
}
function xMust() {
  $('#xv').innerHTML = `<div class="card">${T.mustDos.map(m => `<div class="item"><input type="checkbox" style="width:auto" data-done="${m.id}" ${m.done ? 'checked' : ''}><div class="tx" data-md="${m.id}"><b>${esc(m.text)}</b>${m.booked ? ' <span class="badge">geboekt</span>' : ''}<div class="muted">${esc(T.stops.find(s => s.id === m.stopId)?.name || 'Algemeen')}${m.at ? ' · ' + esc(m.at) : ''}</div></div></div>`).join('') || '<div class="muted">Nog geen must do\'s. Tik op +.</div>'}</div>`;
  $('#xv').querySelectorAll('[data-done]').forEach(c => c.onchange = () => { T.mustDos.find(m => m.id === c.dataset.done).done = c.checked; save(); });
  $('#xv').querySelectorAll('[data-md]').forEach(el => el.onclick = () => mustDialog(T.mustDos.find(m => m.id === el.dataset.md)));
}
function xPack() {
  $('#xv').innerHTML = `<div class="card"><div class="row"><input id="pin" placeholder="Nieuw item"><button class="btn" id="padd" style="flex:0">+</button></div>
  ${T.packing.map(p => `<div class="item"><input type="checkbox" style="width:auto" data-p="${p.id}" ${p.done ? 'checked' : ''}><div class="tx" style="${p.done ? 'text-decoration:line-through;color:var(--m)' : ''}">${esc(p.text)}</div><button class="ghost" data-pd="${p.id}">✕</button></div>`).join('')}</div>`;
  $('#padd').onclick = () => { const v = $('#pin').value.trim(); if (v) { T.packing.push({ id: uid(), text: v, done: false }); save(); } };
  $('#xv').querySelectorAll('[data-p]').forEach(c => c.onchange = () => { T.packing.find(p => p.id === c.dataset.p).done = c.checked; save(false); });
  $('#xv').querySelectorAll('[data-pd]').forEach(b => b.onclick = () => { T.packing = T.packing.filter(p => p.id !== b.dataset.pd); save(); });
}
function xTrip() {
  $('#xv').innerHTML = `<div class="card"><h3>Reis</h3>
  <label>Naam</label><input id="tn" value="${esc(T.name)}">
  <div class="row"><div><label>Start</label><input type="date" id="ts" value="${toIso(T.start)}"></div><div><label>Einde</label><input type="date" id="te" value="${toIso(T.end)}"></div></div>
  <label>Startpunt (bv. Goor station)</label><input id="th" value="${esc(T.home)}">
  <label>Vertrek vanaf startpunt</label><input type="datetime-local" id="thl" value="${T.homeLeave ? toIso(T.homeLeave) + 'T' + (fHM(pDT(T.homeLeave)) || '00:00') : ''}">
  <label>Dagbudget (€)</label><input id="tb" inputmode="decimal" value="${T.dailyBudget || ''}">
  <button class="btn" id="tsave" style="margin-top:10px">Opslaan</button></div>
  <div class="card"><h3>Gegevens</h3>
  <label>Excel importeren (.xlsx)</label><input type="file" id="xls" accept=".xlsx,.xls,.csv">
  <div class="muted" id="xlsmsg">Reisschema met tabbladen Dagplanning, Transport, Accommodaties, Boekingen vooraf en info. Vervangt stops, verblijven en reizen; uitgaven, paklijst en must do's blijven staan.</div>
  <div class="row" style="margin-top:10px"><button class="ghost" id="bexp">Back-up maken</button><label class="ghost" style="text-align:center;margin:0;padding:8px 12px;border:1px solid var(--b);border-radius:10px;color:var(--t);font-size:15px">Back-up terugzetten<input type="file" id="bimp" accept=".json" hidden></label></div>
  <button class="ghost" id="bwipe" style="margin-top:10px;color:var(--w)">Alles wissen</button></div>
  <div class="card muted">Op iPhone: open deze pagina in Safari → Deel → "Zet op beginscherm". Daarna werkt de app ook offline. Alles blijft op dit toestel.</div>`;
  $('#tsave').onclick = () => {
    const hl = $('#thl').value;
    Object.assign(T, { name: $('#tn').value.trim() || 'Mexico', start: fromIso($('#ts').value), end: fromIso($('#te').value), home: $('#th').value.trim(), homeLeave: hl ? fromIso(hl.slice(0, 10)) + ' ' + hl.slice(11, 16) : '', dailyBudget: pNum($('#tb').value) || 0 });
    save(); toast('Opgeslagen');
  };
  $('#bexp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(T, null, 1)], { type: 'application/json' })); a.download = `reismap-mexico-${iso(today())}.json`; a.click(); };
  $('#bimp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); T = Object.assign(blank(), d); save(); toast('Back-up teruggezet'); } catch { toast('Ongeldig bestand'); } };
  $('#bwipe').onclick = () => { if (confirm('Echt alles wissen? Maak eerst een back-up.')) { T = blank(); save(); } };
  $('#xls').onchange = e => importExcel(e.target.files[0]);
}

// ---------- Excel-import (formaat volgt) ----------
async function importExcel(file) {
  if (!file) return;
  if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); }).catch(() => toast('Kan Excel-lezer niet laden (offline?)'));
  if (!window.XLSX) return;
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const res = window.ExcelImport ? window.ExcelImport(wb, T) : null;
  if (!res) { $('#xlsmsg').textContent = `Gelezen: ${wb.SheetNames.join(', ')}. Het importformaat wordt nog afgestemd op jouw bestand.`; return; }
  if (!confirm('Planning vervangen door de inhoud van dit bestand? (Ongedaan maken kan via Plan)')) return;
  undoStack.push(localStorage.getItem(KEY)); T = res.trip; save(false); toast('Geïmporteerd'); const m = $('#xlsmsg'); if (m) m.textContent = res.msg;
}

// ---------- Dialogen ----------
function dialog(html, onOk) {
  const d = $('#dlg'); d.innerHTML = `<form method="dialog">${html}<div class="row" style="margin-top:14px"><button class="ghost" value="cancel" formnovalidate>Annuleren</button><button class="btn" value="ok">Opslaan</button></div></form>`;
  d.onclose = () => { if (d.returnValue === 'ok') onOk(d); }; d.showModal();
}
function stopDialog(s) {
  const n = s || { id: uid(), name: '', place: '', nights: 1, arrive: '', status: 'concept', note: '' };
  const stays = s ? stayFor(s.id) : [];
  dialog(`<h3>${s ? 'Stop' : 'Nieuwe stop'}</h3>
   <label>Naam</label><input name="name" value="${esc(n.name)}" required>
   <label>Plaats (om te zoeken op de kaart)</label><input name="place" value="${esc(n.place)}" placeholder="bv. Oaxaca">
   <div class="row"><div><label>Aankomst</label><input type="date" name="arrive" value="${toIso(n.arrive)}"></div><div><label>Nachten</label><input name="nights" inputmode="numeric" value="${n.nights}"></div></div>
   <label>Status</label><select name="status">${['vast', 'concept', 'idee'].map(x => `<option ${x === n.status ? 'selected' : ''}>${x}</option>`).join('')}</select>
   <label>Verblijf</label><input name="stay" value="${esc(stays[0]?.name || '')}" placeholder="Naam hostel/hotel">
   <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="booked" style="width:auto" ${stays[0]?.booked ? 'checked' : ''}> Verblijf geboekt</label>
   <label>Notitie</label><textarea name="note" rows="2">${esc(n.note)}</textarea>
   ${s ? `<button type="button" class="ghost" id="sdel" style="margin-top:10px;color:var(--w)">Stop verwijderen</button>` : ''}`,
  async d => {
    const f = d.querySelector('form'), v = k => f.elements[k].value.trim();
    const old = s ? { ...s } : null;
    Object.assign(n, { name: v('name') || v('place'), place: v('place'), arrive: fromIso(v('arrive')), nights: Math.max(0, parseInt(v('nights')) || 0), status: v('status'), note: v('note') });
    if (!s) T.stops.push(n);
    const sn = v('stay');
    if (sn) {
      const st = stays[0] || { id: uid(), stopId: n.id }; if (!stays[0]) T.stays.push(st);
      Object.assign(st, { name: sn, booked: f.elements.booked.checked });
    } else if (stays[0]) T.stays = T.stays.filter(x => x !== stays[0]);
    syncStayDates(); save();
    if ((!n.lat || (old && old.place !== n.place)) && (n.place || n.name)) { const g = await geocode(n.place || n.name); if (g) { Object.assign(n, g); save(false); } else toast('Plaats niet gevonden op de kaart'); }
  });
  const del = $('#sdel'); if (del) del.onclick = () => { if (!confirm('Stop verwijderen?')) return; T.stops = T.stops.filter(x => x.id !== s.id); T.stays = T.stays.filter(x => x.stopId !== s.id); T.legs = T.legs.filter(l => l.from !== s.id && l.to !== s.id); T.mustDos.forEach(m => { if (m.stopId === s.id) m.stopId = null; }); $('#dlg').close(); save(); };
}
/** Verblijf zonder eigen datums volgt de datums van de stop. */
function syncStayDates() { const sd = startDates(); for (const st of T.stays) { const s = T.stops.find(x => x.id === st.stopId); if (!s || !sd[s.id]) continue; if (!st.fixed) { st.checkIn = fD(sd[s.id]); st.checkOut = fD(addDays(sd[s.id], +s.nights || 0)); } } }
function mustDialog(m) {
  const n = m || { id: uid(), text: '', stopId: null, at: '', booked: false, note: '', done: false };
  const dt = pDT(n.at);
  dialog(`<h3>${m ? 'Must do' : 'Nieuwe must do'}</h3>
   <label>Wat</label><input name="text" value="${esc(n.text)}" required>
   <label>Bij stop</label><select name="stop"><option value="">Algemeen</option>${T.stops.map(s => `<option value="${s.id}" ${s.id === n.stopId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
   <label>Datum en tijd (als geboekt)</label><input type="datetime-local" name="at" value="${dt ? iso(dt) + 'T' + fHM(dt) : ''}">
   <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="booked" style="width:auto" ${n.booked ? 'checked' : ''}> Geboekt</label>
   <label>Notitie</label><textarea name="note" rows="2">${esc(n.note)}</textarea>
   ${m ? `<button type="button" class="ghost" id="mdel" style="margin-top:10px;color:var(--w)">Verwijderen</button>` : ''}`,
  async d => {
    const f = d.querySelector('form'), at = f.elements.at.value;
    Object.assign(n, { text: f.elements.text.value.trim(), stopId: f.elements.stop.value || null, at: at ? fromIso(at.slice(0, 10)) + ' ' + at.slice(11, 16) : '', booked: f.elements.booked.checked, note: f.elements.note.value.trim() });
    if (!n.text) return; if (!m) T.mustDos.push(n); save();
    if (!n.lat) { const near = T.stops.find(s => s.id === n.stopId); const g = await geocode(n.text + (near ? ', ' + (near.place || near.name) : '')); if (g) { Object.assign(n, g); save(false); } }
  });
  const del = $('#mdel'); if (del) del.onclick = () => { T.mustDos = T.mustDos.filter(x => x.id !== m.id); $('#dlg').close(); save(); };
}
function flightDialog() {
  dialog(`<h3>Vlucht</h3><div class="row"><div><label>Vluchtnummer</label><input name="nr"></div></div>
   <div class="row"><div><label>Van</label><input name="from" placeholder="AMS"></div><div><label>Naar</label><input name="to" placeholder="MEX"></div></div>
   <label>Vertrek (lokale tijd)</label><input type="datetime-local" name="dep"><label>Aankomst (lokale tijd)</label><input type="datetime-local" name="arr">`,
  d => { const f = d.querySelector('form').elements, dt = x => x ? fromIso(x.slice(0, 10)) + ' ' + x.slice(11, 16) : ''; T.flights.push({ id: uid(), nr: f.nr.value.trim(), from: f.from.value.trim(), to: f.to.value.trim(), dep: dt(f.dep.value), arr: dt(f.arr.value) }); save(); });
}
function legDialog() {
  const opts = T.stops.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  dialog(`<h3>Vervoer</h3><div class="row"><div><label>Van</label><select name="from">${opts}</select></div><div><label>Naar</label><select name="to">${opts}</select></div></div>
   <label>Soort</label><select name="mode">${['Bus', 'Colectivo', 'Vliegtuig', 'Taxi', 'Uber', 'Auto', 'Boot'].map(x => `<option>${x}</option>`).join('')}</select>
   <label>Vertrek</label><input type="datetime-local" name="dep"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="booked" style="width:auto"> Geboekt</label>`,
  d => { const f = d.querySelector('form').elements, x = f.dep.value; T.legs.push({ id: uid(), from: f.from.value, to: f.to.value, mode: f.mode.value, dep: x ? fromIso(x.slice(0, 10)) + ' ' + x.slice(11, 16) : '', booked: f.booked.checked }); save(); });
}
$('#fab').onclick = () => {
  const d = $('#dlg');
  d.innerHTML = `<h3>Toevoegen</h3>${[['stop', '📍 Stop op de route'], ['must', '⭐ Must do / activiteit'], ['flight', '✈️ Vlucht'], ['leg', '🚌 Vervoer tussen stops'], ['exp', '💶 Uitgave']].map(([k, l]) => `<button class="ghost" data-add="${k}" style="display:block;width:100%;margin:6px 0;text-align:left">${l}</button>`).join('')}<button class="ghost" id="addc" style="margin-top:6px">Sluiten</button>`;
  d.onclose = null; d.showModal();
  $('#addc').onclick = () => d.close();
  d.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { d.close(); ({ stop: () => stopDialog(), must: () => mustDialog(), flight: flightDialog, leg: () => T.stops.length > 1 ? legDialog() : toast('Eerst twee stops toevoegen'), exp: () => { tab = 'extras'; extra = 'budget'; render(); } })[b.dataset.add](); });
};

// ---------- Start ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
render();
refreshRates().then(ok => ok && render());
