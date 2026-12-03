// ==========================================================
// js/app.js · Arranque, navegación, voz global y terminal
// Une las piezas: sesión, menú, rutas, dock, chat y avisos.
// ==========================================================
import { MODULOS, GRUPOS, COMANDOS_RAPIDOS } from "./data.js";
import {
  $, $$, esc, api, estado, icono, toast, modal, confirmar, ir, abrirChat,
  aplicarTema, aplicarEstilo, guardarPref, iniciales, saludoHora, hora, hace, corto, cargando, vacio, urlExterna
} from "./core.js";
import { Voz } from "./voice.js";
import { clasificarAutorizacion } from "./voice/commands.js";
import { cargarFuentes } from "./fuentes.js";
import { configurarSonido, sonar, probarSonido } from "./sound.js";
import { aplicarCapacidades } from "./capacidades-ui.js";
import { crearMaquina } from "./estados.js";
import { agregarPlan, conectarEventos } from "./intel-plan.js";
import { VISTAS } from "./views/index.js";
import { abrirProtocolo, PATRON_PROTOCOLO } from "./protocolo.js";
import { abrirConsola, cerrarConsola, consolaAbierta, abrirActividad, flotanteDisponible } from "./consola.js";

let voz = null;
let limpiadores = [];
let navegacionToken = 0;
let relojTimer = null;
let avisosTimer = null;
let eventosIntel = null;
let primerIngreso = false;
let saludado = false;

// ==========================================================
// 1. ARRANQUE
// ==========================================================
async function arrancar() {
  window.__boot = { search: location.search, hash: location.hash, paso: "inicio", errores: [] };
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
    navigator.serviceWorker.addEventListener("message", (evento) => {
      if (evento.data?.type !== "SELAH_UPDATE_READY") return;
      if (sessionStorage.getItem("selah-update-aviso")) return;
      sessionStorage.setItem("selah-update-aviso", "1");
      toast("Hay una actualización disponible. Se aplicará al reiniciar SELAH.", "info", 8000);
    });
  }
  pintarIconosBase();
  window.__boot.paso = "iconos";

  // Modo de desarrollo: permite abrir la app directamente para capturas.
  // Solo funciona si el servidor arrancó con SELAH_DEV=1.
  const parametros = new URLSearchParams(location.search);
  if (parametros.get("dev") === "1") {
    window.__boot.paso = "dev";
    try {
      await api("/api/dev/login", { method: "POST", body: { nombre: "Ana Torres" } });
      window.__boot.paso = "dev-login";
      await iniciarApp(await api("/api/me"));
      window.__boot.paso = "dev-listo";
      $("#cargando")?.classList.add("oculto");
      setTimeout(() => $("#cargando")?.remove(), 500);
      return;
    } catch (error) {
      window.__boot.paso = "dev-error";
      window.__boot.errores.push(String(error?.stack || error));
    }
  }

  try {
    const datos = await api("/api/me");
    window.__boot.paso = "me";
    await iniciarApp(datos);
  } catch (error) {
    window.__boot.paso = "sin-sesion";
    window.__boot.errores.push(String(error?.message || error));
    mostrarBienvenida();
  } finally {
    const pantalla = $("#cargando");
    pantalla?.classList.add("oculto");
    setTimeout(() => pantalla?.remove(), 500);
  }

  try {
    const salud = await api("/api/health");
    const nodo = $("#estadoNucleo");
    if (nodo) {
      nodo.innerHTML = `<i class="punto"></i> NÚCLEO LOCAL EN LÍNEA · v${salud.version || "3.0"}`;
      nodo.classList.add("on");
      const srv = $("#estadoServidor");
      if (srv) { const b = srv.querySelector("b"); if (b) b.textContent = "Servidor local"; srv.dataset.tono = "ok"; }
    }
  } catch {
    const nodo = $("#estadoNucleo");
    if (nodo) {
      nodo.innerHTML = `<i class="punto"></i> SERVIDOR APAGADO · ABRE iniciar.cmd`;
      nodo.classList.add("off");
      const srv = $("#estadoServidor");
      if (srv) { const b = srv.querySelector("b"); if (b) b.textContent = "Servidor apagado"; srv.dataset.tono = "error"; }
    }
  }

  try {
    const salud = await fetch("/api/tts/status").then((r) => r.json());
    const etiqueta = salud?.configurada ? "VOZ: ELEVENLABS" : "VOZ: NAVEGADOR";
    const nodo = $("#estadoVozBienvenida");
    if (nodo) nodo.textContent = etiqueta;
  } catch {}
}

function pintarIconosBase() {
  $("#icoBuscar").innerHTML = icono("search", 15);
  $("#icoAvisos").innerHTML = icono("bell", 18);
  $("#icoTerminal").innerHTML = icono("doc", 15);
  $("#icoWidget").innerHTML = icono("grid", 15);
  $("#icoPantalla").innerHTML = icono("grid", 15);
  $("#icoPaleta").innerHTML = icono("search", 18);
  $("#btnMenu").innerHTML = icono("menu", 20);
  $("#btnCerrarMenu").innerHTML = icono("close", 18);
  $("#engranajeMini").innerHTML = icono("ajustes", 14);
  $("#icoVoz").innerHTML = icono("micro", 18);
  aplicarTema(localStorage.getItem("selah-tema") || "noche");
}

// ==========================================================
// 2. BIENVENIDA E INGRESO
// ==========================================================
function mostrarBienvenida() {
  $("#bienvenida").hidden = false;
  $("#app").hidden = true;
  $("#cargando")?.classList.add("oculto");
  setTimeout(() => $("#nombre")?.focus(), 300);
}

function validarNombreCliente(valor) {
  const t = String(valor || "").replace(/\s+/g, " ").trim();
  if (t.length < 2) return "Escribe tu nombre completo (mínimo 2 letras).";
  if (/\d/.test(t)) return "El nombre no puede llevar números.";
  if (/[^\p{L}\s'.-]/u.test(t)) return "Usa solo letras, espacios, apóstrofo o guion.";
  if (!/^\p{L}/u.test(t) || !/\p{L}$/u.test(t)) return "El nombre debe empezar y terminar con una letra.";
  if (!/[aeiouáéíóúü]/i.test(t)) return "Ese nombre no parece real: escríbelo completo.";
  if (/(.)\1{2,}/u.test(t)) return "Evita letras repetidas tantas veces.";
  const plano = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const bloqueadas = ["usuario", "admin", "test", "prueba", "invitado", "guest", "nombre", "anonimo", "asdf", "qwerty", "selah"];
  if (bloqueadas.includes(plano.replace(/[^a-z ]/g, ""))) return "Escribe tu nombre real, no una palabra genérica.";
  if (["qwert", "asdf", "zxcv", "1234", "abcd"].some((s) => plano.includes(s))) return "Eso parece una secuencia de teclado, no un nombre.";
  return "";
}

$("#formEntrar")?.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const input = $("#nombre");
  const errorNodo = $("#errorNombre");
  const boton = $("#entrar");
  const textoBoton = $("#textoEntrar");
  const pinInput = $("#pin");
  const nombre = input.value;
  const pin = (pinInput?.value || "").trim();

  const error = validarNombreCliente(nombre);
  if (error) {
    errorNodo.textContent = error;
    input.classList.add("invalido");
    input.focus();
    setTimeout(() => input.classList.remove("invalido"), 400);
    return;
  }

  errorNodo.textContent = "";
  boton.disabled = true;
  textoBoton.textContent = "Entrando…";

  try {
    let datos = null;
    const rutas = ["/api/auth/login", "/api/auth/entrar", "/api/login"];
    const fallos = [];
    for (const ruta of rutas) {
      try {
        datos = await api(ruta, { method: "POST", body: { nombre, pin } });
        break;
      } catch (fallido) {
        fallos.push(fallido);
        if (["PIN_INCORRECTO", "PIN_REQUERIDO"].includes(fallido.codigo)) throw fallido;
        if (fallido.status !== 405 && fallido.status !== 404 && fallido.status !== 403) throw fallido;
      }
    }
    if (!datos) {
      // El navegador está usando una página vieja o apuntando a un servidor anterior.
      // Recargamos una sola vez con caché rota; si vuelve a fallar, mostramos la guía.
      if (!sessionStorage.getItem("selah-reintento-login")) {
        sessionStorage.setItem("selah-reintento-login", "1");
        const url = new URL(location.href);
        url.searchParams.set("v", String(Date.now()));
        location.replace(url.toString());
        return;
      }
      throw fallos[0] || new Error("No se pudo iniciar sesión.");
    }
    primerIngreso = Boolean(datos.primerIngreso);
    await mostrarEnlace(datos);
  } catch (fallo) {
    errorNodo.textContent = [403, 404, 405].includes(fallo.status) && fallo.codigo !== "PIN_INCORRECTO"
      ? "No se pudo conectar con el servidor correcto. Cierra la ventana negra (Ctrl+C), abre iniciar.cmd y entra a http://127.0.0.1:4173"
      : fallo.message;
    if (fallo.codigo === "PIN_REQUERIDO" || fallo.codigo === "PIN_INCORRECTO") {
      pinInput?.classList.add("invalido");
      pinInput?.focus();
      setTimeout(() => pinInput?.classList.remove("invalido"), 400);
    } else {
      input.classList.add("invalido");
      setTimeout(() => input.classList.remove("invalido"), 400);
    }
  } finally {
    boton.disabled = false;
    textoBoton.textContent = "Comenzar";
  }
});

for (const id of ["#nombre", "#pin"]) {
  $(id)?.addEventListener("input", () => {
    const aviso = $("#errorNombre");
    if (aviso.textContent) aviso.textContent = "";
  });
}

// Briefing del día: como Jarvis saludando, pero en tono SELAH.
async function mostrarBriefing() {
  const ahora = new Date();
  const hoy = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
  const clave = `selah-briefing-${hoy}`;
  let yaVisto = false;
  try { yaVisto = localStorage.getItem(clave) === "1"; } catch {}
  if (yaVisto || estado.prefs.briefing === false) return;
  const finDelDia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 23, 59, 59);

  const fuentes = [
    api("/api/tasks"), api("/api/weather"), api("/api/quakes?min=4.5"),
    api("/api/moods"), api("/api/progress"),
    api("/api/health"), api("/api/diagnostics"), api("/api/voice/status"),
    api("/api/memory/diagnostics"), api("/api/vision/status"), api("/api/intelligence/status"),
    api("/api/system/info"), api(`/api/productivity/agenda?hasta=${encodeURIComponent(finDelDia.toISOString())}`), api("/api/notifications")
  ];
  const sinDatos = Array.from({ length: fuentes.length }, () => ({ status: "rejected" }));
  const [t, w, q, m, p, srv, prov, vozEstado, mem, vis, tools, equipo, agenda, avisos] = await Promise.race([
    Promise.allSettled(fuentes),
    new Promise((resolver) => setTimeout(() => resolver(sinDatos), 3500))
  ]);
  const valor = (r) => r.status === "fulfilled" ? r.value : {};
  const tareas = valor(t).tareas || [];
  const clima = valor(w);
  const sismos = valor(q).sismos || [];
  const animos = valor(m).animos || [];
  const progreso = valor(p);
  const proveedores = valor(prov).proveedores || [];
  const ia = proveedores.find((x) => ["gemini", "anthropic", "openai", "github"].includes(x.id) && x.estado !== "SIN CONFIGURAR");
  // Solo lo que respondió de verdad; una consulta fallida o lenta se muestra como «sin respuesta», nunca como disponible.
  const real = (r, f) => r.status === "fulfilled" ? f(r.value) : "sin respuesta";
  const diagnosticos = [
    ["Servidor", real(srv, (v) => v.version ? `v${v.version}` : "sin respuesta")],
    ["IA", real(prov, () => ia ? `${ia.nombre} (${String(ia.estado).toLowerCase()})` : "motor local")],
    ["Voz", real(vozEstado, (v) => v.sintesis?.configurada ? "ElevenLabs" : "navegador")],
    ["Memoria", real(mem, (v) => v.base ? "activa" : "vacía")],
    ["Visión", real(vis, () => "requiere permiso")],
    ["Herramientas", real(tools, (v) => v.total ? `${v.disponibles}/${v.total}` : "sin datos")]
  ];

  const pendientes = tareas.filter((x) => !x.done).length;
  const temp = clima.actual?.temperature_2m;
  const lluvia = Math.max(0, ...(clima.porHora?.precipitation_probability_max || []));
  const ánimo = animos[0];
  const energia = ánimo?.energy ?? null; // sin registro de ánimo no se inventa un valor
  const mensaje = [];

  const fecha = ahora.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
  const horaTexto = ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  const pc = valor(equipo);
  const ramUso = pc.ramTotalBytes > 0 && pc.ramLibreBytes >= 0 ? Math.round((1 - pc.ramLibreBytes / pc.ramTotalBytes) * 100) : null;
  const eventosHoy = (valor(agenda).eventos || []).filter((e) => Date.parse(e.inicio) >= Date.now() - 3600_000);
  const sinLeer = valor(avisos).sinLeer || 0;
  diagnosticos.unshift(["Equipo", real(equipo, () => ramUso === null ? "sin datos" : `RAM ${ramUso}% · ${pc.nucleosLogicos} núcleos`)]);

  mensaje.push(`${saludoHora()}, ${estado.usuario?.nombre || ""}. Hoy es ${fecha}, ${horaTexto}`.replace(/\.?$/, "."));
  if (eventosHoy.length) mensaje.push(`En tu agenda: ${eventosHoy.slice(0, 2).map((e) => `${e.titulo} a las ${new Date(e.inicio).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}`).join(" y ")}${eventosHoy.length > 2 ? ` y ${eventosHoy.length - 2} más` : ""}.`);
  if (sinLeer) mensaje.push(`Tienes ${sinLeer} ${sinLeer === 1 ? "aviso sin leer" : "avisos sin leer"}.`);
  if (pendientes) mensaje.push(`Tienes ${pendientes} ${pendientes === 1 ? "pendiente" : "pendientes"} en tus metas de hoy.`);
  if (temp !== undefined) mensaje.push(`En ${estado.prefs.ciudad || "tu zona"} hay ${Math.round(temp)} grados${lluvia >= 60 ? ` y ${lluvia}% de probabilidad de lluvia` : ""}.`);
  if (sismos.length) mensaje.push(`El feed sísmico reporta ${sismos.length} ${sismos.length === 1 ? "evento" : "eventos"} recientes.`);
  if (energia !== null && energia < 45) mensaje.push("Tu energía estimada es baja: hoy conviene una pausa antes de seguir.");
  else if (energia > 75) mensaje.push("Tu energía estimada es alta: buen día para avanzar.");
  mensaje.push("Respira. Un paso a la vez.");

  const texto = mensaje.join(" ");
  const gestoPrevio = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
  try { localStorage.setItem(clave, "1"); } catch {}
  modal({
    titulo: "Protocolo de inicio",
    ancho: "540px",
    cuerpo: `
      <div class="briefing">
        <div class="briefing__sello" aria-hidden="true">✦</div>
        <p class="briefing__texto">${esc(texto)}</p>
        <div class="briefing__datos">
          <span><b>${pendientes}</b><small>pendientes</small></span>
          <span><b>${temp !== undefined ? Math.round(temp) + "°" : "—"}</b><small>temperatura</small></span>
          <span><b>${eventosHoy.length}</b><small>agenda hoy</small></span>
          <span><b>${energia === null ? "—" : energia + "%"}</b><small>energía</small></span>
        </div>
        <div class="briefing__datos mt-8">
          ${diagnosticos.map(([k, v]) => `<span><b>${esc(v)}</b><small>${esc(k)}</small></span>`).join("")}
        </div>
      </div>`,
    acciones: [
      ...(estado.prefs.saludoVoz !== false && !gestoPrevio ? [{ texto: "Escuchar saludo", icono: "onda", clase: "btn", onClick: () => { voz?.hablar(texto); return false; } }] : []),
      { texto: "Empezar el día", clase: "btn btn--oro", onClick: () => {} }
    ]
  });
  // Los navegadores bloquean el audio sin un gesto previo: si no lo hubo, el saludo se ofrece con un botón.
  if (estado.prefs.saludoVoz !== false && gestoPrevio) setTimeout(() => voz?.hablar(texto), 700);
}

// Transición de conexión con el núcleo: estilo Jarvis, alma espiritual.
async function mostrarEnlace(datos) {
  const capa = $("#enlace");
  if (!capa) { await iniciarApp(datos); return; }
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pasos = [
    "Centrando la respiración…",
    "Sincronizando memoria local…",
    "Ajustando la voz…",
    "Abriendo el panel…"
  ];
  const espera = reducir ? 0 : 360;

  $("#bienvenida").hidden = true;
  capa.hidden = false;
  capa.setAttribute("aria-hidden", "false");
  sonar("entrar");

  for (let i = 0; i < pasos.length; i++) {
    const texto = $("#enlacePaso");
    if (texto) texto.textContent = pasos[i];
    const barra = $("#enlaceBarra");
    if (barra) barra.style.width = `${Math.round(((i + 1) / pasos.length) * 100)}%`;
    $$(".enlace__pasos li", capa).forEach((li, j) => {
      li.classList.toggle("activo", j === i);
      li.classList.toggle("hecho", j < i);
    });
    if (espera) await new Promise((r) => setTimeout(r, espera));
  }

  $$(".enlace__pasos li", capa).forEach((li) => { li.classList.remove("activo"); li.classList.add("hecho"); });
  capa.hidden = true;
  capa.setAttribute("aria-hidden", "true");
  await iniciarApp(datos);
}

// ==========================================================
// 3. APLICACIÓN
// ==========================================================
async function iniciarApp(datos) {
  estado.usuario = datos.usuario;
  if (datos.usuario?.rol === "invitado") {
    setTimeout(() => toast("Modo invitado: puedes explorar, pero no modificar datos.", "info", 6000), 900);
  }
  estado.prefs = datos.prefs || {};
  estado.capacidades = datos.capacidades || {};
  estado.maquina = crearMaquina("IDLE");
  if (!eventosIntel) eventosIntel = conectarEventos();
  estado.resumen = datos.resumen || null;
  estado.historial = [];

  $("#bienvenida").hidden = true;
  $("#app").hidden = false;
  const pantallaCarga = $("#cargando");
  pantallaCarga?.classList.add("oculto");
  setTimeout(() => pantallaCarga?.remove(), 450);

  const nombre = estado.usuario.nombre;
  $("#btnAvatar").textContent = iniciales(nombre) || "S";
  $("#avatarMini").textContent = iniciales(nombre) || "S";
  $("#nombreMini").textContent = nombre;
  $("#rolMini").textContent = estado.usuario.rol;
  $("#dockSistema").textContent = `SISTEMA ${estado.usuario.rol === "admin" ? "ADMIN" : "LOCAL"}`;

  aplicarTema(estado.prefs.tema || localStorage.getItem("selah-tema") || "noche");
  aplicarEstilo(estado.prefs.estilo);
  configurarSonido(estado.prefs.sonido || "suave");
  sonar("entrar");
  montarMenu();
  configurarSidebarCompacta();
  iniciarCabeceraEstado();
  iniciarReloj();
  crearVoz();
  configurarVoz();
  conectarEventosGlobales();

  window.SELAH = {
    estado, api, ir, voz, enviarMensaje, alternarVoz,
    navegar, abrirTerminal, cargarAvisos, cerrarSesion,
    configurarSonido, probarSonido
  };

  await Promise.all([cargarHistorial(), cargarAvisos(), cargarFuentes()]);
  actualizarEstadoVoz();
  actualizarEstadoSistema();

  // replaceState no dispara hashchange: antes el panel se montaba dos veces al entrar (9 peticiones duplicadas).
  if (!location.hash || location.hash === "#") history.replaceState(null, "", "#/panel/resumen");
  await navegar();
  actualizarSaludo();

  // «Modo inmersivo» de la bandeja (?vista=inmersivo) o la preferencia de apertura. Nunca abre el micrófono.
  const url = new URL(location.href);
  const vistaPedida = url.searchParams.get("vista");
  if (vistaPedida) { url.searchParams.delete("vista"); history.replaceState(null, "", url); }
  if (vistaPedida === "inmersivo" || (!vistaPedida && estado.prefs.inicioAsistente === "inmersivo")) abrirConsola("inmersivo");

  if (!sessionStorage.getItem("selah-saludado") || primerIngreso) {
    sessionStorage.setItem("selah-saludado", "1");
    const frase = primerIngreso
      ? `${saludoHora()}, ${nombre}. Soy SELAH. Este espacio es tuyo y vive en tu computadora. ¿Por dónde empezamos?`
      : `${saludoHora()}, ${nombre}. Todo listo. ¿Revisamos tu día?`;
    toast(frase, "ok", 6000);
    if (estado.capacidades.chat !== false) api("/api/chat/saludo", { method: "POST", body: { texto: frase } }).catch(() => {});
    if (estado.prefs.saludoVoz !== false) setTimeout(() => voz?.hablar(frase), 700);
  }

  setTimeout(() => mostrarBriefing(), 900);

  if (estado.prefs.notificaciones !== false) {
    avisosTimer = setInterval(recordarPausa, 10 * 60_000);
  }
}

function actualizarSaludo() {
  const horaActual = new Date().getHours();
  const nombre = estado.usuario?.nombre || "";
  const saludo = horaActual < 12 ? "Buenos días" : horaActual < 19 ? "Buenas tardes" : "Buenas noches";
  document.title = `${saludo}, ${nombre} · SELAH`;
}

// Los botones y atajos globales se registran una sola vez al cargar el módulo.
// Esta función queda como punto de extensión para integraciones futuras.
function conectarEventosGlobales() {}

// ==========================================================
// 4. MENÚ
// ==========================================================
function montarMenu() {
  const menu = $("#menu");
  menu.innerHTML = "";

  for (const grupo of GRUPOS) {
    const modulos = MODULOS.filter((m) => m.grupo === grupo.id);
    if (!modulos.length) continue;

    const contenedor = document.createElement("div");
    contenedor.className = "menu__grupo";
    contenedor.innerHTML = `<span class="menu__titulo">${esc(grupo.nombre)}</span>`;

    for (const modulo of modulos) {
      const activo = estado.modulo === modulo.id;
      const boton = document.createElement("button");
      boton.className = `menu__item ${activo ? "on" : ""} ${modulo.destacado ? "menu__item--destacado" : ""}`;
      boton.type = "button";
      boton.dataset.tip = modulo.nombre;
      boton.setAttribute("aria-current", activo ? "page" : "false");
      boton.innerHTML = `
        ${icono(modulo.icono, 17)}
        <span class="menu__nombre">${esc(modulo.nombre)}</span>
        ${modulo.destacado ? '<span class="chip chip--oro" style="padding:1px 5px;font-size:.48rem">DEMO</span>' : '<span class="menu__punto"></span>'}
      `;
      boton.addEventListener("click", () => ir(modulo.id, modulo.tabs[0]?.id));
      contenedor.append(boton);

      if (activo && modulo.tabs.length > 1) {
        const sub = document.createElement("div");
        sub.className = "menu__sub";
        for (const tab of modulo.tabs) {
          const enlace = document.createElement("a");
          enlace.href = `#/${modulo.id}/${tab.id}`;
          enlace.textContent = tab.nombre;
          enlace.className = estado.tab === tab.id ? "on" : "";
          enlace.addEventListener("click", (e) => {
            e.preventDefault();
            ir(modulo.id, tab.id);
          });
          sub.append(enlace);
        }
        contenedor.append(sub);
      }
    }
    menu.append(contenedor);
  }
}

// ==========================================================
// 5. RUTAS
// ==========================================================
function partesRuta() {
  const limpio = location.hash.replace(/^#\/?/, "");
  const [modulo, tab] = limpio.split("/");
  return { modulo, tab };
}

async function navegar() {
  if (!estado.usuario) return;
  const tokenNavegacion = ++navegacionToken;
  const { modulo: idModulo, tab: idTab } = partesRuta();
  const modulo = MODULOS.find((m) => m.id === idModulo) || MODULOS[0];
  const tab = modulo.tabs.find((t) => t.id === idTab) || modulo.tabs[0];

  if (idModulo !== modulo.id || idTab !== tab.id) {
    history.replaceState(null, "", `#/${modulo.id}/${tab.id}`);
  }

  estado.modulo = modulo.id;
  estado.tab = tab.id;
  estado.moduloDef = modulo;
  estado.tabDef = tab;

  limpiarVista();
  montarMenu();
  $("#migaModulo").textContent = modulo.nombre;
  $("#migaTab").textContent = tab.nombre;
  document.body.classList.remove("menu-abierto");
  $("#velo").hidden = true;

  const vista = $("#vista");
  const esPanel = modulo.id === "panel" || modulo.id === "feria";
  vista.innerHTML = `
    ${esPanel ? "" : `
      <header class="vista__cab">
        <div class="vista__titulos">
          <span class="eyebrow">${esc(modulo.codigo)} · ${esc(modulo.nombre)}</span>
          <h2>${esc(tab.nombre)}</h2>
          <p>${esc(tab.desc)}</p>
        </div>
        <div class="vista__acciones" id="accionesVista"></div>
      </header>`}
    ${!esPanel && modulo.tabs.length > 1 ? `
      <nav class="tabs" aria-label="Submódulos de ${esc(modulo.nombre)}">
        ${modulo.tabs.map((t) => `<button type="button" data-tab="${t.id}" class="${t.id === tab.id ? "on" : ""}">${esc(t.nombre)}</button>`).join("")}
      </nav>` : ""}
    <div id="vistaContenido">${cargando()}</div>
  `;

  $$("[data-tab]", vista).forEach((boton) => {
    boton.addEventListener("click", () => ir(modulo.id, boton.dataset.tab));
  });

  const contenido = $("#vistaContenido");
  const ctx = {
    modulo, tab, contenido,
    alSalir: (fn) => { if (typeof fn === "function" && tokenNavegacion === navegacionToken) limpiadores.push(fn); },
    acciones: (html) => {
      if (tokenNavegacion !== navegacionToken) return;
      const caja = $("#accionesVista");
      if (caja) caja.innerHTML = html;
    },
    activa: () => tokenNavegacion === navegacionToken,
    refrescar: () => navegar(),
    voz: () => voz,
    esAdmin: estado.usuario?.rol === "admin"
  };

  const funcion = VISTAS[`${modulo.id}:${tab.id}`] || VISTAS[modulo.id];
  if (!funcion) {
    contenido.innerHTML = vacio("spark", "Módulo en preparación", "Esta sección todavía no tiene vista. Revisa el Panel Principal.");
    return;
  }

  try {
    const salida = await funcion(contenido, ctx);
    if (tokenNavegacion !== navegacionToken) return;
    aplicarCapacidades(estado.capacidades, document);
    if (typeof salida === "function") limpiadores.push(salida);
  } catch (error) {
    console.error(error);
    if (tokenNavegacion !== navegacionToken) return;
    contenido.innerHTML = vacio("alerta", "No se pudo abrir el módulo", error.message);
  }

  vista.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: "instant" });
}

function limpiarVista() {
  for (const fn of limpiadores) {
    try { fn(); } catch {}
  }
  limpiadores = [];
}

window.addEventListener("hashchange", navegar);
document.addEventListener("selah:ir", navegar);
document.addEventListener("selah:crisis-mapa", () => ir("territorio", "mineria"));
document.addEventListener("selah:vision", (e) => {
  if (e.detail?.accion === "pantalla") ir("vision", "pantalla");
  else if (e.detail?.accion === "camara") ir("vision", "camara");
  else window.dispatchEvent(new CustomEvent("selah:vision-fin"));
});
window.addEventListener("offline", () => estado.maquina?.cambiar("OFFLINE"));
window.addEventListener("online", () => estado.maquina?.cambiar("IDLE"));

// ==========================================================
// 6. RELOJ
// ==========================================================
function iniciarReloj() {
  clearInterval(relojTimer);
  const pintar = () => {
    const ahora = new Date();
    const horaTexto = ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: true });
    const fechaTexto = ahora.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
    const reloj = $("#reloj");
    const fecha = $("#fecha");
    if (reloj) reloj.textContent = horaTexto;
    if (fecha) fecha.textContent = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);
  };
  pintar();
  relojTimer = setInterval(pintar, 1000);
}

// ==========================================================
// 7. VOZ GLOBAL
// ==========================================================
function crearVoz() {
  voz = new Voz({
    alEstado: ({ estado: fase, detalle }) => {
      const boton = $("#btnVoz");
      const texto = $("#txtVoz");
      const ico = $("#icoVoz");
      if (!boton) return;

      const hablando = fase === "hablando";
      const escuchando = fase === "escuchando";
      estado.hablando = hablando;
      estado.escuchando = escuchando;
      if (escuchando) estado.maquina?.cambiar("LISTENING");
      else if (hablando) estado.maquina?.cambiar("SPEAKING");
      else if (!estado.enviando && estado.maquina?.estado !== "AWAITING_APPROVAL") estado.maquina?.cambiar("IDLE");
      boton.classList.toggle("escuchando", escuchando);
      boton.classList.toggle("hablando", hablando);
      texto.textContent = hablando
        ? "SELAH está hablando…"
        : escuchando
          ? (detalle || "Te escucho…")
          : "Toca para hablar";
      ico.innerHTML = hablando ? icono("onda", 18) : icono("micro", 18);
      $("#dockOnda")?.classList.toggle("activa", hablando || escuchando);
      $("#dockOnda2")?.classList.toggle("activa", hablando || escuchando);
      document.dispatchEvent(new CustomEvent("selah:voz-estado", { detail: { fase } }));
    },
    alNivel: (nivel) => {
      document.documentElement.style.setProperty("--nivel-voz", String(nivel || 0));
      document.body.classList.toggle("voz-activa", Boolean(nivel && nivel > 0.12));
      document.dispatchEvent(new CustomEvent("selah:nivel", { detail: nivel }));
    },
    alTexto: (texto, final) => {
      if (!final) {
        const nodo = $("#txtVoz");
        if (nodo && texto) nodo.textContent = `«${texto.slice(-42)}»`;
        document.dispatchEvent(new CustomEvent("selah:transcripcion", { detail: { texto } }));
        return;
      }
      const limpio = texto.trim();
      if (!limpio) {
        // Solo se dijo la palabra de activación: tono de despertar, sin hablar.
        sonar("despertar");
        return;
      }
      if (interpretarOrden(limpio)) return;
      abrirTerminal();
      enviarMensaje(limpio, { tipo: "voice" });
    },
    alError: (mensaje) => toast(mensaje, "error", 6000),
    alInterrumpir: () => {
      // El usuario habló mientras SELAH respondía: se calló y espera la transcripción final.
      toast("Te escucho…", "info", 1600);
    },
    alFinHablar: () => {
      // Conversación continua: vuelve a abrir el micrófono para el siguiente turno.
      if (estado.prefs.conversacionContinua && estado.usuario && !estado.escuchando) {
        setTimeout(() => voz?.iniciarEscucha({ continuo: true }), 260);
      }
    },
    maquina: estado.maquina
  });
  estado.vozApi = voz;
}

function configurarVoz() {
  if (!voz) return;
  voz.configurar({
    vozId: estado.prefs.vozId || "",
    velocidad: estado.prefs.vozRate || 1,
    palabraClave: estado.prefs.wakeWord || "selah",
    manosLibres: Boolean(estado.prefs.manosLibres),
    volumen: estado.prefs.vozVolumen ?? 1,
    leerRespuestas: estado.prefs.leerRespuestas !== false,
    modoRespuestas: estado.prefs.modoRespuestas || "equilibrado",
    sensibilidad: estado.prefs.sensibilidadVoz || 0.035,
    silencioMs: estado.prefs.silencioVozMs || 500,
    narrarPlanes: estado.prefs.narrarPlanes !== false,
    bargeIn: estado.prefs.bargeIn !== false
  });
}

function actualizarEstadoSistema() {
  api("/api/status")
    .then((datos) => {
      if (!datos?.ok) return;
      const dockSistema = $("#dockSistema");
      const dockFrec = $("#dockFrec");
      const latEstado = $("#latEstado");
      if (dockSistema) dockSistema.textContent = `SELAH v${datos.version} · LOCAL`;
      if (dockFrec) dockFrec.textContent = `IA: ${String(datos.proveedor || "local").toUpperCase()}`;
      if (latEstado) latEstado.textContent = `SISTEMA LOCAL · ${datos.mensajes} msgs`;
      const srv = $("#estadoServidor");
      if (srv) { const b = srv.querySelector("b"); if (b) b.textContent = "Servidor local"; srv.dataset.tono = "ok"; }
      const prov = $("#estadoProveedor");
      if (prov) { const b = prov.querySelector("b"); if (b) b.textContent = String(datos.proveedor || "local").toUpperCase(); prov.dataset.tono = datos.proveedor && datos.proveedor !== "local" ? "ok" : "ok"; }
      document.dispatchEvent(new CustomEvent("selah:estado-sistema", { detail: datos }));
    })
    .catch(() => {
      const srv = $("#estadoServidor");
      if (srv) { const b = srv.querySelector("b"); if (b) b.textContent = "Servidor apagado"; srv.dataset.tono = "error"; }
    });
}

function etiquetaEstadoSelah(valor) {
  return ({ idle: "En espera", listening: "Escuchando", processing: "Procesando", speaking: "Hablando",
    awaiting_approval: "Autorización", executing: "Ejecutando", success: "Listo", error: "Error", offline: "Sin conexión" })[valor] || "En espera";
}
function tonoEstadoSelah(valor) {
  if (valor === "error") return "error";
  if (valor === "offline") return "alerta";
  if (valor === "processing" || valor === "executing" || valor === "listening" || valor === "speaking" || valor === "awaiting_approval") return "activo";
  if (valor === "success") return "ok";
  return "ok";
}
function actualizarAsistenteCabecera() {
  const nodo = $("#estadoAsistente");
  if (!nodo) return;
  const valor = document.body.dataset.estado || "idle";
  const b = nodo.querySelector("b");
  if (b) b.textContent = etiquetaEstadoSelah(valor);
  nodo.dataset.tono = tonoEstadoSelah(valor);
}
function iniciarCabeceraEstado() {
  actualizarAsistenteCabecera();
  const obs = new MutationObserver(actualizarAsistenteCabecera);
  obs.observe(document.body, { attributes: true, attributeFilter: ["data-estado"] });
}
function configurarSidebarCompacta() {
  let modo = "expandida";
  try { modo = localStorage.getItem("selah-sidebar") || modo; } catch {}
  const aplicar = (m) => {
    const compacta = m === "compacta";
    document.documentElement.dataset.sidebar = compacta ? "compacta" : "expandida";
    const boton = $("#btnCompactar");
    if (boton) boton.setAttribute("aria-pressed", compacta ? "true" : "false");
    try { localStorage.setItem("selah-sidebar", compacta ? "compacta" : "expandida"); } catch {}
  };
  aplicar(modo);
  $("#btnCompactar")?.addEventListener("click", () => {
    const actual = document.documentElement.dataset.sidebar === "compacta" ? "compacta" : "expandida";
    aplicar(actual === "compacta" ? "expandida" : "compacta");
  });
}

function actualizarEstadoVoz() {
  fetch("/api/tts/status")
    .then((r) => r.json())
    .then((datos) => {
      estado.voz = { ...(estado.voz || {}), ...datos };
      // Si no hay clave, no volvemos a preguntarle al servidor: voz del navegador directo.
      if (voz && datos.configurada === false) voz.sinEleven = true;
      $("#latVoz").textContent = datos.configurada ? "VOZ: ELEVENLABS" : "VOZ: NAVEGADOR";
      $("#dockLatencia").textContent = datos.configurada ? "VOZ PREMIUM" : "IA LOCAL";
    })
    .catch(() => {});
}

function interpretarOrden(texto) {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

  if (estado.intentoPendiente) {
    const decision = clasificarAutorizacion(t);
    if (decision) {
      resolverIntento(estado.intentoPendiente.id, decision === "aprobar");
      return true;
    }
  }

  // Silencio inteligente: tono descendente, sin despedida hablada.
  if (/^(silencio|detente|para|stop|callate)$/.test(t)) {
    voz.detener();
    voz.detenerEscucha();
    sonar("silencio");
    toast("SELAH en silencio. Di «Selah» para volver.", "info", 3000);
    return true;
  }
  if (/^(pausa|respira|respiracion)/.test(t)) {
    ir("nucleo", "pausa");
    return true;
  }
  if (/modo vision|ver tu pantalla|ver pantalla|analiza la pantalla/.test(t)) {
    ir("vision", /pantalla/.test(t) ? "pantalla" : "camara");
    sonar("aviso");
    return true;
  }
  if (/noticias|actualidad|titulares/.test(t)) {
    ir("actualidad", "noticias");
    sonar("aviso");
    return true;
  }
  const busca = t.match(/^(busca|buscar|investiga|quien es|que es|que significa|dime que es)\s+(.+)$/);
  if (busca) {
    ir("actualidad", "buscar");
    setTimeout(() => {
      const campo = $("#buscarTexto");
      if (campo) {
        campo.value = busca[2];
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        $("#buscarIr")?.click();
      }
    }, 450);
    return true;
  }
  // Antes que «demo»: «Selah, inicia el protocolo de presentación».
  if (PATRON_PROTOCOLO.test(t)) {
    ir("feria", "crisis");
    abrirProtocolo();
    return true;
  }
  if (/modo feria|sala de crisis|demo/.test(t)) {
    ir("feria", "crisis");
    return true;
  }
  const appsVoz = {
    "bloc de notas": "notepad", notepad: "notepad", calculadora: "calc", calc: "calc",
    explorador: "explorer", chrome: "chrome", edge: "edge",
    "visual studio code": "vscode", vscode: "vscode", paint: "pintar", pintar: "pintar"
  };
  const abrirApp = t.match(/^abre\s+(bloc de notas|notepad|calculadora|calc|explorador|chrome|edge|visual studio code|vscode|paint|pintar)$/);
  if (abrirApp) {
    const id = appsVoz[abrirApp[1]];
    api("/api/apps/open", { method: "POST", body: { id } })
      .then((datos) => toast(`${datos.nombre} abierta por voz.`, "ok", 3000))
      .catch((error) => toast(error.message, "error"));
    sonar("aviso");
    return true;
  }
  return navegarModulo(t);
}

// \u00ababre bienestar\u00bb, \u00abve a memoria\u00bb: navegaci\u00f3n local, por voz o por texto. t ya normalizado.
function navegarModulo(t) {
  const abre = t.replace(/[.!?\u00a1\u00bf]+/g, "").match(/^(abre|abrir|ir a|ve a|muestrame|muestra)\s+(?:el |la |los |las )?(?:modulo (?:de )?)?(.+)$/);
  if (!abre) return false;
  const buscado = abre[2].replace(/\s+/g, " ").trim();
  const modulo = MODULOS.find((m) => {
    const nombre = m.nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return nombre.includes(buscado) || buscado.includes(nombre.split(" ")[0]);
  });
  if (!modulo) return false;
  ir(modulo.id, modulo.tabs[0]?.id);
  toast(`Abriendo ${modulo.nombre}`, "ok", 2200);
  return true;
}

function alternarVoz() {
  if (!voz) return;
  if (estado.escuchando) {
    voz.detenerEscucha();
    return;
  }
  voz.detener();
  configurarVoz();
  const ok = voz.iniciarEscucha({ continuo: Boolean(estado.prefs.manosLibres) });
  if (ok) $("#btnVoz")?.classList.add("escuchando");
}

$("#btnVoz")?.addEventListener("click", alternarVoz);
$("#btnTerminalVoz")?.addEventListener("click", () => {
  abrirTerminal();
  alternarVoz();
});
$("#btnVoz")?.addEventListener("contextmenu", (e) => e.preventDefault());

// ==========================================================
// 8. TERMINAL / CHAT
// ==========================================================
function nodoMensaje(role, contenido, fechaIso = new Date().toISOString()) {
  const div = document.createElement("div");
  div.className = `msg ${role === "user" ? "msg--yo" : ""}`;
  div.innerHTML = `
    <span class="msg__avatar">${role === "user" ? esc(iniciales(estado.usuario?.nombre || "Tú")) : icono("spark", 13)}</span>
    <div class="msg__burbuja">${esc(contenido)}<span class="msg__hora">${hora(fechaIso)}</span></div>
  `;
  return div;
}

function agregarMensaje(role, contenido, fechaIso = new Date().toISOString()) {
  estado.historial = estado.historial || [];
  estado.historial.push({ role, content: contenido, created_at: fechaIso });
  document.dispatchEvent(new CustomEvent("selah:mensaje", { detail: { role, texto: contenido } }));
  for (const log of $$(".js-chat-log")) {
    log.append(nodoMensaje(role, contenido, fechaIso));
    log.scrollTop = log.scrollHeight;
  }
}

function agregarAccion(intencion) {
  const id = String(intencion?.id || "");
  if (!id) return;
  for (const log of $$(".js-chat-log")) {
    const div = document.createElement("div");
    div.className = "msg msg--accion";
    div.dataset.intentId = id;
    div.innerHTML = `
      <span class="msg__avatar">${icono("spark", 13)}</span>
      <div class="msg__burbuja">
        <b>${esc(intencion.resumen)}</b>
        <div class="fila mt-8">
          <button class="btn btn--chico" data-intent-id="${esc(id)}" data-aprobacion="si">Aprobar</button>
          <button class="btn btn--chico btn--fantasma" data-intent-id="${esc(id)}" data-aprobacion="no">Cancelar</button>
        </div>
      </div>`;
    log.append(div);
    log.scrollTop = log.scrollHeight;
  }
}

async function resolverIntento(id, aprobar) {
  if (!id || estado.resolviendoIntento) return;
  estado.resolviendoIntento = true;
  try {
    const datos = await api("/api/intents/aprobar", { method: "POST", body: { id, aprobar } });
    document.querySelectorAll(`[data-intent-id="${id}"]`).forEach((nodo) => nodo.remove());
    agregarMensaje("assistant", datos.respuesta);
    if (estado.prefs.leerRespuestas !== false) voz?.hablar(datos.respuesta);
    toast(aprobar ? "Acción ejecutada." : "Acción cancelada.", aprobar ? "ok" : "info");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    estado.intentoPendiente = null;
    estado.resolviendoIntento = false;
  }
}

document.addEventListener("click", async (evento) => {
  const boton = evento.target?.closest?.("[data-aprobacion]");
  if (!boton || estado.resolviendoIntento) return;
  await resolverIntento(boton.dataset.intentId, boton.dataset.aprobacion === "si");
});

document.addEventListener("selah:autorizacion-voz", (evento) => {
  const pendiente = estado.intentoPendiente;
  if (!pendiente) {
    voz?.hablar("No hay una autorización pendiente.");
    return;
  }
  resolverIntento(pendiente.id, Boolean(evento.detail?.aprobar));
});

function burbujaEscribiendo() {
  const nodos = [];
  for (const log of $$(".js-chat-log")) {
    const div = document.createElement("div");
    div.className = "msg";
    div.dataset.typing = "1";
    div.innerHTML = `<span class="msg__avatar">${icono("spark", 13)}</span>
      <div class="msg__burbuja"><span class="typing"><i></i><i></i><i></i></span></div>`;
    log.append(div);
    log.scrollTop = log.scrollHeight;
    nodos.push(div);
  }
  return () => nodos.forEach((n) => n.remove());
}

// Un fallo al CARGAR (429, red) no es un borrado: se reintenta una vez y, si sigue fallando, se avisa de que los
// mensajes siguen guardados en vez de mostrar un chat vacío como si se hubieran eliminado.
async function cargarHistorial(reintento = true) {
  try {
    const datos = await api("/api/chat/history?limite=40");
    estado.historial = datos.mensajes || [];
  } catch (error) {
    estado.historial = [];
    if (reintento && error.status !== 401) {
      await new Promise((r) => setTimeout(r, 2000));
      return cargarHistorial(false); // las vistas pintan después de este await

    }
    toast("No se pudo cargar el historial; tus mensajes siguen guardados. Recarga para reintentar.", "error", 8000);
  }
}

async function enviarMensaje(texto, { tipo = "text" } = {}) {
  const limpio = String(texto || "").trim();
  if (!limpio || estado.enviando) return;
  // Por texto, la misma orden que por voz; no pasa por el chat ni queda en el historial.
  if (PATRON_PROTOCOLO.test(limpio.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""))) {
    ir("feria", "crisis");
    abrirProtocolo();
    return;
  }
  // Texto escrito: decide la autorización pendiente (la negación gana) y navega a módulos sin pasar por el servidor.
  if (tipo === "text") {
    const decision = estado.intentoPendiente ? clasificarAutorizacion(limpio) : null;
    if (decision) return resolverIntento(estado.intentoPendiente.id, decision === "aprobar");
    if (navegarModulo(limpio.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""))) return;
  }

  estado.enviando = true;
  estado.maquina?.cambiar("PROCESSING");
  agregarMensaje("user", limpio);
  const quitarEscribiendo = burbujaEscribiendo();
  const inicio = performance.now();

  try {
    const datos = await api("/api/chat", {
      method: "POST",
      signal: AbortSignal.timeout?.(90_000),
      body: { mensaje: limpio, tipo, modulo: estado.moduloDef?.nombre || "Panel Principal" }
    });
    quitarEscribiendo();
    if (datos.requiereAprobacion && datos.intencion) {
      estado.maquina?.cambiar("AWAITING_APPROVAL");
      estado.intentoPendiente = datos.intencion;
      agregarAccion(datos.intencion);
      // El servidor guarda esta pregunta en el historial; sin esto desaparecía de la conversación al cambiar de vista.
      if (datos.respuesta) estado.historial.push({ role: "assistant", content: datos.respuesta, created_at: new Date().toISOString() });
    } else {
      estado.intentoPendiente = null;
      estado.maquina?.cambiar("SUCCESS");
      agregarMensaje("assistant", datos.respuesta);
    }
    if (datos.orchestrado) agregarPlan(datos);
    actualizarProveedor(datos);
    const ms = Math.round(performance.now() - inicio);
    const latencia = $("#dockLatencia");
    if (latencia) latencia.textContent = `${ms} ms`;
    if (estado.prefs.leerRespuestas !== false) voz?.hablar(datos.respuesta);
    if (datos.local && !sessionStorage.getItem("selah-aviso-local")) {
      sessionStorage.setItem("selah-aviso-local", "1");
      toast("Respondiendo con el núcleo local. Agrega una clave de IA en .env para respuestas generativas.", "info", 6000);
    }
  } catch (error) {
    quitarEscribiendo();
    estado.maquina?.cambiar("ERROR");
    // Con status hubo respuesta del servidor (403, 429…): pedir que revise si está encendido confunde.
    if (["TimeoutError", "AbortError"].includes(error.name)) {
      agregarMensaje("assistant", "La respuesta tardó demasiado; no repetí la acción. Puedes intentarlo de nuevo.");
      toast("Tiempo de espera agotado; no se repitió ninguna escritura.", "info", 6000);
    } else {
      const motivo = String(error.message).replace(/\.+$/, "");
      agregarMensaje("assistant", error.status ? `No pude responder: ${motivo}.` : `No pude responder: ${motivo}. Revisa que el servidor siga encendido.`);
      toast("Error al conversar: " + error.message, "error", 5000);
    }
  } finally {
    estado.enviando = false;
    if (["PROCESSING", "SUCCESS", "ERROR", "SPEAKING"].includes(estado.maquina?.estado)) {
      estado.maquina.cambiar("IDLE");
    }
  }
}

function actualizarProveedor(datos) {
  const nombres = {
    anthropic: "Claude (Anthropic)", openai: "OpenAI", gemini: "Gemini",
    github: "GitHub Models", local: "Núcleo local"
  };
  const nodo = $("#terminalProveedor");
  if (nodo) nodo.textContent = `${nombres[datos.proveedor] || datos.proveedor} · ${datos.modelo || ""}`;
  estado.proveedor = datos.proveedor;
  const dock = $("#dockLatencia");
  if (dock && datos.proveedor !== "local") dock.textContent = (nombres[datos.proveedor] || datos.proveedor).toUpperCase();
}

function abrirTerminal() {
  const panel = $("#terminal");
  if (!panel) return;
  if (panel.hidden) {
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add("abierta"));
    panel.querySelector("#terminalTexto")?.focus();
    pintarHistorialTerminal();
  }
}

function cerrarTerminal() {
  const panel = $("#terminal");
  if (!panel) return;
  panel.classList.remove("abierta");
  setTimeout(() => { panel.hidden = true; }, 260);
}

function pintarHistorialTerminal() {
  const log = $("#terminalLog");
  if (!log) return;
  log.innerHTML = "";
  const recientes = (estado.historial || []).slice(-30);
  if (!recientes.length) {
    log.innerHTML = `<div class="alerta"><span>${icono("spark", 16)}</span><div>Hola, ${esc(estado.usuario?.nombre || "")}. Puedo conversar, organizar tu día, revisar tu ánimo o consultar el riesgo de tu zona. Escribe abajo o toca el micrófono.</div></div>`;
    return;
  }
  for (const m of recientes) log.append(nodoMensaje(m.role, m.content, m.created_at));
  log.scrollTop = log.scrollHeight;
}

$("#btnTerminal")?.addEventListener("click", abrirTerminal);
$("#btnTerminalCerrar")?.addEventListener("click", cerrarTerminal);
$("#terminalForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("#terminalTexto");
  const texto = input.value.trim();
  if (!texto) return;
  input.value = "";
  enviarMensaje(texto);
});
$("#btnLimpiarChat")?.addEventListener("click", async () => {
  if (!(await confirmar("Borrar historial", "Se eliminarán todas las conversaciones guardadas en selah.db. Esta acción no se puede deshacer.", "Borrar"))) return;
  try {
    await api("/api/chat/history?origen=chat", { method: "DELETE" });
    estado.historial = [];
    $$(".js-chat-log").forEach((log) => (log.innerHTML = ""));
    toast("Historial borrado", "ok");
  } catch (error) {
    toast(error.message, "error");
  }
});

// ==========================================================
// 9. AVISOS
// ==========================================================
async function cargarAvisos() {
  try {
    const datos = await api("/api/notifications");
    estado.avisos = datos.avisos || [];
    const badge = $("#badgeAvisos");
    if (badge) {
      badge.hidden = !datos.sinLeer;
      badge.textContent = datos.sinLeer > 9 ? "9+" : String(datos.sinLeer);
    }
    pintarAvisos();
  } catch {}
}

function pintarAvisos() {
  const lista = $("#listaAvisos");
  if (!lista) return;
  const avisos = estado.avisos || [];
  if (!avisos.length) {
    lista.innerHTML = `<div class="popover__vacio">Sin avisos por ahora.</div>`;
    return;
  }
  lista.innerHTML = avisos.slice(0, 14).map((a) => `
    <div class="popover__item" data-id="${a.id}" data-leido="${a.read}">
      <span>${icono(a.kind === "riesgo" ? "alerta" : a.kind === "logro" ? "spark" : "bell", 15)}</span>
      <div class="crece" style="flex:1;min-width:0">
        <b>${esc(a.title)}</b>
        <small>${esc(a.body || "")}</small>
        <small class="texto-tenue">${hace(a.created_at)}</small>
      </div>
      ${a.read ? "" : '<span class="punto punto--oro"></span>'}
    </div>
  `).join("");

  lista.querySelectorAll("[data-id]").forEach((item) => {
    item.addEventListener("click", async () => {
      if (item.dataset.leido === "0") {
        try {
          await api("/api/notifications/read", { method: "POST", body: { id: Number(item.dataset.id) } });
          await cargarAvisos();
        } catch (error) {
          toast(error.message, "error");
        }
      }
    });
  });
}

$("#btnAvisos")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const panel = $("#panelAvisos");
  panel.hidden = !panel.hidden;
  if (!panel.hidden) cargarAvisos();
});
$("#btnLeerTodo")?.addEventListener("click", async () => {
  try {
    await api("/api/notifications/read", { method: "POST", body: { todas: true } });
    await cargarAvisos();
    toast("Avisos marcados como leídos", "ok", 2200);
  } catch (error) {
    toast(error.message, "error");
  }
});
document.addEventListener("click", (e) => {
  const panel = $("#panelAvisos");
  if (panel && !panel.hidden && !panel.contains(e.target) && !e.target.closest("#btnAvisos")) {
    panel.hidden = true;
  }
});

// ==========================================================
// 10. PALETA DE BÚSQUEDA
// ==========================================================
let indicePaleta = 0;
let itemsPaleta = [];
let temporizadorUniversal = null;
let consultaPaleta = "";

function itemsBusqueda() {
  const lista = [];
  for (const modulo of MODULOS) {
    for (const tab of modulo.tabs) {
      lista.push({
        tipo: "módulo",
        titulo: `${modulo.nombre} › ${tab.nombre}`,
        desc: tab.desc,
        icono: modulo.icono,
        ejecutar: () => ir(modulo.id, tab.id)
      });
    }
  }
  for (const comando of COMANDOS_RAPIDOS) {
    lista.push({
      tipo: "acción",
      titulo: comando.nombre,
      desc: comando.mensaje,
      icono: comando.icono,
      ejecutar: () => ir(comando.modulo, comando.tab)
    });
  }
  lista.push(
    { tipo: "sistema", titulo: "Activar / desactivar micrófono", desc: "Hablar con SELAH", icono: "micro", ejecutar: alternarVoz },
    { tipo: "sistema", titulo: "Abrir terminal de chat", desc: "Conversación completa", icono: "doc", ejecutar: abrirTerminal },
    { tipo: "sistema", titulo: "Cambiar tema Noche / Amanecer", desc: "Apariencia", icono: "sol", ejecutar: () => aplicarTema(estado.prefs.tema === "noche" ? "amanecer" : "noche") },
    { tipo: "sistema", titulo: "Pantalla completa", desc: "Modo presentación", icono: "grid", ejecutar: alternarPantalla },
    { tipo: "asistente", titulo: "Modo inmersivo", desc: "Esfera, voz y conversación a pantalla completa", icono: "spark", ejecutar: () => abrirConsola("inmersivo") },
    { tipo: "asistente", titulo: "Modo compacto", desc: flotanteDisponible() ? "Ventana flotante disponible en este navegador" : "Tarjeta compacta dentro de SELAH", icono: "grid", ejecutar: () => abrirConsola("compacto") },
    { tipo: "asistente", titulo: "Centro de actividad", desc: "Planes, pasos, aprobaciones y errores reales", icono: "onda", ejecutar: abrirActividad },
    { tipo: "asistente", titulo: "Protocolo de presentación", desc: "Recorrido guiado de la demo", icono: "spark", ejecutar: () => { ir("feria", "crisis"); abrirProtocolo(); } },
    { tipo: "ajuste", titulo: "Ajustes de voz", desc: "Voz, idioma y palabra de activación", icono: "micro", ejecutar: () => ir("nucleo", "voz") },
    { tipo: "ajuste", titulo: `Conversación continua: ${estado.prefs.conversacionContinua ? "activada" : "desactivada"}`, desc: "Volver a escuchar tras cada respuesta", icono: "onda", ejecutar: () => alternarPref("conversacionContinua", false) },
    { tipo: "ajuste", titulo: `Saludo hablado al iniciar: ${estado.prefs.saludoVoz !== false ? "activado" : "desactivado"}`, desc: "Protocolo de inicio", icono: "micro", ejecutar: () => alternarPref("saludoVoz", true) },
    { tipo: "ajuste", titulo: `Protocolo de inicio diario: ${estado.prefs.briefing !== false ? "activado" : "desactivado"}`, desc: "Resumen al entrar", icono: "sol", ejecutar: () => alternarPref("briefing", true) },
    { tipo: "sistema", titulo: "Cerrar sesión", desc: "Salir de SELAH", icono: "close", ejecutar: cerrarSesion }
  );
  const rol = estado.usuario?.rol || "usuario";
  for (const item of lista) if (/^Administración/.test(item.titulo) && rol !== "admin") item.nota = "solo administrador";
  // Herramientas y aplicaciones: datos reales del servidor; se ejecutan por el chat, con aprobación cuando corresponde.
  for (const h of catalogoPaleta?.herramientas || []) {
    const permitida = !h.roles?.length || h.roles.includes(rol);
    lista.push({
      tipo: "herramienta", titulo: h.nombre, desc: h.categoria, icono: "spark",
      nota: !h.disponible ? "no disponible" : !permitida ? "no permitida para tu rol" : h.aprobacion ? "requiere aprobación" : h.dependencia === "local" ? "local" : "externa",
      bloqueado: !h.disponible || !permitida,
      ejecutar: () => pedirParametros(h)
    });
  }
  for (const app of catalogoPaleta?.apps || []) {
    lista.push({ tipo: "aplicación", titulo: `Abrir ${app.nombre}`, desc: "Pide tu autorización antes de abrir", icono: "code", nota: "con aprobación", ejecutar: () => enviarMensaje(`abre ${app.nombre.toLowerCase()}`) });
  }
  return lista;
}

/**
 * Herramienta elegida en la paleta: pide sus parámetros con controles según su esquema y deja la orden escrita en
 * la terminal. Nunca la envía: la persona la revisa y pulsa Enter, y el chat aplica permisos, validación y aprobación.
 */
function pedirParametros(h) {
  const dejarOrden = (texto) => {
    abrirTerminal();
    const campo = $("#terminalTexto");
    if (campo) { campo.value = texto; campo.focus(); }
  };
  const props = Object.entries(h.parametros?.properties || {});
  if (!props.length) return dejarOrden(`Usa ${h.nombre} para `);
  const requeridos = new Set(h.parametros.required || []);
  const control = ([clave, p]) => {
    const id = `param-${clave}`;
    const req = requeridos.has(clave) ? " required" : "";
    const entrada = Array.isArray(p.enum)
      ? `<select id="${id}" name="${esc(clave)}"${req}>${req ? "" : `<option value="">—</option>`}${p.enum.map((v) => `<option>${esc(v)}</option>`).join("")}</select>`
      : p.type === "boolean"
        ? `<select id="${id}" name="${esc(clave)}"><option value="">—</option><option value="true">sí</option><option value="false">no</option></select>`
        : ["number", "integer"].includes(p.type)
          ? `<input id="${id}" name="${esc(clave)}" type="number"${p.minimum !== undefined ? ` min="${p.minimum}"` : ""}${p.maximum !== undefined ? ` max="${p.maximum}"` : ""} step="${p.type === "integer" ? "1" : "any"}"${req}>`
          : `<input id="${id}" name="${esc(clave)}" type="text" maxlength="${Number(p.maxLength) || 200}"${req}>`;
    return `<label class="campo" for="${id}">${esc(clave)}${req ? " *" : ""}${p.description ? ` <small class="texto-tenue">${esc(p.description)}</small>` : ""}${entrada}</label>`;
  };
  modal({
    titulo: h.nombre,
    ancho: "460px",
    cuerpo: `<p class="texto-tenue">${esc(h.descripcion || h.categoria || "")}${h.aprobacion ? " · pedirá tu autorización antes de ejecutarse" : ""}</p>
      <form id="paramForm" novalidate>${props.map(control).join("")}</form>
      <p id="paramError" class="error-campo" role="alert" aria-live="assertive"></p>`,
    acciones: [
      { texto: "Cancelar" },
      {
        texto: "Preparar orden", clase: "btn--oro",
        onClick: (caja) => {
          const form = caja.querySelector("#paramForm");
          const invalido = [...form.elements].find((el) => !el.checkValidity());
          if (invalido) {
            caja.querySelector("#paramError").textContent = `Revisa «${invalido.name}»: ${invalido.validationMessage}`;
            invalido.focus();
            return false;
          }
          const valores = [...form.elements].filter((el) => el.value.trim()).map((el) => `${el.name}=${JSON.stringify(el.value.trim())}`);
          dejarOrden(`Usa ${h.nombre}${valores.length ? ` con ${valores.join(", ")}` : ""}`);
        }
      }
    ]
  });
}

let catalogoPaleta = null;
async function cargarCatalogoPaleta() {
  if (catalogoPaleta || !estado.usuario) return;
  const [tools, apps] = await Promise.allSettled([api("/api/intelligence/status"), api("/api/apps")]);
  catalogoPaleta = {
    herramientas: tools.status === "fulfilled" ? tools.value.herramientas || [] : [],
    apps: apps.status === "fulfilled" ? apps.value.apps || [] : []
  };
  if (!$("#paleta").hidden) filtrarPaleta($("#paletaInput").value);
}

function alternarPref(clave, porDefecto) {
  const actual = estado.prefs[clave] ?? porDefecto;
  guardarPref(clave, !actual);
  toast(`${!actual ? "Activado" : "Desactivado"}.`, "ok", 1800);
}

function abrirPaleta() {
  const capa = $("#paleta");
  capa.hidden = false;
  requestAnimationFrame(() => capa.classList.add("visible"));
  const input = $("#paletaInput");
  input.value = "";
  indicePaleta = 0;
  filtrarPaleta("");
  setTimeout(() => input.focus(), 40);
  cargarCatalogoPaleta().catch(() => {});
}

function cerrarPaleta() {
  const capa = $("#paleta");
  capa.classList.remove("visible");
  setTimeout(() => { capa.hidden = true; }, 180);
}

function filtrarPaleta(consulta) {
  const normalizar = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const q = normalizar(consulta.trim());
  consultaPaleta = consulta.trim();

  const locales = itemsBusqueda()
    .filter((item) => !q || normalizar(item.titulo).includes(q) || normalizar(item.desc || "").includes(q))
    .slice(0, 10);
  itemsPaleta = locales;
  indicePaleta = 0;
  pintarPaleta();

  if (temporizadorUniversal) clearTimeout(temporizadorUniversal);
  if (q.length < 2 || !estado.usuario) return;

  temporizadorUniversal = setTimeout(async () => {
    const consultaActual = consultaPaleta;
    try {
      const datos = await api(`/api/universal?q=${encodeURIComponent(consultaActual)}`);
      if (consultaPaleta !== consultaActual) return;
      const iconos = {
        nota: "doc", recuerdo: "spark", tarea: "check", accion: "onda",
        noticia: "globo", wikipedia: "libro"
      };
      const extra = (datos.resultados || []).map((r) => ({
        tipo: r.tipo,
        titulo: r.titulo,
        desc: `${r.fuente || ""}${r.fecha ? " · " + hace(r.fecha) : ""}${r.texto ? " — " + corto(r.texto, 70) : ""}`,
        icono: iconos[r.tipo] || "spark",
        ejecutar: () => {
          if (r.destino) ir(r.destino.modulo, r.destino.tab);
          else if (r.consulta) abrirChat(r.consulta);
          else if (urlExterna(r.enlace)) window.open(urlExterna(r.enlace), "_blank", "noopener");
        }
      }));
      itemsPaleta = [...locales, ...extra].slice(0, 18);
      indicePaleta = 0;
      pintarPaleta();
    } catch {
      // Sin resultados externos la paleta sigue funcionando con lo local.
    }
  }, 280);
}

function pintarPaleta() {
  const lista = $("#paletaLista");
  if (!lista) return;
  if (!itemsPaleta.length) {
    lista.innerHTML = `<div class="popover__vacio">Sin resultados. Prueba con «voz», «sismos» o «metas».</div>`;
    return;
  }
  lista.innerHTML = itemsPaleta.map((item, i) => `
    <button class="paleta__item ${i === indicePaleta ? "on" : ""}" data-indice="${i}" ${item.bloqueado ? 'aria-disabled="true"' : ""}>
      ${icono(item.icono, 16)}
      <span>${esc(item.titulo)}</span>
      <small>${esc(item.tipo)}${item.nota ? ` · ${esc(item.nota)}` : ""}</small>
    </button>
  `).join("");

  lista.querySelectorAll("[data-indice]").forEach((boton) => {
    boton.addEventListener("click", () => ejecutarItemPaleta(Number(boton.dataset.indice)));
  });
}

function ejecutarItemPaleta(indice) {
  const item = itemsPaleta[indice];
  if (!item) return;
  if (item.bloqueado) return toast(`${item.titulo}: ${item.nota}.`, "info", 3000);
  cerrarPaleta();
  setTimeout(() => item.ejecutar(), 200);
}

$("#btnBuscar")?.addEventListener("click", abrirPaleta);
$("#paletaInput")?.addEventListener("input", (e) => filtrarPaleta(e.target.value));
$("#paleta")?.addEventListener("click", (e) => { if (e.target.id === "paleta") cerrarPaleta(); });

// ==========================================================
// 11. ATAJOS Y ACCIONES GLOBALES
// ==========================================================
document.addEventListener("keydown", (e) => {
  const enCampo = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
  const meta = e.ctrlKey || e.metaKey;

  if (meta && e.key.toLowerCase() === "k") {
    e.preventDefault();
    $("#paleta").hidden ? abrirPaleta() : cerrarPaleta();
    return;
  }
  if (meta && e.code === "Space") {
    e.preventDefault();
    alternarVoz();
    return;
  }
  if (e.key === "Escape") {
    if (!$("#paleta").hidden) return cerrarPaleta();
    if (!$("#modal").hidden) return import("./core.js").then((m) => m.cerrarModal()).catch(() => {});
    if (!$("#terminal").hidden) return cerrarTerminal();
    if (consolaAbierta()) return cerrarConsola();
    voz?.detener();
    voz?.detenerEscucha();
    return;
  }
  if (!$("#paleta").hidden) {
    if (e.key === "ArrowDown") { e.preventDefault(); indicePaleta = Math.min(itemsPaleta.length - 1, indicePaleta + 1); pintarPaleta(); }
    if (e.key === "ArrowUp") { e.preventDefault(); indicePaleta = Math.max(0, indicePaleta - 1); pintarPaleta(); }
    if (e.key === "Enter") { e.preventDefault(); ejecutarItemPaleta(indicePaleta); }
    return;
  }
  if (!enCampo && !meta && e.key === "/") {
    e.preventDefault();
    abrirPaleta();
  }
});

$("#btnMenu")?.addEventListener("click", () => {
  document.body.classList.add("menu-abierto");
  $("#velo").hidden = false;
});
$("#btnCerrarMenu")?.addEventListener("click", () => {
  document.body.classList.remove("menu-abierto");
  $("#velo").hidden = true;
});
$("#velo")?.addEventListener("click", () => {
  document.body.classList.remove("menu-abierto");
  $("#velo").hidden = true;
});

// Un botón y no un enlace #vista: el enrutador usa el hash.
$("#saltarContenido")?.addEventListener("click", () => $("#vista")?.focus());

$("#btnTema")?.addEventListener("click", () => {
  const nuevo = document.documentElement.dataset.tema === "noche" ? "amanecer" : "noche";
  aplicarTema(nuevo);
  guardarPref("tema", nuevo);
});

$("#btnAvatar")?.addEventListener("click", () => ir("administracion", "sistema"));
$("#btnPerfil")?.addEventListener("click", () => ir("administracion", "sistema"));

async function alternarPantalla() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch {
    toast("Tu navegador no permite pantalla completa aquí.", "error");
  }
}
$("#btnPantalla")?.addEventListener("click", alternarPantalla);
$("#btnWidget")?.addEventListener("click", () => (consolaAbierta() ? cerrarConsola() : abrirConsola("compacto")));

async function cerrarSesion() {
  if (!(await confirmar("Cerrar sesión", "Tu información queda guardada en esta computadora. Puedes volver a entrar con tu nombre.", "Cerrar sesión"))) return;
  try { await api("/api/auth/logout", { method: "POST" }); } catch {}
  voz?.cerrarSesionVoz();
  eventosIntel?.close();
  eventosIntel = null;
  location.reload();
}

function recordarPausa() {
  if (document.hidden) return;
  if (estado.prefs.notificaciones === false) return;
  toast("Llevas un buen rato. Pausa de 2 minutos: mira lejos, suelta los hombros y respira.", "info", 8000);
}

document.addEventListener("selah:sin-sesion", (evento) => {
  if (!$("#app").hidden) {
    const inactivo = evento.detail?.codigo === "INACTIVO";
    toast(inactivo
      ? "Sesión bloqueada por inactividad. Vuelve a entrar con tu PIN."
      : "Tu sesión expiró. Vuelve a entrar.", "error", 6000);
    setTimeout(() => location.reload(), 1400);
  }
});

// Escuchar el evento de chat de las vistas
document.addEventListener("selah:chat", (e) => {
  abrirTerminal();
  const mensaje = e.detail?.mensaje;
  if (mensaje) enviarMensaje(mensaje);
});

// ==========================================================
// 12. INICIO
// ==========================================================
arrancar();
