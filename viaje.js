// Programar la ruta: caminos posibles, tráfico de la DGT, paradas y botón de empezar. Las carreteras las da OSRM; si no contesta, se busca cerca de la línea recta y se avisa.
async function planea(puntos, otras) {
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${puntos.map(p => p.lon + ',' + p.lat).join(';')}?overview=full&geometries=geojson&steps=true${otras ? '&alternatives=3' : ''}`, { signal: AbortSignal.timeout(20000) });
  const j = await r.json(); if (j.code !== 'Ok') throw new Error(j.code);
  const l = j.routes.map(x => { const pts = x.geometry.coordinates.map(c => [c[1], c[0]]); return { pts, ac: Calculo.acumula(pts), via: Calculo.nombre(x.legs), ...Calculo.indicaciones(x.legs) }; }); return otras ? l : l[0];
}
const tiempo = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
{
  let turno = 0, V = null; // V: { a, b, rutas, n: la elegida, paradas, conP: ruta con paradas, recta }
  const dibujo = L.layerGroup().addTo(map), r0 = L.canvas({ pane: 'ruta', tolerance: 8 }), out = $('r-viaje');
  const actual = () => V.conP || V.rutas[V.n], enModo = () => V && $('mapa').dataset.modo === 'ruta';
  const google = () => `https://www.google.com/maps/dir/?api=1&origin=${V.a.lat},${V.a.lon}&destination=${V.b.lat},${V.b.lon}${V.paradas.length ? '&waypoints=' + V.paradas.map(e => e.lat + ',' + e.lon).join('%7C') : ''}&travelmode=driving`;
  const llega = s => { const h = $('salida').value && $('s-hora').value ? +new Date($('s-hora').value) : Date.now(), d = new Date(h + s * 1000); return (d.toDateString() === new Date().toDateString() ? 'a las ' : 'el ' + d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' }).replace(',', '') + ' a las ') + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); };
  const ORDEN = { precio: ['Más baratas', (a, b) => 0], cerca: ['Más cerca de la ruta', (a, b) => a.sep - b.sep], paso: ['Orden de paso', (a, b) => a.en - b.en] }; let orden = 'precio', cuantas = 8;

  async function busca() {
    const mio = ++turno, mal = t => { if (mio === turno) { out.innerHTML = ''; aviso(t); } };
    aviso(''); cuantas = 8; if (!$('hasta').value.trim()) { $('hasta').focus(); return mal('Escribe a dónde vas.'); }
    quita(); out.innerHTML = '<p>Buscando la ruta…</p>'; let a, b, rutas, recta = false;
    if ($('desde').value.trim()) a = await resuelve('desde'); else try { a = await aqui(); } catch { $('desde').focus(); return mal('No sé dónde estás. Da permiso de ubicación o escribe desde dónde sales.'); }
    b = await resuelve('hasta'); if (mio !== turno) return;
    if (!a || !b) return mal(`No encuentro ${a ? 'la llegada' : 'la salida'}. Prueba a escribir también el municipio.`);
    if (Calculo.km(a.lat, a.lon, b.lat, b.lon) < .05) return mal('La salida y la llegada son el mismo sitio.');
    if ($('desde').value.trim()) $('desde').value = a.n; $('hasta').value = b.n; elegido.desde = $('desde').value ? a : null; elegido.hasta = b; recuerda(b);
    try { rutas = await planea([a, b], true); } catch { recta = true; rutas = [{ pts: [[a.lat, a.lon], [b.lat, b.lon]], km: Calculo.km(a.lat, a.lon, b.lat, b.lon) }]; }
    if (mio !== turno) return; V = { a, b, rutas, n: 0, paradas: [], conP: null, recta }; map.closePopup(); prepara(); muestra_(true);
  }
  function quita() { V = null; dibujo.clearLayers(); out.innerHTML = ''; $('accion').hidden = true; $('mapa').classList.remove('con-ruta'); recientes(); }
  // Por cada camino: gasolineras o cargadores cerca e incidencias
  function prepara() {
    const f = V.f = fuel(), el = f === ELEC, ancho = V.recta ? 10 : +$('desvio').value, marca = MARCAS.find(m => m[0] === $('marca').value), ab = $('abiertas').checked, l = lugares(f).filter(e => vale(e, f) && (el ? e.kw >= Math.max(50, +$('kw').value) : !marca || marca[1].test(e.R)) && (!ab || abierta(e) === true));
    for (const r of new Set([...V.rutas, actual()])) { r.trozos ??= Calculo.recorrido(r.pts); r.gas = Calculo.cercaDeRuta(r.trozos, l, ancho).sort((x, y) => x.e.p[f] - y.e.p[f] || x.sep - y.sep); r.media = r.gas.reduce((s, x) => s + x.e.p[f], 0) / r.gas.length; if (el && Motor.quema()) { const c = Motor.carburante(), g = Calculo.cercaDeRuta(r.trozos, D.E.filter(e => vale(e, c)), ancho); r.media = g.reduce((s, x) => s + x.e.p[c], 0) / g.length; } r.tr = V.recta ? [] : traficoEn(r.trozos); }
  }
  // Un destello recorre la ruta recién calculada, de la salida a la llegada
  function recorre(x) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const pts = x.trozos, n = Math.max(3, pts.length >> 3), l = L.polyline([], { pane: 'ruta', renderer: r0, color: '#fff', weight: 9, opacity: .9, interactive: false }).addTo(dibujo), t0 = performance.now();
    const paso = t => { const k = Math.max(0, (t - t0) / 1500) * (pts.length + n); if (k > pts.length + n || !dibujo.hasLayer(l)) return l.remove(); l.setLatLngs(pts.slice(Math.max(0, k - n | 0), k | 0).map(p => [p[0], p[1]])); requestAnimationFrame(paso); }; requestAnimationFrame(paso);
  }
  function muestra_(encuadra) {
    if (!V) return; const f = fuel(), el = f === ELEC, r = actual(), l = r.gas, { recta } = V; $('mapa').classList.add('con-ruta'); recientes();
    dibujo.clearLayers(); const linea = (x, fija, i) => { const tz = (w, c, o = 1) => L.polyline(x.pts, { pane: 'ruta', renderer: r0, color: c, weight: w, opacity: o, interactive: false }).addTo(dibujo); if (fija) { tz(24, '#1f62ee', .16); tz(14, '#2f7bff', .3); tz(6, '#6cc0ff'); tz(2, '#fff'); if (encuadra) recorre(x); } else tz(8, '#02040b'); const p = L.polyline(x.pts, { pane: 'ruta', renderer: r0, color: '#6b83b5', weight: 5, opacity: fija ? 0 : 1, interactive: !fija }).addTo(dibujo); if (!fija) p.on('click', () => elige(i)); };
    if (!V.conP) V.rutas.forEach((x, i) => i !== V.n && linea(x, false, i)); linea(r, true);
    if (!V.conP && V.rutas.length > 1) V.rutas.forEach((x, i) => { // El tiempo de cada camino, donde más se separa de los otros
      let k = x.trozos[x.trozos.length >> 1], lejos = 0; for (let j = 0; j < x.trozos.length; j += Math.ceil(x.trozos.length / 40)) { const d = Math.min(...V.rutas.filter(y => y !== x).map(y => { let m = 1e9; for (let q = 0; q < y.trozos.length; q += 4) m = Math.min(m, Calculo.km(x.trozos[j][0], x.trozos[j][1], y.trozos[q][0], y.trozos[q][1])); return m; })); if (d > lejos) { lejos = d; k = x.trozos[j]; } }
      L.marker([k[0], k[1]], { keyboard: false, zIndexOffset: 2000, icon: L.divIcon({ className: 'eti', html: `<b class="${i === V.n ? 'azul' : 'gris'}">${tiempo(x.seg)}</b>` }) }).on('click', () => elige(i)).addTo(dibujo); });
    const bola = (p, c) => L.circleMarker([p.lat, p.lon], { radius: 8, color: '#fff', weight: 3, fillColor: c, fillOpacity: 1, interactive: false }).addTo(dibujo); bola(V.a, '#1f7bff'); V.paradas.forEach(e => bola(e, '#17b890')); bola(V.b, '#ff4a36');
    const rapida = Math.min(...V.rutas.map(x => x.seg)), coste = x => ', ' + Motor.gasto(x.km, x.media), mal = x => { const n = x.tr.filter(t => t.e.g > 1).length; return n ? `, ${n} ${n === 1 ? 'aviso' : 'avisos'} de tráfico` : ''; };
    const cupo = {}, libres = l.filter(x => !V.paradas.includes(x.e)), sel = (orden === 'precio' && cuantas === 8 ? libres.filter(x => { const t = Math.floor(x.en / 50); return (cupo[t] = (cupo[t] || 0) + 1) <= 2; }) : [...libres].sort(ORDEN[orden][1])).slice(0, cuantas), ah = l.length && !el ? (r.media - l[0].e.p[f]) / 1000 * 40 : 0, tr = [...r.tr].sort((a, b) => b.e.g - a.e.g).slice(0, 6).sort((a, b) => a.en - b.en), base = V.rutas[V.n];
    out.innerHTML = (recta ? '<p class="aviso">No he podido calcular la carretera, así que busco a menos de 10 km de la línea recta. El GPS no está disponible ahora.</p>' : V.conP ? `<div class="rutas"><div class="una"><b>${tiempo(r.seg)}</b><span>${num(r.km, r.km < 10 ? 1 : 0)} km con ${V.paradas.length === 1 ? 'la parada' : V.paradas.length + ' paradas'}<small>${r.seg - base.seg > 45 ? tiempo(r.seg - base.seg) + ' más que sin parar' : 'Casi sin desvío'}${coste({ ...r, media: base.media })}</small></span></div></div>`
      : `<div class="rutas" role="group" aria-label="Caminos posibles">${V.rutas.map((x, i) => `<button type="button" data-camino="${i}" aria-pressed="${i === V.n}"><b>${tiempo(x.seg)}</b><span>${x.via ? 'Por ' + esc(x.via) : num(x.km) + ' km'}<small>${num(x.km, x.km < 10 ? 1 : 0)} km${V.rutas.length > 1 && x.seg === rapida ? ', la más rápida' : ''}${coste(x)}${mal(x)}</small></span></button>`).join('')}</div>`)
      + (V.paradas.length ? `<ol class="puestas">${V.paradas.map(e => `<li><span><strong>${esc(e.rot)}</strong>${e.lugar ? '' : ', ' + (e.kw ? texto(e, ELEC) : e.p[f] ? texto(e, f) : texto(e, Motor.carburante()))}</span><button type="button" class="enl" data-parada="${esc(e.id)}">Quitar</button></li>`).join('')}</ol>` : '')
      + (tr.length ? `<h3>Tráfico en tu ruta</h3><ul class="inci">${tr.map(x => `<li class="g${x.e.g}"><strong>${esc(x.e.txt)}</strong><small>${esc(donde(x.e))}. A ${num(x.en, x.en < 10 ? 1 : 0)} km de la salida</small></li>`).join('')}</ul>${r.tr.length > tr.length ? `<p class="nota">Y ${r.tr.length - tr.length} más, marcados en el mapa.</p>` : ''}` : !recta && D.T.length ? `<p class="nota">La DGT no marca incidencias en esta ruta.${l.some(x => /^(01|08|17|20|25|43|48)$/.test(x.e.prov)) ? ' Casi no publica las de Cataluña y el País Vasco.' : ''}</p>` : '')
      + `<div class="cab-l"><h3>${el ? 'Dónde cargar' : 'Dónde repostar'}</h3><select id="v-orden" aria-label="Ordenar">${Object.entries(ORDEN).map(([k, o]) => `<option value="${k}"${k === orden ? ' selected' : ''}>${k === 'precio' && el ? 'Más potentes' : o[0]}</option>`).join('')}</select></div><p class="nota">${l.length ? `${num(l.length)} ${el ? 'cargadores rápidos' : 'gasolineras con ' + FUEL[f].toLowerCase()} por el camino. ${ah > .5 ? `En la más barata ahorras ${num(ah, 2)} € en 40 litros frente a la media.` : ''}` : `No hay ${el ? 'cargadores rápidos' : 'gasolineras con ' + FUEL[f].toLowerCase()} tan cerca de la ruta. Prueba con más desvío en «Consumo y más».`}</p>
<ol class="lista">${sel.map(x => { const a = abierta(x.e); return `<li><div><button type="button" class="ver" data-mira="${esc(x.e.id)}">${esc(x.e.rot)}</button><small>${esc(x.e.mun)}. ${recta ? '' : `En el km ${num(x.en)}, `}a ${num(x.sep, 1)} km de la ${recta ? 'línea recta' : 'ruta'}</small><small>${el ? tomas(x.e) : a === true ? '<span class="si">Abierta</span>' : a === false ? '<span class="no">Cerrada ahora</span>' : esc(x.e.hor)}</small></div><div><div class="precio">${texto(x.e, f)}</div><div class="maps">${recta ? '' : `<button type="button" class="enl" data-parada="${esc(x.e.id)}">Añadir parada</button>`}</div></div></li>`; }).join('')}</ol>${libres.length > sel.length ? '<button type="button" data-mas>Ver más</button>' : ''}<button type="button" data-quita>Quitar la ruta</button>`;
    $('accion').hidden = recta; $('accion').innerHTML = recta ? '' : `<p><b>${tiempo(r.seg)}</b> <span>Llegas ${llega(r.seg)} sin tráfico</span></p><div class="bot"><button type="button" class="lleno" data-ruta="ir">Empezar</button><button type="button" data-ruta="demo">Ver simulación</button><a class="ir2" href="${google()}" target="_blank" rel="noopener">Google Maps</a><button type="button" class="ir2 enl" data-comparte>Compartir</button></div>`;
    pinta(false); pintaTrafico(); if (encuadra) { map.invalidateSize(); encuadraEn(L.latLngBounds(r.pts), { animate: false }); }
  }
  function elige(i) { if (V?.rutas[i]) { V.n = i; prepara(); muestra_(); } }
  async function parada(e) {
    if (!V || !e) return; const v = V, i = v.paradas.indexOf(e); i >= 0 ? v.paradas.splice(i, 1) : v.paradas.push(e); map.closePopup(); if (!v.paradas.length) { v.conP = null; prepara(); return muestra_(); }
    const base = v.rutas[v.n], en = new Map(v.paradas.map(x => [x, Calculo.encaja(base.pts, base.ac, x.lat, x.lon).km])); v.paradas.sort((a, b) => en.get(a) - en.get(b));
    const mio = ++turno; try { const r = await planea([v.a, ...v.paradas, v.b]); if (mio !== turno || v !== V) return; v.conP = r; prepara(); muestra_(); } catch { v.paradas = v.paradas.filter(x => x !== e); aviso('No he podido añadir la parada. Prueba otra vez.'); }
  }
  // Lo que app.js necesita saber de la ruta para pintar el mapa
  Viaje = { lista: () => { if (!enModo()) return null; if (V.f !== fuel()) prepara(); return actual().gas.map(x => x.e); }, trafico: () => enModo() && !V.recta ? actual().tr.map(x => x.e) : null, boton: e => enModo() && !V.recta ? `<button type="button" data-parada="${esc(e.id)}">${V.paradas.includes(e) ? 'Quitar de la ruta' : 'Añadir a la ruta'}</button>` : '' };

  // Destinos recientes, guardados solo en este navegador
  const rec = () => { try { return JSON.parse(lee('recientes')) || []; } catch { return []; } };
  const recuerda = b => { if (b.n !== 'Tu ubicación') guarda('recientes', JSON.stringify([{ n: b.n, lat: b.lat, lon: b.lon }, ...rec().filter(x => x.n !== b.n)].slice(0, 5))); };
  function recientes() { const l = V ? [] : rec(); $('recientes').innerHTML = l.length ? `<h3>Recientes</h3><ul>${l.map((x, i) => `<li><button type="button" data-rec="${i}">${esc(x.n)}</button></li>`).join('')}</ul>` : ''; }
  function ve(b) { modo('ruta'); elegido.hasta = { tipo: 'punto', ...b }; $('hasta').value = b.n; return busca(); }
  // Compartir: el enlace lleva el destino, las paradas y, solo si la escribiste, la salida. Va detrás de # y no llega al servidor
  const enlaceRuta = () => { const u = new URLSearchParams(), p = e => `${e.lat.toFixed(5)},${e.lon.toFixed(5)},${e.n || e.rot}`; u.set('a', p(V.b)); if ($('desde').value.trim()) u.set('de', p(V.a)); V.paradas.forEach(e => u.append('p', p(e))); return `${location.origin}${location.pathname}#ruta?${u}`; };
  async function comparte() {
    const url = enlaceRuta(), b = $('accion').querySelector('[data-comparte]');
    try { if (navigator.share) return await navigator.share({ title: 'Ruta a ' + V.b.n, url }); await navigator.clipboard.writeText(url); b.textContent = 'Enlace copiado'; }
    catch (e) { if (e.name !== 'AbortError') aviso('No he podido compartir el enlace.'); }
  }
  async function abreEnlace() {
    if (!location.hash.startsWith('#ruta?')) return;
    const u = new URLSearchParams(location.hash.slice(6)), lee_ = t => { const m = /^(-?\d+\.\d+),(-?\d+\.\d+),([\s\S]{1,120})$/.exec(t || ''); return m && +m[1] > 27 && +m[1] < 44.5 && +m[2] > -19 && +m[2] < 5 ? { tipo: 'punto', lat: +m[1], lon: +m[2], n: m[3] } : null; }, b = lee_(u.get('a')), de = lee_(u.get('de'));
    if (!b) return; history.replaceState(null, '', location.pathname); elegido.desde = de; $('desde').value = de ? de.n : ''; await ve(b);
    for (const x of u.getAll('p').slice(0, 5).map(lee_).filter(Boolean)) await parada(D.E.find(e => Calculo.km(e.lat, e.lon, x.lat, x.lon) < .01 && e.rot === x.n) || { id: 'l' + x.lat + x.lon, rot: x.n, lat: x.lat, lon: x.lon, lugar: true });
  }
  addEventListener('precios', abreEnlace, { once: true }); addEventListener('hashchange', () => D.E.length && abreEnlace());
  $('recientes').addEventListener('click', ev => { const t = ev.target.closest('[data-rec]'); if (t) ve(rec()[+t.dataset.rec]); });

  completa('desde', false, () => $('hasta').value.trim() ? busca() : $('hasta').focus()); completa('hasta', false, () => { $('hasta').blur(); busca(); });
  // Parada en cualquier sitio, no solo en una gasolinera
  const via = si => { $('c-via').hidden = !si; $('b-via').hidden = si; $('via').value = ''; elegido.via = null; if (si) $('via').focus(); };
  async function ponVia() { const s = await resuelve('via'); if (!s) return aviso('No encuentro esa parada. Prueba a escribir también el municipio.'); aviso(''); via(false); parada({ id: 'l' + s.lat + s.lon, rot: s.n, lat: s.lat, lon: s.lon, lugar: true }); }
  completa('via', false, ponVia); $('b-via').addEventListener('click', () => via(true)); $('via').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); ponVia(); } else if (e.key === 'Escape') via(false); });
  out.addEventListener('change', ev => { if (ev.target.id === 'v-orden') { orden = ev.target.value; cuantas = 8; muestra_(); $('v-orden').focus(); } });
  for (const k of ['salida', 's-hora']) $(k).addEventListener('change', () => { const h = $('salida').value; $('c-hora').hidden = !h; if (h && !$('s-hora').value) { const d = new Date(Date.now() + 36e5); $('s-hora').value = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); } if (V) muestra_(); });
  $('plega').addEventListener('click', () => { const c = $('mapa').classList.toggle('plegado'), t = c ? 'Abrir el panel' : 'Plegar el panel'; $('plega').setAttribute('aria-expanded', !c); $('plega').setAttribute('aria-label', t); $('plega').title = t; map.invalidateSize(); });
  $('f-viaje').addEventListener('submit', e => { e.preventDefault(); document.activeElement.blur(); busca(); });
  for (const k of ['desde', 'hasta']) $(k).addEventListener('input', () => $('mapa').classList.remove('con-ruta'));
  $('hasta').addEventListener('input', () => { if (!$('hasta').value && V) { turno++; quita(); pinta(false); pintaTrafico(); } });
  $('cambia').addEventListener('click', () => { const d = $('desde').value, h = $('hasta').value, ed = d ? elegido.desde : V?.a, eh = elegido.hasta; $('desde').value = h; elegido.desde = eh; $('hasta').value = d || (ed ? ed.n : ''); elegido.hasta = ed; if ($('hasta').value && h) busca(); });
  const otra = () => { if (V) { prepara(); muestra_(); } };
  for (const k of ['desvio', 'marca', 'kw', 'abiertas']) $(k).addEventListener('change', otra); addEventListener('precios', otra); addEventListener('motor', otra); addEventListener('trafico', otra); addEventListener('modo', () => { $('accion').hidden = !V || V.recta; dibujo[V && $('mapa').dataset.modo === 'ruta' ? 'addTo' : 'removeFrom'](map); if (enModo()) muestra_(true); });
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-ruta],[data-parada],[data-gps],[data-conduce],[data-camino],[data-mira],[data-ir],[data-quita],[data-mas],[data-comparte]'); if (!b) return; const d = b.dataset;
    if ('comparte' in d) comparte(); else if (d.ruta) GPS.abre([...V.paradas.map(punto), V.b], d.ruta === 'demo' ? V.a : null); else if (d.parada) parada(V?.paradas.find(e => String(e.id) === d.parada) || porId(d.parada)); else if ('mas' in d) { cuantas += 12; muestra_(); } else if (d.gps) GPS.abre([punto(porId(d.gps))]); else if ('quita' in d) { $('hasta').value = ''; elegido.hasta = null; turno++; quita(); pinta(false); pintaTrafico(); encuadraEn(ESPANA); } else if ('conduce' in d) GPS.abre([]); else if (d.camino) elige(+d.camino);
    else if (d.mira) { const e = porId(d.mira); centraEn([e.lat, e.lon], 14, { animate: false }); muestra(e); if (innerWidth <= 860) $('map').scrollIntoView({ block: 'center' }); }
    else if (d.ir) { const [lat, lon] = d.ir.split(',').map(Number); map.closePopup(); ve({ n: d.n, lat, lon }); }
  });
  // Mantener pulsado el mapa (o botón derecho) para ir a ese punto
  map.on('contextmenu', async ({ latlng: { lat, lng } }) => {
    const pon = n => L.popup().setLatLng([lat, lng]).setContent(`<strong>${esc(n)}</strong><div class="bot" style="margin-top:8px"><button type="button" class="lleno" data-ir="${lat.toFixed(5)},${lng.toFixed(5)}" data-n="${esc(n)}">Ir aquí</button></div>`).openOn(map); const p = pon('Punto en el mapa');
    try { const x = await (await fetch(`${CARTO}reverseGeocode?lon=${lng}&lat=${lat}`, { signal: AbortSignal.timeout(6000) })).json(); if (x.address && map.hasLayer(p)) pon(`${bonito([x.tip_via, x.address].filter(Boolean).join(' '))}${x.portalNumber ? ' ' + x.portalNumber : ''}, ${x.muni}`); } catch {}
  });
  recientes();
}
