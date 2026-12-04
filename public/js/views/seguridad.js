// ==========================================================
// js/views/seguridad.js · Seguridad
//   · Auditoría de acciones
//   · Contraseñas: fuerza, generador y PIN
//   · Amenazas reales (catálogo CISA KEV)
//   · Privacidad: qué se guarda y qué sale del equipo
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, fecha, hora, hace, toast,
  confirmar, copiar, vacio, cargando, guardarPref
} from "../core.js";

export async function seguridad(root, ctx) {
  if (ctx.tab.id === "auditoria") return auditoria(root, ctx);
  if (ctx.tab.id === "contrasenas") return contrasenas(root, ctx);
  if (ctx.tab.id === "amenazas") return amenazas(root, ctx);
  return privacidad(root, ctx);
}

// ==========================================================
// 1. AUDITORÍA
// ==========================================================
async function auditoria(root, ctx) {
  ctx.acciones(`<button class="btn btn--chico" id="auditRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  root.innerHTML = cargando("Leyendo la bitácora local…");

  let registros = [];
  let salud = null;
  try {
    [registros, salud] = await Promise.all([
      api("/api/admin/audit").then((d) => d.registros),
      api("/api/health").catch(() => null)
    ]);
  } catch (error) {
    root.innerHTML = `
      <div class="alerta alerta--oro"><span>${icono("escudo", 16)}</span><div><b>Solo el administrador puede ver la auditoría.</b><br>${esc(error.message)}</div></div>
      <article class="tarjeta mt-16"><header class="tarjeta__cab"><h3><span class="led"></span> POSTURA DE SEGURIDAD</h3></header>
      <div class="tarjeta__cuerpo">${postura(salud)}</div></article>
    `;
    return;
  }

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> POSTURA DE SEGURIDAD</h3><span class="chip chip--ok">ACTIVA</span></header>
        <div class="tarjeta__cuerpo">${postura(salud)}</div>
      </article>
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> RECOMENDACIONES</h3></header>
        <div class="tarjeta__cuerpo">
          <ul class="lista lista--plana">
            <li>${icono("candado", 14)} <span class="crece">Activa un PIN local desde Contraseñas</span></li>
            <li>${icono("candado", 14)} <span class="crece">No compartas tu .env ni lo subas a GitHub</span></li>
            <li>${icono("candado", 14)} <span class="crece">Mantén SELAH en 127.0.0.1 salvo que uses el celular en tu red</span></li>
            <li>${icono("candado", 14)} <span class="crece">Revoca claves que ya no uses en ElevenLabs/OpenAI</span></li>
          </ul>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> BITÁCORA DE ACCIONES</h3>
        <div class="fila" role="group" aria-label="Filtrar por nivel">
          ${[["todas", "Todas"], ["alerta", "Advertencias"], ["error", "Errores"]].map(([id, n], i) => `<button class="chip ${i ? "" : "chip--cel"}" data-nivel="${id}" aria-pressed="${!i}">${n} · ${id === "todas" ? registros.length : registros.filter((r) => tonoAccion(r.action) === id).length}</button>`).join("")}
        </div></header>
      <div class="tarjeta__cuerpo">
        <div class="tabla-envoltura">
          <table class="tabla">
            <thead><tr><th>#</th><th>Cuándo</th><th>Acción</th><th>Usuario</th><th>IP</th><th>Detalle</th></tr></thead>
            <tbody>
              ${registros.length ? registros.map((r) => `
                <tr data-tono="${tonoAccion(r.action)}">
                  <td>${r.id}</td>
                  <td>${fecha(r.created_at)} ${hora(r.created_at)}</td>
                  <td><span class="registro registro--${tonoAccion(r.action)}">${esc(nombreAccion(r.action))}</span></td>
                  <td>${esc(r.name || "—")}</td>
                  <td>${esc(r.ip || "—")}</td>
                  <td class="texto-tenue celda-recorte" title="${esc(String(r.meta || ""))}">${esc(String(r.meta || "") || "—")}</td>
                </tr>`).join("") : `<tr><td colspan="6" class="texto-tenue">Sin registros.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </article>
  `;
  $("#auditRefrescar")?.addEventListener("click", () => ir("seguridad", "auditoria"));
  $$("[data-nivel]", root).forEach((chip) => chip.addEventListener("click", () => {
    $$("[data-nivel]", root).forEach((c) => { c.classList.toggle("chip--cel", c === chip); c.setAttribute("aria-pressed", String(c === chip)); });
    $$("tr[data-tono]", root).forEach((fila) => { fila.hidden = chip.dataset.nivel !== "todas" && fila.dataset.tono !== chip.dataset.nivel; });
  }));
}

function postura(salud) {
  const d = salud?.defensas || {};
  return `
    <div class="dato-linea"><span>Sesiones</span><b>${esc(d.sesiones || "sin verificar")}</b></div>
    <div class="dato-linea"><span>Contraseñas / PIN</span><b>${esc(d.contrasenas || "sin verificar")}</b></div>
    <div class="dato-linea"><span>Límites</span><b>${esc(d.limites || "sin verificar")}</b></div>
    <div class="dato-linea"><span>Origen</span><b>${esc(d.origen || "sin verificar")}</b></div>
    <div class="dato-linea"><span>Servidor</span><b>${esc(salud?.baseDatos?.motor || "sin verificar")}</b></div>
    <div class="dato-linea"><span>Uptime</span><b>${salud?.uptimeSeg ? `${Math.round(salud.uptimeSeg / 60)} min` : "—"}</b></div>
  `;
}

// ==========================================================
// 2. CONTRASEÑAS
// ==========================================================
async function contrasenas(root, ctx) {
  ctx.acciones("");
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> AUDITOR DE CONTRASEÑA</h3><span class="etiqueta-mini" id="pwNivel">—</span></header>
        <div class="tarjeta__cuerpo">
          <div class="campo">
            <label for="pwInput">Prueba una contraseña (no se envía ni se guarda)</label>
            <div class="fila">
              <input id="pwInput" type="password" autocomplete="off" spellcheck="false" placeholder="Escribe aquí…">
              <button class="icono-btn" id="pwOjo" aria-label="Mostrar u ocultar">${icono("ojo", 16)}</button>
            </div>
          </div>
          <div class="medidor"><i id="pwBarra" style="width:0%;background:#E38A86"></i></div>
          <div class="kpis mt-12">
            <div class="kpi"><b id="pwEntropia">0</b><small>Bits estimados</small></div>
            <div class="kpi"><b id="pwTiempo">—</b><small>Resistencia</small></div>
          </div>
          <ul class="check-lista mt-12" id="pwChecks"></ul>
          <div class="alerta alerta--oro mt-12"><span>${icono("alerta", 15)}</span><div>Esta prueba ocurre en tu navegador. No viaja al servidor, no se guarda y no aparece en la auditoría.</div></div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> GENERADOR</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="fila">
              <button class="btn btn--oro" id="pwGenerar">${icono("spark", 15)} Generar contraseña</button>
              <button class="btn btn--fantasma" id="pwFrase">${icono("libro", 15)} Frase larga</button>
            </div>
            <div class="codigo mt-12" id="pwResultado" style="min-height:44px;word-break:break-all">—</div>
            <div class="fila mt-8">
              <button class="btn btn--chico" id="pwCopiar">${icono("doc", 13)} Copiar</button>
              <span class="texto-tenue">Guárdala en un gestor, no en una nota.</span>
            </div>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> PIN LOCAL</h3><span class="etiqueta-mini">OPCIONAL</span></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.76rem">Protege la sesión de SELAH en esta computadora. Se guarda con scrypt (sal + hash), nunca en texto plano.</p>
            <div class="campo"><label for="pinActual">PIN actual (si ya tienes)</label><input id="pinActual" type="password" inputmode="numeric" maxlength="8" placeholder="••••"></div>
            <div class="campo"><label for="pinNuevo">PIN nuevo (6–8 dígitos)</label><input id="pinNuevo" type="password" inputmode="numeric" maxlength="8" placeholder="••••"></div>
            <button class="btn btn--bloque" id="pinGuardar">${icono("candado", 14)} Guardar PIN</button>
            <div class="campo mt-12"><label for="bloqueoMin">Bloqueo por inactividad</label>
              <select id="bloqueoMin">
                <option value="0">Nunca (predeterminado)</option>
                <option value="5">5 minutos</option>
                <option value="15">15 minutos</option>
                <option value="30">30 minutos</option>
                <option value="60">1 hora</option>
              </select>
            </div>
            <button class="btn btn--fantasma btn--bloque mt-8" id="bloqueoGuardar">${icono("reloj", 14)} Guardar bloqueo</button>
            <p class="texto-tenue mt-8">Al vencer el tiempo, SELAH cierra la sesión y pide nombre y PIN otra vez.</p>
          </div>
        </article>
      </aside>
    </div>
  `;

  const input = $("#pwInput", root);
  const comunes = ["123456", "password", "contraseña", "qwerty", "111111", "abc123", "admin", "selah", "iloveyou", "000000"];

  function medir(valor) {
    const sets = [
      /[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/
    ].filter((r) => r.test(valor)).length;
    const alfabeto = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/]
      .filter((r) => r.test(valor))
      .reduce((s, r, i) => s + [26, 26, 10, 32][[/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].indexOf(r)], 0);
    const entropia = Math.round(valor.length * Math.log2(Math.max(2, alfabeto)) * (sets >= 3 ? 1 : 0.8));
    const esComun = comunes.some((c) => valor.toLowerCase().includes(c));
    const repetida = /(.)\1{2,}/.test(valor);
    const secuencia = /(1234|abcd|qwer|asdf)/i.test(valor);
    let nivel = "muy débil";
    if (entropia >= 100 && !esComun && !repetida && !secuencia) nivel = "excelente";
    else if (entropia >= 75 && !esComun) nivel = "fuerte";
    else if (entropia >= 55 && !esComun) nivel = "media";
    else if (entropia >= 35) nivel = "débil";
    return { entropia, nivel, esComun, repetida, secuencia, largo: valor.length, sets };
  }

  function tiempoResistencia(bits) {
    if (bits <= 0) return "—";
    const segundos = 2 ** bits / 1e10;
    if (segundos < 60) return "segundos";
    if (segundos < 3600) return `${Math.round(segundos / 60)} min`;
    if (segundos < 86400) return `${Math.round(segundos / 3600)} h`;
    if (segundos < 31536000) return `${Math.round(segundos / 86400)} días`;
    return `${Math.round(segundos / 31536000)} años`;
  }

  input.addEventListener("input", () => {
    const valor = input.value;
    const m = medir(valor);
    const colores = { "muy débil": "#E38A86", "débil": "#E8B27A", "media": "#E7C98F", "fuerte": "#86D3A8", "excelente": "#5FD3C4" };
    $("#pwBarra", root).style.width = `${Math.min(100, (m.entropia / 120) * 100)}%`;
    $("#pwBarra", root).style.background = colores[m.nivel];
    $("#pwNivel", root).textContent = m.nivel.toUpperCase();
    $("#pwEntropia", root).textContent = m.entropia;
    $("#pwTiempo", root).textContent = tiempoResistencia(m.entropia);
    const checks = [
      ["12 caracteres o más", m.largo >= 12],
      ["Mayúsculas y minúsculas", /[a-z]/.test(valor) && /[A-Z]/.test(valor)],
      ["Al menos un número", /[0-9]/.test(valor)],
      ["Un símbolo", /[^A-Za-z0-9]/.test(valor)],
      ["Sin secuencias comunes", !m.secuencia && !m.esComun],
      ["Sin repeticiones raras", !m.repetida]
    ];
    $("#pwChecks", root).innerHTML = checks.map(([texto, ok]) =>
      `<li class="${ok ? "ok" : ""}">${icono(ok ? "check" : "close", 13)} <span>${texto}</span></li>`).join("");
  });

  $("#pwOjo", root).addEventListener("click", () => {
    input.type = input.type === "password" ? "text" : "password";
  });

  const generar = (frase = false) => {
    if (frase) {
      const palabras = ["pausa", "silencio", "luz", "camino", "agua", "fuego", "viento", "tierra", "cielo", "semilla", "puerto", "estrella", "raiz", "cobre", "nube", "rio"];
      const bytes = new Uint32Array(4);
      crypto.getRandomValues(bytes);
      const elegidas = [...bytes].map((b) => palabras[b % palabras.length]);
      return `${elegidas.join("-")}-${(bytes[0] % 90) + 10}`;
    }
    const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_+";
    const bytes = new Uint32Array(20);
    crypto.getRandomValues(bytes);
    return [...bytes].map((b) => alfabeto[b % alfabeto.length]).join("");
  };

  $("#pwGenerar", root).addEventListener("click", () => {
    $("#pwResultado", root).textContent = generar(false);
  });
  $("#pwFrase", root).addEventListener("click", () => {
    $("#pwResultado", root).textContent = generar(true);
  });
  $("#pwCopiar", root).addEventListener("click", () => {
    const valor = $("#pwResultado", root).textContent;
    if (valor && valor !== "—") copiar(valor);
  });

  $("#pinGuardar", root).addEventListener("click", async () => {
    const pin = $("#pinNuevo", root).value;
    if (!/^\d{6,8}$/.test(pin)) return toast("El PIN debe tener entre 6 y 8 números.", "error");
    try {
      await api("/api/me/pin", { method: "POST", body: { pin, actual: $("#pinActual", root).value } });
      toast("PIN guardado con scrypt.", "ok");
      $("#pinNuevo", root).value = "";
      $("#pinActual", root).value = "";
    } catch (error) {
      toast(error.message, "error");
    }
  });

  const selectorBloqueo = $("#bloqueoMin", root);
  if (selectorBloqueo) selectorBloqueo.value = String(estado.prefs.bloqueoMin ?? 0);
  $("#bloqueoGuardar", root)?.addEventListener("click", async () => {
    const minutos = Number(selectorBloqueo?.value) || 0;
    try {
      await guardarPref("bloqueoMin", minutos);
      toast(minutos ? `Bloqueo automático en ${minutos} minutos.` : "Bloqueo por inactividad desactivado.", "ok");
    } catch (error) {
      toast(error.message, "error");
    }
  });
}

// ==========================================================
// 3. AMENAZAS (CISA KEV)
// ==========================================================
async function amenazas(root, ctx) {
  ctx.acciones(`<button class="btn btn--chico" id="kevRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  root.innerHTML = cargando("Descargando el catálogo CISA KEV (puede tardar unos segundos)…");

  let datos;
  try {
    datos = await api("/api/cyber/kev?limite=60");
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${icono("alerta", 16)} <div><b>No pude consultar CISA.</b> ${esc(error.message)}</div></div>`;
    return;
  }

  root.innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${datos.total ?? datos.vulnerabilidades.length}</b><small>Vulnerabilidades</small></div>
      <div class="kpi"><b>${datos.vulnerabilidades.filter((v) => v.ransomware === "Known").length}</b><small>Con ransomware (muestra)</small></div>
      <div class="kpi"><b>${esc(datos.version || "—")}</b><small>Versión del catálogo</small></div>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> EXPLOTADAS REALMENTE · CISA</h3>
        <span class="etiqueta-mini">USD ${esc(datos.version || "")}</span>
      </header>
      <div class="tarjeta__cuerpo">
        <div class="campo"><input id="kevBuscar" placeholder="Buscar por CVE, proveedor o producto…" aria-label="Buscar vulnerabilidad"></div>
        <div id="kevLista"></div>
        <p class="texto-tenue mt-8">Catálogo público de CISA con vulnerabilidades que han sido explotadas. Actualizado ${hace(datos.actualizado)}. Úsalo para priorizar actualizaciones, no para atacar.</p>
      </div>
    </article>
  `;

  const pintar = (q = "") => {
    const busqueda = q.toLowerCase();
    const lista = datos.vulnerabilidades.filter((v) =>
      [v.cve, v.proveedor, v.producto, v.nombre].join(" ").toLowerCase().includes(busqueda)
    );
    $("#kevLista", root).innerHTML = lista.length
      ? `<div class="tabla-envoltura"><table class="tabla">
          <thead><tr><th>CVE</th><th>Proveedor</th><th>Producto</th><th>Agregada</th><th>Ransomware</th><th></th></tr></thead>
          <tbody>${lista.map((v) => `
            <tr>
              <td class="num">${esc(v.cve)}</td>
              <td>${esc(v.proveedor)}</td>
              <td>${esc(v.producto)}</td>
              <td>${esc(v.agregada)}</td>
              <td>${v.ransomware === "Known" ? '<span class="chip chip--peligro">SÍ</span>' : '<span class="chip">—</span>'}</td>
              <td><a href="https://nvd.nist.gov/vuln/detail/${esc(v.cve)}" target="_blank" rel="noopener noreferrer">NVD</a></td>
            </tr>`).join("")}</tbody>
        </table></div>`
      : `<p class="texto-tenue">Sin resultados para «${esc(q)}».</p>`;
  };
  pintar();
  $("#kevBuscar", root).addEventListener("input", (e) => pintar(e.target.value));
  $("#kevRefrescar")?.addEventListener("click", () => ir("seguridad", "amenazas"));
}

// ==========================================================
// 4. PRIVACIDAD
// ==========================================================
async function privacidad(root, ctx) {
  let salud = null;
  try { salud = await api("/api/health"); } catch {}

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> QUÉ SE QUEDA EN TU EQUIPO</h3><span class="chip chip--ok">LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <ul class="lista lista--plana">
            <li>${icono("database", 14)} <span class="crece"><b>selah.db</b> · usuarios, mensajes, ánimo, metas, notas, rutinas, lecturas, avisos y auditoría</span></li>
            <li>${icono("candado", 14)} <span class="crece"><b>.env</b> · claves de API (nunca se envían al navegador)</span></li>
            <li>${icono("doc", 14)} <span class="crece"><b>public/</b> · interfaz; no guarda datos</span></li>
          </ul>
          <div class="alerta mt-12"><span>${icono("escudo", 15)}</span><div>El servidor escucha en <b>${esc(salud?.estado === "ok" ? "127.0.0.1 (solo tu computadora)" : "tu equipo")}</b>. Si lo abres a tu red WiFi, cambia HOST y protege el acceso.</div></div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> QUÉ SALE DEL EQUIPO</h3><span class="chip chip--alerta">SOLO SI USAS</span></header>
        <div class="tarjeta__cuerpo">
          <div class="dato-linea"><span>Clima</span><b>Open-Meteo · coordenadas</b></div>
          <div class="dato-linea"><span>Sismos / tsunami</span><b>USGS · NOAA · CISA</b></div>
          <div class="dato-linea"><span>Mapas</span><b>OpenStreetMap · teselas</b></div>
          <div class="dato-linea"><span>IA</span><b>tu proveedor, si hay clave</b></div>
          <div class="dato-linea"><span>Voz</span><b>ElevenLabs, si hay clave</b></div>
          <div class="dato-linea"><span>Cámara</span><b>nunca sale: se procesa aquí</b></div>
          <p class="texto-tenue mt-8">SELAH no envía tu base de datos a ningún servidor. Las APIs reciben solo lo necesario para responder.</p>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> CONTROL DE DATOS</h3></header>
      <div class="tarjeta__cuerpo">
        <div class="barra-acciones">
          <button class="btn" id="privBackup">${icono("download", 14)} Respaldo JSON (sin cifrar)</button>
          <button class="btn" id="privChat">${icono("trash", 14)} Borrar historial de chat</button>
          <a class="btn btn--fantasma" href="/api/reports/export?formato=json" target="_blank">${icono("download", 14)} Exportar mis datos</a>
        </div>
        <p class="texto-tenue mt-8">Para guardar o compartir el respaldo fuera del equipo, usa el <b>respaldo cifrado</b> en Administración → Base de datos.</p>
        <div class="alerta alerta--rojo mt-12"><span>${icono("alerta", 15)}</span><div><b>Borrar la base de datos es irreversible.</b> Si quieres empezar de cero, cierra SELAH y elimina <b>selah.db</b> (y los archivos -wal/-shm). Se creará una nueva al abrir.</div></div>
        <p class="texto-tenue mt-8">La cámara y el micrófono solo se activan con un clic. Puedes revocar los permisos desde el candado de la barra de direcciones.</p>
      </div>
    </article>
  `;

  $("#privBackup", root).addEventListener("click", () => window.open("/api/admin/backup", "_blank"));
  $("#privChat", root).addEventListener("click", async () => {
    if (!(await confirmar("Borrar historial", "Se eliminarán todas tus conversaciones. Las notas, metas y mediciones se conservan.", "Borrar"))) return;
    try {
      await api("/api/chat/history?origen=privacidad", { method: "DELETE" });
      toast("Historial de chat borrado.", "ok");
    } catch (error) {
      toast(error.message, "error");
    }
  });
}

// Bitácora legible: «memoria_guardada» → «Memoria guardada»; el tono separa información, advertencias y errores.
function nombreAccion(accion = "") {
  const texto = String(accion).replaceAll("_", " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
function tonoAccion(accion = "") {
  if (/error|bloquead|rechazad/.test(accion)) return "error";
  if (/borrad|cancelad|restaurad|restablecid|rol_cambiado|pin_|no_guardada/.test(accion)) return "alerta";
  return "info";
}
