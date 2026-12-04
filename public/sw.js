// SELAH service worker · solo estáticos. Nunca guarda /api/ ni datos personales.
// Estrategia: network-first con fallback a caché. Así nunca se sirve JS viejo
// mientras hay conexión, y la PWA sigue funcionando sin red.
// Cambiar en cada entrega con JS/CSS nuevos: reinstala y precarga todo junto (offline no mezcla versiones de módulos).
const CACHE = "selah-v4.3.0-prototype-precision";
const ESTATICOS = [
  "/", "/index.html", "/style.css", "/favicon.svg", "/icono.svg",
  "/js/app.js", "/js/core.js", "/js/data.js", "/js/voice.js", "/js/sound.js",
  "/js/sphere.js", "/js/map.js", "/js/fuentes.js",   "/js/capacidades-ui.js", "/js/estados.js", "/js/intel-plan.js", "/js/protocolo.js", "/js/consola.js",
  "/js/voice/wake-word.js", "/js/voice/activity.js", "/js/voice/commands.js",
  "/js/voice/audio-queue.js", "/js/voice/narrator.js", "/js/voice/providers.js",
  "/js/voice/diagnostics.js", "/js/voice/turn-manager.js", "/js/voice/recognition.js",
  "/js/voice/synthesis.js", "/js/voice/engine.js", "/js/voice/echo.js",
  "/js/vision/camera.js", "/js/vision/screen.js", "/js/vision/capture.js",
  "/js/vision/processing.js", "/js/vision/session.js", "/js/vision/hud.js",
  "/js/vision/permissions.js", "/js/vision/diagnostics.js",
  "/js/views/index.js",
  "/js/views/panel.js", "/js/views/nucleo.js", "/js/views/acompanamiento.js",
  "/js/views/memoria.js", "/js/views/espiritual.js", "/js/views/bienestar.js",
  "/js/views/vision.js", "/js/views/territorio.js", "/js/views/actualidad.js",
  "/js/views/feria.js", "/js/views/aprendizaje.js", "/js/views/productividad.js",
  "/js/views/programaciones.js", "/js/views/conexiones.js", "/js/views/seguridad.js",
  "/js/views/transparencia.js", "/js/views/control.js", "/js/views/administracion.js",
  "/js/views/repaso.js", "/js/views/biblioteca.js", "/js/views/directorio.js"
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ESTATICOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true }))
      .then((clientes) => clientes.forEach((c) => c.postMessage({ type: "SELAH_UPDATE_READY", version: CACHE })))
  );
});

self.addEventListener("message", (evento) => {
  if (evento.data?.type === "SELAH_SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (evento) => {
  const url = new URL(evento.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (evento.request.method !== "GET") return;

  const destino = evento.request.destination;
  const esNavegacion = evento.request.mode === "navigate";
  const esEstatico = destino === "script" || destino === "style" || destino === "image";

  evento.respondWith(
    fetch(evento.request)
      .then((respuesta) => {
        if (respuesta.ok && esEstatico) {
          const copia = respuesta.clone();
          evento.waitUntil(caches.open(CACHE).then((c) => c.put(evento.request, copia)));
        }
        if (respuesta.ok && esNavegacion) {
          const copia = respuesta.clone();
          evento.waitUntil(caches.open(CACHE).then((c) => c.put("/index.html", copia)));
        }
        return respuesta;
      })
      .catch(async () => {
        const guardado = esNavegacion
          ? (await caches.match("/index.html")) || (await caches.match("/"))
          : await caches.match(evento.request);
        if (guardado) return guardado;
        return new Response("Sin conexión y recurso no disponible en caché.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      })
  );
});
