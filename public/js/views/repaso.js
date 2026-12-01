// ==========================================================
// js/views/repaso.js · Repaso espaciado con SM-2
// Tarjetas frente/dorso. Cada revisión calcula la próxima fecha
// según la dificultad elegida. Todo se guarda en SQLite local.
// ==========================================================
import { $, $$, esc, api, icono, toast, confirmar, fecha, cargando } from "../core.js";

const CALIDADES = [
  { valor: 0, texto: "Otra vez", clase: "btn--peligro" },
  { valor: 3, texto: "Bien", clase: "" },
  { valor: 5, texto: "Fácil", clase: "btn--oro" }
];

function pendientes(tarjetas) {
  const ahora = Date.now();
  return tarjetas.filter((t) => !t.proxima || Date.parse(t.proxima) <= ahora);
}

export async function repaso(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("libro", 12)} SM-2 LOCAL</span>`);
  root.innerHTML = cargando("Preparando tus tarjetas…");
  try {
    const datos = await api("/api/flashcards");
    pintar(root, datos);
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
  }
}

function pintar(root, datos) {
  let tarjetas = datos.tarjetas || [];
  const resumen = datos.resumen || { total: 0, pendientes: 0, dominadas: 0 };
  const listas = pendientes(tarjetas);

  root.innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${resumen.total}</b><small>Tarjetas</small></div>
      <div class="kpi"><b>${resumen.pendientes}</b><small>Pendientes</small></div>
      <div class="kpi"><b>${resumen.dominadas}</b><small>Dominadas</small></div>
      <div class="kpi"><b>SM-2</b><small>Método</small></div>
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> NUEVA TARJETA</h3><span class="etiqueta-mini">LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="flashFrente">Pregunta o concepto</label>
            <input id="flashFrente" maxlength="300" placeholder="Ej. ¿Qué es la mitosis?"></div>
          <div class="campo mt-8"><label for="flashDorso">Respuesta</label>
            <textarea id="flashDorso" maxlength="1200" rows="3" placeholder="Escribe una respuesta breve"></textarea></div>
          <button class="btn btn--oro btn--bloque mt-8" id="flashCrear">${icono("plus", 14)} Agregar tarjeta</button>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> RECORDATORIO</h3><span class="etiqueta-mini">PROGRAMACIÓN</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">Crea un aviso diario para repasar. Usa el mismo sistema de programaciones: SELAH debe estar encendido a esa hora.</p>
          <div class="campo mt-8"><label for="flashHora">Hora del aviso</label>
            <input id="flashHora" type="time" value="09:00"></div>
          <button class="btn btn--fantasma btn--bloque mt-8" id="flashRecordar">${icono("reloj", 14)} Programar aviso</button>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> MODO EXAMEN</h3><span class="etiqueta-mini">${listas.length} LISTAS</span></header>
      <div class="tarjeta__cuerpo" id="examenArea">${estadoInicial(listas.length)}</div>
    </article>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> MIS TARJETAS</h3><span class="etiqueta-mini">${tarjetas.length}</span></header>
      <div class="tarjeta__cuerpo" id="flashLista">${listaHtml(tarjetas)}</div>
    </article>`;

  $("#flashCrear", root)?.addEventListener("click", async () => {
    const frente = $("#flashFrente", root).value.trim();
    const dorso = $("#flashDorso", root).value.trim();
    if (!frente || !dorso) return toast("Escribe la pregunta y la respuesta.", "error");
    try {
      await api("/api/flashcards", { method: "POST", body: { frente, dorso } });
      await recargar(root);
      toast("Tarjeta agregada.", "ok");
    } catch (error) { toast(error.message, "error"); }
  });

  $("#flashRecordar", root)?.addEventListener("click", async () => {
    const hora = $("#flashHora", root).value;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return toast("Selecciona una hora válida.", "error");
    try {
      await api("/api/schedules", {
        method: "POST",
        body: { nombre: "Repaso espaciado", hora, accion: "texto", mensaje: "Tienes tarjetas pendientes de repaso en SELAH." }
      });
      toast("Aviso diario programado.", "ok");
    } catch (error) { toast(error.message, "error"); }
  });

  $("#examenIniciar", root)?.addEventListener("click", () => {
    const cola = [...pendientes(tarjetas)];
    mostrarSiguiente(root, tarjetas, cola);
  });

  $$("[data-borrar-flash]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const id = Number(boton.dataset.borrarFlash);
      if (!(await confirmar("Borrar tarjeta", "Se perderá su historial de repaso.", "Borrar"))) return;
      try {
        await api(`/api/flashcards/${id}`, { method: "DELETE" });
        await recargar(root);
        toast("Tarjeta borrada.", "ok");
      } catch (error) { toast(error.message, "error"); }
    });
  });
}

function estadoInicial(cantidad) {
  if (!cantidad) {
    return `<div class="alerta"><span>${icono("check", 16)}</span><div>No hay tarjetas pendientes ahora. Agrega una arriba o vuelve más tarde.</div></div>`;
  }
  return `<p class="texto-suave">Tienes <b>${cantidad}</b> tarjeta(s) lista(s) para repasar.</p>
    <button class="btn btn--oro" id="examenIniciar">${icono("play", 14)} Iniciar repaso</button>`;
}

function mostrarSiguiente(root, tarjetas, cola) {
  const area = $("#examenArea", root);
  if (!area) return;
  if (!cola.length) {
    area.innerHTML = `<div class="alerta alerta--ok"><span>${icono("check", 16)}</span><div>Repaso terminado. Las fechas se actualizaron con tus respuestas.</div></div>
      <button class="btn btn--fantasma mt-8" id="examenRecargar">Actualizar vista</button>`;
    $("#examenRecargar", root)?.addEventListener("click", () => recargar(root));
    return;
  }

  const tarjeta = cola[0];
  area.innerHTML = `
    <small class="texto-tenue">Quedan ${cola.length} tarjeta(s)</small>
    <p class="briefing__texto mt-8">${esc(tarjeta.frente)}</p>
    <div id="respuestaArea"></div>`;

  $("#respuestaArea", root).innerHTML = `<button class="btn" id="examenVer">${icono("ojo", 14)} Ver respuesta</button>`;
  $("#examenVer", root)?.addEventListener("click", () => {
    const respuesta = $("#respuestaArea", root);
    if (!respuesta) return;
    respuesta.innerHTML = `
      <div class="alerta mt-8"><span>${icono("spark", 16)}</span><div>${esc(tarjeta.dorso)}</div></div>
      <div class="barra-acciones mt-12">
        ${CALIDADES.map((c) => `<button class="btn ${c.clase}" data-calidad="${c.valor}">${c.texto}</button>`).join("")}
      </div>`;
    $$("[data-calidad]", respuesta).forEach((boton) => {
      boton.addEventListener("click", async () => {
        const calidad = Number(boton.dataset.calidad);
        boton.disabled = true;
        try {
          const resultado = await api(`/api/flashcards/${tarjeta.id}/revisar`, {
            method: "POST", body: { calidad }
          });
          Object.assign(tarjeta, resultado);
          cola.shift();
          mostrarSiguiente(root, tarjetas, cola);
        } catch (error) {
          toast(error.message, "error");
          boton.disabled = false;
        }
      });
    });
  });
}

async function recargar(root) {
  const datos = await api("/api/flashcards");
  pintar(root, datos);
}

function listaHtml(tarjetas) {
  if (!tarjetas.length) {
    return `<div class="alerta"><span>${icono("libro", 16)}</span><div>Aún no hay tarjetas. Crea una para empezar tu repaso.</div></div>`;
  }
  return `<div class="roles">${tarjetas.map((t) => `
    <div class="dato-linea">
      <span><b>${esc(t.frente)}</b><br>
        <small class="texto-tenue">Fase ${t.fase} · cada ${t.intervalo} día(s) · próxima ${t.proxima ? esc(fecha(t.proxima)) : "hoy"}</small></span>
      <button class="icono-btn" data-borrar-flash="${t.id}" aria-label="Borrar tarjeta">${icono("close", 14)}</button>
    </div>`).join("")}</div>`;
}
