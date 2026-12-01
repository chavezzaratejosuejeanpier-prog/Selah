// ==========================================================
// js/views/administracion.js · Administración
//   · Usuarios y roles
//   · Base de datos: tablas, relaciones y respaldo
//   · Notificaciones internas y del navegador
//   · Sistema: perfil, tema, voz, ubicación y mantenimiento
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, fecha, hora, hace, toast,
  modal, confirmar, aplicarTema, guardarPref, cargando, vacio, descargar
} from "../core.js";

export async function administracion(root, ctx) {
  if (ctx.tab.id === "usuarios") return usuarios(root, ctx);
  if (ctx.tab.id === "datos") return datos(root, ctx);
  if (ctx.tab.id === "notificaciones") return notificaciones(root, ctx);
  return sistema(root, ctx);
}

// ==========================================================
// 1. USUARIOS
// ==========================================================
async function usuarios(root, ctx) {
  root.innerHTML = cargando("Cargando usuarios locales…");
  let lista = [];
  try {
    const datos = await api("/api/admin/users");
    lista = datos.usuarios || [];
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--oro"><span>${icono("escudo", 16)}</span><div><b>Solo el administrador puede gestionar usuarios.</b><br>${esc(error.message)}</div></div>`;
    return;
  }

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> USUARIOS LOCALES</h3><span class="etiqueta-mini">${lista.length}</span></header>
        <div class="tarjeta__cuerpo">
          <div class="tabla-envoltura">
            <table class="tabla">
              <thead><tr><th>#</th><th>Nombre</th><th>Rol</th><th>Mensajes</th><th>Ánimos</th><th>Último acceso</th><th></th></tr></thead>
              <tbody>
                ${lista.map((u) => `
                  <tr>
                    <td>${u.id}</td>
                    <td><b>${esc(u.name)}</b>${u.tiene_pin ? "" : ' <span class="chip">sin PIN</span>'}</td>
                    <td><span class="chip ${u.role === "admin" ? "chip--oro" : ""}">${esc(u.role)}</span></td>
                    <td>${u.mensajes}</td>
                    <td>${u.animos}</td>
                    <td>${u.last_seen ? hace(u.last_seen) : "—"}</td>
                     <td>${u.id === estado.usuario.id ? '<span class="texto-tenue">tú</span>' : `<button class="btn btn--chico" data-rol="${u.id}" data-siguiente="${{ admin: "usuario", usuario: "invitado", invitado: "admin" }[u.role] || "usuario"}">Hacer ${{ admin: "usuario", usuario: "invitado", invitado: "admin" }[u.role] || "usuario"}</button>
                       <button class="btn btn--chico btn--fantasma" data-pin="${u.id}" aria-label="Asignar PIN a ${esc(u.name)}">PIN</button>`}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <p class="texto-tenue mt-8">Solo el administrador crea cuentas. Cada cuenta entra con su nombre y su PIN (guardado con scrypt). Asignar un PIN cierra las sesiones abiertas de esa cuenta.</p>
          <form id="formNuevoUsuario" class="mt-12">
            <div class="campo"><label for="nuevoNombre">Nombre</label><input id="nuevoNombre" maxlength="40" autocomplete="off" required></div>
            <div class="campo mt-8"><label for="nuevoPin">PIN (6 a 8 números)</label><input id="nuevoPin" type="password" inputmode="numeric" pattern="[0-9]{6,8}" maxlength="8" autocomplete="new-password" required></div>
            <div class="campo mt-8"><label for="nuevoRol">Rol</label><select id="nuevoRol"><option value="usuario">Usuario</option><option value="invitado">Invitado</option><option value="admin">Administrador</option></select></div>
            <button class="btn btn--chico mt-8" type="submit">Crear cuenta</button>
          </form>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> CÓMO FUNCIONA</h3></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.78rem">La primera cuenta es la administradora. Las demás las crea el administrador con un PIN. Cada persona tiene su propio historial, ánimo, metas y notas en la misma base local. El rol se cambia en ciclo: admin → usuario → invitado.</p>
            <div class="alerta alerta--oro mt-8"><span>${icono("ojo", 15)}</span><div><b>Invitado:</b> puede explorar los módulos y leer sus datos, pero no crear, modificar ni exportar nada. Para dar permisos completos, cámbialo a usuario.</div></div>
            <div class="alerta alerta--oro mt-12"><span>${icono("candado", 15)}</span><div>Para uso personal, un solo usuario es suficiente. Si compartes la computadora, cada quien entra con su nombre y ve solo sus datos.</div></div>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> SESIÓN</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="dato-linea"><span>Usuario</span><b>${esc(estado.usuario.nombre)}</b></div>
            <div class="dato-linea"><span>Rol</span><b>${esc(estado.usuario.rol)}</b></div>
            <div class="dato-linea"><span>Creado</span><b>${fecha(estado.usuario.creado)}</b></div>
            <button class="btn btn--peligro btn--bloque mt-12" id="adminLogout">${icono("close", 14)} Cerrar sesión</button>
          </div>
        </article>
      </aside>
    </div>
  `;

  $$("[data-rol]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      const id = Number(boton.dataset.rol);
      const nuevo = boton.dataset.siguiente || "usuario";
      if (!(await confirmar("Cambiar rol", `El usuario pasará a ${nuevo}.`, "Cambiar"))) return;
      try {
        await api(`/api/admin/users/${id}`, { method: "PATCH", body: { role: nuevo } });
        toast("Rol actualizado.", "ok");
        ir("administracion", "usuarios");
      } catch (error) {
        toast(error.message, "error");
      }
    });
  });

  $("#formNuevoUsuario", root).addEventListener("submit", async (evento) => {
    evento.preventDefault();
    try {
      await api("/api/admin/users", { method: "POST", body: { nombre: $("#nuevoNombre", root).value, pin: $("#nuevoPin", root).value, role: $("#nuevoRol", root).value } });
      toast("Cuenta creada.", "ok");
      ir("administracion", "usuarios");
    } catch (error) { toast(error.message, "error"); }
  });

  $$("[data-pin]", root).forEach((boton) => {
    boton.addEventListener("click", async () => {
      // shortcut: prompt() muestra el PIN en claro mientras se escribe; cambiar a un modal con input password si molesta.
      const pin = prompt("Nuevo PIN para esta cuenta (6 a 8 números):");
      if (!pin) return;
      try {
        await api(`/api/admin/users/${boton.dataset.pin}/pin`, { method: "PUT", body: { pin } });
        toast("PIN asignado. Se cerraron las sesiones de esa cuenta.", "ok");
        ir("administracion", "usuarios");
      } catch (error) { toast(error.message, "error"); }
    });
  });

  $("#adminLogout", root).addEventListener("click", () => {
    if (!confirm("¿Cerrar sesión ahora?")) return;
    api("/api/auth/logout", { method: "POST" }).finally(() => location.reload());
  });
}

// ==========================================================
// 2. BASE DE DATOS
// ==========================================================
async function datos(root, ctx) {
  ctx.acciones(`<span class="chip chip--cel">${icono("candado", 12)} SOLO ADMINISTRADOR</span>`);
  root.innerHTML = cargando("Leyendo el esquema de SQLite…");

  let esquema, salud;
  try {
    [esquema, salud] = await Promise.all([api("/api/admin/schema"), api("/api/health")]);
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--oro"><span>${icono("database", 16)}</span><div><b>Solo el administrador puede ver la base de datos.</b><br>${esc(error.message)}</div></div>`;
    return;
  }

  const totalFilas = esquema.tablas.reduce((s, t) => s + (t.filas || 0), 0);

  root.innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${esquema.tablas.length}</b><small>Tablas</small></div>
      <div class="kpi"><b>${totalFilas}</b><small>Filas</small></div>
      <div class="kpi"><b>${Math.round((salud?.baseDatos?.bytes || 0) / 1024)} KB</b><small>Tamaño</small></div>
      <div class="kpi"><b>SQLite</b><small>Motor nativo</small></div>
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> TABLAS</h3><span class="etiqueta-mini">selah.db</span></header>
        <div class="tarjeta__cuerpo">
          <div class="tabla-envoltura">
            <table class="tabla">
              <thead><tr><th>Tabla</th><th>Filas</th><th>Columnas</th></tr></thead>
              <tbody>
                ${esquema.tablas.map((t) => `
                  <tr>
                    <td><b>${esc(t.tabla)}</b></td>
                    <td class="num">${t.filas}</td>
                    <td class="texto-tenue">${t.columnas.map((c) => c.nombre).join(", ")}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> RELACIONES</h3></header>
          <div class="tarjeta__cuerpo">
            <ul class="relaciones">
              ${esquema.relaciones.map((r) => `<li>${icono("arbol", 13)} ${esc(r)}</li>`).join("")}
            </ul>
            <p class="texto-tenue mt-8">Cada tabla se conecta a <b>users</b>: tus datos quedan aislados por usuario.</p>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> MANTENIMIENTO</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="dato-linea"><span>Archivo</span><b>${esc(salud?.baseDatos?.archivo || "selah.db")}</b></div>
            <div class="dato-linea"><span>Motor</span><b>${esc(salud?.baseDatos?.motor || "SQLite")}</b></div>
            <div class="dato-linea"><span>Modo</span><b>WAL + foreign keys</b></div>
            <p class="texto-tenue mt-8">El respaldo incluye tus datos; no incluye sesiones ni hashes de PIN.</p>
          </div>
        </article>
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> RESPALDO CIFRADO</h3><span class="etiqueta-mini">AES-256-GCM</span></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.78rem">Protege tus datos con una contraseña de al menos 8 caracteres. La contraseña no se guarda: sin ella no se puede abrir el archivo.</p>
            <div class="campo mt-8"><label for="backupPass">Contraseña</label>
              <input id="backupPass" type="password" autocomplete="new-password" minlength="8" placeholder="Mínimo 8 caracteres">
            </div>
            <button class="btn btn--oro btn--bloque mt-8" id="backupDescargar">${icono("download", 14)} Descargar cifrado</button>
            <div class="campo mt-12"><label for="backupArchivo">Restaurar desde archivo</label>
              <input id="backupArchivo" type="file" accept=".json,application/json">
            </div>
            <button class="btn btn--fantasma btn--bloque mt-8" id="backupRestaurar">${icono("refresh", 14)} Restaurar datos</button>
            <p class="texto-tenue mt-8">Restaurar <b>reemplaza</b> tus mensajes, notas, metas y recuerdos. No se restauran usuarios, sesiones ni PIN.</p>
          </div>
        </article>
      </aside>
    </div>
  `;

  let archivoRespaldo = null;
  $("#backupArchivo", root)?.addEventListener("change", (evento) => {
    archivoRespaldo = evento.target.files?.[0] || null;
  });

  $("#backupDescargar", root)?.addEventListener("click", async () => {
    const passphrase = $("#backupPass", root).value;
    if (passphrase.length < 8) return toast("La contraseña debe tener al menos 8 caracteres.", "error");
    try {
      const datos = await api("/api/admin/backup", { method: "POST", body: { passphrase } });
      descargar(datos.nombre, datos.contenido, "application/json;charset=utf-8");
      toast("Respaldo cifrado descargado. Guarda tu contraseña.", "ok");
    } catch (error) { toast(error.message, "error"); }
  });

  $("#backupRestaurar", root)?.addEventListener("click", async () => {
    if (!archivoRespaldo) return toast("Selecciona primero un archivo cifrado.", "error");
    const passphrase = $("#backupPass", root).value;
    if (passphrase.length < 8) return toast("La contraseña debe tener al menos 8 caracteres.", "error");
    if (!(await confirmar(
      "Restaurar respaldo",
      "Esto reemplaza tus datos actuales por los del archivo. No se puede deshacer.",
      "Restaurar"
    ))) return;
    try {
      const contenido = await archivoRespaldo.text();
      const datos = await api("/api/admin/restore", { method: "POST", body: { passphrase, contenido } });
      toast(`Restauradas ${datos.filas} filas.${datos.aviso ? ` ${datos.aviso}` : ""} Recargando…`, "ok");
      setTimeout(() => location.reload(), datos.aviso ? 4000 : 1200);
    } catch (error) { toast(error.message, "error"); }
  });
}

// ==========================================================
// 3. NOTIFICACIONES
// ==========================================================
async function notificaciones(root, ctx) {
  root.innerHTML = cargando("Cargando avisos…");
  let avisos = [];
  try {
    avisos = (await api("/api/notifications")).avisos || [];
  } catch {}

  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> AVISOS INTERNOS</h3><span class="etiqueta-mini">${avisos.length}</span></header>
        <div class="tarjeta__cuerpo">
          <div id="adminAvisos">
            ${avisos.length ? avisos.map((a) => `
              <div class="aviso ${a.read ? "" : "nuevo"}">
                <span class="aviso__ico">${icono(a.kind === "riesgo" ? "alerta" : a.kind === "logro" ? "spark" : "bell", 15)}</span>
                <div class="crece"><b>${esc(a.title)}</b><p>${esc(a.body || "")}</p><small>${hace(a.created_at)} · ${esc(a.kind)}</small></div>
                ${a.read ? "" : `<button class="enlace" data-leer="${a.id}">Leer</button>`}
              </div>`).join("") : vacio("bell", "Sin avisos", "Aquí aparecerán los recordatorios y alertas de SELAH.")}
          </div>
          <button class="btn btn--fantasma btn--bloque mt-12" id="adminLeerTodo">Marcar todos como leídos</button>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> CREAR AVISO</h3></header>
          <div class="tarjeta__cuerpo">
            <div class="campo"><label for="avisoTitulo">Título</label><input id="avisoTitulo" maxlength="120" placeholder="Ej. Revisar el proyecto el viernes"></div>
            <div class="campo"><label for="avisoCuerpo">Mensaje</label><textarea id="avisoCuerpo" maxlength="400" style="min-height:80px"></textarea></div>
            <div class="campo"><label for="avisoTipo">Tipo</label><select id="avisoTipo"><option value="info">Información</option><option value="bienestar">Bienestar</option><option value="logro">Logro</option><option value="riesgo">Riesgo</option></select></div>
            <button class="btn btn--oro btn--bloque" id="avisoCrear">${icono("plus", 14)} Crear aviso</button>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> AVISOS DEL NAVEGADOR</h3></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.76rem">SELAH puede avisarte aunque esté en otra pestaña, si das permiso. El navegador nunca avisa sin tu clic.</p>
            <button class="btn btn--bloque mt-8" id="notifPermiso">${icono("bell", 14)} Pedir permiso</button>
            <div class="switch mt-12">
              <div class="switch__txt"><b>Recordatorio de pausa</b><small>Cada 50 minutos de uso</small></div>
              <input type="checkbox" id="prefNotif" ${estado.prefs.notificaciones !== false ? "checked" : ""}>
            </div>
          </div>
        </article>
      </aside>
    </div>
  `;

  $$("[data-leer]", root).forEach((b) => b.addEventListener("click", async () => {
    await api("/api/notifications/read", { method: "POST", body: { id: Number(b.dataset.leer) } });
    ir("administracion", "notificaciones");
  }));

  $("#adminLeerTodo", root).addEventListener("click", async () => {
    await api("/api/notifications/read", { method: "POST", body: { todas: true } });
    ir("administracion", "notificaciones");
  });

  $("#avisoCrear", root).addEventListener("click", async () => {
    const titulo = $("#avisoTitulo", root).value.trim();
    if (!titulo) return toast("Escribe un título.", "error");
    try {
      await api("/api/notifications", {
        method: "POST",
        body: { title: titulo, body: $("#avisoCuerpo", root).value.trim(), kind: $("#avisoTipo", root).value }
      });
      toast("Aviso creado.", "ok");
      ir("administracion", "notificaciones");
    } catch (error) {
      toast(error.message, "error");
    }
  });

  $("#notifPermiso", root).addEventListener("click", async () => {
    if (!("Notification" in window)) return toast("Este navegador no admite notificaciones.", "error");
    const permiso = await Notification.requestPermission();
    if (permiso === "granted") {
      new Notification("SELAH", { body: "Avisos activados. Te avisaré cuando toque una pausa." });
      toast("Permiso concedido.", "ok");
    } else {
      toast("Permiso no concedido. Puedes cambiarlo en el candado del navegador.", "error");
    }
  });

  $("#prefNotif", root).addEventListener("change", (e) => {
    guardarPref("notificaciones", e.target.checked);
  });
}

// ==========================================================
// 4. SISTEMA
// ==========================================================
async function sistema(root, ctx) {
  const p = estado.prefs;
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta tarjeta--hud">
        <header class="tarjeta__cab"><h3><span class="led"></span> MI PERFIL</h3><span class="etiqueta-mini">${esc(estado.usuario.rol.toUpperCase())}</span></header>
        <div class="tarjeta__cuerpo">
          <div class="fila">
            <span class="avatar" style="width:52px;height:52px;font-size:1rem">${esc((estado.usuario.nombre || "S").split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase())}</span>
            <div>
              <h4 style="font-family:Cinzel,serif;font-size:1.1rem;letter-spacing:.08em">${esc(estado.usuario.nombre)}</h4>
              <small>En SELAH desde ${fecha(estado.usuario.creado)}</small>
            </div>
          </div>
          <div class="dato-linea mt-12"><span>Rol</span><b>${esc(estado.usuario.rol)}</b></div>
          <div class="dato-linea"><span>Base de datos</span><b>Local (selah.db)</b></div>
          <div class="dato-linea"><span>Versión</span><b id="sysVersion">—</b></div>
          <div class="fila mt-12">
            <button class="btn btn--fantasma" id="sysPin">${icono("candado", 14)} Cambiar PIN</button>
            <button class="btn btn--peligro" id="sysSalir">${icono("close", 14)} Cerrar sesión</button>
          </div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> APARIENCIA Y VOZ</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="campo">
            <label>Tema</label>
            <div class="segmento" id="sysTema">
              <button data-tema="noche" class="${p.tema !== "amanecer" ? "on" : ""}">Noche</button>
              <button data-tema="amanecer" class="${p.tema === "amanecer" ? "on" : ""}">Amanecer</button>
            </div>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Saludo con voz</b><small>Al entrar a SELAH</small></div>
            <input type="checkbox" id="sysSaludo" ${p.saludoVoz !== false ? "checked" : ""}>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Leer respuestas</b><small>Voz al responder</small></div>
            <input type="checkbox" id="sysLeer" ${p.leerRespuestas !== false ? "checked" : ""}>
          </div>
          <div class="switch">
            <div class="switch__txt"><b>Manos libres</b><small>Escucha con palabra clave</small></div>
            <input type="checkbox" id="sysManos" ${p.manosLibres ? "checked" : ""}>
          </div>
          <div class="campo mt-12"><label for="sysPalabra">Palabra de activación</label><input id="sysPalabra" maxlength="24" value="${esc(p.wakeWord || "selah")}"></div>
        </div>
      </article>
    </div>

    <div class="grid-2 mt-16">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> UBICACIÓN Y CLIMA</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="sysCiudad">Ciudad</label><input id="sysCiudad" value="${esc(p.ciudad || "Piura")}" maxlength="40"></div>
          <div class="fila-campos">
            <div class="campo"><label for="sysLat">Latitud</label><input id="sysLat" type="number" step="0.0001" value="${p.lat}"></div>
            <div class="campo"><label for="sysLon">Longitud</label><input id="sysLon" type="number" step="0.0001" value="${p.lon}"></div>
          </div>
          <button class="btn btn--oro btn--bloque" id="sysGuardar">${icono("check", 15)} Guardar preferencias</button>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> AYUDA Y DOCUMENTACIÓN</h3><span class="etiqueta-mini">SELAH LOCAL</span></header>
        <div class="tarjeta__cuerpo">
          <details>
            <summary class="enlace">¿Cómo enciendo SELAH?</summary>
            <p class="texto-suave mt-8" style="font-size:.76rem">Doble clic en <b>iniciar.cmd</b> (o <b>node server.mjs</b> en la carpeta). Abre <b>http://127.0.0.1:4173</b>. Para apagar: Ctrl + C en la ventana negra.</p>
          </details>
          <details class="mt-8">
            <summary class="enlace">¿Dónde pongo las claves?</summary>
            <p class="texto-suave mt-8" style="font-size:.76rem">En el archivo <b>.env</b>, dentro de la carpeta SELAH. Nunca en el chat ni en una nota. Después reinicia el servidor.</p>
          </details>
          <details class="mt-8">
            <summary class="enlace">¿Qué es real y qué es simulado?</summary>
            <p class="texto-suave mt-8" style="font-size:.76rem">Clima, sismos, tsunami y CISA son APIs reales. La telemetría minera es simulada sobre ubicaciones reales. El pulso por cámara es experimental. Los mapas son OpenStreetMap.</p>
          </details>
          <details class="mt-8">
            <summary class="enlace">¿Puedo usarlo en el celular?</summary>
            <p class="texto-suave mt-8" style="font-size:.76rem">Sí, en la misma red WiFi: pon HOST=0.0.0.0 en .env, abre el puerto 4173 en el Firewall de Windows y entra desde el celular a la IP de tu PC.</p>
          </details>
          <div class="fila mt-12">
            <button class="btn btn--chico" id="sysFeria">${icono("spark", 13)} Abrir modo feria</button>
            <button class="btn btn--chico btn--fantasma" id="sysPrivacidad">${icono("escudo", 13)} Privacidad</button>
          </div>
        </div>
      </article>
    </div>

    ${ctx.esAdmin ? `
    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> DIAGNÓSTICO PREVIO A LA DEMO</h3>
        <button class="btn btn--chico" id="diagCargar">${icono("refresh", 14)} Comprobar estado</button>
      </header>
      <div class="tarjeta__cuerpo">
        <div id="diagResultado">${vacio("escudo", "Sin comprobación", "Pulsa «Comprobar estado» para consultar el estado real del servidor y los proveedores.")}</div>
      </div>
    </article>` : ""}

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> DIAGNÓSTICO DE VOZ</h3>
        <button class="btn btn--chico" id="diagVoz">${icono("micro", 14)} Comprobar voz</button>
      </header>
      <div class="tarjeta__cuerpo">
        <div id="diagVozResultado">${vacio("onda", "Sin comprobación", "Muestra compatibilidad, proveedores, cola y errores sanitizados. No prueba el micrófono físico.")}</div>
      </div>
    </article>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> DIAGNÓSTICO DE MEMORIA</h3>
        <button class="btn btn--chico" id="diagMemoria">${icono("cerebro", 14)} Comprobar memoria</button>
      </header>
      <div class="tarjeta__cuerpo">
        <div id="diagMemoriaResultado">${vacio("cerebro", "Sin comprobación", "Muestra recuerdos autorizados, búsqueda disponible y tiempos reales de recuperación.")}</div>
      </div>
    </article>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> DIAGNÓSTICO DE VISIÓN</h3>
        <button class="btn btn--chico" id="diagVision">${icono("camera", 14)} Comprobar visión</button>
      </header>
      <div class="tarjeta__cuerpo">
        <div id="diagVisionResultado">${vacio("camera", "Sin comprobación", "Muestra compatibilidad, proveedor, OCR y tiempos reales. No activa la cámara.")}</div>
      </div>
    </article>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> DIAGNÓSTICO DEL SISTEMA</h3>
        <button class="btn btn--chico" id="diagSistema">${icono("database", 14)} Comprobar sistema</button>
      </header>
      <div class="tarjeta__cuerpo">
        <div id="diagSistemaResultado">${vacio("database", "Sin comprobación", "Muestra consultas reales, procesos hijos y operaciones Windows disponibles. No modifica el equipo.")}</div>
      </div>
    </article>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab">
        <h3><span class="led"></span> DIAGNÓSTICO DE PRODUCTIVIDAD</h3>
        <button class="btn btn--chico" id="diagProductividad">${icono("check", 14)} Comprobar productividad</button>
      </header>
      <div class="tarjeta__cuerpo">
        <div id="diagProductividadResultado">${vacio("check", "Sin comprobación", "Muestra tareas, proyectos, eventos y documentos generados. No incluye contenido privado.")}</div>
      </div>
    </article>
  `;

  api("/api/health").then((d) => {
    const nodo = $("#sysVersion", root);
    if (nodo) nodo.textContent = d.version || "—";
  }).catch(() => {});

  $("#diagCargar", root)?.addEventListener("click", async () => {
    const caja = $("#diagResultado", root);
    caja.innerHTML = cargando("Consultando el estado real…");
    try {
      const d = await api("/api/diagnostics");
      const proveedores = d.proveedores.map((p) => `
        <div class="dato-linea"><span>${esc(p.nombre)}</span><b>${esc(p.estado)}${p.verificado ? " · verificado" : ""}</b></div>`).join("");
      const comprobaciones = d.comprobacionPrevia.map((c) => `
        <li>${icono(c.ok ? "check" : "alerta", 13)} <span class="crece">${esc(c.id)}: ${esc(c.detalle)}</span></li>`).join("");
      const errores = d.errores.length
        ? d.errores.slice(-5).map((e) => `<li>${esc(e.hora)} · ${esc(e.metodo)} ${esc(e.ruta)} → ${esc(e.mensaje)}</li>`).join("")
        : "<li>Sin errores registrados en esta sesión.</li>";
      caja.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="dato-linea"><span>Versión</span><b>${esc(d.servidor.version)}</b></div>
            <div class="dato-linea"><span>Node</span><b>${esc(d.servidor.node)}</b></div>
            <div class="dato-linea"><span>Actividad</span><b>${d.servidor.uptimeSeg}s</b></div>
            <div class="dato-linea"><span>SQLite</span><b>${d.baseDatos.tablas} tablas · ${d.baseDatos.bytes} bytes</b></div>
            <div class="dato-linea"><span>Módulos</span><b>${d.modulos.total} · ${d.modulos.rutas} rutas</b></div>
          </div>
          <div>${proveedores}</div>
        </div>
        <ul class="lista lista--plana mt-12">${comprobaciones}</ul>
        <p class="texto-tenue mt-8">Errores recientes (sanitizados):</p>
        <ul class="lista lista--plana">${errores}</ul>
        <p class="texto-tenue mt-8">Cámara y micrófono no son verificables desde el servidor: compruébalos en el navegador.</p>`;
    } catch (error) {
      caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  });

  $("#diagProductividad", root)?.addEventListener("click", async () => {
    const caja = $("#diagProductividadResultado", root);
    caja.innerHTML = cargando("Consultando productividad…");
    try {
      const d = await api("/api/productivity/diagnostics");
      caja.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="dato-linea"><span>Tareas</span><b>${Number(d.tareas || 0)}</b></div>
            <div class="dato-linea"><span>Proyectos</span><b>${Number(d.proyectos || 0)}</b></div>
            <div class="dato-linea"><span>Eventos</span><b>${Number(d.eventos || 0)}</b></div>
          </div>
          <div>
            <div class="dato-linea"><span>Documentos generados</span><b>${Number(d.documentos || 0)}</b></div>
            <div class="dato-linea"><span>Operaciones</span><b>${Number(d.operaciones || 0)}</b></div>
            <div class="dato-linea"><span>Última duración</span><b>${d.ultimaDuracionMs === null ? "—" : `${d.ultimaDuracionMs} ms`}</b></div>
          </div>
        </div>
        <p class="texto-tenue mt-8">${esc(d.nota || "")}</p>`;
    } catch (error) {
      caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  });

  $("#diagSistema", root)?.addEventListener("click", async () => {
    const caja = $("#diagSistemaResultado", root);
    caja.innerHTML = cargando("Consultando el estado del System Control…");
    try {
      const d = await api("/api/system/diagnostics");
      caja.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="dato-linea"><span>Consultas</span><b>${Number(d.consultas || 0)}</b></div>
            <div class="dato-linea"><span>Exitosas</span><b>${Number(d.exitosas || 0)}</b></div>
            <div class="dato-linea"><span>Fallidas</span><b>${Number(d.fallidas || 0)}</b></div>
          </div>
          <div>
            <div class="dato-linea"><span>Última duración</span><b>${d.ultimaDuracionMs === null ? "—" : `${d.ultimaDuracionMs} ms`}</b></div>
            <div class="dato-linea"><span>Operaciones Windows</span><b>${esc((d.operacionesWindows || []).join(", ") || "—")}</b></div>
            <div class="dato-linea"><span>Ventanas</span><b>NO_DISPONIBLE</b></div>
          </div>
        </div>
        <p class="texto-tenue mt-8">${esc(d.nota || "")}</p>
        <p class="texto-tenue">Último error sanitizado: ${esc(d.ultimoError || "—")}</p>`;
    } catch (error) {
      caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  });

  $("#diagVision", root)?.addEventListener("click", async () => {
    const caja = $("#diagVisionResultado", root);
    caja.innerHTML = cargando("Consultando el estado de visión…");
    try {
      const d = await api("/api/vision/status");
      const diag = d.diagnostico || {};
      caja.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="dato-linea"><span>Proveedor Gemini</span><b>${d.proveedorGemini ? "configurado" : "sin configurar"}</b></div>
            <div class="dato-linea"><span>OCR local</span><b>${esc(d.ocr?.estado || "—")}</b></div>
            <div class="dato-linea"><span>Solicitudes</span><b>${Number(diag.solicitudes || 0)}</b></div>
            <div class="dato-linea"><span>Exitosas</span><b>${Number(diag.exitosas || 0)}</b></div>
          </div>
          <div>
            <div class="dato-linea"><span>Fallidas</span><b>${Number(diag.fallidas || 0)}</b></div>
            <div class="dato-linea"><span>Última duración</span><b>${diag.ultimaDuracionMs === null ? "—" : `${diag.ultimaDuracionMs} ms`}</b></div>
            <div class="dato-linea"><span>Último estado</span><b>${esc(diag.ultimoEstado || "—")}</b></div>
            <div class="dato-linea"><span>Límite de cuerpo</span><b>${esc(d.limiteCuerpo || "—")}</b></div>
          </div>
        </div>
        <p class="texto-tenue mt-8">${esc(d.nota || "")}</p>
        <p class="texto-tenue">Último error sanitizado: ${esc(diag.ultimoError || "—")}</p>`;
    } catch (error) {
      caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  });

  $("#diagMemoria", root)?.addEventListener("click", async () => {
    const caja = $("#diagMemoriaResultado", root);
    caja.innerHTML = cargando("Consultando el estado de la memoria…");
    try {
      const d = await api("/api/memory/diagnostics");
      caja.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="dato-linea"><span>Recuerdos en base</span><b>${Number(d.base?.filas || 0)}</b></div>
            <div class="dato-linea"><span>Activos</span><b>${Number(d.totalActivos || 0)}</b></div>
            <div class="dato-linea"><span>Archivados</span><b>${Number(d.totalArchivados || 0)}</b></div>
            <div class="dato-linea"><span>Eliminaciones</span><b>${Number(d.eliminaciones || 0)}</b></div>
            <div class="dato-linea"><span>Actualizaciones</span><b>${Number(d.actualizaciones || 0)}</b></div>
          </div>
          <div>
            <div class="dato-linea"><span>Búsqueda</span><b>${esc(d.busqueda || "—")}</b></div>
            <div class="dato-linea"><span>FTS5</span><b>${esc(d.fts5 || "—")}</b></div>
            <div class="dato-linea"><span>Embeddings</span><b>${esc(d.embeddings?.estado || "—")}</b></div>
            <div class="dato-linea"><span>Última consulta</span><b>${d.ultimaConsultaMs === null ? "—" : `${d.ultimaConsultaMs} ms`}</b></div>
            <div class="dato-linea"><span>Recuperados</span><b>${Number(d.ultimosRecuperados || 0)}</b></div>
          </div>
        </div>
        <p class="texto-tenue mt-8">${esc(d.nota || "")}</p>`;
    } catch (error) {
      caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  });

  $("#diagVoz", root)?.addEventListener("click", async () => {
    const caja = $("#diagVozResultado", root);
    caja.innerHTML = cargando("Leyendo el estado del motor de voz…");
    try {
      const servidor = await api("/api/voice/status");
      const d = estado.vozApi?.diagnosticoVoz({ elevenConfigurada: Boolean(servidor.sintesis?.configurada) }) || {};
      const proveedores = (d.proveedores || []).map((p) =>
        `<div class="dato-linea"><span>${esc(p.id)}</span><b>${esc(p.estado)}</b></div>`).join("");
      caja.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="dato-linea"><span>Reconocimiento</span><b>${d.soportaReconocimiento ? "compatible" : "no disponible"}</b></div>
            <div class="dato-linea"><span>Síntesis del navegador</span><b>${d.soportaSintesis ? "compatible" : "no disponible"}</b></div>
            <div class="dato-linea"><span>Cola de audio</span><b>${Number(d.cola || 0)}</b></div>
            <div class="dato-linea"><span>Fase del turno</span><b>${esc(d.faseTurno || "—")}</b></div>
            <div class="dato-linea"><span>Interrupciones</span><b>${Number(d.interrupciones || 0)}</b></div>
          </div>
          <div>${proveedores}</div>
        </div>
        <p class="texto-tenue mt-8">Última transcripción (recortada): ${esc(d.ultimaTranscripcion || "—")}</p>
        <p class="texto-tenue">Último error sanitizado: ${esc(d.ultimoError || "—")}</p>
        <p class="texto-tenue">El micrófono físico solo se comprueba en Núcleo → Voz → Probar micrófono.</p>`;
    } catch (error) {
      caja.innerHTML = `<div class="alerta alerta--rojo">${esc(error.message)}</div>`;
    }
  });

  $$("[data-tema]", root).forEach((b) => b.addEventListener("click", async () => {
    aplicarTema(b.dataset.tema);
    await guardarPref("tema", b.dataset.tema);
    $$("[data-tema]", root).forEach((x) => x.classList.toggle("on", x === b));
  }));

  $("#sysSaludo", root)?.addEventListener("change", (e) => guardarPref("saludoVoz", e.target.checked));
  $("#sysLeer", root)?.addEventListener("change", (e) => guardarPref("leerRespuestas", e.target.checked));
  $("#sysManos", root)?.addEventListener("change", (e) => {
    guardarPref("manosLibres", e.target.checked);
    estado.vozApi?.configurar({ manosLibres: e.target.checked });
  });
  $("#sysPalabra", root)?.addEventListener("change", (e) => {
    const valor = e.target.value.trim().toLowerCase() || "selah";
    guardarPref("wakeWord", valor);
    estado.vozApi?.configurar({ palabraClave: valor });
  });

  $("#sysGuardar", root).addEventListener("click", async () => {
    const lat = Number($("#sysLat", root).value);
    const lon = Number($("#sysLon", root).value);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return toast("Coordenadas inválidas.", "error");
    }
    try {
      await api("/api/prefs", {
        method: "PUT",
        body: {
          ciudad: $("#sysCiudad", root).value.trim() || "Piura",
          lat, lon,
          saludoVoz: $("#sysSaludo", root).checked,
          leerRespuestas: $("#sysLeer", root).checked,
          manosLibres: $("#sysManos", root).checked,
          wakeWord: $("#sysPalabra", root).value.trim().toLowerCase() || "selah"
        }
      });
      toast("Preferencias guardadas.", "ok");
    } catch (error) {
      toast(error.message, "error");
    }
  });

  $("#sysPin", root).addEventListener("click", () => ir("seguridad", "contrasenas"));
  $("#sysPrivacidad", root).addEventListener("click", () => ir("seguridad", "privacidad"));
  $("#sysFeria", root).addEventListener("click", () => ir("feria", "crisis"));
  $("#sysSalir", root).addEventListener("click", async () => {
    if (!(await confirmar("Cerrar sesión", "Tu información queda guardada. Puedes volver con tu nombre.", "Salir"))) return;
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    location.reload();
  });
}
