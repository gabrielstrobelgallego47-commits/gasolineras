// Cálculos sin pantalla: distancias, horarios, rutas y comparación de coches. Se prueban con node pruebas/run.js
const Calculo = (() => {
  const RAD = Math.PI / 180;
  function km(a, b, c, d) { const x = (d - b) * RAD * Math.cos((a + c) / 2 * RAD), y = (c - a) * RAD; return Math.hypot(x, y) * 6371; }

  // ¿Abierta? true, false o null si el horario no se entiende. dia: 0 = lunes; min: minutos desde medianoche
  const LETRAS = 'LMXJVSD';
  function abierta(horario, dia, min) {
    let entendido = false;
    for (const t of String(horario).toUpperCase().split(';')) {
      const m = t.trim().match(/^([LMXJVSD])(?:-([LMXJVSD]))?\s*:\s*(.+)$/); if (!m) continue;
      const a = LETRAS.indexOf(m[1]), b = m[2] ? LETRAS.indexOf(m[2]) : a, toca = d => a <= b ? d >= a && d <= b : d >= a || d <= b, ayer = (dia + 6) % 7;
      if (/24\s*H/.test(m[3])) { entendido = true; if (toca(dia)) return true; continue; }
      for (const r of m[3].matchAll(/(\d{1,2}):(\d\d)\s*-\s*(\d{1,2}):(\d\d)/g)) {
        entendido = true; const i = +r[1] * 60 + +r[2], f = +r[3] * 60 + +r[4];
        if (f > i) { if (toca(dia) && min >= i && min < f) return true; }
        else if (toca(dia) && min >= i || toca(ayer) && min < f) return true;
      }
    }
    return entendido ? false : null;
  }
  function ahora(zona, fecha = new Date()) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zona, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(fecha).map(x => [x.type, x.value]));
    return [['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), +p.hour * 60 + +p.minute];
  }

  // Une puntos [lat, lon] y se queda con uno cada `paso` km; el tercer valor son los km recorridos
  function recorrido(puntos, paso = .3) {
    const s = [[...puntos[0], 0]]; let total = 0, prev = puntos[0];
    for (const p of puntos.slice(1)) {
      const d = km(prev[0], prev[1], p[0], p[1]), n = Math.max(1, Math.ceil(d / 1));
      for (let i = 1; i <= n; i++) { const t = total + d * i / n; if (t - s.at(-1)[2] >= paso) s.push([prev[0] + (p[0] - prev[0]) * i / n, prev[1] + (p[1] - prev[1]) * i / n, t]); }
      total += d; prev = p;
    }
    s.push([...prev, total]); return s;
  }
  // Gasolineras a menos de `ancho` km de la ruta: [{e, sep, en}] con separación y punto kilométrico
  function cercaDeRuta(ruta, lista, ancho) {
    const celda = .1, malla = new Map();
    ruta.forEach(p => { const k = Math.floor(p[0] / celda) + ',' + Math.floor(p[1] / celda); malla.has(k) ? malla.get(k).push(p) : malla.set(k, [p]); });
    const r = Math.ceil(ancho / 7) || 1, out = [];
    for (const e of lista) {
      const a = Math.floor(e.lat / celda), b = Math.floor(e.lon / celda); let sep = Infinity, en = 0;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const p of malla.get((a + i) + ',' + (b + j)) || []) { const d = km(e.lat, e.lon, p[0], p[1]); if (d < sep) { sep = d; en = p[2]; } }
      if (sep <= ancho) out.push({ e, sep, en });
    }
    return out;
  }

  // ---- GPS ----
  const rumbo = (a, b) => (Math.atan2((b[1] - a[1]) * Math.cos((a[0] + b[0]) / 2 * RAD), b[0] - a[0]) / RAD + 360) % 360;
  const acumula = pts => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + km(...pts[i - 1], ...pts[i])); return s; };
  // Punto de la ruta más cercano a la posición. Mira primero cerca del último tramo conocido y, si no encaja, en toda la ruta
  function encaja(pts, ac, lat, lon, i0 = 0) {
    const cx = Math.cos(lat * RAD) * 111.195, cy = 111.195;
    const mejor = (a, b) => { let r = { dist: Infinity }; for (let i = a; i < b; i++) {
      const x1 = (pts[i][1] - lon) * cx, y1 = (pts[i][0] - lat) * cy, dx = (pts[i + 1][1] - pts[i][1]) * cx, dy = (pts[i + 1][0] - pts[i][0]) * cy, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / l)) : 0, d = Math.hypot(x1 + t * dx, y1 + t * dy) * 1000;
      if (d < r.dist) r = { dist: d, i, km: ac[i] + (ac[i + 1] - ac[i]) * t, lat: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, lon: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, rumbo: rumbo(pts[i], pts[i + 1]) };
    } return r; };
    let fin = i0; while (fin < pts.length - 1 && ac[fin] < ac[i0] + 1.5) fin++;
    const cerca = mejor(Math.max(0, i0 - 3), Math.max(fin, Math.min(pts.length - 1, i0 + 1))); return cerca.dist < 50 ? cerca : mejor(0, pts.length - 1);
  }
  const LADO = { 'uturn': 'Cambia de sentido', 'sharp right': 'Gira del todo a la derecha', 'right': 'Gira a la derecha', 'slight right': 'Gira ligeramente a la derecha', 'straight': 'Sigue recto', 'slight left': 'Gira ligeramente a la izquierda', 'left': 'Gira a la izquierda', 'sharp left': 'Gira del todo a la izquierda' };
  const ORD = ['', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava'];
  // Carriles antes de la maniobra: qué dirección tiene cada uno y si sirve. Solo si hay alguno que no sirva
  const carril = (l, mod) => l && l.length > 1 && l.some(x => x.valid) && l.some(x => !x.valid) ? l.map(x => ({ ok: x.valid, dir: x.valid && x.indications.includes(mod) ? mod : x.indications[0] === 'none' ? 'straight' : x.indications[0] })) : null;
  // Las dos carreteras con más kilómetros de la ruta, para distinguirla de las otras
  function nombre(patas) { const m = new Map(); patas.forEach(p => p.steps.forEach(s => { const v = s.ref ? s.ref.split(';')[0].trim() : s.name; if (v) m.set(v, (m.get(v) || 0) + s.distance); })); const l = [...m].sort((a, b) => b[1] - a[1]), t = patas.reduce((a, p) => a + p.distance, 0); return l.slice(0, 2).filter((x, i) => !i || x[1] > t * .15).map(x => x[0]).join(' y '); }
  // Convierte las maniobras de OSRM en indicaciones. Quita las que no piden hacer nada (cambio de nombre de la calle, seguir recto)
  function indicaciones(patas) {
    const out = [], calles = []; let k = 0, t = 0;
    patas.forEach((p, n) => p.steps.forEach(s => {
      const m = s.maneuver, via = s.ref ? s.ref.split(';')[0] : s.name || '', a = via ? ' por ' + via : '', der = /right/.test(m.modifier || ''), izq = /left/.test(m.modifier || '');
      const h = (s.destinations || '').split(':').pop().split(',').map(x => x.trim()).filter(Boolean).slice(0, 2).join(', '), hacia = h ? ' hacia ' + h : a; let txt = '';
      calles.push({ km: k, n: via });
      if (m.type === 'arrive') txt = n < patas.length - 1 ? 'Has llegado a la parada' : 'Has llegado a tu destino';
      else if (/^(roundabout|rotary)$/.test(m.type)) txt = `En la rotonda, toma la ${ORD[m.exit] || m.exit + 'ª'} salida${hacia}`;
      else if (m.type === 'roundabout turn') txt = `En la rotonda, ${(LADO[m.modifier] || 'Sigue recto').toLowerCase()}${a}`;
      else if (m.type === 'off ramp') txt = `Toma la salida${s.exits ? ' ' + s.exits.split(';')[0] : ''}${izq ? ' de la izquierda' : ''}${hacia}`;
      else if (m.type === 'on ramp') txt = `Toma el acceso${der ? ' de la derecha' : izq ? ' de la izquierda' : ''}${hacia}`;
      else if (m.type === 'merge') txt = 'Incorpórate' + (via ? ' a ' + via : '');
      else if (m.type === 'fork') txt = `Mantente ${der ? 'a la derecha' : izq ? 'a la izquierda' : 'en el centro'}${hacia}`;
      else if (m.type === 'end of road') txt = `Al final de la calle, ${(LADO[m.modifier] || 'Sigue recto').toLowerCase()}${a}`;
      else if (/^(turn|continue)$/.test(m.type) && m.modifier !== 'straight') txt = LADO[m.modifier] + a;
      if (txt) out.push({ carriles: carril(s.intersections?.[0]?.lanes, m.modifier), km: k, seg: t, txt, tipo: /round|rotary/.test(m.type) ? 'rotonda' : m.type === 'arrive' ? 'fin' : 'giro', mod: m.modifier || 'straight', salida: m.exit, parada: m.type === 'arrive' ? n : null });
      k += s.distance / 1000; t += s.duration;
    }));
    return { pasos: out, calles, km: k, seg: t };
  }
  const metros = d => d >= 9.95 ? Math.round(d) + ' km' : d >= .95 ? d.toFixed(1).replace('.', ',') + ' km' : d < .03 ? 'Ahora' : (d < .3 ? Math.round(d * 100) * 10 : Math.round(d * 20) * 50) + ' m';
  const dicho = d => d >= .95 ? (Math.round(d * 10) / 10 + (d < 1.05 ? ' kilómetro' : ' kilómetros')).replace('.', ' coma ') : Math.round(d * 20) * 50 + ' metros';

  // Coste de los dos coches durante `anos`. Precios en euros; consumos cada 100 km; pub: % de recarga fuera de casa
  function coches(d) {
    const kwh = d.casa * (1 - d.pub / 100) + d.fuera * d.pub / 100, eKm = d.ce * kwh / 100, gKm = d.cg * d.litro / 100;
    const el = { compra: d.extra - d.ayuda + d.punto, energia: eKm * d.km * d.anos, taller: d.te * d.anos, seguro: d.seg * d.anos };
    const ga = { compra: 0, energia: gKm * d.km * d.anos, taller: d.tg * d.anos, seguro: 0 };
    const suma = o => Object.values(o).reduce((a, b) => a + b, 0), fijo = suma(el) - el.energia - (suma(ga) - ga.energia), porKm = gKm - eKm;
    return { el, ga, te: suma(el), tg: suma(ga), ahorro: suma(ga) - suma(el), cien: [eKm * 100, gKm * 100], fijoE: suma(el) - el.energia, fijoG: suma(ga) - ga.energia, eKm, gKm,
      // Km al año en los que cuestan lo mismo. siempre: gana el mismo coche con cualquier kilometraje
      corte: porKm * fijo > 0 ? fijo / (porKm * d.anos) : null, siempre: porKm * fijo > 0 ? null : porKm > 0 || fijo < 0 ? 'e' : 'g' };
  }

  // Litros, kWh y euros de una ruta. Un enchufable hace primero `autonomia` km con luz; eur es null si falta el precio del litro
  function gasto({ km, litros, kwh, autonomia, precioL, precioK }) {
    const e = kwh ? Math.min(km, autonomia) : 0, k = e * kwh / 100, l = (km - e) * litros / 100;
    return { kwh: k, l, eur: l && !(precioL > 0) ? null : k * precioK + (l ? l * precioL : 0) };
  }

  // Cuánto se aparta cada día de la semana de la media de su semana, en céntimos. serie: [[AAAA-MM-DD, milésimas]]
  function porDia(serie) {
    const m = new Map(serie), s = Array.from({ length: 7 }, () => [0, 0]);
    for (const [f, v] of serie) {
      const t = Date.parse(f), w = []; for (let i = -3; i <= 3; i++) { const x = m.get(new Date(t + i * 864e5).toISOString().slice(0, 10)); if (x) w.push(x); }
      if (w.length < 7) continue; const c = s[(new Date(t).getUTCDay() + 6) % 7]; c[0] += v - w.reduce((a, b) => a + b) / 7; c[1]++;
    }
    return s.map(([t, n]) => n ? t / n / 10 : null);
  }
  // Festivos de toda España (no los autonómicos ni locales). fecha: AAAA-MM-DD. El Viernes Santo sale del domingo de Pascua
  function festivo(f) {
    const a = +f.slice(0, 4), g = a % 19, c = a / 100 | 0, h = (c - (c / 4 | 0) - ((8 * c + 13) / 25 | 0) + 19 * g + 15) % 30, i = h - (h / 28 | 0) * (1 - (29 / (h + 1) | 0) * ((21 - g) / 11 | 0)), j = (a + (a / 4 | 0) + i + 2 - c + (c / 4 | 0)) % 7, l = i - j;
    const mes = 3 + ((l + 40) / 44 | 0), dia = l + 28 - 31 * (mes / 4 | 0), santo = new Date(Date.UTC(a, mes - 1, dia - 2)).toISOString().slice(5, 10);
    return ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25', santo].includes(f.slice(5, 10));
  }
  return { festivo, gasto, nombre, rumbo, acumula, encaja, indicaciones, metros, dicho, km, abierta, ahora, recorrido, cercaDeRuta, coches, porDia };
})();
if (typeof module !== 'undefined') module.exports = Calculo;
