// Comandos de control de voz. No ejecutan nada: devuelven una intención.
export function interpretarComandoVoz(texto, { volumen = 1, velocidad = 1, planActivo = null } = {}) {
  const t = String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.,!?¿¡]+/g, "").trim();

  if (/^(silencio|callate|detente|para|stop)$/.test(t)) return { tipo: "SILENCIO" };
  if (/^(deja de hablar|no hables|basta)$/.test(t)) return { tipo: "DETENER_HABLA" };
  if (/^(repite|repitelo|otra vez)$/.test(t)) return { tipo: "REPETIR" };
  if (/^(habla mas despacio|mas despacio|mas lento)$/.test(t)) return { tipo: "VELOCIDAD", valor: Math.max(0.7, Number(velocidad) - 0.15) };
  if (/^(habla mas rapido|mas rapido|mas veloz)$/.test(t)) return { tipo: "VELOCIDAD", valor: Math.min(1.4, Number(velocidad) + 0.15) };
  if (/^(sube el volumen|volumen arriba|mas alto)$/.test(t)) return { tipo: "VOLUMEN_SELAH", valor: Math.min(1, Number(volumen) + 0.1) };
  if (/^(baja el volumen|volumen abajo|mas bajo)$/.test(t)) return { tipo: "VOLUMEN_SELAH", valor: Math.max(0, Number(volumen) - 0.1) };
  if (/^(continua|continuar|sigue)$/.test(t)) return { tipo: "CONTINUAR" };
  if (/^(que estas haciendo|que haces|estado)$/.test(t)) return { tipo: "ESTADO" };
  if (/^(muestrame el progreso|progreso|como va)$/.test(t)) return { tipo: "PROGRESO" };
  if (/^(cancela el plan|cancela la tarea|deten la tarea|detener tarea)$/.test(t)) {
    return planActivo ? { tipo: "CANCELAR_PLAN", planId: planActivo } : { tipo: "SIN_PLAN" };
  }
  if (/^(que has completado|que terminaste)$/.test(t)) return { tipo: "COMPLETADAS" };
  if (/^(activa conversacion continua|conversacion continua on)$/.test(t)) return { tipo: "CONTINUA", valor: true };
  if (/^(desactiva conversacion continua|conversacion continua off)$/.test(t)) return { tipo: "CONTINUA", valor: false };
  if (/^(modo jarvis|estilo jarvis)$/.test(t)) return { tipo: "ESTILO", valor: "jarvis" };
  if (/^(modo sereno|estilo sereno|modo tecnico|estilo tecnico|modo presentacion|estilo presentacion)$/.test(t)) {
    return { tipo: "ESTILO", valor: t.includes("sereno") ? "sereno" : t.includes("tecnico") ? "tecnico" : "presentacion" };
  }
  if (/^(que proveedores tienes disponibles|proveedores disponibles)$/.test(t)) return { tipo: "CONECTORES_PROVEEDORES" };
  if (/^(utiliza el proveedor local|usar proveedor local)$/.test(t)) return { tipo: "CONECTORES_LOCAL" };
  if (/^(cambia al modo solo local|modo solo local)$/.test(t)) return { tipo: "CONECTORES_SOLO_LOCAL" };
  if (/^(comprueba gemini|estado de gemini)$/.test(t)) return { tipo: "CONECTORES_CHECK" };
  if (/^(que servicios estan conectados|servicios conectados)$/.test(t)) return { tipo: "CONECTORES_SERVICIOS" };
  if (/^(muestrame mi agenda externa|agenda externa)$/.test(t)) return { tipo: "CONECTORES_CALENDAR" };
  if (/^(prepara un borrador de correo|borrador de correo)$/.test(t)) return { tipo: "CONECTORES_EMAIL" };
  if (/^(ensename este tema|explicame este tema|ensenarme|tutor)$/.test(t)) return { tipo: "TUTOR" };
  if (/^(hazme una pregunta|genera una pregunta|quiz)$/.test(t)) return { tipo: "PREGUNTA_ESTUDIO" };
  if (/^(inicia una evaluacion|comenzar evaluacion)$/.test(t)) return { tipo: "EVALUACION" };
  if (/^(muestrame mis repasos pendientes|repasos pendientes|mis flashcards)$/.test(t)) return { tipo: "REPASOS" };
  if (/^(crea una sesion de estudio|inicia una sesion de estudio)$/.test(t)) return { tipo: "SESION_ESTUDIO" };
  if (/^(registra que dormi|registra mi sueno|dormi siete horas)$/.test(t)) return { tipo: "REGISTRO_SUENO" };
  if (/^(inicia una pausa de respiracion|respiracion 4 4 4)$/.test(t)) return { tipo: "RESPIRACION" };
  if (/^(muestrame mis habitos|mis habitos)$/.test(t)) return { tipo: "HABITOS" };
  if (/^(registra como me siento|como me siento)$/.test(t)) return { tipo: "DIARIO" };
  if (/^(inicia mi reflexion diaria|reflexion diaria)$/.test(t)) return { tipo: "REFLEXION" };
  if (/^(analiza las condiciones de piura|analiza mi region|resumen territorial)$/.test(t)) return { tipo: "CRISIS_RESUMEN" };
  if (/^(consulta los ultimos sismos|ultimos sismos|consultar sismos)$/.test(t)) return { tipo: "CRISIS_SISMOS" };
  if (/^(hay boletines oficiales|boletines oficiales|consultar boletines)$/.test(t)) return { tipo: "CRISIS_BOLETINES" };
  if (/^(muestrame el mapa|abrir mapa|ver el mapa)$/.test(t)) return { tipo: "CRISIS_MAPA" };
  if (/^(genera un informe de situacion|reporte de situacion)$/.test(t)) return { tipo: "CRISIS_INFORME" };
  if (/^(inicia el simulacro|iniciar simulacro)$/.test(t)) return { tipo: "SIMULACION_INICIAR" };
  if (/^(pausa el ejercicio|pausar simulacro)$/.test(t)) return { tipo: "SIMULACION_PAUSAR" };
  if (/^(finaliza la simulacion|termina el simulacro)$/.test(t)) return { tipo: "SIMULACION_FINALIZAR" };
  if (/^(organiza mi dia|planifica mi semana|organiza mi semana)$/.test(t)) return { tipo: "PLANIFICAR" };
  if (/^(que tengo pendiente|mis tareas pendientes|que actividades tengo)$/.test(t)) return { tipo: "TAREAS" };
  if (/^(crea una tarea|agrega una tarea)/.test(t)) return { tipo: "CREAR_TAREA" };
  if (/^(completa esta tarea|marca esta tarea como terminada)$/.test(t)) return { tipo: "COMPLETAR_TAREA" };
  if (/^(muestrame mis proyectos|mis proyectos|estado de mi proyecto)$/.test(t)) return { tipo: "PROYECTOS" };
  if (/^(genera un informe|crea una presentacion|genera un excel)$/.test(t)) return { tipo: "DOCUMENTO" };
  if (/^(inicia una sesion de concentracion|inicia una sesion de estudio|activa el temporizador)$/.test(t)) return { tipo: "FOCUS_INICIAR" };
  if (/^(pausa el temporizador|deten el temporizador)$/.test(t)) return { tipo: "FOCUS_PAUSAR" };
  if (/^(cuanto tiempo he registrado hoy|mis estadisticas de hoy)$/.test(t)) return { tipo: "ANALITICA" };
  if (/^(que actividad deberia priorizar|que hago primero)$/.test(t)) return { tipo: "PRIORIDADES" };
  if (/^(analiza el estado de mi computadora|estado de mi computadora|reporte del sistema)$/.test(t)) return { tipo: "SISTEMA" };
  if (/^(cuanta ram estoy utilizando|cuanta memoria estoy usando|como esta la ram)$/.test(t)) return { tipo: "SISTEMA_RAM" };
  if (/^(como esta mi gpu|estado de la gpu)$/.test(t)) return { tipo: "SISTEMA_GPU" };
  if (/^(que aplicaciones estan abiertas|que aplicaciones tengo abiertas)$/.test(t)) return { tipo: "SISTEMA_APPS" };
  if (/^(abre mi proyecto|abre mi proyecto selah|abre el proyecto)$/.test(t)) return { tipo: "ABRIR_PROYECTO" };
  if (/^(busca mi presentacion|busca un archivo)$/.test(t)) return { tipo: "BUSCAR_ARCHIVO" };
  if (/^(reduce el volumen|baja el volumen del sistema)$/.test(t)) return { tipo: "VOLUMEN_SELAH", valor: 0.8 };
  if (/^(activa modo programacion|modo programacion)$/.test(t)) return { tipo: "PERFIL", valor: "programacion" };
  if (/^(activa modo estudio|modo estudio|activa modo feria|modo feria)$/.test(t)) return { tipo: "PERFIL", valor: t.includes("estudio") ? "estudio" : "feria" };
  if (/^(activa el modo vision|modo vision|abre vision)$/.test(t)) return { tipo: "VISION_CAMARA" };
  if (/^(analiza mi pantalla|ver pantalla|muestrame la pantalla)$/.test(t)) return { tipo: "VISION_PANTALLA" };
  if (/^(finaliza el modo vision|cierra la camara|apaga la camara)$/.test(t)) return { tipo: "VISION_FIN" };
  if (/^(que estas viendo|analiza esta imagen|lee este documento|explicame este error|explicame este grafico)$/.test(t)) return { tipo: "VISION_PREGUNTA" };
  if (/^(recuerda que|recuerdame que|guarda que|anota que)\s+(.+)$/.test(t)) return { tipo: "RECORDAR" };
  if (/^(olvida|borra|elimina)( este| este recuerdo| mi recuerdo)?/i.test(t)) return { tipo: "OLVIDAR" };
  if (/^(muestrame mis recuerdos|mis recuerdos|lista de recuerdos)$/.test(t)) return { tipo: "VER_RECUERDOS" };
  if (/^(desactiva la memoria|memoria off|no recuerdes esta conversacion)$/.test(t)) return { tipo: "MEMORIA", valor: false };
  if (/^(activa la memoria|memoria on)$/.test(t)) return { tipo: "MEMORIA", valor: true };
  if (/^(que recuerdas|que sabes sobre|recuerdas algo sobre)/.test(t)) return { tipo: "CONSULTAR_MEMORIA" };
  const decision = clasificarAutorizacion(t, { estricto: true });
  if (decision === "rechazar") return { tipo: "RECHAZAR_AUTORIZACION" };
  if (decision === "aprobar") return { tipo: "APROBAR" };
  return null;
}

const normalizar = (texto) => String(texto || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.,;:!?¿¡«»"]+/g, " ").replace(/\s+/g, " ").trim();
const RECHAZO = /\b(cancelar? la autorizacion|no autoriz\w*|no aprueb\w*|rechaz\w*|cancel\w*|no)\b/g;
const APROBACION = /\b(aprueba esta accion|aprueb\w*|autoriz\w*|confirmo|si)\b/g;

// Decide una autorización pendiente. La negación siempre gana: una transcripción parcial,
// repetida o mezclada («si no», «rechaza rechaza», «aprueba… no autorizo») nunca aprueba.
// estricto: solo frases completas de autorización (para no secuestrar «cancela mi cita» sin pendiente).
export function clasificarAutorizacion(texto, { estricto = false } = {}) {
  const t = normalizar(texto);
  if (!t) return null;
  const negacion = /\b(rechaz\w*|cancel\w*|no)\b/.test(t);
  if (!t.replace(RECHAZO, "").trim()) return "rechazar";
  if (!negacion && !t.replace(APROBACION, "").trim()) return "aprobar";
  if (!estricto && negacion) return "rechazar";
  return null;
}

export const COMANDOS_RECONOCIDOS = Object.freeze([
  "Selah", "Escucha", "Silencio", "Deja de hablar", "Repite", "Habla más despacio",
  "Habla más rápido", "Sube el volumen", "Baja el volumen", "Continúa",
  "¿Qué estás haciendo?", "Muéstrame el progreso", "Cancela el plan",
  "Detén la tarea", "¿Qué has completado?", "Activa conversación continua",
  "Desactiva conversación continua", "Modo Jarvis", "Modo Sereno"
]);
