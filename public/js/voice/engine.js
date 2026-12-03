// Composición del Voice Engine. Sin DOM: se integra desde public/js/voice.js.
import { interpretarComandoVoz } from "./commands.js";
import { narrarEvento, narrarRespuesta } from "./narrator.js";

export function crearVoiceEngine({
  maquina = null, turnos = null, activacion = null, cola = null,
  diagnostico = null, reproducir = () => Promise.resolve(), interrumpir = () => {}, bombear = () => {},
  enviarTexto = () => {}, cancelarPlan = () => {}, sonar = () => {},
  ajustar = () => {}, aprobar = () => {}, leerRespuestas = () => true,
  modo = () => "equilibrado", ahora = Date.now
} = {}) {
  let ultimoTexto = "";
  let enNarracion = false;

  function narrar(texto, opciones = {}) {
    if (!leerRespuestas()) return "";
    const limpio = narrarRespuesta({ respuesta: texto, ...opciones, modo: modo() });
    if (!limpio) return "";
    if (limpio === ultimoTexto && ahora() - (opciones.creado || 0) < 2000) return "";
    ultimoTexto = limpio;
    cola?.encolar({ texto: limpio, prioridad: opciones.urgente ? 10 : 0, motivo: opciones.motivo || "respuesta" });
    return limpio;
  }

  function comando(cmd) {
    switch (cmd.tipo) {
      case "SILENCIO":
        reproducirCancelar();
        sonar("silencio");
        turnos?.reposo();
        return { tipo: "SILENCIO" };
      case "DETENER_HABLA":
        reproducirCancelar();
        return { tipo: "DETENER_HABLA" };
      case "REPETIR":
        if (ultimoTexto) {
          cola?.encolar({ texto: ultimoTexto, prioridad: 8, motivo: "repetir" });
          bombear();
        }
        return { tipo: "REPETIR" };
      case "VELOCIDAD":
      case "VOLUMEN_SELAH":
      case "CONTINUA":
      case "ESTILO":
        ajustar(cmd);
        return { tipo: cmd.tipo };
      case "CANCELAR_PLAN":
        cancelarPlan(cmd.planId);
        turnos?.cancelar();
        return { tipo: "CANCELAR_PLAN" };
      case "SIN_PLAN":
        return { tipo: "SIN_PLAN", mensaje: "No hay un plan activo." };
      case "APROBAR":
      case "RECHAZAR_AUTORIZACION":
        aprobar(cmd);
        return { tipo: cmd.tipo };
      case "ESTADO":
      case "PROGRESO":
      case "COMPLETADAS":
        enviarTexto(cmd.tipo === "ESTADO" ? "¿Qué estás haciendo?" : cmd.tipo === "PROGRESO" ? "Muéstrame el progreso" : "¿Qué has completado?");
        return { tipo: cmd.tipo };
      case "CONECTORES_PROVEEDORES":
      case "CONECTORES_LOCAL":
      case "CONECTORES_SOLO_LOCAL":
      case "CONECTORES_CHECK":
      case "CONECTORES_SERVICIOS":
      case "CONECTORES_CALENDAR":
      case "CONECTORES_EMAIL":
        enviarTexto(cmd.texto || cmd.tipo);
        return { tipo: cmd.tipo };
      case "TUTOR":
      case "PREGUNTA_ESTUDIO":
      case "EVALUACION":
      case "REPASOS":
      case "SESION_ESTUDIO":
      case "REGISTRO_SUENO":
      case "RESPIRACION":
      case "HABITOS":
      case "DIARIO":
      case "REFLEXION":
        enviarTexto(cmd.texto || cmd.tipo);
        return { tipo: cmd.tipo };
      case "CRISIS_MAPA":
        if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("selah:crisis-mapa"));
        return { tipo: "CRISIS_MAPA" };
      case "CRISIS_RESUMEN":
      case "CRISIS_SISMOS":
      case "CRISIS_BOLETINES":
      case "CRISIS_INFORME":
      case "SIMULACION_INICIAR":
      case "SIMULACION_PAUSAR":
      case "SIMULACION_FINALIZAR":
        enviarTexto(cmd.texto || cmd.tipo);
        return { tipo: cmd.tipo };
      case "PLANIFICAR":
      case "TAREAS":
      case "CREAR_TAREA":
      case "COMPLETAR_TAREA":
      case "PROYECTOS":
      case "DOCUMENTO":
      case "FOCUS_INICIAR":
      case "FOCUS_PAUSAR":
      case "ANALITICA":
      case "PRIORIDADES":
        enviarTexto(cmd.texto || cmd.tipo);
        return { tipo: cmd.tipo };
      case "SISTEMA":
      case "SISTEMA_RAM":
      case "SISTEMA_GPU":
      case "SISTEMA_APPS":
      case "ABRIR_PROYECTO":
      case "BUSCAR_ARCHIVO":
      case "PERFIL":
        enviarTexto(cmd.texto || cmd.tipo);
        return { tipo: cmd.tipo };
      case "VISION_CAMARA":
      case "VISION_PANTALLA":
      case "VISION_FIN":
        if (typeof document !== "undefined") {
          document.dispatchEvent(new CustomEvent("selah:vision", {
            detail: { accion: cmd.tipo === "VISION_CAMARA" ? "camara" : cmd.tipo === "VISION_PANTALLA" ? "pantalla" : "fin" }
          }));
        }
        return { tipo: cmd.tipo };
      case "VISION_PREGUNTA":
        enviarTexto(cmd.texto || "Analiza la imagen visible");
        return { tipo: "VISION_PREGUNTA" };
      case "RECORDAR":
      case "OLVIDAR":
      case "VER_RECUERDOS":
      case "CONSULTAR_MEMORIA":
        enviarTexto(cmd.texto || cmd.tipo);
        return { tipo: cmd.tipo };
      case "MEMORIA":
        ajustar({ tipo: "MEMORIA", valor: cmd.valor });
        enviarTexto(cmd.valor ? "Activa la memoria" : "Desactiva la memoria");
        return { tipo: "MEMORIA" };
      case "CONTINUAR":
        return { tipo: "CONTINUAR" };
      default:
        return { tipo: "DESCONOCIDO" };
    }
  }

  function reproducirCancelar() {
    cola?.limpiar();
    enNarracion = false;
    interrumpir();
    diagnostico?.interrumpir();
  }

  return {
    get ultimoTexto() { return ultimoTexto; },
    get enNarracion() { return enNarracion; },
    procesarTranscripcion(texto) {
      const resultado = activacion?.procesar(texto, ahora()) || { activacion: false, comando: texto, tipo: "directo" };
      diagnostico?.transcripcion(texto);
      if (resultado.tipo === "ignorado" || resultado.tipo === "repetido") return { tipo: resultado.tipo };
      if (resultado.soloActivacion) {
        turnos?.iniciar();
        return { tipo: "ACTIVACION" };
      }
      if (resultado.activacion) turnos?.iniciar();
      const cmd = interpretarComandoVoz(resultado.comando, { planActivo: turnos?.planActivo });
      if (cmd) return comando({ ...cmd, texto: resultado.comando });
      turnos?.transcribir(resultado.comando);
      enviarTexto(resultado.comando);
      return { tipo: "MENSAJE", texto: resultado.comando };
    },
    narrar,
    eventoIC(evento) {
      const texto = narrarEvento(evento, { modo: modo(), planActivo: turnos?.planActivo });
      if (!texto) return null;
      if (evento.tipo === "step.failed" || evento.tipo === "plan.failed") diagnostico?.error(texto);
      return narrar(texto, { urgente: evento.tipo === "approval.required", motivo: evento.tipo });
    },
    reproducirSiguiente() {
      const item = cola?.siguiente();
      if (!item) return null;
      enNarracion = true;
      diagnostico?.registrar({ reproduccionActiva: true, longitudCola: cola?.longitud || 0 });
      Promise.resolve(reproducir(item)).finally(() => {
        enNarracion = false;
        diagnostico?.registrar({ reproduccionActiva: false, longitudCola: cola?.longitud || 0 });
      });
      return item;
    },
    interrumpir() { reproducirCancelar(); },
    desactivar() {
      activacion?.desactivar();
      cola?.limpiar();
      turnos?.reposo();
    },
    get estado() { return maquina?.estado || turnos?.estado || null; }
  };
}
