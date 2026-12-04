// ==========================================================
// js/consola.js · Consola SELAH: modo inmersivo, modo compacto y Centro de actividad
// No es otro motor: envía con window.SELAH.enviarMensaje, recibe por .js-chat-log (agregarMensaje)
// y refleja el estado real de body[data-estado], la voz y los eventos del único SSE.
// ==========================================================
import { $, esc, icono, estado, guardarPref, hora, toast, modal } from "./core.js";
import { crearEsfera } from "./sphere.js";
import { actividad, agregarPlan } from "./intel-plan.js";

export const ETIQUETAS = Object.freeze({
  idle: "En espera", listening: "Escuchando", processing: "Procesando", speaking: "Hablando",
  awaiting_approval: "Esperando tu autorización", executing: "Ejecutando", success: "Listo",
  error: "Error", offline: "Sin conexión"
});
const RAPIDAS = ["Mis tareas", "¿Qué recuerdas?", "Organiza mi día", "Estado"];

let nodo = null;
let esfera = null;
let ventanaPip = null;

// Document Picture-in-Picture (Chrome/Edge 116+) da una ventana flotante real con DOM; si no existe, el modo
// compacto vive dentro de la página. No se simula una ventana nativa de Windows.
export const flotanteDisponible = () => typeof window !== "undefined" && "documentPictureInPicture" in window;

const SELAH = () => window.SELAH || {};

function crear() {
  nodo = document.createElement("section");
  nodo.className = "asistente";
  nodo.hidden = true;
  nodo.setAttribute("role", "dialog");
  nodo.setAttribute("aria-label", "Conversación con SELAH");
  nodo.innerHTML = `
    <header class="asistente__cab">
      <span class="asistente__estado" aria-live="polite"><i class="punto"></i><b data-c-estado>En espera</b></span>
      <div class="asistente__botones">
        <button class="btn-fantasma" type="button" data-c="actividad" title="Centro de actividad" aria-label="Centro de actividad">${icono("onda", 15)}</button>
        <button class="btn-fantasma" type="button" data-c="modo" title="Modo compacto" aria-label="Cambiar entre inmersivo y compacto">${icono("grid", 15)}</button>
        <button class="btn-fantasma" type="button" data-c="flotante" title="Ventana flotante" aria-label="Abrir en ventana flotante" ${flotanteDisponible() ? "" : "hidden"}>${icono("flotante", 15)}</button>
        <button class="btn-fantasma" type="button" data-c="pantalla" title="Pantalla completa" aria-label="Pantalla completa">${icono("expandir", 15)}</button>
        <button class="btn-fantasma" type="button" data-c="cerrar" title="Cerrar (Esc)" aria-label="Cerrar">${icono("close", 15)}</button>
      </div>
    </header>
    <div class="asistente__esfera"><canvas aria-hidden="true"></canvas></div>
    <p class="asistente__transcripcion" data-c-transcripcion aria-live="polite"></p>
    <p class="asistente__respuesta" data-c-respuesta></p>
    <details class="asistente__historial"><summary>Historial</summary><div class="js-chat-log asistente__log"></div></details>
    <div class="asistente__rapidas">${RAPIDAS.map((r) => `<button class="chip" type="button" data-rapida="${esc(r)}">${esc(r)}</button>`).join("")}</div>
    <form class="asistente__form">
      <button class="btn btn--oro asistente__micro" type="button" data-c="micro" aria-pressed="false" title="Micrófono">${icono("micro", 17)} <span class="sr-only">Micrófono</span></button>
      <input class="entrada" data-c-texto placeholder="Escribe o toca el micrófono…" autocomplete="off" aria-label="Mensaje para SELAH">
      <button class="btn asistente__enviar" type="submit" aria-label="Enviar">${icono("send", 15)}</button>
    </form>
    <div class="asistente__controles">
      <button class="btn btn--fantasma btn--chico" type="button" data-c="interrumpir">${icono("close", 13)} Interrumpir</button>
      <label class="asistente__continua"><input type="checkbox" data-c="continua"> Conversación continua</label>
    </div>`;
  document.body.append(nodo);

  const log = nodo.querySelector(".asistente__log");
  const previos = (estado.historial || []).slice(-30);
  log.innerHTML = previos.map((m) => `
    <div class="msg ${m.role === "user" ? "msg--yo" : ""}">
      <span class="msg__avatar">${m.role === "user" ? "TÚ" : icono("spark", 12)}</span>
      <div class="msg__burbuja">${esc(m.content)}<span class="msg__hora">${hora(m.created_at)}</span></div>
    </div>`).join("");
  const ultima = previos.filter((m) => m.role !== "user").pop();
  nodo.querySelector("[data-c-respuesta]").textContent = ultima?.content || `Hola, ${estado.usuario?.nombre || ""}. ¿En qué te ayudo?`;

  nodo.querySelector(".asistente__form").addEventListener("submit", (e) => {
    e.preventDefault();
    const campo = nodo.querySelector("[data-c-texto]");
    const texto = campo.value.trim();
    if (!texto) return;
    campo.value = "";
    SELAH().enviarMensaje?.(texto);
  });
  nodo.addEventListener("click", (e) => {
    const rapida = e.target.closest("[data-rapida]");
    if (rapida) return SELAH().enviarMensaje?.(rapida.dataset.rapida);
    const accion = e.target.closest("[data-c]")?.dataset.c;
    if (accion === "micro") SELAH().alternarVoz?.(); // el micrófono solo se abre con este clic explícito
    else if (accion === "interrumpir") SELAH().voz?.detener?.();
    else if (accion === "cerrar") cerrarConsola();
    else if (accion === "modo") abrirConsola(nodo.classList.contains("asistente--compacta") ? "inmersivo" : "compacto");
    else if (accion === "pantalla") alternarPantallaConsola();
    else if (accion === "flotante") abrirFlotante();
    else if (accion === "actividad") abrirActividad();
  });
  const continua = nodo.querySelector('[data-c="continua"]');
  continua.checked = Boolean(estado.prefs?.conversacionContinua);
  continua.addEventListener("change", () => {
    guardarPref("conversacionContinua", continua.checked);
    toast(continua.checked ? "Conversación continua: tras cada respuesta vuelvo a escuchar." : "Conversación continua desactivada.", "info", 2600);
  });

  // Estado real: lo publica la máquina de estados en body[data-estado].
  const reflejar = () => {
    const valor = document.body.dataset.estado || "idle";
    nodo.dataset.estado = valor;
    nodo.querySelector("[data-c-estado]").textContent = ETIQUETAS[valor] || ETIQUETAS.idle;
    nodo.querySelector('[data-c="micro"]').setAttribute("aria-pressed", String(valor === "listening"));
    const parar = nodo.querySelector('[data-c="interrumpir"]');
    parar.disabled = !["listening", "speaking"].includes(valor);
    parar.title = parar.disabled ? "Disponible mientras SELAH escucha o habla" : "Detener la escucha o la voz";
    esfera?.setEstado(valor);
    if (valor === "awaiting_approval") nodo.querySelector(".asistente__historial").open = true; // la tarjeta de aprobación está en el historial
  };
  new MutationObserver(reflejar).observe(document.body, { attributes: true, attributeFilter: ["data-estado"] });
  reflejar();
  document.addEventListener("selah:nivel", (e) => esfera?.setNivel(Number(e.detail) || 0));
  document.addEventListener("selah:transcripcion", (e) => {
    nodo.querySelector("[data-c-transcripcion]").textContent = e.detail?.texto ? `«${e.detail.texto}»` : "";
  });
  document.addEventListener("selah:mensaje", (e) => {
    if (e.detail?.role === "user") nodo.querySelector("[data-c-transcripcion]").textContent = `«${e.detail.texto}»`;
    else nodo.querySelector("[data-c-respuesta]").textContent = e.detail?.texto || "";
  });
}

function montarEsfera() {
  esfera?.destruir();
  esfera = crearEsfera(nodo.querySelector(".asistente__esfera canvas"));
  esfera.setEstado(document.body.dataset.estado || "idle");
}

export function consolaAbierta() { return Boolean(nodo && !nodo.hidden); }

export function abrirConsola(modo = "inmersivo") {
  if (!nodo) crear();
  nodo.classList.toggle("asistente--compacta", modo === "compacto");
  nodo.querySelector('[data-c="modo"]').title = modo === "compacto" ? "Expandir" : "Modo compacto";
  if (nodo.hidden) {
    nodo.hidden = false;
    document.body.classList.toggle("asistente-inmersiva", modo !== "compacto");
  } else {
    document.body.classList.toggle("asistente-inmersiva", modo !== "compacto" && !ventanaPip);
  }
  requestAnimationFrame(montarEsfera); // el lienzo necesita su tamaño visible
  if (modo !== "compacto") setTimeout(() => nodo.querySelector("[data-c-texto]")?.focus(), 60);
}

export function cerrarConsola() {
  if (!nodo) return;
  if (ventanaPip) { ventanaPip.close(); return; } // pagehide la devuelve a la página y la cierra
  if (document.fullscreenElement === nodo) document.exitFullscreen().catch(() => {});
  esfera?.destruir();
  esfera = null;
  nodo.hidden = true;
  document.body.classList.remove("asistente-inmersiva");
}

async function alternarPantallaConsola() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await nodo.requestFullscreen();
  } catch { toast("Tu navegador no permite pantalla completa aquí.", "error"); }
}

async function abrirFlotante() {
  if (!flotanteDisponible() || ventanaPip) return;
  try {
    ventanaPip = await window.documentPictureInPicture.requestWindow({ width: 360, height: 540 });
    for (const hoja of document.querySelectorAll('link[rel="stylesheet"], style')) {
      const copia = hoja.cloneNode(true);
      if (hoja.href) copia.href = hoja.href; // ruta absoluta: la ventana flotante no tiene la URL de la app
      ventanaPip.document.head.append(copia);
    }
    ventanaPip.document.documentElement.dataset.tema = document.documentElement.dataset.tema || "noche";
    ventanaPip.document.body.classList.add("asistente-pip");
    document.body.classList.remove("asistente-inmersiva");
    nodo.classList.add("asistente--compacta");
    ventanaPip.document.body.append(nodo);
    requestAnimationFrame(montarEsfera);
    ventanaPip.addEventListener("pagehide", () => {
      ventanaPip = null;
      esfera?.destruir();
      esfera = null;
      document.body.append(nodo);
      nodo.hidden = true;
    }, { once: true });
  } catch (error) {
    ventanaPip = null;
    toast("No pude abrir la ventana flotante: " + error.message, "error");
  }
}

// ---------- CENTRO DE ACTIVIDAD ----------
const NOMBRE_EVENTO = {
  "plan.created": "Plan creado", "plan.started": "Plan iniciado", "step.started": "Paso iniciado",
  "step.completed": "Paso verificado", "step.failed": "Paso fallido", "step.cancelled": "Paso cancelado",
  "approval.required": "Requiere autorización", "plan.completed": "Plan completado",
  "plan.failed": "Plan fallido", "plan.cancelled": "Plan cancelado"
};

export function abrirActividad() {
  const pendiente = estado.intentoPendiente;
  modal({
    titulo: "Centro de actividad",
    ancho: "640px",
    cuerpo: `
      <div class="actividad">
        <h4 class="actividad__titulo">Aprobaciones pendientes</h4>
        ${pendiente ? `<div class="alerta alerta--oro" data-intent-id="${esc(pendiente.id)}"><div><b>${esc(pendiente.resumen || "Acción pendiente")}</b>
          <div class="fila mt-8"><button class="btn btn--chico btn--oro" data-intent-id="${esc(pendiente.id)}" data-aprobacion="si">Aprobar</button>
          <button class="btn btn--chico btn--fantasma" data-intent-id="${esc(pendiente.id)}" data-aprobacion="no">Rechazar</button></div></div></div>`
          : `<p class="texto-tenue">Ninguna acción espera tu autorización.</p>`}
        <h4 class="actividad__titulo">Operaciones</h4>
        <div class="js-actividad actividad__planes">${actividad.planes.size ? "" : `<p class="texto-tenue">Aún no hay planes en esta sesión. Pide algo compuesto, por ejemplo «mis metas y mi progreso».</p>`}</div>
        <h4 class="actividad__titulo">Eventos en vivo</h4>
        <ol class="actividad__eventos" data-act-eventos></ol>
      </div>`
  });
  const planes = document.querySelector(".js-actividad");
  for (const datos of [...actividad.planes.values()].reverse()) agregarPlan(datos, [planes]);
  const lista = document.querySelector("[data-act-eventos]");
  const pintar = () => {
    if (!lista.isConnected) return document.removeEventListener("selah:actividad", pintar);
    if (actividad.planes.size) planes.querySelector(":scope > p")?.remove();
    lista.innerHTML = actividad.eventos.length
      ? actividad.eventos.slice(-25).reverse().map((ev) => `<li data-tipo="${esc(ev.tipo)}"><small>${esc(hora(new Date(ev.ts).toISOString()))}</small> <b>${esc(NOMBRE_EVENTO[ev.tipo] || ev.tipo)}</b> ${ev.mensaje === NOMBRE_EVENTO[ev.tipo] ? "" : esc(ev.mensaje)}</li>`).join("")
      : `<li class="texto-tenue">Sin eventos todavía en esta pestaña.</li>`;
  };
  pintar();
  document.addEventListener("selah:actividad", pintar);
}
