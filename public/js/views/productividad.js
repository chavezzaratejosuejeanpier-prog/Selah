// ==========================================================
// js/views/productividad.js · Productividad
//   · Metas del día (CRUD + prioridades + fechas)
//   · Documentos: infografías PNG/PDF y accesos a Office/Canva
//   · Reportes: estadísticas y exportación CSV/JSON/PDF
//   · Agenda: calendario, .ics y correo
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, fecha, hora, hoyISO, toast,
  modal, confirmar, descargar, dona, graficoBarras, colorAnimo, vacio, cargando
} from "../core.js";
import { SITIOS_OFICINA, INFOGRAFIA_TEMAS } from "../data.js";

export async function productividad(root, ctx) {
  if (ctx.tab.id === "metas") return metas(root, ctx);
  if (ctx.tab.id === "documentos") return documentos(root, ctx);
  if (ctx.tab.id === "reportes") return reportes(root, ctx);
  return agenda(root, ctx);
}

// ==========================================================
// 1. METAS
// ==========================================================
async function metas(root, ctx) {
  ctx.acciones(`<button class="btn btn--chico" id="metasRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  let tareas = [];
  let filtro = "todas";

  // Lista primero: es lo que se consulta a diario. Crear es una barra de una línea; progreso y análisis van al costado.
  root.innerHTML = `
    <div class="metas-layout">
      <div class="metas-principal">
        <article class="tarjeta meta-nueva">
          <div class="meta-nueva__fila">
            <label class="sr-only" for="metaTitulo">¿Qué vas a lograr?</label>
            <input class="entrada" id="metaTitulo" maxlength="120" placeholder="Nueva meta: ej. terminar el informe de laboratorio">
            <label class="sr-only" for="metaPrioridad">Prioridad</label>
            <select class="entrada" id="metaPrioridad" title="Prioridad"><option value="alta">Alta</option><option value="media" selected>Media</option><option value="baja">Baja</option></select>
            <label class="sr-only" for="metaFecha">Fecha límite</label>
            <input class="entrada" id="metaFecha" type="date" value="${hoyISO()}" title="Fecha límite">
            <button class="btn btn--oro" id="metaCrear">${icono("plus", 15)} Agregar</button>
          </div>
          <p class="meta-nueva__consejo">Si toma más de una tarde, divídela en tres pasos pequeños.</p>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab">
            <h3><span class="led"></span> MIS METAS</h3>
            <div class="segmento" id="metasFiltro">
              <button data-filtro="todas" class="on">Todas</button>
              <button data-filtro="pendientes">Pendientes</button>
              <button data-filtro="hechas">Hechas</button>
            </div>
          </header>
          <div class="tarjeta__cuerpo"><div id="metasLista">${cargando()}</div></div>
        </article>
      </div>

      <aside class="metas-lateral">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> PROGRESO</h3><span class="etiqueta-mini" id="metasContador">0</span></header>
          <div class="tarjeta__cuerpo centro">
            <canvas id="metasDona"></canvas>
            <div class="kpis kpis--3 mt-8">
              <div class="kpi"><b id="metasTotal">0</b><small>Total</small></div>
              <div class="kpi"><b id="metasHechas">0</b><small>Hechas</small></div>
              <div class="kpi"><b id="metasAlta">0</b><small>Alta</small></div>
            </div>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab">
            <h3><span class="led"></span> ANÁLISIS</h3>
            <button class="btn btn--chico" id="prodPriorizar">${icono("spark", 14)} Priorizar</button>
          </header>
          <div class="tarjeta__cuerpo">
            <div class="hud-linea"><span>Tareas creadas</span><b id="prodCreadas">—</b></div>
            <div class="hud-linea"><span>Completadas</span><b id="prodCompletadas">—</b></div>
            <div class="hud-linea"><span>Tiempo registrado</span><b id="prodTiempo">—</b></div>
            <div id="prodSugerencias" class="mt-8"><p class="texto-tenue">Sin sugerencias pendientes.</p></div>
          </div>
        </article>
      </aside>
    </div>
  `;

  const actualizarInteligencia = async () => {
    try {
      const d = await api("/api/productivity/analytics");
      $("#prodCreadas", root).textContent = d.tareasCreadas ?? "—";
      $("#prodCompletadas", root).textContent = d.tareasCompletadas ?? "—";
      $("#prodTiempo", root).textContent = d.duracionRegistradaMs ? `${Math.round(d.duracionRegistradaMs / 60000)} min` : "0 min";
    } catch {}
    try {
      const s = await api("/api/productivity/suggestions");
      const nodo = $("#prodSugerencias", root);
      if (nodo) nodo.innerHTML = (s.sugerencias || []).length
        ? `<ul class="lista lista--plana">${s.sugerencias.map((x) => `<li><b>${esc(x.categoria)}</b>: ${esc(x.mensaje)} <small class="texto-tenue">${esc(x.motivo)}</small></li>`).join("")}</ul>`
        : `<p class="texto-tenue">Sin sugerencias pendientes.</p>`;
    } catch {}
  };
  $("#prodPriorizar", root)?.addEventListener("click", async () => {
    try {
      const d = await api("/api/productivity/priorities");
      const nodo = $("#prodSugerencias", root);
      if (nodo) nodo.innerHTML = (d.prioridades || []).length
        ? `<ul class="lista lista--plana">${d.prioridades.slice(0, 5).map((p) => `<li>${esc(p.titulo)} <small class="texto-tenue">${esc(p.motivos.join(", "))}</small></li>`).join("")}</ul>`
        : `<p class="texto-tenue">No hay tareas pendientes.</p>`;
      toast("Prioridades calculadas con datos reales.", "ok", 3000);
    } catch (error) { toast(error.message, "error"); }
  });
  await actualizarInteligencia();

  async function cargar() {
    try {
      const datos = await api("/api/tasks");
      tareas = datos.tareas || [];
    } catch {
      tareas = [];
    }
    pintar();
  }

  function pintar() {
    const lista = $("#metasLista", root);
    const visibles = tareas.filter((t) =>
      filtro === "todas" ? true : filtro === "hechas" ? t.done : !t.done
    );
    lista.innerHTML = visibles.length
      ? `<ul class="tareas-lista">${visibles.map((t) => `
          <li class="tarea ${t.done ? "hecha" : ""}">
            <input type="checkbox" data-check="${t.id}" ${t.done ? "checked" : ""} aria-label="Completar ${esc(t.title)}">
            <div class="tarea__txt">
              <b>${esc(t.title)}</b>
              <small>${t.due ? `Vence ${fecha(t.due)}` : "Sin fecha"} · ${esc(t.priority)}</small>
            </div>
            <span class="chip chip--${t.priority === "alta" ? "peligro" : t.priority === "media" ? "alerta" : "ok"}">${esc(t.priority)}</span>
            <button class="icono-btn" data-eliminar="${t.id}" aria-label="Eliminar">${icono("trash", 14)}</button>
          </li>`).join("")}</ul>`
      : vacio("check", "Nada por aquí", "Crea una meta o cambia el filtro.");

    const total = tareas.length;
    const hechas = tareas.filter((t) => t.done).length;
    const altas = tareas.filter((t) => !t.done && t.priority === "alta").length;
    $("#metasTotal", root).textContent = total;
    $("#metasHechas", root).textContent = hechas;
    $("#metasAlta", root).textContent = altas;
    $("#metasContador", root).textContent = `${hechas}/${total}`;
    dona($("#metasDona", root), total ? (hechas / total) * 100 : 0, { color: "#86D3A8", etiqueta: "completado", alto: 150 });

    lista.querySelectorAll("[data-check]").forEach((casilla) => {
      casilla.addEventListener("change", async () => {
        await api(`/api/tasks/${casilla.dataset.check}`, { method: "PATCH", body: { done: casilla.checked } }).catch(() => {});
        const t = tareas.find((x) => String(x.id) === casilla.dataset.check);
        if (t) t.done = casilla.checked ? 1 : 0;
        pintar();
        if (casilla.checked) toast("Meta completada.", "ok", 2400);
      });
    });
    lista.querySelectorAll("[data-eliminar]").forEach((boton) => {
      boton.addEventListener("click", async () => {
        if (!(await confirmar("Eliminar meta", "Se borrará de tu lista local.", "Eliminar"))) return;
        await api(`/api/tasks/${boton.dataset.eliminar}`, { method: "DELETE" }).catch(() => {});
        tareas = tareas.filter((t) => String(t.id) !== boton.dataset.eliminar);
        pintar();
      });
    });
  }

  const botonCrear = $("#metaCrear", root);
  $("#metaTitulo", root).addEventListener("keydown", (e) => { if (e.key === "Enter") botonCrear.click(); });
  botonCrear.addEventListener("click", async () => {
    const titulo = $("#metaTitulo", root).value.trim();
    if (!titulo) {
      toast("Escribe tu meta.", "error");
      $("#metaTitulo", root).focus();
      return;
    }
    if (botonCrear.disabled) return;
    botonCrear.disabled = true;   // un doble clic o Enter repetido creaba la meta dos veces
    try {
      const datos = await api("/api/tasks", {
        method: "POST",
        body: { title: titulo, priority: $("#metaPrioridad", root).value, due: $("#metaFecha", root).value || null }
      });
      tareas.unshift({ id: datos.id, title: titulo, done: 0, priority: $("#metaPrioridad", root).value, due: $("#metaFecha", root).value });
      $("#metaTitulo", root).value = "";
      pintar();
      actualizarInteligencia();
      toast("Meta agregada.", "ok");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      botonCrear.disabled = false;
    }
  });

  $$("[data-filtro]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      filtro = boton.dataset.filtro;
      $$("[data-filtro]", root).forEach((b) => b.classList.toggle("on", b === boton));
      pintar();
    });
  });

  $("#metasRefrescar")?.addEventListener("click", () => ir("productividad", "metas"));
  await cargar();
}

// ==========================================================
// 2. DOCUMENTOS / INFOGRAFÍAS
// ==========================================================
async function documentos(root, ctx) {
  let tema = INFOGRAFIA_TEMAS[0];
  let formato = "vertical";

  ctx.acciones(`
    <a class="btn btn--chico" href="https://www.canva.com/" target="_blank" rel="noopener noreferrer">${icono("spark", 14)} Abrir Canva</a>
    <button class="btn btn--chico" id="docImprimir">${icono("doc", 14)} PDF</button>
  `);

  root.innerHTML = `
    <div class="doc-grid">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> DISEÑADOR DE INFOGRAFÍA</h3><span class="etiqueta-mini">PNG / PDF</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="docTitulo">Título</label><input id="docTitulo" maxlength="50" value="SELAH EN ACCIÓN"></div>
          <div class="campo"><label for="docSubtitulo">Subtítulo</label><input id="docSubtitulo" maxlength="70" value="Un centro de mando local para cuidarte y decidir mejor"></div>
          <div class="campo"><label for="docPunto1">Punto 1</label><input id="docPunto1" maxlength="90" value="Núcleo de voz con ElevenLabs y IA local"></div>
          <div class="campo"><label for="docPunto2">Punto 2</label><input id="docPunto2" maxlength="90" value="Bienestar: pulso, ánimo, sueño y pausas guiadas"></div>
          <div class="campo"><label for="docPunto3">Punto 3</label><input id="docPunto3" maxlength="90" value="Riesgo en vivo: lluvia, sismos y mapa minero"></div>

          <div class="campo">
            <label>Tema visual</label>
            <div class="plantillas" id="docTemas">
              ${INFOGRAFIA_TEMAS.map((t) => `
                <button class="plantilla ${t.id === tema.id ? "on" : ""}" data-tema="${t.id}">
                  <i style="background:linear-gradient(135deg,${t.fondo},${t.acento})"></i>
                  <small>${esc(t.nombre)}</small>
                </button>`).join("")}
            </div>
          </div>

          <div class="campo">
            <label>Formato</label>
            <div class="segmento" id="docFormato">
              <button data-formato="vertical" class="on">Vertical 1080×1350</button>
              <button data-formato="cuadrado">Cuadrado 1080</button>
            </div>
          </div>

          <button class="btn btn--oro btn--bloque" id="docGenerar">${icono("spark", 15)} Generar infografía</button>
          <div class="fila mt-8">
            <button class="btn btn--fantasma" id="docDescargar" disabled>${icono("download", 14)} Descargar PNG</button>
            <button class="btn btn--fantasma" id="docImprimir2" disabled>${icono("doc", 14)} Imprimir / PDF</button>
          </div>
          <p class="texto-tenue mt-8">Se dibuja en tu navegador, sin subir datos. El PDF sale del diálogo de impresión (Guardar como PDF).</p>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> VISTA PREVIA</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="lienzo-doc"><canvas id="docCanvas"></canvas></div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> OFICINA Y DISEÑO</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="oficina-grid">
              ${SITIOS_OFICINA.map((s) => `
                <a class="oficina-item" href="${s.url}" target="_blank" rel="noopener noreferrer">
                  <span style="color:${s.color}">${icono(s.icono, 18)}</span>
                  <b>${esc(s.nombre)}</b><small>${esc(s.desc)}</small>
                </a>`).join("")}
            </div>
            <p class="texto-tenue mt-8">Los accesos abren la web oficial. SELAH no guarda tus contraseñas ni inicia sesión por ti.</p>
          </div>
        </article>
      </aside>
    </div>
  `;

  const canvas = $("#docCanvas", root);
  let generado = false;

  function dibujar() {
    const ancho = 1080;
    const alto = formato === "vertical" ? 1350 : 1080;
    canvas.width = ancho;
    canvas.height = alto;
    const g = canvas.getContext("2d");
    const titulo = $("#docTitulo", root).value.trim() || "SELAH";
    const subtitulo = $("#docSubtitulo", root).value.trim();
    const puntos = [$("#docPunto1", root).value, $("#docPunto2", root).value, $("#docPunto3", root).value].filter(Boolean);
    const fechaTexto = new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric" });

    // Fondo
    const grad = g.createLinearGradient(0, 0, ancho, alto);
    grad.addColorStop(0, tema.fondo);
    grad.addColorStop(0.6, tema.fondo);
    grad.addColorStop(1, "#02070C");
    g.fillStyle = grad;
    g.fillRect(0, 0, ancho, alto);

    // Retícula
    g.strokeStyle = `${tema.acento}12`;
    g.lineWidth = 1;
    for (let x = 60; x < ancho; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, alto); g.stroke(); }
    for (let y = 60; y < alto; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(ancho, y); g.stroke(); }

    // Halo
    const halo = g.createRadialGradient(ancho * 0.5, alto * 0.18, 20, ancho * 0.5, alto * 0.18, ancho * 0.72);
    halo.addColorStop(0, `${tema.acento}28`);
    halo.addColorStop(1, `${tema.acento}00`);
    g.fillStyle = halo;
    g.fillRect(0, 0, ancho, alto);

    // Emblema
    g.save();
    g.translate(ancho / 2, 190);
    g.strokeStyle = tema.acento;
    g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 0.55;
    g.beginPath(); g.arc(0, 0, 48, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
    g.beginPath(); g.moveTo(0, -36); g.lineTo(0, 36); g.moveTo(-18, -6); g.lineTo(18, -6); g.stroke();
    g.restore();

    // Título
    g.textAlign = "center";
    g.fillStyle = tema.texto;
    g.font = "600 66px Cinzel, Georgia, serif";
    g.fillText(titulo.slice(0, 22), ancho / 2, 360);
    g.fillStyle = tema.acento;
    g.font = "18px 'Chakra Petch', sans-serif";
    g.fillText("SELAH · CENTRO DE MANDO LOCAL", ancho / 2, 402);

    // Subtítulo
    g.fillStyle = `${tema.texto}CC`;
    g.font = "italic 30px 'Cormorant Garamond', Georgia, serif";
    envolver(g, subtitulo, ancho / 2, 460, ancho - 200, 38);

    // Puntos
    let y = 570;
    puntos.forEach((punto, i) => {
      g.fillStyle = `${tema.acento}14`;
      redondeado(g, 100, y - 42, ancho - 200, 118, 16);
      g.fill();
      g.strokeStyle = `${tema.acento}44`;
      g.lineWidth = 1;
      redondeado(g, 100, y - 42, ancho - 200, 118, 16);
      g.stroke();

      g.textAlign = "left";
      g.fillStyle = tema.acento;
      g.font = "600 22px 'Chakra Petch', sans-serif";
      g.fillText(`0${i + 1}`, 130, y + 2);

      g.fillStyle = tema.texto;
      g.font = "26px Inter, sans-serif";
      envolver(g, punto, 190, y + 2, ancho - 320, 34, "left");
      y += 138;
    });

    // Pie
    g.textAlign = "center";
    g.fillStyle = `${tema.acento}99`;
    g.font = "16px 'Chakra Petch', sans-serif";
    g.fillText(fechaTexto.toUpperCase(), ancho / 2, alto - 90);
    g.fillStyle = `${tema.texto}88`;
    g.font = "15px Inter, sans-serif";
    g.fillText("Hecho con SELAH · datos locales · voz ElevenLabs", ancho / 2, alto - 58);
    g.strokeStyle = `${tema.acento}66`;
    g.beginPath(); g.moveTo(160, alto - 120); g.lineTo(ancho - 160, alto - 120); g.stroke();

    generado = true;
    $("#docDescargar", root).disabled = false;
    $("#docImprimir2", root).disabled = false;
    $("#docImprimir").disabled = false;
  }

  function redondeado(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function envolver(g, texto, x, y, maxAncho, altoLinea, alineacion = "center") {
    if (!texto) return;
    const palabras = String(texto).split(" ");
    let linea = "";
    g.textAlign = alineacion;
    for (const palabra of palabras) {
      const prueba = linea ? `${linea} ${palabra}` : palabra;
      if (g.measureText(prueba).width > maxAncho && linea) {
        const xLinea = alineacion === "center" ? x : x;
        g.fillText(linea, xLinea, y);
        linea = palabra;
        y += altoLinea;
      } else linea = prueba;
    }
    if (linea) g.fillText(linea, x, y);
  }

  $$("[data-tema]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      tema = INFOGRAFIA_TEMAS.find((t) => t.id === boton.dataset.tema) || tema;
      $$("[data-tema]", root).forEach((b) => b.classList.toggle("on", b === boton));
      if (generado) dibujar();
    });
  });
  $$("[data-formato]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      formato = boton.dataset.formato;
      $$("[data-formato]", root).forEach((b) => b.classList.toggle("on", b === boton));
      if (generado) dibujar();
    });
  });

  $("#docGenerar", root).addEventListener("click", async () => {
    await document.fonts.ready.catch(() => {});
    dibujar();
    toast("Infografía generada. Descárgala o imprímela.", "ok");
  });

  $("#docDescargar", root).addEventListener("click", () => {
    canvas.toBlob((blob) => {
      if (blob) descargar(`selah-infografia-${Date.now()}.png`, blob, "image/png");
    }, "image/png");
  });

  const imprimir = () => {
    if (!generado) return toast("Genera la infografía primero.", "error");
    const url = canvas.toDataURL("image/png");
    const ventana = window.open("", "_blank");
    if (!ventana) return toast("Permite ventanas emergentes para imprimir.", "error");
    ventana.document.write(`<!DOCTYPE html><html><head><title>Infografía SELAH</title>
      <style>body{margin:0;display:grid;place-items:center;background:#fff}img{max-width:100%;height:auto}@page{margin:0}</style>
      </head><body><img src="${url}" alt="Infografía SELAH"></body></html>`);
    ventana.document.close();
    ventana.onload = () => ventana.print();
  };
  $("#docImprimir")?.addEventListener("click", imprimir);
  $("#docImprimir2", root).addEventListener("click", imprimir);

  dibujar();
}

// ==========================================================
// 3. REPORTES
// ==========================================================
async function reportes(root, ctx) {
  ctx.acciones(`
    <button class="btn btn--chico" id="repCsv">${icono("download", 14)} CSV ánimo</button>
    <button class="btn btn--chico" id="repJson">${icono("download", 14)} JSON</button>
    <button class="btn btn--chico" id="repImprimir">${icono("doc", 14)} Imprimir</button>
  `);
  root.innerHTML = cargando("Generando tu reporte…");

  const [progreso, animos, tareas, lecturas] = await Promise.all([
    api("/api/progress").catch(() => ({ serie: [], totales: {}, racha: 0 })),
    api("/api/moods").catch(() => ({ animos: [] })),
    api("/api/tasks").catch(() => ({ tareas: [] })),
    api("/api/readings").catch(() => ({ lecturas: [] }))
  ]);

  const t = progreso.totales || {};
  root.innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${progreso.racha || 0}</b><small>Racha</small></div>
      <div class="kpi"><b>${t.metasHechas || 0}</b><small>Metas hechas</small></div>
      <div class="kpi"><b>${t.conversaciones || 0}</b><small>Conversaciones</small></div>
      <div class="kpi"><b>${t.pausas || 0}</b><small>Pausas</small></div>
      <div class="kpi"><b>${t.lecturas || 0}</b><small>Mediciones</small></div>
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta"><header class="tarjeta__cab"><h3><span class="led"></span> ACTIVIDAD SEMANAL</h3></header><div class="tarjeta__cuerpo"><canvas id="repActividad"></canvas></div></article>
      <article class="tarjeta"><header class="tarjeta__cab"><h3><span class="led"></span> ÁNIMO REGISTRADO</h3></header><div class="tarjeta__cuerpo"><canvas id="repAnimo"></canvas></div></article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> DETALLE</h3><span class="etiqueta-mini">${new Date().toLocaleDateString("es-PE")}</span></header>
      <div class="tarjeta__cuerpo">
        <div class="tabla-envoltura">
          <table class="tabla">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Detalle</th><th>Valor</th></tr></thead>
            <tbody>
              ${(animos.animos || []).slice(0, 8).map((a) => `<tr><td>${fecha(a.created_at)}</td><td>Ánimo</td><td>${esc((JSON.parse(a.tags || "[]")).join(", ") || "chequeo")}</td><td class="num">${a.score}/5</td></tr>`).join("")}
              ${(tareas.tareas || []).slice(0, 8).map((x) => `<tr><td>${fecha(x.created_at)}</td><td>Meta</td><td>${esc(x.title)}</td><td>${x.done ? "Hecha" : "Pendiente"}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>
    </article>
  `;

  graficoBarras($("#repActividad", root), (progreso.serie || []).map((d) => ({
    valor: d.hechas,
    etiqueta: new Date(`${d.fecha}T12:00:00`).toLocaleDateString("es-PE", { weekday: "short" }).slice(0, 2),
    color: "#5FD3C4"
  })), { alto: 180 });

  const ultimos = (animos.animos || []).slice(0, 12).reverse();
  graficoBarras($("#repAnimo", root), ultimos.map((a) => ({
    valor: a.score, etiqueta: new Date(a.created_at).toLocaleDateString("es-PE", { day: "2-digit" }), color: colorAnimo(a.score)
  })), { alto: 180 });

  $("#repCsv")?.addEventListener("click", () => window.open("/api/reports/export?formato=csv&tipo=animo", "_blank"));
  $("#repJson")?.addEventListener("click", () => window.open("/api/reports/export?formato=json", "_blank"));
  $("#repImprimir")?.addEventListener("click", () => {
    const cuerpo = `
      <h1>SELAH · Reporte personal</h1>
      <p>${new Date().toLocaleString("es-PE")}</p>
      <h2>Resumen</h2>
      <ul>
        <li>Racha: ${progreso.racha || 0} días</li>
        <li>Metas completadas: ${t.metasHechas || 0} de ${t.metasTotal || 0}</li>
        <li>Conversaciones: ${t.conversaciones || 0}</li>
        <li>Pausas: ${t.pausas || 0}</li>
        <li>Mediciones: ${t.lecturas || 0}</li>
      </ul>
      <h2>Últimos ánimos</h2>
      <ul>${(animos.animos || []).slice(0, 10).map((a) => `<li>${fecha(a.created_at)}: ${a.score}/5 ${a.note ? "· " + esc(a.note) : ""}</li>`).join("")}</ul>
    `;
    imprimirDocumento("Reporte SELAH", cuerpo);
  });
}

function imprimirDocumento(titulo, cuerpo) {
  const ventana = window.open("", "_blank");
  if (!ventana) return toast("Permite ventanas emergentes para imprimir.", "error");
  ventana.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>body{font-family:Georgia,serif;max-width:760px;margin:40px auto;color:#1d2b33;line-height:1.6}h1{font-size:1.6rem;border-bottom:2px solid #c9a86a;padding-bottom:8px}h2{font-size:1.1rem;margin-top:24px}li{margin:4px 0}small{color:#667}</style>
    </head><body><h1>${esc(titulo)}</h1>${cuerpo}</body></html>`);
  ventana.document.close();
  ventana.onload = () => ventana.print();
}

// ==========================================================
// 4. AGENDA
// ==========================================================
async function agenda(root, ctx) {
  ctx.acciones(`
    <button class="btn btn--chico" id="agendaIcs">${icono("download", 14)} Exportar .ics</button>
    <button class="btn btn--chico" id="agendaCorreo">${icono("send", 14)} Correo</button>
  `);
  let tareas = [];
  try {
    tareas = (await api("/api/tasks")).tareas || [];
  } catch {}

  let cursor = new Date();
  let seleccion = hoyISO();

  root.innerHTML = `
    <div class="grid-2 agenda-grid">
      <article class="tarjeta">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> CALENDARIO</h3>
          <div class="fila">
            <button class="icono-btn" id="mesAnterior" aria-label="Mes anterior">‹</button>
            <span id="mesTitulo" class="mini"></span>
            <button class="icono-btn" id="mesSiguiente" aria-label="Mes siguiente">›</button>
          </div>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="calendario" id="calendario"></div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> DÍA SELECCIONADO</h3><span class="etiqueta-mini" id="diaTitulo">—</span></header>
          <div class="tarjeta__cuerpo">
            <div id="diaLista"></div>
            <form class="chat-form mt-12" id="diaForm">
              <input class="entrada" id="diaTexto" placeholder="Nueva meta para este día…" maxlength="120" aria-label="Meta del día">
              <button class="btn btn--oro" type="submit" aria-label="Agregar">${icono("plus", 15)}</button>
            </form>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> CORREO Y CALENDARIO</h3></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.76rem">Exporta tus metas al calendario (.ics) o envía un resumen por correo. No se conecta a tu cuenta: tú confirmas el envío.</p>
            <div class="fila mt-12">
              <button class="btn btn--fantasma" id="agendaIcs2">${icono("download", 14)} Descargar .ics</button>
              <a class="btn btn--fantasma" href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">${icono("globo", 14)} Google Calendar</a>
            </div>
            <label class="enlace mt-12" style="display:inline-block;cursor:pointer">
              Importar .ics
              <input type="file" id="icsFile" accept=".ics,text/calendar" hidden>
            </label>
          </div>
        </article>
      </aside>
    </div>
  `;

  function pintarCalendario() {
    const anio = cursor.getFullYear();
    const mes = cursor.getMonth();
    $("#mesTitulo", root).textContent = cursor.toLocaleDateString("es-PE", { month: "long", year: "numeric" });
    const primero = new Date(anio, mes, 1);
    const inicioSemana = (primero.getDay() + 6) % 7;
    const diasMes = new Date(anio, mes + 1, 0).getDate();
    const celdas = [];
    for (let i = 0; i < inicioSemana; i++) celdas.push(`<span class="dia-vacio"></span>`);
    for (let d = 1; d <= diasMes; d++) {
      const iso = `${anio}-${String(mes + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const delDia = tareas.filter((t) => t.due === iso);
      const hechas = delDia.filter((t) => t.done).length;
      celdas.push(`
        <button class="dia-celda ${iso === seleccion ? "on" : ""} ${iso === hoyISO() ? "hoy" : ""}" data-dia="${iso}">
          <b>${d}</b>
          ${delDia.length ? `<span class="puntos">${delDia.slice(0, 3).map((t) => `<i class="${t.done ? "hecha" : ""}"></i>`).join("")}</span>` : ""}
          ${delDia.length ? `<small>${hechas}/${delDia.length}</small>` : ""}
        </button>`);
    }
    $("#calendario", root).innerHTML = `
      <div class="cal-semana">${["L", "M", "X", "J", "V", "S", "D"].map((d) => `<span>${d}</span>`).join("")}</div>
      <div class="cal-grid">${celdas.join("")}</div>
    `;
    $$("[data-dia]", root).forEach((b) => b.addEventListener("click", () => {
      seleccion = b.dataset.dia;
      pintarCalendario();
      pintarDia();
    }));
  }

  function pintarDia() {
    $("#diaTitulo", root).textContent = new Date(`${seleccion}T12:00:00`).toLocaleDateString("es-PE", { day: "2-digit", month: "long" });
    const delDia = tareas.filter((t) => t.due === seleccion);
    $("#diaLista", root).innerHTML = delDia.length
      ? `<ul class="lista lista--plana">${delDia.map((t) => `<li><span class="punto ${t.done ? "" : "punto--oro"}"></span><span class="crece">${esc(t.title)}</span><b class="texto-tenue">${esc(t.priority)}</b></li>`).join("")}</ul>`
      : `<p class="texto-tenue" style="font-size:.76rem">Sin metas para este día. Agrega una abajo.</p>`;
  }

  $("#mesAnterior", root).addEventListener("click", () => {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
    pintarCalendario();
  });
  $("#mesSiguiente", root).addEventListener("click", () => {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    pintarCalendario();
  });

  $("#diaForm", root).addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("#diaTexto", root);
    const titulo = input.value.trim();
    if (!titulo) return;
    try {
      const datos = await api("/api/tasks", { method: "POST", body: { title: titulo, due: seleccion } });
      tareas.push({ id: datos.id, title: titulo, due: seleccion, done: 0, priority: "media" });
      input.value = "";
      pintarCalendario();
      pintarDia();
      toast("Meta agregada al día.", "ok");
    } catch (error) {
      toast(error.message, "error");
    }
  });

  const exportarIcs = () => {
    const conFecha = tareas.filter((t) => t.due);
    if (!conFecha.length) return toast("No hay metas con fecha para exportar.", "error");
    const lineas = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SELAH//ES", "CALSCALE:GREGORIAN"
    ];
    for (const t of conFecha) {
      const d = t.due.replace(/-/g, "");
      lineas.push(
        "BEGIN:VEVENT",
        `UID:selah-${t.id}@local`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
        `DTSTART;VALUE=DATE:${d}`,
        `SUMMARY:${String(t.title).replace(/[,;]/g, " ")}`,
        `DESCRIPTION:Meta de SELAH (${t.priority})`,
        "END:VEVENT"
      );
    }
    lineas.push("END:VCALENDAR");
    descargar(`selah-agenda-${hoyISO()}.ics`, lineas.join("\r\n"), "text/calendar;charset=utf-8");
  };
  $("#agendaIcs")?.addEventListener("click", exportarIcs);
  $("#agendaIcs2", root).addEventListener("click", exportarIcs);

  $("#agendaCorreo")?.addEventListener("click", () => {
    const pendientes = tareas.filter((t) => !t.done);
    const cuerpo = encodeURIComponent(
      `Hola.\n\nEste es mi resumen de metas en SELAH (${new Date().toLocaleDateString("es-PE")}):\n\n` +
      (pendientes.length ? pendientes.map((t) => `• ${t.title}${t.due ? ` — ${t.due}` : ""}`).join("\n") : "Sin pendientes.") +
      "\n\nEnviado desde mi centro de mando local."
    );
    window.location.href = `mailto:?subject=${encodeURIComponent("Mi resumen SELAH")}&body=${cuerpo}`;
  });

  $("#icsFile", root).addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    const texto = await archivo.text();
    const bloques = texto.split("BEGIN:VEVENT").slice(1);
    let importados = 0;
    for (const bloque of bloques) {
      const titulo = (bloque.match(/SUMMARY:(.*)/) || [])[1]?.trim();
      const fechaIcs = (bloque.match(/DTSTART[^:]*:(\d{8})/) || [])[1];
      if (!titulo || !fechaIcs) continue;
      const iso = `${fechaIcs.slice(0, 4)}-${fechaIcs.slice(4, 6)}-${fechaIcs.slice(6, 8)}`;
      try {
        const datos = await api("/api/tasks", { method: "POST", body: { title: titulo, due: iso } });
        tareas.push({ id: datos.id, title: titulo, due: iso, done: 0, priority: "media" });
        importados++;
      } catch {}
    }
    toast(`${importados} evento(s) importado(s).`, "ok");
    pintarCalendario();
    pintarDia();
  });

  pintarCalendario();
  pintarDia();
}
