// ==========================================================
// lib/telegram-bot.mjs · Control remoto por Telegram (long polling)
// Solo atiende el chat id configurado. Las acciones de escritura,
// sistema o externas requieren aprobación explícita con ID único.
// ==========================================================
import { env, envBool, envNum } from "./env.mjs";
import { get, run, ahora } from "./db.mjs";
import { detectarIntento, ejecutarIntento } from "./intents.mjs";
import { abrirAplicacion, enviarTelegram } from "./automation.mjs";
import { obtenerClima, obtenerNoticias } from "./providers.mjs";
import {
  crearSolicitud, registrarSolicitud, aprobarSolicitud, cancelarSolicitud,
  limpiarSolicitudes, accionPermitida, requiereAprobacion, riesgoDe
} from "./aprobaciones.mjs";

const API = "https://api.telegram.org/bot";
const AYUDA = "Entiendo: abre calculadora, crea tarea: texto, guarda nota: texto, telegram: texto, clima, noticias, estado. Para confirmar: aprobar <id>.";
let detenido = false;
const pendientes = new Map();

async function getUpdates(token, offset, timeout) {
  const url = `${API}${token}/getUpdates?offset=${offset}&timeout=${timeout}&allowed_updates=message`;
  const respuesta = await fetch(url, { signal: AbortSignal.timeout((timeout + 5) * 1000) });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || datos.ok === false) {
    throw new Error(datos.description || `Telegram HTTP ${respuesta.status}`);
  }
  return datos.result || [];
}

function dependencias(chat, userId) {
  const contar = (tabla) => get(`SELECT COUNT(*) AS c FROM ${tabla} WHERE user_id = ?`, userId)?.c || 0;
  return {
    run,
    ahora,
    abrirAplicacion,
    enviarTelegram: (texto) => enviarTelegram(texto, chat),
    obtenerClima,
    obtenerNoticias,
    prefs: { lat: envNum("DEFAULT_LAT", -5.1945), lon: envNum("DEFAULT_LON", -80.6328) },
    estado: () => ({ mensajes: contar("messages"), metas: contar("tasks"), notas: contar("notes") })
  };
}

function auditar(userId, accion, meta) {
  run("INSERT INTO audit (user_id, action, ip, meta, created_at) VALUES (?, ?, 'telegram', ?, ?)",
    userId, accion, String(meta || "").slice(0, 200), ahora());
}

async function ejecutar(intento, userId, chat) {
  const resultado = await ejecutarIntento({ intento, userId, deps: dependencias(chat, userId) });
  auditar(userId, "telegram_comando", intento.tipo);
  await enviarTelegram(resultado.texto, chat);
}

export function iniciarTelegram() {
  const token = env("TELEGRAM_BOT_TOKEN");
  const chat = env("TELEGRAM_CHAT_ID");
  if (!token || !chat) return false;

  let offset = 0;
  detenido = false;
  const permitirSistema = envBool("TELEGRAM_ALLOW_SYSTEM", false);

  (async () => {
    try {
      const recientes = await getUpdates(token, 0, 0);
      offset = recientes.reduce((max, u) => Math.max(max, u.update_id + 1), 0);
    } catch (error) {
      console.error("[telegram] inicio:", error.message);
    }

    while (!detenido) {
      try {
        limpiarSolicitudes(pendientes);
        const actualizaciones = await getUpdates(token, offset, 30);
        for (const actualizacion of actualizaciones) {
          offset = Math.max(offset, actualizacion.update_id + 1);
          const mensaje = actualizacion.message;
          if (!mensaje?.text || String(mensaje.chat?.id) !== chat) continue;

          const texto = String(mensaje.text).trim().slice(0, 2000);
          const admin = get("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1");
          const userId = admin?.id || null;

          const confirmar = texto.match(/^aprobar\s+([\w-]+)$/i);
          if (confirmar) {
            const resultado = aprobarSolicitud(pendientes, confirmar[1], { userId, chatId: chat });
            if (!resultado.ok) {
              auditar(userId, "telegram_aprobacion_rechazada", resultado.motivo);
              await enviarTelegram(resultado.motivo, chat);
            } else {
              auditar(userId, "telegram_aprobado", resultado.solicitud.tipo);
              await ejecutar(resultado.solicitud.intento, userId, chat);
            }
            continue;
          }

          const cancelar = texto.match(/^cancelar\s+([\w-]+)$/i);
          if (cancelar) {
            const ok = cancelarSolicitud(pendientes, cancelar[1], { userId, chatId: chat });
            await enviarTelegram(ok ? "Acción cancelada." : "ID desconocido o no pertenece a este chat.", chat);
            continue;
          }

          const intento = detectarIntento(texto);
          if (!intento) {
            await enviarTelegram(AYUDA, chat);
            continue;
          }

          if (!accionPermitida(intento.tipo, { permitirSistema })) {
            auditar(userId, "telegram_bloqueado", intento.tipo);
            await enviarTelegram(`La acción «${intento.tipo}» no está permitida por la configuración de Telegram.`, chat);
            continue;
          }

          if (requiereAprobacion(intento.tipo)) {
            const solicitud = registrarSolicitud(pendientes, crearSolicitud({
              tipo: intento.tipo, intento, userId, chatId: chat
            }));
            auditar(userId, "telegram_aprobacion_pendiente", `${intento.tipo}:${solicitud.id}`);
            await enviarTelegram(
              `${intento.resumen} (${riesgoDe(intento.tipo)}). Confirma con: aprobar ${solicitud.id}. Expira en 5 minutos.`,
              chat
            );
            continue;
          }

          await ejecutar(intento, userId, chat);
        }
      } catch (error) {
        console.error("[telegram]", error.message);
        await new Promise((resolver) => setTimeout(resolver, 2000));
      }
    }
  })();

  return true;
}

export function detenerTelegram() {
  detenido = true;
  pendientes.clear();
}

export function solicitudesPendientes() {
  return pendientes.size;
}
