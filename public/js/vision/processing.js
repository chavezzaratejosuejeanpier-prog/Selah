// Métricas locales calculadas con puros números; nunca se presentan como detección de objetos.
export function histograma(pixeles, buckets = 16) {
  const salida = new Array(buckets).fill(0);
  if (!pixeles || !pixeles.length) return salida;
  for (let i = 0; i < pixeles.length; i += 4) {
    const brillo = Math.round((pixeles[i] * 0.299 + pixeles[i + 1] * 0.587 + pixeles[i + 2] * 0.114) / 256 * (buckets - 1));
    salida[Math.max(0, Math.min(buckets - 1, brillo))]++;
  }
  return salida;
}

export function evaluarIluminacion(hist) {
  const total = hist.reduce((s, n) => s + n, 0) || 1;
  let suma = 0;
  for (let i = 0; i < hist.length; i++) suma += (i / (hist.length - 1)) * hist[i];
  const media = suma / total;
  const oscuros = hist.slice(0, 2).reduce((s, n) => s + n, 0) / total;
  const claros = hist.slice(-2).reduce((s, n) => s + n, 0) / total;
  return {
    tipo: "CALCULADO",
    brilloMedio: Number(media.toFixed(3)),
    fraccionOscura: Number(oscuros.toFixed(3)),
    fraccionClara: Number(claros.toFixed(3)),
    recomendacion: media < 0.25 ? "Aumenta la luz" : media > 0.85 ? "Reduce el brillo o evita reflejos" : "Iluminación aceptable"
  };
}

export function evaluarNitidez(pixeles, ancho, alto) {
  if (!pixeles || ancho < 3 || alto < 3) return { tipo: "ESTIMADO", valor: null, motivo: "Imagen demasiado pequeña" };
  let acumulado = 0;
  let muestras = 0;
  const indice = (x, y) => (y * ancho + x) * 4;
  for (let y = 1; y < alto - 1; y += 2) {
    for (let x = 1; x < ancho - 1; x += 2) {
      const c = pixeles[indice(x, y)];
      const izq = pixeles[indice(x - 1, y)];
      const der = pixeles[indice(x + 1, y)];
      const arr = pixeles[indice(x, y - 1)];
      const ab = pixeles[indice(x, y + 1)];
      acumulado += Math.abs(4 * c - izq - der - arr - ab);
      muestras++;
    }
  }
  const valor = muestras ? acumulado / muestras : 0;
  return { tipo: "ESTIMADO", valor: Number(valor.toFixed(2)), motivo: "Varianza aproximada del canal rojo" };
}

export function detectarCambios(a, b, umbral = 8) {
  if (!a || !b || a.length !== b.length) return { tipo: "CALCULADO", cambio: null, motivo: "Frames no comparables" };
  let cambios = 0;
  for (let i = 0; i < a.length; i += 16) {
    if (Math.abs(a[i] - b[i]) > umbral) cambios++;
  }
  const muestras = Math.ceil(a.length / 16) || 1;
  const fraccion = cambios / muestras;
  return { tipo: "CALCULADO", cambio: fraccion > 0.02, fraccion: Number(fraccion.toFixed(4)) };
}

export function redimensionarParametros(ancho, alto, maxAncho = 900) {
  if (!ancho || !alto) return null;
  const escala = Math.min(1, maxAncho / ancho);
  return { ancho: Math.max(1, Math.round(ancho * escala)), alto: Math.max(1, Math.round(alto * escala)), escala };
}
