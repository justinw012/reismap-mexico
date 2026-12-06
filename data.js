/* Standaardkennis Mexico: plaatsen, reistips tussen plaatsen en klassieke routes.
   Reistijden zijn richtwaarden (bronnen: ADO/Busbud, Rome2Rio, Tren Maya, reisblogs, 2026).
   Altijd de actuele dienstregeling checken in de ADO-app of de Tren Maya-app. */
'use strict';
window.MX = {
  // naam, zoekwoorden, coördinaten, korte tip
  places: [
    ['Mexico-Stad', ['mexico city', 'cdmx', 'ciudad de mexico', 'mexico-stad', 'df'], 19.4326, -99.1332, 'Teotihuacan, Frida Kahlo-museum, Coyoacán, Xochimilco, lucha libre'],
    ['Puebla', ['puebla'], 19.0414, -98.2063, 'Talavera-tegels, mole poblano, dagtrip Cholula (piramide met kerk)'],
    ['Oaxaca', ['oaxaca'], 17.0732, -96.7266, 'Eten en mezcal, Monte Albán, Hierve el Agua, markten'],
    ['Puerto Escondido', ['puerto escondido'], 15.8720, -97.0767, 'Surfstrand Zicatela, lagune met lichtgevend plankton'],
    ['Mazunte', ['mazunte', 'zipolite', 'san agustinillo'], 15.6667, -96.5547, 'Hippie-strandjes, zonsondergang Punta Cometa'],
    ['San Cristóbal de las Casas', ['san cristobal', 'san cristóbal', 'san cris'], 16.7370, -92.6376, 'Koloniaal bergstadje, Sumidero-canyon, dorpen San Juan Chamula'],
    ['Palenque', ['palenque'], 17.5094, -91.9824, 'Maya-ruïnes in de jungle, watervallen Agua Azul en Misol-Ha'],
    ['Campeche', ['campeche'], 19.8301, -90.5349, 'Ommuurde kleurrijke havenstad, Edzná-ruïnes'],
    ['Mérida', ['merida', 'mérida'], 20.9674, -89.5926, 'Koloniale hoofdstad Yucatán, cenotes, Uxmal, Celestún (flamingo’s)'],
    ['Valladolid', ['valladolid'], 20.6896, -88.2011, 'Basis voor Chichén Itzá, Ek Balam en cenotes'],
    ['Chichén Itzá', ['chichen itza', 'chichén itzá', 'chichen'], 20.6843, -88.5678, 'Wereldwonder; vroeg gaan voor de drukte'],
    ['Cancún', ['cancun', 'cancún'], 21.1619, -86.8515, 'Aankomst/vertrek, Isla Mujeres (veerboot 20 min)'],
    ['Playa del Carmen', ['playa del carmen', 'playa'], 20.6296, -87.0739, 'Uitgaan op 5th Avenue, veerboot naar Cozumel'],
    ['Tulum', ['tulum'], 20.2114, -87.4654, 'Ruïnes aan zee, cenotes, beachclubs'],
    ['Bacalar', ['bacalar'], 18.6772, -88.3925, 'Lagune van zeven kleuren, kajakken, zeilboot'],
    ['Holbox', ['holbox', 'chiquila', 'chiquilá'], 21.5214, -87.3790, 'Autovrij eiland, walvishaaien (jun–sep), bioluminescentie'],
    ['Isla Mujeres', ['isla mujeres'], 21.2311, -86.7310, 'Golfkarretje huren, Playa Norte'],
    ['Cozumel', ['cozumel'], 20.4230, -86.9223, 'Duiken en snorkelen op het rif'],
    ['Guanajuato', ['guanajuato'], 21.0190, -101.2574, 'Kleurrijk stadje met tunnels, callejoneadas'],
    ['San Miguel de Allende', ['san miguel de allende', 'san miguel'], 20.9144, -100.7452, 'Mooiste koloniale stadje, rooftopbars'],
    ['Querétaro', ['queretaro', 'querétaro'], 20.5888, -100.3899, 'Aquaduct, wijngebied'],
    ['Guadalajara', ['guadalajara'], 20.6597, -103.3496, 'Mariachi, dagtrip Tequila'],
    ['Huatulco', ['huatulco'], 15.7686, -96.1342, 'Baaien, vliegveld voor de Oaxaca-kust'],
    ['Tuxtla Gutiérrez', ['tuxtla'], 16.7516, -93.1161, 'Vliegveld voor San Cristóbal, Sumidero-canyon'],
  ],
  // [plaats A, plaats B, soort, uitleg, alternatief]
  transfers: [
    ['Mexico-Stad', 'Puebla', 'Bus', 'ADO vanaf TAPO, ±2–2,5 uur', ''],
    ['Mexico-Stad', 'Oaxaca', 'Bus', 'ADO vanaf TAPO, ±6,5 uur (ook nachtbus)', 'Vliegen ±1 uur'],
    ['Puebla', 'Oaxaca', 'Bus', 'ADO, ±4,5 uur', ''],
    ['Mexico-Stad', 'San Miguel de Allende', 'Bus', 'Bus vanaf Terminal Norte, ±4 uur', ''],
    ['Mexico-Stad', 'Querétaro', 'Bus', 'Bus vanaf Terminal Norte, ±3 uur', ''],
    ['Mexico-Stad', 'Guanajuato', 'Bus', 'Bus (Primera Plus/ETN), ±5 uur', ''],
    ['San Miguel de Allende', 'Guanajuato', 'Bus', 'Bus, ±1,5 uur', ''],
    ['Querétaro', 'San Miguel de Allende', 'Bus', 'Bus, ±1 uur', ''],
    ['Mexico-Stad', 'Guadalajara', 'Vliegtuig', 'Vliegen ±1,5 uur', 'Bus ±7 uur'],
    ['Mexico-Stad', 'Cancún', 'Vliegtuig', 'Vliegen ±2,5 uur — over land is het 24+ uur', ''],
    ['Mexico-Stad', 'Mérida', 'Vliegtuig', 'Vliegen ±2 uur', ''],
    ['Mexico-Stad', 'Tuxtla Gutiérrez', 'Vliegtuig', 'Vliegen ±1,5 uur, dan ±1 uur naar San Cristóbal', ''],
    ['Oaxaca', 'Puerto Escondido', 'Colectivo', 'Shuttlebusje over de bergen, ±6–7 uur (bochtig)', 'Vliegen ±45 min'],
    ['Oaxaca', 'Mazunte', 'Colectivo', 'Shuttlebusje, ±6–7 uur', 'Vliegen naar Huatulco + taxi ±1 uur'],
    ['Puerto Escondido', 'Mazunte', 'Colectivo', 'Colectivo of taxi, ±1–1,5 uur', ''],
    ['Mazunte', 'Huatulco', 'Taxi', 'Taxi, ±1 uur', ''],
    ['Oaxaca', 'San Cristóbal de las Casas', 'Bus', 'Nachtbus (OCC/ADO), ±11–12 uur', 'Vliegen via Mexico-Stad naar Tuxtla'],
    ['Puerto Escondido', 'San Cristóbal de las Casas', 'Bus', 'Nachtbus, ±12–13 uur', ''],
    ['San Cristóbal de las Casas', 'Tuxtla Gutiérrez', 'Colectivo', 'Colectivo of taxi, ±1 uur', ''],
    ['San Cristóbal de las Casas', 'Palenque', 'Bus', 'Bochtige bergweg, ±5–9 uur; vaak als tour langs Agua Azul en Misol-Ha. Check vooraf op wegblokkades', ''],
    ['Palenque', 'Campeche', 'Trein', 'Tren Maya, ±4–5 uur', 'Bus ±5,5 uur'],
    ['Palenque', 'Mérida', 'Trein', 'Tren Maya, ±6–7 uur', 'Nachtbus ±8 uur'],
    ['Palenque', 'Bacalar', 'Trein', 'Tren Maya via Escárcega', 'Nachtbus ±8 uur'],
    ['Palenque', 'Cancún', 'Trein', 'Tren Maya (hele dag); slaaprijtuigen op lange ritten', 'Vliegen via Villahermosa'],
    ['Campeche', 'Mérida', 'Trein', 'Tren Maya ±2,3 uur', 'Bus ±2,5 uur'],
    ['Campeche', 'Bacalar', 'Trein', 'Tren Maya via Escárcega', 'Bus ±6 uur'],
    ['Mérida', 'Valladolid', 'Bus', 'ADO ±2,5 uur', 'Tren Maya'],
    ['Mérida', 'Chichén Itzá', 'Bus', 'ADO ±2 uur (of tour)', 'Tren Maya'],
    ['Valladolid', 'Chichén Itzá', 'Colectivo', 'Colectivo of bus ±45 min', ''],
    ['Mérida', 'Cancún', 'Bus', 'ADO ±3¼ uur, ieder uur', 'Tren Maya'],
    ['Valladolid', 'Cancún', 'Bus', 'ADO ±2,5 uur', ''],
    ['Valladolid', 'Tulum', 'Bus', 'ADO ±1,5–2 uur', 'Colectivo via Cobá'],
    ['Cancún', 'Playa del Carmen', 'Bus', 'ADO ±1 uur, elke 15–30 min (ook vanaf vliegveld)', 'Tren Maya'],
    ['Playa del Carmen', 'Tulum', 'Bus', 'ADO ±1 uur', 'Colectivo langs de kust'],
    ['Cancún', 'Tulum', 'Bus', 'ADO ±2 uur', 'Tren Maya'],
    ['Tulum', 'Bacalar', 'Bus', 'ADO ±2,5–3 uur', 'Tren Maya'],
    ['Bacalar', 'Cancún', 'Bus', 'ADO ±5 uur', 'Tren Maya'],
    ['Cancún', 'Holbox', 'Bus', 'ADO naar Chiquilá ±3 uur + veerboot ±30 min', ''],
    ['Valladolid', 'Holbox', 'Bus', 'Bus naar Chiquilá ±2,5 uur + veerboot', ''],
    ['Cancún', 'Isla Mujeres', 'Boot', 'Veerboot ±20 min', ''],
    ['Playa del Carmen', 'Cozumel', 'Boot', 'Veerboot ±45 min', ''],
  ],
  routes: [
    { name: 'Yucatán-rondje (2–3 weken)', stops: [['Cancún', 2], ['Holbox', 3], ['Valladolid', 3], ['Mérida', 4], ['Campeche', 2], ['Bacalar', 3], ['Tulum', 3], ['Playa del Carmen', 2]],
      why: 'Ruïnes, cenotes, koloniale steden en Caribisch strand; alles met ADO of Tren Maya.' },
    { name: 'Mexico-Stad → Oaxaca → kust', stops: [['Mexico-Stad', 4], ['Puebla', 2], ['Oaxaca', 4], ['Puerto Escondido', 4], ['Mazunte', 3]],
      why: 'Stad, eten en mezcal, daarna surfen en strand aan de Pacific.' },
    { name: 'Groot zuiden (3–4 weken)', stops: [['Mexico-Stad', 4], ['Oaxaca', 4], ['San Cristóbal de las Casas', 3], ['Palenque', 2], ['Mérida', 3], ['Valladolid', 2], ['Bacalar', 3], ['Tulum', 3], ['Cancún', 1]],
      why: 'De klassieke backpackersroute van Mexico-Stad naar de Caribische kust.' },
    { name: 'Koloniaal hoogland (1–2 weken)', stops: [['Mexico-Stad', 4], ['Querétaro', 2], ['San Miguel de Allende', 3], ['Guanajuato', 3]],
      why: 'Kleurrijke koloniale stadjes, kort reizen.' },
  ],
};
/** Plaats zoeken op naam (ook met zoekwoorden in langere namen). */
MX.find = function (name) {
  const n = String(name || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!n) return null;
  let best = null;
  for (const p of MX.places) for (const a of [p[0], ...p[1]]) {
    const k = a.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (n === k || n.includes(k)) if (!best || k.length > best.k) best = { p, k: k.length };
  }
  return best ? { name: best.p[0], lat: best.p[2], lon: best.p[3], tip: best.p[4] } : null;
};
/** Reistip tussen twee stops. */
MX.tip = function (a, b) {
  const pa = MX.find(a.place || a.name), pb = MX.find(b.place || b.name);
  if (pa && pb && pa.name !== pb.name) {
    const t = MX.transfers.find(x => (x[0] === pa.name && x[1] === pb.name) || (x[1] === pa.name && x[0] === pb.name));
    if (t) return { mode: t[2], text: t[3], alt: t[4] };
  }
  if (a.lat && b.lat) {
    const km = Math.round(dist(a, b));
    if (km < 25) return { mode: 'Taxi', text: `±${km} km — taxi, Uber/DiDi of colectivo`, alt: '' };
    if (km > 600) return { mode: 'Vliegtuig', text: `±${km} km — vliegen is meestal slim`, alt: 'Nachtbus' };
    return { mode: 'Bus', text: `±${km} km — bus (ADO/OCC), reken ±${Math.max(1, Math.round(km / 65))} uur`, alt: '' };
  }
  return null;
};
function dist(a, b) { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) * 1.25; }
