/* Excel-import voor het reisschema-formaat:
   - Dagplanning: Datum | Dag | Dagnr | Locatie | Accommodatie | Geboekt | Activiteiten | Reizen | Reisadvies | Restaurants & bars | Remarks & tips
   - Transport: Leg | Datum | Van -> naar | Opties | Duur | Kosten | Mijn aanbeveling | Bron / let op | Geboekt
   - Accommodaties: Bestemming | Naam | Type | Ligging | Prijs | Rating | Zoeklink | Waarom | Voorkeur | Geboekt
   - Boekingen vooraf: Wat | Wanneer boeken | Urgentie | Waarom | Waar | Gedaan
   - Overige tabbladen (Plekken, Praktisch, Routekeuzes, Tips): als naslag onder Extra's → Info
   Kolommen worden op kopnaam gezocht, dus de volgorde mag veranderen. */
'use strict';
(function () {
  const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const txt = v => { if (v == null) return ''; const s = String(v).trim(); return s === '-' || s === 'None' ? '' : s; };
  const yes = v => /^(ja|yes|y|x|✓|true|gedaan)$/i.test(txt(v));
  const uidx = () => Math.random().toString(36).slice(2, 10);
  const d2 = n => String(n).padStart(2, '0');
  const fmt = d => `${d2(d.getDate())}-${d2(d.getMonth() + 1)}-${d.getFullYear()}`;
  const MONTHS = { jan: 0, feb: 1, mrt: 2, maa: 2, apr: 3, mei: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dec: 11 };

  function toDate(v) {
    if (v instanceof Date && !isNaN(v)) return new Date(v.getFullYear(), v.getMonth(), v.getDate(), 12);
    if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12); }
    const s = txt(v); let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
    if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], 12);
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12);
    return null;
  }
  /** "3 jan" → datum binnen de reis */
  function shortDate(v, start, end) {
    const d = toDate(v); if (d) return d;
    const m = norm(v).match(/(\d{1,2})\s*([a-z]{3})/); if (!m || !(m[2] in MONTHS) || !start) return null;
    for (const y of [start.getFullYear(), start.getFullYear() + 1]) { const x = new Date(y, MONTHS[m[2]], +m[1], 12); if (x >= start && (!end || x <= end)) return x; }
    return new Date(start.getFullYear(), MONTHS[m[2]], +m[1], 12);
  }
  /** Tabblad → {title, intro, head[], rows[][]} met de kopregel automatisch gevonden */
  function table(ws, must) {
    const a = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
    const isHead = r => r && r.filter(c => txt(c)).length >= 2 && r.filter(c => txt(c)).every(c => norm(c).length < 40);
    let hi = must.length ? a.findIndex(r => isHead(r) && must.every(k => r.some(c => norm(c).startsWith(k)))) : -1;
    if (hi < 0) hi = a.findIndex(isHead);
    if (hi < 0) return null;
    const head = a[hi].map(c => txt(c));
    const pre = a.slice(0, hi).map(r => (r || []).map(txt).filter(Boolean).join(' ')).filter(Boolean);
    return { title: pre[0] || '', intro: pre.slice(1).join('\n'), head, rows: a.slice(hi + 1).filter(r => r && r.some(c => txt(c))) };
  }
  const col = (t, ...keys) => t.head.findIndex(h => keys.some(k => norm(h).startsWith(k)));
  const cell = (r, i) => i < 0 ? '' : r[i];
  /** "Mexico-Stad -> Puebla" → "Puebla" */
  const dest = s => txt(s).split(/\s*(?:->|→)\s*/).pop().trim();
  const key = s => norm(s).replace(/\(.*?\)/g, '').replace(/\b(stad|centro|city|luchthaven)\b/g, '').replace(/[^a-z]/g, '');
  const sameRegion = (a, b) => { const x = key(a), y = key(b); return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x)); };

  window.ExcelImport = function (wb, T) {
    const sheet = n => { const k = wb.SheetNames.find(s => norm(s).startsWith(n)); return k ? wb.Sheets[k] : null; };
    const dp = sheet('dagplanning') && table(sheet('dagplanning'), ['datum', 'locatie']);
    if (!dp) return null;
    const c = { date: col(dp, 'datum'), loc: col(dp, 'locatie'), acc: col(dp, 'accommodatie', 'verblijf'), bk: col(dp, 'geboekt'),
      act: col(dp, 'activiteit'), travel: col(dp, 'reizen', 'vervoer'), adv: col(dp, 'reisadvies'), food: col(dp, 'restaurant', 'eten'), tips: col(dp, 'remark', 'tips', 'opmerking') };
    const days = dp.rows.map(r => ({ d: toDate(cell(r, c.date)), loc: txt(cell(r, c.loc)), acc: txt(cell(r, c.acc)), bk: yes(cell(r, c.bk)), r })).filter(x => x.d);
    if (!days.length) return null;
    days.sort((a, b) => a.d - b.d);

    const keep = { expenses: T.expenses || [], packing: T.packing || [], mustDos: T.mustDos || [], dailyBudget: T.dailyBudget || 0, home: T.home || '', homeLeave: T.homeLeave || '' };
    const N = Object.assign({}, T, { stops: [], stays: [], legs: [], flights: [], dayNotes: {}, info: [], todos: [], stayOptions: [] }, keep);
    const title = txt(dp.title).replace(/^reisschema\s*/i, '').replace(/^[-–:\s]+/, '');
    N.name = title || T.name || 'Mexico';
    N.start = fmt(days[0].d); N.end = fmt(days[days.length - 1].d);

    // Dagnotities
    for (const x of days) {
      const n = { act: txt(cell(x.r, c.act)), travel: txt(cell(x.r, c.travel)), advice: txt(cell(x.r, c.adv)), food: txt(cell(x.r, c.food)), tips: txt(cell(x.r, c.tips)) };
      if (Object.values(n).some(Boolean)) N.dayNotes[fmt(x.d)] = n;
    }
    // Stops: opeenvolgende dagen met dezelfde bestemming; vertrekdag (uitchecken) is geen nacht
    let cur = null;
    days.forEach((x, i) => {
      const isLast = i === days.length - 1;
      if (isLast && (/uitcheck|vertrek|terugreis/i.test(x.acc) || x.loc.split(/->|→/).length > 2)) return;
      const name = dest(x.loc); if (!name) return;
      if (cur && key(cur.name) === key(name)) { cur.nights++; return; }
      const p = window.MX && MX.find(name);
      cur = { id: uidx(), name, place: p ? p.name : name, nights: 1, arrive: fmt(x.d), status: 'concept', note: '', lat: p?.lat, lon: p?.lon };
      N.stops.push(cur);
      const accName = x.acc.replace(/\(geboekt\)/i, '').replace(/\s+-\s+[^-]*$/, '').trim();
      if (accName && !/^(zie|idem|nog|-)/i.test(accName)) N.stays.push({ id: uidx(), stopId: cur.id, name: accName, booked: x.bk, checkIn: fmt(x.d), checkOut: '' });
      if (x.bk) cur.status = 'vast';
    });

    for (const st of N.stays) { const s = N.stops.find(x => x.id === st.stopId); const d = toDate(s.arrive); d.setDate(d.getDate() + s.nights); st.checkOut = fmt(d); }
    // Transport
    const tr = sheet('transport') && table(sheet('transport'), ['leg', 'datum']);
    if (tr) {
      const t = { leg: col(tr, 'leg'), date: col(tr, 'datum'), route: col(tr, 'van'), opt: col(tr, 'opties'), dur: col(tr, 'duur'), cost: col(tr, 'kosten', 'prijs'), rec: col(tr, 'mijn aanbeveling', 'aanbeveling', 'advies'), note: col(tr, 'bron', 'let op'), bk: col(tr, 'geboekt') };
      const s0 = days[0].d, s1 = days[days.length - 1].d;
      for (const r of tr.rows) {
        const route = txt(cell(r, t.route)); if (!route) continue;
        const parts = route.split(/\s*(?:->|→)\s*/); const a = parts[0], b = parts[parts.length - 1];
        const from = N.stops.find(s => sameRegion(s.name, a)), to = N.stops.find(s => sameRegion(s.name, b));
        const d = shortDate(cell(r, t.date), s0, s1);
        const guess = s => /vlucht|vlieg|flight/i.test(s) ? 'Vliegtuig' : /\b(bus|ado|ocC)\b|bus/i.test(s) ? 'Bus' : /trein|tren maya/i.test(s) ? 'Trein' : /colectivo/i.test(s) ? 'Colectivo' : /boot|ferry|veer/i.test(s) ? 'Boot' : /taxi|uber/i.test(s) ? 'Taxi' : '';
        const mode = guess(txt(cell(r, t.rec)).slice(0, 25)) || guess(txt(cell(r, t.leg))) || guess(txt(cell(r, t.opt)).slice(0, 40)) || 'Bus';
        N.legs.push({ id: uidx(), from: from?.id || '', to: (to && to !== from) ? to.id : '', fromName: a, toName: b, mode, dep: d ? fmt(d) : '', booked: yes(cell(r, t.bk)),
          label: txt(cell(r, t.leg)), options: txt(cell(r, t.opt)), duration: txt(cell(r, t.dur)), cost: txt(cell(r, t.cost)), advice: txt(cell(r, t.rec)), note: txt(cell(r, t.note)) });
      }
    }
    // Accommodatie-opties
    const ac = sheet('accommodatie') && table(sheet('accommodatie'), ['bestemming', 'naam']);
    if (ac) {
      const a = { dest: col(ac, 'bestemming'), name: col(ac, 'naam'), type: col(ac, 'type'), area: col(ac, 'ligging'), price: col(ac, 'prijs'), rating: col(ac, 'rating'), link: col(ac, 'zoeklink', 'link'), why: col(ac, 'waarom'), pref: col(ac, 'voorkeur'), bk: col(ac, 'geboekt') };
      for (const r of ac.rows) {
        const name = txt(cell(r, a.name)); if (!name) continue;
        const d = txt(cell(r, a.dest)), stop = N.stops.find(s => sameRegion(s.name, d.replace(/\(.*\)/, '')));
        N.stayOptions.push({ id: uidx(), stopId: stop?.id || '', dest: d, name, type: txt(cell(r, a.type)), area: txt(cell(r, a.area)), price: txt(cell(r, a.price)), rating: txt(cell(r, a.rating)), link: txt(cell(r, a.link)), why: txt(cell(r, a.why)), pref: txt(cell(r, a.pref)), booked: yes(cell(r, a.bk)) });
      }
    }
    // Boekingen vooraf → checklist
    const bv = sheet('boeking') && table(sheet('boeking'), ['wat']);
    if (bv) {
      const b = { what: col(bv, 'wat'), when: col(bv, 'wanneer'), urg: col(bv, 'urgentie'), why: col(bv, 'waarom'), where: col(bv, 'waar'), done: col(bv, 'gedaan') };
      for (const r of bv.rows) { const w = txt(cell(r, b.what)); if (w) N.todos.push({ id: uidx(), text: w, when: txt(cell(r, b.when)), urgency: txt(cell(r, b.urg)), why: txt(cell(r, b.why)), where: txt(cell(r, b.where)), done: yes(cell(r, b.done)) || /gedaan/i.test(txt(cell(r, b.urg))) }); }
    }
    // Overige tabbladen als naslag
    for (const sn of wb.SheetNames) {
      if (/^(dagplanning|transport|accommodatie|boeking)/.test(norm(sn))) continue;
      const t = table(wb.Sheets[sn], []); if (!t) continue;
      N.info.push({ sheet: sn, title: t.title || sn, intro: t.intro, items: t.rows.map(r => ({ title: txt(r[0]), fields: t.head.map((h, i) => [h, txt(r[i])]).slice(1).filter(([, v]) => v) })).filter(x => x.title || x.fields.length) });
    }
    const nl = N.stops.reduce((s, x) => s + x.nights, 0);
    return { trip: N, msg: `Geïmporteerd: ${N.stops.length} stops (${nl} nachten), ${N.legs.length} reizen, ${Object.keys(N.dayNotes).length} dagplannen, ${N.todos.length} te regelen, ${N.stayOptions.length} verblijfopties, ${N.info.length} infotabbladen` };
  };
})();
