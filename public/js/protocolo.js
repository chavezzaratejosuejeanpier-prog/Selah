// ==========================================================
// js/protocolo.js · Protocolo de presentación (Modo Feria, Fase 13)
// Siete etapas sobre los motores existentes (Intelligence Core, Memory, Vision, System Control,
// Productividad, Voz). Nada sensible se ejecuta solo: cada acción es un botón, y abrir una
// aplicación pide confirmación. Cada resultado dice si es REAL, LOCAL o NO DISPONIBLE: sin simulaciones.
// ==========================================================
import { $, $$, esc, api, estado, icono, ir, toast, confirmar, descargar } from "./core.js";
import { MODULOS } from "./data.js";
import { crearEsfera } from "./sphere.js";

export const PATRON_PROTOCOLO = /protocolo de presentacion/;
const SEGUNDOS_ETAPA = 42; // 7 × 42 s ≈ 5 min

const ETAPAS = [
  { id: "presentacion", titulo: "Presentación de SELAH", narracion: "Hola. Soy SELAH, un asistente que corre en este equipo. Tus datos viven aquí, y cada acción sensible necesita tu autorización." },
  { id: "diagnostico", titulo: "Diagnóstico de capacidades", narracion: "Antes de empezar, compruebo qué está realmente disponible. Lo que no esté, lo digo y sigo con herramientas locales." },
  { id: "inteligencia", titulo: "Inteligencia y memoria", narracion: "Ahora planifico y ejecuto herramientas reales, y guardo un recuerdo de prueba que luego elimino." },
  { id: "vision", titulo: "Visión", narracion: "Visión valida imágenes en local. El análisis con Gemini solo ocurre si está configurado." },
  { id: "control", titulo: "Control autorizado del ordenador", narracion: "Leo el estado del equipo. Para abrir una aplicación, primero pido permiso." },
  { id: "productividad", titulo: "Productividad e información territorial", narracion: "Genero una presentación y consulto lluvia y sismos de fuentes públicas, si hay conexión." },
  { id: "cierre", titulo: "Cierre y arquitectura", narracion: "Eso es SELAH: local, auditado y honesto con lo que puede y no puede hacer. Gracias." }
];

const etiqueta = (tipo) => ({ real: "REAL", local: "LOCAL", no: "NO DISPONIBLE", error: "ERROR" })[tipo];
const fila = (tipo, texto) => `<li class="prot-dato prot-dato--${tipo}"><span class="chip">${etiqueta(tipo)}</span> <span>${esc(texto)}</span></li>`;

let abierto = null;

export function abrirProtocolo() {
  if (abierto) return abierto;
  const capa = document.createElement("section");
  capa.className = "protocolo";
  capa.setAttribute("role", "dialog");
  capa.setAttribute("aria-modal", "true");
  capa.setAttribute("aria-label", "Protocolo de presentación de SELAH");
  capa.innerHTML = `
    <canvas class="protocolo__esfera" id="protEsfera" aria-hidden="true"></canvas>
    <header class="protocolo__cab">
      <span class="eyebrow">SELAH · PROTOCOLO DE PRESENTACIÓN</span>
      <span class="chip chip--cel" id="protEstado">EN CURSO</span>
    </header>
    <ol class="protocolo__pasos" aria-label="Etapas">${ETAPAS.map((e, i) => `<li data-i="${i}"><i>${i + 1}</i><span>${esc(e.titulo)}</span></li>`).join("")}</ol>
    <article class="protocolo__etapa" id="protEtapa" aria-live="polite"></article>
    <div class="protocolo__barra"><i id="protBarra"></i></div>
    <nav class="protocolo__controles" aria-label="Controles de la presentación">
      <button class="btn" id="protAnterior">‹ Anterior</button>
      <button class="btn" id="protPausa">${icono("pause", 15)} <span>Pausar</span></button>
      <button class="btn" id="protOmitir">Omitir etapa</button>
      <button class="btn btn--oro" id="protSiguiente">Siguiente ›</button>
      <button class="btn btn--fantasma" id="protCancelar">${icono("close", 15)} Cancelar</button>
    </nav>`;
  document.body.append(capa);
  const foco = document.activeElement;

  const esfera = crearEsfera($("#protEsfera", capa));
  const diag = {};
  const estadoEtapa = ETAPAS.map(() => "pendiente");
  let i = 0, restante = SEGUNDOS_ETAPA, pausado = false, reloj = 0, vivo = true;
  const control = new AbortController();
  const pedir = (ruta, opciones = {}) => api(ruta, { ...opciones, signal: control.signal });

  const hablar = (texto) => { if (estado.prefs.feriaNarracion !== false) estado.vozApi?.hablar(texto); };
  const callar = () => estado.vozApi?.detener?.();

  async function accion(boton, salida, fn) {
    boton.disabled = true;
    esfera.setEstado("executing");
    try {
      salida.innerHTML = await fn();
      esfera.setEstado("success");
    } catch (error) {
      if (!vivo) return;
      salida.innerHTML = fila("error", error.message);
      esfera.setEstado("error");
    } finally {
      boton.disabled = false;
    }
  }

  async function diagnosticar() {
    const [salud, intel, vision, dispositivos] = await Promise.all([
      pedir("/api/health").catch(() => null),
      pedir("/api/intelligence/status").catch(() => null),
      pedir("/api/vision/status").catch(() => null),
      navigator.mediaDevices?.enumerateDevices?.().catch(() => []) ?? []
    ]);
    Object.assign(diag, {
      servidor: Boolean(salud),
      herramientas: intel?.total ?? null, disponibles: intel?.disponibles ?? null,
      gemini: Boolean(vision?.proveedorGemini),
      camara: dispositivos.some((d) => d.kind === "videoinput"),
      microfono: dispositivos.some((d) => d.kind === "audioinput"),
      sintesis: "speechSynthesis" in window,
      reconocimiento: Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    });
  }
  const diagnosticoListo = diagnosticar();

  const cuerpos = {
    presentacion: () => `
      <p class="protocolo__lema">Asistente local con voz, memoria, visión y control autorizado del equipo.</p>
      <ul class="prot-datos">${fila("local", "Se ejecuta en este equipo (Node.js + SQLite). Sin nube obligatoria.")}${fila("local", "Toda escritura o acción sobre el sistema requiere autorización y queda auditada.")}</ul>`,
    diagnostico: () => `
      <ul class="prot-datos" id="protDiag"><li>Comprobando…</li></ul>`,
    inteligencia: () => `
      <p>Plan local con herramientas reales y un recuerdo sintético (se guarda y se elimina).</p>
      <div class="fila"><button class="btn btn--oro" data-accion="plan">${icono("spark", 14)} Ejecutar plan</button>
      <button class="btn" data-accion="memoria">Guardar y borrar recuerdo de prueba</button></div>
      <ul class="prot-datos" data-salida></ul>`,
    vision: () => `
      <p>Validación local de una imagen sintética generada aquí mismo. La cámara solo se abre desde Visión, con consentimiento.</p>
      <div class="fila"><button class="btn btn--oro" data-accion="imagen">Validar imagen sintética</button>
      <button class="btn" data-accion="abrirVision">Abrir Visión</button></div>
      <ul class="prot-datos" data-salida>${fila(diag.gemini ? "real" : "no", diag.gemini ? "Análisis con Gemini configurado." : "Gemini no configurado: el análisis de contenido no está disponible.")}</ul>`,
    control: () => `
      <p>Lectura del equipo y apertura de una aplicación <b>solo tras confirmar</b>.</p>
      <div class="fila"><button class="btn btn--oro" data-accion="telemetria">Leer CPU y memoria</button>
      <button class="btn" data-accion="calculadora">Abrir calculadora (pide autorización)</button></div>
      <ul class="prot-datos" data-salida></ul>`,
    productividad: () => `
      <p>Documento generado en local y datos públicos de riesgo (requieren internet en el servidor).</p>
      <div class="fila"><button class="btn btn--oro" data-accion="pptx">Generar presentación</button>
      <button class="btn" data-accion="territorio">Consultar lluvia y sismos</button></div>
      <ul class="prot-datos" data-salida></ul>`,
    cierre: () => {
      const rutas = MODULOS.reduce((n, m) => n + m.tabs.length, 0);
      return `<ul class="prot-datos">
        ${fila("real", `${MODULOS.length} módulos y ${rutas} vistas en esta interfaz.`)}
        ${diag.herramientas != null ? fila("real", `${diag.herramientas} herramientas registradas en el Intelligence Core (${diag.disponibles} disponibles ahora).`) : fila("no", "Intelligence Core sin respuesta.")}
        ${fila("local", "Backend Node.js sin dependencias, SQLite local, eventos en vivo por SSE.")}
        ${fila("local", "Permisos por rol, aprobaciones firmadas y auditoría de cada acción.")}
      </ul>
      <p class="texto-suave">Resumen de etapas: ${ETAPAS.slice(0, -1).map((e, n) => `${esc(e.titulo)} (${estadoEtapa[n]})`).join(" · ")}</p>`;
    }
  };

  const acciones = {
    plan: async () => {
      const r = await pedir("/api/intelligence/run", { method: "POST", body: { mensaje: "plan: aplicaciones disponibles y crea una presentación" } });
      const pasos = Object.values(r.resultados || {}).map((p) => `${p.herramienta}: ${p.estado}`).join(" · ");
      return fila(r.proveedor === "gemini" ? "real" : "local", `Plan ${r.modo || ""} (${r.proveedor}): ${pasos || r.error || "sin pasos"}`) + (r.respuesta ? fila("local", r.respuesta) : "");
    },
    memoria: async () => {
      const texto = `Demo SELAH ${new Date().toLocaleTimeString("es")}: el público prefiere respuestas breves`;
      const r = await pedir("/api/memory", { method: "POST", body: { texto, explicito: true, confirmado: true } });
      const id = r.recuerdo?.id;
      if (!id) throw new Error("El recuerdo no devolvió identificador.");
      await pedir(`/api/memory/${encodeURIComponent(id)}`, { method: "DELETE" });
      return fila("real", `Recuerdo sintético guardado (categoría ${r.categoria || "—"}, id ${id}) y eliminado. No se muestran otros recuerdos.`);
    },
    imagen: async () => {
      const c = document.createElement("canvas");
      c.width = 320; c.height = 240;
      const g = c.getContext("2d");
      const grad = g.createLinearGradient(0, 0, 320, 240);
      grad.addColorStop(0, "#0B1020"); grad.addColorStop(1, "#8B5CF6");
      g.fillStyle = grad; g.fillRect(0, 0, 320, 240);
      g.fillStyle = "#E7C98F"; g.font = "bold 40px sans-serif"; g.fillText("SELAH", 92, 132);
      const r = await pedir("/api/vision/validate", { method: "POST", body: { imagen: c.toDataURL("image/jpeg", 0.85), mime: "image/jpeg", ancho: 320, alto: 240 } });
      return fila(r.ok === false ? "error" : "local", `Imagen sintética 320×240: ${r.ok === false ? r.error : "válida para análisis"}.`) +
        fila(diag.gemini ? "real" : "no", diag.gemini ? "Análisis disponible desde Visión." : "Sin Gemini no se analiza el contenido; no se inventa un resultado.");
    },
    abrirVision: async () => { cerrar(); ir("vision", "camara"); return ""; },
    telemetria: async () => {
      const r = await pedir("/api/system/telemetry");
      const pct = (v) => (Number.isFinite(v) ? `${Math.round(v)} %` : "sin dato");
      return fila("real", `CPU: ${pct(r.cpu?.usoPorcentual)} · Memoria: ${pct(r.memoria?.usoPorcentual)} (medido ahora en este equipo).`);
    },
    calculadora: async () => {
      if (!(await confirmar("Autorizar acción", "SELAH abrirá la Calculadora de Windows. ¿Autorizas esta acción?", "Autorizar"))) return fila("local", "Acción no autorizada: no se abrió nada.");
      const r = await pedir("/api/apps/open", { method: "POST", body: { id: "calc" } });
      return fila("real", `${r.nombre || "Calculadora"} abierta con tu autorización (auditado).`);
    },
    pptx: async () => {
      const r = await pedir("/api/documents", { method: "POST", body: { tipo: "pptx", titulo: "SELAH Demo Feria", lineas: ["Asistente local con voz, memoria y visión", "Acciones con autorización y auditoría", "Datos sintéticos de demostración"] } });
      const bytes = Uint8Array.from(atob(r.base64), (ch) => ch.charCodeAt(0));
      descargar(r.nombre, new Blob([bytes], { type: r.mime }));
      return fila("real", `${r.nombre} generado en local (${Math.round(r.bytes / 1024)} KB) y descargado.`);
    },
    territorio: async () => {
      const [clima, sismos] = await Promise.all([pedir("/api/weather").catch(() => null), pedir("/api/quakes?min=4.5").catch(() => null)]);
      const lluvia = clima?.porDia?.precipitation_probability_max?.[0];
      const sismo = sismos?.sismos?.[0];
      return (lluvia != null ? fila("real", `Open-Meteo: ${lluvia} % de probabilidad de lluvia hoy.`) : fila("no", "Open-Meteo no respondió (sin internet o servicio caído)."))
        + (sismo ? fila("real", `USGS: M${Number(sismo.magnitud).toFixed(1)} · ${sismo.lugar}.`) : fila("no", "USGS no respondió (sin internet o servicio caído)."));
    }
  };

  async function pintarDiagnostico() {
    await diagnosticoListo;
    const lista = $("#protDiag", capa);
    if (!lista || !vivo) return;
    lista.innerHTML = [
      fila(diag.servidor ? "real" : "error", diag.servidor ? "Servidor local en línea." : "Servidor local sin respuesta."),
      diag.herramientas != null ? fila("real", `Intelligence Core: ${diag.disponibles}/${diag.herramientas} herramientas disponibles.`) : fila("no", "Intelligence Core no respondió."),
      fila(diag.gemini ? "real" : "no", diag.gemini ? "Gemini configurado." : "Gemini no configurado: se continúa con el núcleo local."),
      fila(diag.microfono && diag.reconocimiento ? "real" : "no", diag.microfono ? (diag.reconocimiento ? "Micrófono detectado y reconocimiento de voz en el navegador (no probado aún)." : "Micrófono detectado, pero este navegador no reconoce voz: usa texto.") : "Micrófono no detectado: usa texto."),
      fila(diag.camara ? "real" : "no", diag.camara ? "Cámara detectada (se abre solo con consentimiento)." : "Cámara no detectada."),
      fila(diag.sintesis ? "real" : "no", diag.sintesis ? "Síntesis de voz del navegador disponible." : "Sin síntesis de voz: la narración será solo texto.")
    ].join("");
  }

  function pintar() {
    const e = ETAPAS[i];
    estadoEtapa[i] = estadoEtapa[i] === "pendiente" ? "vista" : estadoEtapa[i];
    $$(".protocolo__pasos li", capa).forEach((li, n) => {
      li.classList.toggle("on", n === i);
      li.classList.toggle("hecha", n < i);
      if (n === i) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    const caja = $("#protEtapa", capa);
    caja.classList.remove("entra");
    void caja.offsetWidth; // reinicia la transición de entrada
    caja.innerHTML = `<span class="eyebrow">ETAPA ${i + 1} / ${ETAPAS.length}</span><h2>${esc(e.titulo)}</h2>${cuerpos[e.id]()}`;
    caja.classList.add("entra");
    $$("[data-accion]", caja).forEach((b) => b.addEventListener("click", () => {
      pausar(true); // una acción en curso no debe saltar de etapa
      accion(b, $("[data-salida]", caja), acciones[b.dataset.accion]);
    }));
    if (e.id === "diagnostico") pintarDiagnostico();
    $("#protAnterior", capa).disabled = i === 0;
    $("#protSiguiente", capa).innerHTML = i === ETAPAS.length - 1 ? `${icono("check", 15)} Finalizar` : "Siguiente ›";
    esfera.setEstado(e.id === "diagnostico" ? "processing" : "idle");
    restante = SEGUNDOS_ETAPA;
    barra();
    callar();
    if (!pausado) hablar(e.narracion);
  }

  const barra = () => { $("#protBarra", capa).style.width = `${100 - (restante / SEGUNDOS_ETAPA) * 100}%`; };

  function mover(n, marca = null) {
    if (marca) estadoEtapa[i] = marca;
    if (n >= ETAPAS.length) return cerrar("completado");
    i = Math.max(0, n);
    pintar();
  }

  function pausar(valor = !pausado) {
    pausado = valor;
    $("#protPausa span", capa).textContent = pausado ? "Reanudar" : "Pausar";
    $("#protEstado", capa).textContent = pausado ? "EN PAUSA" : "EN CURSO";
    if (pausado) callar();
  }

  function cerrar(motivo = "cancelado") {
    if (!vivo) return;
    vivo = false;
    control.abort();
    clearInterval(reloj);
    callar();
    esfera.destruir();
    document.removeEventListener("keydown", teclas, true);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    capa.remove();
    abierto = null;
    foco?.focus?.();
    toast(motivo === "completado" ? "Protocolo de presentación completado." : "Protocolo cancelado. No se ejecutó nada pendiente.", motivo === "completado" ? "ok" : "info", 3000);
  }

  function teclas(ev) {
    if (document.querySelector(".overlay.visible")) return; // un modal de autorización tiene prioridad
    if (ev.key === "Escape") { ev.preventDefault(); cerrar(); }
    else if (ev.target.closest?.("input, textarea, select")) return;
    else if (ev.key === "ArrowRight" || ev.key === "PageDown") { ev.preventDefault(); mover(i + 1); }
    else if (ev.key === "ArrowLeft" || ev.key === "PageUp") { ev.preventDefault(); mover(i - 1); }
    else if (ev.key === " " && !ev.target.closest?.("button")) { ev.preventDefault(); pausar(); } // en un botón, Espacio lo pulsa
  }

  $("#protAnterior", capa).addEventListener("click", () => mover(i - 1));
  $("#protSiguiente", capa).addEventListener("click", () => mover(i + 1));
  $("#protOmitir", capa).addEventListener("click", () => mover(i + 1, "omitida"));
  $("#protPausa", capa).addEventListener("click", () => pausar());
  $("#protCancelar", capa).addEventListener("click", () => cerrar());
  document.addEventListener("keydown", teclas, true);
  // Avance automático solo con la pestaña visible y sin pausa; ninguna acción se ejecuta al avanzar.
  reloj = setInterval(() => {
    if (pausado || document.hidden) return;
    restante -= 1;
    barra();
    if (restante <= 0) mover(i + 1);
  }, 1000);

  document.documentElement.requestFullscreen?.().catch(() => {}); // sin gesto (voz) el navegador lo rechaza: sigue en ventana
  pintar();
  $("#protSiguiente", capa).focus();
  abierto = { cerrar, siguiente: () => mover(i + 1), anterior: () => mover(i - 1), pausar, etapa: () => i };
  return abierto;
}
