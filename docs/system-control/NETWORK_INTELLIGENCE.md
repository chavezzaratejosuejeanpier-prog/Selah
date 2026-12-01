# NETWORK INTELLIGENCE

`systemEngine.red()` realiza solo lectura:

- Cantidad de interfaces desde `os.networkInterfaces()` (sin direcciones MAC).
- Estado local del servidor HTTP.
- Proveedores externos marcados como «no verificados en esta consulta».

No hay escaneo de dispositivos, captura de paquetes, lectura de contraseñas WiFi, cambios de adaptador, firewall ni DNS. No se afirma velocidad de internet sin una prueba autorizada.

La latencia se informa solo cuando se mide (por ejemplo, `duracionMs` del adaptador Windows en el diagnóstico).
