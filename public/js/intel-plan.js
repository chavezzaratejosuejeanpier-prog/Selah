// Componente reutilizable de planes operativos dentro del chat existente.
import { $, $$, esc, icono, api, toast } from "./core.js";

const ETIQUETA = {
  PENDING: "pendiente", READY: "listo", AWAITING_APPROVAL: "autorización",
  RUNNING: "ejecutando", COMPLETED: "verificado", FAILED: "fallido",
  CANCELLED: "cancelado", SKIPPED: "omitido", BLOCKED: "bloqueado",
  TIMEOUT: "tiempo agotado", UNKNOWN_OUTCOME: "resultado incierto"
};

function tonoPaso(estado) {
  if (estado === "COMPLETED") return "COMPLETED";
  if (estado === "FAILED" || estado === "BLOCKED") return estado;
  if (estado === "TIMEOUT" || estado === "UNKNOWN_OUTCOME") return "FAILED";
  if (estado === "AWAITING_APPROVAL") return "AWAITING_APPROVAL";
  if (estado === "RUNNING") return "RUNNING";
  return estado || "PENDING";
}

// Memoria de la pestaña para el Centro de actividad: últimos planes y eventos reales recibidos (no se inventa nada).
const planes = new Map();
const eventos = [];
export const actividad = { planes, eventos };

export function agregarPlan(datos = {}, destinos = null) {
  const plan = datos.plan;
  if (!plan) return null;
  if (!destinos) {
    planes.delete(plan.id);
    planes.set(plan.id, datos);
    if (planes.size > 12) planes.delete(planes.keys().next().value);
  }
  const resultados = datos.resultados || {};
  const pasos = plan.pasos || [];
  const completados = pasos.filter((p) => p.estado === "COMPLETED").length;
  const porcentaje = pasos.length ? Math.round((completados / pasos.length) * 100) : 0;
  const aprobaciones = Object.entries(resultados)
    .filter(([, r]) => r?.estado === "AWAITING_APPROVAL")
    .map(([stepId, r]) => ({ stepId, firma: r.firma || "" }));
  const planId = esc(plan.id || "");
  const documentos = (datos.documentos || []).map((d, i) =>
    `<a class="enlace" href="data:${esc(d.mime)};base64,${esc(d.base64)}" download="${esc(d.nombre)}">Descargar ${esc(d.nombre)}</a>${i < datos.documentos.length - 1 ? " · " : ""}`
  ).join("");

  const lineas = pasos.map((p) => {
    const r = resultados[p.id] || {};
    return `<li class="plan-paso" data-paso="${esc(p.id || "")}" data-estado="${tonoPaso(p.estado)}">
      <span class="plan-paso__punto" aria-hidden="true"></span>
      <div style="min-width:0">
        <b>${esc(p.herramienta || p.nombre || "Paso")}</b>
        <small>${esc(ETIQUETA[p.estado] || p.estado || "pendiente")}${r.fuente ? ` · ${esc(r.fuente)}` : ""}${r.error ? ` · ${esc(r.error)}` : ""}</small>
      </div>
      <small>${esc(p.riesgo || "")}</small>
    </li>`;
  }).join("");

  const cancelable = ["CREATED", "RUNNING", "AWAITING_APPROVAL"].includes(plan.estado);

  const html = `
    <span class="msg__avatar">${icono("spark", 13)}</span>
    <div class="msg__burbuja">
      <div class="plan-card" data-plan-card="${planId}">
        <div class="plan-card__cab">
          <div style="min-width:0">
            <b>Plan operativo · ${planId}</b>
            <p>${esc(plan.objetivo || "")}</p>
          </div>
          <span class="chip chip--cel">${esc(plan.estado || "")}</span>
        </div>
        <div class="plan-card__meta">
          <span class="chip">${pasos.length} pasos</span>
          <span class="chip">${completados} verificados</span>
          ${datos.proveedor ? `<span class="chip">${esc(datos.proveedor)}</span>` : ""}
        </div>
        <div class="medidor"><i style="width:${porcentaje}%"></i></div>
        <ul class="plan-card__pasos">${lineas}</ul>
        ${aprobaciones.length ? `<div class="fila" style="gap:8px;flex-wrap:wrap">
          ${aprobaciones.map((a) => `
            <button class="btn btn--chico" data-ic-aprobar="${planId}" data-step="${esc(a.stepId)}" data-firma="${esc(a.firma)}">Autorizar ${esc(a.stepId)}</button>
          `).join("")}
        </div>` : ""}
        ${documentos ? `<p class="mt-8">${documentos}</p>` : ""}
        <div class="plan-card__pie">
          ${cancelable ? `<button class="btn btn--chico btn--fantasma" data-ic-cancelar="${planId}">Cancelar plan</button>` : `<span></span>`}
          <small class="texto-tenue">${esc(datos.proveedor || "local")} · ${esc(datos.modo || "")} · ${Number(datos.metricas?.duracionMs || 0)} ms</small>
        </div>
      </div>
    </div>`;

  for (const log of destinos || $$(".js-chat-log, .js-actividad")) {
        let nodo = log.querySelector(`.msg[data-plan-id="${plan.id}"]`);
    if (nodo) {
      nodo.innerHTML = html;
    } else {
      nodo = document.createElement("div");
      nodo.className = "msg msg--plan";
      nodo.dataset.planId = plan.id || "";
      nodo.innerHTML = html;
      log.append(nodo);
      log.scrollTop = log.scrollHeight;
    }
  }
  return porcentaje;
}

// La tarjeta está copiada en cada registro de chat (Núcleo, panel, terminal): se actualizan todas, tanto al pulsar
// Cancelar como al llegar plan.cancelled por SSE (otra pestaña, o la cancelación de otra vista).
function marcarCancelado(planId) {
  if (!planId) return;
  for (const t of $$(`[data-plan-card="${CSS.escape(planId)}"]`)) {
    t.querySelector(".chip--cel").textContent = "CANCELLED";
    for (const b of t.querySelectorAll("[data-ic-cancelar], [data-ic-aprobar]")) b.disabled = true;
  }
}

document.addEventListener("click", async (evento) => {
  const cancelar = evento.target?.closest?.("[data-ic-cancelar]");
  if (cancelar) {
    try {
      await api("/api/intelligence/cancel", { method: "POST", body: { planId: cancelar.dataset.icCancelar } });
      toast("Plan cancelado; los pasos pendientes no se ejecutarán.", "info", 5000);
      marcarCancelado(cancelar.dataset.icCancelar);
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }
  const aprobar = evento.target?.closest?.("[data-ic-aprobar]");
  if (aprobar) {
    try {
      await api("/api/intelligence/approve", {
        method: "POST",
        body: { planId: aprobar.dataset.icAprobar, stepId: aprobar.dataset.step, firma: aprobar.dataset.firma }
      });
      toast("Acción autorizada. Reenvía la solicitud para continuar.", "ok", 5000);
      const { icAprobar, step } = aprobar.dataset;
      for (const b of $$(`[data-ic-aprobar="${CSS.escape(icAprobar)}"][data-step="${CSS.escape(step)}"]`)) {
        b.disabled = true;
        b.textContent = `${step} autorizado`;
      }
    } catch (error) {
      toast(error.message, "error");
    }
  }
});

// Una sola conexión por pestaña. Al caer, reconecta con espera creciente y pide solo lo posterior al último
// evento recibido (sin duplicar avisos). close() la detiene del todo (cierre de sesión).
export function conectarEventos() {
  if (!("EventSource" in window)) return null;
  let fuente = null;
  let ultimo = "";
  let espera = 2000;
  let reintento = null;
  let cerrado = false;
  const recibir = (fn) => (e) => {
    if (e.lastEventId) ultimo = e.lastEventId;
    try { fn(JSON.parse(e.data || "{}")); } catch {}
  };
  function abrir() {
    fuente = new EventSource(`/api/intelligence/events${ultimo ? `?desde=${encodeURIComponent(ultimo)}` : ""}`);
    fuente.onopen = () => { espera = 2000; };
    fuente.addEventListener("plan.created", recibir((dato) => toast(`Plan iniciado: ${dato.mensaje || dato.datos?.planId || ""}`, "info", 3500)));
    fuente.addEventListener("step.failed", recibir((dato) => toast(dato.mensaje || "Paso fallido", "error", 4000)));
    fuente.addEventListener("plan.cancelled", recibir((dato) => marcarCancelado(dato.datos?.planId)));
    for (const tipo of ["plan.started", "approval.required", "step.failed", "plan.completed", "plan.failed", "plan.cancelled"]) {
      fuente.addEventListener(tipo, recibir((dato) => window.SELAH?.voz?.narrarEvento({ ...dato, tipo })));
    }
    // Mismo SSE: cada evento queda en el Centro de actividad.
    for (const tipo of ["plan.created", "plan.started", "step.started", "step.completed", "step.failed", "step.cancelled", "approval.required", "plan.completed", "plan.failed", "plan.cancelled"]) {
      fuente.addEventListener(tipo, recibir((dato) => {
        eventos.push({ tipo, mensaje: dato.mensaje || "", planId: dato.datos?.planId || "", ts: Date.now() });
        if (eventos.length > 60) eventos.shift();
        document.dispatchEvent(new CustomEvent("selah:actividad"));
      }));
    }
    fuente.onerror = () => {
      fuente.close();
      if (cerrado) return;
      reintento = setTimeout(abrir, espera);
      espera = Math.min(espera * 2, 60_000);
    };
  }
  abrir();
  return { close() { cerrado = true; clearTimeout(reintento); fuente?.close(); } };
}