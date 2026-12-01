// ==========================================================
// js/views/aprendizaje.js · Aprendizaje
//   · Académico: niveles, método, plan de estudio y pomodoro
//   · Antiplagio: similitud local + fragmentos para citar
//   · Juegos: quiz, memoria y matemática rápida
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, fecha, toast, copiar,
  dona, graficoBarras, vacio, cargando
} from "../core.js";
import { NIVELES_ACADEMICO, PREGUNTAS_JUEGO } from "../data.js";

export async function aprendizaje(root, ctx) {
  if (ctx.tab.id === "academico") return academico(root, ctx);
  if (ctx.tab.id === "plagio") return plagio(root, ctx);
  return juegos(root, ctx);
}

// ==========================================================
// 1. ACADÉMICO
// ==========================================================
async function academico(root, ctx) {
  let nivel = estado.prefs.nivelAcademico || "universidad";
  if (!NIVELES_ACADEMICO.some((n) => n.id === nivel)) nivel = "universidad";
  let plan = null;
  let pomodoro = { segundos: 25 * 60, activo: false, intervalo: null, ciclos: 0 };

  root.innerHTML = `
    <div class="segmento" id="nivelAcademico" role="group" aria-label="Nivel académico">
      ${NIVELES_ACADEMICO.map((n) => `<button data-nivel="${n.id}" class="${n.id === nivel ? "on" : ""}">${icono(n.icono, 13)} ${esc(n.nombre)}</button>`).join("")}
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> MÉTODO PARA <span id="nivelNombre">${esc(nivel.toUpperCase())}</span></h3><span class="etiqueta-mini">PASO A PASO</span></header>
        <div class="tarjeta__cuerpo" id="metodoNivel"></div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> GENERAR PLAN DE ESTUDIO</h3><span class="etiqueta-mini">LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="planTema">Tema o examen</label><input id="planTema" maxlength="120" placeholder="Ej. Derivadas parciales / Entrevista técnica"></div>
          <div class="fila-campos">
            <div class="campo"><label for="planDias">Días</label><input id="planDias" type="number" min="1" max="14" value="3"></div>
            <div class="campo"><label for="planMinutos">Minutos por día</label><input id="planMinutos" type="number" min="15" max="180" step="5" value="60"></div>
          </div>
          <button class="btn btn--oro btn--bloque" id="planGenerar">${icono("spark", 15)} Armar plan</button>
          <div id="planResultado" class="mt-12"></div>
        </div>
      </article>
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> POMODORO · 25 / 5</h3><span class="etiqueta-mini" id="pomoCiclos">0 CICLOS</span></header>
        <div class="tarjeta__cuerpo pomodoro">
          <div class="pomo-tiempo" id="pomoTiempo">25:00</div>
          <p class="texto-suave" style="font-size:.76rem" id="pomoFase">Enfócate en una sola tarea. El descanso también cuenta.</p>
          <div class="fila" style="justify-content:center">
            <button class="btn btn--oro" id="pomoIniciar">${icono("play", 15)} Iniciar</button>
            <button class="btn btn--fantasma" id="pomoReiniciar">${icono("refresh", 15)} Reiniciar</button>
          </div>
          <div class="fila mt-12" style="justify-content:center">
            <button class="chip" id="pomo25">25 min</button>
            <button class="chip" id="pomo50">50 min</button>
            <button class="chip" id="pomo5">5 min pausa</button>
          </div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> PREGUNTAS A SELAH</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="columna">
            <button class="comando" data-preguntar="Explícame este tema paso a paso, con un ejemplo y una pregunta de repaso: ">${icono("cerebro", 14)} Explícame un tema paso a paso</button>
            <button class="comando" data-preguntar="Convierte este tema en un mapa conceptual de seis ramas: ">${icono("arbol", 14)} Mapa conceptual</button>
            <button class="comando" data-preguntar="Hazme tres preguntas de examen sobre este tema, de fácil a difícil: ">${icono("libro", 14)} Simulacro de examen</button>
            <button class="comando" data-preguntar="Revisa este párrafo y mejora la claridad sin cambiar mis ideas: ">${icono("doc", 14)} Mejorar mi redacción</button>
          </div>
          <p class="texto-tenue mt-8">Se abrirá la terminal de SELAH con el contexto listo para completar.</p>
        </div>
      </article>
    </div>
  `;

  function pintarNivel() {
    const datos = NIVELES_ACADEMICO.find((n) => n.id === nivel);
    $("#nivelNombre", root).textContent = datos.nombre.toUpperCase();
    $("#metodoNivel", root).innerHTML = `
      <p class="texto-suave" style="font-size:.8rem">${esc(datos.enfoque)}</p>
      <ol class="pasos mt-12">${datos.tecnicas.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
      <div class="alerta alerta--oro mt-12"><span>${icono("reloj", 15)}</span><div><b>Plan sugerido:</b> ${esc(datos.plan)}</div></div>
      <button class="btn btn--fantasma btn--bloque mt-12" data-preguntar="Diseña una rutina de estudio para nivel ${esc(datos.nombre)} sobre: ">${icono("spark", 14)} Pedir refuerzo a SELAH</button>
    `;
    $$("[data-preguntar]", root).forEach(conectarPreguntar);
  }

  function conectarPreguntar(boton) {
    boton.onclick = () => {
      document.dispatchEvent(new CustomEvent("selah:chat", { detail: { mensaje: boton.dataset.preguntar } }));
    };
  }

  $$("[data-nivel]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      nivel = boton.dataset.nivel;
      estado.prefs.nivelAcademico = nivel;
      $$("[data-nivel]", root).forEach((b) => b.classList.toggle("on", b.dataset.nivel === nivel));
      pintarNivel();
    });
  });

  $("#planGenerar", root).addEventListener("click", () => {
    const tema = $("#planTema", root).value.trim();
    const dias = Math.max(1, Math.min(14, Number($("#planDias", root).value) || 3));
    const minutos = Math.max(15, Math.min(180, Number($("#planMinutos", root).value) || 60));
    if (!tema) {
      toast("Escribe el tema primero.", "error");
      return;
    }
    plan = generarPlan(tema, dias, minutos);
    $("#planResultado", root).innerHTML = `
      <div class="plan">
        <div class="fila fila--sep"><b>${esc(plan.titulo)}</b><span class="chip chip--cel">${dias} días</span></div>
        ${plan.dias.map((d) => `
          <div class="plan-dia">
            <header><b>Día ${d.numero}</b><small>${d.minutos} min</small></header>
            <ul>${d.bloques.map((b) => `<li><span>${esc(b.tipo)}</span><b>${b.min} min</b><em>${esc(b.tarea)}</em></li>`).join("")}</ul>
          </div>`).join("")}
        <div class="fila mt-8">
          <button class="btn btn--chico" id="planCopiar">${icono("doc", 13)} Copiar plan</button>
          <button class="btn btn--chico" id="planEnviar">${icono("send", 13)} Enviar a SELAH</button>
        </div>
      </div>`;
    $("#planCopiar", root).addEventListener("click", () => copiar(planTexto(plan)));
    $("#planEnviar", root).addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("selah:chat", { detail: { mensaje: `Ayúdame a ejecutar este plan de estudio y a ajustarlo si me atraso:\n${planTexto(plan)}` } }));
    });
  });

  // Pomodoro
  const pintarPomo = () => {
    const min = Math.floor(pomodoro.segundos / 60);
    const seg = pomodoro.segundos % 60;
    $("#pomoTiempo", root).textContent = `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
    $("#pomoCiclos", root).textContent = `${pomodoro.ciclos} CICLO${pomodoro.ciclos === 1 ? "" : "S"}`;
    $("#pomoIniciar", root).innerHTML = pomodoro.activo ? `${icono("pause", 15)} Pausar` : `${icono("play", 15)} Iniciar`;
  };

  const iniciarPomo = () => {
    clearInterval(pomodoro.intervalo);
    pomodoro.intervalo = setInterval(() => {
      pomodoro.segundos--;
      if (pomodoro.segundos <= 0) {
        clearInterval(pomodoro.intervalo);
        pomodoro.activo = false;
        pomodoro.ciclos++;
        pomodoro.segundos = 25 * 60;
        toast("Ciclo completado. Levántate 5 minutos.", "ok", 6000);
        estado.vozApi?.hablar("Ciclo completado. Levántate, estira las piernas y vuelve en cinco minutos.");
        pintarPomo();
        return;
      }
      pintarPomo();
    }, 1000);
    pomodoro.activo = true;
    pintarPomo();
  };

  $("#pomoIniciar", root).addEventListener("click", () => {
    if (pomodoro.activo) {
      clearInterval(pomodoro.intervalo);
      pomodoro.activo = false;
      pintarPomo();
    } else iniciarPomo();
  });
  $("#pomoReiniciar", root).addEventListener("click", () => {
    clearInterval(pomodoro.intervalo);
    pomodoro = { ...pomodoro, activo: false, segundos: 25 * 60, intervalo: null };
    pintarPomo();
  });
  $("#pomo25", root).addEventListener("click", () => {
    clearInterval(pomodoro.intervalo);
    pomodoro = { ...pomodoro, activo: false, segundos: 25 * 60, intervalo: null };
    pintarPomo();
  });
  $("#pomo50", root).addEventListener("click", () => {
    clearInterval(pomodoro.intervalo);
    pomodoro = { ...pomodoro, activo: false, segundos: 50 * 60, intervalo: null };
    pintarPomo();
  });
  $("#pomo5", root).addEventListener("click", () => {
    clearInterval(pomodoro.intervalo);
    pomodoro = { ...pomodoro, activo: false, segundos: 5 * 60, intervalo: null };
    $("#pomoFase", root).textContent = "Pausa real: agua, estiramiento y mirada lejos.";
    pintarPomo();
  });

  ctx.alSalir(() => clearInterval(pomodoro.intervalo));
  pintarNivel();
  $$("[data-preguntar]", root).forEach(conectarPreguntar);
  pintarPomo();
}

function generarPlan(tema, dias, minutos) {
  const tipos = ["Teoría", "Práctica", "Repaso"];
  const tareas = [
    `Leer y explicar en voz alta: ${tema}`,
    "Resolver 3 ejercicios o casos sin mirar la solución",
    "Cerrar con 5 preguntas de autoevaluación",
    "Resumir en 5 líneas con tus palabras",
    "Explicárselo a alguien (o a SELAH) en 2 minutos",
    "Revisar errores y anotar la regla que falló"
  ];
  return {
    titulo: `Plan: ${tema}`,
    tema,
    dias: Array.from({ length: dias }, (_, i) => {
      const porBloque = Math.max(10, Math.round(minutos / 3 / 5) * 5);
      return {
        numero: i + 1,
        minutos,
        bloques: tipos.map((tipo, j) => ({
          tipo,
          min: porBloque,
          tarea: tareas[(i * 3 + j) % tareas.length]
        }))
      };
    })
  };
}

function planTexto(plan) {
  return `${plan.titulo}\n\n` + plan.dias.map((d) =>
    `Día ${d.numero} (${d.minutos} min)\n` + d.bloques.map((b) => `- ${b.tipo}: ${b.min} min · ${b.tarea}`).join("\n")
  ).join("\n\n");
}

// ==========================================================
// 2. ANTIPLAGIO
// ==========================================================
async function plagio(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("escudo", 12)} 100% LOCAL</span>`);
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> TEXTO A REVISAR</h3><span class="etiqueta-mini" id="plagioCuenta">0 PALABRAS</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo">
            <textarea id="plagioTexto" style="min-height:200px" placeholder="Pega aquí tu párrafo o sección (mínimo 10 palabras)…" aria-label="Texto a revisar"></textarea>
          </div>
          <div class="campo">
            <label>Fuentes para comparar (máx. 3)</label>
            <input id="fuente1" aria-label="Nombre de la fuente 1" placeholder="Nombre de la fuente 1 (ej. artículo, libro)" class="mb-8">
            <textarea id="fuente1Texto" aria-label="Texto de la fuente 1" style="min-height:70px" placeholder="Pega el texto de la fuente 1…"></textarea>
            <input id="fuente2" aria-label="Nombre de la fuente 2" placeholder="Nombre de la fuente 2" class="mt-8 mb-8">
            <textarea id="fuente2Texto" aria-label="Texto de la fuente 2" style="min-height:70px" placeholder="Pega el texto de la fuente 2…"></textarea>
            <input id="fuente3" aria-label="Nombre de la fuente 3" placeholder="Nombre de la fuente 3" class="mt-8 mb-8">
            <textarea id="fuente3Texto" aria-label="Texto de la fuente 3" style="min-height:70px" placeholder="Pega el texto de la fuente 3…"></textarea>
          </div>
          <button class="btn btn--oro btn--bloque" id="plagioAnalizar">${icono("search", 15)} Analizar originalidad</button>
          <p class="texto-tenue mt-8">Compara con frases de 5 palabras y frecuencia de términos. No reemplaza Turnitin, pero detecta copia literal antes de entregar.</p>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> RESULTADO</h3><span class="etiqueta-mini" id="plagioNivel">—</span></header>
          <div class="tarjeta__cuerpo">
            <div id="plagioResultado">${vacio("search", "Sin análisis", "Pega tu texto y al menos una fuente, y pulsa Analizar.")}</div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> HISTORIAL</h3></header>
          <div class="tarjeta__cuerpo" id="plagioHistorial">${cargando()}</div>
        </article>
      </aside>
    </div>
  `;

  const area = $("#plagioTexto", root);
  area.addEventListener("input", () => {
    const palabras = area.value.trim().split(/\s+/).filter(Boolean).length;
    $("#plagioCuenta", root).textContent = `${palabras} PALABRAS`;
  });

  $("#plagioAnalizar", root).addEventListener("click", async () => {
    const texto = area.value.trim();
    if (texto.length < 40) {
      toast("Escribe al menos 40 caracteres.", "error");
      return;
    }
    const fuentes = [];
    for (const n of [1, 2, 3]) {
      const nombre = $(`#fuente${n}`, root)?.value.trim() || `Fuente ${n}`;
      const contenido = $(`#fuente${n}Texto`, root)?.value.trim();
      if (contenido) fuentes.push({ nombre, contenido });
    }
    if (!fuentes.length) {
      toast("Agrega al menos una fuente para comparar.", "error");
      return;
    }
    try {
      const datos = await api("/api/plagiarism", { method: "POST", body: { texto, fuentes } });
      pintarResultado(datos, texto);
      cargarHistorial();
    } catch (error) {
      toast(error.message, "error");
    }
  });

  function pintarResultado(datos, texto) {
    $("#plagioNivel", root).textContent = datos.nivel.toUpperCase();
    $("#plagioResultado", root).innerHTML = `
      <div class="plagio-score">
        <canvas id="plagioDona"></canvas>
        <div>
          <b class="nivel-${datos.nivel}">${datos.score}% de coincidencia</b>
          <p>${esc(datos.veredicto)}</p>
        </div>
      </div>
      <div class="mt-12">
        ${datos.fuentes.map((f) => `
          <div class="fuente-item">
            <div class="fila fila--sep"><span>${esc(f.nombre)}</span><b>${f.score}%</b></div>
            <div class="medidor"><i style="width:${f.score}%;background:${f.score >= 60 ? "#E38A86" : f.score >= 30 ? "#E7C98F" : "#86D3A8"}"></i></div>
          </div>`).join("")}
      </div>
      ${datos.fragmentos?.length ? `
        <details class="mt-12">
          <summary class="enlace">Ver fragmentos coincidentes (${datos.fragmentos.length})</summary>
          <div class="fragmentos mt-8">${datos.fragmentos.map((f) => `<blockquote>“${esc(f.texto)}”<cite>${esc(f.fuente)}</cite></blockquote>`).join("")}</div>
        </details>` : ""}
      <div class="alerta alerta--oro mt-12"><span>${icono("alerta", 15)}</span><div>Si hay coincidencia, parafrasea con tus palabras y agrega la cita completa. El porcentaje no es una nota: es una señal para revisar.</div></div>
    `;
    dona($("#plagioDona", root), datos.score, {
      color: datos.score >= 60 ? "#E38A86" : datos.score >= 30 ? "#E7C98F" : "#86D3A8",
      etiqueta: "similitud", alto: 130
    });
  }

  async function cargarHistorial() {
    try {
      const datos = await api("/api/plagiarism");
      const caja = $("#plagioHistorial", root);
      caja.innerHTML = datos.informes.length
        ? `<ul class="lista lista--plana">${datos.informes.slice(0, 6).map((i) => `
            <li><span class="crece">${fecha(i.created_at)}</span><b>${Math.round(i.score)}%</b></li>`).join("")}</ul>`
        : `<p class="texto-tenue" style="font-size:.74rem">Aún no has analizado textos.</p>`;
    } catch {}
  }

  cargarHistorial();
}

// ==========================================================
// 3. JUEGOS
// ==========================================================
async function juegos(root, ctx) {
  let juego = "quiz";
  let indice = 0;
  let aciertos = 0;
  let respondido = false;
  let memoria = [];
  let memoriaAbierta = [];
  let memoriaMovimientos = 0;
  let matematica = null;
  let matRestante = 30;
  let matIntervalo = null;

  ctx.acciones(`<span class="chip chip--cel">${icono("spark", 12)} ENTRENA TU MENTE</span>`);

  function marco() {
    root.innerHTML = `
      <div class="segmento" id="juegoTabs">
        <button data-juego="quiz" class="${juego === "quiz" ? "on" : ""}">Quiz</button>
        <button data-juego="memoria" class="${juego === "memoria" ? "on" : ""}">Memoria</button>
        <button data-juego="mate" class="${juego === "mate" ? "on" : ""}">Matemática</button>
      </div>
      <div id="juegoArea" class="mt-16"></div>
    `;
    $$("[data-juego]", root).forEach((b) => b.addEventListener("click", () => {
      juego = b.dataset.juego;
      clearInterval(matIntervalo);
      marco();
    }));
    if (juego === "quiz") pintarQuiz();
    else if (juego === "memoria") pintarMemoria();
    else pintarMate();
  }

  function pintarQuiz() {
    const pregunta = PREGUNTAS_JUEGO[indice % PREGUNTAS_JUEGO.length];
    const area = $("#juegoArea", root);
    area.innerHTML = `
      <article class="tarjeta">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> PREGUNTA ${indice + 1} / ${PREGUNTAS_JUEGO.length}</h3>
          <span class="etiqueta-mini">${aciertos} ACIERTOS</span>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="juego-progreso mb-16">${PREGUNTAS_JUEGO.map((_, i) => `<i class="${i <= indice ? "on" : ""}"></i>`).join("")}</div>
          <h4 style="font-size:1rem;line-height:1.45">${esc(pregunta.pregunta)}</h4>
          <div class="juego-opciones">
            ${pregunta.opciones.map((op, i) => `<button class="juego-opcion" data-opcion="${i}">${esc(op)}</button>`).join("")}
          </div>
          <div id="quizFeedback" class="mt-12"></div>
        </div>
      </article>
    `;
    area.querySelectorAll("[data-opcion]").forEach((boton) => {
      boton.addEventListener("click", () => {
        if (respondido) return;
        respondido = true;
        const elegida = Number(boton.dataset.opcion);
        const correcta = elegida === pregunta.correcta;
        if (correcta) aciertos++;
        area.querySelectorAll("[data-opcion]").forEach((b, i) => {
          b.classList.toggle("correcta", i === pregunta.correcta);
          b.classList.toggle("incorrecta", i === elegida && !correcta);
          b.disabled = true;
        });
        $("#quizFeedback", area).innerHTML = `
          <div class="alerta alerta--${correcta ? "ok" : "rojo"}"><span>${icono(correcta ? "check" : "alerta", 15)}</span><div>${esc(pregunta.explicacion)}</div></div>
          <button class="btn btn--oro mt-8" id="quizSiguiente">${indice + 1 >= PREGUNTAS_JUEGO.length ? "Terminar" : "Siguiente"} ${icono("send", 14)}</button>
        `;
        $("#quizSiguiente", area).addEventListener("click", () => {
          if (indice + 1 >= PREGUNTAS_JUEGO.length) {
            toast(`Terminaste: ${aciertos} de ${PREGUNTAS_JUEGO.length}.`, "ok", 5000);
            indice = 0;
            aciertos = 0;
          } else indice++;
          respondido = false;
          pintarQuiz();
        });
      });
    });
  }

  function pintarMemoria() {
    const simbolos = ["✦", "◈", "◇", "✧"];
    const cartas = [...simbolos, ...simbolos]
      .map((s) => ({ s, id: Math.random() }))
      .sort(() => Math.random() - 0.5);
    memoria = cartas;
    memoriaAbierta = [];
    memoriaMovimientos = 0;
    const area = $("#juegoArea", root);
    area.innerHTML = `
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ENCUENTRA LOS PARES</h3><span class="etiqueta-mini" id="memoriaMov">0 MOVIMIENTOS</span></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">Voltea dos cartas. Si coinciden, se quedan. Encuentra los cuatro pares con la menor cantidad de movimientos.</p>
          <div class="memoria-grid" id="memoriaGrid">
            ${cartas.map((c, i) => `<button class="memoria-carta" data-carta="${i}" aria-label="Carta ${i + 1}"></button>`).join("")}
          </div>
          <p class="texto-tenue mt-8" id="memoriaEstado">Toca una carta para empezar.</p>
        </div>
      </article>
    `;
    area.querySelectorAll("[data-carta]").forEach((boton) => {
      boton.addEventListener("click", () => abrirCarta(Number(boton.dataset.carta), area));
    });
  }

  function abrirCarta(i, area) {
    const boton = area.querySelector(`[data-carta="${i}"]`);
    if (!boton || boton.classList.contains("abierta") || boton.disabled) return;
    boton.classList.add("abierta");
    boton.textContent = memoria[i].s;
    memoriaAbierta.push(i);
    if (memoriaAbierta.length === 2) {
      memoriaMovimientos++;
      $("#memoriaMov", area).textContent = `${memoriaMovimientos} MOVIMIENTOS`;
      const [a, b] = memoriaAbierta;
      if (memoria[a].s === memoria[b].s) {
        setTimeout(() => {
          area.querySelector(`[data-carta="${a}"]`).disabled = true;
          area.querySelector(`[data-carta="${b}"]`).disabled = true;
          memoriaAbierta = [];
          if (memoria.every((_, idx) => area.querySelector(`[data-carta="${idx}"]`).disabled)) {
            $("#memoriaEstado", area).textContent = `¡Completado en ${memoriaMovimientos} movimientos!`;
            toast("Memoria completada.", "ok");
          }
        }, 380);
      } else {
        setTimeout(() => {
          for (const idx of [a, b]) {
            const c = area.querySelector(`[data-carta="${idx}"]`);
            c.classList.remove("abierta");
            c.textContent = "";
          }
          memoriaAbierta = [];
        }, 720);
      }
    }
  }

  function pintarMate() {
    const a = 2 + Math.floor(Math.random() * 12);
    const b = 2 + Math.floor(Math.random() * 12);
    const op = ["+", "−", "×"][Math.floor(Math.random() * 3)];
    const respuesta = op === "+" ? a + b : op === "−" ? a - b : a * b;
    matematica = { texto: `${a} ${op} ${b}`, respuesta };
    matRestante = 30;
    const area = $("#juegoArea", root);
    area.innerHTML = `
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> MATEMÁTICA RÁPIDA</h3><span class="etiqueta-mini" id="mateReloj">30 s</span></header>
        <div class="tarjeta__cuerpo centro">
          <p class="texto-suave">Resuelve la operación antes de que se acabe el tiempo.</p>
          <div class="mate-operacion" id="mateOperacion">${esc(matematica.texto)}</div>
          <div class="fila" style="justify-content:center">
            <input id="mateRespuesta" type="number" inputmode="numeric" placeholder="Resultado" style="max-width:160px" aria-label="Resultado">
            <button class="btn btn--oro" id="mateComprobar">Comprobar</button>
          </div>
          <div id="mateFeedback" class="mt-12"></div>
        </div>
      </article>
    `;
    clearInterval(matIntervalo);
    matIntervalo = setInterval(() => {
      matRestante--;
      const reloj = $("#mateReloj", area);
      if (reloj) reloj.textContent = `${matRestante} s`;
      if (matRestante <= 0) {
        clearInterval(matIntervalo);
        $("#mateFeedback", area).innerHTML = `<div class="alerta alerta--rojo"><span>${icono("reloj", 15)}</span><div>Se acabó el tiempo. La respuesta era <b>${matematica.respuesta}</b>.</div></div><button class="btn btn--oro mt-8" id="mateOtra">Otra operación</button>`;
        $("#mateOtra", area)?.addEventListener("click", pintarMate);
      }
    }, 1000);

    const comprobar = () => {
      const valor = Number($("#mateRespuesta", area).value);
      if (!Number.isFinite(valor)) return;
      clearInterval(matIntervalo);
      const ok = valor === matematica.respuesta;
      $("#mateFeedback", area).innerHTML = `<div class="alerta alerta--${ok ? "ok" : "rojo"}"><span>${icono(ok ? "check" : "alerta", 15)}</span><div>${ok ? "Correcto. Siguiente." : `Casi. La respuesta era <b>${matematica.respuesta}</b>.`}</div></div><button class="btn btn--oro mt-8" id="mateOtra">Otra operación</button>`;
      $("#mateOtra", area)?.addEventListener("click", pintarMate);
    };
    $("#mateComprobar", area).addEventListener("click", comprobar);
    $("#mateRespuesta", area).addEventListener("keydown", (e) => { if (e.key === "Enter") comprobar(); });
    setTimeout(() => $("#mateRespuesta", area)?.focus(), 100);
  }

  marco();
  ctx.alSalir(() => clearInterval(matIntervalo));
}
