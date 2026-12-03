// ==========================================================
// js/views/nucleo.js · Núcleo SELAH
//   · Conversación (texto y voz, misma memoria)
//   · Voz (ElevenLabs, palabra de activación, permisos)
//   · Pausa 4-4-4 guiada, sincronizada con la esfera
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, hora, toast, guardarPref, aplicarEstilo,
  cargando, vacio
} from "../core.js";
import { crearEsfera } from "../sphere.js";
import { abrirConsola } from "../consola.js";

function etiquetaEstadoSelah(valor) {
  return ({ idle: "En espera", listening: "Escuchando", processing: "Procesando", speaking: "Hablando",
    awaiting_approval: "Autorización", executing: "Ejecutando", success: "Listo", error: "Error", offline: "Sin conexión" })[valor] || "En espera";
}

const SUGERENCIAS = [
  "Organiza mi día en tres prioridades",
  "Explícame un tema paso a paso",
  "¿Cómo está el clima en Piura?",
  "Revisa mi ánimo y dame un plan corto",
  "¿Qué sismos hubo hoy?",
  "Ayúdame a detectar plagio en un texto"
];

export async function nucleo(root, ctx) {
  if (ctx.tab.id === "conversacion") return conversacion(root, ctx);
  if (ctx.tab.id === "voz") return configuracionVoz(root, ctx);
  if (ctx.tab.id === "windows") return integracionWindows(root, ctx);
  return pausa(root, ctx);
}

// ==========================================================
// 1. CONVERSACIÓN
// ==========================================================
async function conversacion(root, ctx) {
  ctx.acciones(`
    <button class="btn btn--chico" id="nucleoInmersivo">${icono("spark", 14)} Modo inmersivo</button>
    <button class="btn btn--chico" id="nucleoLimpiar">${icono("trash", 14)} Limpiar</button>
    <button class="btn btn--oro btn--chico" id="nucleoHablar">${icono("micro", 14)} Hablar</button>
  `);

  const proveedor = estado.voz?.configurada ? "ElevenLabs" : "Voz del navegador";
  root.innerHTML = `
    <div class="nucleo-layout">
      <article class="tarjeta chat-grande nucleo-chat">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> CONVERSACIÓN ABIERTA</h3>
          <div class="tarjeta__acciones">
            <span class="chip chip--cel" id="nucleoCanal">TEXTO & VOZ</span>
          </div>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="chat-log js-chat-log chat-log--alto" id="chatNucleo" aria-live="polite"></div>
          <div class="fila mt-12">
            ${SUGERENCIAS.slice(0, 2).map((s) => `<button class="chip" data-sugerencia="${esc(s)}">${esc(s)}</button>`).join("")}
          </div>
          <form class="chat-form mt-8" id="chatNucleoForm">
            <input class="entrada" id="chatNucleoTexto" placeholder="Escribe tu mensaje o pregunta…" autocomplete="off" aria-label="Mensaje">
            <button class="btn btn--oro" type="submit" aria-label="Enviar">${icono("send", 15)}</button>
          </form>
          <p class="texto-tenue mt-8">La conversación se guarda en tu SQLite local. Si hay claves de IA, SELAH usa el proveedor disponible; si no, responde su núcleo local.</p>
        </div>
      </article>

      <aside class="nucleo-columna">
        <article class="tarjeta tarjeta--hud">
          <header class="tarjeta__cab"><h3><span class="led"></span> ESTADO DEL NÚCLEO</h3><span class="etiqueta-mini">HUD</span></header>
          <div class="tarjeta__cuerpo">
            <div class="hud-panel__esfera"><canvas id="esferaNucleo" aria-label="Esfera de estado del núcleo"></canvas></div>
            <div class="hud-linea"><span>Estado</span><b id="hudEstadoNucleo" class="ok">En espera</b></div>
            <div class="hud-linea"><span>Proveedor</span><b>${esc(proveedor)}</b></div>
            <div class="hud-linea"><span>Canal</span><b>Texto & voz</b></div>
            <div class="hud-linea"><span>Memoria</span><b>${(estado.historial || []).length} mensajes</b></div>
            <div class="hud-linea"><span>Privacidad</span><b>Local + API</b></div>
            <p class="hud-aviso mt-8">La esfera reacciona al estado real de SELAH: escucha, procesa, habla o espera.</p>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> VOZ</h3><span class="etiqueta-mini">${esc(proveedor.toUpperCase())}</span></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.76rem">Toca el micrófono y habla. SELAH transcribe, responde y puede leerte la respuesta.</p>
            <div class="fila mt-12">
              <button class="btn btn--oro" id="nucleoMicro">${icono("micro", 15)} Hablar ahora</button>
              <button class="btn btn--fantasma" id="nucleoProbarVoz">${icono("onda", 15)} Probar voz</button>
            </div>
            <div class="switch mt-12">
              <div class="switch__txt"><b>Leer las respuestas</b><small>Voz al terminar cada mensaje</small></div>
              <input type="checkbox" id="prefLeer" ${estado.prefs.leerRespuestas !== false ? "checked" : ""} aria-label="Leer respuestas">
            </div>
            <div class="switch">
              <div class="switch__txt"><b>Manos libres</b><small>Escucha continua con palabra clave</small></div>
              <input type="checkbox" id="prefManos" ${estado.prefs.manosLibres ? "checked" : ""} aria-label="Manos libres">
            </div>
          </div>
        </article>

        <article class="tarjeta tarjeta--contexto">
          <header class="tarjeta__cab"><h3><span class="led"></span> PARÁMETROS ACTIVOS</h3><span class="etiqueta-mini">CONTEXTO</span></header>
          <div class="tarjeta__cuerpo">
            <div class="dato-linea"><span>Módulo</span><b>${esc(estado.moduloDef?.nombre || "Panel")}</b></div>
            <div class="dato-linea"><span>Proveedor</span><b>${esc(proveedor)}</b></div>
            <div class="dato-linea"><span>Idioma</span><b>Español (PE)</b></div>
            <div class="dato-linea"><span>Memoria</span><b>${(estado.historial || []).length} mensajes</b></div>
            <div class="dato-linea"><span>Máx. respuesta</span><b>140 palabras</b></div>
            <div class="dato-linea"><span>Privacidad</span><b>Local + API si hay clave</b></div>
            <div class="alerta alerta--oro mt-12">
              <span>${icono("alerta", 15)}</span>
              <div>Las claves viven en <b>.env</b>. Nunca las escribas en el chat ni en una nota.</div>
            </div>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> SUGERENCIAS</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="columna">
              ${SUGERENCIAS.map((s) => `<button class="comando" data-sugerencia="${esc(s)}">${icono("spark", 13)} ${esc(s)}</button>`).join("")}
            </div>
          </div>
        </article>
      </aside>
    </div>
  `;

  const log = $("#chatNucleo", root);
  const historial = (estado.historial || []).slice(-40);
  log.innerHTML = historial.length
    ? historial.map((m) => `
        <div class="msg ${m.role === "user" ? "msg--yo" : ""}">
          <span class="msg__avatar">${m.role === "user" ? "TÚ" : icono("spark", 12)}</span>
          <div class="msg__burbuja">${esc(m.content)}<span class="msg__hora">${hora(m.created_at)}</span></div>
        </div>`).join("")
    : `<div class="alerta"><span>${icono("spark", 15)}</span><div>Hola, ${esc(estado.usuario?.nombre || "")}. Escríbeme o toca el micrófono. Puedo conversar, ordenar tu día, revisar tu ánimo o consultar el riesgo de tu zona.</div></div>`;
  log.scrollTop = log.scrollHeight;

  $("#chatNucleoForm", root).addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#chatNucleoTexto", root);
    const texto = input.value.trim();
    if (!texto) return;
    input.value = "";
    window.SELAH?.enviarMensaje(texto);
  });

  $$("[data-sugerencia]", root).forEach((boton) => {
    boton.addEventListener("click", () => window.SELAH?.enviarMensaje(boton.dataset.sugerencia));
  });

  $("#nucleoMicro", root).addEventListener("click", () => window.SELAH?.alternarVoz());
  $("#nucleoHablar")?.addEventListener("click", () => window.SELAH?.alternarVoz());
  $("#nucleoProbarVoz", root).addEventListener("click", () => {
    estado.vozApi?.hablar(`Hola, ${estado.usuario?.nombre || ""}. Soy SELAH. Así suena mi voz cuando te acompaño.`);
  });

  $("#prefLeer", root).addEventListener("change", (e) => {
    guardarPref("leerRespuestas", e.target.checked);
    toast(e.target.checked ? "Leeré cada respuesta." : "Respuestas en silencio.", "ok", 2200);
  });
  $("#prefManos", root).addEventListener("change", (e) => {
    guardarPref("manosLibres", e.target.checked);
    estado.vozApi?.configurar({ manosLibres: e.target.checked });
    if (!e.target.checked) estado.vozApi?.detenerEscucha();
    toast(e.target.checked ? "Manos libres: di «Selah» para activarme." : "Manos libres desactivado.", "ok", 3000);
  });
  // Esfera del HUD: reacciona al estado real del núcleo.
  const esferaNucleo = crearEsfera($("#esferaNucleo", root));
  const actualizarHudNucleo = () => {
    const valor = document.body.dataset.estado || "idle";
    esferaNucleo.setEstado(valor);
    const nodo = $("#hudEstadoNucleo", root);
    if (nodo) {
      nodo.textContent = etiquetaEstadoSelah(valor).toUpperCase();
      nodo.className = (valor === "error") ? "pendiente" : (valor === "idle" ? "" : "ok");
    }
  };
  actualizarHudNucleo();
  const obsNucleo = new MutationObserver(actualizarHudNucleo);
  obsNucleo.observe(document.body, { attributes: true, attributeFilter: ["data-estado"] });
  const alNivelNucleo = (e) => esferaNucleo.setNivel(Number(e.detail) || 0);
  document.addEventListener("selah:nivel", alNivelNucleo);
  ctx.alSalir(() => {
    obsNucleo.disconnect();
    document.removeEventListener("selah:nivel", alNivelNucleo);
    esferaNucleo.destruir();
  });

  $("#nucleoLimpiar")?.addEventListener("click", () => $("#btnLimpiarChat")?.click());
  $("#nucleoInmersivo")?.addEventListener("click", () => abrirConsola("inmersivo"));
}

// ==========================================================
// 2. VOZ
// ==========================================================
// Integración con Windows: estados reales (accesos directos, bandeja viva) y preferencias de avisos y apertura.
// Instalar o quitar se hace en el equipo (instalar-arranque.cmd): la web no escribe en la carpeta Inicio.
async function integracionWindows(root, ctx) {
  ctx.acciones(`<button class="btn btn--chico" id="winRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  root.innerHTML = cargando("Consultando la integración con Windows…");
  let w = {};
  try { w = await api("/api/system/windows"); } catch (error) { w = { error: error.message }; }
  const p = estado.prefs;
  const chip = (ok, si, no) => `<span class="chip ${ok ? "chip--ok" : "chip--alerta"}">${ok ? si : no}</span>`;
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ESTADO EN WINDOWS</h3></header>
        <div class="tarjeta__cuerpo">
          ${w.error ? `<p class="error-campo">${esc(w.error)}</p>` : `
          <p>Inicio automático: ${chip(w.autoarranque === "bandeja", "EN LA BANDEJA", w.autoarranque === "consola" ? "CON VENTANA CMD (ANTERIOR)" : "NO INSTALADO")}</p>
          <p class="mt-8">Icono de bandeja: ${chip(w.bandejaActiva, "ACTIVO", "SIN CONTACTO")}</p>
          <p class="mt-8">Atajo global: ${chip(Boolean(w.atajo), esc(w.atajo || ""), "NO INSTALADO")}</p>`}
          <p class="texto-suave mt-12" style="font-size:.78rem">Para instalar o cambiar el atajo ejecuta <b>instalar-arranque.cmd</b> en la carpeta de SELAH; para quitarlo, <b>desinstalar-arranque.cmd</b>. Sin administrador.</p>
          <p class="texto-suave mt-8" style="font-size:.78rem">Al cerrar el navegador SELAH sigue en segundo plano. Para apagarlo usa «Detener SELAH» en el icono de la bandeja o <b>detener.cmd</b>.</p>
        </div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> AVISOS Y APERTURA</h3></header>
        <div class="tarjeta__cuerpo">
          <label class="campo"><span><input type="checkbox" id="winAvisos" ${p.notificacionesNativas !== false ? "checked" : ""}> Avisos nativos de Windows</span>
            <span class="campo__ayuda">Solo conteos («Tienes 2 avisos nuevos»), nunca el contenido: pueden verse con la pantalla bloqueada.</span></label>
          <div class="fila" style="gap:12px">
            <label class="campo" for="winDesde">Silencio desde<input id="winDesde" type="time" value="${esc(p.silencioDesde || "")}"></label>
            <label class="campo" for="winHasta">hasta<input id="winHasta" type="time" value="${esc(p.silencioHasta || "")}"></label>
          </div>
          <label class="campo" for="winInicio">Al abrir SELAH
            <select id="winInicio">
              <option value="panel" ${p.inicioAsistente !== "inmersivo" ? "selected" : ""}>Panel principal</option>
              <option value="inmersivo" ${p.inicioAsistente === "inmersivo" ? "selected" : ""}>Modo inmersivo (sin abrir el micrófono)</option>
            </select></label>
        </div>
      </article>
    </div>`;
  $("#winRefrescar")?.addEventListener("click", () => ir("nucleo", "windows"));
  $("#winAvisos", root).addEventListener("change", (e) => guardarPref("notificacionesNativas", e.target.checked));
  $("#winDesde", root).addEventListener("change", (e) => guardarPref("silencioDesde", e.target.value));
  $("#winHasta", root).addEventListener("change", (e) => guardarPref("silencioHasta", e.target.value));
  $("#winInicio", root).addEventListener("change", (e) => guardarPref("inicioAsistente", e.target.value));
}

async function configuracionVoz(root, ctx) {
  ctx.acciones(`<button class="btn btn--chico" id="vozRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  root.innerHTML = cargando("Consultando voces y estado del micrófono…");

  let estadoVoz = { configurada: false, voces: [], vozPorDefecto: "" };
  try {
    estadoVoz = await api("/api/tts/status");
  } catch {}

  const soportado = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const vozActual = estado.prefs.vozId || estadoVoz.vozPorDefecto || "";
  const voces = estadoVoz.voces || [];

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> ELEVENLABS</h3>
          <span class="chip ${estadoVoz.configurada ? "chip--ok" : "chip--alerta"}">${estadoVoz.configurada ? "CLAVE DETECTADA" : "SIN CLAVE"}</span>
        </header>
        <div class="tarjeta__cuerpo">
          ${estadoVoz.configurada ? `
            <p class="texto-suave" style="font-size:.78rem">La clave está en <b>.env</b>. Elige una voz y ajusta la velocidad. Todo el audio se genera desde tu servidor local.</p>
            <div class="campo mt-12">
              <label for="vozSelect">Voz disponible</label>
              <select id="vozSelect">
                ${voces.length
                  ? voces.map((v) => `<option value="${esc(v.id)}" ${v.id === vozActual ? "selected" : ""}>${esc(v.nombre)} · ${esc(v.categoria || "premade")}</option>`).join("")
                  : `<option value="">Usar la voz por defecto (${esc(estadoVoz.vozPorDefecto || "Rachel")})</option>`}
              </select>
            </div>
            <div class="campo">
              <label for="vozIdManual">O pega un Voice ID</label>
              <input id="vozIdManual" placeholder="Ej. 21m00Tcm4TlvDq8ikWAM" value="${esc(estado.prefs.vozId || "")}">
              <span class="campo__ayuda">Lo encuentras en ElevenLabs → Voice Library → tu voz.</span>
            </div>
          ` : `
            <div class="alerta alerta--oro">
              <span>${icono("alerta", 16)}</span>
              <div>
                <b>Falta la clave de ElevenLabs.</b> Por ahora SELAH usa la voz del navegador (gratis y sin internet).
                Para la voz natural, abre el archivo <b>.env</b> y completa:
                <div class="codigo mt-8">ELEVENLABS_API_KEY=tu_clave_aqui
ELEVENLABS_VOICE_ID=tu_voice_id</div>
                Luego detén el servidor con Ctrl + C y vuelve a iniciarlo.
              </div>
            </div>
            <div class="campo mt-12">
              <label for="vozIdManual">Voice ID (opcional)</label>
              <input id="vozIdManual" placeholder="21m00Tcm4TlvDq8ikWAM" value="${esc(estado.prefs.vozId || "")}">
            </div>
          `}

          <div class="campo mt-12">
            <label for="vozRate">Velocidad de la voz</label>
            <div class="rango">
              <input type="range" id="vozRate" min="0.7" max="1.3" step="0.05" value="${Number(estado.prefs.vozRate) || 1}">
              <output id="vozRateOut">${Number(estado.prefs.vozRate || 1).toFixed(2)}×</output>
            </div>
          </div>

          <div class="campo mt-12">
            <label for="sonidoElegido">Sonidos del sistema</label>
            <select id="sonidoElegido">
              <option value="suave" ${(estado.prefs.sonido || "suave") === "suave" ? "selected" : ""}>Suave · tonos discretos</option>
              <option value="campana" ${estado.prefs.sonido === "campana" ? "selected" : ""}>Campana · más presente</option>
              <option value="digital" ${estado.prefs.sonido === "digital" ? "selected" : ""}>Digital · tipo consola</option>
              <option value="sin-sonido" ${estado.prefs.sonido === "sin-sonido" ? "selected" : ""}>Sin sonido · silencio total</option>
            </select>
            <span class="campo__ayuda">Se oyen al entrar, al despertar con «Selah» y al pedir silencio.</span>
          </div>
          <div class="fila mt-8">
            <button class="btn btn--chico" id="sonidoProbar">${icono("onda", 13)} Probar sonido</button>
          </div>

          <div class="campo mt-12">
            <label for="estiloRespuesta">Estilo de respuesta</label>
            <select id="estiloRespuesta">
              <option value="sereno" ${estado.prefs.estilo !== "jarvis" ? "selected" : ""}>Sereno · mi SELAH de siempre</option>
              <option value="jarvis" ${estado.prefs.estilo === "jarvis" ? "selected" : ""}>Jarvis · preciso y formal</option>
              <option value="tecnico" ${estado.prefs.estilo === "tecnico" ? "selected" : ""}>Técnico · datos verificables</option>
              <option value="presentacion" ${estado.prefs.estilo === "presentacion" ? "selected" : ""}>Presentación · para jurados</option>
            </select>
            <span class="campo__ayuda">Cambia la forma de hablar de SELAH, sin tocar su tono espiritual ni tu diseño.</span>
          </div>

          <div class="fila mt-12">
            <button class="btn btn--oro" id="vozProbar">${icono("onda", 15)} Probar voz</button>
            <button class="btn" id="vozGuardar">${icono("check", 15)} Guardar</button>
          </div>
          <p class="texto-tenue mt-8">Modelo: ${esc(estadoVoz.modelo || "eleven_multilingual_v2")} · El audio no se guarda en disco.</p>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> MICRÓFONO Y ACTIVACIÓN</h3><span class="chip ${soportado ? "chip--ok" : "chip--alerta"}">${soportado ? "COMPATIBLE" : "NO DISPONIBLE"}</span></header>
        <div class="tarjeta__cuerpo">
          ${soportado ? "" : `<div class="alerta alerta--rojo mb-12"><span>${icono("alerta", 15)}</span><div>Este navegador no escucha por voz. Usa Chrome o Edge actualizado; el resto de SELAH sigue funcionando.</div></div>`}
          <div class="campo">
            <label for="palabraClave">Palabra de activación</label>
            <input id="palabraClave" maxlength="24" value="${esc(estado.prefs.wakeWord || "selah")}">
            <span class="campo__ayuda">En manos libres, di «Selah» y luego tu pregunta. También puedes decir «abre territorio» o «pausa».</span>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Escucha manos libres</b><small>Micrófono continuo con palabra clave</small></div>
            <input type="checkbox" aria-label="Escucha manos libres" id="vozManos" ${estado.prefs.manosLibres ? "checked" : ""}>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Saludo con voz al entrar</b><small>Bienvenida hablada</small></div>
            <input type="checkbox" aria-label="Saludo con voz al entrar" id="vozSaludo" ${estado.prefs.saludoVoz !== false ? "checked" : ""}>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Leer respuestas</b><small>Voz al terminar cada mensaje</small></div>
            <input type="checkbox" aria-label="Leer respuestas" id="vozLeer" ${estado.prefs.leerRespuestas !== false ? "checked" : ""}>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Conversación continua</b><small>Tras responder, vuelve a escuchar para seguir hablando</small></div>
            <input type="checkbox" aria-label="Conversación continua" id="vozContinua" ${estado.prefs.conversacionContinua ? "checked" : ""}>
          </div>

          <div class="campo mt-12">
            <label for="vozVolumen">Volumen de reproducción de SELAH</label>
            <div class="rango">
              <input type="range" id="vozVolumen" min="0" max="1" step="0.05" value="${Number(estado.prefs.vozVolumen ?? 1)}">
              <output id="vozVolumenOut">${Math.round(Number(estado.prefs.vozVolumen ?? 1) * 100)}%</output>
            </div>
            <span class="campo__ayuda">No cambia el volumen de Windows.</span>
          </div>
          <div class="campo mt-12">
            <label for="vozSensibilidad">Sensibilidad del micrófono</label>
            <div class="rango">
              <input type="range" id="vozSensibilidad" min="0.005" max="0.12" step="0.005" value="${Number(estado.prefs.sensibilidadVoz || 0.035)}">
              <output id="vozSensibilidadOut">${Number(estado.prefs.sensibilidadVoz || 0.035).toFixed(3)}</output>
            </div>
          </div>
          <div class="campo mt-12">
            <label for="vozSilencio">Silencio posterior (ms)</label>
            <input type="number" id="vozSilencio" min="200" max="2000" step="50" value="${Number(estado.prefs.silencioVozMs || 500)}">
          </div>
          <div class="campo mt-12">
            <label for="modoRespuestas">Extensión de respuestas</label>
            <select id="modoRespuestas">
              ${["breve", "equilibrado", "detallado", "solo-resultados", "sin-voz"].map((m) => `<option value="${m}" ${(estado.prefs.modoRespuestas || "equilibrado") === m ? "selected" : ""}>${m}</option>`).join("")}
            </select>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Narrar planes</b><small>Comunicar inicio, aprobaciones y resultados</small></div>
            <input type="checkbox" aria-label="Narrar planes" id="vozNarrarPlanes" ${estado.prefs.narrarPlanes !== false ? "checked" : ""}>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Permitir interrupciones</b><small>Barge-in mientras SELAH habla</small></div>
            <input type="checkbox" aria-label="Permitir interrupciones" id="vozBargeIn" ${estado.prefs.bargeIn !== false ? "checked" : ""}>
          </div>
          <div class="fila mt-12">
            <button class="btn btn--chico" id="micProbar">${icono("micro", 14)} Probar micrófono</button>
            <button class="btn btn--chico btn--fantasma" id="micDetenerPrueba">Detener prueba</button>
            <button class="btn btn--chico btn--fantasma" id="vozInterrumpir">Interrumpir voz</button>
          </div>
          <p class="texto-tenue mt-8" id="micPruebaEstado">La prueba de micrófono no graba ni almacena audio.</p>

          <div class="alerta mt-12">
            <span>${icono("escudo", 15)}</span>
            <div><b>Permisos que usa el navegador:</b> micrófono (escuchar), altavoz (responder), cámara (solo si abres Biometría) y notificaciones (avisos). Nada se activa sin tu clic.</div>
          </div>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> CÓMO DEJAR LA CLAVE (SIN ESCRIBIRLA EN EL CHAT)</h3></header>
      <div class="tarjeta__cuerpo">
        <ol class="pasos">
          <li>Entra a <a href="https://elevenlabs.io" target="_blank" rel="noopener noreferrer">elevenlabs.io</a> y crea una cuenta.</li>
          <li>En <b>Profile → API Keys</b>, copia tu clave.</li>
          <li>Abre la carpeta de SELAH y edita el archivo <b>.env</b> con el Bloc de notas.</li>
          <li>Pega la clave en <b>ELEVENLABS_API_KEY</b> y elige una voz de la biblioteca para <b>ELEVENLABS_VOICE_ID</b>.</li>
          <li>Cierra la ventana negra (Ctrl + C) y vuelve a abrir <b>iniciar.cmd</b>.</li>
        </ol>
        <div class="codigo mt-12">ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
ELEVENLABS_MODEL=eleven_multilingual_v2</div>
        <button class="btn btn--fantasma mt-12" data-copiar="ELEVENLABS_API_KEY=&#10;ELEVENLABS_VOICE_ID=&#10;ELEVENLABS_MODEL=eleven_multilingual_v2">
          ${icono("doc", 14)} Copiar plantilla
        </button>
        <p class="texto-tenue mt-8">La clave nunca se muestra en la interfaz, ni se guarda en la base de datos, ni se envía al navegador. Si sospechas que se filtró, revócala en ElevenLabs y genera otra.</p>
      </div>
    </article>
  `;

  const persistirVoz = async () => {
    const manual = $("#vozIdManual", root)?.value.trim();
    const select = $("#vozSelect", root)?.value;
    const vozId = manual || select || "";
    const rate = Number($("#vozRate", root)?.value || 1);
    await guardarPref("vozId", vozId);
    await guardarPref("vozRate", rate);
    const estilo = $("#estiloRespuesta", root)?.value || "sereno";
    const sonido = $("#sonidoElegido", root)?.value || "suave";
    await guardarPref("estilo", estilo);
    await guardarPref("sonido", sonido);
    const volumen = Number($("#vozVolumen", root)?.value ?? 1);
    const sensibilidad = Number($("#vozSensibilidad", root)?.value || 0.035);
    const silencioMs = Number($("#vozSilencio", root)?.value || 500);
    const modoRespuestas = $("#modoRespuestas", root)?.value || "equilibrado";
    await guardarPref("vozVolumen", volumen);
    await guardarPref("sensibilidadVoz", sensibilidad);
    await guardarPref("silencioVozMs", silencioMs);
    await guardarPref("modoRespuestas", modoRespuestas);
    window.SELAH?.configurarSonido?.(sonido);
    aplicarEstilo(estilo);
    estado.vozApi?.configurar({ vozId, velocidad: rate, volumen, sensibilidad, silencioMs, modoRespuestas });
    toast("Preferencias de voz guardadas.", "ok", 2400);
  };

  $("#vozGuardar", root)?.addEventListener("click", persistirVoz);
  $("#sonidoProbar", root)?.addEventListener("click", () => {
    window.SELAH?.probarSonido?.($("#sonidoElegido", root)?.value || "suave");
  });
  $("#vozRate", root)?.addEventListener("input", (e) => {
    $("#vozRateOut", root).textContent = `${Number(e.target.value).toFixed(2)}×`;
  });
  $("#vozVolumen", root)?.addEventListener("input", (e) => {
    $("#vozVolumenOut", root).textContent = `${Math.round(Number(e.target.value) * 100)}%`;
    estado.vozApi?.configurar({ volumen: Number(e.target.value) });
  });
  $("#vozSensibilidad", root)?.addEventListener("input", (e) => {
    $("#vozSensibilidadOut", root).textContent = Number(e.target.value).toFixed(3);
    estado.vozApi?.configurar({ sensibilidad: Number(e.target.value), silencioMs: Number($("#vozSilencio", root)?.value || 500) });
  });
  $("#micProbar", root)?.addEventListener("click", async () => {
    const estadoNode = $("#micPruebaEstado", root);
    estadoNode.textContent = "Solicitando permiso al navegador…";
    const ok = await estado.vozApi?.activarVAD();
    estadoNode.textContent = ok
      ? "Micrófono activo. Habla para ver el nivel; no se graba ni se guarda nada."
      : "No se pudo activar el micrófono. Revisa el permiso del navegador.";
  });
  $("#micDetenerPrueba", root)?.addEventListener("click", () => {
    estado.vozApi?.desactivarVAD();
    const estadoNode = $("#micPruebaEstado", root);
    if (estadoNode) estadoNode.textContent = "Prueba detenida. Recursos liberados.";
  });
  $("#vozInterrumpir", root)?.addEventListener("click", () => {
    estado.vozApi?.interrumpir();
    toast("Narración interrumpida.", "info", 1800);
  });
  $("#vozProbar", root)?.addEventListener("click", async () => {
    await persistirVoz();
    estado.vozApi?.hablar(`Hola, ${estado.usuario?.nombre || ""}. Soy SELAH. Esta es mi voz para acompañarte hoy.`);
  });

  $("#vozManos", root)?.addEventListener("change", async (e) => {
    await guardarPref("manosLibres", e.target.checked);
    estado.vozApi?.configurar({ manosLibres: e.target.checked });
    if (!e.target.checked) estado.vozApi?.detenerEscucha();
  });
  $("#vozSaludo", root)?.addEventListener("change", (e) => guardarPref("saludoVoz", e.target.checked));
  $("#vozLeer", root)?.addEventListener("change", (e) => {
    guardarPref("leerRespuestas", e.target.checked);
    estado.vozApi?.configurar({ leerRespuestas: e.target.checked });
  });
  $("#vozNarrarPlanes", root)?.addEventListener("change", (e) => {
    guardarPref("narrarPlanes", e.target.checked);
    estado.vozApi?.configurar({ narrarPlanes: e.target.checked });
  });
  $("#vozBargeIn", root)?.addEventListener("change", (e) => {
    guardarPref("bargeIn", e.target.checked);
    estado.vozApi?.configurar({ bargeIn: e.target.checked });
  });
  $("#vozContinua", root)?.addEventListener("change", async (e) => {
    await guardarPref("conversacionContinua", e.target.checked);
    if (e.target.checked) estado.vozApi?.iniciarEscucha({ continuo: true });
    else estado.vozApi?.detenerEscucha();
  });
  $("#palabraClave", root)?.addEventListener("change", async (e) => {
    const valor = e.target.value.trim().toLowerCase() || "selah";
    await guardarPref("wakeWord", valor);
    estado.vozApi?.configurar({ palabraClave: valor });
  });
  $("#vozRefrescar")?.addEventListener("click", () => ir("nucleo", "voz"));

  $$("[data-copiar]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const texto = boton.dataset.copiar.replace(/&#10;/g, "\n");
      try {
        await navigator.clipboard.writeText(texto);
        toast("Plantilla copiada", "ok", 2200);
      } catch {
        toast("No se pudo copiar", "error");
      }
    });
  });
}

// ==========================================================
// 3. PAUSA 4-4-4
// ==========================================================
async function pausa(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("onda", 12)} RESPIRACIÓN GUIADA</span>`);

  root.innerHTML = `
    <div class="pausa-layout">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> PAUSA SELAH · 4-4-4</h3>
          <span class="etiqueta-mini" id="pausaCiclo">CICLO 0 / 4</span>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="pausa-stage">
            <div class="pausa-halo"></div>
            <div class="pausa-lienzo">
              <canvas id="esferaPausa" aria-label="Esfera que respira contigo"></canvas>
              <div class="pausa-anillo" id="pausaAnillo">
                <span id="pausaFase">Listo</span>
                <small id="pausaCuenta">4 · 4 · 4</small>
              </div>
            </div>
            <p class="pausa-guia" id="pausaGuia">Respira con la esfera: inhala 4, sostén 4, exhala 4. Cuatro ciclos.</p>
            <div class="fila" style="justify-content:center">
              <button class="btn btn--oro" id="pausaIniciar">${icono("play", 15)} Comenzar pausa</button>
              <button class="btn btn--fantasma" id="pausaDetener" disabled>${icono("pause", 15)} Detener</button>
            </div>
          </div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> POR QUÉ FUNCIONA</h3></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.78rem">Respirar con ritmo y sin prisa activa el sistema parasimpático: baja el pulso, afloja la mandíbula y devuelve el foco. No es magia; es fisiología.</p>
            <div class="dato-linea mt-12"><span>Inhala</span><b>4 s</b></div>
            <div class="dato-linea"><span>Sostén</span><b>4 s</b></div>
            <div class="dato-linea"><span>Exhala</span><b>4 s</b></div>
            <div class="dato-linea"><span>Ciclos</span><b>4 (~48 s)</b></div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> DESPUÉS DE LA PAUSA</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="columna">
              <button class="comando" data-ir="acompanamiento/animo">${icono("corazon", 14)} Registrar cómo me siento</button>
              <button class="comando" data-ir="productividad/metas">${icono("check", 14)} Elegir una meta corta</button>
              <button class="comando" data-ir="bienestar/pulso">${icono("pulso", 14)} Medir mi pulso</button>
            </div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> FRASE DE HOY</h3></header>
          <div class="tarjeta__cuerpo">
            <blockquote class="versiculo" style="border:0;margin:0">“Haz silencio un momento y reconoce que Dios es Dios.”<cite>Salmo 46:10 · paráfrasis</cite></blockquote>
          </div>
        </article>
      </aside>
    </div>
  `;

  $$("[data-ir]", root).forEach((b) => b.addEventListener("click", () => {
    const [m, t] = b.dataset.ir.split("/");
    ir(m, t);
  }));

  const esfera = crearEsfera($("#esferaPausa", root));
  const alNivel = (e) => esfera.setNivel(Number(e.detail) || 0);
  document.addEventListener("selah:nivel", alNivel);
  ctx.alSalir(() => {
    document.removeEventListener("selah:nivel", alNivel);
    esfera.destruir();
    detener();
  });

  let activo = false;
  let temporizador = null;
  let cuentaTimer = null;
  let ciclo = 0;
  const fases = [
    { nombre: "Inhala", segundos: 4, escala: 1.18, guia: "Inhala por la nariz, lento…" },
    { nombre: "Sostén", segundos: 4, escala: 1.18, guia: "Sostén el aire, sin tensión…" },
    { nombre: "Exhala", segundos: 4, escala: 0.82, guia: "Exhala despacio, sin prisa…" }
  ];

  function hablarFase(texto) {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = "es-PE";
    u.rate = 0.92;
    u.volume = 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function pintarFase(fase, indice) {
    $("#pausaFase", root).textContent = fase.nombre;
    $("#pausaGuia", root).textContent = fase.guia;
    $("#pausaCiclo", root).textContent = `CICLO ${Math.min(4, ciclo + 1)} / 4`;
    const anillo = $("#pausaAnillo", root);
    anillo.style.transform = `scale(${fase.escala})`;
    anillo.style.borderColor = indice === 2 ? "rgba(95,211,196,.65)" : "rgba(231,201,143,.55)";
    esfera.setNivel(indice === 0 ? 0.85 : indice === 1 ? 0.55 : 0.25);
    hablarFase(fase.nombre);
  }

  function ejecutarFase(indice) {
    if (!activo) return;
    const fase = fases[indice];
    pintarFase(fase, indice);

    let restante = fase.segundos;
    $("#pausaCuenta", root).textContent = `${restante}`;
    clearInterval(cuentaTimer);
    cuentaTimer = setInterval(() => {
      restante--;
      if (restante > 0) $("#pausaCuenta", root).textContent = `${restante}`;
    }, 1000);

    temporizador = setTimeout(() => {
      clearInterval(cuentaTimer);
      if (!activo) return;
      if (indice < fases.length - 1) {
        ejecutarFase(indice + 1);
      } else {
        ciclo++;
        if (ciclo >= 4) terminar();
        else {
          $("#pausaCiclo", root).textContent = `CICLO ${ciclo} / 4`;
          ejecutarFase(0);
        }
      }
    }, fase.segundos * 1000);
  }

  function comenzar() {
    if (activo) return;
    activo = true;
    ciclo = 0;
    $("#pausaIniciar", root).disabled = true;
    $("#pausaDetener", root).disabled = false;
    $("#pausaCiclo", root).textContent = "CICLO 1 / 4";
    ejecutarFase(0);
  }

  function detener(mensaje = "Pausa detenida. Aquí estaré cuando quieras.") {
    activo = false;
    clearTimeout(temporizador);
    clearInterval(cuentaTimer);
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    esfera.setNivel(0);
    esfera.setHablando(false);
    const fase = $("#pausaFase", root);
    if (fase) fase.textContent = "Listo";
    const guia = $("#pausaGuia", root);
    if (guia) guia.textContent = mensaje;
    const anillo = $("#pausaAnillo", root);
    if (anillo) anillo.style.transform = "scale(1)";
    const iniciar = $("#pausaIniciar", root);
    const parar = $("#pausaDetener", root);
    if (iniciar) iniciar.disabled = false;
    if (parar) parar.disabled = true;
  }

  async function terminar() {
    activo = false;
    $("#pausaIniciar", root).disabled = false;
    $("#pausaDetener", root).disabled = true;
    $("#pausaFase", root).textContent = "Gracias";
    $("#pausaCuenta", root).textContent = "✓";
    $("#pausaGuia", root).textContent = "Pausa completada. Elige una sola cosa y vuelve con calma.";
    $("#pausaAnillo", root).style.transform = "scale(1)";
    esfera.pulso();
    try {
      await api("/api/progress", { method: "POST", body: { kind: "pausa", detail: "4 ciclos 4-4-4", value: 1 } });
    } catch {}
    toast("Pausa completada. Un minuto real para ti.", "ok", 5000);
    estado.vozApi?.hablar("Pausa completada. Elige una sola cosa importante y vuelve con calma.");
  }

  $("#pausaIniciar", root).addEventListener("click", comenzar);
  $("#pausaDetener", root).addEventListener("click", () => detener());
}
