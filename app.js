// Plantadex: pokedex de plantas que identifica con la cámara usando Pl@ntNet.
const $ = (s) => document.querySelector(s);
const KEY_API = 'plantadex.apiKey';
const KEY_DEX = 'plantadex.dex';

const video = $('#video'), preview = $('#preview'), canvas = $('#canvas');
const btnCam = $('#btnCam'), btnShot = $('#btnShot'), camMsg = $('#camMsg');
const resultado = $('#resultado'), visor = $('#visor');
let stream = null;
let ultimaFoto = null; // Blob de la última foto enviada

// ---------- almacenamiento ----------
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
// Limpia la clave: quita espacios, saltos de línea y comillas que se cuelan al copiar/pegar.
const limpiarKey = (k) => String(k || '').replace(/[\s"'`«»“”‘’]/g, '');
const getKey = () => limpiarKey(localStorage.getItem(KEY_API));
const getDex = () => leer(KEY_DEX, []);

// ---------- pestañas ----------
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === b.dataset.tab));
  if (b.dataset.tab === 'dex') pintarDex();
}));

// ---------- cámara ----------
btnCam.addEventListener('click', async () => {
  if (stream) return pararCamara();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false,
    });
    video.srcObject = stream;
    video.hidden = false; preview.hidden = true;
    btnShot.disabled = false; btnCam.textContent = 'Apagar cámara';
    camMsg.textContent = 'Encuadra la planta dentro del recuadro y pulsa Identificar.';
  } catch (e) {
    camMsg.textContent = location.protocol !== 'https:' && location.hostname !== 'localhost'
      ? 'La cámara solo funciona en una web con https. Usa «Subir foto» o publica la web.'
      : 'No se pudo abrir la cámara (' + e.name + '). Usa «Subir foto».';
  }
});

function pararCamara() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null; video.srcObject = null;
  btnShot.disabled = true; btnCam.textContent = 'Activar cámara';
}

btnShot.addEventListener('click', async () => {
  if (!stream) return;
  const blob = await redimensionar(video, video.videoWidth, video.videoHeight);
  preview.src = URL.createObjectURL(blob);
  preview.hidden = false; video.hidden = true;
  pararCamara();
  identificar(blob);
});

$('#fileInput').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  pararCamara();
  const img = await cargarImagen(URL.createObjectURL(f));
  const blob = await redimensionar(img, img.naturalWidth, img.naturalHeight);
  preview.src = URL.createObjectURL(blob);
  preview.hidden = false; video.hidden = true;
  e.target.value = '';
  identificar(blob);
});

function cargarImagen(src) {
  return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
}

// Reduce la imagen (máx. 1280 px) para que el envío sea rápido.
function redimensionar(fuente, w, h, max = 1280, calidad = 0.85) {
  const k = Math.min(1, max / Math.max(w, h));
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  canvas.getContext('2d').drawImage(fuente, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', calidad));
}

// ---------- identificación ----------
async function identificar(blob) {
  const key = getKey();
  if (!key) {
    resultado.hidden = false;
    resultado.innerHTML = '<p class="aviso">Falta tu clave de Pl@ntNet. Pulsa ⚙️ arriba a la derecha para añadirla.</p>';
    $('#ajustes').showModal();
    return;
  }
  ultimaFoto = blob;
  resultado.hidden = false;
  resultado.innerHTML = '<p>Analizando la planta… 🌿</p>';
  visor.classList.add('scan');
  camMsg.textContent = 'Analizando…';

  const form = new FormData();
  form.append('images', blob, 'planta.jpg');
  form.append('organs', $('#organo').value);
  const url = 'https://my-api.plantnet.org/v2/identify/all?include-related-images=true&no-reject=false&nb-results=5&lang=es&api-key=' + encodeURIComponent(key);

  try {
    const r = await fetch(url, { method: 'POST', body: form });
    if (r.status === 404) return mostrarError('No he reconocido ninguna planta. Acércate más a una hoja o flor y prueba otra vez.');
    if (!r.ok) return mostrarError(await explicarError(r));
    const data = await r.json();
    mostrarResultados(data.results || []);
  } catch (e) {
    mostrarError('No se pudo conectar con Pl@ntNet. Revisa tu conexión a internet.');
  } finally {
    visor.classList.remove('scan');
    camMsg.textContent = 'Pulsa «Activar cámara» para escanear otra planta.';
  }
}

// Traduce los errores de Pl@ntNet a algo entendible, incluyendo el mensaje original.
async function explicarError(r) {
  let detalle = '';
  try { const j = await r.json(); detalle = j.message || j.error || ''; } catch {}
  const pista = {
    401: 'Pl@ntNet dice que la clave no es válida. Vuelve a copiarla desde my.plantnet.org (pestaña «Settings» / «API key») y pégala en ⚙️.',
    403: 'Pl@ntNet no permite usar tu clave desde esta web. En my.plantnet.org/settings/api-key: 1) marca «Expose my API key»; 2) en «Authorized domains» añade ' + location.hostname + ' y, en otra línea, ' + location.origin + '; 3) guarda.',
    429: 'Has llegado al límite diario de identificaciones de Pl@ntNet. Vuelve a probar mañana.',
  }[r.status] || 'Pl@ntNet ha respondido con un error.';
  return pista + (detalle ? ' [Error ' + r.status + ': ' + detalle + ']' : ' [Error ' + r.status + ']');
}

function mostrarError(msg) { resultado.innerHTML = '<p class="aviso">' + esc(msg) + '</p>'; }

function aPlanta(r) {
  const s = r.species || {};
  return {
    cientifico: s.scientificNameWithoutAuthor || s.scientificName || '¿?',
    autor: s.scientificNameAuthorship || '',
    comun: (s.commonNames && s.commonNames[0]) || '',
    otrosNombres: (s.commonNames || []).slice(1, 4),
    familia: s.family?.scientificNameWithoutAuthor || '',
    genero: s.genus?.scientificNameWithoutAuthor || '',
    gbif: r.gbif?.id || null,
    score: r.score || 0,
    imgRef: r.images?.[0]?.url?.m || r.images?.[0]?.url?.s || '',
  };
}

function mostrarResultados(results) {
  if (!results.length) return mostrarError('No he reconocido ninguna planta. Prueba con otra foto.');
  const plantas = results.slice(0, 3).map(aPlanta);
  const dex = getDex();
  resultado.innerHTML = '<h2>¿Es alguna de estas?</h2>' + plantas.map((p, i) => {
    const ya = dex.some((d) => d.cientifico === p.cientifico);
    return `<div class="cand">
      <img src="${esc(p.imgRef)}" alt="" loading="lazy">
      <div class="info">
        <h3>${esc(p.comun || p.cientifico)}</h3>
        <div class="sci">${esc(p.cientifico)}</div>
        <div class="barra"><i style="width:${Math.round(p.score * 100)}%"></i></div>
        <small>${Math.round(p.score * 100)}% de coincidencia</small>
      </div>
      <button class="btn" data-i="${i}">${ya ? 'Ver ficha' : '¡Atrapada!'}</button>
    </div>`;
  }).join('');
  resultado.querySelectorAll('button[data-i]').forEach((b) =>
    b.addEventListener('click', () => capturar(plantas[+b.dataset.i])));
}

async function capturar(p) {
  const dex = getDex();
  let entrada = dex.find((d) => d.cientifico === p.cientifico);
  if (!entrada) {
    // miniatura pequeña para no llenar el almacenamiento del navegador
    const img = await cargarImagen(URL.createObjectURL(ultimaFoto));
    const mini = await redimensionar(img, img.naturalWidth, img.naturalHeight, 420, 0.7);
    const foto = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(mini); });
    entrada = { ...p, n: (dex.reduce((m, d) => Math.max(m, d.n), 0) + 1), foto, fecha: new Date().toISOString() };
    dex.push(entrada);
    if (!guardar(KEY_DEX, dex)) return mostrarError('El móvil no tiene espacio para guardar más plantas en la Plantadex.');
    resultado.insertAdjacentHTML('afterbegin', `<p class="nueva">🎉 ¡Nueva planta registrada! Nº ${String(entrada.n).padStart(3, '0')}</p>`);
    actualizarContador();
  }
  abrirFicha(entrada);
}

// ---------- pokedex ----------
function actualizarContador() { $('#contador').textContent = getDex().length; }

function pintarDex() {
  const dex = getDex().sort((a, b) => a.n - b.n);
  $('#dexVacia').hidden = dex.length > 0;
  $('#dexLista').innerHTML = dex.map((d) => `<li data-n="${d.n}">
    <img src="${d.foto}" alt="">
    <div class="n">Nº ${String(d.n).padStart(3, '0')}</div>
    <div class="nom">${esc(d.comun || d.cientifico)}</div>
  </li>`).join('');
  $('#dexLista').querySelectorAll('li').forEach((li) =>
    li.addEventListener('click', () => abrirFicha(getDex().find((d) => d.n === +li.dataset.n))));
}

function abrirFicha(d) {
  const wiki = 'https://es.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(d.cientifico);
  const fecha = new Date(d.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  $('#ficha').innerHTML = `
    <img class="ficha-img" src="${d.foto}" alt="">
    <div class="ficha-body">
      <small>Nº ${String(d.n).padStart(3, '0')}</small>
      <h2>${esc(d.comun || d.cientifico)}</h2>
      <div class="sci"><i>${esc(d.cientifico)}</i> ${esc(d.autor)}</div>
      <dl>
        ${d.otrosNombres?.length ? `<dt>También</dt><dd>${esc(d.otrosNombres.join(', '))}</dd>` : ''}
        <dt>Familia</dt><dd>${esc(d.familia || '¿?')}</dd>
        <dt>Género</dt><dd>${esc(d.genero || '¿?')}</dd>
        <dt>Acierto</dt><dd>${Math.round(d.score * 100)}%</dd>
        <dt>Descubierta</dt><dd>${fecha}</dd>
      </dl>
      <p><a href="${wiki}" target="_blank" rel="noopener">Leer en Wikipedia</a>
      ${d.gbif ? ` · <a href="https://www.gbif.org/species/${d.gbif}" target="_blank" rel="noopener">Ver en GBIF</a>` : ''}</p>
      <form method="dialog" class="row"><button class="btn">Cerrar</button></form>
    </div>`;
  $('#ficha').showModal();
}

// ---------- ajustes ----------
$('#btnAjustes').addEventListener('click', () => { $('#apiKey').value = getKey(); $('#ajustes').showModal(); });
$('#btnGuardarKey').addEventListener('click', () => localStorage.setItem(KEY_API, limpiarKey($('#apiKey').value)));
$('#btnProbarKey').addEventListener('click', async () => {
  const key = limpiarKey($('#apiKey').value);
  const out = $('#estadoKey');
  if (!key) { out.textContent = 'Primero pega la clave.'; return; }
  out.textContent = 'Comprobando…';
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'); g.fillStyle = '#3a7d2c'; g.fillRect(0, 0, 64, 64);
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg'));
  const form = new FormData(); form.append('images', blob, 'prueba.jpg'); form.append('organs', 'auto');
  try {
    const r = await fetch('https://my-api.plantnet.org/v2/identify/all?api-key=' + encodeURIComponent(key), { method: 'POST', body: form });
    // 404 = la clave funciona pero la imagen de prueba no es una planta (es lo esperado)
    if (r.ok || r.status === 404) { localStorage.setItem(KEY_API, key); out.textContent = '✅ La clave funciona y se ha guardado.'; }
    else out.textContent = '❌ ' + await explicarError(r);
  } catch { out.textContent = '❌ No se pudo conectar con Pl@ntNet. Revisa la conexión.'; }
});
$('#btnBorrar').addEventListener('click', () => {
  if (confirm('¿Seguro que quieres borrar todas las plantas descubiertas?')) {
    localStorage.removeItem(KEY_DEX); actualizarContador(); pintarDex(); $('#ajustes').close();
  }
});

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

actualizarContador();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
