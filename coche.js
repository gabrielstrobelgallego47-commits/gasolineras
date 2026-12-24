// Coche eléctrico o de gasolina según los kilómetros al año
{
  const IDS = ['km', 'anos', 'pub', 'extra', 'ayuda', 'punto', 'litro', 'cg', 'ce', 'casa', 'fuera', 'te', 'tg', 'seg'], ini = Object.fromEntries(IDS.map(i => [i, $('c-' + i).value]));
  const MAX = { km: 200000, anos: 30, pub: 100, extra: 200000, ayuda: 50000, punto: 20000, litro: 10, cg: 40, ce: 60, casa: 3, fuera: 3, te: 10000, tg: 10000, seg: 10000 }, MIN = { km: 1, anos: 1, extra: -100000, seg: -10000 };
  let tocado = false; const lit = i => { const t = $('c-' + i).value.trim().replace(/\s/g, ''); return Number(/,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(t) && !['litro', 'cg', 'ce', 'casa', 'fuera'].includes(i) ? t.replace(/\./g, '') : t || NaN); };
  const e0 = n => num(Math.round(n)) + ' €';
  function litroHoy() { if (tocado) return; const m = D.medias[+$('c-tipo').value]; if (m) $('c-litro').value = num(m / 1000, 3); }
  function calcula() {
    const d = {}; let mal = 0;
    for (const i of IDS) { d[i] = lit(i); const x = !(d[i] >= (MIN[i] ?? 0) && d[i] <= MAX[i]); $('c-' + i).parentNode.classList.toggle('mal', x); $('c-' + i).setAttribute('aria-invalid', x); mal += x; }
    if (mal) { $('c-frase').textContent = $('c-litro').value ? 'Revisa los campos marcados en rojo.' : 'Escribe el precio del litro.'; $('c-corte').textContent = $('p-coche').textContent = ''; $('g-coche').innerHTML = $('c-partes').innerHTML = ''; return; }
    $('s-km').value = d.km;
    const otro = +$('c-tipo').value ? 'el diésel' : 'el de gasolina', r = Calculo.coches(d), g = r.ahorro > 0;
    $('c-frase').innerHTML = Math.abs(r.ahorro) < 1 ? 'Los dos coches te cuestan lo mismo.' : `Con ${num(d.km)} km al año, ${g ? 'el eléctrico' : otro} te sale <b>${e0(Math.abs(r.ahorro))} más barato</b> en ${num(d.anos)} ${d.anos === 1 ? 'año' : 'años'}.`;
    $('c-corte').textContent = r.corte ? `${r.gKm > r.eKm ? 'El eléctrico compensa a partir de' : 'El eléctrico compensa por debajo de'} ${num(Math.round(r.corte / 100) * 100)} km al año.` : `Con estos datos gana siempre ${r.siempre === 'e' ? 'el eléctrico' : otro}, hagas los kilómetros que hagas.`;
    grafica(d, r, otro);
    const n = { compra: 'Compra, comparada con ' + otro, energia: +$('c-tipo').value ? 'Luz o diésel' : 'Luz o gasolina', taller: 'Taller', seguro: 'Seguro, lo que paga de más' };
    $('c-partes').innerHTML = `<table><tr><th>En ${num(d.anos)} ${d.anos === 1 ? 'año' : 'años'}</th><th>Eléctrico</th><th>${otro === 'el diésel' ? 'Diésel' : 'Gasolina'}</th></tr>${Object.keys(n).map(k => `<tr><td>${n[k]}</td><td>${e0(r.el[k])}</td><td>${e0(r.ga[k])}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${e0(r.te)}</td><td>${e0(r.tg)}</td></tr><tr><td>Energía cada 100 km</td><td>${num(r.cien[0], 2)} €</td><td>${num(r.cien[1], 2)} €</td></tr></table>`;
  }
  function grafica(d, r, otro) {
    const c = $('g-coche'), W = c.clientWidth || 600, A = 320, mi = 72, md = 12, ms = 14, mb = 32, mx = Math.min(200000, Math.max(30000, d.km * 1.3, r.corte && r.corte < 100000 ? r.corte * 1.4 : 0));
    const E = k => r.fijoE + r.eKm * k * d.anos, G = k => r.fijoG + r.gKm * k * d.anos, vs = [E(0), E(mx), G(0), G(mx)], hi = Math.max(...vs), lo = Math.min(0, ...vs), pas = (n, m) => { const b = 10 ** Math.floor(Math.log10(n / m || 1)); return [1, 2, 5, 10].map(x => x * b).find(x => n / x <= m); };
    const X = k => mi + k / mx * (W - mi - md), Y = q => ms + (hi - q) / (hi - lo || 1) * (A - ms - mb), py = pas(hi - lo || 1, 5), px = pas(mx, W < 500 ? 3 : 6), ry = [], rx = []; for (let q = Math.ceil(lo / py) * py; q <= hi; q += py) ry.push(q); for (let k = 0; k <= mx; k += px) rx.push(k);
    const arriba = E(mx) > G(mx), cerca = Math.abs(Y(E(mx)) - Y(G(mx))) < 44;
    const rot = (q, t, col, up) => `<text x="${W - md}" y="${Math.min(A - mb - 4, Math.max(ms + 12, Y(q) + (up ? -10 : cerca ? 26 : 24)))}" text-anchor="end" style="fill:${col};font-weight:600;paint-order:stroke;stroke:#071022;stroke-width:4px">${t}</text>`;
    c.innerHTML = `<svg viewBox="0 0 ${W} ${A}" role="img" aria-label="Coste total de cada coche según los kilómetros al año">${ry.map(q => `<line x1="${mi}" x2="${W - md}" y1="${Y(q)}" y2="${Y(q)}" stroke="#1b2c50"/><text x="0" y="${Y(q) + 5}">${num(q)} €</text>`).join('')}${rx.map(k => `<text x="${X(k)}" y="${A - 8}" text-anchor="${k ? X(k) > W - 50 ? 'end' : 'middle' : 'start'}">${num(k)}${k ? '' : ' km'}</text>`).join('')}
<line x1="${X(d.km)}" x2="${X(d.km)}" y1="${ms}" y2="${A - mb}" stroke="#a3b6da" stroke-dasharray="4 4"/><line x1="${X(0)}" y1="${Y(G(0))}" x2="${X(mx)}" y2="${Y(G(mx))}" stroke="#f2a65a" stroke-width="3"/><line x1="${X(0)}" y1="${Y(E(0))}" x2="${X(mx)}" y2="${Y(E(mx))}" stroke="#5cb8ff" stroke-width="3"/>${r.corte && r.corte <= mx ? `<circle cx="${X(r.corte)}" cy="${Y(E(r.corte))}" r="6" fill="#02040b" stroke="#a3b6da" stroke-width="2.5"/>` : ''}
${rot(E(mx), 'Eléctrico', '#8fcaff', arriba)}${rot(G(mx), otro === 'el diésel' ? 'Diésel' : 'Gasolina', '#ffc078', !arriba)}</svg>`;
    $('p-coche').textContent = `Coste total en ${num(d.anos)} ${d.anos === 1 ? 'año' : 'años'} según los kilómetros al año. La línea de puntos son los tuyos${r.corte && r.corte <= mx ? ' y el círculo, donde los dos cuestan igual' : ''}.`;
  }
  const salva = () => guarda('coche', JSON.stringify({ t: $('c-tipo').value, tocado, v: IDS.filter(i => i !== 'litro' || tocado).map(i => [i, $('c-' + i).value]) }));
  try { const g = JSON.parse(lee('coche')); if (g) { tocado = !!g.tocado; if (['0', '2'].includes(g.t)) $('c-tipo').value = g.t; g.v.forEach(([i, v]) => { if (IDS.includes(i)) $('c-' + i).value = v; }); } } catch {}
  $('f-coche').addEventListener('submit', e => e.preventDefault());
  $('f-coche').addEventListener('input', e => { if (e.target.id === 's-km') $('c-km').value = num(+e.target.value); if (e.target.id === 'c-litro') tocado = true; if (e.target.id === 'c-tipo') { tocado = false; $('c-cg').value = e.target.value === '2' ? '5' : '6,5'; litroHoy(); } calcula(); salva(); });
  $('c-reset').addEventListener('click', () => { for (const i of IDS) $('c-' + i).value = ini[i]; $('c-tipo').value = '0'; tocado = false; litroHoy(); calcula(); salva(); });
  addEventListener('precios', () => { litroHoy(); calcula(); }); calcula();
  let an = 0; new ResizeObserver(() => { const w = $('g-coche').clientWidth; if (w !== an) { an = w; calcula(); } }).observe($('g-coche'));
}
