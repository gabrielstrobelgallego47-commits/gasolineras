// Lee los precios oficiales del Ministerio y los deja en un formato compacto. Lo usan las funciones de api/ y actualizar.js.
//   1. El servicio de datos del Ministerio: todo en una petición. Desde diciembre de 2026 solo contesta en el dominio nuevo y corta algunas conexiones de fuera de España.
//   2. El Geoportal, la web oficial de los mismos precios: una petición por carburante. Falla a ratos con un 503, así que se reintenta con una conexión nueva.
const https = require('https'), zlib = require('zlib');
const BASE = 'https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/', GEO = 'https://geoportalgasolineras.es/geoportal/rest/busquedaEstaciones';
const CAMPOS = ['Precio Gasolina 95 E5', 'Precio Gasolina 98 E5', 'Precio Gasoleo A', 'Precio Gasoleo Premium', 'Precio Gases licuados del petróleo'];

const PRODUCTOS = [1, 3, 4, 5, 17]; // los mismos carburantes en el Geoportal

const num = s => { const n = parseFloat(String(s ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const mil = s => Math.round(num(s) * 1000);
const limpio = s => String(s ?? '').replace(/\s+/g, ' ').trim();

async function pide(ruta, espera) {
  const r = await fetch(BASE + ruta, { headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; gasolineras-web)' }, signal: AbortSignal.timeout(espera) });
  if (!r.ok) throw new Error('El Ministerio responde ' + r.status);
  const j = JSON.parse((await r.text()).replace(/^\uFEFF/, ''));
  if (!Array.isArray(j.ListaEESSPrecio) || !j.ListaEESSPrecio.length) throw new Error('El Ministerio no devuelve gasolineras');
  return j;
}

function geo(idProducto) {
  const cuerpo = JSON.stringify({ tipoEstacion: 'EESS', idProvincia: null, idMunicipio: '', idProducto: String(idProducto), rotulo: '', eessEconomicas: false, conPlanesDescuento: false, horarioInicial: '', horarioFinal: '', calle: '', numero: '', codPostal: '', tipoVenta: null, tipoServicio: null, idOperador: null, nombrePlan: '', idTipoDestinatario: null, x0: null, y0: null, x1: null, y1: null });
  return new Promise((ok, mal) => {
    const q = https.request(GEO, { method: 'POST', agent: new https.Agent({ keepAlive: false, proxyEnv: process.env }), timeout: 20000, headers: { accept: 'application/json', 'content-type': 'application/json; charset=UTF-8', 'content-length': Buffer.byteLength(cuerpo), 'user-agent': 'Mozilla/5.0 (compatible; gasolineras-web)' } }, r => {
      const t = []; r.on('data', c => t.push(c)); r.on('error', mal);
      r.on('end', () => { if (r.statusCode !== 200) return mal(Object.assign(new Error('El Geoportal responde ' + r.statusCode), { estado: r.statusCode })); try { const l = JSON.parse(Buffer.concat(t)).estaciones; Array.isArray(l) && l.length ? ok(l) : mal(new Error('El Geoportal no devuelve gasolineras')); } catch (e) { mal(e); } });
    });
    q.on('timeout', () => q.destroy(new Error('El Geoportal tarda demasiado'))); q.on('error', mal); q.end(cuerpo);
  });
}
async function geoSeguro(id) {
  for (let i = 1; ; i++) try { return await geo(id); } catch (e) { if (i === 5 || e.estado >= 400 && e.estado < 500) throw e; await new Promise(r => setTimeout(r, 1500)); }
}
// Junta los carburantes del Geoportal con los nombres de campo del Ministerio. La fecha es la del último precio publicado.
function unifica(listas) {
  const todas = new Map(); let ultima = '';
  listas.forEach((l, i) => { for (const { precio, estacion: x } of l) {
    if (!x || x.id == null || !(precio > 0)) continue;
    let e = todas.get(x.id);
    if (!e) {
      const cp = String(x.codPostal ?? '').padStart(5, '0'), f = `${String(x.fechaPvp).split('/').reverse().join('-')} ${x.horaPvp}`;
      if (/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(f) && f > ultima && f <= madrid()) ultima = f;
      todas.set(x.id, e = { IDEESS: x.id, 'Rótulo': x.rotulo, 'Dirección': x.direccion, Municipio: x.municipio, IDMunicipio: x.municipio, IDProvincia: cp.slice(0, 2), 'C.P.': cp, Latitud: x.coordenadaY_dec, 'Longitud (WGS84)': x.coordenadaX_dec, Horario: x.horario, 'Tipo Venta': x.tipoVenta });
    }
    e[CAMPOS[i]] = precio;
  } });
  const [d, h] = (ultima || madrid()).split(' ');
  return { Fecha: d.split('-').reverse().join('/') + ' ' + h, ListaEESSPrecio: [...todas.values()].sort((a, b) => a.IDEESS - b.IDEESS) };
}
const madrid = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 16);

function huella(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }

// e: [id, rótulo, dirección, municipio (posición en mun), código postal, latitud, longitud, horario, 1 si vende a todos, [precios en milésimas de euro]]
function compacta(j) {
  const mun = [], pos = {}, e = [];
  for (const x of j.ListaEESSPrecio) {
    const lat = num(x.Latitud), lon = num(x['Longitud (WGS84)']), p = CAMPOS.map(c => mil(x[c]));
    if (!lat || !lon || !p.some(Boolean)) continue;
    const k = x.IDMunicipio + '|' + x.IDProvincia;
    if (!(k in pos)) { pos[k] = mun.length; mun.push([limpio(x.Municipio), x.IDProvincia]); }
    e.push([+x.IDEESS, limpio(x['Rótulo']), limpio(x['Dirección']), pos[k], x['C.P.'], +lat.toFixed(5), +lon.toFixed(5), limpio(x.Horario), x['Tipo Venta'] === 'R' ? 0 : 1, p]);
  }
  return { v: huella(JSON.stringify(e)), fecha: j.Fecha, mun, e };
}

// Media de cada carburante en las gasolineras abiertas a todos: n = España, p = por provincia
function medias(j) {
  const s = {};
  for (const x of j.ListaEESSPrecio) if (x['Tipo Venta'] !== 'R') CAMPOS.forEach((c, i) => {
    const v = mil(x[c]); if (v < 300 || v > 4000) return;
    for (const z of ['n', x.IDProvincia]) { const a = (s[z] ??= CAMPOS.map(() => [0, 0]))[i]; a[0] += v; a[1]++; }
  });
  const m = Object.fromEntries(Object.entries(s).map(([z, l]) => [z, l.map(([t, n]) => n ? Math.round(t / n * 10) / 10 : 0)]));
  const { n, ...p } = m; return { n, p };
}

let sinMinisterio = 0; // si no contesta, no se vuelve a probar en media hora
async function actuales() {
  if (Date.now() > sinMinisterio) try { return { ...compacta(await pide('EstacionesTerrestres/', 14000)), origen: 'ministerio' }; }
  catch (e) { sinMinisterio = Date.now() + 18e5; console.error('Ministerio:', e.message, e.cause?.code || ''); }
  const l = []; for (const id of PRODUCTOS) l.push(geoSeguro(id)); // a la vez, para no pasar del minuto que dura la función
  return { ...compacta(unifica(await Promise.all(l))), origen: 'geoportal' };
}

// Medias de un día pasado: del histórico del Ministerio o, si no contesta, del mismo histórico ya resumido por el proyecto openfuel
async function dia(f) {
  if (Date.now() > sinMinisterio) try { return { f, ...medias(await pide('EstacionesTerrestresHist/' + f.split('-').reverse().join('-'), 25000)) }; }
  catch (e) { sinMinisterio = Date.now() + 18e5; console.error('Ministerio:', e.message, e.cause?.code || ''); }
  const [n, p] = await Promise.all(['national', 'provinces'].map(async t => {
    const r = await fetch(`https://github.com/PabloSoage/openfuel/releases/download/history-${f.slice(0, 4)}/${t}.json.gz`, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('openfuel responde ' + r.status); return JSON.parse(zlib.gunzipSync(Buffer.from(await r.arrayBuffer())));
  }));
  const i = (Date.parse(f) - Date.parse(n.start)) / 864e5, saca = o => ['G95E5', 'G98E5', 'GOA', 'GOA_PREMIUM', 'GLP'].map(k => o[k]?.[i] || 0);
  if (i > n.last || !saca(n.average)[0]) throw new Error('Ese día todavía no está');
  return { f, n: saca(n.average), p: Object.fromEntries(Object.entries(p.average).map(([k, o]) => [k, saca(o)])) };
}
module.exports = { actuales, dia, compacta, unifica, medias, CAMPOS };
