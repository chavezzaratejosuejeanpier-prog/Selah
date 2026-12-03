// Clasificación conservadora: nunca interpreta frases casuales como órdenes de guardado.
import { sensibilidad } from "./privacy.mjs";

export const CATEGORIAS = Object.freeze([
  "conversacional", "personal", "preferencia", "episodica", "semantica",
  "procedimental", "proyecto", "academica", "operativa", "interes", "instruccion"
]);

const EXPLICITO = /^(?:recuerda que|recu[eé]rdame que|recu[eé]rdate que|acu[eé]rdate de que|acuerdate de que|guarda que|anota que|apunta que)\s+(.+)$/i;

const REGLAS = [
  { categoria: "instruccion", re: /(ll[áa]mame|(siempre|nunca) (me )?(respondas|respondes|uses|hables|llames)|resp[óo]ndeme siempre|h[áa]blame de)/i, tags: ["instruccion"] },
  { categoria: "preferencia", re: /(prefiero|me gusta|me agrada|quiero que respondas|mi estilo|mi idioma|mi voz)/i, tags: ["preferencia"] },
  { categoria: "interes", re: /(me interesa|me apasiona|mi pasatiempo|mi hobby|soy fan|me encanta)/i, tags: ["interes"] },
  { categoria: "proyecto", re: /(proyecto|desarroll|estoy construyendo|utilizamos|usamos|tecnolog[íi]a|feria tecnol[óo]gica)/i, tags: ["proyecto"] },
  { categoria: "academica", re: /(curso|clase|examen|tarea acad[ée]mica|ciclo|semestre|universidad|estudio)/i, tags: ["academica"] },
  { categoria: "procedimental", re: /(rutina|procedimiento|pasos|h[áa]bito)/i, tags: ["rutina"] },
  { categoria: "operativa", re: /(tarea pendiente|objetivo|meta|recordatorio)/i, tags: ["operativa"] },
  { categoria: "semantica", re: /(concepto|significa|definici[óo]n|aprend[íi])/i, tags: ["concepto"] },
  { categoria: "episodica", re: /(ayer|mañana|hoy|el viernes|el lunes|la semana pasada|en 20|el mes pasado)/i, tags: ["fecha"] }
];

export function esSolicitudExplicita(mensaje) {
  return EXPLICITO.test(String(mensaje || "").replace(/\s+/g, " ").trim());
}

export function extraerContenido(mensaje) {
  const coincidencia = String(mensaje || "").replace(/\s+/g, " ").trim().match(EXPLICITO);
  return coincidencia ? coincidencia[1].trim() : null;
}

export function clasificarRecuerdo(texto) {
  const valor = String(texto || "").trim();
  const coincidencia = valor.match(EXPLICITO);
  const contenido = (coincidencia ? coincidencia[1] : valor).replace(/[.!?]+$/, "").trim();
  const regla = REGLAS.find((r) => r.re.test(contenido));
  const fechaAproximada = /(mañana|ayer|viernes|lunes|semana pasada|mes pasado|pr[óo]ximo)/i.test(contenido);
  const sensible = sensibilidad(contenido);
  return {
    contenido,
    categoria: regla?.categoria || "personal",
    tags: regla?.tags || [],
    explicito: Boolean(coincidencia),
    fechaAproximada,
    sensible: sensible.sensible,
    motivosSensibilidad: sensible.motivos,
    verificado: false,
    confianza: regla ? "media" : "baja",
    explicacion: regla ? `Coincidencia con patrón de ${regla.categoria}` : "Sin patrón específico; se trata como dato personal"
  };
}
