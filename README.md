# Gasolineras baratas

Mapa de precios de las gasolineras de España, paradas baratas en ruta, evolución del precio y comparación de coche eléctrico y de gasolina. Estática, sin compilación.

- `index.html`, `estilo.css`: la página. `app.js`: datos, buscador y mapa. `viaje.js`, `cuando.js`, `coche.js`: una sección cada uno. `gps.js`: navegación a pantalla completa, con modo demostración.
- `calculo.js`: distancias, horarios, ruta y coste de los coches.
- `api/precios.js`: precios de ahora (función de Vercel, copia de 5 a 10 minutos). `api/dia.js`: medias de un día pasado. Las dos usan `lib/ministerio.js`. `api/cargadores.js`: puntos de recarga de la DGT (`lib/cargadores.js`), con copia en `cargadores.json`. `api/trafico.js`: incidencias de la DGT (`lib/trafico.js`), sin copia, porque una incidencia vieja no sirve.
- `precios.json` e `historico.json`: copias para arrancar. Se regeneran con `node actualizar.js` (en la nube de Claude hace falta `NODE_USE_ENV_PROXY=1`). El primer `historico.json` sale de las publicaciones `history-AAAA` de github.com/PabloSoage/openfuel, comprobadas con dos días del Ministerio.
- `provincias.json`: contornos del IGN, del paquete es-atlas. `leaflet.js`: Leaflet 1.9.4.
- Servicios que usa el navegador: teselas del IGN, direcciones de CartoCiudad y rutas del servidor público de OSRM, pensado para poco uso; con muchas visitas hará falta uno propio o de pago.
- `node pruebas/run.js` comprueba cálculos y datos.

En Vercel basta con importar el repositorio y pulsar Deploy.

`motor.js`: tipo de motor, consumo y coste de cada ruta (idea del archivo ruta-motor.html de Gabriel).

Compartir ruta: el enlace va en `#ruta?…` (no llega al servidor). `manifest.webmanifest` e `icono-*.png` permiten instalarla como app; `og.jpg` es la vista previa al pasar el enlace.
