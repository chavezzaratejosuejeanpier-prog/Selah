// ==========================================================
// js/views/transparencia.js · Qué es real, estimado y simulado
// La misma metadata que usan los badges del resto de la app.
// ==========================================================
import { esc, icono, api, cargando } from "../core.js";

const GRUPOS = [
  { tipo: "real", titulo: "DATOS REALES", texto: "Vienen de una fuente pública verificable. Pueden fallar si no hay internet." },
  { tipo: "estimado", titulo: "ESTIMACIONES", texto: "Se calculan en tu equipo con reglas simples. Orientan, no diagnostican." },
  { tipo: "simulado", titulo: "SIMULADOS", texto: "Se generan para demostración. Nunca se presentan como medición real." }
];

export async function transparencia(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("escudo", 12)} SIN DATOS INVENTADOS</span>`);
  root.innerHTML = cargando("Leyendo la procedencia de los datos…");
  try {
    const datos = await api("/api/fuentes");
    root.innerHTML = `
      <div class="alerta alerta--oro">
        <span>${icono("escudo", 16)}</span>
        <div><b>SELAH no es un dispositivo médico ni un servicio de emergencia.</b> Si hay riesgo para ti o para otra persona, busca ayuda humana. Cada módulo indica aquí si su dato es real, estimado o simulado.</div>
      </div>
      <div class="grid-3 mt-16">
        ${GRUPOS.map((grupo) => {
          const items = (datos.fuentes || []).filter((f) => f.tipo === grupo.tipo);
          return `
            <article class="tarjeta">
              <header class="tarjeta__cab"><h3><span class="led"></span> ${grupo.titulo}</h3><span class="etiqueta-mini">${items.length}</span></header>
              <div class="tarjeta__cuerpo">
                <p class="texto-suave" style="font-size:.78rem">${esc(grupo.texto)}</p>
                <div class="mt-12" style="display:grid;gap:10px">
                  ${items.map((f) => `
                    <div class="dato-linea">
                      <span><b>${esc(f.nombre)}</b><br><small class="texto-tenue">${esc(f.detalle)}</small></span>
                    </div>`).join("") || `<p class="texto-tenue">Sin fuentes en esta categoría.</p>`}
                </div>
              </div>
            </article>`;
        }).join("")}
      </div>
      <article class="tarjeta mt-16">
        <header class="tarjeta__cab"><h3><span class="led"></span> CÓMO LEER SELAH</h3><span class="etiqueta-mini">${datos.resumen?.total || 0} FUENTES</span></header>
        <div class="tarjeta__cuerpo">
          <ol class="pasos">
            <li>Si ves una etiqueta verde, el dato viene de una API pública y tiene fecha de actualización.</li>
            <li>Si ves ámbar, es una estimación hecha en tu equipo: úsala como orientación, nunca como diagnóstico.</li>
            <li>Si ves rosa, es una simulación para demo o feria; no debe tomarse como una medición.</li>
            <li>Tus notas, ánimo y recuerdos nunca se envían a esas fuentes: solo se usan localmente o en el proveedor de IA que elijas.</li>
          </ol>
        </div>
      </article>`;
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
  }
}
