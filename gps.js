// Navegación a pantalla completa. GPS.abre(paradas, demo): la última parada es el destino; demo es el punto de salida de una simulación.
const GPS = (() => {
  const caja = $('gps'); let m = null, capas, casing, linea, etiq, S = null, vigila = null, simula = null, despierta = null, giro = 0, voz = lee('voz') !== '0';

  function mapa() {
    if (m) return; m = L.map('g-mapa', { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, preferCanvas: true, zoomSnap: .5, maxZoom: 18, fadeAnimation: false });
    m.setView([40.4, -3.7], 16); teselas().addTo(m); casing = L.polyline([], { color: '#fff', weight: 13, interactive: false }).addTo(m); linea = L.polyline([], { color: '#1d62c4', weight: 8, interactive: false }).addTo(m); capas = L.layerGroup().addTo(m); etiq = L.layerGroup().addTo(m);
  }
  // El mapa gira para que tu dirección quede siempre arriba. Se hace más grande que la pantalla para que no se vean las esquinas
  function gira(g) { giro += ((g - giro) % 360 + 540) % 360 - 180; $('g-mapa').style.transform = `rotate(${-giro}deg)`; caja.style.setProperty('--giro', giro + 'deg'); }
  function encuadra(todo) {
    const e = getComputedStyle(caja), x = parseFloat(e.getPropertyValue('--cx')) / 100, y = parseFloat(e.getPropertyValue('--cy')) / 100, lado = 2 * Math.ceil(Math.hypot(innerWidth * Math.max(x, 1 - x), innerHeight * Math.max(y, 1 - y))); caja.style.setProperty('--lado', lado + 'px');
    S.todo = todo; caja.classList.toggle('todo', todo); $('g-ver').setAttribute('aria-pressed', todo); $('g-ver').textContent = todo ? 'Seguir' : 'Ver ruta'; m.invalidateSize({ animate: false });
    m.dragging[todo ? 'enable' : 'disable'](); m.touchZoom[todo ? 'enable' : 'disable'](); m.scrollWheelZoom[todo ? 'enable' : 'disable']();
    if (todo) { gira(giro - ((giro % 360) + 360) % 360); if (S.r) m.fitBounds(L.latLngBounds(S.r.pts), { padding: [30, 30], animate: false }); } else if (S.pos) sigue(true);
  }
  function sigue(ya) {
    if (S.todo) return; const v = S.vel, z = v > 85 ? 15 : v > 45 ? 16 : 17; gira(S.rumbo);
    if (ya || Math.abs(m.getZoom() - z) >= 1 && Date.now() - S.tz > 6000) { S.tz = Date.now(); m.setView([S.pos.lat, S.pos.lon], z, { animate: false }); } else m.panTo([S.pos.lat, S.pos.lon], { animate: true, duration: 1, easeLinearity: 1 });
  }
  function di(t, urgente) { if (!voz || !('speechSynthesis' in window)) return; if (urgente) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/\b([A-Z]{1,3})-(\d+)/g, (_, a, b) => [...a].join(' ') + ' ' + b)); u.lang = 'es-ES'; const v = speechSynthesis.getVoices().find(x => /^es[-_]ES/.test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); }

  async function calcula(motivo) {
    if (S.calculando) return; const s = S; s.calculando = true; s.tr = Date.now(); if (motivo) { $('g-txt').textContent = motivo; $('g-dist').textContent = ''; }
    try {
      const r = await planea([s.pos, ...s.paradas]); if (s !== S) return;
      s.r = r; s.i = 0; s.km = 0; s.fuera = 0; s.dicho = {}; s.sinRuta = false; casing.setLatLngs(r.pts); linea.setLatLngs(r.pts); capas.clearLayers(); const f = s.paradas.at(-1);
      s.paradas.forEach(p => L.circleMarker([p.lat, p.lon], { radius: 10, color: '#fff', weight: 4, fillColor: p === f ? '#a92f22' : '#0b5d42', fillOpacity: 1, interactive: false }).addTo(capas));
      gasolineras(); if (simula) simula.i = 0; if (s.todo) encuadra(true); s.calculando = false; avanza(s.pos);
    } catch { if (s === S) { s.sinRuta = true; if (!s.r) $('g-txt').textContent = 'No puedo calcular la ruta. Lo intento otra vez en unos segundos.'; } }
    finally { s.calculando = false; }
  }
  function gasolineras() {
    const f = fuel(); S.gas = S.r ? Calculo.cercaDeRuta(Calculo.recorrido(S.r.pts, .2), D.E.filter(e => vale(e, f)), Math.max(1, Math.min(3, +$('desvio').value))).filter(x => abierta(x.e) !== false) : [];
    S.gas.sort((a, b) => a.e.p[f] - b.e.p[f] || a.en - b.en); S.tg = 0;
  }
  // Las dos más baratas que quedan por delante en los próximos 100 km, y sus precios en el mapa
  function pintaGas() {
    if (Date.now() - S.tg < 4000) return; S.tg = Date.now(); const f = fuel(), del = S.gas.filter(x => x.en > S.km + .2), cerca = del.filter(x => x.en < S.km + 100), mia = S.paradas.slice(0, -1).map(p => del.find(x => x.e.id === p.id)).filter(Boolean), l = [...mia, ...(cerca.length ? cerca : del).filter(x => !mia.includes(x))].slice(0, 2);
    const html = l.length ? l.map((x, i) => `<button type="button" data-para="${x.e.id}"><b>${eur(x.e.p[f])}</b><span>${esc(x.e.rot)}<small>${mia.includes(x) ? 'Tu parada, ' : x === (cerca[0] || del[0]) ? 'La más barata, ' : ''}a ${Calculo.metros(x.en - S.km + x.sep).replace('Ahora', '0 m')}</small></span><em>${S.paradas.slice(0, -1).some(p => p.id === x.e.id) ? 'Quitar' : 'Parar'}</em></button>`).join('') : '<p>No quedan gasolineras abiertas en esta ruta.</p>';
    if (html !== S.hg) $('g-gas').innerHTML = S.hg = html;
    etiq.clearLayers(); del.filter(x => x.en < S.km + 15).slice(0, 12).concat(l.filter(x => x.en >= S.km + 15)).forEach(x => L.marker([x.e.lat, x.e.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'eti gira', html: `<b class="${x === l[0] ? 'top1' : ''}">${eur(x.e.p[f])}</b>` }) }).addTo(etiq));
  }

  // Cada posición nueva: encajarla en la ruta, elegir la indicación y hablar cuando toca
  function avanza(p) {
    const antes = S.pos, dt = antes ? (p.t - antes.t) / 1000 : 0; S.pos = p;
    let v = p.vel; if (v == null && antes && dt > .3) v = Calculo.km(antes.lat, antes.lon, p.lat, p.lon) / dt * 3600; if (v != null) S.vel = v < 3 ? 0 : v; $('g-vel').textContent = Math.round(S.vel);
    if (!S.r) { if (Date.now() - S.tr > 5000 || !S.tr) calcula('Calculando la ruta…'); m.setView([p.lat, p.lon], 16, { animate: false }); return; }
    const q = Calculo.encaja(S.r.pts, S.r.ac, p.lat, p.lon, S.i), margen = Math.min(90, Math.max(45, (p.prec || 0) * 1.3));
    if (q.dist <= margen) { S.fuera = 0; S.i = q.i; S.km = q.km; S.rumbo = q.rumbo; S.pos = { ...p, lat: q.lat, lon: q.lon }; }
    else { if (p.rumbo != null && S.vel > 5) S.rumbo = p.rumbo; if (S.vel > 5 && ++S.fuera >= 3 && Date.now() - S.tr > 10000) { di('Recalculando la ruta', true); calcula('Recalculando la ruta…'); } }
    sigue(); if (!S.calculando) guia(); pintaGas();
  }
  function guia() {
    const { r, km } = S, esc_ = r.km / (r.ac.at(-1) || 1), k = km * esc_, i = r.pasos.findIndex(p => p.km > k + .012), n = r.pasos[i < 0 ? r.pasos.length - 1 : i], d = Math.max(0, n.km - k), sig = r.pasos[r.pasos.indexOf(n) + 1];
    if (r.km - k < .035) return llega();
    const hecho = r.pasos.find(p => p.parada != null && p.parada < S.paradas.length - 1 && p.km <= k + .035 && !p.visto); if (hecho) { hecho.visto = true; const x = S.paradas[0]; di('Has llegado a ' + x.n, true); S.paradas.shift(); r.pasos.forEach(p => { if (p.parada != null) p.parada--; }); hecho.parada = null; S.tg = 0; }
    $('g-dist').textContent = Calculo.metros(d); $('g-txt').textContent = n.txt; $('g-luego').textContent = sig && sig.km - n.km < .3 ? 'Después, ' + sig.txt[0].toLowerCase() + sig.txt.slice(1) : ''; flecha(n);
    // Tiempo que queda: se reparte según lo que dura cada tramo
    const ant = r.pasos[r.pasos.indexOf(n) - 1] || { km: 0, seg: 0 }, seg = r.seg - (ant.seg + (n.seg - ant.seg) * Math.min(1, (k - ant.km) / Math.max(.001, n.km - ant.km)));
    $('g-hora').textContent = new Date(Date.now() + seg * 1000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); $('g-queda').textContent = `${tiempo(seg)}, ${num(r.km - k, r.km - k < 10 ? 1 : 0)} km`;
    const h = S.dicho[n.km] ??= {}, rap = S.vel > 75, baja = n.txt[0].toLowerCase() + n.txt.slice(1);
    if (d < (rap ? .15 : .06)) { if (!h.ya) { h.ya = h.cerca = h.lejos = 1; di(n.txt, true); } } else if (d < (rap ? .6 : .25)) { if (!h.cerca) { h.cerca = h.lejos = 1; di(`En ${Calculo.dicho(d)}, ${baja}`, true); } } else if (d < 2.1 && d > 1 && rap && !h.lejos) { h.lejos = 1; di(`En ${Calculo.dicho(d)}, ${baja}`); }
  }
  function flecha(n) {
    if (S.fl === n) return; S.fl = n; const a = { uturn: 180, 'sharp right': 135, right: 90, 'slight right': 40, straight: 0, 'slight left': -40, left: -90, 'sharp left': -135 }[n.mod] ?? 0, t = 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
    $('g-flecha').innerHTML = n.tipo === 'fin' ? '<path d="M0 18C-14 2-13-16 0-16S14 2 0 18Z" fill="#fff"/><circle cy="-4" r="5" fill="#14503c"/>' : n.tipo === 'rotonda' ? `<circle r="13" ${t}/><path d="M0 22V13" ${t}/><text y="6" text-anchor="middle" style="fill:#fff;font-weight:600;font-size:17px">${+n.salida || ''}</text>` : `<path d="M0 19V2" ${t}/><g transform="translate(0 2) rotate(${a})"><path d="M0 0V-17M-8-10 0-18 8-10" ${t}/></g>`;
  }
  function llega() { if (S.fin) return; S.fin = true; para(); $('g-dist').textContent = ''; $('g-luego').textContent = ''; $('g-txt').textContent = 'Has llegado a ' + S.paradas.at(-1).n; flecha({ tipo: 'fin' }); $('g-hora').textContent = 'Fin'; $('g-queda').textContent = ''; $('g-gas').innerHTML = ''; $('g-vel').textContent = 0; di('Has llegado a tu destino', true); }

  function para() { if (vigila != null) navigator.geolocation.clearWatch(vigila); vigila = null; if (simula) clearInterval(simula.reloj); simula = null; }
  const pantalla = async () => { try { if (S && document.visibilityState === 'visible') despierta = await navigator.wakeLock.request('screen'); } catch {} };
  async function abre(paradas, demo) {
    para(); mapa(); caja.hidden = false; document.documentElement.classList.add('nav'); $('g-gas').innerHTML = ''; for (const i of ['g-dist', 'g-luego', 'g-hora', 'g-queda']) $(i).textContent = ''; $('g-flecha').innerHTML = ''; $('g-vel').textContent = 0; casing.setLatLngs([]); linea.setLatLngs([]); capas.clearLayers(); etiq.clearLayers();
    S = { paradas: paradas.map(p => ({ ...p })), r: null, pos: null, i: 0, km: 0, vel: 0, rumbo: 0, fuera: 0, tr: 0, tz: 0, tg: 0, dicho: {}, gas: [], todo: false }; S.paradas.forEach(p => { p.id ??= D.E.find(e => e.lat === p.lat && e.lon === p.lon)?.id; });
    const h = new Date().getHours(); caja.classList.toggle('noche', h >= 21 || h < 7); encuadra(false); $('g-fin').focus(); if (voz) di(' '); pantalla(); $('g-txt').textContent = demo ? 'Preparando la demostración…' : 'Buscando tu posición…';
    if (demo) { simulacion(demo); return; }
    if (!navigator.geolocation) return sinGps(); const s = S;
    vigila = navigator.geolocation.watchPosition(p => { if (s !== S || S.fin) return; const c = p.coords; if (c.accuracy > 500 && S.r) return; avanza({ lat: c.latitude, lon: c.longitude, prec: c.accuracy, vel: c.speed == null || Number.isNaN(c.speed) ? null : c.speed * 3.6, rumbo: c.heading == null || Number.isNaN(c.heading) ? null : c.heading, t: p.timestamp }); }, e => { if (s === S && (e.code === 1 || !S.pos)) sinGps(e.code); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  }
  function sinGps(c) { $('g-txt').textContent = c === 1 ? 'Da permiso de ubicación a esta web en el navegador para usar el GPS.' : 'No encuentro tu posición. Sal a cielo abierto o activa la ubicación del móvil.'; }
  // Demostración: recorre la ruta 8 veces más rápido que un coche, a saltos de un segundo
  async function simulacion(o) {
    const s = S; await (S.pos = { ...o, t: Date.now() }, m.setView([o.lat, o.lon], 16, { animate: false }), calcula('Calculando la ruta…')); if (s !== S || !S.r) return; let k = 0;
    simula = { reloj: setInterval(() => {
      if (!S.r || S.calculando) return; const ac = S.r.ac, media = S.r.km / S.r.seg * 3600; if (simula.i === 0) { k = 0; simula.i = 1; } k += Math.min(media, 120) / 3600 * 8; let i = 0; while (i < ac.length - 2 && ac[i + 1] < k) i++;
      const f = Math.min(1, (k - ac[i]) / Math.max(1e-6, ac[i + 1] - ac[i])), p = S.r.pts; avanza({ lat: p[i][0] + (p[i + 1][0] - p[i][0]) * f, lon: p[i][1] + (p[i + 1][1] - p[i][1]) * f, prec: 5, vel: media, t: Date.now() });
    }, 1000), i: 0 };
  }
  function cierra() { para(); S = null; caja.hidden = true; document.documentElement.classList.remove('nav'); if ('speechSynthesis' in window) speechSynthesis.cancel(); despierta?.release().catch(() => {}); despierta = null; }

  const pv = () => { $('g-voz').setAttribute('aria-pressed', voz); $('g-voz').textContent = voz ? 'Voz sí' : 'Voz no'; }; pv();
  $('g-voz').addEventListener('click', () => { voz = !voz; guarda('voz', voz ? '1' : '0'); pv(); if (!voz && 'speechSynthesis' in window) speechSynthesis.cancel(); });
  $('g-ver').addEventListener('click', () => encuadra(!S.todo)); $('g-fin').addEventListener('click', cierra);
  $('g-gas').addEventListener('click', ev => { const b = ev.target.closest('[data-para]'); if (!b || !S || S.calculando) return; const id = +b.dataset.para, d = S.paradas.at(-1), ya = S.paradas.slice(0, -1).some(p => p.id === id); if (d.id === id) return; S.paradas = ya ? [d] : [{ ...punto(D.E.find(e => e.id === id)), id }, d]; S.hg = ''; calcula(ya ? 'Quitando la parada…' : 'Añadiendo la parada…'); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && S) cierra(); }); addEventListener('resize', () => { if (S) encuadra(S.todo); }); document.addEventListener('visibilitychange', pantalla);
  addEventListener('precios', () => { if (S?.r) { gasolineras(); pintaGas(); } });
  return { abre, get estado() { return S; } };
})();
