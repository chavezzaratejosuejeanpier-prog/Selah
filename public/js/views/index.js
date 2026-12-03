// ==========================================================
// js/views/index.js · Registro de vistas
// Cada módulo:pestaña apunta a una función que dibuja su contenido.
// Para añadir una vista: créala en su archivo y regístrala aquí.
// ==========================================================
import { panel } from "./panel.js";
import { nucleo } from "./nucleo.js";
import { acompanamiento } from "./acompanamiento.js";
import { memoria } from "./memoria.js";
import { espiritual } from "./espiritual.js";
import { bienestar } from "./bienestar.js";
import { territorio } from "./territorio.js";
import { directorio } from "./directorio.js";
import { control } from "./control.js";
import { vision } from "./vision.js";
import { actualidad } from "./actualidad.js";
import { biblioteca } from "./biblioteca.js";
import { feria } from "./feria.js";
import { aprendizaje } from "./aprendizaje.js";
import { repaso } from "./repaso.js";
import { productividad } from "./productividad.js";
import { programaciones } from "./programaciones.js";
import { conexiones } from "./conexiones.js";
import { seguridad } from "./seguridad.js";
import { transparencia } from "./transparencia.js";
import { administracion } from "./administracion.js";

export const VISTAS = {
  "panel:resumen": panel,

  "nucleo:conversacion": nucleo,
  "nucleo:voz": nucleo,
  "nucleo:pausa": nucleo,
  "nucleo:windows": nucleo,

  "acompanamiento:animo": acompanamiento,
  "acompanamiento:progreso": acompanamiento,
  "acompanamiento:conocimientos": acompanamiento,
  "acompanamiento:memoria": memoria,
  "acompanamiento:rutinas": acompanamiento,

  "espiritual:devocional": espiritual,
  "espiritual:lectura": espiritual,
  "espiritual:oracion": espiritual,
  "espiritual:principios": espiritual,
  "espiritual:concordancia": espiritual,

  "bienestar:escaner": bienestar,
  "bienestar:pulso": bienestar,
  "bienestar:sueno": bienestar,
  "bienestar:temperatura": bienestar,

  "territorio:clima": territorio,
  "territorio:sismos": territorio,
  "territorio:mineria": territorio,
  "territorio:ayuda": directorio,

  "vision:camara": vision,
  "vision:pantalla": vision,

  "actualidad:noticias": actualidad,
  "actualidad:buscar": actualidad,
  "actualidad:biblioteca": biblioteca,

  "feria:crisis": feria,

  "aprendizaje:academico": aprendizaje,
  "aprendizaje:repaso": repaso,
  "aprendizaje:plagio": aprendizaje,
  "aprendizaje:juegos": aprendizaje,

  "productividad:metas": productividad,
  "productividad:documentos": productividad,
  "productividad:reportes": productividad,
  "productividad:agenda": productividad,
  "productividad:programaciones": programaciones,

  "conexiones:ia": conexiones,
  "conexiones:musica": conexiones,
  "conexiones:oficina": conexiones,
  "conexiones:mensajeria": conexiones,
  "conexiones:dev": conexiones,

  "seguridad:auditoria": seguridad,
  "seguridad:contrasenas": seguridad,
  "seguridad:amenazas": seguridad,
  "seguridad:privacidad": seguridad,
  "seguridad:transparencia": transparencia,

  "control:apps": control,
  "control:documentos": control,
  "control:conectores": control,

  "administracion:usuarios": administracion,
  "administracion:datos": administracion,
  "administracion:notificaciones": administracion,
  "administracion:sistema": administracion
};
