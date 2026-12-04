// ==========================================================
// js/core.js · Estado, API, componentes y utilidades
// Todo lo compartido entre vistas vive aquí.
// ==========================================================
import { ICONOS } from "./data.js";

export const estado = {
  usuario: null,
  prefs: {},
  resumen: null,
  modulo: "panel",
  tab: "resumen",
  conectores: [],
  voz: { configurada: false, voces: [] },
  proveedor: "local",
  hablando: false,
  escuchando: false,
  cargando: false
};

// ---------- SELECTORES ----------
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

// ---------- SEGURIDAD AL PINTAR ----------
const ENTIDADES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ENTIDADES[c]);
}

/** URL de datos externos o del usuario: solo http(s); lo demás (javascript:, data:…) se descarta. */
export function urlExterna(valor) {
  try {
    const url = new URL(String(valor || ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

// ---------- API ----------
// GET idénticos simultáneos comparten una sola petición (p. ej. /api/health desde el arranque y el panel).
// Solo en memoria de esta pestaña; cada llamador recibe su copia. No se cachea nada tras responder.
const enCurso = new Map();

// Una escritura lanzada desde un clic bloquea su botón hasta que responde: un doble clic no la duplica.
let botonDelClic = null;
globalThis.document?.addEventListener?.("click", (e) => {
  botonDelClic = e.target?.closest?.("button") || null;
  setTimeout(() => { botonDelClic = null; });
}, true);

export function api(ruta, opciones = {}) {
  const metodo = (opciones.method || "GET").toUpperCase();
  if (metodo !== "GET" && botonDelClic && !botonDelClic.disabled) {
    const boton = botonDelClic;
    boton.disabled = true;
    return pedirApi(ruta, opciones).finally(() => { boton.disabled = false; });
  }
  if (metodo !== "GET" || opciones.signal) return pedirApi(ruta, opciones);
  if (!enCurso.has(ruta)) enCurso.set(ruta, pedirApi(ruta, opciones).finally(() => enCurso.delete(ruta)));
  return enCurso.get(ruta).then((datos) => (datos && typeof datos === "object" ? structuredClone(datos) : datos));
}

async function pedirApi(ruta, opciones, reintento = false) {
  const limite = AbortSignal.timeout?.(90_000);
  const señal = opciones.signal && limite && AbortSignal.any
    ? AbortSignal.any([opciones.signal, limite]) : opciones.signal || limite;
  let respuesta;
  try {
    respuesta = await fetch(ruta, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(opciones.headers || {}) },
      ...opciones,
      signal: señal,
      body: opciones.body && typeof opciones.body !== "string" ? JSON.stringify(opciones.body) : opciones.body
    });
  } catch (fallo) {
    // Mensaje legible en vez de "signal timed out"/"Failed to fetch". Nunca se reintenta: una escritura podría duplicarse.
    const agotado = limite?.aborted || fallo?.name === "TimeoutError";
    if (fallo?.name === "AbortError" && !agotado) throw fallo;
    const escritura = (opciones.method || "GET").toUpperCase() !== "GET";
    const error = new Error(agotado
      ? `SELAH tardó demasiado en responder.${escritura ? " Revisa si la acción se aplicó antes de repetirla." : ""}`
      : "No hay conexión con el servidor de SELAH.");
    error.codigo = agotado ? "TIEMPO_AGOTADO" : "SIN_SERVIDOR";
    throw error;
  }

  const tipo = respuesta.headers.get("content-type") || "";
  const datos = tipo.includes("json") ? await respuesta.json().catch(() => ({})) : await respuesta.text();

  if (!respuesta.ok) {
    // 429 en una lectura: un único reintento respetando Retry-After (≤ 10 s). Las escrituras nunca se repiten solas.
    const esperaSeg = Number(respuesta.headers.get("retry-after"));
    if (respuesta.status === 429 && !reintento && (opciones.method || "GET").toUpperCase() === "GET" && esperaSeg > 0 && esperaSeg <= 10) {
      await new Promise((r) => setTimeout(r, esperaSeg * 1000));
      return pedirApi(ruta, opciones, true);
    }
    // 502 con el texto crudo de Node ("fetch failed", ENOTFOUND…): mensaje legible; el resto pasa tal cual.
    const crudo = /fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|aborted|timeout/i;
    const texto = respuesta.status === 502 && crudo.test(datos?.error || "") ? "La fuente externa no respondió (sin internet o servicio caído). Prueba de nuevo más tarde." : datos?.error;
    const error = new Error(texto || `Error ${respuesta.status}`);
    error.reintentarEn = esperaSeg || null;
    error.status = respuesta.status;
    error.codigo = datos?.codigo || "";
    error.datos = datos;
    if (respuesta.status === 401) {
      document.dispatchEvent(new CustomEvent("selah:sin-sesion", {
        detail: { codigo: error.codigo, mensaje: error.message }
      }));
    }
    throw error;
  }
  return datos;
}

// ---------- ICONOS ----------
export function icono(nombre, tam = 18, clase = "") {
  const cuerpo = ICONOS[nombre] || ICONOS.spark;
  return `<svg class="ico ${clase}" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true" focusable="false">${cuerpo}</svg>`;
}

// ---------- FECHAS ----------
export function fecha(iso, opciones = {}) {
  if (iso === null || iso === undefined || iso === "") return "—";
  // Las fechas sin hora ("2026-11-25") se interpretan al mediodía local
  // para que no retrocedan un día por la zona horaria.
  const valor = typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso;
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-PE", { day: "2-digit", month: "short", ...opciones });
}
export function fechaHora(iso) {
  if (iso === null || iso === undefined || iso === "") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function hora(iso) {
  if (iso === null || iso === undefined || iso === "") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
}
export function hace(iso) {
  if (iso === null || iso === undefined || iso === "") return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "—";
  const min = Math.round(ms / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} d`;
}
export function hoyISO() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
export function saludoHora() {
  const h = new Date().getHours();
  if (h < 6) return "Buenas noches";
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

// ---------- TEXTO ----------
export function capitalizar(texto = "") {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
export function corto(texto, max = 120) {
  const t = String(texto || "").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}
export function iniciales(nombre = "") {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

// ---------- AVISOS FLOTANTES ----------
export function toast(mensaje, tipo = "info", ms = 4200) {
  const caja = $("#toasts");
  if (!caja) return;
  // Varias peticiones que fallan a la vez daban el mismo aviso apilado: se muestra una sola vez mientras está visible.
  if ([...caja.children].some((t) => t.dataset.mensaje === String(mensaje))) return;
  const el = document.createElement("div");
  el.dataset.mensaje = String(mensaje);
  el.className = `toast toast--${tipo}`;
  el.setAttribute("role", "status");
  el.innerHTML = `${icono(tipo === "error" ? "alerta" : tipo === "ok" ? "check" : "spark", 16)}
    <span>${esc(mensaje)}</span>`;
  caja.append(el);
  requestAnimationFrame(() => el.classList.add("visible"));
  setTimeout(() => {
    el.classList.remove("visible");
    setTimeout(() => el.remove(), 300);
  }, ms);
}

// ---------- MODAL ----------
let cerrarModalActual = null;
let ocultarModal = null;
const ENFOCABLES = "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])";
export function modal({ titulo, cuerpo, acciones = [], ancho = "520px", alCerrar = null }) {
  const capa = $("#modal");
  const caja = $("#modalCaja");
  if (!capa || !caja) return null;

  cerrarModalActual?.();
  clearTimeout(ocultarModal); // un modal abierto justo al cerrar otro no debe ocultarse con el temporizador del anterior
  const previo = document.activeElement;
  caja.style.maxWidth = ancho;
  caja.setAttribute("aria-labelledby", "modalTitulo");
  caja.innerHTML = `
    <header class="modal__cab">
      <h3 id="modalTitulo">${esc(titulo)}</h3>
      <button class="icono-btn" data-cerrar aria-label="Cerrar">${icono("close", 18)}</button>
    </header>
    <div class="modal__cuerpo">${cuerpo}</div>
    ${acciones.length ? `<footer class="modal__pie">${acciones.map((a, i) =>
      `<button class="btn ${a.clase || ""}" data-accion="${i}">${a.icono ? icono(a.icono, 16) : ""}${esc(a.texto)}</button>`
    ).join("")}</footer>` : ""}
  `;

  capa.hidden = false;
  requestAnimationFrame(() => capa.classList.add("visible"));

  const alClicFondo = (e) => {
    if (e.target === capa) cerrar();
  };

  // Tab y Mayús+Tab no salen del diálogo.
  const atrapar = (e) => {
    if (e.key !== "Tab") return;
    const lista = [...caja.querySelectorAll(ENFOCABLES)];
    if (!lista.length) return;
    const [primero, ultimo] = [lista[0], lista.at(-1)];
    if (e.shiftKey ? document.activeElement === primero || !caja.contains(document.activeElement) : document.activeElement === ultimo) {
      e.preventDefault();
      (e.shiftKey ? ultimo : primero).focus();
    }
  };

  let cerrado = false;
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    capa.classList.remove("visible");
    ocultarModal = setTimeout(() => { capa.hidden = true; }, 180);
    capa.removeEventListener("click", alClicFondo);
    document.removeEventListener("keydown", atrapar);
    if (cerrarModalActual === cerrar) cerrarModalActual = null;
    alCerrar?.();
    if (previo?.isConnected && !cerrarModalActual) previo.focus?.();
  };
  cerrarModalActual = cerrar;

  caja.querySelector("[data-cerrar]").addEventListener("click", cerrar);
  capa.addEventListener("click", alClicFondo);
  caja.querySelectorAll("[data-accion]").forEach((boton) => {
    boton.addEventListener("click", async () => {
      const accion = acciones[Number(boton.dataset.accion)];
      const resultado = await accion.onClick?.(caja, cerrar);
      if (resultado !== false) cerrar();
    });
  });
  document.addEventListener("keydown", atrapar);
  (caja.querySelector(".modal__cuerpo " + ENFOCABLES) || caja.querySelector(".modal__pie .btn") || caja.querySelector("[data-cerrar]"))?.focus();
  return { cerrar, caja };
}
export function cerrarModal() {
  cerrarModalActual?.();
}

export function confirmar(titulo, mensaje, textoOk = "Confirmar") {
  return new Promise((resolver) => {
    modal({
      titulo,
      cuerpo: `<p class="texto-suave">${esc(mensaje)}</p>`,
      acciones: [
        { texto: "Cancelar", onClick: () => resolver(false) },
        { texto: textoOk, clase: "btn--oro", onClick: () => resolver(true) }
      ],
      alCerrar: () => resolver(false)
    });
  });
}

/**
 * Pide un PIN nuevo (6–8 dígitos) dos veces en un diálogo con campos de contraseña. Devuelve el PIN o null si se
 * cancela. El valor solo vive en los campos y en la promesa: no se guarda ni se registra; los campos se vacían al cerrar.
 */
export function pedirPin(titulo, ayuda = "") {
  return new Promise((resolver) => {
    let entregado = false;
    const entregar = (valor) => { if (!entregado) { entregado = true; resolver(valor); } };
    const vaciar = (caja) => caja?.querySelectorAll("input").forEach((i) => { i.value = ""; });
    const validar = (caja) => {
      const pin = caja.querySelector("#pinNuevo").value;
      const error = caja.querySelector("#pinError");
      error.textContent = !/^\d{6,8}$/.test(pin) ? "El PIN debe tener entre 6 y 8 números."
        : pin !== caja.querySelector("#pinRepetir").value ? "Los PIN no coinciden." : "";
      if (error.textContent) { caja.querySelector(error.textContent.startsWith("Los") ? "#pinRepetir" : "#pinNuevo").focus(); return false; }
      entregar(pin);
      vaciar(caja);
      return true;
    };
    const m = modal({
      titulo,
      ancho: "420px",
      cuerpo: `
        ${ayuda ? `<p class="texto-suave">${esc(ayuda)}</p>` : ""}
        <form id="pinForm" novalidate>
          <label class="campo">PIN nuevo (6 a 8 números)
            <input id="pinNuevo" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" pattern="\d{6,8}" required aria-describedby="pinError">
          </label>
          <label class="campo">Repite el PIN
            <input id="pinRepetir" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" required aria-describedby="pinError">
          </label>
          <p id="pinError" class="error-campo" role="alert" aria-live="assertive"></p>
        </form>`,
      acciones: [
        { texto: "Cancelar", onClick: (caja) => { vaciar(caja); entregar(null); } },
        { texto: "Guardar PIN", clase: "btn--oro", onClick: (caja) => validar(caja) }
      ],
      alCerrar: () => { vaciar(m?.caja); entregar(null); }
    });
    if (!m) return entregar(null);
    // Enter en cualquiera de los dos campos (un form con dos campos y sin botón submit no se envía solo).
    m.caja.querySelector("#pinForm").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (validar(m.caja)) m.cerrar();
    });
    m.caja.querySelector("#pinNuevo").focus();
  });
}

// ---------- PORTAPAPELES Y DESCARGA ----------
export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    toast("Copiado al portapapeles", "ok", 2200);
  } catch {
    toast("No se pudo copiar. Selecciona el texto manualmente.", "error");
  }
}

export function descargar(nombre, contenido, tipo = "text/plain;charset=utf-8") {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---------- NAVEGACIÓN ----------
export function ir(modulo, tab = null) {
  const destino = tab ? `#/${modulo}/${tab}` : `#/${modulo}`;
  if (location.hash === destino) {
    document.dispatchEvent(new CustomEvent("selah:ir", { detail: { modulo, tab } }));
  } else {
    location.hash = destino;
  }
  document.body.classList.remove("menu-abierto");
  $("#velo")?.setAttribute("hidden", "");
}

export function abrirChat(mensaje = "") {
  document.dispatchEvent(new CustomEvent("selah:chat", { detail: { mensaje } }));
}

// ---------- PREFERENCIAS ----------
export async function guardarPref(clave, valor) {
  estado.prefs[clave] = valor;
  try {
    await api("/api/prefs", { method: "PUT", body: { [clave]: valor } });
  } catch {
    /* la app sigue funcionando aunque no se guarde la preferencia */
  }
}

// ---------- TEMA ----------
export function aplicarEstilo(estilo) {
  document.documentElement.dataset.estilo = estilo === "jarvis" ? "jarvis" : "sereno";
}

export function aplicarTema(tema) {
  const elegido = tema === "amanecer" ? "amanecer" : "noche";
  document.documentElement.dataset.tema = elegido;
  estado.prefs.tema = elegido;
  try { localStorage.setItem("selah-tema", elegido); } catch {}
  const metaColor = document.querySelector('meta[name="theme-color"]:not([media])');
  if (metaColor) metaColor.content = elegido === "noche" ? "#071320" : "#F2F5F1";
  const boton = $("#btnTema");
  if (boton) {
    boton.innerHTML = icono(elegido === "noche" ? "sol" : "luna", 18);
    boton.title = elegido === "noche" ? "Cambiar a tema Amanecer" : "Cambiar a tema Noche";
  }
  document.dispatchEvent(new CustomEvent("selah:tema", { detail: { tema: elegido } }));
}

// ---------- COMPONENTES ----------
export function cabecera(modulo, tab, acciones = "") {
  return `
    <header class="vista__cab">
      <div class="vista__titulos">
        <span class="eyebrow">${esc(modulo.nombre)}</span>
        <h2>${esc(tab?.nombre || modulo.nombre)}</h2>
        <p>${esc(tab?.desc || modulo.desc)}</p>
      </div>
      ${acciones ? `<div class="vista__acciones">${acciones}</div>` : ""}
    </header>
  `;
}

export function tarjeta({ titulo = "", codigo = "", acciones = "", cuerpo = "", clase = "", hud = false }) {
  return `
    <article class="tarjeta ${hud ? "tarjeta--hud" : ""} ${clase}">
      ${titulo ? `
        <header class="tarjeta__cab">
          <h3>${hud ? '<span class="led"></span>' : ""}${esc(titulo)}</h3>
          <div class="tarjeta__acciones">${acciones}${codigo ? `<span class="etiqueta-mini">${esc(codigo)}</span>` : ""}</div>
        </header>` : ""}
      <div class="tarjeta__cuerpo">${cuerpo}</div>
    </article>
  `;
}

export function vacio(iconoNombre, titulo, texto, accion = "") {
  return `
    <div class="vacio">
      <span class="vacio__ico">${icono(iconoNombre, 26)}</span>
      <h4>${esc(titulo)}</h4>
      <p>${esc(texto)}</p>
      ${accion}
    </div>
  `;
}

export function cargando(texto = "Cargando…") {
  return `<div class="cargando-bloque"><span class="spinner"></span><span>${esc(texto)}</span></div>`;
}

export function chip(texto, clase = "", extra = "") {
  return `<span class="chip ${clase}" ${extra}>${esc(texto)}</span>`;
}

// ---------- GRÁFICOS (canvas, sin librerías) ----------
function preparar(canvas, altoCss = null) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const anchoCss = canvas.clientWidth || canvas.parentElement?.clientWidth || 320;
  const alto = altoCss || canvas.clientHeight || 160;
  canvas.width = Math.max(1, Math.round(anchoCss * dpr));
  canvas.height = Math.max(1, Math.round(alto * dpr));
  canvas.style.height = `${alto}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const color = getComputedStyle(document.documentElement).getPropertyValue("--texto").trim() || "#DCE8EF";
  const suave = getComputedStyle(document.documentElement).getPropertyValue("--suave").trim() || "#8FA6B5";
  return { ctx, w: anchoCss, h: alto, color, suave };
}

export function graficoLinea(canvas, datos, { color = "#5FD3C4", minimo = 0, maximo = 5, alto = 170 } = {}) {
  if (!canvas) return;
  const { ctx, w, h, suave } = preparar(canvas, alto);
  const pad = { izq: 28, der: 10, arriba: 14, abajo: 24 };
  const ancho = w - pad.izq - pad.der;
  const altura = h - pad.arriba - pad.abajo;

  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(143,166,181,.16)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.arriba + (altura / 4) * i;
    ctx.beginPath(); ctx.moveTo(pad.izq, y); ctx.lineTo(w - pad.der, y); ctx.stroke();
  }

  const puntos = datos.map((d, i) => {
    const x = pad.izq + (datos.length === 1 ? ancho / 2 : (ancho / (datos.length - 1)) * i);
    const valor = d.valor;
    const y = valor === null || valor === undefined
      ? null
      : pad.arriba + altura - ((valor - minimo) / (maximo - minimo)) * altura;
    return { x, y, etiqueta: d.etiqueta, valor };
  });

  const validos = puntos.filter((p) => p.y !== null);
  if (!validos.length) {
    ctx.fillStyle = suave; ctx.font = "12px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Sin datos todavía", w / 2, h / 2);
    return;
  }

  ctx.beginPath();
  let primero = true;
  for (const p of validos) {
    if (primero) { ctx.moveTo(p.x, p.y); primero = false; }
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();

  const gradiente = ctx.createLinearGradient(0, pad.arriba, 0, h);
  gradiente.addColorStop(0, `${color}44`);
  gradiente.addColorStop(1, `${color}00`);
  ctx.lineTo(validos.at(-1).x, h - pad.abajo);
  ctx.lineTo(validos[0].x, h - pad.abajo);
  ctx.closePath(); ctx.fillStyle = gradiente; ctx.fill();

  ctx.fillStyle = color;
  for (const p of validos) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = suave; ctx.font = "10px Inter, sans-serif"; ctx.textAlign = "center";
  datos.forEach((d, i) => {
    if (datos.length > 8 && i % 2) return;
    ctx.fillText(d.etiqueta || "", puntos[i].x, h - 6);
  });
}

export function graficoBarras(canvas, datos, { color = "#E7C98F", alto = 160 } = {}) {
  if (!canvas) return;
  const { ctx, w, h, suave } = preparar(canvas, alto);
  const pad = { izq: 8, der: 8, arriba: 12, abajo: 26 };
  const ancho = w - pad.izq - pad.der;
  const altura = h - pad.arriba - pad.abajo;
  const max = Math.max(1, ...datos.map((d) => d.valor || 0));
  ctx.clearRect(0, 0, w, h);

  const paso = ancho / Math.max(1, datos.length);
  const anchoBarra = Math.min(34, paso * 0.55);
  datos.forEach((d, i) => {
    const x = pad.izq + paso * i + (paso - anchoBarra) / 2;
    const altoBarra = ((d.valor || 0) / max) * altura;
    const y = pad.arriba + altura - altoBarra;
    const grad = ctx.createLinearGradient(0, y, 0, y + altoBarra);
    grad.addColorStop(0, d.color || color);
    grad.addColorStop(1, `${d.color || color}55`);
    ctx.fillStyle = grad;
    const radio = Math.min(5, anchoBarra / 2);
    ctx.beginPath();
    ctx.roundRect(x, y, anchoBarra, Math.max(2, altoBarra), [radio, radio, 0, 0]);
    ctx.fill();
    ctx.fillStyle = suave; ctx.font = "10px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(d.etiqueta || "", x + anchoBarra / 2, h - 8);
  });
}

export function dona(canvas, porcentaje, { color = "#5FD3C4", etiqueta = "", alto = 120 } = {}) {
  if (!canvas) return;
  const { ctx, w, h, suave } = preparar(canvas, alto);
  const cx = w / 2;
  const cy = h / 2 + 2;
  const radio = Math.min(w, h) * 0.34;
  const sinDato = porcentaje === null || porcentaje === undefined || !Number.isFinite(Number(porcentaje));
  const pct = sinDato ? 0 : Math.max(0, Math.min(100, porcentaje));
  const titulo = getComputedStyle(document.documentElement).getPropertyValue("--titulo").trim() || "#F4F0E6";
  const trazar = (p) => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(7, radio * 0.22);
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(143,166,181,.16)";
    ctx.beginPath(); ctx.arc(cx, cy, radio, 0, Math.PI * 2); ctx.stroke();
    if (!sinDato && p > 0) {
      ctx.strokeStyle = color;
      ctx.beginPath(); ctx.arc(cx, cy, radio, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p) / 100); ctx.stroke();
    }
    ctx.fillStyle = titulo; ctx.textAlign = "center"; ctx.font = "600 18px Inter, sans-serif";
    ctx.fillText(sinDato ? "—" : `${Math.round(p)}%`, cx, cy + 6);
    if (etiqueta) {
      ctx.fillStyle = suave; ctx.font = "10px Inter, sans-serif";
      ctx.fillText(etiqueta, cx, cy + radio + 18);
    }
  };
  // El arco y la cifra van del valor anterior al real (cambio de progreso visible, sin inventar pasos).
  const desde = canvas._pct ?? pct;
  canvas._pct = pct;
  cancelAnimationFrame(canvas._raf);
  if (desde === pct || matchMedia("(prefers-reduced-motion: reduce)").matches) return trazar(pct);
  const inicio = performance.now();
  const paso = (ahora) => {
    const k = Math.min(1, (ahora - inicio) / 480);
    trazar(desde + (pct - desde) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) canvas._raf = requestAnimationFrame(paso);
  };
  canvas._raf = requestAnimationFrame(paso);
}

// ---------- COLORES ----------
export function colorAnimo(score) {
  return ["#E3A6A0", "#E3A6A0", "#E7C98F", "#8FB6E8", "#86D3A8"][Math.max(1, Math.min(5, score)) - 1];
}
export function colorRiesgo(valor) {
  if (valor >= 70) return "#E3A6A0";
  if (valor >= 40) return "#E7C98F";
  return "#86D3A8";
}
