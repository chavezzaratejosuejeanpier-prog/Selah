// Hidrología: sin integración verificada = NO_DISPONIBLE. Nunca se inventan niveles.
export function estadoHidrologico() {
  return {
    estado: "NO_DISPONIBLE",
    nivelesRio: null,
    caudales: null,
    avisos: null,
    fuentes: [],
    nota: "No hay integración verificada con fuentes hidrológicas oficiales. No se estiman niveles ni se generan mapas de inundación."
  };
}
