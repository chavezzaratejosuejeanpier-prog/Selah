// ==========================================================
// lib/fuentes.mjs · Procedencia de cada dato que muestra SELAH
// Una sola definición alimenta la API, la interfaz y la vista
// de transparencia. Así el texto nunca se contradice.
// ==========================================================

export const FUENTES = {
  clima: {
    nombre: "Open-Meteo", tipo: "real",
    detalle: "Temperatura, humedad y lluvia de una API pública. Se guarda en caché 10 minutos."
  },
  sismos: {
    nombre: "USGS", tipo: "real",
    detalle: "Sismos reportados por el Servicio Geológico de EE. UU. Se actualiza cada 5 minutos."
  },
  tsunami: {
    nombre: "NOAA · NWS · PTWC", tipo: "real",
    detalle: "Alertas y boletines oficiales. Puede mostrar 'sin datos' si no hay avisos activos."
  },
  cisa: {
    nombre: "CISA KEV", tipo: "real",
    detalle: "Catálogo de vulnerabilidades explotadas realmente. Se actualiza cada 12 horas."
  },
  mapa: {
    nombre: "OpenStreetMap", tipo: "real",
    detalle: "Teselas del mapa servidas por tu equipo con atribución de OpenStreetMap."
  },
  mineria: {
    nombre: "Telemetría simulada", tipo: "simulado",
    detalle: "Las ubicaciones son reales; temperatura, vibración, PM2.5 y producción se generan localmente para demostración."
  },
  pulso: {
    nombre: "Pulso por cámara", tipo: "estimado",
    detalle: "Experimental: estima variaciones de color de la piel. No es un pulsómetro ni un dispositivo médico."
  },
  bienestar: {
    nombre: "Heurística local", tipo: "estimado",
    detalle: "Estrés, energía, sueño y temperatura corporal se calculan con reglas simples, no con sensores clínicos."
  },
  vision: {
    nombre: "Captura bajo demanda", tipo: "real",
    detalle: "Un único frame de cámara o pantalla se envía al proveedor de IA cuando pulsas analizar. Nada se graba."
  },
  demo: {
    nombre: "Guion de feria", tipo: "simulado",
    detalle: "Narrativa de 90 segundos. Los valores de lluvia y sismos salen de las APIs si están disponibles."
  }
};

export function listarFuentes() {
  return Object.entries(FUENTES).map(([id, fuente]) => ({ id, ...fuente }));
}

export function resumenFuentes() {
  const total = Object.keys(FUENTES).length;
  const conteo = Object.values(FUENTES).reduce((acc, f) => {
    acc[f.tipo] = (acc[f.tipo] || 0) + 1;
    return acc;
  }, {});
  return { total, conteo };
}
