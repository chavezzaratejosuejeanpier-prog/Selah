// Briefing diario con datos locales verificables y externos opcionales etiquetados.
export function construirBriefing({ fecha = new Date().toISOString().slice(0, 10), tareas = [], vencidas = [], eventos = [], proyectos = [], recordatorios = [], sesiones = [], clima = null, estadoProveedores = null } = {}) {
  const lineas = [
    `SELAH · resumen del ${fecha}`,
    `Tareas pendientes: ${tareas.length}. Vencidas: ${vencidas.length}.`,
    `Eventos próximos: ${eventos.length}. Proyectos activos: ${proyectos.length}.`,
    `Recordatorios activos: ${recordatorios.length}. Sesiones registradas: ${sesiones.length}.`
  ];
  if (vencidas.length) lineas.push(`Revisa primero: ${vencidas.slice(0, 3).map((t) => t.titulo || t.title).join(", ")}.`);
  if (clima?.fuente) lineas.push(`Clima (${clima.fuente}, actualizado ${clima.actualizado || "desconocido"}): ${clima.resumen || "sin resumen"}.`);
  else lineas.push("Clima no disponible en este momento.");
  if (estadoProveedores) lineas.push(`Proveedores: ${estadoProveedores.resumen || "estado no verificado"}.`);
  lineas.push("Los datos locales se obtuvieron de SQLite en este equipo. La IA puede no estar disponible.");
  return { texto: lineas.join(" "), fecha, fuentes: ["SQLite local", clima?.fuente || "sin clima"], generado: new Date().toISOString() };
}
