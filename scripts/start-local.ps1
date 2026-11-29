param(
    [ValidateSet('start', 'backend', 'frontend')]
    [string]$Service = 'start',
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$runtimeRoot = Join-Path (Split-Path -Parent $repoRoot) 'runtime'
$javaRoot = if ($env:JAVA_HOME -and (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) { $env:JAVA_HOME } else { Join-Path $runtimeRoot 'jdk-25.0.5.1' }
$mavenInstalled = Get-Command mvn.cmd -ErrorAction SilentlyContinue
$mavenCommand = if ($mavenInstalled) { $mavenInstalled.Source } else { Join-Path $runtimeRoot 'apache-maven-3.9.16\bin\mvn.cmd' }
$mavenCache = Join-Path $runtimeRoot 'm2'
$nodeInstalled = Get-Command node.exe -ErrorAction SilentlyContinue
$viteEntry = Join-Path $repoRoot 'node_modules\vite\bin\vite.js'
$logRoot = Join-Path $repoRoot '.local-data'
$previewUrl = 'http://127.0.0.1:5173/admin/medicos'

function Test-UnsupportedProfile([string]$Profiles) {
    return @($Profiles -split '[,\s;]+' | Where-Object { $_ -in @('local', 'test') }).Count -gt 0
}

function Assert-DatabaseConfiguration {
    foreach ($variableName in @('DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'JWT_SECRET')) {
        if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($variableName))) {
            throw "Configura la variable de entorno $variableName antes de iniciar el backend."
        }
    }
    if (-not $env:DB_URL.StartsWith('jdbc:mysql://', [StringComparison]::OrdinalIgnoreCase)) {
        throw 'DB_URL debe ser una URL JDBC de MySQL que empiece por jdbc:mysql://.'
    }
    foreach ($profileVariable in @('SPRING_PROFILES_ACTIVE', 'SPRING_PROFILES_INCLUDE', 'SPRING_PROFILES_DEFAULT')) {
        if (Test-UnsupportedProfile ([Environment]::GetEnvironmentVariable($profileVariable))) {
            throw "Elimina los perfiles local o test de $profileVariable para usar el arranque normal con MySQL."
        }
    }
    $datasourceOverrides = @{
        SPRING_DATASOURCE_URL = $env:DB_URL
        SPRING_DATASOURCE_USERNAME = $env:DB_USERNAME
        SPRING_DATASOURCE_PASSWORD = $env:DB_PASSWORD
        SPRING_DATASOURCE_DRIVER_CLASS_NAME = 'com.mysql.cj.jdbc.Driver'
    }
    foreach ($overrideName in $datasourceOverrides.Keys) {
        $overrideValue = [Environment]::GetEnvironmentVariable($overrideName)
        if ($null -ne $overrideValue -and -not [string]::Equals($overrideValue, $datasourceOverrides[$overrideName], [StringComparison]::Ordinal)) {
            throw "$overrideName contradice la configuracion MySQL indicada. Elimina ese override antes de iniciar el backend."
        }
    }
}

function Test-OwnedServerProcess([int]$ProcessId, [string]$ServerName) {
    $serverProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$ProcessId" -ErrorAction SilentlyContinue
    if (-not $serverProcess -or -not $serverProcess.CommandLine) { return $false }
    $commandLine = $serverProcess.CommandLine
    $normalizedRoot = $repoRoot.Replace('\', '/')

    if ($ServerName -eq 'frontend') {
        $normalizedCommand = $commandLine.Replace('\', '/')
        return $normalizedCommand.IndexOf("$normalizedRoot/node_modules/vite/bin/vite.js", [StringComparison]::OrdinalIgnoreCase) -ge 0
    }

    # Java puede guardar el classpath o sus argumentos en un archivo temporal.
    $inspectionText = $commandLine
    foreach ($argumentMatch in [regex]::Matches($commandLine, '@(?:"([^"]+)"|([^\s"]+))')) {
        $argumentFile = if ($argumentMatch.Groups[1].Success) { $argumentMatch.Groups[1].Value } else { $argumentMatch.Groups[2].Value }
        if (-not (Test-Path -LiteralPath $argumentFile -PathType Leaf)) { return $false }
        $inspectionText += ' ' + (Get-Content -LiteralPath $argumentFile -Raw)
    }
    $normalizedCommand = $inspectionText -replace '\\+', '/'
    if ($normalizedCommand -notmatch 'com\.mediturno\.backend\.MediTurnoApplication') { return $false }
    if ($normalizedCommand -match '(?i)test-classes|spring-boot:test-run') { return $false }
    $classesPattern = [regex]::Escape("$normalizedRoot/backend/target/classes") + '(?=[;:\s"]|$)'
    if ($normalizedCommand -notmatch $classesPattern) { return $false }

    foreach ($profileMatch in [regex]::Matches($inspectionText, '(?i)(?:--|-D)(?:spring\.profiles\.(?:active|include|default)|spring-boot\.run\.profiles)(?:=|\s+)("[^"]*"|\S+)')) {
        if (Test-UnsupportedProfile ($profileMatch.Groups[1].Value.Trim('"').Trim("'"))) { return $false }
    }
    return $true
}

function Test-OwnedListener([string]$ServerName, [int]$Port) {
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
    foreach ($listener in $listeners) {
        if ($listener.LocalAddress -notin @('127.0.0.1', '::1') -or -not (Test-OwnedServerProcess $listener.OwningProcess $ServerName)) {
            throw "El puerto $Port esta ocupado por un proceso ajeno o incompatible (PID $($listener.OwningProcess)). No se ha cerrado ni modificado ese proceso. El backend debe usar clases normales, sin perfiles local o test."
        }
    }
    return $listeners.Count -gt 0
}

if ($Service -ne 'frontend') {
    Assert-DatabaseConfiguration
    foreach ($requiredPath in @($mavenCommand, (Join-Path $javaRoot 'bin\java.exe'))) {
        if (-not (Test-Path -LiteralPath $requiredPath -PathType Leaf)) { throw "Falta una dependencia: $requiredPath" }
    }
}
if ($Service -ne 'backend') {
    if (-not $nodeInstalled) { throw 'No se encontro node.exe en PATH. Instala Node.js antes de iniciar el frontend.' }
    if (-not (Test-Path -LiteralPath $viteEntry -PathType Leaf)) { throw 'Faltan dependencias del frontend. Ejecuta npm ci en la carpeta del proyecto.' }
}

if ($Service -eq 'backend') {
    if (Test-OwnedListener 'backend' 8080) {
        Write-Output 'El backend normal de este proyecto ya esta en ejecucion.'
        exit 0
    }
    $env:JAVA_HOME = $javaRoot
    $env:SPRING_DATASOURCE_URL = $env:DB_URL
    $env:SPRING_DATASOURCE_USERNAME = $env:DB_USERNAME
    $env:SPRING_DATASOURCE_PASSWORD = $env:DB_PASSWORD
    $env:SPRING_DATASOURCE_DRIVER_CLASS_NAME = 'com.mysql.cj.jdbc.Driver'
    $env:BOOTSTRAP_ADMIN_ENABLED = 'false'
    $env:SERVER_ADDRESS = '127.0.0.1'
    $env:SERVER_PORT = '8080'
    $env:PORT = '8080'
    Set-Location -LiteralPath (Join-Path $repoRoot 'backend')
    & $mavenCommand "-Dmaven.repo.local=$mavenCache" '-Dspring-boot.run.useTestClasspath=false' '-Dspring-boot.run.main-class=com.mediturno.backend.MediTurnoApplication' -B -ntp 'spring-boot:run'
    exit $LASTEXITCODE
}

if ($Service -eq 'frontend') {
    # Si existe un backend en el puerto esperado, tambien debe pertenecer a esta copia.
    $null = Test-OwnedListener 'backend' 8080
    if (Test-OwnedListener 'frontend' 5173) {
        Write-Output 'El frontend de este proyecto ya esta en ejecucion.'
        exit 0
    }
    $env:VITE_API_URL = '/api/v1'
    Set-Location -LiteralPath $repoRoot
    & $nodeInstalled.Source $viteEntry --host 127.0.0.1 --port 5173 --strictPort
    exit $LASTEXITCODE
}

$servers = @(@{ Name = 'backend'; Port = 8080 }, @{ Name = 'frontend'; Port = 5173 })
foreach ($server in $servers) {
    $server.Running = Test-OwnedListener $server.Name $server.Port
}

New-Item -ItemType Directory -Path $logRoot -Force | Out-Null
$shellCommand = (Get-Command powershell.exe).Source
$startedProcesses = @()
foreach ($server in $servers) {
    if (-not $server.Running) {
        $arguments = '-NoProfile -File "{0}" -Service {1}' -f $PSCommandPath, $server.Name
        $startedProcesses += Start-Process -FilePath $shellCommand -ArgumentList $arguments -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logRoot ($server.Name + '.log')) -RedirectStandardError (Join-Path $logRoot ($server.Name + '.error.log'))
        Write-Output "Iniciando $($server.Name)..."
    }
}

$ready = $false
$deadline = [DateTime]::UtcNow.AddMinutes(2)
while ([DateTime]::UtcNow -lt $deadline) {
    foreach ($startedProcess in $startedProcesses) {
        if ($startedProcess.HasExited) { throw "Un servicio termino antes de estar listo. Revisa los registros en $logRoot" }
    }
    try {
        $backend = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/v1/specialties' -UseBasicParsing -TimeoutSec 2
        $frontend = Invoke-WebRequest -Uri 'http://127.0.0.1:5173' -UseBasicParsing -TimeoutSec 2
        if ($backend.StatusCode -eq 200 -and $frontend.StatusCode -eq 200) { $ready = $true; break }
    } catch { Start-Sleep -Seconds 1 }
}
if (-not $ready) { throw "No se pudieron iniciar los servicios. Revisa la configuracion de MySQL y los registros en $logRoot" }

Write-Output "MediTurno listo: $previewUrl"
Write-Output 'Accede con una cuenta administradora existente. Se aplican las migraciones normales de Flyway.'
if (-not $NoBrowser) { Start-Process $previewUrl }
