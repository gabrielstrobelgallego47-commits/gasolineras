// Ruta y paradas baratas. La ruta la da OSRM; si no contesta, se busca cerca de la línea recta y se avisa.
async function planea(puntos) {
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${puntos.map(p => p.lon + ',' + p.lat).join(';')}?overview=full&geometries=geojson&steps=true`, { signal: AbortSignal.timeout(20000) });
  const j = await r.json(); if (j.code !== 'Ok') throw new Error(j.code);
  const pts = j.routes[0].geometry.coordinates.map(c => [c[1], c[0]]); return { pts, ac: Calculo.acumula(pts), ...Calculo.indicaciones(j.routes[0].legs) };
}
const tiempo = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
{
  completa('desde'); completa('hasta'); let trazo = null, turno = 0, ultimo = null;
  const enlace = (a, b, e) => `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lon}&destination=${b.lat},${b.lon}${e ? `&waypoints=${e.lat},${e.lon}` : ''}&travelmode=driving`;
  async function busca() {
    const out = $('r-viaje'), mio = ++turno, mal = t => { if (mio === turno) out.innerHTML = `<p class="aviso">${t}</p>`; };
    out.innerHTML = '<p>Buscando la ruta…</p>'; let a, b, r, recta = false;
    if (!$('hasta').value.trim()) return mal('Escribe a dónde vas.');
    if ($('desde').value.trim()) a = await resuelve('desde'); else try { a = await aqui(); } catch { return mal('No he podido saber dónde estás. Da permiso de ubicación o escribe desde dónde sales.'); }
    b = await resuelve('hasta'); if (mio !== turno) return;
    if (!a || !b) return mal(`No encuentro ${a ? 'la llegada' : 'la salida'}. Prueba a escribir también el municipio.`);
    if (Calculo.km(a.lat, a.lon, b.lat, b.lon) < .05) return mal('La salida y la llegada son el mismo sitio.');
    if ($('desde').value.trim()) $('desde').value = a.n; $('hasta').value = b.n; guarda('desde', $('desde').value); guarda('hasta', b.n); elegido.desde = $('desde').value ? a : null; elegido.hasta = b;
    try { r = await planea([a, b]); } catch { recta = true; r = { pts: [[a.lat, a.lon], [b.lat, b.lon]] }; }
    if (mio !== turno) return; ultimo = { a, b, r, recta }; muestraV();
  }
  function muestraV() {
    const { a, b, r, recta } = ultimo, out = $('r-viaje'), f = fuel(), camino = Calculo.recorrido(r.pts), ancho = recta ? 10 : +$('desvio').value, l = Calculo.cercaDeRuta(camino, D.E.filter(e => vale(e, f)), ancho).sort((x, y) => x.e.p[f] - y.e.p[f] || x.sep - y.sep);
    if (trazo) trazo.remove(); trazo = L.polyline(r.pts, { pane: 'ruta', renderer: L.canvas({ pane: 'ruta' }), color: '#1d62c4', weight: 4, opacity: .8, interactive: false }).addTo(map);
    const media = l.reduce((s, x) => s + x.e.p[f], 0) / l.length, ahorro = l.length ? (media - l[0].e.p[f]) / 1000 * 40 : 0;
    // Las más baratas, pero repartidas: como mucho dos en cada tramo de 50 km
    const cupo = {}, sel = l.filter(x => { const t = Math.floor(x.en / 50); return (cupo[t] = (cupo[t] || 0) + 1) <= 2; }).slice(0, 9);
    out.innerHTML = `${recta ? '<p class="aviso">No he podido calcular la carretera, así que busco a menos de 10 km de la línea recta. El GPS no está disponible ahora.</p>' : `<p class="grande">${tiempo(r.seg)} sin tráfico, ${num(r.km, r.km < 10 ? 1 : 0)} km.</p>`}
<div class="bot">${recta ? '' : '<button type="button" class="lleno" data-ruta="ir">Empezar con el GPS</button><button type="button" data-ruta="demo">Ver demostración</button>'}<a class="ir2" href="${enlace(a, b)}" target="_blank" rel="noopener">Abrir en Google Maps</a></div>
<p>${l.length ? `Hay ${num(l.length)} gasolineras con ${FUEL[f].toLowerCase()} por el camino. ${ahorro > .5 ? `En la más barata ahorras ${num(ahorro, 2)} € en 40 litros frente a la media de la ruta.` : ''}` : `No hay gasolineras con ${FUEL[f].toLowerCase()} a menos de ${ancho} km de la ruta. Prueba con más desvío.`}</p>
<ol class="paradas">${sel.map(x => `<li><div><strong>${esc(x.e.rot)}</strong><small>${esc(x.e.dir)}, ${esc(x.e.mun)}</small><small>${recta ? '' : `En el km ${num(x.en)} del viaje, `}a ${num(x.sep, 1)} km de la ${recta ? 'línea recta' : 'ruta'}</small><small>${esc(x.e.hor)}</small></div><div class="precio">${eur(x.e.p[f])}</div><div class="bot">${recta ? '' : `<button type="button" data-ruta="ir" data-parada="${x.e.id}">GPS con esta parada</button>`}<a class="ir2" href="${enlace(a, b, x.e)}" target="_blank" rel="noopener">Google Maps</a></div></li>`).join('')}</ol>`;
  }
  $('f-viaje').addEventListener('submit', e => { e.preventDefault(); busca(); });
  $('desvio').addEventListener('change', () => ultimo && muestraV()); addEventListener('precios', () => ultimo && muestraV());
  $('r-viaje').addEventListener('click', ev => { const t = ev.target.closest('[data-ruta]'); if (!t) return; const p = t.dataset.parada && D.E.find(e => e.id === +t.dataset.parada); GPS.abre([...(p ? [punto(p)] : []), ultimo.b], t.dataset.ruta === 'demo' ? ultimo.a : null); });
  document.addEventListener('click', ev => { const t = ev.target.closest('[data-gps]'); if (t) GPS.abre([punto(D.E.find(e => e.id === +t.dataset.gps))]); });
  $('desde').value = lee('desde') || ''; $('hasta').value = lee('hasta') || '';
}
