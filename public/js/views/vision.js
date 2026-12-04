// ==========================================================
// js/views/vision.js · Vision Engine (cámara, pantalla, imagen)
// Captura solo bajo demanda; el frame se muestra antes de enviarse.
// ==========================================================
import { $, esc, api, estado, icono, toast } from "../core.js";
import { badgeFuente } from "../fuentes.js";
import { crearCameraManager } from "../vision/camera.js";
import { crearScreenManager } from "../vision/screen.js";
import { validarCaptura, capturarDeVideo } from "../vision/capture.js";
import { crearGestorSesionesVisuales } from "../vision/session.js";
import { estadoHUD, textoPrivacidad } from "../vision/hud.js";
import { consultarPermisos, capacidadesMedia } from "../vision/permissions.js";
import { crearDiagnosticoVision } from "../vision/diagnostics.js";

const MODOS = ["general", "objetos", "documentos", "codigo", "graficos", "interfaz", "academico", "personalizado"];

export async function vision(root, ctx) {
  const esPantalla = ctx.tab.id === "pantalla";
  ctx.acciones(`<span class="chip chip--cel">${icono("escudo", 12)} SOLO BAJO DEMANDA</span> ${badgeFuente("vision")}`);
  root.innerHTML = plantilla(esPantalla);

  const diagnostico = crearDiagnosticoVision();
  const sesiones = crearGestorSesionesVisuales();
  const permisos = await consultarPermisos();
  const capacidades = capacidadesMedia();
  const camara = crearCameraManager({
    alEstado: (e) => actualizarEstado(root, e.estado, esPantalla)
  });
  const pantalla = crearScreenManager({
    alEstado: (e) => actualizarEstado(root, e.estado, esPantalla)
  });

  const video = $("#visorVideo", root);
  const botonActivar = $("#visorActivar", root);
  const botonCapturar = $("#visorCapturar", root);
  const botonDetener = $("#visorDetener", root);
  const estadoTexto = $("#visorEstado", root);
  let capturaActual = null;
  let sesionActual = null;
  let proveedor = { id: "gemini", disponible: false };

  try {
    proveedor = await api("/api/vision/status");
  } catch {}

  const pintarHUD = () => {
    const datos = estadoHUD({
      sesion: sesionActual, captura: capturaActual,
      proveedor: { id: proveedor.proveedorGemini ? "gemini" : "no-configurado", disponible: Boolean(proveedor.proveedorGemini) },
      estado: camara.activo || pantalla.activo ? (esPantalla ? "COMPARTIENDO" : "ACTIVA") : "IDLE",
      permisos
    });
    const nodo = $("#visorHud", root);
    if (nodo) nodo.innerHTML = `
      <div class="dato-linea"><span>Fuente</span><b>${esc(legible(datos.fuente))}</b></div>
      <div class="dato-linea"><span>Resolución real</span><b>${esc(datos.resolucion || "—")}</b></div>
      <div class="dato-linea"><span>Tamaño del frame</span><b>${datos.bytes ? `${datos.bytes} bytes` : "—"}</b></div>
      <div class="dato-linea"><span>Proveedor</span><b>${datos.disponible ? `${esc(legible(datos.proveedor))} · configurado` : "Sin configurar"}</b></div>
      <div class="dato-linea"><span>Sesión visual</span><b>${esc(datos.sesionId || "—")}</b></div>
      <div class="dato-linea"><span>Permiso de cámara</span><b class="permiso permiso--${esc(datos.camara)}">${esc(PERMISO[datos.camara] || legible(datos.camara))}</b></div>
      <div class="dato-linea"><span>Permiso de pantalla</span><b class="permiso permiso--${esc(datos.pantalla)}">${esc(PERMISO[datos.pantalla] || legible(datos.pantalla))}</b></div>`;
  };

  const detener = () => {
    camara.detener();
    pantalla.detener();
    sesionActual = null;
    estadoTexto.textContent = esPantalla ? "Pantalla sin compartir" : "Cámara apagada";
    botonCapturar.disabled = true;
    botonDetener.disabled = true;
    botonActivar.textContent = esPantalla ? "Compartir pantalla" : "Activar cámara";
    if (video) video.srcObject = null;
    pintarHUD();
  };

  ctx.alSalir(() => {
    window.removeEventListener("selah:vision-fin", detener); // si nunca llegó, no se acumula en cada visita
    detener();
    sesiones.cerrarUsuario(estado.usuario?.id || "anonymo");
  });
  window.addEventListener("selah:vision-fin", detener, { once: true });

  botonActivar.addEventListener("click", async () => {
    detener();
    const fuente = esPantalla ? await pantalla.activar() : await camara.activar({
      deviceId: $("#visorDispositivo", root)?.value || null
    });
    if (!fuente.ok) {
      toast(`No se pudo activar: ${fuente.motivo}`, "error", 6000);
      estadoTexto.textContent = esPantalla ? "Permiso denegado" : "Cámara denegada";
      return;
    }
    if (video) {
      video.srcObject = fuente.stream;
      await video.play();
    }
    estadoTexto.textContent = esPantalla ? "Pantalla compartida" : "Cámara activa";
    botonCapturar.disabled = false;
    botonDetener.disabled = false;
    botonActivar.textContent = esPantalla ? "Compartiendo" : "Cámara activa";
    sesionActual = sesiones.crear({
      userId: estado.usuario?.id || "anonymo",
      tipo: esPantalla ? "pantalla" : "camara",
      ancho: fuente.ancho, alto: fuente.alto,
      modo: $("#visorModo", root)?.value || "general"
    });
    pintarHUD();
  });

  botonDetener.addEventListener("click", detener);

  $("#visorModo", root)?.addEventListener("change", (e) => {
    if (sesionActual) sesionActual.modo = e.target.value;
  });

  $("#visorArchivo", root)?.addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(archivo.type)) {
      toast("Formato no permitido. Usa PNG, JPEG o WebP.", "error");
      return;
    }
    if (archivo.size > 4_000_000) {
      toast("La imagen supera el límite de 4 MB.", "error");
      return;
    }
    const dataUrl = await new Promise((resolver) => {
      const lector = new FileReader();
      lector.onload = () => resolver(String(lector.result));
      lector.onerror = () => resolver(null);
      lector.readAsDataURL(archivo);
    });
    const validacion = validarCaptura(dataUrl);
    diagnostico.captura(validacion.ok);
    if (!validacion.ok) { toast(validacion.motivo, "error"); return; }
    capturaActual = {
      dataUrl, mime: validacion.mime, bytes: validacion.bytes,
      ancho: null, alto: null
    };
    sesionActual = sesiones.crear({ userId: estado.usuario?.id || "anonymo", tipo: "archivo", modo: $("#visorModo", root)?.value || "general" });
    const vista = $("#visorImagen", root);
    if (vista) { vista.src = dataUrl; vista.hidden = false; }
    $("#visorCapturar", root).disabled = false;
    estadoTexto.textContent = "Imagen lista para revisar";
    pintarHUD();
  });

  botonCapturar.addEventListener("click", async () => {
    if (!video?.videoWidth && !capturaActual) {
      toast("Activa la cámara, comparte la pantalla o selecciona una imagen.", "error");
      return;
    }
    if (!capturaActual) {
      const captura = capturarDeVideo(video, { maxAncho: 900, calidad: 0.72 });
      diagnostico.captura(captura.ok);
      if (!captura.ok) { toast(captura.motivo, "error"); return; }
      const validacion = validarCaptura(captura.dataUrl);
      if (!validacion.ok) { toast(validacion.motivo, "error"); return; }
      capturaActual = { ...captura, mime: validacion.mime, bytes: validacion.bytes };
      const vista = $("#visorImagen", root);
      if (vista) { vista.src = captura.dataUrl; vista.hidden = false; }
    }
    const titulo = $("#visorTitulo", root);
    const texto = $("#visorTexto", root);
    titulo.textContent = "Revisa la imagen antes de enviarla";
    texto.textContent = textoPrivacidad(sesionActual?.tipo || "camara");
    marcarFase(root, "captura");
    $("#visorConfirmar", root).hidden = false;
    pintarHUD();
  });

  $("#visorConfirmar", root)?.addEventListener("click", async () => {
    if (!capturaActual || !sesionActual) return;
    const inicio = performance.now();
    $("#visorConfirmar", root).hidden = true;
    tituloTexto(root, "Analizando…", "Enviando un único frame al proveedor configurado.", "proceso");
    botonCapturar.disabled = true;
    try {
      const pregunta = $("#visorPregunta", root)?.value.trim() || "";
      sesiones.agregarPregunta(sesionActual.id, estado.usuario?.id, pregunta);
      const datos = await api("/api/vision", {
        method: "POST",
        body: {
          imagen: capturaActual.dataUrl,
          mime: capturaActual.mime,
          ancho: capturaActual.ancho,
          alto: capturaActual.alto,
          pregunta,
          modo: $("#visorModo", root)?.value || "general",
          sesionId: sesionActual.id
        }
      });
      diagnostico.analisisTerminado(performance.now() - inicio);
      sesiones.agregarResultado(sesionActual.id, estado.usuario?.id, datos);
      const advertencias = (datos.advertencias || []).join(" ");
      tituloTexto(root, `Visión · ${datos.proveedor || "gemini"}`, `${datos.texto || datos.error || "Sin resultado"}${advertencias ? ` ${advertencias}` : ""}`, datos.texto ? "resultado" : "error");
      if (datos.ok && estado.prefs.leerRespuestas !== false) estado.vozApi?.hablar(datos.texto);
    } catch (error) {
      diagnostico.error(error.message);
      tituloTexto(root, "No se pudo analizar", error.message, "error");
      toast(error.message, "error", 6000);
    } finally {
      botonCapturar.disabled = false;
    }
  });

  $("#visorLeer", root)?.addEventListener("click", () => {
    estado.vozApi?.hablar($("#visorTexto", root)?.textContent || "");
  });
  $("#visorCopiar", root)?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("#visorTexto", root)?.textContent || "");
      toast("Copiado.", "ok", 2000);
    } catch { toast("No se pudo copiar.", "error"); }
  });

  if (!capacidades.camara && !esPantalla) {
    estadoTexto.textContent = "Cámara no disponible: puedes subir una imagen";
  }
  const sel = $("#visorDispositivo", root);
  if (sel) {
    const dispositivos = await camara.listarDispositivos();
    sel.innerHTML = `<option value="">Cámara predeterminada</option>` +
      dispositivos.map((d) => `<option value="${esc(d.deviceId)}">${esc(d.label)}</option>`).join("");
  }
  pintarHUD();
}

function tituloTexto(root, titulo, texto, fase) {
  const t = $("#visorTitulo", root);
  const x = $("#visorTexto", root);
  if (t) t.textContent = titulo;
  if (x) x.textContent = texto;
  if (fase) marcarFase(root, fase);
}

// Captura, proceso, resultado y error se distinguen por color y etiqueta; leer/copiar solo con un resultado.
const FASES = { espera: "En espera", captura: "Captura lista · sin enviar", proceso: "Procesando", resultado: "Resultado", error: "Error" };
function marcarFase(root, fase) {
  const caja = $("#visorCaja", root);
  if (caja) caja.dataset.fase = fase;
  const etiqueta = $("#visorFase", root);
  if (etiqueta) etiqueta.textContent = FASES[fase] || "";
  const acciones = $("#visorAccionesTexto", root);
  if (acciones) acciones.hidden = fase !== "resultado";
}

const PERMISO = { granted: "Permitido", prompt: "Se pedirá al activar", denied: "Bloqueado en el navegador", unsupported: "No disponible", DESCONOCIDO: "Sin consultar", NO_CONSULTABLE: "Se pedirá al compartir" };
const legible = (valor = "") => { const t = String(valor || "—").replaceAll("-", " "); return t.charAt(0).toUpperCase() + t.slice(1); };

function actualizarEstado(root, estadoTextoHUD, esPantalla) {
  const nodo = $("#visorEstado", root);
  if (nodo && estadoTextoHUD) nodo.textContent = `${esPantalla ? "Pantalla" : "Cámara"}: ${estadoTextoHUD}`;
}

function plantilla(esPantalla) {
  return `
    <div class="vision-layout">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> ${esPantalla ? "VER PANTALLA" : "MODO VISIÓN"}</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="visor">
            <video id="visorVideo" playsinline muted aria-label="Vista previa"></video>
            <img id="visorImagen" hidden alt="Frame que se enviará al proveedor" style="max-width:100%;max-height:320px;object-fit:contain">
            <div class="visor__marco" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <span class="visor__estado" id="visorEstado">${esPantalla ? "Pantalla sin compartir" : "Cámara apagada"}</span>
          </div>
          <div class="fila mt-12">
            <button class="btn btn--oro" id="visorActivar">${icono(esPantalla ? "mapa" : "camera", 15)} ${esPantalla ? "Compartir pantalla" : "Activar cámara"}</button>
            <button class="btn" id="visorCapturar" disabled>${icono("spark", 15)} Preparar captura</button>
            <button class="btn btn--fantasma" id="visorDetener" disabled>${icono("close", 14)} Detener</button>
          </div>
          ${esPantalla ? "" : `<div class="campo mt-12"><label for="visorDispositivo">Dispositivo de cámara</label><select id="visorDispositivo"></select></div>`}
          <div class="campo mt-12"><label for="visorArchivo">O sube una imagen (PNG, JPEG, WebP · máx. 4 MB)</label><input type="file" id="visorArchivo" accept="image/png,image/jpeg,image/webp"></div>
        </div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ANÁLISIS VISUAL</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="visorModo">Modo de análisis</label>
            <select id="visorModo">${MODOS.map((m) => `<option value="${m}">${m}</option>`).join("")}</select>
          </div>
          <div class="campo mt-8"><label for="visorPregunta">Pregunta (opcional)</label><input id="visorPregunta" maxlength="500" placeholder="Ej. ¿Qué error aparece en pantalla?"></div>
          <button class="btn btn--oro btn--bloque mt-8" id="visorConfirmar" hidden>${icono("send", 15)} Enviar frame y analizar</button>
          <div class="alerta mt-12" id="visorCaja" data-fase="espera"><span>${icono("escudo", 16)}</span><div>
            <small class="visor__fase" id="visorFase">En espera</small>
            <b id="visorTitulo">Esperando imagen</b>
            <p class="texto-suave mt-8" id="visorTexto">Activa una fuente, revisa el frame y pulsa «Preparar captura». Nada se envía sin tu confirmación.</p>
            <div class="fila mt-8" id="visorAccionesTexto" hidden>
              <button class="btn btn--chico" id="visorLeer">${icono("onda", 13)} Leer</button>
              <button class="btn btn--chico btn--fantasma" id="visorCopiar">${icono("doc", 13)} Copiar</button>
            </div>
          </div></div>
          <small class="visor__fase" style="margin-top:16px">Estado del dispositivo</small>
          <div class="visor__hud mt-8" id="visorHud"></div>
          <p class="texto-tenue mt-8">No se guardan imágenes, no se usa reconocimiento facial y el contenido visible no puede autorizar acciones.</p>
        </div>
      </article>
    </div>`;
}
