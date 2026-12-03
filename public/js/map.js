// ==========================================================
// js/map.js · Mapa de teselas (OpenStreetMap) sin librerías
// Proyección Web Mercator, arrastre, zoom y marcadores.
// Las teselas pasan por el servidor local (/api/tiles) para
// no exponer tu IP directamente y poder cachearlas.
// ==========================================================

const TESELA = 256;

function proyectar(lat, lon, zoom) {
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n * TESELA;
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * TESELA;
  return { x, y };
}

function desproyectar(x, y, zoom) {
  const n = 2 ** zoom;
  const lon = (x / (n * TESELA)) * 360 - 180;
  const m = y / (n * TESELA);
  const lat = (2 * Math.atan(Math.exp((0.5 - m) * 2 * Math.PI)) - Math.PI / 2) * (180 / Math.PI);
  return { lat, lon };
}

export class Mapa {
  constructor(canvas, opciones = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.centro = opciones.centro || { lat: -9.19, lon: -75.0 };
    this.zoom = opciones.zoom ?? 5;
    this.minZoom = opciones.minZoom ?? 2;
    this.maxZoom = opciones.maxZoom ?? 17;
    this.interactivo = opciones.interactivo !== false;
    this.marcadores = [];
    this.teselas = new Map();
    this.arrastrando = false;
    this.ultimo = null;
    this.t = 0;
    this.activo = true;
    this.alMarcador = opciones.alMarcador || (() => {});
    this.alMover = opciones.alMover || (() => {});
    this.avisoError = opciones.avisoError || null;
    this.fallosTesela = 0;
    this.exitosTesela = 0;
    this.escala = 1;

    this.resizeObserver = new ResizeObserver(() => this.redimensionar());
    this.resizeObserver.observe(canvas);

    if (this.interactivo) this.conectarEventos();
    this.redimensionar();
    this.bucle = setInterval(() => {
      if (!this.activo || document.hidden) return;
      this.t += 1;
      this.dibujar();
    }, 900);
  }

  redimensionar() {
    const caja = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.ancho = Math.max(240, caja.width || 600);
    this.alto = Math.max(220, caja.height || 360);
    this.canvas.width = Math.round(this.ancho * dpr);
    this.canvas.height = Math.round(this.alto * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dibujar();
  }

  conectarEventos() {
    const canvas = this.canvas;
    canvas.addEventListener("pointerdown", (e) => {
      this.arrastrando = true;
      this.ultimo = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.arrastrando || !this.ultimo) return;
      const dx = e.clientX - this.ultimo.x;
      const dy = e.clientY - this.ultimo.y;
      this.ultimo = { x: e.clientX, y: e.clientY };
      const centroPx = proyectar(this.centro.lat, this.centro.lon, this.zoom);
      const nuevo = desproyectar(centroPx.x - dx, centroPx.y - dy, this.zoom);
      this.centro = { lat: Math.max(-82, Math.min(82, nuevo.lat)), lon: ((nuevo.lon + 540) % 360) - 180 };
      this.dibujar();
      this.alMover(this.centro, this.zoom);
    });
    const soltar = () => { this.arrastrando = false; this.ultimo = null; };
    canvas.addEventListener("pointerup", soltar);
    canvas.addEventListener("pointercancel", soltar);
    canvas.addEventListener("pointerleave", soltar);
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom + (e.deltaY < 0 ? 1 : -1)));
      this.dibujar();
      this.alMover(this.centro, this.zoom);
    }, { passive: false });
    canvas.addEventListener("click", (e) => {
      const caja = canvas.getBoundingClientRect();
      const x = e.clientX - caja.left;
      const y = e.clientY - caja.top;
      let mejor = null;
      let distancia = 20;
      for (const m of this.marcadores) {
        const p = proyectar(m.lat, m.lon, this.zoom);
        const centro = proyectar(this.centro.lat, this.centro.lon, this.zoom);
        const sx = p.x - centro.x + this.ancho / 2;
        const sy = p.y - centro.y + this.alto / 2;
        const d = Math.hypot(sx - x, sy - y);
        if (d < distancia) { distancia = d; mejor = m; }
      }
      if (mejor) this.alMarcador(mejor);
    });
  }

  setCentro(lat, lon, zoom = this.zoom) {
    this.centro = { lat, lon };
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    this.dibujar();
  }

  setMarcadores(lista) {
    this.marcadores = lista || [];
    this.dibujar();
  }

  acercar() { this.zoom = Math.min(this.maxZoom, this.zoom + 1); this.dibujar(); }
  alejar() { this.zoom = Math.max(this.minZoom, this.zoom - 1); this.dibujar(); }

  // Una sola consulta y un solo aviso: <img> no expone el código HTTP, fetch sí.
  async diagnosticarTeselas(src) {
    let estado = 0;
    try { estado = (await fetch(src, { credentials: "same-origin" })).status; } catch {}
    this.causaTesela = estado === 403 ? "privacidad" : "conexion";
    this.avisoError?.(this.causaTesela === "privacidad"
      ? "Mapa base desactivado por privacidad (modo solo local o ALLOW_TILES=false). Marcadores y datos locales siguen visibles."
      : `Mapa base sin conexión${navigator.onLine === false ? " (el equipo está fuera de línea)" : " con OpenStreetMap"}. Marcadores y datos locales siguen visibles.`);
    this.dibujar();
  }

  cargarTesela(z, x, y) {
    const clave = `${z}/${x}/${y}`;
    const existente = this.teselas.get(clave);
    if (existente) return existente;
    const imagen = new Image();
    imagen.crossOrigin = "anonymous";
    imagen.onload = () => { this.exitosTesela++; this.dibujar(); };
    imagen.onerror = () => {
      imagen.error = true;
      this.fallosTesela++;
      if (this.fallosTesela === 1) this.diagnosticarTeselas(imagen.src);
      this.dibujar();
    };
    imagen.src = `/api/tiles/${z}/${x}/${y}.png`;
    this.teselas.set(clave, imagen);
    if (this.teselas.size > 260) this.teselas.delete(this.teselas.keys().next().value);
    return imagen;
  }

  dibujar() {
    if (!this.ancho) return;
    const ctx = this.ctx;
    const w = this.ancho;
    const h = this.alto;
    const zoom = this.zoom;
    const centroPx = proyectar(this.centro.lat, this.centro.lon, zoom);
    const origenX = centroPx.x - w / 2;
    const origenY = centroPx.y - h / 2;
    const n = 2 ** zoom;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#061019";
    ctx.fillRect(0, 0, w, h);

    const xIni = Math.floor(origenX / TESELA);
    const yIni = Math.floor(origenY / TESELA);
    const xFin = Math.ceil((origenX + w) / TESELA);
    const yFin = Math.ceil((origenY + h) / TESELA);

    for (let x = xIni; x < xFin; x++) {
      for (let y = yIni; y < yFin; y++) {
        if (y < 0 || y >= n) continue;
        const tx = ((x % n) + n) % n;
        const img = this.cargarTesela(zoom, tx, y);
        const px = x * TESELA - origenX;
        const py = y * TESELA - origenY;
        if (img?.complete && img.naturalWidth) {
          ctx.drawImage(img, px, py, TESELA, TESELA);
        } else {
          ctx.fillStyle = "#081826";
          ctx.fillRect(px, py, TESELA, TESELA);
          ctx.strokeStyle = "rgba(95,211,196,.06)";
          ctx.strokeRect(px + 0.5, py + 0.5, TESELA, TESELA);
        }
      }
    }

    // Velo para integrar el mapa con el tema.
    ctx.fillStyle = "rgba(4, 14, 24, 0.34)";
    ctx.fillRect(0, 0, w, h);

    if (this.fallosTesela > 0 && this.exitosTesela === 0) {
      ctx.fillStyle = "rgba(3,10,18,.86)";
      ctx.fillRect(w * .05, h / 2 - 34, w * .9, 68);
      ctx.textAlign = "center";
      ctx.fillStyle = "#E7C98F";
      ctx.font = "12px Inter, sans-serif";
      ctx.fillText("Mapa base sin teselas", w / 2, h / 2 - 8);
      ctx.fillStyle = "#D5E2EE";
      ctx.font = "11px Inter, sans-serif";
      ctx.fillText(this.causaTesela === "privacidad" ? "Desactivado por privacidad · datos locales visibles"
        : this.causaTesela === "conexion" ? "Sin conexión con OpenStreetMap · datos locales visibles"
        : "Comprobando conexión del mapa…", w / 2, h / 2 + 14);
      ctx.textAlign = "left";
    }

    // Retícula de coordenadas
    ctx.strokeStyle = "rgba(95,211,196,.16)";
    ctx.lineWidth = 1;
    const paso = zoom >= 8 ? 1 : zoom >= 5 ? 5 : 15;
    for (let lat = -80; lat <= 80; lat += paso) {
      const p = proyectar(lat, 0, zoom);
      const y = p.y - origenY;
      if (y > 0 && y < h) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        ctx.fillStyle = "rgba(143,182,232,.4)"; ctx.font = "9px Inter, sans-serif";
        ctx.fillText(`${lat}°`, 4, y - 2);
      }
    }

    // Marcadores
    const pulso = 0.5 + 0.5 * Math.sin(this.t * 0.8);
    for (const m of this.marcadores) {
      const p = proyectar(m.lat, m.lon, zoom);
      const x = p.x - origenX;
      const y = p.y - origenY;
      if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue;
      const color = m.color || "#E7C98F";
      const radio = m.radio || 5;

      ctx.beginPath();
      ctx.arc(x, y, radio + 5 + pulso * 4, 0, Math.PI * 2);
      ctx.fillStyle = `${color}18`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, radio, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.strokeStyle = "rgba(255,255,255,.55)";
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();

      if (m.etiqueta) {
        ctx.font = "10px 'Chakra Petch', sans-serif";
        const texto = m.etiqueta;
        const medido = ctx.measureText(texto).width;
        const lx = Math.max(4, Math.min(x + radio + 5, w - medido - 14));
        const ly = Math.max(12, Math.min(h - 6, y - 8));
        ctx.fillStyle = "rgba(3,10,18,.82)";
        ctx.fillRect(lx, ly, medido + 8, 15);
        ctx.fillStyle = color;
        ctx.fillText(texto, lx + 4, ly + 11);
      }
    }

    // Rosa de orientación
    ctx.strokeStyle = "rgba(231,201,143,.4)";
    ctx.beginPath();
    ctx.arc(w - 26, 26, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w - 26, 14); ctx.lineTo(w - 26, 22);
    ctx.moveTo(w - 26, 30); ctx.lineTo(w - 26, 38);
    ctx.stroke();
    ctx.fillStyle = "rgba(231,201,143,.7)";
    ctx.font = "8px 'Chakra Petch', sans-serif";
    ctx.fillText("N", w - 29, 12);
  }

  destruir() {
    this.activo = false;
    clearInterval(this.bucle);
    this.resizeObserver.disconnect();
  }
}
