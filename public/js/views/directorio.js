// ==========================================================
// js/views/directorio.js · Directorio de ayuda local
// Contactos verificados por el administrador, guardados en la
// base local y disponibles sin internet. Nunca se inventan
// números: si no hay datos, se pide completar la plantilla.
// ==========================================================
import { $, $$, esc, api, estado, icono, ir, toast, confirmar, fecha, cargando } from "../core.js";

const CATEGORIAS = {
  emergencias: "Emergencias",
  salud: "Salud",
  orientacion: "Orientación",
  educacion: "Educación",
  otro: "Otro"
};

export async function directorio(root, ctx) {
  const admin = estado.usuario?.rol === "admin";
  ctx.acciones(`<span class="chip chip--cel">${icono("escudo", 12)} ${admin ? "SOLO ADMIN EDITA" : "SOLO LECTURA"}</span>`);
  root.innerHTML = cargando("Leyendo el directorio local…");
  try {
    const datos = await api("/api/directorio");
    pintar(root, datos.contactos || [], admin);
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
  }
}

function pintar(root, contactos, admin) {
  root.innerHTML = `
    <div class="alerta alerta--oro">
      <span>${icono("alerta", 16)}</span>
      <div><b>Verifica cada número antes de usarlo.</b> SELAH no inventa teléfonos ni centros: los que aparecen aquí fueron cargados por tu administrador. Para una emergencia real, llama a los servicios oficiales de tu país.</div>
    </div>

    <div class="barra-acciones mt-12">
      <button class="btn btn--chico" id="dirSismos">${icono("globo", 13)} Ver sismos (USGS)</button>
      <button class="btn btn--chico" id="dirClima">${icono("nube", 13)} Ver clima (Open-Meteo)</button>
      <button class="btn btn--chico" id="dirKev">${icono("escudo", 13)} Ver amenazas (CISA)</button>
    </div>

    ${admin ? `
    <div class="grid-2 mt-16">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> NUEVO CONTACTO</h3><span class="etiqueta-mini">ADMIN</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="dirNombre">Nombre del centro o servicio</label>
            <input id="dirNombre" maxlength="120" placeholder="Ej. Hospital regional"></div>
          <div class="campo mt-8"><label for="dirCategoria">Categoría</label>
            <select id="dirCategoria">${Object.entries(CATEGORIAS).map(([id, nombre]) => `<option value="${id}">${nombre}</option>`).join("")}</select>
          </div>
          <div class="campo mt-8"><label for="dirTelefono">Teléfono</label>
            <input id="dirTelefono" type="tel" maxlength="40" placeholder="Verificado por el administrador"></div>
          <div class="campo mt-8"><label for="dirDireccion">Dirección</label>
            <input id="dirDireccion" maxlength="200" placeholder="Opcional"></div>
          <div class="campo mt-8"><label for="dirNotas">Notas</label>
            <textarea id="dirNotas" maxlength="400" rows="2" placeholder="Horarios, requisitos, observaciones"></textarea></div>
          <button class="btn btn--oro btn--bloque mt-8" id="dirGuardar">${icono("plus", 14)} Guardar contacto</button>
        </div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> plantilla</h3><span class="etiqueta-mini">SIN DATOS INVENTADOS</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">La plantilla crea una entrada vacía por categoría para que la completes con datos verificados. No incluye teléfonos.</p>
          <button class="btn btn--fantasma btn--bloque mt-8" id="dirPlantilla">${icono("doc", 14)} Crear plantilla</button>
        </div>
      </article>
    </div>` : ""}

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> CONTACTOS LOCALES</h3><span class="etiqueta-mini">${contactos.length}</span></header>
      <div class="tarjeta__cuerpo" id="dirLista">${listaHtml(contactos, admin)}</div>
    </article>`;

  $("#dirSismos", root)?.addEventListener("click", () => ir("territorio", "sismos"));
  $("#dirClima", root)?.addEventListener("click", () => ir("territorio", "clima"));
  $("#dirKev", root)?.addEventListener("click", () => ir("seguridad", "amenazas"));

  if (!admin) return;

  let editando = null;
  $("#dirGuardar", root)?.addEventListener("click", async () => {
    const cuerpo = {
      nombre: $("#dirNombre", root).value.trim(),
      categoria: $("#dirCategoria", root).value,
      telefono: $("#dirTelefono", root).value.trim(),
      direccion: $("#dirDireccion", root).value.trim(),
      notas: $("#dirNotas", root).value.trim()
    };
    if (!cuerpo.nombre) return toast("Escribe el nombre del contacto.", "error");
    const eraEdicion = Boolean(editando);
    try {
      if (editando) await api(`/api/directorio/${editando}`, { method: "PATCH", body: cuerpo });
      else await api("/api/directorio", { method: "POST", body: cuerpo });
      editando = null;
      $("#dirGuardar", root).textContent = "Guardar contacto";
      ["#dirNombre", "#dirTelefono", "#dirDireccion", "#dirNotas"].forEach((s) => { const n = $(s, root); if (n) n.value = ""; });
      await recargar(root, admin);
      toast(eraEdicion ? "Contacto actualizado." : "Contacto guardado.", "ok");
    } catch (error) { toast(error.message, "error"); }
  });

  $("#dirPlantilla", root)?.addEventListener("click", async () => {
    try {
      await api("/api/directorio/plantilla", { method: "POST", body: {} });
      await recargar(root, admin);
      toast("Plantilla creada. Completa los datos con fuentes oficiales.", "ok");
    } catch (error) { toast(error.message, "error"); }
  });

  $$("[data-dir-editar]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      const id = Number(boton.dataset.dirEditar);
      const contacto = contactos.find((c) => c.id === id);
      if (!contacto) return;
      editando = id;
      $("#dirNombre", root).value = contacto.nombre || "";
      $("#dirCategoria", root).value = contacto.categoria || "otro";
      $("#dirTelefono", root).value = contacto.telefono || "";
      $("#dirDireccion", root).value = contacto.direccion || "";
      $("#dirNotas", root).value = contacto.notas || "";
      $("#dirGuardar", root).textContent = "Guardar cambios";
      $("#dirNombre", root).scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  $$("[data-dir-borrar]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const id = Number(boton.dataset.dirBorrar);
      if (!(await confirmar("Borrar contacto", "Se quitará del directorio local.", "Borrar"))) return;
      try {
        await api(`/api/directorio/${id}`, { method: "DELETE" });
        await recargar(root, admin);
        toast("Contacto borrado.", "ok");
      } catch (error) { toast(error.message, "error"); }
    });
  });
}

async function recargar(root, admin) {
  const datos = await api("/api/directorio");
  pintar(root, datos.contactos || [], admin);
}

function listaHtml(contactos, admin) {
  if (!contactos.length) {
    return `<div class="alerta"><span>${icono("libro", 16)}</span><div>No hay contactos todavía. ${
      admin ? "Crea uno con el formulario o usa la plantilla." : "Pide al administrador que los cargue."
    }</div></div>`;
  }

  const grupos = Object.entries(CATEGORIAS).filter(([id]) => contactos.some((c) => c.categoria === id));
  return grupos.map(([id, nombre]) => `
    <h4 class="mt-12">${esc(nombre)}</h4>
    <div class="roles">
      ${contactos.filter((c) => c.categoria === id).map((c) => `
        <div class="dato-linea">
          <span>
            <b>${esc(c.nombre)}</b>
            ${c.telefono ? `<br><a href="tel:${esc(c.telefono)}">${icono("link", 12)} ${esc(c.telefono)}</a>` : "<br><small class='texto-tenue'>Teléfono por completar</small>"}
            ${c.direccion ? `<br><small class="texto-tenue">${esc(c.direccion)}</small>` : ""}
            ${c.notas ? `<br><small class="texto-tenue">${esc(c.notas)}</small>` : ""}
            <br><small class="texto-tenue">Actualizado ${esc(fecha(c.updated_at))}</small>
          </span>
          ${admin ? `<span class="fila">
            <button class="btn btn--chico" data-dir-editar="${c.id}">Editar</button>
            <button class="icono-btn" data-dir-borrar="${c.id}" aria-label="Borrar contacto">${icono("close", 14)}</button>
          </span>` : ""}
        </div>`).join("")}
    </div>`).join("");
}
