// ==========================================================
// js/views/biblioteca.js · Biblioteca de resúmenes offline
// Los textos se guardan en SQLite y se sirven desde el equipo.
// Nunca se guardan ni se muestran datos personales aquí.
// ==========================================================
import { $, $$, esc, api, estado, icono, toast, confirmar, hace, fecha, cargando } from "../core.js";

export async function biblioteca(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("libro", 12)} LEE SIN INTERNET</span>`);
  root.innerHTML = cargando("Abriendo tu biblioteca local…");
  try {
    const datos = await api("/api/biblioteca");
    pintar(root, datos.entradas || []);
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
  }
}

function pintar(root, entradas) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> GUARDAR RESUMEN</h3><span class="etiqueta-mini">WIKIPEDIA / NOTICIAS</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">Escribe un tema. SELAH consulta la fuente pública y guarda el texto en tu equipo para poder leerlo después sin internet.</p>
          <div class="campo mt-8"><label for="bibConsulta">Tema o pregunta</label>
            <input id="bibConsulta" maxlength="120" placeholder="Ej. Piura"></div>
          <button class="btn btn--oro btn--bloque mt-8" id="bibGuardar">${icono("download", 14)} Guardar en biblioteca</button>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> CÓMO FUNCIONA</h3><span class="etiqueta-mini">LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <ol class="pasos">
            <li>El resumen se guarda en <b>selah.db</b>, no en la nube.</li>
            <li>Cada entrada muestra su fuente y la fecha en que se actualizó.</li>
            <li>El botón <b>Actualizar</b> vuelve a consultar la fuente si tienes internet.</li>
            <li>Sin conexión puedes abrir y leer todos los textos guardados.</li>
          </ol>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> TUS RESÚMENES</h3><span class="etiqueta-mini">${entradas.length}</span></header>
      <div class="tarjeta__cuerpo" id="bibLista">${listaHtml(entradas)}</div>
    </article>`;

  $("#bibGuardar", root)?.addEventListener("click", async () => {
    const consulta = $("#bibConsulta", root).value.trim();
    if (consulta.length < 2) return toast("Escribe un tema de al menos 2 caracteres.", "error");
    const boton = $("#bibGuardar", root);
    boton.disabled = true;
    try {
      await api("/api/biblioteca", { method: "POST", body: { consulta } });
      $("#bibConsulta", root).value = "";
      await recargar(root);
      toast("Resumen guardado en tu equipo.", "ok");
    } catch (error) {
      toast(error.message, "error");
    } finally { boton.disabled = false; }
  });

  $$("[data-bib-leer]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      const id = Number(boton.dataset.bibLeer);
      const entrada = entradas.find((e) => e.id === id);
      if (entrada && estado.vozApi?.hablar) estado.vozApi.hablar(`${entrada.titulo}. ${entrada.texto}`);
    });
  });

  $$("[data-bib-actualizar]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const id = Number(boton.dataset.bibActualizar);
      boton.disabled = true;
      try {
        await api(`/api/biblioteca/${id}/actualizar`, { method: "POST", body: {} });
        await recargar(root);
        toast("Resumen actualizado.", "ok");
      } catch (error) { toast(error.message, "error"); } finally { boton.disabled = false; }
    });
  });

  $$("[data-bib-borrar]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const id = Number(boton.dataset.bibBorrar);
      if (!(await confirmar("Borrar resumen", "Se quitará de tu biblioteca local.", "Borrar"))) return;
      try {
        await api(`/api/biblioteca/${id}`, { method: "DELETE" });
        await recargar(root);
        toast("Resumen borrado.", "ok");
      } catch (error) { toast(error.message, "error"); }
    });
  });
}

async function recargar(root) {
  const datos = await api("/api/biblioteca");
  pintar(root, datos.entradas || []);
}

function listaHtml(entradas) {
  if (!entradas.length) {
    return `<div class="alerta"><span>${icono("libro", 16)}</span><div>Aún no hay resúmenes. Guarda un tema para leerlo sin internet.</div></div>`;
  }
  return entradas.map((e) => `
    <article class="tarjeta mt-8">
      <header class="tarjeta__cab">
        <h3>${esc(e.titulo)}</h3>
        <span class="chip ${e.antigua ? "chip--alerta" : "chip--cel"}">${esc(e.fuente)} · ${esc(hace(e.actualizado))}${e.antigua ? " · ANTIGUA" : ""}</span>
      </header>
      <div class="tarjeta__cuerpo">
        <details>
          <summary class="texto-suave">Leer resumen · guardado ${esc(fecha(e.guardado))}</summary>
          <p class="mt-8">${esc(e.texto)}</p>
        </details>
        <div class="barra-acciones mt-8">
          <button class="btn btn--chico" data-bib-leer="${e.id}">${icono("onda", 13)} Leer en voz</button>
          <button class="btn btn--chico" data-bib-actualizar="${e.id}">${icono("refresh", 13)} Actualizar</button>
          <button class="btn btn--chico btn--fantasma" data-bib-borrar="${e.id}">${icono("trash", 13)} Borrar</button>
        </div>
      </div>
    </article>`).join("");
}
