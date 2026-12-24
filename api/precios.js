// Precios de ahora. El Ministerio los renueva cada media hora: la copia dura 5 minutos, o 10 si viene del Geoportal, que obliga a hacer cinco peticiones. Con ?v=<versión que ya tienes> solo devuelve la lista entera si algún precio ha cambiado.
const { actuales } = require('../lib/ministerio.js');
let copia = null, hora = 0, pidiendo = null;

module.exports = async (req, res) => {
  try {
    if (!copia || Date.now() - hora > (copia.origen === 'geoportal' ? 6e5 : 3e5)) {
      pidiendo ??= actuales().then(d => { copia = d; hora = Date.now(); }).finally(() => { pidiendo = null; });
      try { await pidiendo; } catch (e) { if (!copia) throw e; }
    }
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    const visto = new Date(hora).toISOString();
    res.status(200).json(req.query.v === copia.v ? { igual: true, v: copia.v, fecha: copia.fecha, visto } : { ...copia, visto });
  } catch (e) {
    console.error(e);
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'No se han podido leer los precios del Ministerio.' });
  }
};
