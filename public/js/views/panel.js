// ==========================================================
// js/views/panel.js · Panel Principal (centro de mando)
// Resume el estado del núcleo, el día, la biometría y las alertas
// en una sola pantalla. Los datos se cargan en paralelo y la
// interfaz aparece al instante (no bloquea el resto).
// ==========================================================
import { FRASES, MODULOS, COMANDOS_RAPIDOS } from "../data.js";
import {
  $, $$, esc, api, estado, icono, tarjeta, ir, hora, hace, fecha,
  toast, dona, colorAnimo, vacio, saludoHora, corto
} from "../core.js";
import { crearEsfera } from "../sphere.js";

const NOMBRES_PROVEEDOR = {
  anthropic: "Claude", openai: "ChatGPT", gemini: "Gemini", github: "Copilot", local: "Núcleo local"
};

export async function panel(root, ctx) {
  const nombre = (estado.usuario?.nombre || "").split(" ")[0];
  const indiceFrase = Math.floor(Date.now() / 86400000) % FRASES.length;
  const frase = FRASES[indiceFrase];
  const fechaTexto = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
  const esAdmin = estado.usuario?.rol === "admin";

  ctx.acciones("");

  root.innerHTML = `
    <section class="mando">
      <article class="mando-hero">
        <div class="mando-hero__texto">
          <span class="eyebrow">${esc(saludoHora())} · NÚCLEO EN LÍNEA</span>
          <h1>${esc(saludoHora())}, <em>${esc(nombre)}.</em></h1>
          <p class="mando-hero__guia" id="panelGuia">${esc(guiaDelMomento())}</p>
          <div class="mando-hero__acciones">
            <span class="chip chip--cel">${icono("reloj", 12)} ${esc(fechaTexto)}</span>
            <button class="btn btn--chico" id="panelRefrescar">${icono("refresh", 14)} Actualizar</button>
            <button class="btn btn--oro" data-ir="nucleo/conversacion">${icono("micro", 15)} Hablar con SELAH</button>
            <button class="btn" data-ir="feria/crisis">${icono("spark", 15)} Abrir modo feria</button>
            ${esAdmin ? `<button class="btn btn--fantasma" data-ir="administracion/datos">${icono("database", 15)} Base de datos</button>` : ""}
          </div>
          <div class="mando-hero__datos">
            <span><small>Proveedor IA</small><b class="cyan" id="tProviders">Núcleo local</b></span>
            <span><small>Base de datos</small><b id="tDb">SQLite</b></span>
            <span><small>Latencia de voz</small><b class="cyan" id="tLatencia">—</b></span>
            <span><small>Sesión local</small><b id="tSesion">—</b></span>
            <span><small>Canal de entrada</small><b id="tVoz">Voz & texto</b></span>
          </div>
        </div>
        <div class="mando-esfera">
          <div class="mando-esfera__lienzo">
            <div class="mando-esfera__anillos"></div>
            <canvas id="esferaPanel" role="img" aria-label="Esfera holográfica de SELAH que reacciona a la voz"></canvas>
          </div>
          <div class="mando-esfera__estado">
            <b id="panelEstado">EN ESPERA</b>
            <small id="panelRol">Ayuda y guía</small>
          </div>
        </div>
      </article>

      <div class="mando-brief">
        <!-- Prioridades -->
        <article class="mando-bloque mando-bloque--prioridad">
          <div class="mando-bloque__cab">
            <h3>${icono("check", 13)} Prioridades del día</h3>
            <span class="etiqueta-mini">METAS</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <div class="meta-barra">
              <small id="metaResumen">Avance del día</small>
              <div class="barra"><i id="metaBarra"></i></div>
            </div>
            <ul class="metas-lista" id="panelMetas"></ul>
            <form class="meta-form" id="panelMetaForm">
              <input class="entrada" id="panelMetaInput" placeholder="Nueva meta breve…" maxlength="120" aria-label="Nueva meta">
              <button class="btn btn--chico btn--oro" type="submit" aria-label="Agregar meta">${icono("plus", 14)}</button>
            </form>
          </div>
        </article>

        <!-- Actividad -->
        <article class="mando-bloque">
          <div class="mando-bloque__cab">
            <h3>${icono("spark", 13)} Actividad reciente</h3>
            <span class="etiqueta-mini live">LIVE</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <div class="feed" id="panelFeed">
              <div class="feed__item"><span class="feed__punto oro"></span><div class="feed__txt"><div class="feed__meta"><span>Cargando señales…</span><small>ahora</small></div><p>Consultando clima, sismos y avisos.</p></div></div>
            </div>
            <div class="canales" id="panelCanales">
              <span><i class="punto"></i> Clima</span>
              <span><i class="punto"></i> Sismos</span>
              <span><i class="punto"></i> Tsunami</span>
              <span><i class="punto"></i> Mapas</span>
            </div>
            <div class="mando-enlace-pie">
              <button class="enlace" data-ir="administracion/notificaciones">Ver todo ›</button>
            </div>
          </div>
        </article>

        <!-- Próximos eventos -->
        <article class="mando-bloque">
          <div class="mando-bloque__cab">
            <h3>${icono("reloj", 13)} Próximos eventos</h3>
            <span class="etiqueta-mini">AGENDA</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <div class="lista-eventos" id="panelEventos">
              <div class="mando-vacio"><b>Sin eventos</b><p>Los eventos confirmados aparecerán aquí.</p></div>
            </div>
            <p class="mando-nota mt-8">Las fechas propuestas se muestran en ámbar; las confirmadas en oro.</p>
            <div class="mando-enlace-pie">
              <button class="enlace" data-ir="productividad/agenda">Abrir agenda ›</button>
            </div>
          </div>
        </article>
      </div>

      <div class="mando-detalle">
        <!-- Telemetría + monitores -->
        <article class="mando-bloque">
          <div class="mando-bloque__cab">
            <h3>${icono("cerebro", 13)} Telemetría del núcleo</h3>
            <span class="etiqueta-mini">SEC // 01</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <ul class="telemetria">
              <li><span class="t-izq"><span class="t-ico">${icono("cerebro", 13)}</span>Núcleo IA</span><b class="t-val cyan" id="tProviders2">Núcleo local</b></li>
              <li><span class="t-izq"><span class="t-ico">${icono("database", 13)}</span>Base de datos</span><b class="t-val" id="tDb2">SQLite</b></li>
              <li><span class="t-izq"><span class="t-ico">${icono("onda", 13)}</span>Latencia de voz</span><b class="t-val cyan" id="tLatencia2">—</b></li>
              <li><span class="t-izq"><span class="t-ico">${icono("escudo", 13)}</span>Protocolo activo</span><b class="t-val oro">Modo serenidad</b></li>
              <li><span class="t-izq"><span class="t-ico">${icono("musica", 13)}</span>Sesión local</span><b class="t-val cyan" id="tSesion2">—</b></li>
              <li><span class="t-izq"><span class="t-ico">${icono("micro", 13)}</span>Canal de entrada</span><b class="t-val" id="tVoz2">Voz & texto</b></li>
            </ul>
            <div class="fila mt-12">
              <span class="chip chip--ok">${icono("candado", 11)} Local-first</span>
              <span class="chip">Sin nube obligatoria</span>
            </div>
          </div>
        </article>

        <!-- Proveedores -->
        <article class="mando-bloque">
          <div class="mando-bloque__cab">
            <h3>${icono("link", 13)} Proveedores</h3>
            <span class="etiqueta-mini">SECURE</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <div class="proveedores" id="panelProveedores">
              <div class="proveedor"><span class="punto"></span><span class="p-nombre">Base local</span><small>SQLite</small><span class="p-estado">ON</span></div>
            </div>
            <button class="btn btn--fantasma btn--bloque mt-12" data-ir="conexiones/ia">${icono("link", 14)} Administrar conexiones</button>
          </div>
        </article>

        <!-- Monitores + memoria -->
        <article class="mando-bloque">
          <div class="mando-bloque__cab">
            <h3>${icono("pulso", 13)} Monitores</h3>
            <span class="etiqueta-mini" title="Valores que registras tú o estimaciones; no son mediciones clínicas">AUTODECLARADO</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <p class="texto-tenue" id="monitoresOrigen" style="font-size:.7rem;margin:0 0 8px">Sin registros todavía.</p>
            <div class="mando-monitores">
              <div class="mando-monitor">
                <small>Calma</small>
                <div class="barra"><i id="gaugeCalmaBarra"></i></div>
                <b id="gaugeCalmaVal">—</b>
              </div>
              <div class="mando-monitor">
                <small>Energía</small>
                <div class="barra"><i id="gaugeEnergiaBarra"></i></div>
                <b id="gaugeEnergiaVal">—</b>
              </div>
              <div class="mando-monitor">
                <small>Enfoque</small>
                <div class="barra"><i id="gaugeEnfoqueBarra"></i></div>
                <b id="gaugeEnfoqueVal">—</b>
              </div>
            </div>
            <div class="mando-mini mt-12">
              <div><b id="memMensajes">0</b><small>Mensajes</small></div>
              <div><b id="memNotas">0</b><small>Notas</small></div>
              <div><b id="memPausas">0</b><small>Pausas</small></div>
              <div><b id="memLecturas">0</b><small>Lecturas</small></div>
            </div>
            <div class="mando-mini mt-8">
              <div title="Mensajes + notas + pausas + lecturas"><b id="memoriaNodos">0</b><small>Suma de los 4</small></div>
              <div><canvas id="memoriaCanvas" height="44" aria-hidden="true"></canvas></div>
            </div>
            <button class="enlace mt-8" data-ir="bienestar/pulso">Medir con la cámara ›</button>
          </div>
        </article>
      </div>

      <div class="mando-herramientas">
        <article class="mando-bloque">
          <div class="mando-bloque__cab">
            <h3>${icono("grid", 13)} Módulos activos</h3>
            <span class="etiqueta-mini">ATAJOS</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <div class="mando-modulos">
              ${[
                ["acompanamiento", "corazon", "Acompañamiento", "Ánimo y progreso"],
                ["bienestar", "pulso", "Biometría", "Pulso y estrés"],
                ["territorio", "globo", "Territorio", "Clima y sismos"],
                ["aprendizaje", "libro", "Aprendizaje", "Estudio y plagio"],
                ["productividad", "check", "Productividad", "Metas y reportes"],
                ["conexiones", "link", "Conexiones", "IA y herramientas"]
              ].map(([id, ico, titulo, sub]) => {
                const modulo = MODULOS.find((m) => m.id === id);
                return `<button class="modulo-tile" data-ir="${id}/${modulo.tabs[0].id}">
                  ${icono(ico, 16)}<span><b>${titulo}</b><small>${sub}</small></span>
                </button>`;
              }).join("")}
            </div>
          </div>
        </article>

        <article class="mando-bloque">
          <div class="mando-bloque__cab">
            <h3>${icono("spark", 13)} Comandos rápidos</h3>
            <span class="etiqueta-mini">INSTANT</span>
          </div>
          <div class="mando-bloque__cuerpo">
            <div class="comandos">
              ${COMANDOS_RAPIDOS.map((c) => `
                <button class="comando" data-ir="${c.modulo}/${c.tab}">${icono(c.icono, 14)}${esc(c.nombre)}</button>
              `).join("")}
            </div>
          </div>
        </article>
      </div>

      <article class="mando-bloque mando-chat">
        <div class="mando-bloque__cab">
          <h3>${icono("spark", 13)} Conversación</h3>
          <div class="tarjeta__acciones">
            <span class="etiqueta-mini" id="panelProveedorChat">NÚCLEO LOCAL</span>
            <button class="enlace" id="panelAbrirTerminal">Terminal ›</button>
          </div>
        </div>
        <div class="mando-bloque__cuerpo">
          <div class="chat-caja">
            <div class="chat-log js-chat-log" id="chatPanelLog" aria-live="polite"></div>
            <div class="fila mt-8">
              ${["Resume mi día", "¿Cómo está el clima?", "Ayúdame a estudiar"].map((t) =>
                `<button class="chip" data-sugerencia="${esc(t)}">${esc(t)}</button>`).join("")}
            </div>
            <form class="chat-form" id="chatPanelForm">
              <input class="entrada" id="chatPanelTexto" placeholder="Pregunta con parámetros: «explícame…», «organiza…», «clima en…»" autocomplete="off" aria-label="Mensaje">
              <button class="btn btn--oro" type="submit" aria-label="Enviar">${icono("send", 15)}</button>
            </form>
          </div>
        </div>
      </article>
    </section>
  `;

  // ---------- Navegación interna ----------
  $$("[data-ir]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      const [modulo, tab] = boton.dataset.ir.split("/");
      ir(modulo, tab);
    });
  });
  $("#panelRefrescar", root)?.addEventListener("click", () => ir("panel", "resumen"));
  $("#panelAbrirTerminal", root)?.addEventListener("click", () => document.dispatchEvent(new CustomEvent("selah:chat")));

  // ---------- Esfera ----------
  const esfera = crearEsfera($("#esferaPanel", root));
  const alNivel = (e) => esfera.setNivel(Number(e.detail) || 0);
  const alEstadoVoz = (e) => {
    esfera.setHablando(e.detail?.fase === "hablando");
    const nodo = $("#panelEstado", root);
    if (nodo) nodo.textContent = (e.detail?.fase === "hablando" ? "HABLANDO" : e.detail?.fase === "escuchando" ? "ESCUCHANDO" : "EN ESPERA");
  };
  document.addEventListener("selah:nivel", alNivel);
  document.addEventListener("selah:voz-estado", alEstadoVoz);
  ctx.alSalir(() => {
    document.removeEventListener("selah:nivel", alNivel);
    document.removeEventListener("selah:voz-estado", alEstadoVoz);
    esfera.destruir();
  });

  // ---------- Palabra y pausa ----------
  let indice = indiceFrase;
  $("#panelOtra", root)?.addEventListener("click", () => {
    indice = (indice + 1) % FRASES.length;
    const verso = $("#panelVerso", root);
    if (verso) verso.innerHTML = `“${esc(FRASES[indice][1])}”<cite id="panelVersoRef">${esc(FRASES[indice][0])} · paráfrasis</cite>`;
    esfera.pulso();
    estado.vozApi?.hablar(FRASES[indice][1]);
  });
  $("#panelEscuchar", root)?.addEventListener("click", () => {
    estado.vozApi?.hablar($("#panelGuia", root).textContent);
  });
  $("#panelPausa", root)?.addEventListener("click", () => ir("nucleo", "pausa"));

  // ---------- Chat ----------
  const log = $("#chatPanelLog", root);
  const recientes = (estado.historial || []).slice(-8);
  if (recientes.length) {
    log.innerHTML = recientes.map((m) => `
      <div class="msg ${m.role === "user" ? "msg--yo" : ""}">
        <span class="msg__avatar">${m.role === "user" ? "TÚ" : icono("spark", 12)}</span>
        <div class="msg__burbuja">${esc(m.content)}<span class="msg__hora">${hora(m.created_at)}</span></div>
      </div>`).join("");
    log.scrollTop = log.scrollHeight;
  } else {
    log.innerHTML = `<div class="alerta"><span>${icono("spark", 15)}</span><div>Hola, ${esc(nombre)}. Puedo conversar, ordenar tu día o revisar el riesgo de tu zona. ¿Qué necesitas ahora?</div></div>`;
  }

  $("#chatPanelForm", root)?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#chatPanelTexto", root);
    const texto = input.value.trim();
    if (!texto) return;
    input.value = "";
    window.SELAH?.enviarMensaje(texto);
  });
  $$("[data-sugerencia]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      const texto = boton.dataset.sugerencia;
      window.SELAH?.enviarMensaje(texto);
    });
  });

  // ---------- Datos en paralelo ----------
  const [tareas, animos, lecturas, salud, estadoSistema, sismos, clima, progreso, agenda] = await Promise.all([
    api("/api/tasks").catch(() => ({ tareas: [] })),
    api("/api/moods").catch(() => ({ animos: [] })),
    api("/api/readings").catch(() => ({ lecturas: [] })),
    api("/api/health").catch(() => null),
    api("/api/status").catch(() => null),
    api("/api/quakes?min=4.5").catch(() => null),
    api("/api/weather").catch(() => null),
    api("/api/progress").catch(() => null),
    api("/api/productivity/agenda").catch(() => ({ eventos: [] }))
  ]);

  if (!root.isConnected) return;

  // Telemetría (ambas copias: hero y bloque)
  if (salud) {
    const activas = Object.entries(salud.ia?.claves || {}).filter(([, v]) => v).map(([k]) => NOMBRES_PROVEEDOR[k] || k);
    const texto = activas.length ? activas.join(", ") : "Núcleo local";
    $("#tProviders", root).textContent = texto;
    $("#tProviders2", root).textContent = texto;
    $("#tDb", root).textContent = salud.baseDatos?.motor?.includes("SQLite") ? "SQLite conectada" : "Conectada";
    $("#tDb2", root).textContent = "SQLite local";
  }
  const latencia = Number(estado.latenciaVoz) || null;
  if (latencia) {
    $("#tLatencia", root).textContent = `${latencia} ms`;
    $("#tLatencia2", root).textContent = `${latencia} ms`;
  }
  if (estadoSistema?.ok) {
    const sesion = `${estadoSistema.mensajes} mensajes · ${estadoSistema.uptimeSeg}s activo`;
    $("#tSesion", root).textContent = sesion;
    $("#tSesion2", root).textContent = sesion;
    $("#tVoz", root).textContent = estadoSistema.voz === "ElevenLabs" ? "Voz ElevenLabs" : "Voz del navegador";
    $("#tVoz2", root).textContent = estadoSistema.voz === "ElevenLabs" ? "Voz ElevenLabs" : "Voz del navegador";
    $("#tDb", root).textContent = "SQLite local";
    $("#tDb2", root).textContent = "SQLite local";
  }

  // Medidores
  const ultimoAnimo = animos.animos?.[0];
  const ultimaLectura = lecturas.lecturas?.[0];
  const pctCalma = ultimoAnimo ? Math.round(((ultimoAnimo.score - 1) / 4) * 100) : null;
  const pctEnergia = ultimaLectura?.energy ?? ultimoAnimo?.energy ?? null;
  const totalMetas = tareas.tareas?.length || 0;
  const hechas = tareas.tareas?.filter((t) => t.done).length || 0;
  const pctEnfoque = totalMetas ? Math.round((hechas / totalMetas) * 100) : null; // sin metas no hay 0 %, no hay dato
  // Origen y antigüedad de cada valor: son registros guardados, no lecturas en vivo.
  const origenEnergia = ultimaLectura?.energy != null
    ? `Energía: ${ultimaLectura.kind === "camara" ? "estimada por cámara" : "100 − estrés que anotaste"} (${hace(ultimaLectura.created_at)})`
    : ultimoAnimo?.energy != null ? `Energía: la que anotaste (${hace(ultimoAnimo.created_at)})` : "";
  $("#monitoresOrigen", root).textContent = [
    ultimoAnimo ? `Calma: tu último chequeo de ánimo (${hace(ultimoAnimo.created_at)})` : "",
    origenEnergia,
    totalMetas ? `Enfoque: ${hechas} de ${totalMetas} metas hechas` : ""
  ].filter(Boolean).join(" · ") || "Sin registros todavía.";

  const pintarMedidores = () => {
    $("#gaugeCalmaBarra", root).style.width = `${pctCalma ?? 0}%`;
    $("#gaugeEnergiaBarra", root).style.width = `${pctEnergia ?? 0}%`;
    $("#gaugeEnfoqueBarra", root).style.width = `${pctEnfoque ?? 0}%`;
    $("#gaugeCalmaVal", root).textContent = pctCalma !== null ? `${pctCalma}%` : "—";
    $("#gaugeEnergiaVal", root).textContent = pctEnergia !== null ? `${pctEnergia}%` : "—";
    $("#gaugeEnfoqueVal", root).textContent = pctEnfoque !== null ? `${pctEnfoque}%` : "—";
    dona($("#gaugeCalma", root), pctCalma, { color: colorAnimo(ultimoAnimo?.score || 4), etiqueta: "calma", alto: 108 });
    dona($("#gaugeEnergia", root), pctEnergia, { color: "#E7C98F", etiqueta: "energía", alto: 108 });
    dona($("#gaugeEnfoque", root), pctEnfoque, { color: "#8FB6E8", etiqueta: "enfoque", alto: 108 });
  };
  pintarMedidores();
  const alTema = () => pintarMedidores();
  document.addEventListener("selah:tema", alTema);
  ctx.alSalir(() => document.removeEventListener("selah:tema", alTema));

  // Metas
  function pintarTareas() {
    const lista = $("#panelMetas", root);
    const barra = $("#metaBarra", root);
    const resumen = $("#metaResumen", root);
    if (!lista) return;
    const tareasActuales = tareas.tareas || [];
    const completadas = tareasActuales.filter((t) => t.done).length;
    lista.innerHTML = tareasActuales.length
      ? tareasActuales.slice(0, 6).map((t) => `
          <li class="${t.done ? "hecha" : ""}">
            <input type="checkbox" data-tarea="${t.id}" ${t.done ? "checked" : ""} aria-label="Completar ${esc(t.title)}">
            <span class="meta-txt">${esc(t.title)}</span>
            <button class="meta-borrar" data-borrar="${t.id}" aria-label="Borrar">${icono("trash", 12)}</button>
          </li>`).join("")
      : `<li class="texto-tenue" style="border:0">Aún no hay metas. Escribe una abajo.</li>`;
    const pct = tareasActuales.length ? Math.round((completadas / tareasActuales.length) * 100) : 0;
    if (barra) barra.style.width = `${pct}%`;
    if (resumen) resumen.textContent = tareasActuales.length ? `${completadas} de ${tareasActuales.length} completadas` : "Avance del día";

    lista.querySelectorAll("[data-tarea]").forEach((casilla) => {
      casilla.addEventListener("change", async () => {
        const id = Number(casilla.dataset.tarea);
        await api(`/api/tasks/${id}`, { method: "PATCH", body: { done: casilla.checked } }).catch(() => {});
        tareas.tareas = tareas.tareas.map((t) => (t.id === id ? { ...t, done: casilla.checked } : t));
        pintarTareas();
        const pct2 = (tareas.tareas.filter((t) => t.done).length / Math.max(1, tareas.tareas.length)) * 100;
        $("#gaugeEnfoqueBarra", root).style.width = `${pct2}%`;
        $("#gaugeEnfoqueVal", root).textContent = `${Math.round(pct2)}%`;
        if (casilla.checked) toast("Meta completada. Un paso real.", "ok", 2600);
      });
    });
    lista.querySelectorAll("[data-borrar]").forEach((boton) => {
      boton.addEventListener("click", async () => {
        const id = Number(boton.dataset.borrar);
        await api(`/api/tasks/${id}`, { method: "DELETE" }).catch(() => {});
        tareas.tareas = tareas.tareas.filter((t) => t.id !== id);
        pintarTareas();
      });
    });
  }
  pintarTareas();

  $("#panelMetaForm", root)?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("#panelMetaInput", root);
    const titulo = input.value.trim();
    if (!titulo) return;
    input.value = "";
    try {
      const datos = await api("/api/tasks", { method: "POST", body: { title: titulo } });
      tareas.tareas = [{ id: datos.id, title: titulo, done: 0 }, ...(tareas.tareas || [])];
      pintarTareas();
      esfera.pulso();
    } catch (error) {
      toast(error.message, "error");
    }
  });

  // Memoria
  const resumen = estado.resumen || {};
  const pausas = progreso?.totales?.pausas ?? 0;
  $("#memMensajes", root).textContent = resumen.mensajes ?? (estado.historial?.length || 0);
  $("#memNotas", root).textContent = resumen.notas ?? 0;
  $("#memPausas", root).textContent = pausas;
  $("#memLecturas", root).textContent = progreso?.totales?.lecturas ?? lecturas.lecturas?.length ?? 0;
  const nodos = (resumen.mensajes || 0) + (resumen.notas || 0) + pausas + (progreso?.totales?.lecturas || 0);
  $("#memoriaNodos", root).textContent = nodos;
  pintarMemoria($("#memoriaCanvas", root));

  // Proveedores
  const pintarProveedores = () => {
    const caja = $("#panelProveedores", root);
    if (!caja) return;
    const filas = [
      ["Base local", "SQLite", true],
      ["Voz", salud?.voz?.configurada ? "ElevenLabs" : "Navegador", true],
      ["Clima", clima ? "Open-Meteo" : "sin conexión", Boolean(clima)],
      ["Sismos", sismos ? "USGS" : "sin conexión", Boolean(sismos)],
      ["IA", salud?.ia?.proveedor && salud.ia.proveedor !== "local" ? NOMBRES_PROVEEDOR[salud.ia.proveedor] : "núcleo local", true],
      ["Mapa", "OpenStreetMap", true]
    ];
    caja.innerHTML = filas.map(([nombreP, detalle, activo]) => `
      <div class="proveedor">
        <span class="punto ${activo ? "" : "punto--rojo"}"></span>
        <span class="p-nombre">${esc(nombreP)}</span>
        <small>${esc(detalle)}</small>
        <span class="p-estado ${activo ? "" : "off"}">${activo ? "ON" : "OFF"}</span>
      </div>`).join("");
  };
  pintarProveedores();

  // Feed
  const senales = [];
  (estado.avisos || []).filter((a) => !a.read).slice(0, 2).forEach((a) => {
    senales.push({ color: "oro", titulo: a.title, texto: a.body || "", cuando: hace(a.created_at) });
  });

  const sismo = sismos?.sismos?.[0];
  if (sismo) {
    senales.push({
      color: Number(sismo.magnitud) >= 5.5 ? "rojo" : "cyan",
      titulo: `Sismo M${Number(sismo.magnitud).toFixed(1)} · ${sismo.lugar || "sin ubicación"}`,
      texto: `Profundidad ${Math.round(sismo.profundidad || 0)} km · ${sismo.tsunami ? "alerta de tsunami" : "sin alerta de tsunami"}`,
      cuando: hace(sismo.hora)
    });
  }

  if (clima?.porDia?.precipitation_probability_max?.length) {
    const prob = clima.porDia.precipitation_probability_max[0];
    if (prob >= 40) {
      senales.push({
        color: prob >= 70 ? "rojo" : "oro",
        titulo: `Lluvia probable ${prob}%`,
        texto: `${estado.prefs.ciudad || "Tu zona"} · ${Math.round(clima.porDia.temperature_2m_min?.[0] ?? 0)}° a ${Math.round(clima.porDia.temperature_2m_max?.[0] ?? 0)}°`,
        cuando: "hoy"
      });
    } else {
      senales.push({
        color: "cyan",
        titulo: `Cielo estable · ${Math.round(clima.actual?.temperature_2m ?? 0)}°C`,
        texto: `Lluvia ${prob}% · viento ${Math.round(clima.actual?.wind_speed_10m ?? 0)} km/h`,
        cuando: "ahora"
      });
    }
  }

  if (ultimoAnimo) {
    senales.push({
      color: "oro",
      titulo: `Ánimo registrado: ${ultimoAnimo.score}/5`,
      texto: (ultimoAnimo.tags ? JSON.parse(ultimoAnimo.tags || "[]").join(", ") : "") || "Chequeo guardado",
      cuando: hace(ultimoAnimo.created_at)
    });
  }

  const ultimoMensaje = (estado.historial || []).filter((m) => m.role === "user").at(-1);
  if (ultimoMensaje) {
    senales.push({
      color: "cyan",
      titulo: "Última conversación",
      texto: corto(ultimoMensaje.content, 110),
      cuando: hace(ultimoMensaje.created_at)
    });
  }

  senales.push({
    color: "cyan",
    titulo: "Núcleo local protegido",
    texto: "Sesión con cookie HttpOnly · SQLite en tu equipo · sin nube obligatoria.",
    cuando: "ahora"
  });

  const cajaFeed = $("#panelFeed", root);
  if (cajaFeed) {
    cajaFeed.innerHTML = senales.length
      ? senales.slice(0, 5).map((s) => `
          <div class="feed__item">
            <span class="feed__punto ${s.color}"></span>
            <div class="feed__txt">
              <div class="feed__meta"><span>${esc(s.titulo)}</span><small>${esc(s.cuando)}</small></div>
              <p>${esc(s.texto)}</p>
            </div>
          </div>`).join("")
      : `<div class="feed__item"><span class="feed__punto oro"></span><div class="feed__txt"><div class="feed__meta"><span>Todo en calma</span><small>ahora</small></div><p>Sin alertas pendientes. Buen momento para una pausa breve.</p></div></div>`;
  }

  const canales = $("#panelCanales", root);
  if (canales) {
    const estados = [
      ["Clima", Boolean(clima)],
      ["Sismos", Boolean(sismos)],
      ["Tsunami", null],
      ["Mapas", true]
    ];
    canales.innerHTML = estados.map(([nombreCanal, activo]) =>
      `<span><i class="punto ${activo ? "" : "punto--rojo"}"></i> ${nombreCanal}</span>`).join("");
  }

  // Próximos eventos (agenda real)
  const cajaEventos = $("#panelEventos", root);
  if (cajaEventos) {
    const eventos = (agenda?.eventos || []).slice().sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
    const ahora = new Date();
    const proximos = eventos.filter((e) => new Date(String(e.inicio).replace(" ", "T")) >= new Date(ahora.getTime() - 60 * 60 * 1000)).slice(0, 5);
    if (proximos.length) {
      cajaEventos.innerHTML = proximos.map((e) => {
        const inicio = new Date(String(e.inicio).replace(" ", "T"));
        const confirmado = String(e.status || "").toUpperCase() === "ACTIVO";
        const dia = inicio.toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" });
        const horaTxt = inicio.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
        return `
          <div class="evento-fila ${confirmado ? "" : "evento-fila--propuesto"}">
            <span class="evento-fila__hora">${esc(horaTxt)}</span>
            <div class="evento-fila__txt">
              <b>${esc(e.titulo || "Evento")}</b>
              <small>${esc(e.descripcion || (confirmado ? "Confirmado" : "Propuesto"))}</small>
            </div>
            <span class="evento-fila__dia">${esc(dia)}</span>
          </div>`;
      }).join("");
    } else {
      cajaEventos.innerHTML = `<div class="mando-vacio"><b>Sin eventos</b><p>Los eventos confirmados aparecerán aquí.</p></div>`;
    }
  }

  if (progreso?.totales) {
    $("#panelRol", root).textContent = progreso.racha > 0 ? `Racha de ${progreso.racha} día${progreso.racha === 1 ? "" : "s"}` : "Ayuda y guía";
  }
  $("#panelEstado", root).textContent = (document.body.dataset.estado || "idle").toUpperCase().replace("_", " ");
}

function guiaDelMomento() {
  const h = new Date().getHours();
  if (h < 12) return "Elige una sola cosa importante y empieza por 15 minutos. El resto puede esperar.";
  if (h < 19) return "Baja el ritmo un momento: revisa qué falta y qué puede esperar hasta mañana.";
  return "Cierra el día con una pausa. Mañana será otro comienzo; no necesitas terminarlo todo hoy.";
}

function pintarMemoria(canvas) {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const caja = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(120, caja.width || 200);
  const h = 44;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = "100%";
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const puntos = [];
  for (let i = 0; i < 22; i++) {
    puntos.push({
      x: 12 + ((i * 53) % (w - 24)),
      y: 8 + ((i * 37 + i * i * 3) % (h - 16)),
      r: 1 + (i % 3) * 0.7
    });
  }
  ctx.strokeStyle = "rgba(95,211,196,0.2)";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < puntos.length; i++) {
    for (let j = i + 1; j < puntos.length; j++) {
      const dx = puntos[i].x - puntos[j].x;
      const dy = puntos[i].y - puntos[j].y;
      if (dx * dx + dy * dy < 1600) {
        ctx.beginPath(); ctx.moveTo(puntos[i].x, puntos[i].y); ctx.lineTo(puntos[j].x, puntos[j].y); ctx.stroke();
      }
    }
  }
  puntos.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = i % 4 === 0 ? "#E7C98F" : "#5FD3C4";
    ctx.globalAlpha = 0.75;
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}