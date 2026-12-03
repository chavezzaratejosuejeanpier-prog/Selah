// ==========================================================
// lib/scheduler.mjs · Programaciones locales (sin dependencias)
// Revisa cada 30 s qué tareas tocan en la hora local y deja
// un aviso en la base. El navegador ya consulta /api/notifications.
// `last_run` evita repetir el mismo día o tras reiniciar.
// ==========================================================
import { all, run, ahora } from "./db.mjs";
import { envNum } from "./env.mjs";
import { obtenerClima, obtenerSismos } from "./providers.mjs";

export const ACCIONES = new Set(["resumen", "pausa", "texto"]);

function parte(numero) {
  return String(numero).padStart(2, "0");
}

function horaLocal(fecha = new Date()) {
  return `${parte(fecha.getHours())}:${parte(fecha.getMinutes())}`;
}

function fechaLocal(fecha = new Date()) {
  return `${fecha.getFullYear()}-${parte(fecha.getMonth() + 1)}-${parte(fecha.getDate())}`;
}

async function textoDe(programacion) {
  if (programacion.accion === "pausa") {
    return "Pausa 4-4-4: inhala cuatro segundos, sostén cuatro y exhala cuatro.";
  }
  if (programacion.accion === "texto") {
    return String(programacion.mensaje || "Recordatorio programado.").slice(0, 400);
  }
  const lat = envNum("DEFAULT_LAT", -5.1945);
  const lon = envNum("DEFAULT_LON", -80.6328);
  try {
    const clima = await obtenerClima(lat, lon);
    const actual = clima.actual || {};
    const sismos = await obtenerSismos("4.5");
    const total = (sismos.sismos || []).length;
    const temp = actual.temperature_2m;
    const lluvia = clima.porDia?.precipitation_probability_max?.[0] ?? actual.precipitation ?? 0;
    return `Buenos días. ${temp === undefined ? "Clima no disponible" : `${temp} °C, ${lluvia}% de probabilidad de lluvia`}. ` +
      `Los últimos sismos reportados: ${total}.`;
  } catch (error) {
    return `Tu resumen de hoy no pudo cargar datos externos: ${error.message}`;
  }
}

export async function ejecutarProgramaciones(fecha = new Date()) {
  const hora = horaLocal(fecha);
  const hoy = fechaLocal(fecha);
  const pendientes = all(
    "SELECT id, user_id, nombre, accion, mensaje, last_run FROM schedules WHERE activo = 1 AND hora = ?",
    hora
  );

  let ejecutadas = 0;
  for (const p of pendientes) {
    if (p.last_run === hoy) continue;
    // Reclamo atómico antes de cualquier await: dos ticks solapados (30 s + red lenta) no duplican el aviso.
    const reclamo = run("UPDATE schedules SET last_run = ? WHERE id = ? AND (last_run IS NULL OR last_run != ?)", hoy, p.id, hoy);
    if (!reclamo.cambios) continue;
    try {
      const texto = await textoDe(p);
      run(
        "INSERT INTO notifications (user_id, kind, title, body, created_at) VALUES (?, 'info', ?, ?, ?)",
        p.user_id, `Programación: ${p.nombre}`.slice(0, 120), texto, ahora()
      );
      ejecutadas++;
    } catch (error) {
      console.error(`[scheduler] ${p.nombre}:`, error.message);
    }
  }
  return ejecutadas;
}

export function iniciarProgramador() {
  ejecutarProgramaciones().catch((error) => console.error("[scheduler]", error.message));
  setInterval(() => {
    ejecutarProgramaciones().catch((error) => console.error("[scheduler]", error.message));
  }, 30_000).unref();
}

/** Horario de silencio «HH:MM»–«HH:MM» (puede cruzar la medianoche). Iguales o inválidos: sin silencio. */
export function enSilencio({ silencioDesde = "", silencioHasta = "" } = {}, fecha = new Date()) {
  const min = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t)); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
  const d = min(silencioDesde), h = min(silencioHasta);
  if (d === null || h === null || d === h) return false;
  const ahora = fecha.getHours() * 60 + fecha.getMinutes();
  return d < h ? ahora >= d && ahora < h : ahora >= d || ahora < h;
}

export { fechaLocal };
