// ==========================================================
// js/views/control.js · P2: manos y conectores
//   · Aplicaciones: lista blanqueada + confirmación.
//   · Documentos: .docx / .xlsx / .pptx reales generados en local.
//   · Conectores: Telegram, Gmail y Calendar (tokens en .env).
// ==========================================================
import { $, $$, esc, api, estado, icono, toast, confirmar, modal, cerrarModal } from "../core.js";
const ICONO_APP = { notepad: "doc", calc: "grid", explorer: "database", chrome: "globo", edge: "globo", vscode: "code", pintar: "hoja" };

export async function control(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("escudo", 12)} LISTA BLANQUEADA</span>`);
  if (ctx.tab.id === "documentos") return documentos(root, ctx);
  if (ctx.tab.id === "conectores") return conectores(root, ctx);
  return apps(root, ctx);
}

// ---------- 1. APLICACIONES ----------
async function apps(root, ctx) {
  let lista = [];
  root.innerHTML = `
    <article class="tarjeta mb-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> RESUMEN DEL SISTEMA</h3>
        <button class="btn btn--chico" id="sysConsultar">${icono("pulso", 14)} Consultar ahora</button>
      </header>
      <div class="tarjeta__cuerpo">
        <div id="sysResumen" class="grid-3">
          <div class="dato-linea"><span>CPU</span><b id="sysCpu">—</b></div>
          <div class="dato-linea"><span>RAM</span><b id="sysRam">—</b></div>
          <div class="dato-linea"><span>Almacenamiento</span><b id="sysDisk">—</b></div>
        </div>
        <p class="texto-tenue mt-8" id="sysPerfiles">Perfiles: —</p>
      </div>
    </article>
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ABRIR APLICACIONES</h3><span class="etiqueta-mini">PERMISO LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.8rem">Solo se pueden abrir programas de una lista permitida. Nunca se ejecutan comandos libres. Cada apertura pide confirmación.</p>
          <div class="mt-12" id="appsLista"><p class="texto-tenue">Buscando aplicaciones…</p></div>
        </div>
      </article>
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> SEGURIDAD</h3></header>
        <div class="tarjeta__cuerpo">
          <ol class="pasos">
            <li>La lista sale de rutas fijas del sistema.</li>
            <li>No se acepta texto libre como comando.</li>
            <li>Se audita cada apertura en Seguridad.</li>
            <li>Puedes cerrar la app con Alt + F4 como siempre.</li>
          </ol>
          <div class="alerta mt-12"><span>${icono("escudo", 15)}</span><div>Si no ves un programa, agrégalo a la lista blanca en <b>lib/automation.mjs</b> y reinicia.</div></div>
        </div>
      </article>
    </div>`;

  const consultarSistema = async () => {
    try {
      const d = await api("/api/system/telemetry");
      // Mismo formato para los tres (antes CPU salía con dos decimales y RAM con uno).
      const pct = (v) => typeof v === "number" ? `${Math.round(v)}%` : "No disponible";
      $("#sysCpu", root).textContent = pct(d.cpu?.usoPorcentual);
      $("#sysRam", root).textContent = pct(d.memoria?.usoPorcentual);
      $("#sysDisk", root).textContent = pct(d.almacenamiento?.usoPorcentual);
    } catch (error) {
      $("#sysResumen", root).innerHTML = `<div class="alerta alerta--oro">${esc(error.message)}</div>`;
    }
  };
  $("#sysConsultar", root)?.addEventListener("click", consultarSistema);
  api("/api/system/profiles").then((d) => {
    const n = $("#sysPerfiles", root);
    if (n) n.textContent = `Perfiles: ${(d.perfiles || []).map((p) => p.nombre).join(" · ") || "ninguno"}`;
  }).catch(() => {});
  await consultarSistema();

  try {
    const datos = await api("/api/apps");
    lista = datos.apps || [];
    const caja = $("#appsLista", root);
    caja.innerHTML = lista.length
      ? `<div class="fila">${lista.map((a) => `<button class="btn" data-app="${esc(a.id)}">${icono(ICONO_APP[a.id] || "grid", 15)} ${esc(a.nombre)}</button>`).join("")}</div>`
      : `<p class="texto-tenue">No encontré aplicaciones permitidas en esta computadora.</p>`;
    $$("[data-app]", root).forEach((b) => b.addEventListener("click", async () => {
      const app = lista.find((x) => x.id === b.dataset.app);
      const ok = await confirmar("Abrir aplicación", `¿Quieres abrir ${app?.nombre || "esta aplicación"}?`, "Abrir");
      if (!ok) return;
      try {
        const r = await api("/api/apps/open", { method: "POST", body: { id: b.dataset.app } });
        toast(`${r.nombre} abierta.`, "ok", 3000);
      } catch (error) { toast(error.message, "error"); }
    }));
  } catch (error) {
    $("#appsLista", root).innerHTML = `<div class="alerta alerta--oro">${esc(error.message)}</div>`;
  }
}

// ---------- 2. DOCUMENTOS ----------
async function documentos(root, ctx) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> GENERAR DOCUMENTO</h3><span class="etiqueta-mini">SIN LIBRERÍAS</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="docTitulo">Título</label><input id="docTitulo" maxlength="80" placeholder="Ej. Mi proyecto SELAH"></div>
          <div class="campo mt-8"><label for="docLineas">Contenido (una línea por renglón)</label><textarea id="docLineas" rows="8" placeholder="Objetivo general&#10;Módulos&#10;Conclusión"></textarea></div>
          <div class="campo mt-8">
            <label for="docTipo">Formato</label>
            <select id="docTipo">
              <option value="docx">Word (.docx)</option>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="pptx">PowerPoint (.pptx)</option>
            </select>
          </div>
          <button class="btn btn--oro mt-12" id="docGenerar">${icono("doc", 15)} Crear y descargar</button>
        </div>
      </article>
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> ARCHIVOS REALES</h3><span class="etiqueta-mini">OFFICE</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave">Se generan archivos OOXML válidos que abren en Word, Excel y PowerPoint. Todo ocurre en tu computadora; el archivo no se sube a ningún servicio.</p>
          <ol class="pasos mt-12">
            <li>Escribe el título y el contenido.</li>
            <li>Elige Word, Excel o PowerPoint.</li>
            <li>Descarga y ábrelo en tu office.</li>
          </ol>
          <div class="alerta mt-12"><span>${icono("escudo", 15)}</span><div>Los documentos son básicos (texto y viñetas). Para diseño avanzado, Canva sigue disponible en Conexiones.</div></div>
        </div>
      </article>
    </div>`;

  $("#docGenerar", root)?.addEventListener("click", async (e) => {
    const boton = e.currentTarget;
    const titulo = $("#docTitulo", root)?.value.trim();
    const lineas = ($("#docLineas", root)?.value || "").split("\n").map((l) => l.trim()).filter(Boolean);
    if (!titulo) { toast("Escribe un título.", "error"); return; }
    boton.disabled = true;
    try {
      const datos = await api("/api/documents", {
        method: "POST",
        body: { tipo: $("#docTipo", root).value, titulo, lineas }
      });
      const bin = atob(datos.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: datos.mime }));
      const a = document.createElement("a");
      a.href = url; a.download = datos.nombre; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(`${datos.nombre} descargado.`, "ok", 3500);
    } catch (error) { toast(error.message, "error"); }
    finally { boton.disabled = false; }
  });
}

// ---------- 3. CONECTORES ----------
async function conectores(root, ctx) {
  let estadoConn = {};
  try { estadoConn = await api("/api/connectors/status"); } catch {}

  const chip = (ok) => `<span class="chip ${ok ? "chip--ok" : "chip--alerta"}">${ok ? "LISTO" : "SIN TOKEN"}</span>`;

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> TELEGRAM</h3>${chip(estadoConn.telegram)}</header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">Crea un bot con BotFather, copia el token y ponlo en <b>.env</b> junto al chat id.</p>
          <div class="codigo mt-8">TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=</div>
          <div class="campo mt-12"><label for="tgTexto">Mensaje</label><input id="tgTexto" maxlength="300" placeholder="Aviso desde SELAH"></div>
          <button class="btn btn--oro mt-8" id="tgEnviar">${icono("link", 14)} Enviar por Telegram</button>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> GMAIL</h3>${chip(estadoConn.gmail)}</header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">Requiere un refresh token de Google. Nunca lo escribas aquí: va en <b>.env</b>.</p>
          <div class="codigo mt-8">GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REFRESH_TOKEN=</div>
          <div class="campo mt-12"><label for="gmPara">Para</label><input id="gmPara" type="email" placeholder="persona@correo.com"></div>
          <div class="campo mt-8"><label for="gmAsunto">Asunto</label><input id="gmAsunto" maxlength="120"></div>
          <div class="campo mt-8"><label for="gmCuerpo">Mensaje</label><textarea id="gmCuerpo" rows="4"></textarea></div>
          <button class="btn btn--oro mt-8" id="gmEnviar">${icono("doc", 14)} Enviar correo</button>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> CALENDARIO</h3>${chip(estadoConn.calendario)}</header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="calTitulo">Evento</label><input id="calTitulo" maxlength="120" placeholder="Reunión de proyecto"></div>
          <div class="campo mt-8"><label for="calInicio">Inicio</label><input id="calInicio" type="datetime-local"></div>
          <button class="btn btn--oro mt-8" id="calCrear">${icono("plus", 14)} Crear evento</button>
        </div>
      </article>

      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> PRIVACIDAD</h3><span class="etiqueta-mini">IMPORTANTE</span></header>
        <div class="tarjeta__cuerpo">
          <ol class="pasos">
            <li>Las claves viven solo en .env y nunca llegan al navegador.</li>
            <li>Nada se envía sin que pulses un botón.</li>
            <li>Cada acción se registra en la auditoría.</li>
            <li>Puedes borrar los tokens y reiniciar cuando quieras.</li>
          </ol>
        </div>
      </article>
    </div>`;

  $("#tgEnviar", root)?.addEventListener("click", async () => {
    const texto = $("#tgTexto", root)?.value.trim();
    if (!texto) { toast("Escribe un mensaje.", "error"); return; }
    try {
      await api("/api/connectors/telegram", { method: "POST", body: { texto } });
      toast("Mensaje enviado por Telegram.", "ok", 3000);
    } catch (error) { toast(error.message, "error", 6000); }
  });

  $("#gmEnviar", root)?.addEventListener("click", async () => {
    const cuerpo = {
      para: $("#gmPara", root)?.value.trim(),
      asunto: $("#gmAsunto", root)?.value.trim(),
      cuerpo: $("#gmCuerpo", root)?.value.trim()
    };
    if (!cuerpo.para || !cuerpo.asunto || !cuerpo.cuerpo) { toast("Completa los campos.", "error"); return; }
    try {
      await api("/api/connectors/gmail", { method: "POST", body: cuerpo });
      toast("Correo enviado por Gmail.", "ok", 3000);
    } catch (error) { toast(error.message, "error", 6000); }
  });

  $("#calCrear", root)?.addEventListener("click", async () => {
    const titulo = $("#calTitulo", root)?.value.trim();
    const inicioLocal = $("#calInicio", root)?.value;
    if (!titulo || !inicioLocal) { toast("Completa título e inicio.", "error"); return; }
    try {
      await api("/api/connectors/calendar", { method: "POST", body: { titulo, inicio: new Date(inicioLocal).toISOString() } });
      toast("Evento creado en Calendar.", "ok", 3000);
    } catch (error) { toast(error.message, "error", 6000); }
  });
}
