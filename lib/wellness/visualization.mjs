// Visualización corporal: solo declara qué representa cada capa, sin diagnósticos.
export const CAPAS = Object.freeze([
  { id: "modelo-decorativo", tipo: "animacion_educativa", descripcion: "Malla corporal dibujada en Canvas", medico: false },
  { id: "movimiento", tipo: "seguimiento_visual", descripcion: "Movimiento detectado en cámara bajo consentimiento", medico: false },
  { id: "pulso-experimental", tipo: "estimacion_experimental", descripcion: "Estimación de pulso por color de piel", medico: false },
  { id: "datos-manuales", tipo: "registro_usuario", descripcion: "Datos introducidos por la persona", medico: false },
  { id: "simulacion", tipo: "simulado", descripcion: "Ejercicio demostrativo", medico: false }
]);

export function estadoVisualizacion({ capa = "modelo-decorativo" } = {}) {
  const capaDef = CAPAS.find((c) => c.id === capa) || CAPAS[0];
  return {
    ...capaDef,
    nota: "SELAH no analiza el interior del cuerpo con una cámara convencional ni muestra órganos enfermos."
  };
}
