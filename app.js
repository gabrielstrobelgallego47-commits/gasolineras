// Datos, buscador, lista y mapa. viaje.js, cuando.js y coche.js usan estas mismas funciones.
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const FUEL = ['Gasolina 95', 'Gasolina 98', 'Diésel', 'Diésel premium', 'Autogás (GLP)', 'Cargador eléctrico'];
const ELEC = 5; // en los cargadores p[5] es 1000 menos la potencia, así que ordenar de menor a mayor pone antes los más rápidos
const COLOR = ['#e4faff', '#6fd3ff', '#3a97ff', '#2a5fe6', '#4a48b8']; // las baratas son las luces que más brillan
const PROV = { '01': 'Álava', '02': 'Albacete', '03': 'Alicante', '04': 'Almería', '05': 'Ávila', '06': 'Badajoz', '07': 'Baleares', '08': 'Barcelona', '09': 'Burgos', 10: 'Cáceres', 11: 'Cádiz', 12: 'Castellón', 13: 'Ciudad Real', 14: 'Córdoba', 15: 'A Coruña', 16: 'Cuenca', 17: 'Girona', 18: 'Granada', 19: 'Guadalajara', 20: 'Gipuzkoa', 21: 'Huelva', 22: 'Huesca', 23: 'Jaén', 24: 'León', 25: 'Lleida', 26: 'La Rioja', 27: 'Lugo', 28: 'Madrid', 29: 'Málaga', 30: 'Murcia', 31: 'Navarra', 32: 'Ourense', 33: 'Asturias', 34: 'Palencia', 35: 'Las Palmas', 36: 'Pontevedra', 37: 'Salamanca', 38: 'Santa Cruz de Tenerife', 39: 'Cantabria', 40: 'Segovia', 41: 'Sevilla', 42: 'Soria', 43: 'Tarragona', 44: 'Teruel', 45: 'Toledo', 46: 'Valencia', 47: 'Valladolid', 48: 'Bizkaia', 49: 'Zamora', 50: 'Zaragoza', 51: 'Ceuta', 52: 'Melilla' };
const MARCAS = [['Repsol', /REPSOL/], ['Moeve / Cepsa', /MOEVE|CEPSA/], ['BP', /^BP\b/], ['Shell', /SHELL/], ['Galp', /GALP/], ['Plenergy', /PLENERGY|PLENOIL/], ['Ballenoil', /BALLENOIL/], ['Petroprix', /PETROPRIX/], ['Carrefour', /CARREFOUR/], ['Alcampo', /ALCAMPO/], ['Eroski', /EROSKI/], ['Avia', /^AVIA\b/], ['Petronor', /PETRONOR/], ['Campsa', /CAMPSA/], ['Q8', /\bQ8\b/], ['Disa', /^DISA\b/], ['Meroil', /MEROIL/], ['Esclat / Bonpreu', /ESCLAT|BONPREU/], ['E.Leclerc', /LECLERC/]];
const eur = n => (n / 1000).toLocaleString('es-ES', { minimumFractionDigits: 3 }) + ' €', num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' });
const llano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const bonito = s => s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(\/.\-"'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;
const punto = e => ({ tipo: 'punto', n: e.rot, lat: e.lat, lon: e.lon });
const texto = (e, f) => f === ELEC ? num(e.kw) + ' kW' : eur(e.p[f]);
const lugares = f => f === ELEC ? D.C : D.E, porId = id => D.E.find(e => String(e.id) === String(id)) || D.C.find(e => String(e.id) === String(id));
const mapsIr = e => `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lon}&travelmode=driving`;

const D = { v: '', fecha: '', visto: null, vivo: false, E: [], C: [], T: [], fechaC: '', sitios: [], medias: [], cortes: [], min: [] };
let zona = { tipo: 'todo' }, elegida = null, marcaMapa = null;

/* ---------- datos ---------- */
function carga(j) {
  D.v = j.v; D.fecha = j.fecha;
  D.E = j.e.filter(x => x[8]).map(x => { const m = j.mun[x[3]]; return { id: x[0], rot: bonito(x[1]) || 'Gasolinera', R: x[1].toUpperCase(), dir: bonito(x[2]), mun: m[0], prov: m[1], cp: x[4], lat: x[5], lon: x[6], hor: x[7], p: x[9] }; });
  FUEL.slice(0, ELEC).forEach((_, i) => {
    const s = D.E.map(e => e.p[i]).filter(Boolean).sort((a, b) => a - b), q = f => s[Math.floor(s.length * f)];
    D.min[i] = q(.5) * .65; const ok = s.filter(x => x >= D.min[i] && x < q(.5) * 2);
    D.medias[i] = ok.reduce((a, b) => a + b, 0) / ok.length; D.cortes[i] = [.2, .4, .6, .8].map(q);
  });
  const g = new Map();
  for (const e of D.E) { const k = e.mun + '|' + e.prov; g.has(k) ? g.get(k).push(e) : g.set(k, [e]); }
  const medio = (l, c) => l.map(e => e[c]).sort((a, b) => a - b)[l.length >> 1];
  D.sitios = [...g].map(([k, l]) => { const [m, p] = k.split('|'); return { tipo: 'punto', n: `${m} (${PROV[p]})`, corto: m, prov: p, q: llano(m), lat: medio(l, 'lat'), lon: medio(l, 'lon'), t: l.length }; });
}
// Cargadores: se piden solo la primera vez que hacen falta
let cargando = null;
function cargaC() {
  const pon = j => { D.fechaC = j.fecha; D.min[ELEC] = 1; D.cortes[ELEC] = [850, 950, 978, 2000]; D.C = j.c.map(x => ({ id: x[0], rot: x[1] ? bonito(x[1].replace(/,? (clientes|x way|soluciones energéticas|charging services|services|spain|españa|srl)\b.*$/i, '')) : 'Cargador', R: '', dir: bonito(x[2]), mun: x[3], prov: x[4].slice(0, 2), cp: x[4], lat: x[5], lon: x[6], hor: x[7], n: x[8], kw: x[9], con: x[10], p: [0, 0, 0, 0, 0, 1000 - Math.min(x[9], 900)] })); };
  return cargando ??= (async () => { for (const u of ['api/cargadores', 'cargadores.json']) try { const r = await fetch(u); if (!r.ok) throw 0; pon(await r.json()); return; } catch {} cargando = null; throw new Error('sin cargadores'); })();
}
// Incidencias de tráfico de la DGT
let traido = 0;
async function traeTrafico() {
  if (Date.now() - traido < 11e4) return; traido = Date.now();
  try { const r = await fetch('api/trafico'); if (!r.ok) throw 0; const j = await r.json(); D.horaT = Date.now(); D.T = j.t.map((x, i) => ({ id: x.slice(2, 9).join(), txt: x[0], g: x[1], via: x[2].replace(/^V[SG]-|-[DI]$/g, ''), pk: x[3], mun: x[4], lat: x[5], lon: x[6], fin: [x[7], x[8]], dir: x[9], i })); }
  catch { if (Date.now() - (D.horaT || 0) > 9e5) D.T = []; }
  pintaTrafico(); dispatchEvent(new Event('trafico'));
}
const donde = t => [t.via, t.pk && `km ${t.pk.replace('.', ',')}`, t.mun].filter(Boolean).join(', ');
// Las que pillan en una ruta ya troceada (Calculo.recorrido) y en tu sentido, por orden de paso
function traficoEn(camino) {
  const l = Calculo.cercaDeRuta(camino, D.T, .12).filter(x => { if (x.e.dir == null) return true; const k = Math.max(1, camino.findIndex(p => p[2] >= x.en)), a = camino[Math.max(0, k - 3)], b = camino[Math.min(camino.length - 1, k + 3)]; return Math.abs((Calculo.rumbo(a, b) - x.e.dir + 540) % 360 - 180) < 100; }).sort((a, b) => a.en - b.en), v = [];
  for (const x of l) if (!v.some(y => y.e.txt === x.e.txt && y.e.via === x.e.via && Math.abs(y.en - x.en) < 1)) v.push(x); return v;
}
const vale = (e, f) => e.p[f] >= D.min[f];
const mediaDe = (f, prov) => { const l = D.E.filter(e => vale(e, f) && (!prov || e.prov === prov)); return l.length ? l.reduce((a, e) => a + e.p[f], 0) / l.length : null; };
function hora(f) { const m = /(\d+)\/(\d+)\/(\d+) (\d+):(\d+)/.exec(f || ''); if (!m) return ''; const hoy = new Date().toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' }), d = [m[1].padStart(2, 0), m[2].padStart(2, 0), m[3]].join('/'); return (d === hoy ? 'hoy' : 'el ' + d) + ' a las ' + m[4] + ':' + m[5]; }
function estado() { $('estado').textContent = fuel() === ELEC && D.C.length ? `${num(D.C.length)} sitios con cargador, según la DGT el ${D.fechaC.split('-').reverse().join('/')}.` : D.E.length ? `${num(D.E.length)} gasolineras. ${D.vivo ? 'Precios oficiales, último cambio ' + hora(D.fecha) : 'Precios guardados, último cambio ' + hora(D.fecha)}.` : 'No se han podido cargar los precios. Lo intento otra vez en un minuto.'; }

// Si la web no puede leer los precios, los pide el navegador al Ministerio (pesa 12 MB: como mucho una vez cada media hora y nunca con el ahorro de datos)
let directo = 0;
async function traeDirecto() {
  if (Date.now() - directo < 18e5 || navigator.connection?.saveData) throw 0; directo = Date.now();
  const j = await (await fetch('https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/', { headers: { accept: 'application/json' } })).json();
  const n = x => parseFloat(String(x || '').replace(',', '.')) || 0, mun = [], pos = {}, C = ['Precio Gasolina 95 E5', 'Precio Gasolina 98 E5', 'Precio Gasoleo A', 'Precio Gasoleo Premium', 'Precio Gases licuados del petróleo'];
  const e = j.ListaEESSPrecio.map(x => { const k = x.IDMunicipio + '|' + x.IDProvincia; if (!(k in pos)) pos[k] = mun.push([x.Municipio, x.IDProvincia]) - 1; return [+x.IDEESS, x['Rótulo'].trim(), x['Dirección'].trim(), pos[k], x['C.P.'], n(x.Latitud), n(x['Longitud (WGS84)']), x.Horario, x['Tipo Venta'] === 'R' ? 0 : 1, C.map(c => Math.round(n(x[c]) * 1000))]; }).filter(x => x[5] && x[6] && x[9].some(Boolean));
  if (e.length < 5000) throw 0; return { v: 'directo', fecha: j.Fecha, mun, e };
}
async function trae() {
  try {
    let j; try { const r = await fetch('api/precios' + (D.vivo ? '?v=' + D.v : '')); if (!r.ok) throw 0; j = await r.json(); if (!j.e && !j.igual) throw 0; } catch { j = await traeDirecto(); }
    if (j.e) { carga(j); D.vivo = true; pinta(false); dispatchEvent(new Event('precios')); } else D.fecha = j.fecha;
    D.visto = Date.now();
  } catch { if (D.vivo && Date.now() - D.visto > 36e5) D.vivo = false; }
  estado();
}

/* ---------- lugares ---------- */
function sugiere(t, conProv) {
  const q = llano(t); if (q.length < 2) return [];
  const p = conProv ? Object.entries(PROV).filter(([, n]) => llano(n).startsWith(q)).map(([id, n]) => ({ tipo: 'prov', id, n: 'Provincia de ' + n })) : [];
  return [...D.sitios.filter(s => s.q.startsWith(q)).sort((a, b) => b.t - a.t), ...D.sitios.filter(s => !s.q.startsWith(q) && s.q.includes(q)).sort((a, b) => b.t - a.t)].slice(0, 10).concat(p);
}
function lugar(t, conProv) {
  const q = llano(t); if (!q) return null;
  const cp = /^\d{5}$/.test(q) && D.E.filter(e => e.cp === q || e.cp.slice(0, 4) === q.slice(0, 4)).sort((a, b) => (b.cp === q) - (a.cp === q))[0];
  if (cp) return { tipo: 'punto', n: 'código postal ' + q, corto: q, lat: cp.lat, lon: cp.lon };
  const l = sugiere(t.replace(/\s*\(.*/, '').replace(/^provincia de /i, ''), conProv), ex = l.find(s => llano(s.n) === q) || D.sitios.find(s => llano(s.n) === q);
  return ex || l.find(s => s.q === q) || l[0] || null;
}
// Direcciones: CartoCiudad, el buscador oficial del Instituto Geográfico Nacional
const CARTO = 'https://www.cartociudad.es/geocoder/api/geocoder/';
async function calles(t) {
  if (llano(t).length < 5) return [];
  const j = await (await fetch(CARTO + 'candidates?limit=6&q=' + encodeURIComponent(t), { signal: AbortSignal.timeout(8000) })).json();
  return (Array.isArray(j) ? j : []).filter(x => x.address && !/^(provincia|comunidad|expendeduria)/i.test(x.type)).map(x => ({ tipo: 'punto', n: bonito(x.address.split(',')[0].replace(/\s+\[.*?\]/, '')) + (x.muni && !llano(x.address.split(',')[0]).includes(llano(x.muni)) ? ', ' + x.muni : ''), lat: x.lat, lon: x.lng, ref: x }));
}
// Algunas calles vienen sin coordenadas: hay que pedirlas aparte
async function situa(s) {
  if (!s || s.lat || !s.ref) return s?.lat || s?.tipo === 'prov' ? s : null;
  const x = await (await fetch(`${CARTO}find?id=${encodeURIComponent(s.ref.id)}&type=${encodeURIComponent(s.ref.type)}&q=${encodeURIComponent(s.ref.address)}`, { signal: AbortSignal.timeout(8000) })).json();
  return x.lat ? { ...s, lat: x.lat, lon: x.lng } : null;
}
// Lista de sugerencias bajo un campo. El sitio elegido queda en elegido[id]
const elegido = {};
function completa(id, conProv, alElegir) {
  const c = $(id), ul = document.createElement('ul'); let op = [], n = -1, reloj, turno = 0;
  ul.className = 'suger'; ul.id = 'l-' + id; ul.hidden = true; ul.setAttribute('role', 'listbox'); c.parentNode.append(ul); c.setAttribute('role', 'combobox'); c.setAttribute('aria-controls', ul.id); c.setAttribute('aria-expanded', 'false');
  const cierra = () => { ul.hidden = true; n = -1; c.setAttribute('aria-expanded', 'false'); c.removeAttribute('aria-activedescendant'); };
  const pinta = () => { ul.innerHTML = op.map((s, i) => `<li role="option" id="l-${id}-${i}" aria-selected="${i === n}">${esc(s.n)}</li>`).join(''); ul.hidden = !op.length; c.setAttribute('aria-expanded', String(!!op.length)); if (n >= 0) c.setAttribute('aria-activedescendant', `l-${id}-${n}`); };
  const elige = i => { elegido[id] = op[i]; c.value = op[i].n; turno++; clearTimeout(reloj); cierra(); alElegir?.(); };
  c.addEventListener('input', () => {
    elegido[id] = null; n = -1; const t = c.value, mio = ++turno, sit = sugiere(t, conProv).slice(0, 5); op = sit; pinta(); clearTimeout(reloj);
    reloj = setTimeout(async () => { try { const l = await calles(t); if (mio === turno && document.activeElement === c) { op = [...sit, ...l.filter(x => !sit.some(s => llano(s.corto || s.n) === llano(x.n)))].slice(0, 9); pinta(); } } catch {} }, 350);
  });
  c.addEventListener('keydown', e => { if (ul.hidden) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); n = (n + (e.key === 'ArrowDown' ? 1 : -1) + op.length) % op.length; pinta(); } else if (e.key === 'Enter' && n >= 0) { e.preventDefault(); elige(n); } else if (e.key === 'Escape') cierra(); });
  c.addEventListener('keydown', e => { if (e.key === 'Enter') { turno++; clearTimeout(reloj); cierra(); } });
  ul.addEventListener('pointerdown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); elige([...ul.children].indexOf(li)); } }); c.addEventListener('blur', cierra);
}
// Del texto de un campo a un sitio con coordenadas: lo elegido, un municipio exacto, una dirección o lo más parecido
async function resuelve(id, conProv) {
  const t = $(id).value; if (elegido[id]) { const s = await situa(elegido[id]).catch(() => null); if (s) return s; }
  const s = lugar(t, conProv), q = llano(t); if (s && (s.q === q || llano(s.n) === q || /^\d{5}$/.test(q))) return s;
  try { for (const x of (await calles(t)).slice(0, 3)) { const y = await situa(x); if (y) return y; } } catch {}
  return s;
}
const aqui = () => new Promise((ok, mal) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ tipo: 'punto', n: 'Tu ubicación', lat: p.coords.latitude, lon: p.coords.longitude }), mal, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }) : mal());

/* ---------- lista ---------- */
const fuel = () => +$('fuel').value;
function abierta(e) { const [d, m] = Calculo.ahora(e.prov === '35' || e.prov === '38' ? 'Atlantic/Canary' : 'Europe/Madrid'); return Calculo.abierta(e.hor, d, m); }
function filtra() {
  const f = fuel(), marca = MARCAS.find(m => m[0] === $('marca').value), r = +$('radio').value, ab = $('abiertas').checked;
  const kw = +$('kw').value;
  let l = lugares(f).filter(e => vale(e, f) && (f === ELEC ? e.kw >= kw : !marca || marca[1].test(e.R)) && (zona.tipo !== 'prov' || e.prov === zona.id));
  l.forEach(e => { e.km = zona.tipo === 'punto' ? Calculo.km(zona.lat, zona.lon, e.lat, e.lon) : null; });
  if (zona.tipo === 'punto') l = l.filter(e => e.km <= r);
  if (ab) l = l.filter(e => abierta(e) === true);
  const o = zona.tipo === 'punto' ? $('orden').value : 'precio', coste = e => f === ELEC ? e.km + (e.kw >= 150 ? 0 : e.kw >= 50 ? 3 : 12) : e.p[f] * (40 + e.km * 2 * 1.3 * .065);
  return l.sort(o === 'km' ? (a, b) => a.km - b.km : o === 'compensa' ? (a, b) => coste(a) - coste(b) : (a, b) => a.p[f] - b.p[f] || (a.km ?? 0) - (b.km ?? 0));
}
const tomas = e => `${e.n} ${e.n === 1 ? 'toma' : 'tomas'}${e.con ? ', ' + e.con : ''}`;
let tope = 0, Viaje = null; // Viaje lo rellena viaje.js
function pinta(encuadra = true) {
  if (!D.E.length || fuel() === ELEC && !D.C.length) return;
  const enRuta = Viaje?.lista?.(); if (enRuta) encuadra = false;
  if (encuadra || !tope) tope = innerWidth <= 860 ? 8 : 40;
  const f = fuel(), l = filtra(), punto = zona.tipo === 'punto';
  $('radio').disabled = $('orden').disabled = !punto;
  const el = f === ELEC, media = l.reduce((a, e) => a + e.p[f], 0) / l.length, min = l.reduce((a, e) => Math.min(a, e.p[f]), Infinity);
  $('c-marca').hidden = el; $('c-kw').hidden = !el; $('orden').options[0].textContent = el ? 'Potencia' : 'Precio';
  $('cifras').innerHTML = l.length ? el ? `<div><b>${num(l.length)}</b>sitios para cargar</div><div><b>${num(l.filter(e => e.kw >= 50).length)}</b>rápidos, de 50 kW o más</div>` : `<div><b>${eur(min)}</b>la más barata</div><div><b>${eur(Math.round(media))}</b>media de ${num(l.length)}</div>` : '';
  $('lista').innerHTML = l.length ? l.slice(0, tope).map(e => { const a = abierta(e); return `<li data-id="${e.id}"${e.id === elegida ? ' class="sel"' : ''}><div><button class="ver" type="button">${esc(e.rot)}</button><small>${esc(e.dir)}, ${esc(e.mun)}</small>${el ? `<small>${tomas(e)}</small>` : ''}<small>${e.km != null ? num(e.km, 1) + ' km. ' : ''}${a === true ? '<span class="si">Abierta</span>' : a === false ? '<span class="no">Cerrada ahora</span>' : esc(e.hor)}</small></div><div><div class="precio">${texto(e, f)}</div><div class="maps"><button type="button" class="enl" data-gps="${e.id}">GPS</button> <a href="${mapsIr(e)}" target="_blank" rel="noopener">Google Maps</a></div></div></li>`; }).join('') + (l.length > tope ? '<li><button type="button" class="mas-l">Ver más</button></li>' : '') : `<li><div>No hay ${el ? 'cargadores' : 'gasolineras con ' + FUEL[f].toLowerCase()} que cumplan lo que buscas.${punto ? ' Prueba con más distancia.' : ''}</div></li>`;
  const c = D.cortes[f];
  $('leyenda').innerHTML = (el ? ['150 kW o más', 'de 50 a 149', 'de 22 a 49', 'menos de 22'] : ['hasta ' + eur(c[0]), 'hasta ' + eur(c[1]), 'hasta ' + eur(c[2]), 'hasta ' + eur(c[3]), 'más']).map((t, i) => `<span><i style="background:${COLOR[i]};color:${COLOR[i]}"></i>${t}</span>`).join('');
  puntos(enRuta || l, f); if (encuadra) enfoca(l);
}

/* ---------- mapa ---------- */
const ESPANA = [[35.9, -9.4], [43.85, 4.4]];
const map = L.map('map', { preferCanvas: true, zoomControl: false, tapHold: true, zoomSnap: .5, minZoom: 4, maxZoom: 18 }).fitBounds(ESPANA);
L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
map.createPane('fondo').style.zIndex = 150; map.createPane('ruta').style.zIndex = 390;
// Mapa base del IGN pasado a noche: cada tono de gris se cambia por un azul (las carreteras, que son blancas, quedan encendidas)
const NOCHE = (() => {
  const P = [[0, 236, 244, 255], [90, 190, 212, 248], [150, 116, 150, 212], [195, 28, 48, 90], [222, 12, 22, 46], [240, 9, 17, 37], [247, 13, 25, 52], [252, 34, 60, 112], [255, 58, 98, 168]], t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let k = 1; while (P[k][0] < i) k++; const [a, b] = [P[k - 1], P[k]], q = (i - a[0]) / (b[0] - a[0]), c = n => Math.round(a[n] + (b[n] - a[n]) * q); t[i] = 255 << 24 | c(3) << 16 | c(2) << 8 | c(1); } return t;
})(), MAR = (255 << 24 | 20 << 16 | 7 << 8 | 3) >>> 0;
const Noche = L.TileLayer.extend({ createTile(coords, listo) {
  const c = document.createElement('canvas'), img = new Image(); c.width = c.height = 256; c.setAttribute('role', 'presentation'); img.crossOrigin = 'anonymous';
  img.onload = () => { try { const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256), o = new Uint32Array(d.data.buffer), p = d.data; for (let i = 0, j = 0; i < o.length; i++, j += 4) { const l = (p[j] * 3 + p[j + 1] * 6 + p[j + 2]) / 10 | 0; o[i] = l > 185 && p[j + 2] - p[j] > 10 ? MAR : NOCHE[l]; } x.putImageData(d, 0, 0); listo(null, c); } catch (e) { listo(e, c); } };
  img.onerror = () => listo(new Error('tesela'), c); img.src = this.getTileUrl(coords); return c;
} });
const teselas = () => new Noche('https://www.ign.es/wmts/ign-base?layer=IGNBase-gris&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}', { maxZoom: 18, attribution: '© Instituto Geográfico Nacional' });
// De lejos manda la noche y las luces; al acercarse aparece el mapa
const base = teselas().addTo(map), tenue = () => base.setOpacity(map.getZoom() < 6 ? .4 : map.getZoom() < 7.5 ? .6 : 1); tenue(); map.on('zoomend', tenue);
fetch('provincias.json').then(r => r.json()).then(g => { const lienzo = L.canvas({ pane: 'fondo' }), pon = style => L.geoJSON(g, { pane: 'fondo', renderer: lienzo, interactive: false, style }).addTo(map); for (const [weight, opacity] of [[26, .05], [15, .1], [7, .22], [3, .6]]) pon({ fill: false, color: '#3f8bff', weight, opacity, lineJoin: 'round' }); pon({ fillColor: '#081329', fillOpacity: 1, color: '#1c3364', weight: 1 }); }).catch(() => {});
// Las gasolineras son luces: de lejos se suman unas a otras, como las ciudades vistas desde el espacio
const brillo = {}, halo = (c, n) => brillo[c + n] ??= (() => { const k = document.createElement('canvas'); k.width = k.height = n; const x = k.getContext('2d'), m = n / 2, g = x.createRadialGradient(m, m, 0, m, m, m); [[0, 'ff'], [.16, 'e6'], [.34, '66'], [.62, '1f'], [1, '00']].forEach(([p, a]) => g.addColorStop(p, c + a)); x.fillStyle = g; x.fillRect(0, 0, n, n); return k; })(); // un dibujo por color y tamaño, para no reescalar en cada punto
let encendido = 1;
// save/restore una sola vez por repintado: hacerlo en cada una de las 11.000 luces frenaba mucho el móvil
const Luces = L.Canvas.extend({ _draw() { this._ctx.save(); L.Canvas.prototype._draw.call(this); this._ctx.restore(); },
  // De lejos los halos son manchas suaves: pintarlos a media resolución en pantallas densas cuesta la cuarta parte y se ve igual
  _update() { if (this._map._animatingZoom && this._bounds) return; L.Renderer.prototype._update.call(this); const b = this._bounds, k = this._container, t = b.getSize(), m = this._m = L.Browser.retina && this._map.getZoom() >= 9 ? 2 : 1; L.DomUtil.setPosition(k, b.min); k.width = m * t.x; k.height = m * t.y; k.style.width = t.x + 'px'; k.style.height = t.y + 'px'; if (m > 1) this._ctx.scale(m, m); this._ctx.translate(-b.min.x, -b.min.y); this.fire('update'); }, _updateCircle(l) {
  if (!this._drawing || l._empty() || !this._bounds.intersects(l._pxBounds)) return; const x = this._ctx, p = l._point, lejos = map.getZoom() < 9; let a = 1, h = l._halo();
  if (encendido < 1) { const q = Math.min(1, Math.max(0, (encendido * 1.35 - l.options.lejania) / .35)); if (!q) return; a = q; h *= 1 + 1.6 * (1 - q); }
  x.globalAlpha = a * (lejos ? Math.min(.8, .3 + (map.getZoom() - 5) * .17) : .6); x.globalCompositeOperation = 'lighter'; x.drawImage(halo(l.options.fillColor, Math.max(4, Math.round(h * 2 * this._m))), p.x - h, p.y - h, h * 2, h * 2);
  if (!lejos) { x.globalCompositeOperation = 'source-over'; x.globalAlpha = a; x.beginPath(); x.arc(p.x, p.y, l._radius, 0, 7); x.fillStyle = l.options.fillColor; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#02040b'; x.stroke(); }
} });
const Luz = L.CircleMarker.extend({ _halo() { return this._radius * (map.getZoom() < 9 ? 3 : 2.6); }, _updateBounds() { const r = this._halo() * 1.1; this._pxBounds = new L.Bounds(this._point.subtract([r, r]), this._point.add([r, r])); } }), luces = new Luces({ tolerance: 4 });
// Al abrir, España se enciende desde Madrid hacia fuera
function enciende() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t0 = performance.now(); encendido = 0;
  const paso = t => { encendido = Math.min(1, Math.max(0, (t - t0) / 1700)); if (luces._ctx) { luces._redrawBounds = null; luces._redraw(); } if (encendido < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso); setTimeout(() => { if (encendido < 1) { encendido = 1; if (luces._ctx) { luces._redrawBounds = null; luces._redraw(); } } }, 4000);
}
// El panel flota sobre el mapa: lo que se encuadra tiene que caber en lo que queda a la vista
const margen = () => innerWidth > 860 && !$('mapa').classList.contains('plegado') ? 432 : 0, encuadraEn = (b, o) => { const alto = innerWidth > 860 ? 80 : 14; return map.fitBounds(b, { paddingTopLeft: [margen() + 24, alto], paddingBottomRight: [24, innerWidth > 860 ? 50 : 14], ...o }); };
const centraEn = (p, z = map.getZoom(), o) => map.setView(map.unproject(map.project(p, z).subtract([margen() / 2, 0]), z), z, o);
const capa = L.layerGroup().addTo(map), etis = L.layerGroup().addTo(map); let actuales = [], fActual = 0;
const tono = (v, f) => { const i = D.cortes[f].findIndex(c => v <= c); return COLOR[i < 0 ? 4 : i]; };
function puntos(l, f) {
  capa.clearLayers(); actuales = l; fActual = f; const r = tamano();
  for (let i = l.length - 1; i >= 0; i--) { const e = l[i]; new Luz([e.lat, e.lon], { renderer: luces, radius: r, stroke: false, fillColor: tono(e.p[f], f), lejania: Math.min(1, Calculo.km(40.42, -3.7, e.lat, e.lon) / 750) }).on('click', () => muestra(e)).addTo(capa); }
  etiquetas();
}
const tamano = () => { const z = map.getZoom(); return z < 6 ? 1.25 : z < 7 ? 1.9 : z < 8 ? 2.6 : z < 10 ? 4 : 6; };
function etiquetas() {
  etis.clearLayers(); const b = map.getBounds(), usados = [];
  const ver = actuales.filter(e => b.contains([e.lat, e.lon])).sort((a, c) => a.p[fActual] - c.p[fActual]);
  ver.slice(0, map.getZoom() >= 12 ? 400 : 60).some((e, i) => {
    const p = map.latLngToContainerPoint([e.lat, e.lon]); if (usados.some(u => Math.abs(u.x - p.x) < 62 && Math.abs(u.y - p.y) < 26)) return false;
    usados.push(p); L.marker([e.lat, e.lon], { keyboard: false, icon: L.divIcon({ className: 'eti', html: `<b${i ? '' : ' class="top1"'} style="top:-9px">${texto(e, fActual).replace(' €', '')}</b>` }), zIndexOffset: i ? 0 : 1000 }).on('click', () => muestra(e)).addTo(etis);
    return usados.length >= (map.getZoom() >= 12 ? 60 : 12);
  });
}
map.on('zoomend', () => capa.eachLayer(c => c.setRadius(tamano()))); map.on('moveend', etiquetas);
const senales = L.layerGroup().addTo(map), senal = (t, gira) => L.divIcon({ className: 'sen' + (gira ? ' gira' : ''), iconSize: [26, 24], html: `<svg viewBox="0 0 26 24"><path d="M13 2 24.5 22H1.5Z" fill="${t.g === 3 ? '#ff4a36' : t.g === 2 ? '#ffb02e' : '#0a152b'}" stroke="${t.g === 1 ? '#f2a65a' : '#02040b'}" stroke-width="2" stroke-linejoin="round"/><path d="M13 9v6.5M13 18.5v.6" stroke="${t.g === 1 ? '#f2a65a' : '#02040b'}" stroke-width="2.4" stroke-linecap="round"/></svg>` });
function pintaTrafico() {
  senales.clearLayers(); const ruta = Viaje?.trafico?.(), b = map.getBounds(); if (!ruta && map.getZoom() < 9) return;
  (ruta || D.T.filter(t => b.contains([t.lat, t.lon])).slice(0, 80)).forEach(t => L.marker([t.lat, t.lon], { icon: senal(t), title: t.txt, zIndexOffset: 500 }).bindPopup(`<strong>${esc(t.txt)}</strong><small>${esc(donde(t))}</small><small>Según la DGT</small>`).addTo(senales));
}
map.on('moveend', pintaTrafico);
function enfoca(l) {
  if (zona.tipo === 'todo' || !l.length) return encuadraEn(ESPANA);
  if (zona.tipo === 'punto') { const r = +$('radio').value; return encuadraEn(L.latLng(zona.lat, zona.lon).toBounds(r * 2000)); }
  encuadraEn(L.latLngBounds(l.map(e => [e.lat, e.lon])).pad(.05));
}
function muestra(e) {
  elegida = e.id; document.querySelectorAll('#lista li').forEach(li => li.classList.toggle('sel', li.dataset.id === String(e.id)));
  const a = abierta(e);
  L.popup({ maxWidth: 290, autoPanPaddingTopLeft: [margen() + 12, 70], offset: [0, -6] }).setLatLng([e.lat, e.lon]).setContent(`<strong>${esc(e.rot)}</strong><small>${esc(e.dir)}, ${esc(e.mun)}</small><small>${a == null ? '' : a ? '<span class="si">Abierta.</span> ' : '<span class="no">Cerrada ahora.</span> '}${esc(e.hor)}</small>${e.kw ? `<table><tr><td>Potencia máxima</td><td>${num(e.kw)} kW</td></tr><tr><td>Tomas</td><td>${e.n}</td></tr><tr><td>Conector</td><td>${esc(e.con)}</td></tr></table><small>Precio y si está libre: <a href="https://www.mapareve.es/" target="_blank" rel="noopener">mapa REVE</a></small>` : `<table>${e.p.map((p, i) => p ? `<tr><td>${FUEL[i]}</td><td>${eur(p)}</td></tr>` : '').join('')}</table>`}<div class="bot"><button type="button" class="lleno" data-gps="${e.id}">Ir con el GPS</button>${Viaje?.boton?.(e) || ''}<a class="ir2" href="${mapsIr(e)}" target="_blank" rel="noopener">Abrir en Google Maps</a></div>`).openOn(map);
}

/* ---------- controles ---------- */
const guarda = (k, v) => { try { localStorage.setItem('gas-' + k, v); } catch {} }, lee = k => { try { return localStorage.getItem('gas-' + k); } catch { return null; } };
const aviso = t => { $('aviso').textContent = t; $('aviso').hidden = !t; };
$('marca').insertAdjacentHTML('beforeend', MARCAS.map(m => `<option>${m[0]}</option>`).join(''));
async function cambiaF() { if (fuel() === ELEC && !D.C.length) { $('estado').textContent = 'Cargando los cargadores…'; try { await cargaC(); } catch { Motor.falla(); aviso('No se han podido cargar los cargadores. Prueba otra vez en un momento.'); } } estado(); pinta(false); dispatchEvent(new Event('precios')); }
function modo(m) { $('mapa').dataset.modo = m; document.querySelectorAll('.modos button').forEach(b => b.setAttribute('aria-pressed', b.dataset.modo === m)); map.invalidateSize(); if (D.E.length) pinta(false); pintaTrafico(); }
document.querySelector('.modos').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; modo(b.dataset.modo); dispatchEvent(new Event('modo')); if (b.dataset.modo === 'cerca' && D.E.length) pinta(); });
for (const k of ['fuel', 'radio', 'orden', 'marca', 'kw']) { const v = lee(k); if (v != null && [...$(k).options].some(o => o.value === v)) $(k).value = v; $(k).addEventListener('change', () => { guarda(k, $(k).value); k === 'fuel' ? cambiaF() : pinta(k === 'radio'); }); }
$('abiertas').addEventListener('change', () => pinta(false));
completa('lugar', true, () => busca());
let turnoB = 0;
async function busca() {
  if (vigia != null) sueltaMovil(); const t = $('lugar').value, mio = ++turnoB; aviso(''); map.closePopup();
  if (!t.trim()) zona = { tipo: 'todo' }; else { const z = await resuelve('lugar', true); if (mio !== turnoB) return; if (!z) return aviso(`No encuentro «${t}». Prueba a escribir también el municipio.`); zona = z; $('lugar').value = z.n[0].toUpperCase() + z.n.slice(1); }
  guarda('lugar', $('lugar').value); pinta();
}
$('buscar').addEventListener('submit', e => { e.preventDefault(); busca(); }); $('lugar').addEventListener('search', busca);
// «Cerca de mí»: el mapa y la lista siguen la posición del móvil mientras te mueves
let vigia = null, centrado = true;
function sueltaMovil() { if (vigia != null) navigator.geolocation.clearWatch(vigia); vigia = null; $('cerca').setAttribute('aria-pressed', 'false'); $('cerca').textContent = 'Cerca de mí'; $('centra').hidden = true; marcaMapa?.remove(); marcaMapa = null; if ($('lugar').placeholder === 'Tu ubicación') $('lugar').placeholder = 'Toda España'; }
function mueve(p) {
  const { latitude: lat, longitude: lon, accuracy: prec } = p.coords, nueva = !marcaMapa; if (!nueva && prec > 1000) return;
  if (nueva) { marcaMapa = L.circleMarker([lat, lon], { radius: 9, color: '#fff', weight: 3, fillColor: '#1f7bff', fillOpacity: 1 }).bindTooltip('Estás aquí').addTo(map); $('lugar').value = ''; guarda('lugar', ''); $('lugar').placeholder = 'Tu ubicación'; } else { marcaMapa.setLatLng([lat, lon]); marcaMapa.bringToFront(); }
  if (nueva || zona.tipo !== 'punto' || Calculo.km(zona.lat, zona.lon, lat, lon) > .25) { zona = { tipo: 'punto', n: 'tu ubicación', lat, lon }; Viaje?.lista?.() || pinta(nueva); marcaMapa.bringToFront(); }
  if (!nueva && centrado) centraEn([lat, lon]);
}
$('cerca').addEventListener('click', () => {
  aviso(''); if (vigia != null) { sueltaMovil(); zona = { tipo: 'todo' }; return pinta(); }
  const no = e => { if (marcaMapa && e?.code !== 1) return; sueltaMovil(); aviso('No he podido saber dónde estás. Da permiso de ubicación en el navegador o escribe tu municipio.'); };
  if (!navigator.geolocation) return no(); turnoB++; centrado = true; $('cerca').setAttribute('aria-pressed', 'true'); $('cerca').textContent = 'Siguiéndote';
  vigia = navigator.geolocation.watchPosition(mueve, no, { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
});
map.on('dragstart', () => { if (vigia != null) { centrado = false; $('centra').hidden = false; } });
$('centra').addEventListener('click', () => { centrado = true; $('centra').hidden = true; if (marcaMapa) centraEn(marcaMapa.getLatLng(), Math.max(map.getZoom(), 13)); });
$('lista').addEventListener('click', ev => { if (ev.target.closest('.mas-l')) { tope += 30; return pinta(false); } if (!ev.target.closest('.ver')) return; const e = porId(ev.target.closest('li').dataset.id); centraEn([e.lat, e.lon], Math.max(map.getZoom(), 14), { animate: false }); muestra(e); if (innerWidth <= 860) $('map').scrollIntoView({ block: 'center' }); });

(async () => {
  const copia = fetch('precios.json').then(r => r.json()).then(j => { if (!D.vivo) { carga(j); return true; } }).catch(() => {});
  if (Calculo.festivo(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format())) { $('festivo').textContent = 'Hoy es festivo. Los horarios son los de un día normal: confirma que está abierta antes de desviarte.'; $('festivo').hidden = false; }
  const vivo = trae(); await Promise.race([copia.then(ok => ok || vivo), vivo.then(() => D.E.length ? 1 : copia)]);
  $('lugar').value = lee('lugar') || ''; enciende(); pinta();
  estado(); dispatchEvent(new Event('precios')); if (fuel() === ELEC) cambiaF();
  traeTrafico(); setInterval(() => { if (!document.hidden) { trae(); traeTrafico(); } }, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) traeTrafico(); if (!document.hidden && Date.now() - (D.visto || 0) > 60000) trae(); });
})();
