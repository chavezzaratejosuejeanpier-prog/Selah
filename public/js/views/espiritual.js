// ==========================================================
// js/views/espiritual.js · Guía Espiritual
//   · Devocional diario, lectura guiada, oración breve,
//     principios aplicados y concordancia temática.
//   · Usa la IA configurada; si no hay clave, funciona en local.
//   · Respeta todas las creencias: nunca impone ni inventa citas.
// ==========================================================
import {
  $, $$, esc, api, estado, icono, fecha, toast, copiar
} from "../core.js";

// Paráfrasis de referencias conocidas. No se inventan citas ni autores.
const VERSOS = [
  { ref: "Salmo 46:10", tema: "calma", texto: "Haz silencio un momento y reconoce que Dios es Dios." },
  { ref: "Salmo 23:1", tema: "cuidado", texto: "Dios me cuida como un pastor a sus ovejas; nada me falta." },
  { ref: "Josué 1:9", tema: "temor", texto: "Sé fuerte y valiente; no tengas miedo, porque Dios va contigo." },
  { ref: "Isaías 41:10", tema: "temor", texto: "No temas, que estoy contigo; yo te doy fuerzas y te sostengo." },
  { ref: "Filipenses 4:13", tema: "fortaleza", texto: "Todo lo puedo con la fuerza que Cristo me da." },
  { ref: "Jeremías 29:11", tema: "esperanza", texto: "Dios tiene planes de paz y de esperanza para tu futuro." },
  { ref: "Proverbios 3:5-6", tema: "decisiones", texto: "Confía en Dios con todo tu corazón y él guiará tus caminos." },
  { ref: "Mateo 11:28", tema: "cansancio", texto: "Vengan a mí los cansados y agobiados, y yo les daré descanso." },
  { ref: "Salmo 119:105", tema: "decisiones", texto: "Tu palabra es lámpara para mis pasos y luz en mi camino." },
  { ref: "Colosenses 3:23", tema: "trabajo", texto: "Hagan lo que hagan, háganlo de corazón, como para Dios." },
  { ref: "Eclesiastés 3:1", tema: "tiempo", texto: "Todo tiene su tiempo, y hay un momento para cada cosa bajo el cielo." },
  { ref: "Santiago 1:5", tema: "estudio", texto: "Si a alguien le falta sabiduría, pídala con fe y se le dará." }
];
const TEMAS = ["calma", "temor", "esperanza", "decisiones", "trabajo", "estudio", "cansancio", "cuidado", "fortaleza", "tiempo"];

export async function espiritual(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("escudo", 12)} RESPETO & PRIVACIDAD</span>`);
  if (ctx.tab.id === "devocional") return devocional(root, ctx);
  if (ctx.tab.id === "lectura") return lectura(root, ctx);
  if (ctx.tab.id === "oracion") return oracion(root, ctx);
  if (ctx.tab.id === "principios") return principios(root, ctx);
  return concordancia(root, ctx);
}

// ---------- helpers ----------
async function pedir(mensaje) {
  const datos = await api("/api/chat", {
    method: "POST",
    body: { mensaje, modulo: "Guía Espiritual" }
  });
  return String(datos.respuesta || datos.reply || "").trim();
}

function cajaResultado(id, { titulo = "Respuesta", texto = "", nota = "" } = {}) {
  return `
    <div class="alerta mt-12" id="${id}">
      <span>${icono("spark", 16)}</span>
      <div>
        <b>${esc(titulo)}</b>
        <p class="texto-suave mt-8" style="white-space:pre-wrap">${esc(texto || "Escribe algo arriba y pulsa el botón para comenzar.")}</p>
        ${nota ? `<small class="texto-tenue">${esc(nota)}</small>` : ""}
        <div class="fila mt-8">
          <button class="btn btn--chico" data-hablar="${id}">${icono("onda", 13)} Leer en voz</button>
          <button class="btn btn--chico" data-copiar-texto="${id}">${icono("doc", 13)} Copiar</button>
        </div>
      </div>
    </div>`;
}

function conectarAcciones(root) {
  $$('[data-hablar]', root).forEach((boton) => {
    boton.addEventListener("click", () => {
      const texto = $(`#${boton.dataset.hablar} p`, root)?.textContent || "";
      if (texto) estado.vozApi?.hablar(texto);
    });
  });
  $$('[data-copiar-texto]', root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const texto = $(`#${boton.dataset.copiarTexto} p`, root)?.textContent || "";
      if (texto) { await copiar(texto); toast("Copiado al portapapeles.", "ok", 2200); }
    });
  });
}

function versoDelDia() {
  const dias = Math.floor(Date.now() / 86400000);
  return VERSOS[dias % VERSOS.length];
}

// ---------- 1. DEVOCIONAL ----------
async function devocional(root, ctx) {
  const v = versoDelDia();
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> PALABRA DE PAZ · HOY</h3><span class="etiqueta-mini">${esc(fecha(new Date().toISOString()))}</span></header>
        <div class="tarjeta__cuerpo">
          <blockquote class="versiculo" style="font-size:1.05rem">“${esc(v.texto)}”</blockquote>
          <p class="texto-tenue mt-8">${esc(v.ref)} · paráfrasis</p>
          <div class="fila mt-12">
            <button class="btn btn--oro btn--chico" id="devLeer">${icono("onda", 14)} Leer en voz</button>
            <button class="btn btn--chico" id="devCopiar">${icono("doc", 14)} Copiar</button>
          </div>
          <p class="texto-suave mt-12" style="font-size:.78rem">Una pausa para reflexionar. Puedes leer el pasaje completo en tu Biblia.</p>
        </div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> REFLEXIÓN PARA TU DÍA</h3><span class="etiqueta-mini">IA / LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo">
            <label for="devSituacion">¿Qué trayecto traes hoy? (opcional)</label>
            <input id="devSituacion" maxlength="160" placeholder="Ej. un examen, un trabajo, cansancio">
          </div>
          <button class="btn btn--oro mt-12" id="devPedir">${icono("spark", 15)} Pedir reflexión a SELAH</button>
          ${cajaResultado("devResultado", { titulo: "Reflexión", texto: "Escribe tu situación y pulsa el botón.", nota: "Máximo 140 palabras. No diagnostica ni impone creencias." })}
        </div>
      </article>
    </div>`;

  $("#devLeer", root)?.addEventListener("click", () => estado.vozApi?.hablar(`${v.texto} ${v.ref}.`));
  $("#devCopiar", root)?.addEventListener("click", async () => { await copiar(`“${v.texto}” — ${v.ref} (paráfrasis)`); toast("Copiado.", "ok", 2000); });
  $("#devPedir", root)?.addEventListener("click", async (e) => {
    const boton = e.currentTarget;
    boton.disabled = true;
    const p = $("#devResultado p", root);
    if (p) p.textContent = "Preparando una reflexión…";
    const situacion = $("#devSituacion", root)?.value.trim();
    const mensaje = `Breve reflexión espiritual para hoy sobre ${v.ref} (${v.texto}).${situacion ? ` Mi situación: ${situacion}.` : ""} Máximo 100 palabras. Si no soy creyente, ofrece también una lectura laica.`;
    try {
      const texto = await pedir(mensaje);
      if (p) p.textContent = texto || "No obtuve respuesta. Intenta de nuevo.";
    } catch (error) {
      if (p) p.textContent = `Reflexión local: ${v.texto} Una pausa breve puede ordenar el día. ${situacion ? "Empieza por lo más pequeño y avanza." : ""}`;
    } finally { boton.disabled = false; }
  });
  conectarAcciones(root);
}

// ---------- 2. LECTURA GUIADA ----------
async function lectura(root, ctx) {
  const pasos = [
    "Lee el pasaje despacio, en voz baja si puedes.",
    "Subraya una frase que te hable hoy.",
    "Escríbela con tus palabras en una línea.",
    "Piensa en una acción pequeña que puedas hacer antes de dormir."
  ];
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> LECTURA GUIADA</h3><span class="etiqueta-mini">4 PASOS</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="lecPasaje">Pasaje o tema</label><input id="lecPasaje" maxlength="120" placeholder="Ej. Salmo 23, Filipenses 4:6-7"></div>
          <ol class="pasos mt-12">${pasos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
          <button class="btn btn--oro mt-12" id="lecPedir">${icono("spark", 15)} Guiarme paso a paso</button>
          ${cajaResultado("lecResultado", { titulo: "Guía", texto: "Escribe un pasaje y te lo explico en cuatro pasos.", nota: "La referencia se cita solo si es conocida; nunca se inventa." })}
        </div>
      </article>
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> MÉTODO DE LECTURA</h3><span class="etiqueta-mini">SENCILLO</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave">Lee → subraya → parafrasea → aplica. Cuatro minutos bastan.</p>
          <div class="alerta mt-12"><span>${icono("escudo", 15)}</span><div>Si el pasaje no aparece en la memoria de SELAH, te lo dice y te sugiere buscarlo en tu Biblia. No inventa citas.</div></div>
          <div class="fila mt-12">
            <button class="btn btn--chico" id="lecAleatorio">${icono("libro", 14)} Sugerir un pasaje</button>
          </div>
          <p class="texto-tenue mt-8" id="lecSugerencia"></p>
        </div>
      </article>
    </div>`;

  $("#lecAleatorio", root)?.addEventListener("click", () => {
    const v = VERSOS[Math.floor(Math.random() * VERSOS.length)];
    $("#lecSugerencia", root).textContent = `${v.ref} — ${v.texto}`;
    $("#lecPasaje", root).value = v.ref;
  });
  $("#lecPedir", root)?.addEventListener("click", async (e) => {
    const boton = e.currentTarget;
    const pasaje = $("#lecPasaje", root)?.value.trim();
    if (!pasaje) { toast("Escribe un pasaje o tema.", "error"); return; }
    boton.disabled = true;
    const p = $("#lecResultado p", root);
    if (p) p.textContent = "Leyendo contigo…";
    try {
      const texto = await pedir(`Guía de lectura en cuatro pasos para "${pasaje}". Cita la referencia solo si la conoces con certeza; si no, dilo y propón buscarla. Máximo 120 palabras.`);
      if (p) p.textContent = texto || `${pasos.join(" ")} Busca ${pasaje} en tu Biblia para leerlo completo.`;
    } catch {
      if (p) p.textContent = `${pasos.join(" ")} Busca ${pasaje} en tu Biblia para leerlo completo.`;
    } finally { boton.disabled = false; }
  });
  conectarAcciones(root);
}

// ---------- 3. ORACIÓN ----------
async function oracion(root, ctx) {
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ORACIÓN BREVE</h3><span class="etiqueta-mini">TU TONO</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="oraIntencion">Intención</label><input id="oraIntencion" maxlength="180" placeholder="Ej. tranquilidad para mi examen"></div>
          <div class="campo mt-8">
            <label for="oraTono">Tono</label>
            <select id="oraTono">
              <option value="gratitud">Gratitud</option>
              <option value="fortaleza">Fortaleza</option>
              <option value="intercesion">Intercesión por otra persona</option>
              <option value="laica">Reflexión laica (sin invocar a Dios)</option>
            </select>
          </div>
          <button class="btn btn--oro mt-12" id="oraPedir">${icono("spark", 15)} Escribir oración</button>
          ${cajaResultado("oraResultado", { titulo: "Oración", texto: "Escribe una intención y elige un tono.", nota: "Breve, en primera persona y sin fórmulas rígidas. Nadie te la impone." })}
        </div>
      </article>
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> SI PREFIERES, SIN ORACIÓN</h3><span class="etiqueta-mini">LAICO</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave">La guía espiritual también puede ser una pausa laica: respirar, nombrar lo que sientes y elegir un paso amable.</p>
          <button class="btn btn--chico mt-12" id="oraPausa">${icono("corazon", 14)} Dar una pausa laica</button>
          <p class="texto-tenue mt-8" id="oraPausaTexto"></p>
        </div>
      </article>
    </div>`;

  $("#oraPausa", root)?.addEventListener("click", () => {
    $("#oraPausaTexto", root).textContent = "Inspira profundo. Nombra en silencio lo que sientes. Elige una acción pequeña y amable contigo mismo. Eso también es espiritualidad.";
  });
  $("#oraPedir", root)?.addEventListener("click", async (e) => {
    const boton = e.currentTarget;
    const intencion = $("#oraIntencion", root)?.value.trim();
    if (!intencion) { toast("Escribe una intención.", "error"); return; }
    const tono = $("#oraTono", root)?.value;
    boton.disabled = true;
    const p = $("#oraResultado p", root);
    if (p) p.textContent = "Escribiendo…";
    const instruccion = tono === "laica"
      ? `Escribe una reflexión laica breve (máximo 90 palabras) sobre ${intencion}, sin invocar a Dios.`
      : `Escribe una oración breve (máximo 90 palabras) de ${tono} por ${intencion}. En primera persona, sin fórmulas rígidas.`;
    try {
      const texto = await pedir(instruccion);
      if (p) p.textContent = texto || `Hoy pido calma para ${intencion}. Gracias por lo que puedo aprender incluso en los días difíciles.`;
    } catch {
      if (p) p.textContent = `Hoy pido calma para ${intencion}. Un paso a la vez. Gracias por la fuerza de seguir.`;
    } finally { boton.disabled = false; }
  });
  conectarAcciones(root);
}

// ---------- 4. PRINCIPIOS ----------
async function principios(root, ctx) {
  root.innerHTML = `
    <article class="tarjeta tarjeta--hud">
      <header class="tarjeta__cab"><h3><span class="led"></span> PRINCIPIOS APLICADOS</h3><span class="etiqueta-mini">SITUACIÓN REAL</span></header>
      <div class="tarjeta__cuerpo">
        <p class="texto-suave" style="font-size:.8rem">Cuenta una situación cotidiana y SELAH propone un principio espiritual concretado en un paso pequeño. Sin sermones y sin imponer creencias.</p>
        <div class="campo mt-12"><label for="prinSituacion">Tu situación</label><textarea id="prinSituacion" maxlength="500" placeholder="Ej. discutí con un compañero y no sé cómo resolverlo"></textarea></div>
        <div class="fila mt-8">
          <button class="btn btn--oro" id="prinPedir">${icono("spark", 15)} Aplicar un principio</button>
          <button class="btn btn--chico" id="prinEjemplo">Ver ejemplo</button>
        </div>
        ${cajaResultado("prinResultado", { titulo: "Orientación", texto: "Cuenta tu situación y pulsa el botón.", nota: "No sustituye orientación profesional ni diagnóstico." })}
      </div>
    </article>`;

  $("#prinEjemplo", root)?.addEventListener("click", () => { $("#prinSituacion", root).value = "Tengo mucho trabajo y siento que no llego a todo."; });
  $("#prinPedir", root)?.addEventListener("click", async (e) => {
    const boton = e.currentTarget;
    const situacion = $("#prinSituacion", root)?.value.trim();
    if (!situacion) { toast("Cuenta tu situación.", "error"); return; }
    boton.disabled = true;
    const p = $("#prinResultado p", root);
    if (p) p.textContent = "Pensando en un paso amable…";
    try {
      const texto = await pedir(`Situación: ${situacion}. Ofrece un principio espiritual breve aplicado a este caso y UN paso concreto. Máximo 110 palabras. Si la persona no es creyente, da una versión laica equivalente. No juzgues.`);
      if (p) p.textContent = texto || "Una pausa y una conversación honesta suelen abrir el camino. Empieza por una acción pequeña.";
    } catch {
      if (p) p.textContent = "Escucha antes de responder. Elige una acción pequeña que esté a tu alcance hoy. Ese es el principio: paso a paso, sin prisa.";
    } finally { boton.disabled = false; }
  });
  conectarAcciones(root);
}

// ---------- 5. CONCORDANCIA ----------
async function concordancia(root, ctx) {
  root.innerHTML = `
    <article class="tarjeta">
      <header class="tarjeta__cab"><h3><span class="led"></span> CONCORDANCIA TEMÁTICA</h3><span class="etiqueta-mini">${VERSOS.length} REFERENCIAS</span></header>
      <div class="tarjeta__cuerpo">
        <p class="texto-suave" style="font-size:.8rem">Busca por tema y abre tu Biblia para leer el pasaje completo. Son paráfrasis, no citas textuales.</p>
        <div class="segmento mt-12" id="temasConcordancia" role="group" aria-label="Temas">
          ${TEMAS.map((t) => `<button data-tema="${t}">${esc(t)}</button>`).join("")}
        </div>
        <div class="mt-12" id="listaConcordancia"></div>
      </div>
    </article>`;

  function pintar(tema) {
    const caja = $("#listaConcordancia", root);
    if (!caja) return;
    const lista = tema ? VERSOS.filter((v) => v.tema === tema) : VERSOS;
    caja.innerHTML = lista.length
      ? lista.map((v) => `
          <div class="dato-linea">
            <span>${esc(v.ref)}</span>
            <b style="max-width:70%; text-align:right">${esc(v.texto)}</b>
          </div>`).join("")
      : `<p class="texto-tenue">Sin resultados para ese tema.</p>`;
    $$('#temasConcordancia button', root).forEach((b) => b.classList.toggle("on", b.dataset.tema === tema));
  }
  $$('#temasConcordancia button', root).forEach((b) => b.addEventListener("click", () => pintar(b.dataset.tema)));
  pintar(null);
}
