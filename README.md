# Plantadex: cómo probarla en el móvil

## 1. Consigue tu clave de Pl@ntNet (gratis)
1. Entra en https://my.plantnet.org/ y crea una cuenta.
2. En tu perfil copia la **API key** (empieza por `2b10…`).
3. En https://my.plantnet.org/settings/api-key marca **Expose my API key** y en **Authorized domains** añade tu dominio (p. ej. `inigo78.github.io` y, en otra línea, `https://inigo78.github.io`).
   (por ejemplo `tu-plantadex.netlify.app`). Si no lo haces, Pl@ntNet rechazará las peticiones.
   Límite gratuito: 500 identificaciones al día.

## 2. Publica la web con https
La cámara del móvil solo funciona en webs con `https`. La forma más fácil:

**Netlify Drop**
1. Abre https://app.netlify.com/drop en el ordenador e inicia sesión (cuenta gratuita).
2. Arrastra la carpeta `pokedex-plantas` entera.
3. Te da una dirección tipo `https://algo-raro.netlify.app` (puedes cambiar el nombre en *Site settings*).

Alternativa: GitHub Pages (subir la carpeta a un repositorio y activar Pages).

## 3. Úsala
1. Abre la dirección en el móvil (Chrome en Android, Safari en iPhone).
2. Pulsa ⚙️ y pega tu clave de Pl@ntNet.
3. *Activar cámara* → encuadra una hoja o flor → *Identificar*.
4. Elige la planta correcta y pulsa **¡Atrapada!**: se guarda en *Mi Plantadex* con su número, foto y ficha.
5. Para tenerla como una app: menú del navegador → **Añadir a pantalla de inicio**.

## Notas
- Las plantas descubiertas se guardan en el propio móvil (si borras los datos del navegador se pierden).
- Si la cámara no abre, el botón **Subir foto** también sirve.
- Archivos: `index.html` (pantalla), `style.css` (aspecto), `app.js` (lógica), `manifest.json` + `sw.js` (instalable).
