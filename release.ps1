param(
    [ValidateSet("patch", "minor", "major")]
    [string]$BumpType = "patch",
    [switch]$CleanCache,
    [switch]$SkipPortable
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=== Starting release ($BumpType) ===" -ForegroundColor Cyan

# --- Шаг 0: Очистка ---
Write-Host "[CLEAN] Очищаем папку dist..." -ForegroundColor Yellow
if (Test-Path ".\dist") {
    Remove-Item -Path ".\dist\*" -Recurse -Force -ErrorAction SilentlyContinue
}

# --- Шаг 1/3: Версия и тег ---
Write-Host "[1/3] Bumping version and pushing tag..." -ForegroundColor Yellow

# Обновляем версию
npm version $BumpType --no-git-tag-version
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] npm version failed" -ForegroundColor Red
    exit 1
}

# Получаем новую версию из package.json
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version

# Коммитим изменения
git add .
git commit -m "chore: release v$version"
# Игнорируем ошибку, если коммитить нечего
if ($LASTEXITCODE -ne 0) {
    Write-Host "[WARN] git commit returned non-zero. Continuing..." -ForegroundColor Yellow
}

# Создаем тег
git tag "v$version"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to create tag v$version" -ForegroundColor Red
    exit 1
}

# Пушим коммит и тег
Write-Host "Pushing commit..."
git push origin HEAD
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to push commit" -ForegroundColor Red
    exit 1
}

Write-Host "Pushing tag v$version..."
git push origin "v$version"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to push tag v$version" -ForegroundColor Red
    exit 1
}

Write-Host "[OK] Version: v$version, tag pushed" -ForegroundColor Green

# --- Шаг 2/3: Сборка ---
Write-Host ""
Write-Host "[2/3] Building Windows app..." -ForegroundColor Yellow

# [FIX] Указываем зеркала для обхода таймаутов при скачивании с GitHub
Write-Host "[MIRROR] Setting npmmirror for Electron and electron-builder binaries..." -ForegroundColor Gray
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"

# Кэш winCodeSign по умолчанию не удаляем: повторная загрузка инструментов
# подписи заметно замедляла каждый релиз. При проблемах используйте -CleanCache.
$cachePath = "$env:LOCALAPPDATA\electron-builder\Cache\winCodeSign"
if ($CleanCache -and (Test-Path $cachePath)) {
    Write-Host "[CACHE] Cleaning winCodeSign cache..." -ForegroundColor Gray
    Remove-Item -Recurse -Force $cachePath -ErrorAction SilentlyContinue
}

$buildStartedAt = Get-Date
npm run build:win
$buildSeconds = [math]::Round(((Get-Date) - $buildStartedAt).TotalSeconds, 1)
Write-Host "[TIME] Build took $buildSeconds s" -ForegroundColor Gray
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Build failed (npm run build:win)" -ForegroundColor Red
    exit 1
}

# Ищем собранные файлы: установщик, portable и blockmap для автообновления
$setupFile = Get-ChildItem -Path ".\dist" -Filter "AB-Runner-Setup-*.exe" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
$portableFile = Get-ChildItem -Path ".\dist" -Filter "AB-Runner-Portable-*.exe" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

$blockmapFile = Get-ChildItem -Path ".\dist" -Filter "$($setupFile.Name).blockmap" -ErrorAction SilentlyContinue |
    Select-Object -First 1

if (-not $setupFile) {
    Write-Host "[ERROR] Setup .exe not found in dist/" -ForegroundColor Red
    exit 1
}

$sizeMB = [math]::Round($setupFile.Length / 1MB, 2)
Write-Host "[OK] Installer: $($setupFile.Name) ($sizeMB MB)" -ForegroundColor Green
if ($portableFile) {
    $portableSizeMB = [math]::Round($portableFile.Length / 1MB, 2)
    Write-Host "[OK] Portable:  $($portableFile.Name) ($portableSizeMB MB)" -ForegroundColor Green
}

# Winget manifests (не публикуются автоматически, но генерируются рядом с dist)
Write-Host "[WINGET] Generating manifests..." -ForegroundColor Gray
npm run winget:generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "[WARN] Winget manifest generation failed" -ForegroundColor Yellow
}

# --- Проверка GitHub CLI ---
$hasGh = Get-Command gh -ErrorAction SilentlyContinue
if (-not $hasGh) {
    Write-Host ""
    Write-Host "[WARN] GitHub CLI (gh) not installed!" -ForegroundColor Yellow
    Write-Host "       Install: winget install GitHub.cli" -ForegroundColor Gray
    Write-Host ""
    Write-Host "[FILE] Ready for manual upload:" -ForegroundColor Cyan
    Write-Host "       $($setupFile.FullName)" -ForegroundColor White
    if ($portableFile) {
        Write-Host "       $($portableFile.FullName)" -ForegroundColor White
    }
    if ($blockmapFile) {
        Write-Host "       $($blockmapFile.FullName)" -ForegroundColor White
    }
    Write-Host ""
    Write-Host "       Upload at: https://github.com/DIGSON-2/ab-runner/releases/new" -ForegroundColor Gray
    exit 0
}

# --- Шаг 3/3: Релиз ---
Write-Host ""
Write-Host "[3/3] Creating GitHub release..." -ForegroundColor Yellow

$ghExe = (Get-Command gh).Source

function Get-RemoteRelease {
    param([string]$Tag)
    try {
        $raw = & $ghExe api "repos/{owner}/{repo}/releases?per_page=100" 2>$null
        if ($LASTEXITCODE -ne 0 -or -not $raw) { return $null }
        return (($raw | ConvertFrom-Json) | Where-Object { $_.tag_name -eq $Tag } | Select-Object -First 1)
    } catch {
        return $null
    }
}

function Get-RemoteReleaseAssets {
    param([string]$Tag)
    $release = Get-RemoteRelease -Tag $Tag
    if ($release -and $release.assets) { return @($release.assets) }
    return @()
}

function Wait-ReleaseReady {
    param([string]$Tag, [int]$Attempts = 15)
    for ($i = 1; $i -le $Attempts; $i++) {
        if (Get-RemoteRelease -Tag $Tag) { return $true }
        Start-Sleep -Seconds 2
    }
    return $false
}

function Start-GhAssetUpload {
    param([string]$Tag, $Asset)
    $safe = ($Asset.Name -replace '[^A-Za-z0-9_.-]', '_')
    $logBase = Join-Path $env:TEMP ("ab-runner-upload-{0}-{1}" -f $safe, [guid]::NewGuid().ToString('N'))
    $outPath = "$logBase.out"
    $errPath = "$logBase.err"
    $arguments = @('release', 'upload', $Tag, ('"' + $Asset.Path + '"'), '--clobber')
    $process = Start-Process -FilePath $ghExe -ArgumentList $arguments -RedirectStandardOutput $outPath -RedirectStandardError $errPath -WindowStyle Hidden -PassThru
    return [pscustomobject]@{ Process = $process; Asset = $Asset; Out = $outPath; Err = $errPath }
}

function Show-UploadLogs {
    param($Upload)
    foreach ($file in @($Upload.Out, $Upload.Err)) {
        if (Test-Path -LiteralPath $file) {
            $lines = Get-Content -LiteralPath $file -ErrorAction SilentlyContinue | Select-Object -Last 6
            if ($lines) {
                Write-Host ("  " + ($lines -join [Environment]::NewLine)) -ForegroundColor DarkGray
            }
        }
    }
}

function Test-RemoteAsset {
    param([string]$Tag, $Asset)
    $remote = Get-RemoteReleaseAssets -Tag $Tag | Where-Object { $_.name -eq $Asset.Name } | Select-Object -First 1
    if (-not $remote) { return $false }
    if ($remote.digest) {
        $remoteHash = ($remote.digest -replace '^sha256:', '').ToLower()
        return ($remoteHash -eq $Asset.Sha256)
    }
    # fallback для старых ответов API, где digest ещё не отдаётся
    try {
        return ([int64]$remote.size -eq (Get-Item -LiteralPath $Asset.Path).Length)
    } catch {
        return $false
    }
}

$uploadAssets = @()
$uploadAssets += [pscustomobject]@{
    Path = $setupFile.FullName
    Name = $setupFile.Name
    Sha256 = (Get-FileHash -LiteralPath $setupFile.FullName -Algorithm SHA256).Hash.ToLower()
}
if ($portableFile -and -not $SkipPortable) {
    $uploadAssets += [pscustomobject]@{
        Path = $portableFile.FullName
        Name = $portableFile.Name
        Sha256 = (Get-FileHash -LiteralPath $portableFile.FullName -Algorithm SHA256).Hash.ToLower()
    }
}
if ($blockmapFile) {
    $uploadAssets += [pscustomobject]@{
        Path = $blockmapFile.FullName
        Name = $blockmapFile.Name
        Sha256 = (Get-FileHash -LiteralPath $blockmapFile.FullName -Algorithm SHA256).Hash.ToLower()
    }
}
$latestYml = Get-ChildItem -Path ".\dist" -Filter "latest.yml" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($latestYml) {
    $uploadAssets += [pscustomobject]@{
        Path = $latestYml.FullName
        Name = $latestYml.Name
        Sha256 = (Get-FileHash -LiteralPath $latestYml.FullName -Algorithm SHA256).Hash.ToLower()
    }
}
else {
    Write-Host "[WARN] latest.yml not found! Auto-updates won't work." -ForegroundColor Yellow
}

gh release create "v$version" --title "AB Runner v$version" --generate-notes --latest=false
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to create release" -ForegroundColor Red
    exit 1
}
if (-not (Wait-ReleaseReady -Tag "v$version")) {
    Write-Host "[ERROR] Release is not visible via GitHub API" -ForegroundColor Red
    exit 1
}

# Загружаем все assets параллельно. GitHub принимает независимые asset-upload
# запросы одновременно; последовательные 109-мегабайтные загрузки занимали
# в несколько раз больше времени. После загрузки скрипт проверяет SHA256 каждого asset.
Write-Host "[UPLOAD] Starting parallel upload of $($uploadAssets.Count) assets..." -ForegroundColor Cyan
$uploads = @()
foreach ($asset in $uploadAssets) {
    $sizeLabel = [math]::Round((Get-Item -LiteralPath $asset.Path).Length / 1MB, 2)
    Write-Host "[UPLOAD] $($asset.Name) ($sizeLabel MB)..." -ForegroundColor Cyan
    $uploads += Start-GhAssetUpload -Tag "v$version" -Asset $asset
}
foreach ($upload in $uploads) {
    $upload.Process.WaitForExit()
    $exitCode = $null
    try {
        $upload.Process.Refresh()
        $exitCode = $upload.Process.ExitCode
    } catch {
        # Process may already be disposed; SHA256 verification below is authoritative.
    }
    if ($null -ne $exitCode -and $exitCode -ne 0) {
        Write-Host "[WARN] initial upload failed: $($upload.Asset.Name)" -ForegroundColor Yellow
        Show-UploadLogs -Upload $upload
    }
}

$maxAttempts = 3
$verified = $false
for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    $failed = @()
    foreach ($asset in $uploadAssets) {
        if (-not (Test-RemoteAsset -Tag "v$version" -Asset $asset)) {
            $failed += $asset
        }
    }
    if ($failed.Count -eq 0) {
        $verified = $true
        break
    }
    Write-Host "[VERIFY] Attempt $attempt/$maxAttempts failed for: $($failed.Name -join ', ')" -ForegroundColor Yellow
    if ($attempt -eq $maxAttempts) { break }
    foreach ($asset in $failed) {
        Write-Host "[RETRY] $($asset.Name)..." -ForegroundColor Cyan
        & $ghExe release upload "v$version" $asset.Path --clobber
        if ($LASTEXITCODE -ne 0) {
            Write-Host "[WARN] retry failed for $($asset.Name)" -ForegroundColor Yellow
        }
    }
    Start-Sleep -Seconds 2
}

if (-not $verified) {
    Write-Host "[ERROR] Assets are missing or SHA256 does not match after retries." -ForegroundColor Red
    Write-Host "        Release is already published; re-upload the asset manually:" -ForegroundColor Yellow
    Write-Host "        gh release upload v$version <file> --clobber" -ForegroundColor Gray
    Write-Host "        gh release edit v$version --latest" -ForegroundColor Gray
    exit 1
}

Write-Host "[RELEASE] All assets verified; marking v$version as latest..." -ForegroundColor Cyan
gh release edit "v$version" --latest
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to mark release as latest." -ForegroundColor Red
    exit 1
}

$uploadLogs = @($uploads | ForEach-Object { $_.Out; $_.Err })
$uploadLogs | ForEach-Object { if ($_ -and (Test-Path -LiteralPath $_)) { Remove-Item -LiteralPath $_ -Force -ErrorAction SilentlyContinue } }

Write-Host "[DONE] Release v$version published!" -ForegroundColor Green
Write-Host "       https://github.com/DIGSON-2/ab-runner/releases/tag/v$version" -ForegroundColor Cyan