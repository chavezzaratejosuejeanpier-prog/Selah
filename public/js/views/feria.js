// ==========================================================
// js/views/feria.js · Sala de Crisis (Modo Feria)
// Una demo de 90 segundos que combina datos reales (lluvia,
// sismos, minería) con una narrativa para docentes y jurados.
// Todo se puede detener y repetir. Nada se envía a la nube.
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, hora, hace, toast, cargando
} from "../core.js";
import { badgeFuente } from "../fuentes.js";
import { abrirProtocolo } from "../protocolo.js";

const PASOS = [
  { desde: 0, hasta: 12, titulo: "Contexto", texto: "SELAH corre en esta computadora. Sin nube obligatoria: tus datos viven en selah.db." },
  { desde: 12, hasta: 32, titulo: "Lluvia extrema", texto: "El pronóstico de Open-Meteo se consulta en vivo. Si marca lluvia alta, SELAH prioriza el aviso y sugiere ruta alta." },
  { desde: 32, hasta: 52, titulo: "Sismo", texto: "Los sismos del feed de USGS se cruzan con magnitud, profundidad y alerta de tsunami." },
  { desde: 52, hasta: 72, titulo: "Minería", texto: "La telemetría simulada detecta vibración y material particulado fuera de rango. Las ubicaciones son reales." },
  { desde: 72, hasta: 90, titulo: "Cierre", texto: "Un solo panel: voz, bienestar, riesgo y decisiones. Todo auditado y local." }
];

export async function feria(root, ctx) {
  ctx.acciones(`<span class="chip chip--oro">${icono("spark", 12)} MODO JURADO</span> ${badgeFuente("demo")}`);

  root.innerHTML = cargando("Preparando la sala de crisis…");

  const [clima, sismos, mineria] = await Promise.all([
    api("/api/weather").catch(() => null),
    api("/api/quakes?min=4.5").catch(() => null),
    api("/api/mining/live").catch(() => null)
  ]);

  const lluvia = clima?.porDia?.precipitation_probability_max?.[0] ?? null;
  const sismo = sismos?.sismos?.[0] || null;
  const criticos = (mineria?.sitios || []).filter((s) => s.alerta === "crítico").length;
  const sitios = mineria?.sitios || [];

  root.innerHTML = `
    <section class="feria">
      <header class="feria__cab">
        <div>
          <span class="eyebrow">SELAH · SALA DE CRISIS</span>
          <h3>DEMO EN VIVO · 90 SEGUNDOS</h3>
          <span class="chip chip--alerta">SIMULACIÓN — EJERCICIO DEMOSTRATIVO</span>
        </div>
        <div class="fila">
          <span class="chip chip--cel" id="feriaEstado">LISTO</span>
          <button class="btn btn--oro" id="feriaProtocolo">${icono("spark", 15)} Protocolo de presentación</button>
          <button class="btn" id="feriaIniciar">${icono("play", 15)} Iniciar demo</button>
          <button class="btn btn--fantasma" id="feriaDetener" disabled>${icono("pause", 15)} Detener</button>
          <button class="btn btn--fantasma" id="feriaPantalla">${icono("grid", 15)} Pantalla completa</button>
        </div>
      </header>

      <div class="feria__cuerpo">
        <div class="feria__escenario">
          <div class="feria-reloj" id="feriaReloj">01:30</div>
          <div class="feria-alerta" id="feriaAlerta">SISTEMA EN CALMA</div>
          <canvas id="feriaRadar" aria-label="Radar de la sala de crisis"></canvas>
          <div class="feria-pie">
            <span>© OpenStreetMap · USGS · Open-Meteo</span>
            <span id="feriaFase">FASE 0 / 5</span>
          </div>
        </div>

        <aside class="feria__panel">
          <div class="feria-pasos" id="feriaPasos">
            ${PASOS.map((p, i) => `
              <div class="feria__paso" data-paso="${i}">
                <i>${i + 1}</i>
                <div>
                  <b>${esc(p.titulo)}</b>
                  <span>${esc(p.texto)}</span>
                </div>
              </div>`).join("")}
          </div>

          <div class="feria-metricas">
            <div class="feria-metrica"><b id="feriaLluvia">${lluvia === null ? "—" : `${lluvia}%`}</b><small>Lluvia hoy</small><em class="origen origen--real">Real</em></div>
            <div class="feria-metrica"><b id="feriaSismo">${sismo ? "M" + Number(sismo.magnitud).toFixed(1) : "—"}</b><small>Último sismo</small><em class="origen origen--real">Real</em></div>
            <div class="feria-metrica feria-metrica--sim"><b id="feriaCriticos">${criticos}</b><small>Sensores críticos</small><em class="origen origen--sim">Simulado</em></div>
            <div class="feria-metrica"><b id="feriaRespuesta">—</b><small>Respuesta</small><em class="origen">Medida local</em></div>
          </div>

          <div class="fila">
            <button class="btn btn--chico ${estado.prefs.feriaNarracion === false ? "" : "btn--oro"}" id="feriaNarracion">
              ${icono("onda", 14)} Narración: <span id="feriaNarracionTxt">${estado.prefs.feriaNarracion === false ? "OFF" : "ON"}</span>
            </button>
            <button class="btn btn--chico" id="feriaReiniciar">${icono("refresh", 14)} Reiniciar</button>
          </div>

          <div class="alerta alerta--oro">
            <span>${icono("escudo", 15)}</span>
            <div><b>Transparencia:</b> lluvia y sismos son datos reales de APIs públicas. La telemetría minera es simulada sobre ubicaciones reales. El pulso por cámara es experimental.</div>
          </div>
        </aside>
      </div>
    </section>

    <div class="grid-3 mt-16">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ${clima ? "DATO REAL · LLUVIA" : "LLUVIA · SIN DATO"}</h3></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">${lluvia === null ? "Open-Meteo no devolvió datos; la demo no inventa cifras." : `${lluvia}% de probabilidad máxima para ${esc(estado.prefs.ciudad || "tu zona")}. ${lluvia >= 70 ? "Escenario ideal para el aviso de la demo." : "Puedes usar el escenario simulado si el clima está seco."}`}</p>
          <button class="btn btn--fantasma btn--bloque mt-8" data-ir="territorio/clima">Ver detalle del clima ›</button>
        </div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> ${sismo ? "DATO REAL · SISMO" : "SISMO · SIN DATO"}</h3></header>
        <div class="tarjeta__cuerpo">
          <p class="texto-suave" style="font-size:.78rem">${sismo ? `M${Number(sismo.magnitud).toFixed(1)} · ${esc(sismo.lugar)} · ${hace(sismo.hora)}` : "USGS no devolvió eventos ahora."}</p>
          <button class="btn btn--fantasma btn--bloque mt-8" data-ir="territorio/sismos">Abrir monitor sísmico ›</button>
        </div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> QUÉ DEMUESTRA</h3></header>
        <div class="tarjeta__cuerpo">
          <ul class="lista lista--plana">
            <li>${icono("check", 13)} <span class="crece">Voz e IA local, sin depender de la nube</span></li>
            <li>${icono("check", 13)} <span class="crece">Datos reales de riesgo en segundos</span></li>
            <li>${icono("check", 13)} <span class="crece">Privacidad y auditoría desde el diseño</span></li>
          </ul>
        </div>
      </article>
    </div>
  `;

  $$("[data-ir]", root).forEach((b) => b.addEventListener("click", () => {
    const [m, t] = b.dataset.ir.split("/");
    ir(m, t);
  }));

  const canvas = $("#feriaRadar", root);
  const ctx2d = canvas.getContext("2d");
  let animando = true;
  let fase = 0;
  let restante = 90;
  let intervalo = null;
  let narracion = estado.prefs.feriaNarracion !== false;
  let t = 0;

  function dimensionar() {
    const caja = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(caja.width * dpr);
    canvas.height = Math.round(caja.height * dpr);
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: caja.width, h: caja.height };
  }

  // Un solo ciclo: cuadro guarda el rAF pendiente (0 = ninguno). Oculta → se pausa; visible → reanudar() lo retoma.
  let cuadro = 0;
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reanudar = () => { if (animando && !document.hidden && !cuadro) cuadro = requestAnimationFrame(dibujar); };
  let dim = dimensionar();
  const observador = new ResizeObserver(() => { dim = dimensionar(); reanudar(); }); // redimensionar borra el lienzo
  observador.observe(canvas.parentElement);

  const gotas = Array.from({ length: 60 }, () => ({
    x: Math.random(), y: Math.random(), v: 0.002 + Math.random() * 0.004, l: 2 + Math.random() * 6
  }));

  // Por tiempo y como máximo ~60 cuadros/s (como la esfera, Fase 12.4): misma velocidad en pantallas de 60 y 144 Hz.
  let previo = 0;
  function dibujar(ahora = 0) {
    cuadro = 0;
    if (!animando || document.hidden) { previo = 0; return; }
    if (previo && ahora - previo < 13.3) { cuadro = requestAnimationFrame(dibujar); return; }
    const k = previo ? Math.min((ahora - previo) / (1000 / 60), 4) : 1;
    previo = ahora;
    t += 0.016 * k;
    const { w, h } = dim;
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.34;
    ctx2d.clearRect(0, 0, w, h);

    // Fondo
    const grad = ctx2d.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.7);
    grad.addColorStop(0, "rgba(9,26,42,.92)");
    grad.addColorStop(1, "rgba(3,10,18,.98)");
    ctx2d.fillStyle = grad;
    ctx2d.fillRect(0, 0, w, h);

    // Retícula
    ctx2d.strokeStyle = "rgba(95,211,196,.08)";
    ctx2d.lineWidth = 1;
    for (let x = 0; x < w; x += 42) { ctx2d.beginPath(); ctx2d.moveTo(x, 0); ctx2d.lineTo(x, h); ctx2d.stroke(); }
    for (let y = 0; y < h; y += 42) { ctx2d.beginPath(); ctx2d.moveTo(0, y); ctx2d.lineTo(w, y); ctx2d.stroke(); }

    // Lluvia (fase 1+)
    if (fase >= 1) {
      ctx2d.strokeStyle = `rgba(143,182,232,${0.15 + (fase === 1 ? 0.2 : 0)})`;
      for (const g of gotas) {
        g.y += g.v * (fase === 1 ? 2.2 : 1) * k;
        if (g.y > 1) { g.y = 0; g.x = Math.random(); }
        ctx2d.beginPath();
        ctx2d.moveTo(g.x * w, g.y * h);
        ctx2d.lineTo(g.x * w - 2, g.y * h + g.l);
        ctx2d.stroke();
      }
    }

    // Anillos
    for (let i = 1; i <= 4; i++) {
      ctx2d.beginPath();
      ctx2d.arc(cx, cy, (R / 4) * i, 0, Math.PI * 2);
      ctx2d.strokeStyle = `rgba(95,211,196,${0.18 - i * 0.03})`;
      ctx2d.stroke();
    }

    // Barrido
    const angulo = t * (fase === 2 ? 1.4 : 0.7);
    const barrido = ctx2d.createConicGradient(angulo, cx, cy);
    barrido.addColorStop(0, "rgba(95,211,196,.28)");
    barrido.addColorStop(0.12, "rgba(95,211,196,0)");
    barrido.addColorStop(1, "rgba(95,211,196,0)");
    ctx2d.fillStyle = barrido;
    ctx2d.beginPath();
    ctx2d.arc(cx, cy, R * 1.25, 0, Math.PI * 2);
    ctx2d.fill();

    // Sitios mineros
    sitios.slice(0, 9).forEach((s, i) => {
      const a = (i / 9) * Math.PI * 2 + 0.4;
      const r = R * (0.4 + (i % 3) * 0.18);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      const alerta = fase >= 3 && s.alerta !== "normal";
      ctx2d.beginPath();
      ctx2d.arc(x, y, alerta ? 6 + Math.sin(t * 8) * 2 : 4, 0, Math.PI * 2);
      ctx2d.fillStyle = alerta ? "#E38A86" : s.alerta === "atención" ? "#E7C98F" : "#86D3A8";
      ctx2d.fill();
      // Nombre completo; si no cabe a la derecha, se dibuja a la izquierda del punto (antes «Cerro de Pas»).
      ctx2d.font = "10px 'Chakra Petch', sans-serif";
      const ancho = ctx2d.measureText(s.nombre).width;
      const tx = x + 8 + ancho > w - 6 ? x - 8 - ancho : x + 8;
      ctx2d.shadowColor = "rgba(3,10,18,.9)"; ctx2d.shadowBlur = 4;
      ctx2d.fillStyle = "rgba(244,240,230,.78)";
      ctx2d.fillText(s.nombre, tx, y + 3);
      ctx2d.shadowBlur = 0;
    });

    // Epicentro (fase 2)
    if (fase >= 2) {
      const pulso = (t * 1.4) % 1;
      ctx2d.beginPath();
      ctx2d.arc(cx + R * 0.34, cy - R * 0.22, 8 + pulso * 40, 0, Math.PI * 2);
      ctx2d.strokeStyle = `rgba(227,138,134,${0.7 * (1 - pulso)})`;
      ctx2d.lineWidth = 2;
      ctx2d.stroke();
      ctx2d.beginPath();
      ctx2d.arc(cx + R * 0.34, cy - R * 0.22, 4, 0, Math.PI * 2);
      ctx2d.fillStyle = "#E38A86";
      ctx2d.fill();
    }

    // Núcleo
    const resp = 0.5 + 0.5 * Math.sin(t * 1.6);
    const nucleo = ctx2d.createRadialGradient(cx, cy, 0, cx, cy, 34);
    nucleo.addColorStop(0, "rgba(255,246,222,.9)");
    nucleo.addColorStop(0.4, "rgba(231,201,143,.35)");
    nucleo.addColorStop(1, "rgba(231,201,143,0)");
    ctx2d.fillStyle = nucleo;
    ctx2d.beginPath();
    ctx2d.arc(cx, cy, 34 * (0.9 + resp * 0.1), 0, Math.PI * 2);
    ctx2d.fill();
    // Rótulo en tinta oscura sobre el brillo: legible y sin chocar con los nombres de los sitios a ningún tamaño.
    ctx2d.fillStyle = "rgba(20,14,4,.88)";
    ctx2d.font = "700 10px Cinzel, serif";
    ctx2d.textAlign = "center";
    ctx2d.fillText("SELAH", cx, cy + 4);
    ctx2d.textAlign = "left";

    if (!reducir.matches) cuadro = requestAnimationFrame(dibujar); // movimiento reducido: un cuadro quieto
  }
  document.addEventListener("visibilitychange", reanudar);
  reducir.addEventListener("change", reanudar);
  reanudar();

  function narrar(texto) {
    if (narracion) estado.vozApi?.hablar(texto);
  }

  function pintarPaso(indice) {
    fase = indice;
    $("#feriaFase", root).textContent = `FASE ${indice + 1} / 5`;
    $$("[data-paso]", root).forEach((nodo, i) => nodo.classList.toggle("on", i === indice));
    const paso = PASOS[indice];
    $("#feriaAlerta", root).textContent = ["SISTEMA EN CALMA", "ALERTA DE LLUVIA", "EVENTO SÍSMICO", "RIESGO EN OPERACIÓN", "CIERRE · TODO CONTROLADO"][indice];
    $("#feriaAlerta", root).className = `feria-alerta ${indice === 1 || indice === 2 || indice === 3 ? "activa" : ""}`;
    $("#feriaLluvia", root).textContent = lluvia === null ? "—" : `${lluvia}%`;
    $("#feriaSismo", root).textContent = sismo ? `M${Number(sismo.magnitud).toFixed(1)}` : "—";
    $("#feriaCriticos", root).textContent = criticos;
    $("#feriaRespuesta", root).textContent = "—";
  }

  function tick() {
    restante--;
    const min = Math.floor(Math.max(0, restante) / 60);
    const seg = Math.max(0, restante) % 60;
    $("#feriaReloj", root).textContent = `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
    const transcurrido = 90 - restante;
    const indice = PASOS.findIndex((p) => transcurrido >= p.desde && transcurrido < p.hasta);
    if (indice >= 0 && indice !== fase) pintarPaso(indice);
    if (restante <= 0) terminar();
  }

  function iniciar() {
    clearInterval(intervalo);
    restante = 90;
    fase = -1;
    $("#feriaIniciar", root).disabled = true;
    $("#feriaDetener", root).disabled = false;
    $("#feriaEstado", root).textContent = "EN VIVO";
    $("#feriaEstado", root).className = "chip chip--peligro";
    $("#feriaReloj", root).textContent = "01:30";
    pintarPaso(0);
    narrar("Bienvenidos a la sala de crisis de SELAH. Noventa segundos. Empezamos con el contexto.");
    intervalo = setInterval(tick, 1000);
  }

  function terminar() {
    clearInterval(intervalo);
    intervalo = null;
    $("#feriaIniciar", root).disabled = false;
    $("#feriaDetener", root).disabled = true;
    $("#feriaEstado", root).textContent = "COMPLETADO";
    $("#feriaEstado", root).className = "chip chip--ok";
    $("#feriaReloj", root).textContent = "00:00";
    pintarPaso(4);
    narrar("Demo completada. SELAH: pausa, respira, avanza. Todo local, todo auditable.");
    toast("Demo completada. Puedes reiniciarla.", "ok", 5000);
  }

  function detener() {
    clearInterval(intervalo);
    intervalo = null;
    $("#feriaIniciar", root).disabled = false;
    $("#feriaDetener", root).disabled = true;
    $("#feriaEstado", root).textContent = "DETENIDO";
    $("#feriaEstado", root).className = "chip chip--alerta";
    estado.vozApi?.detener();
  }

  $("#feriaIniciar", root).addEventListener("click", iniciar);
  $("#feriaDetener", root).addEventListener("click", detener);
  $("#feriaReiniciar", root).addEventListener("click", () => {
    detener();
    restante = 90;
    $("#feriaReloj", root).textContent = "01:30";
    pintarPaso(0);
    $("#feriaEstado", root).textContent = "LISTO";
    $("#feriaEstado", root).className = "chip chip--cel";
  });

  $("#feriaNarracion", root).addEventListener("click", () => {
    narracion = !narracion;
    estado.prefs.feriaNarracion = narracion;
    $("#feriaNarracionTxt", root).textContent = narracion ? "ON" : "OFF";
    $("#feriaNarracion", root).classList.toggle("btn--oro", narracion);
    if (!narracion) estado.vozApi?.detener();
  });

  $("#feriaProtocolo", root).addEventListener("click", () => { detener(); abrirProtocolo(); });
  $("#feriaPantalla", root).addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      toast("Pantalla completa no disponible.", "error");
    }
  });

  ctx.alSalir(() => {
    animando = false;
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    document.removeEventListener("visibilitychange", reanudar);
    reducir.removeEventListener("change", reanudar);
    clearInterval(intervalo);
    observador.disconnect();
    estado.vozApi?.detener();
  });
}
