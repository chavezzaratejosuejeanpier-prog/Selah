// Estado real de proveedores de voz. No afirma disponibilidad sin evidencia.
export const PROVEEDORES_VOZ = Object.freeze(["reconocimiento-navegador", "sintesis-navegador", "elevenlabs"]);

export function estadoProveedoresVoz({
  soportaReconocimiento = false, soportaSintesis = false,
  elevenConfigurada = false, sinEleven = false
} = {}) {
  const sinClave = !elevenConfigurada || sinEleven;
  return [
    {
      id: "reconocimiento-navegador",
      disponible: Boolean(soportaReconocimiento),
      estado: soportaReconocimiento ? "CONFIGURADO" : "SIN CONFIGURAR",
      motivo: soportaReconocimiento ? "Web Speech API detectada en el navegador" : "El navegador no expone SpeechRecognition",
      internet: "posible (depende del navegador)",
      cancelable: true
    },
    {
      id: "sintesis-navegador",
      disponible: Boolean(soportaSintesis),
      estado: soportaSintesis ? "CONFIGURADO" : "SIN CONFIGURAR",
      motivo: soportaSintesis ? "speechSynthesis detectado" : "speechSynthesis no disponible",
      internet: "no requerido por SELAH",
      cancelable: true
    },
    {
      id: "elevenlabs",
      disponible: !sinClave && elevenConfigurada,
      estado: sinClave ? "SIN CONFIGURAR" : "CONFIGURADO",
      motivo: sinClave ? "Sin clave o fallback activado; se usa el navegador" : "Clave detectada en el servidor (no verificada en esta sesión)",
      internet: "sí",
      cancelable: true
    }
  ];
}
