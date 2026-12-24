// Navegación a pantalla completa. GPS.abre(paradas, demo): la última parada es el destino (sin paradas, solo sigue tu posición y recomienda); demo es el punto de salida de una simulación.
const GPS = (() => {
  const caja = $('gps'); let m = null, capas, casing, linea, etiq, S = null, vigila = null, simula = null, despierta = null, giro = 0, voz = lee('voz') !== '0';

  function mapa() {
    if (m) return; m = L.map('g-mapa', { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, preferCanvas: true, zoomSnap: .5, maxZoom: 18, fadeAnimation: false });
    m.setView([40.4, -3.7], 16); teselas().addTo(m); casing = L.polyline([], { color: '#fff', weight: 13, interactive: false }).addTo(m); linea = L.polyline([], { color: '#1d62c4', weight: 8, interactive: false }).addTo(m); capas = L.layerGroup().addTo(m); etiq = L.layerGroup().addTo(m);
  }
  // El mapa gira para que tu dirección quede siempre arriba. Se hace más grande que la pantalla para que no se vean las esquinas
  function gira(g) { giro += ((g - giro) % 360 + 540) % 360 - 180; $('g-mapa').style.transform = `rotate(${-giro}deg)`; caja.style.setProperty('--giro', giro + 'deg'); }
  function encuadra(todo, libre) {
    const e = getComputedStyle(caja), x = parseFloat(e.getPropertyValue('--cx')) / 100, y = parseFloat(e.getPropertyValue('--cy')) / 100, lado = 2 * Math.ceil(Math.hypot(innerWidth * Math.max(x, 1 - x), innerHeight * Math.max(y, 1 - y))); caja.style.setProperty('--lado', lado + 'px');
    S.todo = todo; caja.classList.toggle('todo', todo); $('g-ver').setAttribute('aria-pressed', todo); $('g-ver').textContent = todo ? 'Seguir' : 'Ver ruta'; $('g-centra').hidden = !todo; m.invalidateSize({ animate: false });
    m.dragging[todo ? 'enable' : 'disable'](); m.touchZoom[todo ? 'enable' : 'disable'](); m.scrollWheelZoom[todo ? 'enable' : 'disable']();
    if (todo) { gira(giro - ((giro % 360) + 360) % 360); if (libre) { if (S.pos) m.setView([S.pos.lat, S.pos.lon], m.getZoom(), { animate: false }); } else if (S.r) m.fitBounds(L.latLngBounds(S.r.pts), { padding: [30, 30], animate: false }); else if (S.pos) m.fitBounds(L.latLng(S.pos.lat, S.pos.lon).toBounds(16000), { animate: false }); } else if (S.pos) sigue(true);
  }
  function sigue(ya) {
    if (!S.yo) S.yo = L.circleMarker([S.pos.lat, S.pos.lon], { radius: 9, color: '#fff', weight: 3, fillColor: '#1d62c4', fillOpacity: 1, interactive: false }); S.yo.setLatLng([S.pos.lat, S.pos.lon]); S.todo ? S.yo.addTo(m) : S.yo.remove(); if (S.todo) return; const v = S.vel, z = v > 85 ? 15 : v > 45 ? 16 : 17; gira(S.rumbo);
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
  // Incidencias de la DGT por delante: una vez a unos 5 km (2 en ciudad) y las cortadas, al empezar
  const capaT = () => S.capaT ??= L.layerGroup().addTo(m);
  function trafico() {
    if (S.r) S.inc = traficoEn(Calculo.recorrido(S.r.pts, .1)); else S.inc = null;
    capaT().clearLayers(); (S.inc ? S.inc.map(x => x.e) : D.T.filter(t => Calculo.km(S.pos.lat, S.pos.lon, t.lat, t.lon) < 25)).forEach(t => L.marker([t.lat, t.lon], { interactive: false, keyboard: false, icon: senal(t, true) }).addTo(capaT()));
  }
  function avisaTrafico() {
    const l = S.inc ? S.inc.map(x => ({ e: x.e, d: x.en - S.km })) : S.vel > 5 && S.conRumbo ? D.T.map(e => ({ e, d: Calculo.km(S.pos.lat, S.pos.lon, e.lat, e.lon) })).filter(x => x.d < 4 && Math.abs((Calculo.rumbo([S.pos.lat, S.pos.lon], [x.e.lat, x.e.lon]) - S.rumbo + 540) % 360 - 180) < 25) : [];
    const x = l.filter(x => x.d > .05 && x.d < (S.vel > 75 ? 5 : 2) && !S.avisos['t' + x.e.id]).sort((a, b) => a.d - b.d)[0]; if (!x || Date.now() - S.ta < 8000) return false;
    S.avisos['t' + x.e.id] = 1; avisa(x.e.txt, `${S.inc ? 'En tu ruta, ' : ''}a ${Calculo.metros(x.d).replace('Ahora', 'pocos metros')}${x.e.via ? ', en la ' + x.e.via : ''}.`.replace(/^./, c => c.toUpperCase()), null, x.e.g); return true;
  }
  const sirve = (e, f) => vale(e, f) && (f !== ELEC || e.kw >= Math.max(50, +$('kw').value));
  function gasolineras() {
    const f = fuel(); S.gas = S.r ? Calculo.cercaDeRuta(Calculo.recorrido(S.r.pts, .2), lugares(f).filter(e => sirve(e, f)), Math.max(1, Math.min(3, +$('desvio').value))) : []; S.tg = 0; trafico();
  }
  // Lo que queda por delante: en la ruta o, sin destino, a menos de 15 km en el sentido en que vas. d = km hasta el sitio
  function delante() {
    const f = fuel(); let l;
    if (S.r) l = S.gas.filter(x => x.en > S.km + .2).map(x => ({ e: x.e, d: x.en - S.km + x.sep }));
    else { l = []; for (const e of lugares(f)) { if (Math.abs(e.lat - S.pos.lat) > .14 || !sirve(e, f)) continue; const d = Calculo.km(S.pos.lat, S.pos.lon, e.lat, e.lon); if (d > 12) continue; const g = Math.abs((Calculo.rumbo([S.pos.lat, S.pos.lon], [e.lat, e.lon]) - S.rumbo + 540) % 360 - 180); if (S.vel > 5 && S.conRumbo && d > .6 && g > 80) continue; l.push({ e, d: d * 1.3 }); } }
    return l.filter(x => abierta(x.e) !== false);
  }
  const nota = (e, f) => f === ELEC ? Math.max(850, e.p[f]) : e.p[f]; // por encima de 150 kW ya da igual: mejor el más cercano
  const queda = () => S.aut ? Math.max(0, S.aut - S.hecho) : null;
  function pintaGas() {
    if (Date.now() - S.tg < 4000 || !S.pos) return; S.tg = Date.now();
    const f = fuel(), del = delante(), q = queda(), alcance = Math.min(100, q == null ? 100 : q * .9), orden = (a, b) => nota(a.e, f) - nota(b.e, f) || a.d - b.d, cerca = del.filter(x => x.d < alcance).sort(orden);
    const mia = S.paradas.slice(0, S.libre ? 1 : -1).map(p => del.find(x => x.e.id === p.id)).filter(Boolean), resto = cerca.length ? cerca : del.sort((a, b) => a.d - b.d), mejor = resto[0], l = [...mia, ...resto.filter(x => !mia.includes(x))].slice(0, 2);
    const html = l.length ? l.map(x => `<button type="button" data-para="${esc(x.e.id)}"><b>${texto(x.e, f)}</b><span>${esc(x.e.rot)}<small>${mia.includes(x) ? 'Tu parada, ' : x === mejor && cerca.length ? f === ELEC ? 'El mejor, ' : 'La más barata, ' : ''}a ${Calculo.metros(x.d).replace('Ahora', '0 m')}</small></span><em>${mia.includes(x) ? 'Quitar' : 'Parar'}</em></button>`).join('') : `<p>${f === ELEC ? 'No veo cargadores rápidos abiertos' : 'No veo gasolineras abiertas'} por delante.</p>`;
    if (html !== S.hg) $('g-gas').innerHTML = S.hg = html;
    etiq.clearLayers(); [...del].sort((a, b) => a.d - b.d).filter(x => x.d < 15).slice(0, 14).concat(l.filter(x => x.d >= 15)).forEach(x => L.marker([x.e.lat, x.e.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'eti gira', html: `<b class="${x === mejor ? 'top1' : ''}">${texto(x.e, f)}</b>` }) }).addTo(etiq));
    if (Date.now() - (S.tt || 0) > 60000 && !S.r) { S.tt = Date.now(); trafico(); }
    if (!avisaTrafico()) recomienda(mejor, del, cerca, mia, f, q);
  }
  // Avisos del viaje: al empezar, a 10 km, a 2 km, si cambia un precio y si no te llega el depósito
  function recomienda(x, del, cerca, mia, f, q) {
    if (!x) { S.inicio = true; return; } const el = f === ELEC, a = S.avisos[x.e.id] ??= {}, media = del.reduce((s, y) => s + y.e.p[f], 0) / del.length, ah = el ? 0 : (media - x.e.p[f]) / 1000 * 40, que = `${x.e.rot}, ${el ? num(x.e.kw) + ' kW' : eur(x.e.p[f])}`, donde = Calculo.metros(x.d).replace('Ahora', 'aquí mismo'), en = donde === 'aquí mismo' ? donde : 'a ' + donde, sal = ah >= 1 ? ` Ahorras ${num(ah, 2)} € en 40 litros.` : '';
    if (q != null && !cerca.length) { if (!S.corto) { S.corto = true; avisa('Depósito justo', `Puede que no llegues. La más cercana es ${que}, ${en}.`, x); } return; }
    if (q != null && q < 50 && !S.reserva && !mia.length) { S.reserva = a.lejos = true; return avisa(`Te quedan unos ${num(q)} km`, `Te conviene parar en ${que}, ${en}.${sal}`, x); }
    if (S.nuevo) { const v = S.nuevo; S.nuevo = null; if (nota(x.e, f) < v && !mia.length) { a.lejos = true; return avisa('Hay un precio mejor', `${que}, ${en}.${sal}`, x); } }
    S.mejor = nota(x.e, f); if (mia.length || Date.now() - S.ta < 25000) return;
    if (!S.inicio) { S.inicio = true; if (x.d <= 10) a.lejos = true; return avisa(el ? 'Cargador recomendado' : 'La más barata por delante', `${que}, ${en}.${sal}`, x); }
    if (x.d <= 2.2 && !a.cerca) { a.cerca = a.lejos = true; const s = del.filter(y => y !== x && y.d > x.d && nota(y.e, f) <= nota(x.e, f) + 20).sort((m, n) => m.d - n.d)[0]; return avisa('Te recomiendo parar aquí', `${que}, ${en}.${sal}${S.r && (!s || s.d > 40) ? ` La siguiente parecida está ${s ? 'a ' + Calculo.metros(s.d) : 'fuera de tu ruta'}.` : ''}`, x); }
    if (x.d <= 10 && !a.lejos) { a.lejos = true; avisa(el ? 'Cargador recomendado' : 'Gasolinera recomendada', `${que}, ${en}.${sal}`, x); }
  }
  function avisa(titulo, t, x, g) {
    $('g-aviso').className = g ? 'g' + g : ''; $('g-aviso').style.top = innerHeight > 500 ? $('g-giro').offsetHeight + 10 + 'px' : '';
    S.ta = Date.now(); clearTimeout(S.ra); $('g-aviso').innerHTML = `<div><b>${esc(titulo)}</b><span>${esc(t)}</span></div><div class="bots">${x ? `<button type="button" class="lleno" data-para="${esc(x.e.id)}">Parar ahí</button><button type="button" data-no>No</button>` : '<button type="button" data-no>Vale</button>'}</div>`; $('g-aviso').hidden = false; S.ra = setTimeout(() => { $('g-aviso').hidden = true; }, x ? 20000 : 10000);
    di(`${titulo}. ${t}`.replace(/(\d) km\b/g, '$1 kilómetros').replace(/(\d) m\b/g, '$1 metros').replace(/kW/g, 'kilovatios'));
  }

  // Cada posición nueva: encajarla en la ruta, elegir la indicación y hablar cuando toca
  function avanza(p) {
    const antes = S.pos, dt = antes ? (p.t - antes.t) / 1000 : 0; S.pos = p;
    let v = p.vel; if (v == null && antes && dt > .3) v = Calculo.km(antes.lat, antes.lon, p.lat, p.lon) / dt * 3600; if (v != null) S.vel = v < 3 ? 0 : v; if (antes) { const d = Calculo.km(antes.lat, antes.lon, p.lat, p.lon); if (S.vel > 0 && d < 5) S.hecho += d; } $('g-vel').textContent = Math.round(S.vel);
    if (!S.paradas.length) {
      if (p.rumbo != null && S.vel > 5) { S.rumbo = p.rumbo; S.conRumbo = true; } else if (S.vel > 5 && (!S.ref || Calculo.km(S.ref.lat, S.ref.lon, p.lat, p.lon) > .015)) { if (S.ref) { S.rumbo = Calculo.rumbo([S.ref.lat, S.ref.lon], [p.lat, p.lon]); S.conRumbo = true; } S.ref = p; }
      $('g-dist').textContent = ''; $('g-txt').textContent = 'GPS sin destino'; $('g-luego').textContent = 'Te aviso de lo que más te conviene cerca de ti.'; $('g-hora').textContent = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); $('g-queda').textContent = ''; sigue(!antes); pintaGas(); return;
    }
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
    $('g-dist').textContent = Calculo.metros(d); $('g-txt').textContent = n.txt; $('g-luego').textContent = sig && sig.km - n.km < .3 ? 'Después, ' + sig.txt[0].toLowerCase() + sig.txt.slice(1) : '';  flecha(n);
    const c = d < 1.2 && n.carriles ? n.carriles.map(x => `<i class="${x.ok ? 'ok' : ''}"><svg viewBox="-12 -14 24 28" width="26" height="30"><path d="M0 12V0" /><g transform="rotate(${GRADOS[x.dir] ?? 0})"><path d="M0 0V-10M-5-6 0-11 5-6"/></g></svg></i>`).join('') : ''; if (c !== S.hc) $('g-carriles').innerHTML = S.hc = c;
    // Tiempo que queda: se reparte según lo que dura cada tramo
    const ant = r.pasos[r.pasos.indexOf(n) - 1] || { km: 0, seg: 0 }, seg = r.seg - (ant.seg + (n.seg - ant.seg) * Math.min(1, (k - ant.km) / Math.max(.001, n.km - ant.km)));
    $('g-hora').textContent = new Date(Date.now() + seg * 1000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); $('g-queda').textContent = `${tiempo(seg)}, ${num(r.km - k, r.km - k < 10 ? 1 : 0)} km`;
    const h = S.dicho[n.km] ??= {}, rap = S.vel > 75, baja = n.txt[0].toLowerCase() + n.txt.slice(1);
    if (d < (rap ? .15 : .06)) { if (!h.ya) { h.ya = h.cerca = h.lejos = 1; di(n.txt, true); } } else if (d < (rap ? .6 : .25)) { if (!h.cerca) { h.cerca = h.lejos = 1; di(`En ${Calculo.dicho(d)}, ${baja}`, true); } } else if (d < 2.1 && d > 1 && rap && !h.lejos) { h.lejos = 1; di(`En ${Calculo.dicho(d)}, ${baja}`); }
  }
  const GRADOS = { uturn: 180, 'sharp right': 135, right: 90, 'slight right': 40, straight: 0, 'slight left': -40, left: -90, 'sharp left': -135 };
  function flecha(n) {
    if (S.fl === n) return; S.fl = n; const a = GRADOS[n.mod] ?? 0, t = 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
    $('g-flecha').innerHTML = n.tipo === 'fin' ? '<path d="M0 18C-14 2-13-16 0-16S14 2 0 18Z" fill="#fff"/><circle cy="-4" r="5" fill="#14503c"/>' : n.tipo === 'rotonda' ? `<circle r="13" ${t}/><path d="M0 22V13" ${t}/><text y="6" text-anchor="middle" style="fill:#fff;font-weight:600;font-size:17px">${+n.salida || ''}</text>` : `<path d="M0 19V2" ${t}/><g transform="translate(0 2) rotate(${a})"><path d="M0 0V-17M-8-10 0-18 8-10" ${t}/></g>`;
  }
  function llega() {
    if (S.libre) { di('Has llegado a ' + S.paradas[0].n, true); S.paradas = []; S.r = null; S.km = 0; S.fl = null; S.avisos = {}; S.ta = Date.now(); S.tg = 0; casing.setLatLngs([]); linea.setLatLngs([]); capas.clearLayers(); $('g-flecha').innerHTML = ''; return; }
    if (S.fin) return; S.fin = true; $('g-aviso').hidden = true; para(); $('g-dist').textContent = ''; $('g-luego').textContent = ''; $('g-txt').textContent = 'Has llegado a ' + S.paradas.at(-1).n; flecha({ tipo: 'fin' }); $('g-hora').textContent = 'Fin'; $('g-queda').textContent = ''; $('g-gas').innerHTML = ''; $('g-vel').textContent = 0; di('Has llegado a tu destino', true); }

  function para() { if (vigila != null) navigator.geolocation.clearWatch(vigila); vigila = null; if (simula) clearInterval(simula.reloj); simula = null; }
  const pantalla = async () => { try { if (S && document.visibilityState === 'visible') despierta = await navigator.wakeLock.request('screen'); } catch {} };
  async function abre(paradas, demo) {
    if (fuel() === ELEC && !D.C.length) await cargaC().catch(() => {}); para(); mapa(); caja.hidden = false; document.documentElement.classList.add('nav'); $('g-gas').innerHTML = ''; for (const i of ['g-dist', 'g-luego', 'g-hora', 'g-queda']) $(i).textContent = ''; $('g-flecha').innerHTML = ''; $('g-vel').textContent = 0; casing.setLatLngs([]); linea.setLatLngs([]); capas.clearLayers(); etiq.clearLayers();
    S = { paradas: paradas.map(p => ({ ...p })), r: null, pos: null, i: 0, km: 0, vel: 0, rumbo: 0, fuera: 0, tr: 0, tz: 0, tg: 0, dicho: {}, gas: [], todo: false, libre: !paradas.length, hecho: 0, aut: +$('aut').value.replace(/\D/g, '') || 0, avisos: {}, ta: 0 }; $('g-aviso').hidden = $('g-centra').hidden = true; $('g-carriles').innerHTML = ''; S.paradas.forEach(p => { p.id ??= [...D.E, ...D.C].find(e => e.lat === p.lat && e.lon === p.lon)?.id; });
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
  function cierra() { para(); clearTimeout(S?.ra); S?.capaT?.remove(); S?.yo?.remove(); S = null; caja.hidden = true; document.documentElement.classList.remove('nav'); if ('speechSynthesis' in window) speechSynthesis.cancel(); despierta?.release().catch(() => {}); despierta = null; }

  const pv = () => { $('g-voz').setAttribute('aria-pressed', voz); $('g-voz').textContent = voz ? 'Voz sí' : 'Voz no'; }; pv();
  $('g-voz').addEventListener('click', () => { voz = !voz; guarda('voz', voz ? '1' : '0'); pv(); if (!voz && 'speechSynthesis' in window) speechSynthesis.cancel(); });
  // Arrastrar el mapa lo suelta, como en cualquier GPS; «Volver a centrar» lo devuelve a tu posición
  let toque = null; $('g-mapa').addEventListener('pointerdown', e => { toque = [e.clientX, e.clientY]; }); $('g-mapa').addEventListener('pointermove', e => { if (toque && S && !S.todo && Math.hypot(e.clientX - toque[0], e.clientY - toque[1]) > 14) { toque = null; encuadra(true, true); } }); addEventListener('pointerup', () => { toque = null; }); $('g-centra').addEventListener('click', () => encuadra(false));
  $('g-ver').addEventListener('click', () => encuadra(!S.todo)); $('g-fin').addEventListener('click', cierra);
  const toca = ev => {
    if (ev.target.closest('[data-no]')) { $('g-aviso').hidden = true; return; } const b = ev.target.closest('[data-para]'); if (!b || !S || S.calculando) return; $('g-aviso').hidden = true;
    const e = porId(b.dataset.para), d = S.libre ? null : S.paradas.at(-1), ya = S.paradas.slice(0, S.libre ? 1 : -1).some(p => p.id === e.id); if (d?.id === e.id) return; S.hg = '';
    if (ya && S.libre) { S.paradas = []; S.r = null; S.km = 0; casing.setLatLngs([]); linea.setLatLngs([]); capas.clearLayers(); S.fl = null; $('g-flecha').innerHTML = ''; S.tg = 0; return avanza(S.pos); }
    const en = p => S.r ? Calculo.encaja(S.r.pts, S.r.ac, p.lat, p.lon).km : 0;
    S.paradas = [...(ya ? [] : [{ ...punto(e), id: e.id }]), ...S.paradas.slice(0, S.libre ? 0 : -1).filter(p => p.id !== e.id)].sort((a, b) => en(a) - en(b)).concat(d ? [d] : []); calcula(ya ? 'Quitando la parada…' : 'Añadiendo la parada…');
  };
  $('g-gas').addEventListener('click', toca); $('g-aviso').addEventListener('click', toca);
  addEventListener('keydown', e => { if (e.key === 'Escape' && S) cierra(); }); addEventListener('resize', () => { if (S) encuadra(S.todo); }); document.addEventListener('visibilitychange', pantalla);
  addEventListener('trafico', () => { if (S?.pos) trafico(); });
  addEventListener('precios', () => { if (S?.pos) { S.nuevo = S.mejor; gasolineras(); pintaGas(); } });
  return { abre, get estado() { return S; } };
})();
