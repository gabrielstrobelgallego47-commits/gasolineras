// Regenera las copias que usa la web mientras carga: precios.json e historico.json (medias diarias del último año).
const fs = require('fs'), path = require('path'), { actuales, dia } = require('./lib/ministerio.js'), { cargadores } = require('./lib/cargadores.js');
const DIAS = +process.argv[2] || 365, aqui = f => path.join(__dirname, f), iso = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
(async () => {
  const d = await actuales(); fs.writeFileSync(aqui('precios.json'), JSON.stringify(d)); console.log(d.fecha, d.e.length, 'gasolineras');
  const c = await cargadores(); fs.writeFileSync(aqui('cargadores.json'), JSON.stringify(c)); console.log(c.c.length, 'cargadores');
  let h = {}; try { for (const x of JSON.parse(fs.readFileSync(aqui('historico.json')))) h[x.f] = x; } catch {}
  const faltan = []; for (let i = 2; i <= DIAS + 1; i++) if (!h[iso(i)]) faltan.push(iso(i));
  const guarda = () => fs.writeFileSync(aqui('historico.json'), '[\n' + Object.values(h).filter(x => x.f >= iso(DIAS + 1)).sort((a, b) => a.f < b.f ? -1 : 1).map(x => JSON.stringify(x)).join(',\n') + '\n]');
  let n = 0;
  await Promise.all([1, 2, 3, 4].map(async () => { for (let f; f = faltan.shift();) { try { h[f] = await dia(f); } catch (e) { console.log(f, e.message); } if (++n % 20 === 0) { guarda(); console.log(n, f); } } }));
  guarda(); console.log(Object.keys(h).length, 'días');
})();
