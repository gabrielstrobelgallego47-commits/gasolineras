// Cargadores eléctricos. La DGT renueva la lista una vez al día.
const { cargadores } = require('../lib/cargadores.js');
module.exports = async (req, res) => {
  try { const d = await cargadores(); res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=43200, stale-while-revalidate=86400'); res.status(200).json(d); }
  catch (e) { console.error(e); res.setHeader('Cache-Control', 'no-store'); res.status(502).json({ error: 'No se han podido leer los cargadores.' }); }
};
