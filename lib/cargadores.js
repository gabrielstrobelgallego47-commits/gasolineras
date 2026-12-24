// Puntos de recarga del registro del Ministerio, publicados cada día por la DGT (DATEX II, 85 MB sin comprimir). No traen precio ni si están libres.
const URL_DGT = 'https://nap.dgt.es/datex2/v3/miterd/EnergyInfrastructureTablePublication/electrolineras.xml';
const CONECTOR = { iec62196T2: 'Tipo 2', iec62196T2COMBO: 'CCS', chademo: 'CHAdeMO', iec62196T1: 'Tipo 1', domesticF: 'Schuko', teslaS: 'Tesla' };
const DIA = { lunes: 'L', martes: 'M', miercoles: 'X', jueves: 'J', viernes: 'V', sabado: 'S', domingo: 'D' };
const txt = s => (s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/\s+/g, ' ').trim();
const uno = (s, r) => txt((r.exec(s) || [])[1]);

function horario(id, l) {
  const d = [...l.matchAll(/(\p{L}+) \((\d\d:\d\d) - (\d\d:\d\d)\)/gu)].map(m => [DIA[m[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()], m[2], m[3]]).filter(x => x[0]);
  if (id === '24/7' || d.length >= 7 && d.every(x => x[1] === x[2] || x[1] === '00:00' && x[2] === '23:59')) return 'L-D: 24H';
  return d.sort((a, b) => 'LMXJVSD'.indexOf(a[0]) - 'LMXJVSD'.indexOf(b[0])).map(x => `${x[0]}: ${x[1] === x[2] ? '24H' : x[1] + '-' + x[2]}`).join('; ');
}
// c: [id, operador, dirección, municipio, código postal, latitud, longitud, horario, puntos, kW del más potente, conectores]
function lee(xml) {
  const sitios = new Map(), partes = xml.split('<egi:energyInfrastructureSite id="').slice(1);
  for (const s of partes) {
    const lat = +uno(s, /<loc:latitude>([^<]+)/), lon = +uno(s, /<loc:longitude>([^<]+)/); if (!(lat > 27 && lat < 44.5 && lon > -19 && lon < 5)) continue;
    const kw = Math.max(0, ...[...s.matchAll(/<egi:maxPowerAtSocket>([^<]+)/g)].map(m => +m[1] / 1000).filter(x => x > 0 && x <= 1500)); if (!kw) continue;
    const con = new Set([...s.matchAll(/<egi:connectorType>([^<]+)/g)].map(m => CONECTOR[m[1]]).filter(Boolean)), n = (s.match(/<egi:refillPoint /g) || []).length;
    const op = uno(s, /<fac:operator[\s\S]*?<com:value lang[^>]*>([^<]+)/).replace(/,? S\.? ?[AL]\.?( ?U\.?)?$/i, ''), k = `${lat.toFixed(4)},${lon.toFixed(4)},${op}`, y = sitios.get(k);
    if (y) { y[8] += n; y[9] = Math.max(y[9], Math.round(kw)); con.forEach(c => y.con.add(c)); continue; }
    const x = [s.slice(0, s.indexOf('"')), op, uno(s, />Dirección: ([^<]*)/).replace(/,? \d{4,5}$/, ''), uno(s, />Municipio: ([^<]*)/), uno(s, /<locx:postcode>([^<]*)/).padStart(5, '0'), +lat.toFixed(5), +lon.toFixed(5), horario(uno(s, /<fac:operatingHours[^>]* id="([^"]*)"/), uno(s, /<fac:label>([^<]*)/)), n, Math.round(kw)];
    x.con = con; sitios.set(k, x);
  }
  return { fecha: uno(xml, /publicationTime>([^<]+)/).slice(0, 10), c: [...sitios.values()].map(x => [...x, [...x.con].join(', ')]) };
}
async function cargadores() {
  const r = await fetch(URL_DGT, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; gasolineras-web)' }, signal: AbortSignal.timeout(45000) }); if (!r.ok) throw new Error('La DGT responde ' + r.status);
  const d = lee(await r.text()); if (d.c.length < 5000) throw new Error('Faltan cargadores: ' + d.c.length); return d;
}
module.exports = { cargadores, lee };
