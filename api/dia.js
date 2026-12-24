// Medias de un día pasado (?f=AAAA-MM-DD). Un día cerrado no cambia, así que la copia dura un año.
const { dia } = require('../lib/ministerio.js');
module.exports = async (req, res) => {
  const f = String(req.query.f || ''), dias = (Date.now() - Date.parse(f)) / 864e5;
  if (!/^\d{4}-\d\d-\d\d$/.test(f) || !(dias > 1 && dias < 120)) return res.status(400).json({ error: 'Fecha no válida.' });
  try {
    const d = await dia(f);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000');
    res.status(200).json(d);
  } catch (e) {
    console.error(e);
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'No se ha podido leer ese día.' });
  }
};
