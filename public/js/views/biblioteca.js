// ==========================================================
// js/views/biblioteca.js · Biblioteca de resúmenes offline
// Los textos se guardan en SQLite y se sirven desde el equipo.
// Nunca se guardan ni se muestran datos personales aquí.
// ==========================================================
import { $, $$, esc, api, estado, icono, toast, confirmar, hace, fecha, cargando, vacio } from "../core.js";

export async function biblioteca(root, ctx) {
  ctx.acciones("");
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
    <article class="tarjeta tarjeta--hud">
      <div class="tarjeta__cuerpo">
        <div class="campo"><label for="bibConsulta">Guardar un tema para leer sin internet</label></div>
        <div class="bib-barra mt-8">
          <input class="entrada" id="bibConsulta" maxlength="120" placeholder="Ej. Piura, fotosíntesis, Túpac Amaru…">
          <button class="btn btn--oro" id="bibGuardar">${icono("download", 14)} Guardar</button>
        </div>
        <p class="texto-tenue mt-8 bib-nota">Fuente: Wikipedia o noticias públicas. El texto queda en <b>selah.db</b>; «Actualizar» lo vuelve a consultar si hay internet.</p>
      </div>
    </article>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> TUS RESÚMENES</h3><span class="etiqueta-mini" id="bibCuenta">${entradas.length}</span></header>
      <div class="tarjeta__cuerpo">
        ${entradas.length > 1 ? `<div class="bib-filtros">
          <input class="entrada" id="bibFiltro" type="search" placeholder="Buscar en tus resúmenes" aria-label="Buscar en tus resúmenes">
          <div class="fila" role="group" aria-label="Filtrar por estado">
            <button class="chip chip--cel" data-bib-estado="todas" aria-pressed="true">Todas</button>
            <button class="chip" data-bib-estado="antiguas" aria-pressed="false">Por actualizar</button>
          </div>
        </div>` : ""}
        <div id="bibLista" class="bib-lista">${listaHtml(entradas)}</div>
        <div id="bibSinCoincidencias" hidden>${vacio("search", "Sin coincidencias", "Prueba con otra palabra o quita el filtro.")}</div>
      </div>
    </article>`;

  // Filtro local sobre lo ya cargado: no consulta la red.
  let soloAntiguas = false;
  const filtrar = () => {
    const q = ($("#bibFiltro", root)?.value || "").trim().toLowerCase();
    let visibles = 0;
    $$("[data-bib-id]", root).forEach((nodo) => {
      const e = entradas.find((x) => x.id === Number(nodo.dataset.bibId));
      const ver = (!q || `${e.titulo} ${e.texto} ${e.fuente}`.toLowerCase().includes(q)) && (!soloAntiguas || e.antigua);
      nodo.hidden = !ver;
      if (ver) visibles++;
    });
    $("#bibCuenta", root).textContent = visibles === entradas.length ? entradas.length : `${visibles} de ${entradas.length}`;
    $("#bibSinCoincidencias", root).hidden = visibles > 0 || !entradas.length;
  };
  $("#bibFiltro", root)?.addEventListener("input", filtrar);
  $$("[data-bib-estado]", root).forEach((chip) => chip.addEventListener("click", () => {
    soloAntiguas = chip.dataset.bibEstado === "antiguas";
    $$("[data-bib-estado]", root).forEach((c) => { const activo = c === chip; c.classList.toggle("chip--cel", activo); c.setAttribute("aria-pressed", String(activo)); });
    filtrar();
  }));
  $("#bibConsulta", root)?.addEventListener("keydown", (e) => { if (e.key === "Enter") $("#bibGuardar", root)?.click(); });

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
    return vacio("libro", "Tu biblioteca está vacía", "Escribe un tema arriba y pulsa Guardar. Podrás leerlo aquí aunque no tengas internet.");
  }
  return entradas.map((e) => `
    <article class="tarjeta bib-doc" data-bib-id="${e.id}">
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
