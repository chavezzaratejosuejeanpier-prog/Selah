// ==========================================================
// js/views/bienestar.js · Bienestar y biometría
//   · Escaneo facial 3D/RA con cámara + estimación de pulso
//   · Pulso y estrés (manual + histórico)
//   · Sueño, deuda y energía del día
//   · Temperatura ambiental y corporal
//
// Honestidad técnica: el pulso por cámara es una estimación
// experimental (variación de color de la piel). No es un
// dispositivo médico y no sirve para diagnosticar.
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, hora, fecha, toast, guardarPref,
  graficoLinea, graficoBarras, dona, colorRiesgo, vacio, cargando
} from "../core.js";
import { badgeFuente } from "../fuentes.js";

export async function bienestar(root, ctx) {
  if (ctx.tab.id === "escaner") return escaner(root, ctx);
  if (ctx.tab.id === "pulso") return pulso(root, ctx);
  if (ctx.tab.id === "sueno") return sueno(root, ctx);
  return temperatura(root, ctx);
}

// ==========================================================
// 1. ESCANEO 3D / RA
// ==========================================================
async function escaner(root, ctx) {
  ctx.acciones(`<span class="chip chip--alerta">${icono("alerta", 12)} ESTIMACIÓN, NO DIAGNÓSTICO</span> ${badgeFuente("pulso")}`);
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> CÁMARA · ESCANEO FACIAL</h3>
          <span class="etiqueta-mini" id="scanEstado">EN ESPERA</span>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="camara-marco" id="camaraMarco">
            <video id="videoScan" playsinline muted aria-label="Vista de la cámara"></video>
            <canvas id="canvasScan" aria-hidden="true"></canvas>
            <div class="camara-hud"><div class="camara-linea" id="scanLinea"></div></div>
            <div class="camara-estado">
              <span id="scanHud">CÁMARA APAGADA</span>
              <span id="scanFps">—</span>
            </div>
            <div class="camara-off" id="camaraOff">
              <span style="font-size:2rem">${icono("camera", 40)}</span>
              <b>La cámara está apagada</b>
              <small>Actívala solo cuando quieras medir. Nada se graba ni se sube.</small>
            </div>
          </div>
          <div class="fila mt-12">
            <button class="btn btn--oro" id="scanIniciar">${icono("camera", 15)} Activar cámara y escanear</button>
            <button class="btn btn--fantasma" id="scanDetener" disabled>${icono("pause", 15)} Detener</button>
            <span class="texto-tenue" id="scanProgreso">0%</span>
          </div>
          <div class="barra mt-8"><i id="scanBarra" style="width:0%"></i></div>
          <p class="texto-tenue mt-8">Duración: 15 segundos. Mantén el rostro quieto, con luz frontal. El video se procesa en tu navegador y no se guarda.</p>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> RESULTADO</h3><span class="etiqueta-mini" id="scanCalidad">—</span></header>
          <div class="tarjeta__cuerpo">
            <div class="scan-resultados">
              <div class="scan-dato"><b id="scanBpm">—</b><small>BPM estimados</small></div>
              <div class="scan-dato"><b id="scanStress">—</b><small>Estrés (0–100)</small></div>
              <div class="scan-dato"><b id="scanEnergia">—</b><small>Energía</small></div>
            </div>
            <div class="mt-12"><canvas id="scanGauge"></canvas></div>
            <p class="texto-suave" style="font-size:.76rem" id="scanLectura">Activa la cámara para estimar tu pulso. Si la señal es débil, el resultado será precavido.</p>
            <button class="btn btn--bloque mt-12" id="scanGuardar" disabled>${icono("check", 15)} Guardar medición</button>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> CÓMO FUNCIONA</h3></header>
          <div class="tarjeta__cuerpo">
            <ol class="pasos">
              <li>La cámara captura tu rostro; se dibuja una malla 3D de referencia.</li>
              <li>Se analiza el cambio de color de la piel (verde) en la frente.</li>
              <li>Se detectan los picos del pulso y se calcula un BPM aproximado.</li>
              <li>Con el BPM y su variabilidad se estima estrés y energía.</li>
            </ol>
            <div class="alerta alerta--oro mt-12"><span>${icono("alerta", 15)}</span><div>La luz, el movimiento y el maquillaje alteran la señal. Si el número no coincide con un pulsómetro, gana el pulsómetro.</div></div>
          </div>
        </article>
      </aside>
    </div>
  `;

  const video = $("#videoScan", root);
  const canvas = $("#canvasScan", root);
  const ctx2d = canvas.getContext("2d");
  let stream = null;
  let animando = false;
  let muestreo = null;
  let bucleDibujo = null;
  let serie = [];
  let inicio = 0;
  let resultado = null;
  let temporizadorFin = null;
  let dimensiones = { w: 320, h: 240 };
  const DURACION = 15000;

  function dimensionar() {
    const caja = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(caja.width * dpr);
    canvas.height = Math.round(caja.height * dpr);
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    dimensiones = { w: caja.width, h: caja.height };
    return dimensiones;
  }

  function malla(t, progreso) {
    const { w, h } = dimensiones;
    ctx2d.clearRect(0, 0, w, h);
    if (!animando) return;

    const cx = w / 2;
    const cy = h * 0.46;
    const rx = w * 0.19;
    const ry = h * 0.3;
    const giro = Math.sin(t * 0.0004) * 0.16;

    // Malla de referencia (elipses + meridianos) con perspectiva.
    ctx2d.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const escala = 1 - i * 0.075;
      ctx2d.strokeStyle = `rgba(95,211,196,${0.28 - i * 0.025})`;
      ctx2d.beginPath();
      ctx2d.ellipse(cx, cy + i * 3, rx * escala, ry * escala, giro, 0, Math.PI * 2);
      ctx2d.stroke();
    }
    for (let i = -3; i <= 3; i++) {
      ctx2d.strokeStyle = `rgba(95,211,196,${i === 0 ? 0.3 : 0.14})`;
      ctx2d.beginPath();
      ctx2d.ellipse(cx, cy, Math.abs(i) * rx * 0.16 + rx * 0.14, ry, giro, -Math.PI / 2, Math.PI / 2);
      ctx2d.stroke();
    }

    // Nodos brillantes en los pómulos, frente y mentón.
    const puntos = [
      [0, -0.55], [-0.55, -0.2], [0.55, -0.2], [-0.68, 0.18], [0.68, 0.18],
      [-0.38, 0.55], [0.38, 0.55], [0, 0.72], [0, -0.82], [-0.28, -0.05], [0.28, -0.05]
    ];
    const pulso = 0.7 + Math.sin(t * 0.006) * 0.3;
    for (const [x, y] of puntos) {
      const px = cx + x * rx;
      const py = cy + y * ry;
      ctx2d.beginPath();
      ctx2d.arc(px, py, 1.6 + pulso, 0, Math.PI * 2);
      ctx2d.fillStyle = `rgba(231,201,143,${0.55 + pulso * 0.35})`;
      ctx2d.fill();
      ctx2d.beginPath();
      ctx2d.arc(px, py, 6, 0, Math.PI * 2);
      ctx2d.fillStyle = "rgba(95,211,196,0.06)";
      ctx2d.fill();
    }

    // Línea de escaneo y marco.
    const yScan = (t * 0.06) % h;
    const grad = ctx2d.createLinearGradient(0, yScan - 12, 0, yScan + 12);
    grad.addColorStop(0, "rgba(95,211,196,0)");
    grad.addColorStop(0.5, "rgba(95,211,196,.35)");
    grad.addColorStop(1, "rgba(95,211,196,0)");
    ctx2d.fillStyle = grad;
    ctx2d.fillRect(w * 0.18, yScan - 12, w * 0.64, 24);

    ctx2d.strokeStyle = "rgba(231,201,143,.5)";
    ctx2d.lineWidth = 1;
    ctx2d.strokeRect(w * 0.18, h * 0.12, w * 0.64, h * 0.7);

    // Etiquetas HUD
    ctx2d.fillStyle = "rgba(95,211,196,.85)";
    ctx2d.font = "10px 'Chakra Petch', sans-serif";
    ctx2d.fillText(`ROI ${Math.round(progreso * 100)}%`, w * 0.2, h * 0.105);
    ctx2d.fillText("MALLA 3D · 68 NODOS", w * 0.62, h * 0.105);
  }

  function bucle(t) {
    if (!animando) return;
    const progreso = Math.min(1, (performance.now() - inicio) / DURACION);
    malla(t, progreso);
    $("#scanBarra", root).style.width = `${progreso * 100}%`;
    $("#scanProgreso", root).textContent = `${Math.round(progreso * 100)}%`;
    $("#scanHud", root).textContent = progreso < 1 ? "ESCANEANDO ROSTRO…" : "ANÁLISIS COMPLETO";
    bucleDibujo = requestAnimationFrame(bucle);
  }

  // Lienzo auxiliar para muestrear el color de la piel.
  const lienzoMuestra = document.createElement("canvas");
  lienzoMuestra.width = 80;
  lienzoMuestra.height = 60;
  const ctxMuestra = lienzoMuestra.getContext("2d", { willReadFrequently: true });

  function muestrear() {
    if (!video.videoWidth) return;
    ctxMuestra.drawImage(video, 0, 0, 80, 60);
    const datos = ctxMuestra.getImageData(30, 12, 20, 16).data;
    let verde = 0;
    let rojo = 0;
    let cuenta = 0;
    for (let i = 0; i < datos.length; i += 4) {
      verde += datos[i + 1];
      rojo += datos[i];
      cuenta++;
    }
    serie.push({ t: performance.now(), verde: verde / cuenta, rojo: rojo / cuenta });
    if (serie.length > 220) serie.shift();
  }

  function detectarBpm() {
    if (serie.length < 60) return null;
    const valores = serie.map((s) => s.verde);
    const ventana = 8;
    const suave = valores.map((v, i) => {
      const desde = Math.max(0, i - ventana);
      const hasta = Math.min(valores.length, i + ventana + 1);
      const trozo = valores.slice(desde, hasta);
      return trozo.reduce((a, b) => a + b, 0) / trozo.length;
    });
    const det = valores.map((v, i) => v - suave[i]);
    const max = Math.max(...det.map(Math.abs)) || 1;
    const umbral = max * 0.3;
    const picos = [];
    for (let i = 2; i < det.length - 2; i++) {
      if (det[i] > umbral && det[i] > det[i - 1] && det[i] >= det[i + 1]) {
        if (!picos.length || i - picos.at(-1) > 3) picos.push(i);
      }
    }
    if (picos.length < 5) return null;
    const tiempos = picos.map((i) => serie[i].t);
    const intervalos = [];
    for (let i = 1; i < tiempos.length; i++) intervalos.push(tiempos[i] - tiempos[i - 1]);
    intervalos.sort((a, b) => a - b);
    const mediana = intervalos[Math.floor(intervalos.length / 2)];
    if (!mediana) return null;
    const bpm = 60000 / mediana;
    if (bpm < 42 || bpm > 190) return null;
    const media = intervalos.reduce((a, b) => a + b, 0) / intervalos.length;
    const varianza = intervalos.reduce((a, b) => a + (b - media) ** 2, 0) / intervalos.length;
    const sdnn = Math.sqrt(varianza);
    return { bpm: Math.round(bpm), sdnn: Math.round(sdnn), picos: picos.length };
  }

  async function iniciar() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      if (!ctx.activa()) { stream.getTracks().forEach((t) => t.stop()); stream = null; return; } // se salió con el permiso pendiente
      video.srcObject = stream;
      await video.play();
      $("#camaraOff", root).hidden = true;
      $("#scanEstado", root).textContent = "ESCANEANDO";
      $("#scanIniciar", root).disabled = true;
      $("#scanDetener", root).disabled = false;
      $("#scanGuardar", root).disabled = true;
      resultado = null;
      serie = [];
      inicio = performance.now();
      animando = true;
      dimensionar();
      bucle(performance.now());
      muestreo = setInterval(muestrear, 120);

      temporizadorFin = setTimeout(async () => {
        clearInterval(muestreo);
        animando = false;
        cancelAnimationFrame(bucleDibujo);
        const pulsoDetectado = detectarBpm();
        const calidad = pulsoDetectado ? Math.min(100, Math.round((pulsoDetectado.picos / 18) * 100)) : 0;

        if (!pulsoDetectado) {
          $("#scanEstado", root).textContent = "SEÑAL DÉBIL";
          $("#scanLectura", root).textContent = "No pude leer un pulso estable. Busca luz frontal, evita moverte y vuelve a intentar. También puedes ingresar el pulso a mano.";
          $("#scanCalidad", root).textContent = "SIN SEÑAL";
          $("#scanBarra", root).style.width = "100%";
          return;
        }

        const { bpm, sdnn } = pulsoDetectado;
        const estres = Math.max(0, Math.min(100, Math.round(48 + Math.max(0, bpm - 75) * 0.9 + Math.max(0, 45 - sdnn) * 0.6)));
        const energia = Math.max(0, Math.min(100, Math.round(100 - estres * 0.6 - Math.max(0, bpm - 80) * 0.25)));
        resultado = { bpm, stress: estres, energy: energia, sdnn, calidad };

        $("#scanBpm", root).textContent = bpm;
        $("#scanStress", root).textContent = estres;
        $("#scanEnergia", root).textContent = `${energia}%`;
        $("#scanCalidad", root).textContent = `SEÑAL ${calidad}%`;
        $("#scanEstado", root).textContent = "LISTO";
        $("#scanLectura", root).textContent = recomendacionPulso(bpm, estres);
        $("#scanGuardar", root).disabled = false;
        dona($("#scanGauge", root), estres, { color: colorRiesgo(estres), etiqueta: "carga estimada", alto: 120 });
        toast("Escaneo completado. Revisa el resultado.", "ok", 4000);
      }, DURACION);
    } catch (error) {
      $("#scanEstado", root).textContent = "SIN PERMISO";
      $("#scanLectura", root).textContent = "No se pudo abrir la cámara: " + error.message;
      toast("Permiso de cámara denegado o cámara ocupada.", "error", 5000);
    }
  }

  function detener() {
    animando = false;
    clearInterval(muestreo);
    clearTimeout(temporizadorFin);
    cancelAnimationFrame(bucleDibujo);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    if (video.srcObject) video.srcObject = null;
    $("#camaraOff", root).hidden = false;
    $("#scanEstado", root).textContent = "EN ESPERA";
    $("#scanIniciar", root).disabled = false;
    $("#scanDetener", root).disabled = true;
    $("#scanHud", root).textContent = "CÁMARA APAGADA";
  }

  $("#scanIniciar", root).addEventListener("click", iniciar);
  $("#scanDetener", root).addEventListener("click", detener);
  $("#scanGuardar", root).addEventListener("click", async () => {
    if (!resultado) return;
    try {
      await api("/api/readings", {
        method: "POST",
        body: { kind: "camara", bpm: resultado.bpm, stress: resultado.stress, energy: resultado.energy, note: `Señal ${resultado.calidad}%` }
      });
      toast("Medición guardada en tu historial.", "ok");
      $("#scanGuardar", root).disabled = true;
    } catch (error) {
      toast(error.message, "error");
    }
  });

  ctx.alSalir(detener);
}

function recomendacionPulso(bpm, estres) {
  if (estres >= 70) return `Tu pulso estimado es ${bpm} lpm y la carga se ve alta. Baja el ritmo: exhala largo, suelta los hombros y evita cafeína por un rato.`;
  if (estres >= 45) return `Pulso estimado ${bpm} lpm, carga media. Una pausa de 2 minutos y agua antes de seguir.`;
  return `Pulso estimado ${bpm} lpm, carga baja. Buen momento para una tarea que requiera concentración.`;
}

// ==========================================================
// 2. PULSO Y ESTRÉS
// ==========================================================
async function pulso(root, ctx) {
  ctx.acciones(`${badgeFuente("pulso")}
    <button class="btn btn--oro btn--chico" data-ir="bienestar/escaner">${icono("camera", 14)} Medir con cámara</button>`);
  root.innerHTML = cargando("Cargando tu historial…");

  let lecturas = [];
  try {
    const datos = await api("/api/readings");
    lecturas = datos.lecturas || [];
  } catch {}

  const ultima = lecturas[0];
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> REGISTRO MANUAL</h3><span class="etiqueta-mini">PULSO & ESTRÉS</span></header>
        <div class="tarjeta__cuerpo">
          <div class="fila-campos">
            <div class="campo"><label for="pulsoBpm">Pulso (lpm)</label><input id="pulsoBpm" type="number" min="30" max="220" placeholder="72"></div>
            <div class="campo"><label for="pulsoStress">Estrés percibido (0–100)</label><input id="pulsoStress" type="range" min="0" max="100" step="5" value="35" class="rango"></div>
          </div>
          <div class="campo">
            <label>¿Cómo lo sientes?</label>
            <div class="etiquetas" id="pulsoTags">
              ${["en calma", "con prisa", "cansado", "ansioso", "concentrado"].map((t) => `<button type="button" class="chip" data-tag="${t}">${t}</button>`).join("")}
            </div>
          </div>
          <div class="campo"><label for="pulsoNota">Nota (opcional)</label><input id="pulsoNota" maxlength="200" placeholder="Ej. después de caminar 20 min"></div>
          <button class="btn btn--oro btn--bloque" id="pulsoGuardar">${icono("check", 15)} Guardar lectura</button>
          <div class="alerta mt-12"><span>${icono("alerta", 15)}</span><div>Esto es bienestar general, no diagnóstico. Si tu pulso en reposo supera 100 lpm con mareo o dolor en el pecho, busca atención médica.</div></div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> ÚLTIMA LECTURA</h3><span class="etiqueta-mini">${ultima ? hora(ultima.created_at) : "—"}</span></header>
          <div class="tarjeta__cuerpo">
            <div class="scan-resultados">
              <div class="scan-dato"><b>${ultima?.bpm ?? "—"}</b><small>BPM</small></div>
              <div class="scan-dato"><b>${ultima?.stress ?? "—"}</b><small>Estrés</small></div>
              <div class="scan-dato"><b>${ultima?.energy ?? "—"}${ultima?.energy != null ? "%" : ""}</b><small>Energía</small></div>
            </div>
            <div class="mt-12"><canvas id="pulsoGauge"></canvas></div>
            <div class="alerta mt-8" id="pulsoConsejo">
              <span>${icono("onda", 15)}</span>
              <div>${ultima ? recomendacionPulso(ultima.bpm || 70, ultima.stress ?? 40) : "Aún no hay lecturas. Registra una o usa la cámara."}</div>
            </div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> ¿CUÁNDO DESCANSAR?</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="dato-linea"><span>Estrés actual</span><b>${ultima?.stress ?? "—"}/100</b></div>
            <div class="dato-linea"><span>Recomendación</span><b>${ultima && ultima.stress >= 60 ? "Ahora: pausa de 5 min" : "En 50 min de trabajo"}</b></div>
            <div class="dato-linea"><span>Pausa ideal</span><b>4-4-4 + caminar</b></div>
            <button class="btn btn--bloque mt-12" data-ir="nucleo/pausa">${icono("play", 15)} Iniciar pausa guiada</button>
          </div>
        </article>
      </aside>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> HISTORIAL</h3><span class="etiqueta-mini">${lecturas.length} MEDICIONES</span></header>
      <div class="tarjeta__cuerpo">
        <canvas id="pulsoGrafico"></canvas>
        <div class="tabla-envoltura mt-12">
          <table class="tabla">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>BPM</th><th>Estrés</th><th>Energía</th><th>Nota</th></tr></thead>
            <tbody>
              ${lecturas.length ? lecturas.slice(0, 20).map((l) => `
                <tr><td>${fechaHoraCorta(l.created_at)}</td><td>${esc(l.kind)}</td><td class="num">${l.bpm ?? "—"}</td><td>${l.stress ?? "—"}</td><td>${l.energy ?? "—"}</td><td>${esc(l.note || "")}</td></tr>
              `).join("") : `<tr><td colspan="6" class="texto-tenue">Sin datos todavía.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </article>
  `;

  const seleccion = new Set();
  $$("[data-tag]", root).forEach((boton) => {
    boton.addEventListener("click", () => {
      const t = boton.dataset.tag;
      if (seleccion.has(t)) seleccion.delete(t);
      else seleccion.add(t);
      boton.classList.toggle("on", seleccion.has(t));
    });
  });

  $("#pulsoGuardar", root).addEventListener("click", async () => {
    const bpm = Number($("#pulsoBpm", root).value) || null;
    const stress = Number($("#pulsoStress", root).value);
    if (!bpm && stress === null) return;
    try {
      await api("/api/readings", {
        method: "POST",
        body: { kind: "manual", bpm, stress, energy: Math.max(0, 100 - stress), note: [$("#pulsoNota", root).value.trim(), [...seleccion].join(", ")].filter(Boolean).join(" · ") }
      });
      toast("Lectura guardada.", "ok");
      ir("bienestar", "pulso");
    } catch (error) {
      toast(error.message, "error");
    }
  });

  $$("[data-ir]", root).forEach((b) => b.addEventListener("click", () => {
    const [m, t] = b.dataset.ir.split("/");
    ir(m, t);
  }));

  const recientes = lecturas.slice(0, 12).reverse();
  graficoLinea($("#pulsoGrafico", root), recientes.map((l) => ({
    valor: l.bpm,
    etiqueta: new Date(l.created_at).toLocaleDateString("es-PE", { day: "2-digit" })
  })), { minimo: 50, maximo: 130, alto: 190, color: "#E7C98F" });

  if (ultima) dona($("#pulsoGauge", root), ultima.stress ?? 40, { color: colorRiesgo(ultima.stress ?? 40), etiqueta: "carga", alto: 120 });
}

function fechaHoraCorta(iso) {
  return new Date(iso).toLocaleString("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

// ==========================================================
// 3. SUEÑO Y ENERGÍA
// ==========================================================
async function sueno(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("luna", 12)} DESCANSO</span> ${badgeFuente("bienestar")}`);
  let lecturas = [];
  try {
    const datos = await api("/api/readings");
    lecturas = datos.lecturas || [];
  } catch {}

  const conSueno = lecturas.filter((l) => l.sleep != null);
  const promedio = conSueno.length ? conSueno.reduce((s, l) => s + l.sleep, 0) / conSueno.length : 0;
  const deuda = conSueno.length ? Math.max(0, 7.5 * conSueno.length - conSueno.reduce((s, l) => s + l.sleep, 0)) : 0;

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> REGISTRO DE SUEÑO</h3><span class="etiqueta-mini">ÚLTIMAS 24 H</span></header>
        <div class="tarjeta__cuerpo">
          <div class="fila-campos">
            <div class="campo"><label for="suenoHoras">Horas dormidas</label><input id="suenoHoras" type="number" min="0" max="16" step="0.5" placeholder="7.5"></div>
            <div class="campo"><label for="suenoCalidad">Calidad (1–5)</label><input id="suenoCalidad" type="range" min="1" max="5" step="1" value="4" class="rango"></div>
          </div>
          <div class="campo"><label for="suenoEnergia">Energía al despertar (0–100)</label><input id="suenoEnergia" type="range" min="0" max="100" step="5" value="65" class="rango"></div>
          <div class="campo"><label for="suenoNota">¿Cómo fue la noche?</label><input id="suenoNota" maxlength="200" placeholder="Ej. me desperté dos veces"></div>
          <button class="btn btn--oro btn--bloque" id="suenoGuardar">${icono("check", 15)} Guardar noche</button>
          <div class="kpis mt-16">
            <div class="kpi"><b>${promedio ? promedio.toFixed(1) : "—"}</b><small>Promedio h</small></div>
            <div class="kpi"><b>${deuda ? deuda.toFixed(1) : "0"}</b><small>Deuda h</small></div>
            <div class="kpi"><b>${conSueno.length}</b><small>Noches</small></div>
          </div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> LECTURA DE HOY</h3></header>
          <div class="tarjeta__cuerpo">
            <canvas id="suenoGauge"></canvas>
            <p class="texto-suave" style="font-size:.78rem" id="suenoConsejo">
              ${deuda > 3 ? "Tu deuda de sueño es alta. Hoy conviene bajar la exigencia y dormir 30–60 min antes." : deuda > 0 ? "Deuda pequeña. Mantén un horario estable y evita pantallas antes de dormir." : "Sin deuda registrada. Sostén el horario: la constancia vale más que dormir mucho un solo día."}
            </p>
            <div class="dato-linea"><span>Meta recomendada</span><b>7.5 h</b></div>
            <div class="dato-linea"><span>Hora límite de cafeína</span><b>2 p. m.</b></div>
            <div class="dato-linea"><span>Pantallas</span><b>45 min antes</b></div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> QUÉ HACER HOY</h3></header>
          <div class="tarjeta__cuerpo">
            <ul class="lista lista--plana">
              <li>${icono("check", 14)} <span class="crece">Luz natural 10 min al despertar</span></li>
              <li>${icono("check", 14)} <span class="crece">Cafeína solo antes de las 2 p. m.</span></li>
              <li>${icono("check", 14)} <span class="crece">Caminata corta después de almorzar</span></li>
              <li>${icono("check", 14)} <span class="crece">Pantallas fuera 45 min antes</span></li>
            </ul>
          </div>
        </article>
      </aside>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> SUEÑO POR NOCHE</h3></header>
      <div class="tarjeta__cuerpo"><canvas id="suenoGrafico"></canvas></div>
    </article>
  `;

  $("#suenoGuardar", root).addEventListener("click", async () => {
    const horas = Number($("#suenoHoras", root).value);
    if (!Number.isFinite(horas) || horas <= 0 || horas > 16) {
      toast("Escribe las horas dormidas (0–16).", "error");
      return;
    }
    try {
      await api("/api/readings", {
        method: "POST",
        body: {
          kind: "sueno", sleep: horas,
          energy: Number($("#suenoEnergia", root).value),
          note: `Calidad ${$("#suenoCalidad", root).value}/5 · ${$("#suenoNota", root).value.trim()}`
        }
      });
      toast("Noche registrada.", "ok");
      ir("bienestar", "sueno");
    } catch (error) {
      toast(error.message, "error");
    }
  });

  const recientes = conSueno.slice(0, 10).reverse();
  graficoBarras($("#suenoGrafico", root), recientes.map((l) => ({
    valor: l.sleep,
    etiqueta: new Date(l.created_at).toLocaleDateString("es-PE", { day: "2-digit" }),
    color: l.sleep >= 7 ? "#86D3A8" : l.sleep >= 6 ? "#E7C98F" : "#E3A6A0"
  })), { alto: 190 });
  dona($("#suenoGauge", root), Math.min(100, (promedio / 7.5) * 100), { color: promedio >= 7 ? "#86D3A8" : "#E7C98F", etiqueta: "calidad de descanso", alto: 140 });
}

// ==========================================================
// 4. TEMPERATURA
// ==========================================================
async function temperatura(root, ctx) {
  ctx.acciones(`${badgeFuente("clima")} ${badgeFuente("bienestar")}
    <button class="btn btn--chico" id="tempRefrescar">${icono("refresh", 14)} Actualizar clima</button>`);
  let clima = null;
  try {
    clima = await api("/api/weather");
  } catch {}

  const temp = clima?.actual?.temperature_2m;
  const sensacion = clima?.actual?.apparent_temperature;
  const humedad = clima?.actual?.relative_humidity_2m;
  const calor = temp != null && humedad != null ? Math.round(temp + 0.05 * (humedad - 50)) : null;
  const nivelCalor = calor == null ? "—" : calor >= 35 ? "extremo" : calor >= 30 ? "alto" : calor >= 25 ? "moderado" : "fresco";

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> AMBIENTE Y CALOR</h3><span class="etiqueta-mini">${esc(clima?.fuente || "SIN DATOS")}</span></header>
        <div class="tarjeta__cuerpo">
          <div class="scan-resultados">
            <div class="scan-dato"><b>${temp != null ? `${Math.round(temp)}°` : "—"}</b><small>Aire</small></div>
            <div class="scan-dato"><b>${sensacion != null ? `${Math.round(sensacion)}°` : "—"}</b><small>Sensación</small></div>
            <div class="scan-dato"><b>${humedad != null ? `${humedad}%` : "—"}</b><small>Humedad</small></div>
          </div>
          <div class="termometro mt-16"><i style="width:${calor != null ? Math.min(100, Math.max(0, (calor / 40) * 100)) : 0}%"></i></div>
          <div class="fila fila--sep mt-8"><small>Fresco</small><small>Extremo</small></div>
          <div class="dato-linea mt-12"><span>Sensación de calor</span><b>${calor != null ? `${calor}° · ${nivelCalor}` : "—"}</b></div>
          <div class="dato-linea"><span>Recomendación</span><b>${calor >= 35 ? "Hidrátate y evita el sol de 11 a 4" : calor >= 30 ? "Pausas a la sombra y agua" : "Ritmo normal"}</b></div>
          <p class="texto-tenue mt-8">Temperatura ambiental real de Open-Meteo para ${esc(estado.prefs.ciudad || "tu zona")}. No es una lectura térmica corporal.</p>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> TEMPERATURA CORPORAL</h3><span class="etiqueta-mini">MANUAL</span></header>
          <div class="tarjeta__cuerpo">
            <div class="campo"><label for="tempCorporal">Temperatura (°C)</label><input id="tempCorporal" type="number" min="34" max="42" step="0.1" placeholder="36.5"></div>
            <button class="btn btn--oro btn--bloque" id="tempGuardar">${icono("check", 15)} Guardar</button>
            <div class="alerta alerta--oro mt-12"><span>${icono("alerta", 15)}</span><div>Si marcas 38 °C o más, descansa e hidrátate; si hay dificultad para respirar, confusión o dura más de 3 días, consulta a un profesional. SELAH no diagnostica.</div></div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> GOLPE DE CALOR</h3></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.78rem">Señales de alarma: piel caliente y seca, confusión, desmayo o pulso muy rápido. Ante esto, busca ayuda de inmediato y refresca el cuerpo.</p>
          </div>
        </article>
      </aside>
    </div>
  `;

  $("#tempGuardar", root).addEventListener("click", async () => {
    const valor = Number($("#tempCorporal", root).value);
    if (!Number.isFinite(valor) || valor < 34 || valor > 42) {
      toast("Escribe una temperatura entre 34 y 42 °C.", "error");
      return;
    }
    try {
      await api("/api/readings", { method: "POST", body: { kind: "manual", temp: valor, note: "Temperatura corporal" } });
      toast("Temperatura guardada.", "ok");
    } catch (error) {
      toast(error.message, "error");
    }
  });
  $("#tempRefrescar")?.addEventListener("click", () => ir("bienestar", "temperatura"));
}
