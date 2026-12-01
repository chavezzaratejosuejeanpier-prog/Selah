// ==========================================================
// js/views/memoria.js · Memory Engine (panel de memoria)
// Recuerdos autorizados, clasificados y recuperables por relevancia.
// ==========================================================
import { $, $$, esc, api, icono, toast, confirmar, modal, cargando, fecha } from "../core.js";

const ETIQUETA_ESTADO = {
  ACTIVE: "activo", SUPERSEDED: "actualizado", ARCHIVED: "archivado", EXPIRED: "vencido", DELETED: "eliminado"
};

export async function memoria(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("escudo", 12)} SOLO EN ESTE EQUIPO</span>`);
  root.entra = cargando("Leyendo tu memoria…");
  await recargar(root);
}

async function recargar(root, q = "") {
  root.innerHTML = cargando("Leyendo tu memoria…");
  try {
    const datos = await api(`/api/memory${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    pintar(root, datos.recuerdos || [], datos.categorias || [], datos.configuracion || {});
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
  }
}

function pintar(root, recuerdos, categorias, configuracion) {
  const conteo = recuerdos.reduce((acc, m) => { acc[m.categoria || m.category || "personal"] = (acc[m.categoria || m.category || "personal"] || 0) + 1; return acc; }, {});
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> NUEVO RECUERDO</h3><span class="etiqueta-mini">EXPLÍCITO</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.8rem">Guarda un dato que SELAH deba tener presente. También puedes decir «recuerda que…» en el chat o por voz.</p>
          <div class="campo mt-12"><label for="memoriaTexto">Recuerdo</label>
            <input id="memoriaTexto" maxlength="240" placeholder="Ej. Estoy preparando una feria tecnológica">
          </div>
          <button class="btn btn--oro btn--bloque mt-12" id="memoriaGuardar">${icono("check", 15)} Guardar recuerdo</button>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> CONTROL Y PRIVACIDAD</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="memoriaModo">Modo de memoria</label>
            <select id="memoriaModo">
              ${["DESACTIVADA", "EXPLICITA", "SUGERENCIAS", "ASISTIDA"].map((m) => `<option value="${m}" ${(configuracion.mode || "EXPLICITA") === m ? "selected" : ""}>${m}</option>`).join("")}
            </select>
          </div>
          <div class="switch mt-8">
            <div class="switch__txt"><b>Usar recuerdos en el chat</b><small>Solo información relevante y autorizada</small></div>
            <input type="checkbox" id="memoriaEnChat" aria-label="Usar recuerdos en el chat" ${configuracion.use_in_chat !== 0 ? "checked" : ""}>
          </div>
          <button class="btn btn--chico mt-8" id="memoriaGuardarAjustes">Guardar configuración</button>
          <p class="texto-tenue mt-8">Modo inicial: solo recuerdos explícitos. Nunca se guardan contraseñas, tokens ni decisiones de permiso.</p>
          <p class="texto-tenue">Categorías activas: ${Object.keys(conteo).length ? Object.entries(conteo).map(([k, v]) => `${esc(k)} (${v})`).join(" · ") : "sin datos"}</p>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> TUS RECUERDOS</h3>
        <span class="etiqueta-mini">${recuerdos.length}</span>
      </header>
      <div class="tarjeta__cuerpo">
        <div class="fila">
          <input class="entrada" id="memoriaBuscar" placeholder="Buscar por palabra o proyecto…" value="${esc(root._q || "")}" aria-label="Buscar recuerdos">
          <button class="btn btn--chico" id="memoriaBuscarIr">Buscar</button>
          <button class="btn btn--chico btn--fantasma" id="memoriaLimpiar">Ver todos</button>
        </div>
        <div class="fila mt-8">
          <select class="entrada" id="memoriaCategoria" aria-label="Filtrar por categoría">
            <option value="">Todas las categorías</option>
            ${categorias.map((c) => `<option value="${esc(c.categoria)}">${esc(c.categoria)} (${c.total})</option>`).join("")}
          </select>
          <select class="entrada" id="memoriaEstado" aria-label="Filtrar por estado">
            ${Object.entries(ETIQUETA_ESTADO).map(([k, v]) => `<option value="${k}" ${k === "ACTIVE" ? "selected" : ""}>${v}</option>`).join("")}
          </select>
        </div>
        <div id="memoriaLista" class="mt-12">${listaHtml(recuerdos)}</div>
      </div>
    </article>`;

  $("#memoriaGuardar", root)?.addEventListener("click", async () => {
    const entrada = $("#memoriaTexto", root);
    const texto = entrada.value.trim();
    if (texto.length < 3) return toast("Escribe un recuerdo de al menos 3 caracteres.", "error");
    try {
      const datos = await api("/api/memory", { method: "POST", body: { texto } });
      entrada.value = "";
      await recargar(root, root._q || "");
      toast(datos.categoria ? `Guardado como ${datos.categoria}.` : "Recuerdo guardado.", "ok");
    } catch (error) {
      toast(error.message, "error");
    }
  });

  $("#memoriaGuardarAjustes", root)?.addEventListener("click", async () => {
    try {
      await api("/api/memory/settings", {
        method: "PUT",
        body: { mode: $("#memoriaModo", root).value, use_in_chat: $("#memoriaEnChat", root).checked }
      });
      toast("Configuración de memoria guardada.", "ok");
    } catch (error) { toast(error.message, "error"); }
  });

  $("#memoriaBuscarIr", root)?.addEventListener("click", () => {
    root._q = $("#memoriaBuscar", root).value.trim();
    recargar(root, root._q);
  });
  $("#memoriaLimpiar", root)?.addEventListener("click", () => {
    root._q = "";
    recargar(root);
  });
  $("#memoriaCategoria", root)?.addEventListener("change", async (e) => {
    const estado = $("#memoriaEstado", root).value;
    const datos = await api(`/api/memory?estado=${estado}&categoria=${encodeURIComponent(e.target.value)}&limite=100`);
    $("#memoriaLista", root).innerHTML = listaHtml(datos.recuerdos || []);
  });
  $("#memoriaEstado", root)?.addEventListener("change", async (e) => {
    const categoria = $("#memoriaCategoria", root).value;
    const datos = await api(`/api/memory?estado=${e.target.value}&categoria=${encodeURIComponent(categoria)}&limite=100`);
    $("#memoriaLista", root).innerHTML = listaHtml(datos.recuerdos || []);
  });

  $$("[data-mem-editar]", root).forEach((boton) => boton.addEventListener("click", async () => {
    const id = Number(boton.dataset.memEditar);
    const fila = recuerdos.find((m) => Number(m.id) === id);
    modal({
      titulo: "Editar recuerdo",
      ancho: "480px",
      cuerpo: `<label class="campo">Texto del recuerdo (máximo 240 caracteres)
          <textarea id="memEditarTexto" rows="4" maxlength="240" required aria-describedby="memEditarError">${esc(fila?.contenido || "")}</textarea>
        </label>
        <p id="memEditarError" class="error-campo" role="alert" aria-live="assertive"></p>`,
      acciones: [
        { texto: "Cancelar" },
        {
          texto: "Guardar", clase: "btn--oro",
          onClick: async (caja) => {
            const campo = caja.querySelector("#memEditarTexto");
            const error = caja.querySelector("#memEditarError");
            const texto = campo.value.trim();
            error.textContent = texto ? "" : "Escribe el texto del recuerdo.";
            if (!texto) { campo.focus(); return false; }
            try {
              await api(`/api/memory/${id}`, { method: "PATCH", body: { contenido: texto } });
            } catch (e) { error.textContent = e.message; return false; }
            toast("Recuerdo actualizado.", "ok");
            recargar(root, root._q || "").catch(() => {});
          }
        }
      ]
    });
  }));

  $$("[data-mem-archivar]", root).forEach((boton) => boton.addEventListener("click", async () => {
    const id = Number(boton.dataset.memArchivar);
    try {
      await api(`/api/memory/${id}`, { method: "PATCH", body: { estado: "ARCHIVED" } });
      await recargar(root, root._q || "");
      toast("Recuerdo archivado.", "ok");
    } catch (error) { toast(error.message, "error"); }
  }));

  $$("[data-mem-borrar]", root).forEach((boton) => boton.addEventListener("click", async () => {
    const id = Number(boton.dataset.memBorrar);
    if (!(await confirmar("Eliminar recuerdo", "SELAH dejará de tenerlo en cuenta y no lo reincorporará automáticamente.", "Eliminar"))) return;
    try {
      await api(`/api/memory/${id}`, { method: "DELETE" });
      await recargar(root, root._q || "");
      toast("Recuerdo eliminado.", "ok");
    } catch (error) { toast(error.message, "error"); }
  }));
}

function listaHtml(recuerdos) {
  if (!recuerdos.length) {
    return `<div class="alerta"><span>${icono("spark", 16)}</span><div>Aún no hay recuerdos en este filtro. Di «recuerda que…» o usa el formulario de arriba.</div></div>`;
  }
  return `<div class="roles">${recuerdos.map((m) => {
    const categoria = m.categoria || m.category || "personal";
    const estado = m.estado || m.status || "ACTIVE";
    const por = (m.motivos || []).slice(0, 2).join(", ");
    return `<div class="dato-linea">
      <span>
        <b>${esc(m.contenido || m.valor)}</b><br>
        <small class="texto-tenue">${esc(categoria)} · ${esc(ETIQUETA_ESTADO[estado] || estado)} · ${esc(fecha(m.updated_at || m.created_at))}</small>
        ${por ? `<br><small class="texto-tenue">Recuperado por: ${esc(por)}</small>` : ""}
        ${m.verification_status === "NO_CONFIRMADO" ? `<br><small class="texto-tenue">Sin confirmar</small>` : ""}
      </span>
      <span class="fila">
        <button class="icono-btn" data-mem-editar="${m.id}" aria-label="Editar">${icono("ajustes", 13)}</button>
        ${estado === "ACTIVE" ? `<button class="icono-btn" data-mem-archivar="${m.id}" aria-label="Archivar">${icono("doc", 13)}</button>` : ""}
        <button class="icono-btn" data-mem-borrar="${m.id}" aria-label="Eliminar">${icono("close", 14)}</button>
      </span>
    </div>`;
  }).join("")}</div>`;
}
