// ==========================================================
// lib/plagio.mjs · Detector de originalidad local
// Compara el texto contra las fuentes con dos medidas:
//   1) Jaccard de shingles (frases de 5 palabras)  -> copia literal
//   2) Coseno de frecuencias de palabras           -> parafraseo cercano
// Devuelve porcentaje, nivel y fragmentos coincidentes para citar.
// No reemplaza Turnitin: es un primer filtro privado y sin internet.
// ==========================================================

const VACIAS = new Set([
  "de", "la", "que", "el", "en", "y", "a", "los", "del", "se", "las", "por",
  "un", "para", "con", "no", "una", "su", "al", "lo", "como", "más", "pero",
  "sus", "le", "ya", "o", "este", "sí", "porque", "esta", "entre", "cuando",
  "muy", "sin", "sobre", "también", "me", "hasta", "hay", "donde", "quien",
  "desde", "todo", "nos", "durante", "todos", "uno", "les", "ni", "contra",
  "otros", "ese", "eso", "ante", "ellos", "e", "esto", "mí", "antes", "algunos",
  "qué", "unos", "yo", "otro", "otras", "otra", "él", "tanto", "esa", "estos",
  "mucho", "quienes", "nada", "muchos", "cual", "poco", "ella", "estar", "estas",
  "algunas", "algo", "nosotros", "mi", "mis", "tú", "te", "ti", "tu", "tus",
  "ellas", "nosotras", "vosotros", "vosotras", "os", "mío", "mía", "míos",
  "mías", "tuyo", "tuya", "suyos", "nuestro", "nuestra", "vuestro", "vuestra"
]);

function normalizar(texto) {
  return String(texto)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function palabras(texto) {
  const norm = normalizar(texto);
  return norm ? norm.split(" ") : [];
}

function shingles(tokens, n = 5) {
  const salida = new Set();
  if (tokens.length < n) {
    if (tokens.length) salida.add(tokens.join(" "));
    return salida;
  }
  for (let i = 0; i <= tokens.length - n; i++) {
    salida.add(tokens.slice(i, i + n).join(" "));
  }
  return salida;
}

function coseno(a, b) {
  const fa = new Map();
  const fb = new Map();
  for (const t of a) fa.set(t, (fa.get(t) || 0) + 1);
  for (const t of b) fb.set(t, (fb.get(t) || 0) + 1);

  let producto = 0;
  for (const [t, v] of fa) {
    if (!VACIAS.has(t) && fb.has(t)) producto += v * fb.get(t);
  }
  const norma = (mapa) => {
    let s = 0;
    for (const [t, v] of mapa) if (!VACIAS.has(t)) s += v * v;
    return Math.sqrt(s);
  };
  const na = norma(fa);
  const nb = norma(fb);
  if (!na || !nb) return 0;
  return producto / (na * nb);
}

/** Fragmentos literales: ventanas de 5 palabras presentes en la fuente. */
function fragmentosCoincidentes(textoOriginal, tokensFuente) {
  const tokens = palabras(textoOriginal);
  if (tokens.length < 5) return [];
  const fuente = new Set(shingles(tokensFuente));
  const hallados = [];

  let inicio = -1;
  for (let i = 0; i <= tokens.length - 5; i++) {
    const ventana = tokens.slice(i, i + 5).join(" ");
    const coincide = fuente.has(ventana);
    if (coincide && inicio === -1) inicio = i;
    if (!coincide && inicio !== -1) {
      if (i - inicio >= 5) hallados.push([inicio, i - 1]);
      inicio = -1;
    }
  }
  if (inicio !== -1 && tokens.length - inicio >= 5) hallados.push([inicio, tokens.length - 1]);

  // Convertimos índices de palabras a texto legible (máx. 6 fragmentos).
  return hallados.slice(0, 6).map(([a, b]) => {
    const desde = Math.max(0, a * 6 - 3);
    const hasta = Math.min(textoOriginal.length, (b + 1) * 6 + 3);
    return textoOriginal.slice(desde, hasta).trim();
  });
}

/**
 * @param {string} texto
 * @param {Array<{nombre:string, contenido:string}>} fuentes
 */
export function analizarPlagio(texto, fuentes = []) {
  const tokensTexto = palabras(texto);
  if (tokensTexto.length < 10) {
    return {
      ok: false,
      error: "Escribe al menos 10 palabras para poder comparar.",
      score: 0
    };
  }

  const shTexto = shingles(tokensTexto);
  const detalleFuentes = [];
  const fragmentos = [];

  for (const fuente of fuentes) {
    const contenido = String(fuente?.contenido || "");
    if (contenido.trim().length < 10) continue;
    const tokensFuente = palabras(contenido);
    const shFuente = shingles(tokensFuente);

    let interseccion = 0;
    for (const sh of shTexto) if (shFuente.has(sh)) interseccion++;

    const jaccard = shFuente.size ? interseccion / Math.max(1, Math.min(shTexto.size, shFuente.size)) : 0;
    const cos = coseno(tokensTexto, tokensFuente);
    const score = Math.min(1, Math.max(0, jaccard * 0.68 + cos * 0.32));

    detalleFuentes.push({
      nombre: fuente.nombre || "Fuente sin nombre",
      score: Math.round(score * 100),
      palabras: tokensFuente.length
    });

    for (const f of fragmentosCoincidentes(texto, tokensFuente)) {
      if (!fragmentos.some((x) => x.texto === f)) {
        fragmentos.push({ texto: f, fuente: fuente.nombre || "Fuente sin nombre" });
      }
    }
  }

  const global = detalleFuentes.length
    ? Math.round(Math.max(...detalleFuentes.map((f) => f.score)) * 0.65 +
        (detalleFuentes.reduce((s, f) => s + f.score, 0) / detalleFuentes.length) * 0.35)
    : 0;

  const nivel = global >= 60 ? "alto" : global >= 30 ? "medio" : "bajo";
  const veredicto =
    nivel === "alto"
      ? "Hay copia extensa: reescribe con tus palabras y cita las fuentes."
      : nivel === "medio"
        ? "Hay coincidencias: parafrasea y agrega la cita correspondiente."
        : "El texto se ve original frente a las fuentes comparadas. Aun así, cita siempre.";

  return {
    ok: true,
    score: global,
    nivel,
    veredicto,
    palabras: tokensTexto.length,
    fuentes: detalleFuentes,
    fragmentos,
    metodo: "Jaccard de shingles (5 palabras) + coseno TF; 100% local."
  };
}
