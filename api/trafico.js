// Incidencias de tráfico de la DGT, con un minuto de caché.
const { trafico } = require('../lib/trafico.js');
module.exports = async (req, res) => {
  try { const d = await trafico(); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=120'); res.status(200).json(d); }
  catch (e) { console.error(e); res.setHeader('Cache-Control', 'no-store'); res.status(502).json({ error: 'No se han podido leer las incidencias.' }); }
};
