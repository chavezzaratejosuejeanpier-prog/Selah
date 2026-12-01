// Wellness Engine: compone módulos de registro y privacidad sin diagnósticos.
import { crearHabits } from "./habits.mjs";
import { crearSleep } from "./sleep.mjs";
import { crearActivity } from "./activity.mjs";
import { crearJournal } from "./journal.mjs";
import { crearBreathing } from "./breathing.mjs";
import { estadoBiometria, ETIQUETA } from "./biometrics.mjs";
import { estadoVisualizacion, CAPAS } from "./visualization.mjs";
import { crearPrivacyWellness } from "./privacy.mjs";
import { crearWellnessAnalytics } from "./analytics.mjs";

export function crearWellnessEngine({ all, get, run, ahora, diagnostico = null } = {}) {
  const privacidad = crearPrivacyWellness({ ahora });
  return {
    privacidad,
    habitos: crearHabits({ all, get, run, ahora }),
    sueno: crearSleep({ all, get, run, ahora }),
    actividad: crearActivity({ all, get, run, ahora }),
    diario: crearJournal({ all, get, run, ahora }),
    respiracion: {
      ...crearBreathing({ all, get, run, ahora }),
      iniciar: (userId, opciones) => {
        const r = crearBreathing({ all, get, run, ahora }).iniciar(userId, opciones);
        if (r.ok) diagnostico?.respiracion?.();
        return r;
      }
    },
    biometria: {
      estado: estadoBiometria,
      etiqueta: ETIQUETA,
      nota: "No se infieren cortisol, presión arterial, saturación de oxígeno ni enfermedades."
    },
    visualizacion: { estado: estadoVisualizacion, capas: CAPAS },
    analytics: crearWellnessAnalytics({ all }),
    diagnostico: () => diagnostico?.instantanea?.() || {}
  };
}
