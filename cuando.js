// Evolución del precio medio y mejor día de la semana
{
  let H = []; const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], iso = t => new Date(t).toISOString().slice(0, 10), corta = f => new Date(f).toLocaleDateString('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  $('prov').insertAdjacentHTML('beforeend', Object.entries(PROV).sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')); $('prov').value = lee('prov') || '';
  function pintaH() {
    if (!H.length || !D.E.length) return;
    const f = fuel() === ELEC ? 0 : fuel(), z = $('prov').value, hoy = mediaDe(f, z), s = H.map(d => [d.f, (z ? d.p[z] : d.n)?.[f] || 0]).filter(x => x[1]);
    const donde = z ? 'en ' + PROV[z] : 'en España', que = FUEL[f].toLowerCase(); if (s.length < 30 || !hoy) { $('veredicto').textContent = `No hay datos suficientes de ${que} ${donde}.`; $('g-hist').innerHTML = $('g-dias').innerHTML = ''; return; }
    const mes = s.slice(-30).reduce((a, x) => a + x[1], 0) / Math.min(30, s.length), dif = (hoy - mes) / 10, uf = D.vivo ? iso(Date.now()) : D.fecha.slice(0, 10).split('/').reverse().join('-');
    $('veredicto').innerHTML = `${FUEL[f]} ${donde}: ${eur(Math.round(hoy))} de media. ${Math.abs(dif) < .5 ? 'Es lo normal del último mes.' : `Son <b>${num(Math.abs(dif), 1)} céntimos ${dif < 0 ? 'menos' : 'más'}</b> que la media del último mes.`}`;
    grafica([...s, [uf, hoy]]);
    const w = Calculo.porDia(s), max = Math.max(...w.map(Math.abs)), i = w.indexOf(Math.min(...w)), j = w.indexOf(Math.max(...w));
    $('g-dias').innerHTML = w.map((v, k) => `<div><span>${DIAS[k]}</span><span class="eje"><i class="${v < 0 ? 'menos' : ''}" style="${v < 0 ? 'right' : 'left'}:50%;width:${Math.abs(v) / max * 50}%"></i></span><span>${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), 2)} cént.</span></div>`).join('') + `<p>${(w[j] - w[i]) * .5 < .25 ? 'Casi da igual el día: entre el mejor y el peor hay ' : `El ${DIAS[i].toLowerCase()} suele ser el más barato y el ${DIAS[j].toLowerCase()} el más caro. La diferencia es de `}${num((w[j] - w[i]) * .5, 2)} € en 50 litros. Elegir bien la gasolinera ahorra mucho más.</p>`;
  }
  function grafica(s) {
    const c = $('g-hist'), W = c.clientWidth || 600, A = 320, mi = 58, md = 8, ms = 14, mb = 30, t = s.map(x => Date.parse(x[0])), v = s.map(x => x[1] / 1000), paso = [.02, .05, .1, .2, .5].find(p => (Math.max(...v) - Math.min(...v)) / p <= 5) || 1, y0 = Math.floor(Math.min(...v) / paso) * paso, y1 = Math.ceil(Math.max(...v) / paso) * paso || y0 + paso;
    const X = q => mi + (q - t[0]) / (t.at(-1) - t[0]) * (W - mi - md), Y = q => ms + (y1 - q) / (y1 - y0 || 1) * (A - ms - mb), rejas = Array.from({ length: Math.round((y1 - y0) / paso) + 1 }, (_, i) => y0 + i * paso);
    const meses = []; const d = new Date(t[0]); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); while (+d < t.at(-1)) { meses.push(+d); d.setUTCMonth(d.getUTCMonth() + (W < 560 ? 3 : 2)); }
    c.innerHTML = `<svg viewBox="0 0 ${W} ${A}" role="img" aria-label="Precio medio diario del último año">${rejas.map(q => `<line x1="${mi}" x2="${W - md}" y1="${Y(q)}" y2="${Y(q)}" stroke="#1b2c50"/><text x="0" y="${Y(q) + 5}">${num(q, 2)} €</text>`).join('')}${meses.filter(m => X(m) < W - 40).map(m => `<text x="${X(m)}" y="${A - 6}">${new Date(m).toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' })}</text>`).join('')}<path d="${s.map((x, i) => (i ? 'L' : 'M') + X(t[i]).toFixed(1) + ' ' + Y(v[i]).toFixed(1)).join('')}" fill="none" stroke="#5cb8ff" stroke-width="2.5" stroke-linejoin="round"/><g class="cur" visibility="hidden"><line y1="${ms}" y2="${A - mb}" stroke="#a3b6da"/><circle r="5" fill="#5cb8ff" stroke="#02040b" stroke-width="2"/></g></svg><div class="tip" hidden></div>`;
    const g = c.querySelector('.cur'), tip = c.querySelector('.tip'), svg = c.firstChild;
    svg.onpointermove = e => { const q = e.clientX - svg.getBoundingClientRect().left; let i = 0; t.forEach((x, k) => { if (Math.abs(X(x) - q) < Math.abs(X(t[i]) - q)) i = k; }); g.setAttribute('visibility', 'visible'); g.firstChild.setAttribute('x1', X(t[i])); g.firstChild.setAttribute('x2', X(t[i])); g.lastChild.setAttribute('cx', X(t[i])); g.lastChild.setAttribute('cy', Y(v[i])); tip.hidden = false; tip.textContent = `${corta(s[i][0])}: ${num(v[i], 3)} €`; tip.style.transform = `translate(${Math.max(0, Math.min(W - tip.offsetWidth, X(t[i]) - tip.offsetWidth / 2))}px,0)`; };
    svg.onpointerleave = () => { tip.hidden = true; g.setAttribute('visibility', 'hidden'); };
  }
  // Días que faltan desde la última copia guardada; cada uno se pide una vez y queda en la caché de la web
  async function completaH() {
    const faltan = []; for (let t = Date.parse(H.at(-1).f) + 864e5; t < Date.now() - 2 * 864e5 && faltan.length < 90; t += 864e5) faltan.push(iso(t));
    let mal = 0; await Promise.all([1, 2, 3].map(async () => { for (let f; mal < 3 && (f = faltan.shift());) try { const r = await fetch('api/dia?f=' + f); if (!r.ok) throw 0; const j = await r.json(); if (!j.n) throw 0; H.push(j); } catch { mal++; } }));
    H.sort((a, b) => a.f < b.f ? -1 : 1); pintaH();
  }
  fetch('historico.json').then(r => r.json()).then(j => { H = j; pintaH(); completaH(); }).catch(() => { $('veredicto').textContent = 'No se ha podido cargar la evolución del precio.'; });
  addEventListener('precios', pintaH); $('prov').addEventListener('change', () => { guarda('prov', $('prov').value); pintaH(); });
  let an = 0; new ResizeObserver(() => { const w = $('g-hist').clientWidth; if (w !== an) { an = w; pintaH(); } }).observe($('g-hist'));
}
