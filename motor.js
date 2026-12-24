// Tu coche: qué motor lleva, cuánto gasta y qué cuesta cada ruta. El campo #fuel sigue mandando en el resto de la web; aquí se decide qué opciones tiene.
const Motor = (() => {
  const svg = (forma, dentro) => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${forma}${dentro}</svg>`, letra = t => `<text x="12" y="15.5" text-anchor="middle">${t}</text>`, rayo = '<path d="M13.2 5.5 8.5 13h3l-.9 5.5L15.5 11h-3.1z" fill="currentColor" stroke="none"/>', circulo = '<circle cx="12" cy="12" r="10"/>';
  // Las formas son las de la etiqueta europea de los surtidores: círculo la gasolina, cuadrado el diésel, hexágono la carga
  const TIPOS = {
    gasolina: { n: 'Gasolina', fuels: [0, 1, 4], l: 6.5, ico: svg(circulo, letra('E5')) }, diesel: { n: 'Diésel', fuels: [2, 3], l: 5.4, ico: svg('<rect x="2.5" y="2.5" width="19" height="19" rx="1.5"/>', letra('B7')) },
    hibrido: { n: 'Híbrido', fuels: [0, 1], l: 4.8, ico: svg(circulo, rayo) }, electrico: { n: 'Eléctrico', fuels: [ELEC], l: 0, ico: svg('<path d="M7 3h10l5 9-5 9H7l-5-9z"/>', rayo) } };
  let e = { t: null, enchufe: false, l: {}, k: 17, p: .5, a: 50 }; try { Object.assign(e, JSON.parse(lee('motor'))); } catch {}
  if (!TIPOS[e.t]) { const f = +$('fuel').value; e.t = f === ELEC ? 'electrico' : f === 2 || f === 3 ? 'diesel' : 'gasolina'; }
  const luz = () => e.t === 'electrico' || e.t === 'hibrido' && e.enchufe, quema = () => e.t !== 'electrico', litros = () => e.l[e.t] ?? TIPOS[e.t].l, salva = () => guarda('motor', JSON.stringify(e));
  let ultimoF = null; // último carburante elegido, para volver a él desde los cargadores

  $('motores').innerHTML = Object.entries(TIPOS).map(([k, m]) => `<label><input type="radio" name="motor" value="${k}">${m.ico}${m.n}</label>`).join('');
  function pinta() {
    const antes = $('fuel').value, l = [...TIPOS[e.t].fuels, ...(quema() && luz() ? [ELEC] : [])]; $('fuel').innerHTML = l.map(i => `<option value="${i}">${FUEL[i]}</option>`).join(''); $('fuel').value = l.includes(+antes) ? antes : l[0]; if (fuel() !== ELEC) ultimoF = fuel();
    document.querySelector(`#motores [value=${e.t}]`).checked = true; $('c-enchufe').hidden = e.t !== 'hibrido'; $('enchufe').checked = e.enchufe; $('c-fuel').hidden = l.length < 2; $('capas').hidden = !(quema() && luz()); pintaCapas();
    $('cm-l').hidden = !quema(); $('cm-k').hidden = $('cm-p').hidden = !luz(); $('cm-a').hidden = !(quema() && luz()); $('m-l').value = num(litros(), 1); $('m-k').value = num(e.k, e.k % 1 ? 1 : 0); $('m-p').value = num(e.p, 2); $('m-a').value = num(e.a);
    return $('fuel').value !== antes;
  }
  const pintaCapas = () => document.querySelectorAll('#capas button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.capa === 'luz') === (fuel() === ELEC)));
  const pon = f => { $('fuel').value = f; $('fuel').dispatchEvent(new Event('change')); }, avisa = () => dispatchEvent(new Event('motor'));
  function cambia() { salva(); pinta() ? $('fuel').dispatchEvent(new Event('change')) : avisa(); }
  $('motores').addEventListener('change', ev => { e.t = ev.target.value; cambia(); }); $('enchufe').addEventListener('change', ev => { e.enchufe = ev.target.checked; cambia(); });
  $('fuel').addEventListener('change', () => { if (fuel() !== ELEC) ultimoF = fuel(); pintaCapas(); });
  $('capas').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) pon(b.dataset.capa === 'luz' ? ELEC : ultimoF ?? 0); });
  const LIM = { l: [1, 40], k: [5, 60], p: [0, 3], a: [0, 300] };
  for (const c of Object.keys(LIM)) $('m-' + c).addEventListener('change', ev => { const v = parseFloat(ev.target.value.replace(',', '.')); if (v >= LIM[c][0] && v <= LIM[c][1]) { c === 'l' ? e.l[e.t] = v : e[c] = v; salva(); avisa(); } pinta(); });

  pinta();
  return { luz, quema, carburante: () => ultimoF ?? 0,
    // Consumo y coste de una ruta. media: precio medio del litro en la ruta, en milésimas de euro
    gasto(km, media) { const r = Calculo.gasto({ km, litros: quema() ? litros() : 0, kwh: luz() ? e.k : 0, autonomia: quema() ? e.a : Infinity, precioL: media / 1000, precioK: e.p }); return [r.l && num(r.l, 1) + ' litros', r.kwh && num(r.kwh, 1) + ' kWh'].filter(Boolean).join(' y ') + (r.eur == null ? '' : `, ${num(r.eur, 2)} €`); },
    // Si los cargadores no se pueden leer, se vuelve al carburante o a la gasolina
    falla() { if (!quema()) e.t = 'gasolina'; $('fuel').value = String(ultimoF ?? 0); pinta(); } };
})();
