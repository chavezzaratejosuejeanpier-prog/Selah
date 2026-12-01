// Capacidades visibles por rol. El servidor sigue siendo la autoridad final:
// esto solo oculta/deshabilita acciones para evitar mensajes 403 confusos.

export const SELECTORES_POR_CAPACIDAD = Object.freeze({
  chat: [
    "#chatNucleoForm button", "#chatNucleoForm input", "#chatPanelForm button", "#chatPanelForm input",
    "#terminalForm button", "#terminalForm input", "#planEnviar"
  ],
  escribir: [
    "#animoGuardar", "#avisoCrear", "#bibGuardar", "#bloqueoGuardar", "#calCrear",
    "#climaGuardar", "#devImportar", "#flashCrear", "#memoriaGuardar", "#metaCrear",
    "#notActualizar", "#panelMetaForm button", "#pinGuardar", "#progGuardar",
    "#pulsoGuardar", "#rutinaCrear", "#scanGuardar", "#suenoGuardar", "#tempGuardar",
    "#vozGuardar", "#planGenerar", "#diaForm button"
  ],
  exportar: ["#repCsv", "#repJson", "#repImprimir", "#agendaIcs", "#docImprimir", "#backupDescargar"],
  herramientas: ["#docGenerar", "#plagioAnalizar", "#docImprimir", "#panelAbrirTerminal"],
  conectores: ["#tgEnviar", "#gmEnviar", "#iaRefrescar", "#devImportar"],
  borrarHistorial: ["#btnLimpiarChat"],
  administrar: ["#backupRestaurar", "#dirGuardar", "#dirPlantilla", "#auditRefrescar", "#sysGuardar"]
});

/** Oculta o deshabilita los controles no autorizados para el rol actual. */
export function aplicarCapacidades(capacidades = {}, raiz = document) {
  let ocultos = 0;
  let deshabilitados = 0;
  for (const [capacidad, selectores] of Object.entries(SELECTORES_POR_CAPACIDAD)) {
    if (capacidades[capacidad] !== false) continue;
    for (const selector of selectores) {
      for (const nodo of raiz.querySelectorAll(selector)) {
        if (capacidad === "administrar") {
          nodo.hidden = true;
          ocultos++;
          continue;
        }
        if ("disabled" in nodo) {
          nodo.disabled = true;
          deshabilitados++;
        }
        nodo.setAttribute("aria-disabled", "true");
        nodo.title = "Tu rol no permite esta acción";
      }
    }
  }
  return { ocultos, deshabilitados };
}
