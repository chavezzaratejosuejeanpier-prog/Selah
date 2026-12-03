# ==========================================================
# selah-bandeja.ps1 · SELAH en la bandeja de Windows (PowerShell + Windows Forms; sin dependencias)
#   (sin argumentos)  icono en la bandeja; si SELAH no responde, arranca supervisor.mjs oculto
#   -Instalar [-Atajo "Ctrl+Alt+S"]  inicio de sesión + acceso en el menú Inicio con atajo (sin administrador)
#   -Desinstalar       quita ambos accesos (SELAH sigue encendido si ya lo estaba)
#   -Probar            crea el icono, consulta estado y avisos una vez, y sale
# No registra teclas: el atajo lo gestiona el propio Explorador de Windows sobre el acceso directo.
# Los avisos solo muestran conteos genéricos y al pulsarlos solo abren SELAH: nunca ejecutan acciones.
# ==========================================================
param([switch]$Instalar, [switch]$Desinstalar, [switch]$Probar, [string]$Atajo = "Ctrl+Alt+S", [int]$Puerto = 0)
$ErrorActionPreference = "Stop"
$Raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$Programas = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
$AccesoInicio = Join-Path $Programas "Startup\SELAH.lnk"
$AccesoMenu = Join-Path $Programas "SELAH.lnk"
$Logs = Join-Path $Raiz "logs"

# Solo el puerto se lee de .env (nunca las credenciales).
# -Puerto solo sirve para probar contra la demo aislada.
$archivoEnv = Join-Path $Raiz ".env"
if (-not $Puerto) {
  $Puerto = 4173
  if (Test-Path $archivoEnv) {
    $m = Select-String -Path $archivoEnv -Pattern '^\s*PORT\s*=\s*(\d+)\s*$' | Select-Object -First 1
    if ($m) { $Puerto = [int]$m.Matches[0].Groups[1].Value }
  }
}
$Base = "http://127.0.0.1:$Puerto"

function Registrar($texto) {
  New-Item -ItemType Directory -Force $Logs | Out-Null
  Add-Content -Encoding utf8 (Join-Path $Logs "bandeja.log") "[bandeja $(Get-Date -Format s)] $texto"
}

if ($Instalar -or $Desinstalar) {
  $anterior = Join-Path $Programas "Startup\SELAH Local.cmd"   # arranque 4.0/4.1 con ventana CMD minimizada
  foreach ($f in @($AccesoInicio, $AccesoMenu, $anterior)) { if (Test-Path $f) { Remove-Item $f } }
  if ($Desinstalar) {
    Remove-Item (Join-Path $Logs "windows.json") -ErrorAction SilentlyContinue
    "Listo: SELAH ya no se inicia solo ni tiene atajo. Si estaba encendido sigue activo: usa detener.cmd."
    exit 0
  }
  $shell = New-Object -ComObject WScript.Shell
  $ps = Join-Path $env:WINDIR "System32\WindowsPowerShell\v1.0\powershell.exe"
  $a = $shell.CreateShortcut($AccesoInicio)
  $a.TargetPath = $ps
  $a.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Raiz\selah-bandeja.ps1`""
  $a.WorkingDirectory = $Raiz
  $a.WindowStyle = 7
  $a.Description = "SELAH en la bandeja"
  $a.Save()
  # Acceso del menú Inicio: abre SELAH en el navegador. Windows solo honra el atajo en accesos del menú Inicio o el escritorio.
  $b = $shell.CreateShortcut($AccesoMenu)
  $b.TargetPath = Join-Path $env:WINDIR "explorer.exe"
  $b.Arguments = "$Base/"
  $b.Description = "Abrir SELAH"
  if ($Atajo) { $b.Hotkey = $Atajo }
  $b.Save()
  New-Item -ItemType Directory -Force $Logs | Out-Null
  @{ atajo = $Atajo } | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Logs "windows.json")
  "Listo: SELAH arranca en la bandeja al iniciar sesión. Atajo para abrirlo: $(if ($Atajo) { $Atajo } else { 'ninguno' })."
  exit 0
}

Add-Type -AssemblyName System.Windows.Forms, System.Drawing

# Una sola bandeja por carpeta de SELAH.
$hash = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($Raiz.ToLower()))).Replace("-", "").Substring(0, 16)
$creado = $false
$mutex = New-Object Threading.Mutex($true, "Local\SELAH-bandeja-$hash", [ref]$creado)
if (-not $creado -and -not $Probar) { exit 0 }

function Salud {
  try { Invoke-RestMethod "$Base/api/health" -TimeoutSec 3 } catch { $null }
}
function Nodo { (Get-Command node -ErrorAction Stop).Source }
function IniciarSupervisor {
  Start-Process -FilePath (Nodo) -ArgumentList "supervisor.mjs" -WorkingDirectory $Raiz -WindowStyle Hidden
  Registrar "supervisor iniciado en segundo plano"
}
function DetenerInstancia {
  # Solo la instancia de ESTA carpeta: el supervisor la identifica por su tubería con nombre, no por PID ni nombre.
  $p = Start-Process -FilePath (Nodo) -ArgumentList "supervisor.mjs", "--detener" -WorkingDirectory $Raiz -WindowStyle Hidden -Wait -PassThru
  Registrar "detener solicitado (código $($p.ExitCode))"
  for ($i = 0; $i -lt 30 -and (Salud); $i++) { Start-Sleep -Milliseconds 500 }
}
function Abrir($ruta = "") { Start-Process "$Base/$ruta" }

$icono = New-Object Windows.Forms.NotifyIcon
# Icono dibujado al vuelo con los colores de SELAH (cian y oro): no hace falta un .ico.
$bmp = New-Object Drawing.Bitmap 32, 32
$g = [Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = "AntiAlias"
$g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(0, 217, 255))), 2, 2, 28, 28)
$g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(11, 16, 32))), 6, 6, 20, 20)
$g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(231, 201, 143))), 11, 11, 10, 10)
$g.Dispose()
$icono.Icon = [Drawing.Icon]::FromHandle($bmp.GetHicon())
$icono.Text = "SELAH"
$icono.Visible = $true
function Avisar($titulo, $texto, $tipo = "Info") { $icono.ShowBalloonTip(6000, $titulo, $texto, [Windows.Forms.ToolTipIcon]::$tipo) }

$menu = New-Object Windows.Forms.ContextMenuStrip
function Opcion($texto, [scriptblock]$accion) { $i = $menu.Items.Add($texto); $i.add_Click($accion) | Out-Null; $i }
(Opcion "Abrir SELAH" { Abrir "" }).Font = New-Object Drawing.Font($menu.Font, [Drawing.FontStyle]::Bold)
Opcion "Modo inmersivo" { Abrir "?vista=inmersivo" } | Out-Null
Opcion "Estado" {
  $s = Salud
  if ($s) { Avisar "SELAH activo" "Versión $($s.version) en $Base" } else { Avisar "SELAH no responde" "El supervisor lo recupera solo; si no, usa Reiniciar." "Warning" }
} | Out-Null
Opcion "Configuración" { Abrir "#/nucleo/windows" } | Out-Null
$menu.Items.Add("-") | Out-Null
Opcion "Reiniciar SELAH" { DetenerInstancia; IniciarSupervisor; Avisar "SELAH" "Reiniciando…" } | Out-Null
Opcion "Detener SELAH" { DetenerInstancia; Avisar "SELAH" "Detenido. Ábrelo de nuevo desde Reiniciar o el menú Inicio." } | Out-Null
$menu.Items.Add("-") | Out-Null
Opcion "Quitar icono" { $icono.Visible = $false; [Windows.Forms.Application]::Exit() } | Out-Null
$icono.ContextMenuStrip = $menu
$icono.add_DoubleClick({ Abrir "" })
$icono.add_BalloonTipClicked({ Abrir "" })   # solo abre SELAH; nunca ejecuta la acción del aviso

# Estado entre consultas: evita avisos duplicados.
$script:activo = $null
$script:ultimoId = -1
$script:diaTareas = ""
function Revisar {
  $s = Salud
  if ($null -ne $script:activo -and [bool]$s -ne $script:activo) {
    if ($s) { Avisar "SELAH" "Volvió a responder." } else { Avisar "SELAH no responde" "El supervisor intentará recuperarlo." "Warning"; Registrar "salud: sin respuesta" }
  }
  $script:activo = [bool]$s
  if (-not $s) { return $null }
  $archivo = Join-Path $Logs "bandeja.token"
  if (-not (Test-Path $archivo)) { return $null }
  try {
    $desde = [Math]::Max(0, $script:ultimoId)
    $r = Invoke-RestMethod "$Base/api/tray/estado?desde=$desde" -Headers @{ "x-selah-bandeja" = (Get-Content $archivo -Raw).Trim() } -TimeoutSec 5
  } catch { Registrar "avisos: $($_.Exception.Message)"; return $null }
  if ($r.nuevos -gt 0) { Avisar "SELAH" ($(if ($script:ultimoId -lt 0) { "Tienes $($r.nuevos) aviso(s) sin leer." } else { "Tienes $($r.nuevos) aviso(s) nuevo(s)." })) }
  $script:ultimoId = [int]$r.ultimoId
  $hoy = Get-Date -Format "yyyy-MM-dd"
  if ($r.tareas -gt 0 -and $script:diaTareas -ne $hoy) { $script:diaTareas = $hoy; Avisar "SELAH" "Tienes $($r.tareas) tarea(s) para hoy o vencidas." }
  $r
}

if (-not (Salud)) {
  if ($Probar) { Registrar "prueba: SELAH no responde; no se arranca en modo prueba" } else { IniciarSupervisor }
}

if ($Probar) {
  $r = Revisar
  $s = Salud
  "icono=$($icono.Visible) salud=$([bool]$s) version=$($s.version) avisosConsultados=$([bool]$r) nuevos=$($r.nuevos) tareas=$($r.tareas)"
  Start-Sleep -Seconds 3
  $icono.Dispose()
  exit 0
}

$reloj = New-Object Windows.Forms.Timer
$reloj.Interval = 60000
$reloj.add_Tick({ Revisar | Out-Null })
$reloj.Start()
$primero = New-Object Windows.Forms.Timer
$primero.Interval = 8000   # deja arrancar al servidor tras iniciar sesión
$primero.add_Tick({ $primero.Stop(); Revisar | Out-Null })
$primero.Start()
Registrar "bandeja iniciada ($Base)"
[Windows.Forms.Application]::Run()
$icono.Dispose()
$mutex.ReleaseMutex()
