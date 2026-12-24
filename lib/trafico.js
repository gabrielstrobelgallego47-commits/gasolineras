// Incidencias de tráfico de la DGT (DATEX II): cortes, retenciones, accidentes, obras, vehículos parados, nieve o niebla. Casi no trae nada de Cataluña ni del País Vasco, que gestionan su propio tráfico.
const URL_DGT = 'https://nap.dgt.es/datex2/v3/dgt/SituationPublication/datex2_v37.xml';
const CAUSA = { accident: ['Accidente', 3], slowTraffic: ['Tráfico lento', 2], stationaryTraffic: ['Tráfico parado', 3], queuingTraffic: ['Retención', 3], vehicleStuck: ['Vehículo parado', 2], vehicleWithOverwideLoad: ['Transporte especial', 1], roadworks: ['Obras', 1], snowploughsInUse: ['Quitanieves trabajando', 2], snowfall: ['Nieve', 2], frost: ['Hielo', 2], fog: ['Niebla', 2], visibilityReduced: ['Poca visibilidad', 2], heavyRain: ['Lluvia fuerte', 2], strongWinds: ['Viento fuerte', 2], badWeather: ['Mal tiempo', 2], flooding: ['Agua en la calzada', 3], rockfalls: ['Desprendimientos', 2], damagedRoadSurface: ['Firme en mal estado', 1], roadSurfaceInPoorCondition: ['Firme en mal estado', 1], slipperyRoad: ['Firme deslizante', 2], objectOnTheRoad: ['Objeto en la calzada', 2], obstructionOnTheRoad: ['Obstáculo en la calzada', 2], shedLoad: ['Carga caída en la calzada', 2] };
const EFECTO = { roadClosed: ['carretera cortada', 3], carriagewayClosures: ['calzada cortada', 3], laneClosures: ['carril cortado', 2], doNotUseSpecifiedLanesOrCarriageways: ['carril cortado', 2], singleAlternateLineTraffic: ['paso alternativo', 2], narrowLanes: ['carriles estrechos', 1], intermittentShortTermClosures: ['cortes intermitentes', 2], lanesDeviated: ['carril desviado', 1], useSnowChainsOrTyres: ['cadenas o neumáticos de invierno', 2] };
const RUMBO = { northBound: 0, northEastBound: 45, eastBound: 90, southEastBound: 135, southBound: 180, southWestBound: 225, westBound: 270, northWestBound: 315 };
const uno = (s, r) => ((r.exec(s) || [])[1] || '').replace(/&amp;/g, '&').replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').trim();

// t: [texto, gravedad de 1 a 3, carretera, km, municipio, latitud, longitud, latitud final, longitud final, rumbo o null]
function lee(xml) {
  const vistos = new Set(), t = [];
  for (const [, s] of xml.matchAll(/<sit:situationRecord ([\s\S]*?)<\/sit:situationRecord>/g)) {
    if (!/validityStatus>active</.test(s)) continue;
    const veh = [...s.matchAll(/<com:vehicleType>([^<]+)/g)].map(m => m[1]); if (veh.length && !veh.some(v => /^(anyVehicle|car)/.test(v)) && !/vehicleStuck/.test(s)) continue;
    const fin = uno(s, /overallEndTime>([^<]+)/); if (fin && Date.parse(fin) < Date.now()) continue;
    const claves = [...s.matchAll(/<sit:\w+Type>(\w+)<\/sit:/g)].map(m => m[1]), c = claves.map(k => CAUSA[k]).find(Boolean), e = claves.map(k => EFECTO[k]).find(Boolean); if (!c && !e) continue;
    const pos = [...s.matchAll(/<loc:latitude>([^<]+)<\/loc:latitude>\s*<loc:longitude>([^<]+)/g)].map(m => [+(+m[1]).toFixed(5), +(+m[2]).toFixed(5)]).filter(p => p[0] > 27 && p[0] < 44.5); if (!pos.length) continue;
    // En los tramos, la DGT escribe primero el final
    const a = pos.at(-1), b = pos[0], txt = [c?.[0], e?.[0]].filter(Boolean).join(', '), via = uno(s, /roadName>([^<]*)/), ini = /<loc:from [\s\S]*/.exec(s)?.[0] || s, dir = RUMBO[uno(s, /tpegDirection>([^<]*)/)] ?? null;
    const x = [txt[0].toUpperCase() + txt.slice(1), Math.max(c?.[1] || 0, e?.[1] || 0), via, String(Math.round(+uno(ini, /kilometerPoint>([^<]*)/) * 10) / 10 || ''), uno(ini, /municipality>([^<]*)/), ...a, ...b, dir], k = x.join('|'); if (vistos.has(k)) continue; vistos.add(k); t.push(x);
  }
  return { fecha: uno(xml, /publicationTime>([^<]+)/), t };
}
async function trafico() {
  const r = await fetch(URL_DGT, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; gasolineras-web)' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('La DGT responde ' + r.status);
  const d = lee(await r.text()); if (!d.fecha) throw new Error('Respuesta de tráfico sin fecha'); return d;
}
module.exports = { trafico, lee };
