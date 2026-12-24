// Datos, buscador, lista y mapa. viaje.js, cuando.js y coche.js usan estas mismas funciones.
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const FUEL = ['Gasolina 95', 'Gasolina 98', 'Diésel', 'Diésel premium', 'Autogás (GLP)'];
const COLOR = ['#0b5d42', '#69ab90', '#ece5cb', '#e3a24a', '#a34409'];
const PROV = { '01': 'Álava', '02': 'Albacete', '03': 'Alicante', '04': 'Almería', '05': 'Ávila', '06': 'Badajoz', '07': 'Baleares', '08': 'Barcelona', '09': 'Burgos', 10: 'Cáceres', 11: 'Cádiz', 12: 'Castellón', 13: 'Ciudad Real', 14: 'Córdoba', 15: 'A Coruña', 16: 'Cuenca', 17: 'Girona', 18: 'Granada', 19: 'Guadalajara', 20: 'Gipuzkoa', 21: 'Huelva', 22: 'Huesca', 23: 'Jaén', 24: 'León', 25: 'Lleida', 26: 'La Rioja', 27: 'Lugo', 28: 'Madrid', 29: 'Málaga', 30: 'Murcia', 31: 'Navarra', 32: 'Ourense', 33: 'Asturias', 34: 'Palencia', 35: 'Las Palmas', 36: 'Pontevedra', 37: 'Salamanca', 38: 'Santa Cruz de Tenerife', 39: 'Cantabria', 40: 'Segovia', 41: 'Sevilla', 42: 'Soria', 43: 'Tarragona', 44: 'Teruel', 45: 'Toledo', 46: 'Valencia', 47: 'Valladolid', 48: 'Bizkaia', 49: 'Zamora', 50: 'Zaragoza', 51: 'Ceuta', 52: 'Melilla' };
const MARCAS = [['Repsol', /REPSOL/], ['Moeve / Cepsa', /MOEVE|CEPSA/], ['BP', /^BP\b/], ['Shell', /SHELL/], ['Galp', /GALP/], ['Plenergy', /PLENERGY|PLENOIL/], ['Ballenoil', /BALLENOIL/], ['Petroprix', /PETROPRIX/], ['Carrefour', /CARREFOUR/], ['Alcampo', /ALCAMPO/], ['Eroski', /EROSKI/], ['Avia', /^AVIA\b/], ['Petronor', /PETRONOR/], ['Campsa', /CAMPSA/], ['Q8', /\bQ8\b/], ['Disa', /^DISA\b/], ['Meroil', /MEROIL/], ['Esclat / Bonpreu', /ESCLAT|BONPREU/], ['E.Leclerc', /LECLERC/]];
const eur = n => (n / 1000).toLocaleString('es-ES', { minimumFractionDigits: 3 }) + ' €', num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' });
const llano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const bonito = s => s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(\/.\-"'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;
const punto = e => ({ tipo: 'punto', n: e.rot, lat: e.lat, lon: e.lon });
const mapsIr = e => `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lon}&travelmode=driving`;

const D = { v: '', fecha: '', visto: null, vivo: false, E: [], sitios: [], medias: [], cortes: [], min: [] };
let zona = { tipo: 'todo' }, elegida = null, marcaMapa = null;

/* ---------- datos ---------- */
function carga(j) {
  D.v = j.v; D.fecha = j.fecha;
  D.E = j.e.filter(x => x[8]).map(x => { const m = j.mun[x[3]]; return { id: x[0], rot: bonito(x[1]) || 'Gasolinera', R: x[1].toUpperCase(), dir: bonito(x[2]), mun: m[0], prov: m[1], cp: x[4], lat: x[5], lon: x[6], hor: x[7], p: x[9] }; });
  FUEL.forEach((_, i) => {
    const s = D.E.map(e => e.p[i]).filter(Boolean).sort((a, b) => a - b), q = f => s[Math.floor(s.length * f)];
    D.min[i] = q(.5) * .65; const ok = s.filter(x => x >= D.min[i] && x < q(.5) * 2);
    D.medias[i] = ok.reduce((a, b) => a + b, 0) / ok.length; D.cortes[i] = [.2, .4, .6, .8].map(q);
  });
  const g = new Map();
  for (const e of D.E) { const k = e.mun + '|' + e.prov; g.has(k) ? g.get(k).push(e) : g.set(k, [e]); }
  const medio = (l, c) => l.map(e => e[c]).sort((a, b) => a - b)[l.length >> 1];
  D.sitios = [...g].map(([k, l]) => { const [m, p] = k.split('|'); return { tipo: 'punto', n: `${m} (${PROV[p]})`, corto: m, prov: p, q: llano(m), lat: medio(l, 'lat'), lon: medio(l, 'lon'), t: l.length }; });
}
const vale = (e, f) => e.p[f] >= D.min[f];
const mediaDe = (f, prov) => { const l = D.E.filter(e => vale(e, f) && (!prov || e.prov === prov)); return l.length ? l.reduce((a, e) => a + e.p[f], 0) / l.length : null; };
function hora(f) { const m = /(\d+)\/(\d+)\/(\d+) (\d+):(\d+)/.exec(f || ''); if (!m) return ''; const hoy = new Date().toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' }), d = [m[1].padStart(2, 0), m[2].padStart(2, 0), m[3]].join('/'); return (d === hoy ? 'hoy' : 'el ' + d) + ' a las ' + m[4] + ':' + m[5]; }
function estado() { $('estado').textContent = D.E.length ? `${num(D.E.length)} gasolineras. ${D.vivo ? 'Precios oficiales, último cambio ' + hora(D.fecha) : 'Precios guardados, último cambio ' + hora(D.fecha)}.` : 'No se han podido cargar los precios. Lo intento otra vez en un minuto.'; }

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
  let l = D.E.filter(e => vale(e, f) && (!marca || marca[1].test(e.R)) && (zona.tipo !== 'prov' || e.prov === zona.id));
  l.forEach(e => { e.km = zona.tipo === 'punto' ? Calculo.km(zona.lat, zona.lon, e.lat, e.lon) : null; });
  if (zona.tipo === 'punto') l = l.filter(e => e.km <= r);
  if (ab) l = l.filter(e => abierta(e) === true);
  const o = zona.tipo === 'punto' ? $('orden').value : 'precio', coste = e => e.p[f] * (40 + e.km * 2 * 1.3 * .065);
  return l.sort(o === 'km' ? (a, b) => a.km - b.km : o === 'compensa' ? (a, b) => coste(a) - coste(b) : (a, b) => a.p[f] - b.p[f] || (a.km ?? 0) - (b.km ?? 0));
}
let tope = 0;
function pinta(encuadra = true) {
  if (!D.E.length) return;
  if (encuadra || !tope) tope = innerWidth <= 860 ? 8 : 40;
  const f = fuel(), l = filtra(), punto = zona.tipo === 'punto';
  $('radio').disabled = $('orden').disabled = !punto;
  const media = l.reduce((a, e) => a + e.p[f], 0) / l.length, min = l.reduce((a, e) => Math.min(a, e.p[f]), Infinity);
  $('cifras').innerHTML = l.length ? `<div><b>${eur(min)}</b>la más barata</div><div><b>${eur(Math.round(media))}</b>media de ${num(l.length)}</div>` : '';
  $('lista').innerHTML = l.length ? l.slice(0, tope).map(e => { const a = abierta(e); return `<li data-id="${e.id}"${e.id === elegida ? ' class="sel"' : ''}><div><button class="ver" type="button">${esc(e.rot)}</button><small>${esc(e.dir)}, ${esc(e.mun)}</small><small>${e.km != null ? num(e.km, 1) + ' km. ' : ''}${a === true ? '<span class="si">Abierta</span>' : a === false ? '<span class="no">Cerrada ahora</span>' : esc(e.hor)}</small></div><div><div class="precio">${eur(e.p[f])}</div><div class="maps"><button type="button" class="enl" data-gps="${e.id}">GPS</button> <a href="${mapsIr(e)}" target="_blank" rel="noopener">Google Maps</a></div></div></li>`; }).join('') + (l.length > tope ? '<li><button type="button" class="mas-l">Ver más</button></li>' : '') : `<li><div>No hay gasolineras con ${FUEL[f].toLowerCase()} que cumplan lo que buscas.${punto ? ' Prueba con más distancia.' : ''}</div></li>`;
  const c = D.cortes[f];
  $('leyenda').innerHTML = ['hasta ' + eur(c[0]), 'hasta ' + eur(c[1]), 'hasta ' + eur(c[2]), 'hasta ' + eur(c[3]), 'más'].map((t, i) => `<span><i style="background:${COLOR[i]}"></i>${t}</span>`).join('');
  puntos(l, f); if (encuadra) enfoca(l);
}

/* ---------- mapa ---------- */
const ESPANA = [[35.9, -9.4], [43.85, 4.4]];
const map = L.map('map', { preferCanvas: true, zoomSnap: .5, minZoom: 4, maxZoom: 18 }).fitBounds(ESPANA);
map.createPane('fondo').style.zIndex = 150; map.createPane('ruta').style.zIndex = 390;
const teselas = () => L.tileLayer('https://www.ign.es/wmts/ign-base?layer=IGNBase-gris&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}', { maxZoom: 18, attribution: '© Instituto Geográfico Nacional' });
teselas().addTo(map);
fetch('provincias.json').then(r => r.json()).then(g => L.geoJSON(g, { pane: 'fondo', renderer: L.canvas({ pane: 'fondo' }), interactive: false, style: { fillColor: '#fafbf9', fillOpacity: 1, color: '#b9c4be', weight: 1 } }).addTo(map)).catch(() => {});
const capa = L.layerGroup().addTo(map), etis = L.layerGroup().addTo(map); let actuales = [], fActual = 0;
const tono = (v, f) => { const i = D.cortes[f].findIndex(c => v <= c); return COLOR[i < 0 ? 4 : i]; };
function puntos(l, f) {
  capa.clearLayers(); actuales = l; fActual = f; const r = tamano();
  for (let i = l.length - 1; i >= 0; i--) { const e = l[i]; L.circleMarker([e.lat, e.lon], { radius: r, weight: .8, color: '#1b2320', opacity: .6, fillColor: tono(e.p[f], f), fillOpacity: 1 }).on('click', () => muestra(e)).addTo(capa); }
  etiquetas();
}
const tamano = () => { const z = map.getZoom(); return z < 6 ? 2.4 : z < 8 ? 3.5 : z < 10 ? 5 : 7; };
function etiquetas() {
  etis.clearLayers(); const b = map.getBounds(), usados = [];
  const ver = actuales.filter(e => b.contains([e.lat, e.lon])).sort((a, c) => a.p[fActual] - c.p[fActual]);
  ver.slice(0, map.getZoom() >= 12 ? 400 : 60).some((e, i) => {
    const p = map.latLngToContainerPoint([e.lat, e.lon]); if (usados.some(u => Math.abs(u.x - p.x) < 62 && Math.abs(u.y - p.y) < 26)) return false;
    usados.push(p); L.marker([e.lat, e.lon], { keyboard: false, icon: L.divIcon({ className: 'eti', html: `<b${i ? '' : ' class="top1"'} style="top:-9px">${(e.p[fActual] / 1000).toLocaleString('es-ES', { minimumFractionDigits: 3 })}</b>` }), zIndexOffset: i ? 0 : 1000 }).on('click', () => muestra(e)).addTo(etis);
    return usados.length >= (map.getZoom() >= 12 ? 60 : 12);
  });
}
map.on('zoomend', () => capa.eachLayer(c => c.setRadius(tamano()))); map.on('moveend', etiquetas);
function enfoca(l) {
  if (zona.tipo === 'todo' || !l.length) return map.fitBounds(ESPANA);
  if (zona.tipo === 'punto') { const r = +$('radio').value; return map.fitBounds(L.latLng(zona.lat, zona.lon).toBounds(r * 2000)); }
  map.fitBounds(L.latLngBounds(l.map(e => [e.lat, e.lon])).pad(.05));
}
function muestra(e) {
  elegida = e.id; document.querySelectorAll('#lista li').forEach(li => li.classList.toggle('sel', +li.dataset.id === e.id));
  const a = abierta(e);
  L.popup({ maxWidth: 290, offset: [0, -6] }).setLatLng([e.lat, e.lon]).setContent(`<strong>${esc(e.rot)}</strong><small>${esc(e.dir)}, ${esc(e.mun)}</small><small>${a == null ? '' : a ? '<span class="si">Abierta.</span> ' : '<span class="no">Cerrada ahora.</span> '}${esc(e.hor)}</small><table>${e.p.map((p, i) => p ? `<tr><td>${FUEL[i]}</td><td>${eur(p)}</td></tr>` : '').join('')}</table><div class="bot"><button type="button" class="lleno" data-gps="${e.id}">Ir con el GPS</button><a class="ir2" href="${mapsIr(e)}" target="_blank" rel="noopener">Abrir en Google Maps</a></div>`).openOn(map);
}

/* ---------- controles ---------- */
const guarda = (k, v) => { try { localStorage.setItem('gas-' + k, v); } catch {} }, lee = k => { try { return localStorage.getItem('gas-' + k); } catch { return null; } };
const aviso = t => { $('aviso').textContent = t; $('aviso').hidden = !t; };
$('marca').insertAdjacentHTML('beforeend', MARCAS.map(m => `<option>${m[0]}</option>`).join(''));
for (const k of ['fuel', 'radio', 'orden', 'marca']) { const v = lee(k); if (v != null && [...$(k).options].some(o => o.value === v)) $(k).value = v; $(k).addEventListener('change', () => { guarda(k, $(k).value); pinta(k === 'radio'); if (k === 'fuel') dispatchEvent(new Event('precios')); }); }
$('abiertas').addEventListener('change', () => pinta(false));
completa('lugar', true, () => busca());
let turnoB = 0;
async function busca() {
  const t = $('lugar').value, mio = ++turnoB; aviso(''); map.closePopup();
  if (!t.trim()) zona = { tipo: 'todo' }; else { const z = await resuelve('lugar', true); if (mio !== turnoB) return; if (!z) return aviso(`No encuentro «${t}». Prueba a escribir también el municipio.`); zona = z; $('lugar').value = z.n[0].toUpperCase() + z.n.slice(1); }
  guarda('lugar', $('lugar').value); pinta();
}
$('buscar').addEventListener('submit', e => { e.preventDefault(); busca(); }); $('lugar').addEventListener('search', busca);
$('cerca').addEventListener('click', async () => {
  aviso(''); turnoB++;
  try { zona = await aqui(); } catch { return aviso('No he podido saber dónde estás. Da permiso de ubicación en el navegador o escribe tu municipio.'); }
  $('lugar').value = ''; $('lugar').placeholder = 'Tu ubicación';
  if (marcaMapa) marcaMapa.remove(); marcaMapa = L.circleMarker([zona.lat, zona.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#1d62c4', fillOpacity: 1 }).bindTooltip('Estás aquí').addTo(map); pinta();
});
$('lista').addEventListener('click', ev => { if (ev.target.closest('.mas-l')) { tope += 30; return pinta(false); } if (!ev.target.closest('.ver')) return; const e = D.E.find(x => x.id === +ev.target.closest('li').dataset.id); map.setView([e.lat, e.lon], Math.max(map.getZoom(), 14), { animate: false }); muestra(e); if (innerWidth <= 860) $('map').scrollIntoView({ block: 'center' }); });

(async () => {
  const copia = fetch('precios.json').then(r => r.json()).then(j => { if (!D.vivo) { carga(j); return true; } }).catch(() => {});
  const vivo = trae(); await Promise.race([copia.then(ok => ok || vivo), vivo.then(() => D.E.length ? 1 : copia)]);
  $('lugar').value = lee('lugar') || ''; pinta(); if ($('lugar').value) busca();
  estado(); dispatchEvent(new Event('precios'));
  setInterval(() => { if (!document.hidden) trae(); }, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - (D.visto || 0) > 60000) trae(); });
})();
