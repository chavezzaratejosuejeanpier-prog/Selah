# CONECTORES EXTERNOS Y OAUTH

**Telegram:** deshabilitado. No se inició el bot ni se enviaron mensajes. Conserva token/chat en `.env`, chat ids autorizados, aprobaciones con expiración y uso único, sin apertura remota de aplicaciones.

**Gmail y Google Calendar:** deshabilitados sin OAuth. Existen conectores legados para enviar correo/crear eventos, pero requieren credenciales y autorización explícita. No se envían mensajes automáticamente ni se sincroniza la agenda local.

**OAuth:** no se implementó un flujo nuevo. Cualquier implementación futura debe usar el estándar oficial con state/PKCE, redirect URIs restringidas, tokens protegidos, expiración y revocación. No se registran tokens en URLs, logs ni frontend.

**MCP:** deshabilitado. No se conectan servidores desconocidos ni se descargan paquetes desde URLs generadas por el modelo. Los resultados eventuales serían datos no confiables y no podrían omitir permisos.

**IoT:** deshabilitado. Sin escaneos de red, sin cerraduras, alarmas ni cámaras.

**Desarrollo:** se reutiliza System Control para abrir VS Code y workspaces registrados; no se ejecutan Git/npm arbitrarios.
