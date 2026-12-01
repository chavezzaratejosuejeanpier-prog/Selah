// ==========================================================
// js/views/acompanamiento.js
//   · Chequeo de ánimo (registro + historia + orientación)
//   · Mi progreso (racha, series, logros)
//   · Mis conocimientos (notas buscables)
//   · Rutinas por nivel académico
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, hora, fecha, hace, toast,
  modal, confirmar, graficoLinea, graficoBarras, dona, colorAnimo, vacio, cargando
} from "../core.js";
import { ETIQUETAS_ANIMO, PLANTILLAS_RUTINA } from "../data.js";

export async function acompanamiento(root, ctx) {
  if (ctx.tab.id === "animo") return animo(root, ctx);
  if (ctx.tab.id === "progreso") return progreso(root, ctx);
  if (ctx.tab.id === "conocimientos") return conocimientos(root, ctx);
  return rutinas(root, ctx);
}

// ==========================================================
// 1. CHEQUEO DE ÁNIMO
// ==========================================================
const NIVELES = [
  { valor: 1, nombre: "Muy bajo", nota: "Hoy pesa. No tienes que poder con todo." },
  { valor: 2, nombre: "Bajo", nota: "Algo te está costando. Bajemos la exigencia." },
  { valor: 3, nombre: "Neutral", nota: "Un día plano. Una tarea corta puede moverlo." },
  { valor: 4, nombre: "Bien", nota: "Hay espacio para avanzar sin prisa." },
  { valor: 5, nombre: "Muy bien", nota: "Aprovecha esta energía para lo importante." }
];

async function animo(root, ctx) {
  let seleccion = 0;
  let energia = 65;
  const etiquetas = new Set();

  ctx.acciones(`<button class="btn btn--chico" id="animoHistorialBtn">${icono("reloj", 14)} Historial completo</button>`);

  root.innerHTML = `
    <div class="grid-2 animo-grid">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> ¿CÓMO ESTÁS HOY?</h3><span class="etiqueta-mini">1 DE 3</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.8rem">No es un diagnóstico: es una foto honesta para saber qué necesitas. Elige sin pensarlo demasiado.</p>
          <div class="animo-opciones" role="group" aria-label="Nivel de ánimo">
            ${NIVELES.map((n, i) => `
              <button class="animo-opcion" data-animo="${n.valor}" aria-pressed="false">
                <b>${n.valor}</b>
                <span>${esc(n.nombre)}</span>
              </button>`).join("")}
          </div>

          <div class="campo mt-16">
            <label for="animoEnergia">Energía física <output id="animoEnergiaOut">${energia}%</output></label>
            <input type="range" id="animoEnergia" min="0" max="100" step="5" value="${energia}" class="rango">
          </div>

          <div class="campo">
            <label>¿Qué hay detrás?</label>
            <div class="etiquetas" id="animoEtiquetas">
              ${ETIQUETAS_ANIMO.map((t) => `<button type="button" class="chip" data-etiqueta="${t}" aria-pressed="false">${esc(t)}</button>`).join("")}
            </div>
          </div>

          <div class="campo">
            <label for="animoNota">Nota breve (opcional)</label>
            <textarea id="animoNota" maxlength="500" placeholder="¿Qué pasó? ¿Qué necesitas ahora?"></textarea>
          </div>

          <button class="btn btn--oro btn--bloque" id="animoGuardar" disabled>${icono("check", 15)} Guardar chequeo</button>
          <p class="texto-tenue mt-8">Se guarda en selah.db, en tu computadora. Puedes borrarlo desde Privacidad.</p>

          <div id="animoRecomendacion" class="mt-16"></div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> ÚLTIMOS 14 DÍAS</h3><span class="etiqueta-mini">ÁNIMO</span></header>
          <div class="tarjeta__cuerpo">
            <canvas id="animoGrafico"></canvas>
            <div class="kpis mt-12">
              <div class="kpi"><b id="animoPromedio">—</b><small>Promedio</small></div>
              <div class="kpi"><b id="animoRacha">0</b><small>Días seguidos</small></div>
              <div class="kpi"><b id="animoTotal">0</b><small>Registros</small></div>
            </div>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> ORIENTACIÓN</h3></header>
          <div class="tarjeta__cuerpo" id="animoConsejo">
            <div class="alerta">
              <span>${icono("corazon", 15)}</span>
              <div>Si el malestar es intenso o dura semanas, hablar con un profesional no es exagerar: es cuidarte. SELAH no reemplaza esa ayuda.</div>
            </div>
          </div>
        </article>
      </aside>
    </div>
  `;

  const botonGuardar = $("#animoGuardar", root);
  const recomendacion = $("#animoRecomendacion", root);

  $$("[data-animo]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      seleccion = Number(boton.dataset.animo);
      $$("[data-animo]", root).forEach((b) => {
        b.classList.toggle("on", Number(b.dataset.animo) === seleccion);
        b.setAttribute("aria-pressed", String(Number(b.dataset.animo) === seleccion));
      });
      botonGuardar.disabled = false;
      const nivel = NIVELES[seleccion - 1];
      recomendacion.innerHTML = `<div class="alerta alerta--oro"><span>${icono("spark", 15)}</span><div><b>${esc(nivel.nombre)}.</b> ${esc(nivel.nota)}</div></div>`;
    });
  });

  $("#animoEnergia", root).addEventListener("input", (e) => {
    energia = Number(e.target.value);
    $("#animoEnergiaOut", root).textContent = `${energia}%`;
  });

  $$("[data-etiqueta]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      const valor = boton.dataset.etiqueta;
      if (etiquetas.has(valor)) etiquetas.delete(valor);
      else etiquetas.add(valor);
      boton.classList.toggle("on", etiquetas.has(valor));
      boton.setAttribute("aria-pressed", String(etiquetas.has(valor)));
    });
  });

  botonGuardar.addEventListener("click", async () => {
    if (!seleccion) return;
    botonGuardar.disabled = true;
    try {
      const datos = await api("/api/moods", {
        method: "POST",
        body: {
          score: seleccion,
          energy: energia,
          tags: [...etiquetas],
          note: $("#animoNota", root).value.trim()
        }
      });
      toast(datos.mensaje || "Chequeo guardado.", "ok", 5000);
      $("#animoNota", root).value = "";
      await cargar(root);
    } catch (error) {
      toast(error.message, "error");
    } finally {
      botonGuardar.disabled = !seleccion;
    }
  });

  $("#animoHistorialBtn")?.addEventListener("click", () => {
    modal({
      titulo: "Historial de ánimo",
      ancho: "620px",
      cuerpo: `<div id="historialAnimo">${cargando()}</div>`
    });
    cargarHistorialModal();
  });

  async function cargarHistorialModal() {
    try {
      const datos = await api("/api/moods?limite=100");
      const caja = $("#historialAnimo");
      if (!caja) return;
      caja.innerHTML = datos.animos.length
        ? `<div class="tabla-envoltura"><table class="tabla"><thead><tr><th>Fecha</th><th>Ánimo</th><th>Energía</th><th>Etiquetas</th><th>Nota</th></tr></thead><tbody>
            ${datos.animos.map((a) => `<tr><td>${fecha(a.created_at)} ${hora(a.created_at)}</td><td class="num">${a.score}/5</td><td>${a.energy ?? "—"}</td><td>${(JSON.parse(a.tags || "[]")).map(esc).join(", ") || "—"}</td><td>${esc(a.note || "")}</td></tr>`).join("")}
          </tbody></table></div>`
        : vacio("corazon", "Sin registros", "Aún no has guardado ningún chequeo.");
    } catch (error) {
      $("#historialAnimo").innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  }

  await cargar(root);
}

async function cargar(root) {
  let datos;
  try {
    datos = await api("/api/moods?limite=60");
  } catch {
    return;
  }
  if (!root.isConnected) return;
  const lista = (datos.animos || []).slice().reverse();
  const ultimos = lista.slice(-14);

  const canvas = $("#animoGrafico", root);
  if (canvas) {
    const puntos = ultimos.map((a) => ({
      valor: a.score,
      etiqueta: new Date(a.created_at).toLocaleDateString("es-PE", { day: "2-digit" })
    }));
    graficoLinea(canvas, puntos, { minimo: 1, maximo: 5, alto: 170, color: "#5FD3C4" });
  }

  const promedio = lista.length
    ? (lista.reduce((s, a) => s + a.score, 0) / lista.length).toFixed(1)
    : "—";
  $("#animoPromedio", root).textContent = promedio;
  $("#animoTotal", root).textContent = lista.length;

  const dias = new Set(lista.map((a) => a.created_at.slice(0, 10)));
  let racha = 0;
  for (let i = 0; i < 60; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    if (dias.has(d.toISOString().slice(0, 10))) racha++;
    else if (i > 0) break;
  }
  $("#animoRacha", root).textContent = racha;

  const ultimo = lista.at(-1);
  const consejo = $("#animoConsejo", root);
  if (consejo && ultimo) {
    const nivel = NIVELES[ultimo.score - 1];
    const tips = {
      1: "Elige lo mínimo: agua, comida, una ducha, avisar a alguien de confianza. No hoy no se planea la vida entera.",
      2: "Baja la carga: una tarea de 10 minutos y después descansa. Escribir lo que sientes también ayuda.",
      3: "Haz algo pequeño que te devuelva control: ordenar tu espacio o caminar 10 minutos.",
      4: "Aprovecha el impulso para avanzar en tu meta principal, sin llenar el día entero.",
      5: "Comparte esa energía: avanza en lo importante y agradece algo concreto."
    };
    consejo.innerHTML = `
      <div class="alerta alerta--oro"><span>${icono("spark", 15)}</span><div><b>${esc(nivel.nombre)} · ${fecha(ultimo.created_at)}</b><br>${esc(tips[ultimo.score])}</div></div>
      <div class="dato-linea mt-12"><span>Energía registrada</span><b>${ultimo.energy ?? "—"}%</b></div>
      <div class="dato-linea"><span>Etiquetas</span><b>${(JSON.parse(ultimo.tags || "[]")).map(esc).join(", ") || "—"}</b></div>
      <button class="btn btn--fantasma btn--bloque mt-12" id="animoPausa">${icono("onda", 14)} Hacer una pausa 4-4-4</button>
    `;
    $("#animoPausa", root)?.addEventListener("click", () => ir("nucleo", "pausa"));
  }
}

// ==========================================================
// 2. MI PROGRESO
// ==========================================================
async function progreso(root, ctx) {
  ctx.acciones(`
    <button class="btn btn--chico" id="progresoExport">${icono("download", 14)} Exportar CSV</button>
    <button class="btn btn--chico" id="progresoRefrescar">${icono("refresh", 14)} Actualizar</button>
  `);
  root.innerHTML = cargando("Reuniendo tu progreso…");

  let datos;
  try {
    datos = await api("/api/progress");
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    return;
  }

  const t = datos.totales || {};
  const serie = datos.serie || [];
  root.innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${datos.racha || 0}</b><small>Racha de días</small><span class="delta">${datos.racha > 2 ? "En marcha" : "Empieza hoy"}</span></div>
      <div class="kpi"><b>${t.metasHechas || 0}/${t.metasTotal || 0}</b><small>Metas</small></div>
      <div class="kpi"><b>${t.conversaciones || 0}</b><small>Conversaciones</small></div>
      <div class="kpi"><b>${t.pausas || 0}</b><small>Pausas</small></div>
      <div class="kpi"><b>${t.notas || 0}</b><small>Conocimientos</small></div>
      <div class="kpi"><b>${t.lecturas || 0}</b><small>Mediciones</small></div>
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ÁNIMO DE LA SEMANA</h3><span class="etiqueta-mini">1—5</span></header>
        <div class="tarjeta__cuerpo">
          <canvas id="progAnimo"></canvas>
          <p class="texto-tenue mt-8">Promedio diario de tus chequeos. Los huecos también dicen algo: no pasa nada si un día no registraste.</p>
        </div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> METAS COMPLETADAS</h3><span class="etiqueta-mini">7 DÍAS</span></header>
        <div class="tarjeta__cuerpo">
          <canvas id="progMetas"></canvas>
          <p class="texto-tenue mt-8">Cada barra es un día. Lo importante es que la barra no sea siempre cero.</p>
        </div>
      </article>
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> MAPA DE CONSTANCIA</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="racha-semana">
            ${serie.map((d) => {
              const dia = new Date(`${d.fecha}T12:00:00`);
              const activo = d.animo !== null || d.hechas > 0;
              return `<div class="racha-dia ${activo ? "on" : ""}">
                <small>${dia.toLocaleDateString("es-PE", { weekday: "short" }).slice(0, 3)}</small>
                <span></span>
                <b>${d.hechas || 0}</b>
              </div>`;
            }).join("")}
          </div>
          <div class="alerta mt-12"><span>${icono("spark", 15)}</span><div>Una racha no es perfección: es volver. Si fallas un día, al siguiente retomas.</div></div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> LOGROS</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="logros">
            ${[
              ["Primer chequeo", t.animos > 0, "corazon"],
              ["Primera meta", t.metasHechas > 0, "check"],
              ["Tres días de racha", datos.racha >= 3, "fuego"],
              ["Diez conversaciones", t.conversaciones >= 10, "cerebro"],
              ["Primera pausa", t.pausas > 0, "onda"],
              ["Cinco conocimientos", t.notas >= 5, "libro"]
            ].map(([nombre, ok, ico]) => `
              <div class="logro ${ok ? "on" : ""}">
                <span>${icono(ico, 16)}</span>
                <b>${esc(nombre)}</b>
                <small>${ok ? "Conseguido" : "Pendiente"}</small>
              </div>`).join("")}
          </div>
        </div>
      </article>
    </div>
  `;

  graficoLinea($("#progAnimo", root), serie.map((d) => ({
    valor: d.animo,
    etiqueta: new Date(`${d.fecha}T12:00:00`).toLocaleDateString("es-PE", { weekday: "short" }).slice(0, 2)
  })), { minimo: 1, maximo: 5, alto: 190, color: "#5FD3C4" });

  graficoBarras($("#progMetas", root), serie.map((d) => ({
    valor: d.hechas,
    etiqueta: new Date(`${d.fecha}T12:00:00`).toLocaleDateString("es-PE", { weekday: "short" }).slice(0, 2),
    color: "#E7C98F"
  })), { alto: 190 });

  $("#progresoExport")?.addEventListener("click", () => {
    window.open("/api/reports/export?formato=csv&tipo=metas", "_blank");
    toast("Descargando CSV de metas…", "ok", 2500);
  });
  $("#progresoRefrescar")?.addEventListener("click", () => ir("acompanamiento", "progreso"));
}

// ==========================================================
// 3. MIS CONOCIMIENTOS
// ==========================================================
async function conocimientos(root, ctx) {
  ctx.acciones(`<button class="btn btn--oro btn--chico" id="notaNueva">${icono("plus", 14)} Nueva nota</button>`);
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> BIBLIOTECA PERSONAL</h3>
          <span class="etiqueta-mini" id="notasContador">0 NOTAS</span>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="campo">
            <input id="notasBuscar" placeholder="Buscar por título o contenido…" aria-label="Buscar notas">
          </div>
          <div id="notasLista" class="notas-lista">${cargando()}</div>
        </div>
      </article>
      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> PARA QUÉ SIRVE</h3></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.8rem">Aquí guardas lo que quieres que SELAH recuerde: apuntes, definiciones, decisiones, versículos o reglas de tu casa. Todo se queda en tu SQLite local.</p>
            <ul class="lista lista--plana mt-8">
              <li>${icono("check", 14)} <span class="crece">Resúmenes de clase</span></li>
              <li>${icono("check", 14)} <span class="crece">Fórmulas y comandos</span></li>
              <li>${icono("check", 14)} <span class="crece">Ideas para la feria</span></li>
              <li>${icono("check", 14)} <span class="crece">Historial importado de otras IA</span></li>
            </ul>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> CONSEJO</h3></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.78rem">Una nota por idea. Si mezclas cinco temas, no la vas a encontrar después. Usa etiquetas cortas: <b>tesis</b>, <b>python</b>, <b>feria</b>.</p>
          </div>
        </article>
      </aside>
    </div>
  `;

  let notas = [];

  async function cargarNotas(q = "") {
    const caja = $("#notasLista", root);
    try {
      const datos = await api(`/api/notes${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      notas = datos.notas || [];
      $("#notasContador", root).textContent = `${notas.length} NOTA${notas.length === 1 ? "" : "S"}`;
      caja.innerHTML = notas.length
        ? notas.map((n) => `
            <article class="nota">
              <header>
                <h4>${esc(n.title)}</h4>
                <button class="icono-btn" data-borrar-nota="${n.id}" aria-label="Borrar nota">${icono("trash", 14)}</button>
              </header>
              <p>${esc(n.body)}</p>
              <footer>
                <span>${(JSON.parse(n.tags || "[]")).map((t) => `<span class="chip">${esc(t)}</span>`).join(" ")}</span>
                <small>${fecha(n.created_at)}</small>
              </footer>
            </article>`).join("")
        : vacio("libro", "Tu biblioteca está vacía", "Crea tu primera nota con el botón de arriba. Puede ser una definición o una idea suelta.");

      caja.querySelectorAll("[data-borrar-nota]").forEach((boton) => {
        boton.addEventListener("click", async () => {
          if (!(await confirmar("Borrar nota", "Esta nota se eliminará de tu base local.", "Borrar"))) return;
          await api(`/api/notes/${boton.dataset.borrarNota}`, { method: "DELETE" });
          cargarNotas($("#notasBuscar", root).value.trim());
        });
      });
    } catch (error) {
      caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  }

  $("#notasBuscar", root).addEventListener("input", (e) => {
    clearTimeout(window.__buscarNotas);
    window.__buscarNotas = setTimeout(() => cargarNotas(e.target.value.trim()), 320);
  });

  $("#notaNueva")?.addEventListener("click", () => {
    modal({
      titulo: "Nueva nota",
      ancho: "600px",
      cuerpo: `
        <div class="campo"><label for="notaTitulo">Título</label><input id="notaTitulo" maxlength="120" placeholder="Ej. Cómo funciona el protocolo OAuth"></div>
        <div class="campo"><label for="notaCuerpo">Contenido</label><textarea id="notaCuerpo" style="min-height:160px" maxlength="8000" placeholder="Escribe con tus palabras…"></textarea></div>
        <div class="campo"><label for="notaTags">Etiquetas (separadas por coma)</label><input id="notaTags" placeholder="tesis, python, feria"></div>
      `,
      acciones: [
        { texto: "Cancelar" },
        {
          texto: "Guardar nota",
          clase: "btn--oro",
          onClick: async (caja) => {
            const titulo = $("#notaTitulo", caja).value.trim();
            const cuerpo = $("#notaCuerpo", caja).value.trim();
            if (!titulo || !cuerpo) {
              toast("La nota necesita título y contenido.", "error");
              return false;
            }
            const tags = $("#notaTags", caja).value.split(",").map((t) => t.trim()).filter(Boolean);
            await api("/api/notes", { method: "POST", body: { title: titulo, body: cuerpo, tags } });
            toast("Nota guardada.", "ok");
            cargarNotas();
          }
        }
      ]
    });
  });

  await cargarNotas();
}

// ==========================================================
// 4. RUTINAS
// ==========================================================
async function rutinas(root, ctx) {
  ctx.acciones(`<button class="btn btn--chico" id="rutinaRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  root.innerHTML = cargando("Cargando rutinas…");

  let nivel = estado.prefs.nivelAcademico || "universidad";
  if (!PLANTILLAS_RUTINA[nivel]) nivel = "universidad";
  let guardadas = [];

  function vista() {
    const plantilla = PLANTILLAS_RUTINA[nivel];
    root.innerHTML = `
      <div class="grid-2">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> PLANTILLA POR NIVEL</h3><span class="etiqueta-mini">RUTINA SANA</span></header>
          <div class="tarjeta__cuerpo">
            <div class="segmento" id="nivelSegmento" role="group" aria-label="Nivel académico">
              ${Object.entries(PLANTILLAS_RUTINA).map(([id, p]) => `<button data-nivel="${id}" class="${id === nivel ? "on" : ""}">${esc(p.titulo.split("·")[1].trim())}</button>`).join("")}
            </div>
            <h4 class="mt-16">${esc(plantilla.titulo)}</h4>
            <p class="texto-suave" style="font-size:.78rem">${esc(plantilla.consejo)}</p>
            <ol class="pasos mt-12">
              ${plantilla.items.map((i) => `<li>${esc(i)}</li>`).join("")}
            </ol>
            <button class="btn btn--oro btn--bloque mt-16" id="rutinaCrear">${icono("plus", 15)} Crear esta rutina</button>
            <p class="texto-tenue mt-8">Puedes crear varias. Marca los pasos cada día para mantener la racha.</p>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> MIS RUTINAS</h3><span class="etiqueta-mini">${guardadas.length}</span></header>
          <div class="tarjeta__cuerpo">
            ${guardadas.length ? guardadas.map((r) => {
              const items = r.items || [];
              const hechos = items.filter((i) => i.hecho).length;
              return `
                <div class="rutina" data-rutina="${r.id}">
                  <header>
                    <div>
                      <h4>${esc(r.title)}</h4>
                      <small>${esc(r.level)} · ${hechos}/${items.length} hoy</small>
                    </div>
                    <span class="chip chip--oro">${icono("fuego", 11)} ${r.streak || 0} días</span>
                    <button class="icono-btn" data-borrar-rutina="${r.id}" aria-label="Borrar rutina">${icono("trash", 14)}</button>
                  </header>
                  <div class="barra mt-8"><i style="width:${items.length ? (hechos / items.length) * 100 : 0}%"></i></div>
                  <ul class="rutina-items">
                    ${items.map((item, i) => `
                      <li class="${item.hecho ? "hecho" : ""}">
                        <label><input type="checkbox" data-item="${i}" ${item.hecho ? "checked" : ""}> ${esc(item.texto)}</label>
                      </li>`).join("")}
                  </ul>
                </div>`;
            }).join("") : vacio("check", "Sin rutinas todavía", "Elige una plantilla y créala. Empieza con una sola para no abandonarla.")}
          </div>
        </article>
      </div>
    `;

    $$("[data-nivel]", root).forEach((boton) => {
      boton.addEventListener("click", () => {
        nivel = boton.dataset.nivel;
        vista();
      });
    });

    $("#rutinaCrear", root).addEventListener("click", async () => {
      const p = PLANTILLAS_RUTINA[nivel];
      try {
        await api("/api/routines", {
          method: "POST",
          body: { level: nivel, title: p.titulo, items: p.items.map((t) => ({ texto: t, hecho: false })) }
        });
        toast("Rutina creada. Un paso a la vez.", "ok");
        await cargar();
      } catch (error) {
        toast(error.message, "error");
      }
    });

    $$("[data-rutina]", root).forEach((caja) => {
      const id = Number(caja.dataset.rutina);
      const rutina = guardadas.find((r) => r.id === id);
      caja.querySelectorAll("[data-item]").forEach((casilla) => {
        casilla.addEventListener("change", async () => {
          const indice = Number(casilla.dataset.item);
          rutina.items[indice].hecho = casilla.checked;
          caja.querySelector("header small").textContent = `${rutina.level} · ${rutina.items.filter((i) => i.hecho).length}/${rutina.items.length} hoy`;
          try {
            const res = await api(`/api/routines/${id}`, { method: "PATCH", body: { items: rutina.items } });
            rutina.streak = res.streak;
            const chip = caja.querySelector(".chip--oro");
            if (chip) chip.innerHTML = `${icono("fuego", 11)} ${res.streak} días`;
            if (res.completo) toast("Rutina completa. Racha actualizada.", "ok");
          } catch (error) {
            toast(error.message, "error");
          }
        });
      });
    });

    $$("[data-borrar-rutina]", root).forEach((boton) => {
      boton.addEventListener("click", async () => {
        if (!(await confirmar("Borrar rutina", "Se eliminará esta rutina y su racha.", "Borrar"))) return;
        await api(`/api/routines/${boton.dataset.borrarRutina}`, { method: "DELETE" });
        await cargar();
      });
    });
  }

  async function cargar() {
    try {
      const datos = await api("/api/routines");
      guardadas = datos.rutinas || [];
    } catch {
      guardadas = [];
    }
    if (root.isConnected) vista();
  }

  $("#rutinaRefrescar")?.addEventListener("click", () => ir("acompanamiento", "rutinas"));
  await cargar();
}
