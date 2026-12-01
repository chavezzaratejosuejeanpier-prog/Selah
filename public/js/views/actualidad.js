// ==========================================================
// js/views/actualidad.js · P0: Noticias al día + Búsqueda hablada
//   · Noticias: Google News RSS (sin clave), se leen en voz.
//   · Búsqueda: Wikipedia / Google News, respuesta corta hablada.
// ==========================================================
import { $, $$, esc, api, estado, icono, toast, copiar, hace, urlExterna } from "../core.js";

export async function actualidad(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("globo", 12)} DATOS REALES</span>`);
  if (ctx.tab.id === "buscar") return buscar(root, ctx);
  return noticias(root, ctx);
}

// ---------- 1. NOTICIAS ----------
async function noticias(root, ctx) {
  const temas = ["", "Perú", "tecnología", "educación", "clima", "economía", "deportes"];
  let tema = "";

  root.innerHTML = `
    <article class="tarjeta tarjeta--hud">
      <header class="tarjeta__cab"><h3><span class="led"></span> NOTICIAS AL DÍA</h3><span class="etiqueta-mini">GOOGLE NEWS RSS</span></header>
      <div class="tarjeta__cuerpo">
        <div class="segmento" id="temasNoticias" role="group" aria-label="Temas">
          ${temas.map((t) => `<button data-tema="${esc(t)}" class="${t === tema ? "on" : ""}">${t ? esc(t) : "General"}</button>`).join("")}
        </div>
        <div class="fila mt-12">
          <button class="btn btn--oro" id="notLeer">${icono("onda", 15)} Leer titulares</button>
          <button class="btn btn--chico" id="notActualizar">${icono("refresh", 14)} Actualizar</button>
        </div>
        <div class="mt-12" id="notLista"><p class="texto-tenue">Cargando titulares…</p></div>
        <p class="texto-tenue mt-8">Fuente: Google News RSS. Los títulos son de sus respectivos medios; SELAH solo los resume y los lee en voz.</p>
      </div>
    </article>`;

  async function cargar() {
    const lista = $("#notLista", root);
    if (!lista) return;
    lista.innerHTML = `<p class="texto-tenue">Cargando titulares…</p>`;
    try {
      const datos = await api(`/api/news?limite=10&tema=${encodeURIComponent(tema)}`);
      const items = datos.items || [];
      if (!items.length) { lista.innerHTML = `<p class="texto-tenue">No hay titulares ahora.</p>`; return; }
      lista.innerHTML = items.map((n, i) => `
        <div class="feed__item" data-noticia="${i}">
          <span class="feed__punto ${i % 2 ? "cyan" : "oro"}"></span>
          <div class="feed__txt">
            <div class="feed__meta"><span>${esc(n.fuente || "Fuente")}</span><small>${esc(hace(n.fecha))}</small></div>
            <p>${esc(n.titulo)}</p>
            <div class="fila mt-8">
              <button class="btn btn--chico" data-leer="${i}">${icono("onda", 12)} Leer</button>
              <button class="btn btn--chico" data-abrir="${i}">${icono("link", 12)} Abrir</button>
            </div>
          </div>
        </div>`).join("");
      $$("[data-leer]", root).forEach((b) => b.addEventListener("click", () => {
        estado.vozApi?.hablar(items[Number(b.dataset.leer)].titulo);
      }));
      $$("[data-abrir]", root).forEach((b) => b.addEventListener("click", () => {
        const enlace = urlExterna(items[Number(b.dataset.abrir)]?.enlace);
        if (enlace) window.open(enlace, "_blank", "noopener,noreferrer");
      }));
      $("#notLeer", root).dataset.items = JSON.stringify(items.map((n) => n.titulo));
    } catch (error) {
      lista.innerHTML = `<div class="alerta alerta--oro"><span>${icono("alerta", 15)}</span><div>No pude cargar las noticias: ${esc(error.message)}</div></div>`;
    }
  }

  $$('#temasNoticias button', root).forEach((b) => b.addEventListener("click", () => {
    tema = b.dataset.tema;
    $$('#temasNoticias button', root).forEach((x) => x.classList.toggle("on", x === b));
    cargar();
  }));
  $("#notActualizar", root)?.addEventListener("click", cargar);
  $("#notLeer", root)?.addEventListener("click", () => {
    const items = JSON.parse($("#notLeer", root)?.dataset.items || "[]");
    if (!items.length) { toast("Carga las noticias primero.", "error"); return; }
    estado.vozApi?.hablar(`Estas son las noticias de ${tema || "hoy"}. ${items.slice(0, 5).join(". ")}`);
  });
  await cargar();
}

// ---------- 2. BÚSQUEDA INTELIGENTE ----------
async function buscar(root, ctx) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> PREGUNTA CON TUS PALABRAS</h3><span class="etiqueta-mini">RESPUESTA HABLADA</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="buscarTexto">¿Qué quieres saber?</label><input id="buscarTexto" maxlength="200" placeholder="Ej. ¿Qué es la inteligencia artificial?"></div>
          <div class="fila mt-8" id="buscarSugerencias">
            ${["¿Qué es la inteligencia artificial?", "¿Qué es un sismo?", "Clima en Piura", "Cómo estudiar mejor"]
              .map((s) => `<button class="btn btn--chico" data-sugerencia="${esc(s)}">${esc(s)}</button>`).join("")}
          </div>
          <button class="btn btn--oro mt-12" id="buscarIr">${icono("search", 15)} Buscar y responder</button>
          <div class="alerta mt-12" id="buscarResultado">
            <span>${icono("spark", 16)}</span>
            <div>
              <b id="buscarTitulo">Listo para buscar</b>
              <p class="texto-suave mt-8" id="buscarTextoRespuesta">Escribe una pregunta y SELAH te responderá en voz alta con un resumen corto.</p>
              <div class="fila mt-8">
                <button class="btn btn--chico" id="buscarLeer">${icono("onda", 13)} Repetir en voz</button>
                <button class="btn btn--chico" id="buscarCopiar">${icono("doc", 13)} Copiar</button>
              </div>
            </div>
          </div>
        </div>
      </article>
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> CÓMO FUNCIONA</h3><span class="etiqueta-mini">LOCAL + PÚBLICO</span></header>
        <div class="tarjeta__cuerpo">
          <ol class="pasos">
            <li>Escribes o dices la pregunta.</li>
            <li>SELAH consulta Wikipedia primero.</li>
            <li>Si no hay resumen, busca titulares recientes.</li>
            <li>Te devuelve un texto corto y lo lee en voz.</li>
          </ol>
          <div class="alerta mt-12"><span>${icono("escudo", 15)}</span><div>Tu pregunta se usa solo para la consulta. No se guarda como mensaje personal ni se envía a tus cuentas.</div></div>
        </div>
      </article>
    </div>`;

  $$('[data-sugerencia]', root).forEach((b) => b.addEventListener("click", () => {
    $("#buscarTexto", root).value = b.dataset.sugerencia;
  }));

  async function buscarAhora() {
    const q = $("#buscarTexto", root)?.value.trim();
    if (!q) { toast("Escribe qué quieres buscar.", "error"); return; }
    const titulo = $("#buscarTitulo", root);
    const respuesta = $("#buscarTextoRespuesta", root);
    if (titulo) titulo.textContent = "Buscando…";
    if (respuesta) respuesta.textContent = "Consultando fuentes públicas…";
    try {
      const datos = await api(`/api/search?q=${encodeURIComponent(q)}`);
      if (titulo) titulo.textContent = `${datos.titulo || q} · ${datos.fuente || ""}`;
      if (respuesta) respuesta.textContent = datos.texto || "No encontré una respuesta clara.";
      estado.vozApi?.hablar(datos.texto || "No encontré una respuesta clara.");
    } catch (error) {
      if (titulo) titulo.textContent = "Sin resultados";
      if (respuesta) respuesta.textContent = error.message;
    }
  }

  $("#buscarIr", root)?.addEventListener("click", buscarAhora);
  $("#buscarTexto", root)?.addEventListener("keydown", (e) => { if (e.key === "Enter") buscarAhora(); });
  $("#buscarLeer", root)?.addEventListener("click", () => {
    estado.vozApi?.hablar($("#buscarTextoRespuesta", root)?.textContent || "");
  });
  $("#buscarCopiar", root)?.addEventListener("click", async () => {
    await copiar($("#buscarTextoRespuesta", root)?.textContent || "");
    toast("Copiado.", "ok", 2000);
  });
}
