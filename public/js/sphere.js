// ==========================================================
// js/sphere.js · El núcleo visual de SELAH
// Esfera de nodos en canvas 2D con proyección 3D, anillos
// orbitales y reacción a la voz (nivel 0..1).
//
// El color y el ritmo salen de la máquina de estados real
// (body[data-estado], escrita por estados.js): no hay
// temporizadores decorativos ni estados inventados.
//
// Rendimiento: un solo requestAnimationFrame, se detiene si
// la pestaña está oculta o el canvas fuera de pantalla, cap
// de devicePixelRatio y menos nodos en pantallas pequeñas.
// ==========================================================

// Acento principal y secundario por estado, con ritmo propio.
// idle: oro de marca · listening: cian · processing: violeta
// speaking: azul · aprobación: ámbar · executing: azul eléctrico
// success: verde · error: rojo moderado · offline: neutro.
const PALETAS = {
  idle: { a: [231, 201, 143], b: [0, 217, 255], giro: 1, pulso: 0.55, fps: 30 },
  listening: { a: [0, 217, 255], b: [148, 240, 255], giro: 1.8, pulso: 0.8, escucha: true },
  processing: { a: [139, 92, 246], b: [0, 217, 255], giro: 2.6, pulso: 1, barrido: 1.6 },
  speaking: { a: [123, 167, 240], b: [0, 217, 255], giro: 1.4, pulso: 0.9 },
  awaiting_approval: { a: [245, 181, 68], b: [231, 201, 143], giro: 0.25, pulso: 0.5, espera: true, fps: 30 },
  executing: { a: [56, 189, 248], b: [139, 92, 246], giro: 3, pulso: 1, barrido: 2.6 },
  success: { a: [52, 211, 153], b: [0, 217, 255], giro: 1.2, pulso: 0.7, fps: 30 },
  error: { a: [248, 113, 113], b: [200, 90, 90], giro: 0.5, pulso: 0.4, contrae: true, fps: 30 },
  offline: { a: [115, 134, 153], b: [90, 105, 120], giro: 0.35, pulso: 0.25, apagado: true, fps: 20 }
};

const FPS_MAX = 60; // estados activos; los tranquilos usan paleta.fps. Medido en 12.4 a 144 Hz: 144→72 cuadros/s, CPU del renderer ~14,6 % → ~9,6 % (RENDIMIENTO.md)
const INTERVALO_MIN = FPS_MAX ? (1000 / FPS_MAX) * 0.8 : 0; // tolerancia: a 144 Hz dibuja 1 de cada 2 cuadros, no 1 de 3

export function crearEsfera(canvas) {
  if (!canvas) return { pulso() {}, setNivel() {}, setHablando() {}, setEstado() {}, destruir() {} };
  const ctx = canvas.getContext("2d");
  // La ventana y el documento que MUESTRAN el lienzo (en la ventana flotante no son los de la app): su bucle de
  // animación sigue activo aunque se minimice la pestaña principal. El estado se sigue leyendo de la app.
  const doc = canvas.ownerDocument || document;
  const vista = doc.defaultView || window;
  const reducir = vista.matchMedia("(prefers-reduced-motion: reduce)");
  const compacto = vista.matchMedia("(max-width: 720px)");
  const pedirCuadro = vista.requestAnimationFrame ? vista.requestAnimationFrame.bind(vista) : requestAnimationFrame;
  const cancelarCuadro = vista.cancelAnimationFrame ? vista.cancelAnimationFrame.bind(vista) : cancelAnimationFrame;
  const N = compacto.matches ? 74 : 110;
  const nodos = [];
  const enlaces = [];
  let nivel = 0;
  let nivelSuave = 0;
  let hablando = false;
  let pulso = 0;
  let giro = 0;
  let t = 0;
  let activo = true;
  let visible = true;
  let idRaf = 0;
  let ultimoCuadro = 0;
  let cambio = 0; // 1 → 0: anillo que marca un cambio de estado real

  // Estado real del sistema (por defecto idle hasta que estados.js actúe).
  let estado = "idle";
  let paleta = PALETAS.idle;
  // Colores actuales, interpolados para que el cambio no sea un salto.
  const colA = [...PALETAS.idle.a];
  const colB = [...PALETAS.idle.b];
  let ritmo = PALETAS.idle.giro;
  let energia = PALETAS.idle.pulso;

  // Distribución Fibonacci: puntos casi uniformes sobre la esfera.
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const radio = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = phi * i;
    nodos.push({
      x: Math.cos(theta) * radio,
      y,
      z: Math.sin(theta) * radio,
      brillo: 0.35 + Math.random() * 0.65,
      fase: Math.random() * Math.PI * 2,
      px: 0, py: 0, pz: 0
    });
  }
  // Enlaces entre nodos cercanos (se calculan una vez).
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const dx = nodos[i].x - nodos[j].x;
      const dy = nodos[i].y - nodos[j].y;
      const dz = nodos[i].z - nodos[j].z;
      if (dx * dx + dy * dy + dz * dz < 0.13) enlaces.push([i, j]);
    }
  }

  const tono = (c, alfa) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alfa})`;

  function leerEstado(pintar = true) {
    const nuevo = String(document.body?.dataset?.estado || "idle").toLowerCase();
    const elegida = PALETAS[nuevo] ? nuevo : "idle";
    if (elegida === estado && estado !== "idle") return;
    if (elegida !== estado) cambio = 1;
    estado = elegida;
    paleta = PALETAS[estado];
    ritmo = paleta.giro;
    energia = paleta.pulso;
    if (pintar && reducir.matches) pintarQuieto();
  }
  leerEstado(false); // el lienzo aún no está medido; con movimiento reducido se pinta al final
  paleta = PALETAS[estado] || paleta;
  ritmo = paleta.giro;
  energia = paleta.pulso;

  const observadorEstado = new MutationObserver(leerEstado);
  observadorEstado.observe(document.body, { attributes: true, attributeFilter: ["data-estado"] });

  function medir() {
    const dpr = Math.min(vista.devicePixelRatio || 1, 2);
    const caja = canvas.getBoundingClientRect();
    const ancho = Math.max(180, caja.width || 320);
    const alto = Math.max(180, caja.height || 320);
    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ancho, alto };
  }

  let { ancho, alto } = medir();
  const observadorTamano = new (vista.ResizeObserver || ResizeObserver)(() => {
    ({ ancho, alto } = medir());
    if (reducir.matches) pintarQuieto();
  });
  observadorTamano.observe(canvas);

  const observadorVista = new (vista.IntersectionObserver || IntersectionObserver)((entradas) => {
    visible = entradas[0]?.isIntersecting ?? true;
    if (visible) programar();
  }, { threshold: 0.05 });
  observadorVista.observe(canvas);

  function rotar(p, ry, rx) {
    const cosY = Math.cos(ry), sinY = Math.sin(ry);
    const x1 = p.x * cosY + p.z * sinY;
    const z1 = -p.x * sinY + p.z * cosY;
    const cosX = Math.cos(rx), sinX = Math.sin(rx);
    const y1 = p.y * cosX - z1 * sinX;
    const z2 = p.y * sinX + z1 * cosX;
    return { x: x1, y: y1, z: z2 };
  }

  function aproximarColores(k) {
    const f = 1 - Math.pow(0.93, k);
    for (let i = 0; i < 3; i++) {
      colA[i] += (paleta.a[i] - colA[i]) * f;
      colB[i] += (paleta.b[i] - colB[i]) * f;
    }
  }

  function dibujar() {
    ctx.clearRect(0, 0, ancho, alto);
    const cx = ancho / 2;
    const cy = alto / 2 - alto * 0.015;
    const R = Math.min(ancho, alto) * 0.33 * (1 + nivelSuave * 0.055 + pulso * 0.03 - (paleta.contrae ? cambio * 0.05 : 0));
    const resp = 0.5 + 0.5 * Math.sin(t * 0.9);

    // Halo moderado (sin neón excesivo, dependiente del estado).
    const halo = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.85);
    halo.addColorStop(0, tono(colA, 0.14 + resp * 0.04 + nivelSuave * 0.12));
    halo.addColorStop(0.4, tono(colB, 0.045));
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, ancho, alto);

    // Anillos orbitales.
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(giro * (i % 2 ? -1 : 1) * (1.4 + i * 0.4) + i * 0.9);
      ctx.scale(1, 0.34 + i * 0.11);
      ctx.beginPath();
      ctx.arc(0, 0, R * (1.16 + i * 0.13), 0, Math.PI * 2);
      ctx.strokeStyle = i === 0 ? tono(colA, 0.34 + energia * 0.12) : tono(colB, 0.16 + energia * 0.08);
      ctx.lineWidth = 1;
      ctx.setLineDash(i === 1 ? [3, 7] : i === 2 ? [1, 5] : []);
      ctx.stroke();
      // Trabajo en curso: un arco luminoso recorre la órbita principal.
      if (i === 0 && paleta.barrido) {
        const ini = t * paleta.barrido;
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.16, ini, ini + 0.9);
        ctx.strokeStyle = tono(colA, 0.75);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // Proyección de nodos (reutiliza el array del frame anterior).
    const ry = giro * 1.3;
    const rx = Math.sin(t * 0.25) * 0.35;
    for (let i = 0; i < N; i++) {
      const p = nodos[i];
      const q = rotar(p, ry, rx);
      const escala = 1 / (1.9 - q.z * 0.55);
      nodos[i].px = cx + q.x * R * escala * 1.55;
      nodos[i].py = cy + q.y * R * escala * 1.55;
      nodos[i].pz = q.z;
    }

    // Enlaces.
    ctx.lineWidth = 1;
    for (let k = 0; k < enlaces.length; k++) {
      const pa = nodos[enlaces[k][0]];
      const pb = nodos[enlaces[k][1]];
      const prof = (pa.pz + pb.pz) * 0.5;
      if (prof < -0.55) continue;
      const alfa = Math.max(0, 0.045 + (prof + 0.55) * 0.13 + nivelSuave * 0.05) * (paleta.apagado ? 0.5 : 1);
      ctx.strokeStyle = tono(colB, alfa);
      ctx.beginPath();
      ctx.moveTo(pa.px, pa.py);
      ctx.lineTo(pb.px, pb.py);
      ctx.stroke();
    }

    // Nodos.
    for (let i = 0; i < N; i++) {
      const p = nodos[i];
      const tam = (1 + p.pz) * 0.9 + 0.7;
      // Destello suave: menos parpadeo, puntos más nítidos (mismo número de trazos).
      const destello = paleta.apagado ? 0.6 : 0.78 + 0.22 * Math.sin(t * 2 + p.fase);
      const alfa = Math.max(0.12, (p.pz + 1) / 2) * destello;
      ctx.beginPath();
      ctx.arc(p.px, p.py, tam, 0, Math.PI * 2);
      ctx.fillStyle = p.pz > 0.35 ? tono(colA, Math.min(1, alfa * 1.15)) : tono(colB, alfa * 0.7);
      ctx.fill();
      if (p.pz > 0.55) {
        ctx.beginPath();
        ctx.arc(p.px, p.py, tam * 3.2, 0, Math.PI * 2);
        ctx.fillStyle = tono(colB, 0.03 + nivelSuave * 0.04);
        ctx.fill();
      }
    }

    // Borde de luz: da volumen a la esfera sin halo de neón.
    const borde = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    borde.addColorStop(0, tono(colB, 0.22));
    borde.addColorStop(0.5, tono(colB, 0.03));
    borde.addColorStop(1, tono(colA, 0.12));
    ctx.strokeStyle = borde;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.83, 0, Math.PI * 2);
    ctx.stroke();

    // Escucha: anillo interior que solo crece con el nivel real del micrófono.
    if (paleta.escucha) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.5 + nivelSuave * 0.28), 0, Math.PI * 2);
      ctx.strokeStyle = tono(colA, 0.25 + nivelSuave * 0.5);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // Autorización pendiente: doble aro quieto, la esfera espera una decisión.
    if (paleta.espera) {
      ctx.setLineDash([2, 6]);
      ctx.strokeStyle = tono(colA, 0.45);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.02, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Cambio de estado: un solo aro que se expande y se apaga.
    if (cambio > 0.02) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.9 + (1 - cambio) * 0.55), 0, Math.PI * 2);
      ctx.strokeStyle = tono(colA, cambio * 0.4);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Núcleo.
    const nucleo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.3);
    nucleo.addColorStop(0, tono(colA, 0.85 + nivelSuave * 0.1));
    nucleo.addColorStop(0.35, tono(colA, 0.5));
    nucleo.addColorStop(1, tono(colA, 0));
    ctx.fillStyle = nucleo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.3 * (1 + resp * 0.1 + nivelSuave * 0.15), 0, Math.PI * 2);
    ctx.fill();

    // Cruz de luz (identidad de SELAH).
    ctx.strokeStyle = tono(colA, 0.45 + Math.max(nivelSuave, pulso) * 0.32);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R * 0.42);
    ctx.lineTo(cx, cy + R * 0.42);
    ctx.moveTo(cx - R * 0.2, cy - R * 0.08);
    ctx.lineTo(cx + R * 0.2, cy - R * 0.08);
    ctx.stroke();

    // Onda solo mientras hay audio real sonando.
    if (hablando) {
      const pulsoOnda = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.5);
      pulsoOnda.addColorStop(0, tono(colB, 0));
      pulsoOnda.addColorStop(0.5, tono(colB, 0.06 + nivelSuave * 0.08));
      pulsoOnda.addColorStop(1, tono(colB, 0));
      ctx.fillStyle = pulsoOnda;
      ctx.fillRect(0, 0, ancho, alto);
    }
  }

  function programar() {
    if (!activo || idRaf || reducir.matches) return;
    idRaf = pedirCuadro(pintar);
  }

  // Movimiento por tiempo (k = cuadros de 60 Hz transcurridos): misma velocidad a 60, 144 o 30 Hz. Las constantes
  // se diseñaron para 60 Hz; antes avanzaban por cuadro y a 144 Hz la esfera giraba 2,4 veces más rápido.
  function pintar(ahora) {
    idRaf = 0;
    if (!activo) return;
    if (!visible || doc.hidden) { ultimoCuadro = 0; return; } // se reanuda al volver a verse
    // Estados tranquilos sin audio ni transición: menos cuadros, misma velocidad (el movimiento va por tiempo).
    const minimo = paleta.fps && !hablando && nivelSuave < 0.02 && cambio < 0.02 ? (1000 / paleta.fps) * 0.8 : INTERVALO_MIN;
    if (ultimoCuadro && ahora - ultimoCuadro < minimo) { programar(); return; }
    const k = ultimoCuadro ? Math.min((ahora - ultimoCuadro) / (1000 / 60), 4) : 1;
    ultimoCuadro = ahora;
    t += 0.016 * k;
    nivelSuave += (nivel - nivelSuave) * (1 - Math.pow(0.91, k));
    pulso *= Math.pow(0.94, k);
    cambio *= Math.pow(0.95, k);
    giro += (0.0022 + nivelSuave * 0.006) * ritmo * k;
    aproximarColores(k);
    dibujar();
    programar();
  }

  // Movimiento reducido: un solo frame estático, sin bucle.
  function pintarQuieto() {
    cambio = 0;
    for (let i = 0; i < 3; i++) {
      colA[i] = paleta.a[i];
      colB[i] = paleta.b[i];
    }
    dibujar();
  }

  function alVisibilidad() {
    if (doc.hidden) {
      cancelarCuadro(idRaf);
      idRaf = 0;
    } else {
      programar();
    }
  }
  const alReducir = () => {
    if (reducir.matches) {
      cancelarCuadro(idRaf);
      idRaf = 0;
      pintarQuieto();
    } else {
      programar();
    }
  };
  doc.addEventListener("visibilitychange", alVisibilidad);
  reducir.addEventListener?.("change", alReducir);

  if (reducir.matches) pintarQuieto();
  else programar();

  return {
    pulso() {
      pulso = 1;
      if (reducir.matches) pintarQuieto();
    },
    setNivel(valor) {
      nivel = Math.max(0, Math.min(1, Number(valor) || 0));
      if (reducir.matches) pintarQuieto();
    },
    setHablando(valor) {
      hablando = Boolean(valor);
      if (reducir.matches) pintarQuieto();
    },
    setEstado(nuevo) {
      // Escribir el mismo valor también genera un registro de MutationObserver: quien llame a esto desde un
      // observador de data-estado (núcleo) entraría en un bucle de microtareas que congela la pestaña.
      const valor = nuevo ? String(nuevo).toLowerCase() : "";
      if (valor && document.body.dataset.estado !== valor) document.body.dataset.estado = valor;
      leerEstado();
    },
    get estado() { return estado; },
    destruir() {
      activo = false;
      cancelarCuadro(idRaf);
      idRaf = 0;
      observadorTamano.disconnect();
      observadorVista.disconnect();
      observadorEstado.disconnect();
      doc.removeEventListener("visibilitychange", alVisibilidad);
      reducir.removeEventListener?.("change", alReducir);
    }
  };
}
