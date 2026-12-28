# Ocio (página)

App para decidir qué hacer en un rato libre. Aquí solo va el código: la carta, los libros, el registro, el uso y las
carátulas están en un repositorio privado, y la llave se escribe una vez en cada aparato.

- `datos.js`: lee y guarda en el repositorio privado. `app.js`: pantallas. `escenas.js`: portadas dibujadas.
  `medicion.js`: medición de uso, que también se guarda en el privado.
- `julian.js`: JuLIÁn con la carta y el diario. Contesta el PC, con su propia llave. `julian-chat.js` es el chat común: el
  mismo archivo en Hogar, Voyager y Musicamos; si se cambia aquí, se cambia en todas.
- **Al publicar un cambio, sube el número de `CACHE` en `sw.js`.**
- Este repositorio es público: nada de datos personales, títulos de la carta ni carátulas.
