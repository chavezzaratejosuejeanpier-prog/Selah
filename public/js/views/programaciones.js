// ==========================================================
// js/views/programaciones.js · Rutinas programadas
// Avisos automáticos a una hora local. SELAH debe estar encendido;
// `last_run` evita repetir el aviso el mismo día o tras reiniciar.
// ==========================================================
import { $, $$, esc, api, icono, toast, confirmar, cargando, fechaHora } from "../core.js";

const ETIQUETAS = { resumen: "Resumen del día", pausa: "Pausa 4-4-4", texto: "Mensaje propio" };

export async function programaciones(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("reloj", 12)} HORA LOCAL</span>`);
  root.innerHTML = cargando("Leyendo programaciones…");
  try {
    const datos = await api("/api/schedules");
    pintar(root, datos.programaciones || []);
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
  }
}

function pintar(root, lista) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> NUEVA PROGRAMACIÓN</h3><span class="etiqueta-mini">24 H</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="progNombre">Nombre</label><input id="progNombre" maxlength="80" placeholder="Ej. Resumen de la mañana"></div>
          <div class="campo mt-8"><label for="progHora">Hora</label><input id="progHora" type="time" value="08:00"></div>
          <div class="campo mt-8"><label for="progAccion">Acción</label>
            <select id="progAccion">
              <option value="resumen">Resumen del día (clima y sismos)</option>
              <option value="pausa">Pausa 4-4-4</option>
              <option value="texto">Mensaje propio</option>
            </select>
          </div>
          <div class="campo mt-8"><label for="progMensaje">Mensaje (solo para «Mensaje propio»)</label>
            <input id="progMensaje" maxlength="400" placeholder="Ej. Toma agua y estira cinco minutos">
          </div>
          <button class="btn btn--oro btn--bloque mt-12" id="progGuardar">${icono("check", 15)} Programar</button>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> CÓMO FUNCIONA</h3><span class="etiqueta-mini">LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <ol class="pasos">
            <li>SELAH revisa las programaciones cada 30 segundos.</li>
            <li>Cuando llega la hora, deja un aviso en <b>Administración → Notificaciones</b>.</li>
            <li>Si el equipo está apagado, no se acumulan avisos: solo se ejecuta la hora vigente.</li>
            <li>Activa o desactiva cada programación sin borrarla.</li>
          </ol>
          <div class="alerta alerta--oro mt-12"><span>${icono("spark", 15)}</span><div>El resumen del día usa Open-Meteo y USGS; si no hay internet, igual recibes el aviso con la nota de error.</div></div>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> TUS PROGRAMACIONES</h3><span class="etiqueta-mini">${lista.length}</span></header>
      <div class="tarjeta__cuerpo" id="progLista">${listaHtml(lista)}</div>
    </article>`;

  $("#progGuardar", root)?.addEventListener("click", async () => {
    const nombre = $("#progNombre", root).value.trim();
    const hora = $("#progHora", root).value;
    const accion = $("#progAccion", root).value;
    const mensaje = $("#progMensaje", root).value.trim();
    if (!nombre) return toast("Ponle un nombre a la programación.", "error");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return toast("Selecciona una hora válida.", "error");
    if (accion === "texto" && !mensaje) return toast("Escribe el mensaje que quieres recibir.", "error");
    try {
      await api("/api/schedules", { method: "POST", body: { nombre, hora, accion, mensaje } });
      $("#progNombre", root).value = "";
      $("#progMensaje", root).value = "";
      await recargar(root);
      toast("Programación creada.", "ok");
    } catch (error) { toast(error.message, "error"); }
  });

  $$("[data-toggle-prog]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const id = Number(boton.dataset.toggleProg);
      const activo = boton.dataset.activo !== "1";
      try {
        await api(`/api/schedules/${id}`, { method: "PATCH", body: { activo } });
        await recargar(root);
        toast(activo ? "Programación activada." : "Programación desactivada.", "ok");
      } catch (error) { toast(error.message, "error"); }
    });
  });

  $$("[data-borrar-prog]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const id = Number(boton.dataset.borrarProg);
      if (!(await confirmar("Borrar programación", "El aviso dejará de generarse.", "Borrar"))) return;
      try {
        await api(`/api/schedules/${id}`, { method: "DELETE" });
        await recargar(root);
        toast("Programación borrada.", "ok");
      } catch (error) { toast(error.message, "error"); }
    });
  });
}

async function recargar(root) {
  const datos = await api("/api/schedules");
  $("#progLista", root).innerHTML = listaHtml(datos.programaciones || []);
}

function listaHtml(lista) {
  if (!lista.length) {
    return `<div class="alerta"><span>${icono("spark", 16)}</span><div>No hay programaciones. Crea una arriba para recibir avisos automáticos.</div></div>`;
  }
  return `<div class="roles">${lista.map((p) => `
    <div class="dato-linea">
      <span><b>${esc(p.hora)}</b> · ${esc(p.nombre)}<br>
        <small class="texto-tenue">${esc(ETIQUETAS[p.accion] || p.accion)}${p.last_run ? ` · último aviso ${esc(fechaHora(p.last_run))}` : " · sin ejecutar"}</small></span>
      <span class="fila">
        <button class="btn btn--chico" data-toggle-prog="${p.id}" data-activo="${p.activo}">${p.activo ? "Desactivar" : "Activar"}</button>
        <button class="icono-btn" data-borrar-prog="${p.id}" aria-label="Borrar programación">${icono("close", 14)}</button>
      </span>
    </div>`).join("")}</div>`;
}
