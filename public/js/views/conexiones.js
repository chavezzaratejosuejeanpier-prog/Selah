// ==========================================================
// js/views/conexiones.js · Conexiones
//   · Cerebros de IA (Claude, ChatGPT, Copilot, Gemini)
//   · Música (YouTube Music + tono de enfoque local)
//   · Oficina y diseño (Microsoft 365, Canva)
//   · Mensajería (WhatsApp, TikTok) por enlace manual
//   · Desarrollo (Claude Code, VS Code, GitHub)
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, toast, copiar, fecha, cargando, vacio
} from "../core.js";
import { SITIOS_OFICINA, ENLACES_IA, ENLACES_DEV } from "../data.js";

export async function conexiones(root, ctx) {
  if (ctx.tab.id === "ia") return ia(root, ctx);
  if (ctx.tab.id === "musica") return musica(root, ctx);
  if (ctx.tab.id === "oficina") return oficina(root, ctx);
  if (ctx.tab.id === "mensajeria") return mensajeria(root, ctx);
  return desarrollo(root, ctx);
}

// ==========================================================
// 1. PROVEEDORES DE IA
// ==========================================================
async function ia(root, ctx) {
  ctx.acciones(`<button class="btn btn--chico" id="iaRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  root.innerHTML = cargando("Revisando conectores…");

  let conectores = [];
  let salud = null;
  try {
    [conectores, salud] = await Promise.all([
      api("/api/connectors").then((d) => d.conectores),
      api("/api/health").catch(() => null)
    ]);
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    return;
  }

  const cerebros = conectores.filter((c) => c.tipo === "IA");
  const voz = conectores.find((c) => c.id === "elevenlabs");
  let registro = null;
  try {
    registro = await api("/api/connectors/registry");
  } catch {}

  // Con AI_PROVIDER fijado solo responde ese proveedor (si tiene clave) o el núcleo local: lib/providers.mjs.
  const fijado = salud?.ia?.fijado && salud.ia.fijado !== "auto" ? salud.ia.fijado : null;
  const activo = fijado ? (salud?.ia?.claves?.[fijado] ? fijado : "local") : salud?.ia?.proveedor || "local";
  const nombreProv = (p) => ({ local: "Núcleo local", gemini: "Gemini", anthropic: "Anthropic", openai: "OpenAI", github: "GitHub Models" })[p || "local"] || p;
  // Cuatro estados distintos: configurado no significa verificado.
  const regPorId = new Map((registro?.conectores || []).map((r) => [r.id === "github-models" ? "github" : r.id, r]));
  const estadoProv = (c) => {
    const r = regPorId.get(c.id);
    if (r?.estado === "DESHABILITADO" || /deshabilit|apagad/i.test(c.estado || "")) return ["off", "Deshabilitado"];
    if (c.configurado && r?.ultimaValidacion) return ["verificado", "Verificado"];
    if (c.configurado) return ["configurado", "Configurado"];
    return ["sin", "Sin clave"];
  };

  root.innerHTML = `
    <article class="tarjeta mb-16">
      <header class="tarjeta__cab">
        <h3>Centro de conexiones</h3>
        <span class="etiqueta-mini">${registro ? Number(registro.resumen?.total || 0) : "—"} registrados</span>
      </header>
      <div class="tarjeta__cuerpo">
        <div class="grid-3">
          <div class="dato-linea"><span>Configurados</span><b>${registro ? Number(registro.resumen?.configureLas?.length || 0) : "—"}</b></div>
          <div class="dato-linea"><span>Verificados</span><b>${registro ? Number(registro.resumen?.verificadas?.length || 0) : "—"}</b></div>
          <div class="dato-linea"><span>Modo IA</span><b>${esc(({ AUTOMATICO: "Automático" })[estado.prefs.aiMode || "AUTOMATICO"] || estado.prefs.aiMode)}</b></div>
        </div>
        <p class="texto-tenue mt-8">${esc(registro?.resumen?.nota || "Configurado no significa verificado. No se realizan pruebas externas automáticas.")}</p>
      </div>
    </article>
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3>Quién responde</h3><span class="etiqueta-mini">${fijado ? "Fijado" : "Automático"}</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.82rem">${fijado
            ? `Responde <b>${esc(nombreProv(fijado))}</b>. Si no contesta, responde el núcleo local de SELAH; nunca otro proveedor.`
            : "Responde el primer proveedor con clave. Si falla, prueba los otros configurados (nunca OpenAI como respaldo) y al final el núcleo local."}</p>
          <div class="dato-linea mt-12"><span>Proveedor activo</span><b>${esc(nombreProv(activo))}</b></div>
          <div class="dato-linea"><span>Respaldo</span><b>${fijado ? "Solo núcleo local" : "Otros configurados y núcleo local"}</b></div>
          <div class="dato-linea"><span>Modelo</span><b>${esc(salud?.ia?.modelos?.[activo] || "SELAH Core")}</b></div>
          <div class="dato-linea"><span>Voz</span><b>${voz?.configurado ? "ElevenLabs" : "Navegador"}</b></div>
          <div class="alerta alerta--oro mt-12"><span>${icono("candado", 15)}</span><div>Las claves se escriben en <b>.env</b>, no en esta pantalla. SELAH solo muestra si están configuradas; nunca las devuelve al navegador.</div></div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3>Cómo conectar</h3><span class="etiqueta-mini">.env</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.82rem">Las claves van en el archivo <b>.env</b> de la carpeta de SELAH. Después, reinicia SELAH desde la bandeja.</p>
          <details class="plegable">
            <summary>Ver pasos y plantilla</summary>
          <div class="codigo">ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=
GITHUB_TOKEN=
AI_PROVIDER=auto</div>
          <ol class="pasos mt-12">
            <li>Abre la carpeta de SELAH y edita <b>.env</b>.</li>
            <li>Pega solo la clave del proveedor que tengas.</li>
            <li>Reinicia SELAH desde el icono de la bandeja (<b>Reiniciar SELAH</b>).</li>
            <li>Vuelve aquí: el proveedor debe aparecer como <b>Configurado</b>; pulsa <b>Probar</b> para verificarlo.</li>
          </ol>
          <button class="btn btn--fantasma btn--bloque mt-12" id="iaCopiarEnv">${icono("doc", 14)} Copiar plantilla</button>
          </details>
        </div>
      </article>
    </div>

    <div class="conectores-grid mt-16">
      ${cerebros.map((c) => `
        <article class="tarjeta conector">
          <header class="conector__cab">
            <span class="conector__ico">${icono(c.id === "anthropic" ? "cerebro" : c.id === "openai" ? "spark" : c.id === "github" ? "code" : "globo", 20)}</span>
            <div><h4>${esc(c.nombre)}</h4><small>${esc(c.tipo)}</small></div>
            <span class="prov-estado" data-prov="${estadoProv(c)[0]}" data-estado-de="${c.id}">${estadoProv(c)[1]}</span>
          </header>
          <p class="texto-suave" style="font-size:.74rem">${esc(c.nota)}</p>
          <div class="dato-linea"><span>Variable</span><b>${esc(c.variable || "—")}</b></div>
          <div class="dato-linea"><span>Permiso</span><b>${esc(c.permiso)}</b></div>
          <div class="fila mt-8">
            <button class="btn btn--chico" data-test="${c.id}">${icono("refresh", 13)} Probar</button>
            <button class="btn btn--chico" data-importar="${c.id}">${icono("doc", 13)} Importar historial</button>
          </div>
          <div class="resultado-test mt-8" data-resultado="${c.id}"></div>
        </article>`).join("")}
    </div>

    <p class="texto-tenue mt-8 prov-leyenda"><span class="prov-estado" data-prov="disponible">Disponible</span> funciona sin claves (núcleo local) · <span class="prov-estado" data-prov="configurado">Configurado</span> tiene clave, sin probar · <span class="prov-estado" data-prov="verificado">Verificado</span> respondió a una prueba · <span class="prov-estado" data-prov="off">Deshabilitado</span> apagado</p>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3>Importar conversaciones</h3></header>
      <div class="tarjeta__cuerpo">
        <p class="texto-suave" style="font-size:.78rem">Puedes traer un historial exportado de Claude, ChatGPT o Copilot. Se guarda como una nota en <b>Mis conocimientos</b> (no se envía a ningún servidor).</p>
        <div class="fila mt-12">
          <label class="btn btn--fantasma" style="cursor:pointer">
            ${icono("doc", 14)} Elegir archivo .json / .txt
            <input type="file" id="iaArchivo" accept=".json,.txt,.md" hidden>
          </label>
          <span class="texto-tenue" id="iaArchivoNombre">Ningún archivo seleccionado</span>
        </div>
        <p class="texto-tenue mt-8">Formatos: JSON con mensajes (<b>role</b> / <b>content</b>) o texto plano. Nada se ejecuta: solo se lee.</p>
      </div>
    </article>
  `;

  $$("[data-test]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const caja = root.querySelector(`[data-resultado="${boton.dataset.test}"]`);
      caja.innerHTML = `<span class="texto-tenue">Probando…</span>`;
      try {
        const datos = await api(`/api/connectors/${boton.dataset.test}/test`, { method: "POST" });
        const chip = root.querySelector(`[data-estado-de="${boton.dataset.test}"]`);
        if (datos.ok && chip) { chip.dataset.prov = "verificado"; chip.textContent = "Verificado"; }
        caja.innerHTML = `<div class="alerta alerta--${datos.ok ? "ok" : "oro"}"><span>${icono(datos.ok ? "check" : "alerta", 14)}</span><div>${esc(datos.mensaje)}</div></div>`;
      } catch (error) {
        caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
      }
    });
  });

  $$("[data-importar]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      $("#iaArchivo", root).dataset.proveedor = boton.dataset.importar;
      $("#iaArchivo", root).click();
    });
  });

  $("#iaArchivo", root).addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    $("#iaArchivoNombre", root).textContent = archivo.name;
    const texto = await archivo.text();
    let cuerpo = texto;
    try {
      const json = JSON.parse(texto);
      const lista = Array.isArray(json) ? json : json.messages || json.conversation || [];
      if (Array.isArray(lista) && lista.length) {
        cuerpo = lista.map((m) => `${m.role || m.author || "mensaje"}: ${m.content || m.text || ""}`).join("\n\n");
      }
    } catch {}
    const proveedor = e.target.dataset.proveedor || "ia";
    try {
      await api("/api/notes", {
        method: "POST",
        body: {
          title: `Historial importado · ${proveedor} · ${fecha(new Date().toISOString())}`,
          body: cuerpo.slice(0, 8000),
          tags: ["historial", proveedor]
        }
      });
      toast("Historial guardado en Mis conocimientos.", "ok", 5000);
    } catch (error) {
      toast(error.message, "error");
    }
  });

  $("#iaCopiarEnv", root).addEventListener("click", () => {
    copiar("ANTHROPIC_API_KEY=\nOPENAI_API_KEY=\nGEMINI_API_KEY=\nGITHUB_TOKEN=\nAI_PROVIDER=auto");
  });
  $("#iaRefrescar")?.addEventListener("click", () => ir("conexiones", "ia"));
}

// ==========================================================
// 2. MÚSICA
// ==========================================================
async function musica(root, ctx) {
  let audioCtx = null;
  let osc1 = null;
  let osc2 = null;
  let ganancia = null;

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3>YouTube Music</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="musicaBuscar">Buscar música o ambiente</label><input id="musicaBuscar" placeholder="Ej. piano para estudiar, lluvia suave, lo-fi"></div>
          <button class="btn btn--oro btn--bloque" id="musicaAbrir">${icono("music", 15)} Abrir búsqueda en YouTube Music</button>
          <div class="columna mt-12">
            <a class="comando" href="https://music.youtube.com/search?q=estudio+concentracion" target="_blank" rel="noopener noreferrer">${icono("libro", 14)} Concentración</a>
            <a class="comando" href="https://music.youtube.com/search?q=lluvia+relajante" target="_blank" rel="noopener noreferrer">${icono("onda", 14)} Lluvia y calma</a>
            <a class="comando" href="https://music.youtube.com/search?q=piano+suave" target="_blank" rel="noopener noreferrer">${icono("music", 14)} Piano suave</a>
            <a class="comando" href="https://music.youtube.com/search?q=worship+instrumental" target="_blank" rel="noopener noreferrer">${icono("spark", 14)} Worship instrumental</a>
          </div>
          <p class="texto-tenue mt-8">SELAH abre la búsqueda en tu navegador. No descarga audio ni inicia sesión por ti.</p>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3>Tono de enfoque · 432 Hz</h3><span class="etiqueta-mini">Generado aquí</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">Un tono suave generado en tu navegador con Web Audio. Sirve como fondo para respirar o escribir; no es música ni reemplaza un audífono.</p>
          <div class="fila mt-12">
            <button class="btn btn--oro" id="tonoPlay">${icono("play", 15)} Encender</button>
            <button class="btn btn--fantasma" id="tonoStop" disabled>${icono("pause", 15)} Apagar</button>
          </div>
          <div class="campo mt-12">
            <label for="tonoVolumen">Volumen</label>
            <input type="range" id="tonoVolumen" min="0" max="100" value="18" class="rango">
          </div>
          <div class="alerta mt-12"><span>${icono("onda", 15)}</span><div>Si tienes tinnitus, audífonos a volumen alto o sensibilidad al sonido, mejor silencio. El descanso auditivo también es salud.</div></div>
        </div>
      </article>
    </div>
  `;

  $("#musicaAbrir", root).addEventListener("click", () => {
    const q = $("#musicaBuscar", root).value.trim() || "música para estudiar";
    window.open(`https://music.youtube.com/search?q=${encodeURIComponent(q)}`, "_blank", "noopener");
  });
  $("#musicaBuscar", root).addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#musicaAbrir", root).click();
  });

  const encender = () => {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      osc1 = audioCtx.createOscillator();
      osc2 = audioCtx.createOscillator();
      ganancia = audioCtx.createGain();
      osc1.type = "sine";
      osc2.type = "sine";
      osc1.frequency.value = 432;
      osc2.frequency.value = 216;
      ganancia.gain.value = Number($("#tonoVolumen", root).value) / 1000;
      osc1.connect(ganancia);
      osc2.connect(ganancia);
      ganancia.connect(audioCtx.destination);
      osc1.start();
      osc2.start();
      $("#tonoPlay", root).disabled = true;
      $("#tonoStop", root).disabled = false;
      toast("Tono de enfoque encendido.", "ok", 2200);
    } catch (error) {
      toast("Tu navegador no permite generar audio ahora.", "error");
    }
  };
  const apagar = () => {
    try { osc1?.stop(); osc2?.stop(); audioCtx?.close(); } catch {}
    audioCtx = null; osc1 = null; osc2 = null; ganancia = null;
    $("#tonoPlay", root).disabled = false;
    $("#tonoStop", root).disabled = true;
  };
  $("#tonoPlay", root).addEventListener("click", encender);
  $("#tonoStop", root).addEventListener("click", apagar);
  $("#tonoVolumen", root).addEventListener("input", (e) => {
    if (ganancia) ganancia.gain.value = Number(e.target.value) / 1000;
  });
  ctx.alSalir(apagar);
}

// ==========================================================
// 3. OFICINA Y DISEÑO
// ==========================================================
async function oficina(root, ctx) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3>Microsoft 365 y Canva</h3><span class="etiqueta-mini">Acceso web</span></header>
        <div class="tarjeta__cuerpo">
          <div class="oficina-grid">
            ${SITIOS_OFICINA.map((s) => `
              <a class="oficina-item" href="${s.url}" target="_blank" rel="noopener noreferrer">
                <span style="color:${s.color}">${icono(s.icono, 18)}</span>
                <b>${esc(s.nombre)}</b><small>${esc(s.desc)}</small>
              </a>`).join("")}
          </div>
          <div class="alerta alerta--oro mt-12"><span>${icono("candado", 15)}</span><div>Estos enlaces abren la web oficial en tu navegador. SELAH no recibe tus contraseñas ni tokens de Microsoft o Canva.</div></div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3>Lo que sí hace SELAH</h3></header>
        <div class="tarjeta__cuerpo">
          <ul class="lista lista--plana">
            <li>${icono("check", 14)} <span class="crece">Diseñar infografías y afiches PNG/PDF aquí mismo</span></li>
            <li>${icono("check", 14)} <span class="crece">Exportar metas, ánimo y reportes a CSV/JSON</span></li>
            <li>${icono("check", 14)} <span class="crece">Generar archivos .ics para tu calendario</span></li>
            <li>${icono("check", 14)} <span class="crece">Redactar contenido para que lo pegues en Word o Canva</span></li>
          </ul>
          <button class="btn btn--oro btn--bloque mt-12" data-ir="productividad/documentos">${icono("spark", 15)} Abrir diseñador local</button>
          <p class="texto-tenue mt-8">Automatizar Word/Excel por API requiere OAuth y permisos que no se activan sin tu autorización.</p>
        </div>
      </article>
    </div>
  `;
  $$("[data-ir]", root).forEach((b) => b.addEventListener("click", () => {
    const [m, t] = b.dataset.ir.split("/");
    ir(m, t);
  }));
}

// ==========================================================
// 4. MENSAJERÍA
// ==========================================================
async function mensajeria(root, ctx) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3>WhatsApp</h3><span class="etiqueta-mini">Enlace manual</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="waTelefono">Número con código de país</label><input id="waTelefono" placeholder="51 999 999 999" inputmode="tel"></div>
          <div class="campo"><label for="waMensaje">Mensaje</label><textarea id="waMensaje" maxlength="500" placeholder="Hola, te comparto el resumen de mi proyecto…"></textarea></div>
          <button class="btn btn--oro btn--bloque" id="waAbrir">${icono("send", 15)} Abrir en WhatsApp</button>
          <div class="fila mt-8">
            <button class="chip" data-wa="Hola, ¿cómo estás? Quería contarte algo.">Saludo</button>
            <button class="chip" data-wa="Te comparto el avance de mi proyecto SELAH. ¿Lo revisamos hoy?">Proyecto</button>
            <button class="chip" data-wa="¿Nos vemos para estudiar? Llevo mis apuntes.">Estudiar</button>
          </div>
          <p class="texto-tenue mt-8">Se abre wa.me con el mensaje listo. Tú decides enviarlo. SELAH no lee tus chats ni envía nada solo.</p>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3>TikTok y difusión</h3><span class="etiqueta-mini">Creador</span></header>
        <div class="tarjeta__cuerpo">
          <div class="columna">
            <a class="comando" href="https://www.tiktok.com/upload" target="_blank" rel="noopener noreferrer">${icono("spark", 14)} Subir un video a TikTok</a>
            <a class="comando" href="https://www.tiktok.com/creator-center/dashboard" target="_blank" rel="noopener noreferrer">${icono("grid", 14)} Centro de creador</a>
          </div>
          <div class="campo mt-12"><label for="tiktokTema">Tema para tu video</label><input id="tiktokTema" placeholder="Ej. cómo funciona SELAH en 30 segundos"></div>
          <button class="btn btn--fantasma btn--bloque" id="tiktokIdeas">${icono("spark", 14)} Generar guion con SELAH</button>
          <p class="texto-tenue mt-8">No hay automatización de publicación: las reglas de TikTok lo impiden y sería inseguro.</p>
        </div>
      </article>
    </div>
  `;

  $$("[data-wa]", root).forEach((b) => b.addEventListener("click", () => {
    $("#waMensaje", root).value = b.dataset.wa;
  }));

  $("#waAbrir", root).addEventListener("click", () => {
    const tel = $("#waTelefono", root).value.replace(/\D/g, "");
    const texto = $("#waMensaje", root).value.trim();
    if (!tel) return toast("Escribe el número con código de país.", "error");
    window.open(`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
  });

  $("#tiktokIdeas", root).addEventListener("click", () => {
    const tema = $("#tiktokTema", root).value.trim() || "SELAH";
    document.dispatchEvent(new CustomEvent("selah:chat", {
      detail: {
        mensaje: `Crea un guion de 30 segundos para TikTok sobre "${tema}": gancho, 3 escenas con texto en pantalla y cierre con llamada a la acción.`
      }
    }));
  });
}

// ==========================================================
// 5. DESARROLLO
// ==========================================================
async function desarrollo(root, ctx) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3>Herramientas de desarrollo</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="columna">
            ${ENLACES_DEV.map((e) => `<a class="comando" href="${e.url}" target="_blank" rel="noopener noreferrer">${icono("code", 14)} <span><b>${esc(e.nombre)}</b><small style="display:block;color:var(--tenue);font-size:.58rem">${esc(e.desc)}</small></span></a>`).join("")}
            ${ENLACES_IA.map((e) => `<a class="comando" href="${e.url}" target="_blank" rel="noopener noreferrer">${icono(e.icono, 14)} <span><b>${esc(e.nombre)}</b><small style="display:block;color:var(--tenue);font-size:.58rem">${esc(e.desc)}</small></span></a>`).join("")}
          </div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3>Cómo arrancar SELAH</h3></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.8rem">SELAH arranca solo con Windows y queda en la bandeja del sistema, sin ventanas abiertas. Ábrelo en <b>http://127.0.0.1:4173</b>. Para reiniciarlo o detenerlo, usa el icono de la bandeja.</p>
          <div class="codigo mt-12">node --version
# requiere Node 22.5 o superior</div>
          <div class="fila mt-12">
            <button class="btn btn--fantasma" id="devCopiar">${icono("doc", 14)} Copiar comando</button>
            <button class="btn btn--fantasma" id="devImportar">${icono("doc", 14)} Importar historial</button>
          </div>
          <input type="file" id="devArchivo" accept=".json,.txt,.md" hidden>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3>Importar historial de Claude Code / Copilot</h3></header>
      <div class="tarjeta__cuerpo">
        <p class="texto-suave" style="font-size:.78rem">Exporta la conversación desde tu herramienta (JSON o texto) y tráela aquí. Se guarda como nota buscable y SELAH puede usarla como memoria en tus prompts. No se ejecuta código ni se envían archivos.</p>
        <div class="fila mt-12">
          <span class="texto-tenue" id="devArchivoNombre">Ningún archivo seleccionado</span>
        </div>
      </div>
    </article>
  `;

  $("#devCopiar", root).addEventListener("click", () => copiar("node --version"));
  $("#devImportar", root).addEventListener("click", () => $("#devArchivo", root).click());
  $("#devArchivo", root).addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    $("#devArchivoNombre", root).textContent = archivo.name;
    const texto = await archivo.text();
    try {
      await api("/api/notes", {
        method: "POST",
        body: {
          title: `Historial dev · ${archivo.name}`,
          body: texto.slice(0, 8000),
          tags: ["historial", "dev"]
        }
      });
      toast("Historial guardado en Mis conocimientos.", "ok");
    } catch (error) {
      toast(error.message, "error");
    }
  });
}
