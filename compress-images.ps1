# ============================================================
# COMPRESS-IMAGES.ps1
# Script untuk compress gambar PNG di folder misc
# Membutuhkan ImageMagick atau GraphicsMagick
# ============================================================

Write-Host "🖼️  Image Compression Script" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Check if ImageMagick installed
$magickInstalled = Get-Command magick -ErrorAction SilentlyContinue
$convertInstalled = Get-Command convert -ErrorAction SilentlyContinue

if (-not $magickInstalled -and -not $convertInstalled) {
    Write-Host "⚠️  ImageMagick tidak terinstall!" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Download dari: https://imagemagick.org/script/download.php" -ForegroundColor White
    Write-Host "Atau gunakan online tool: https://tinypng.com" -ForegroundColor White
    Write-Host ""
    Write-Host "Alternatif lain:" -ForegroundColor White
    Write-Host "1. TinyPNG: https://tinypng.com/ (batch upload)" -ForegroundColor Gray
    Write-Host "2. Squoosh: https://squoosh.app/ (Google's tool)" -ForegroundColor Gray
    Write-Host "3. Cloudinary: https://cloudinary.com/ (auto-optimize)" -ForegroundColor Gray
    exit
}

Write-Host "✅ ImageMagick terdeteksi!" -ForegroundColor Green
Write-Host ""

# Backup folder
$backupFolder = "misc_backup_" + (Get-Date -Format "yyyyMMdd_HHmmss")
Write-Host "📁 Membuat backup di folder: $backupFolder" -ForegroundColor Yellow
Copy-Item -Path "misc" -Destination $backupFolder -Recurse
Write-Host "✅ Backup selesai!" -ForegroundColor Green
Write-Host ""

# Get all PNG files
$pngFiles = Get-ChildItem -Path "misc" -Filter "*.png" -Recurse
$totalFiles = $pngFiles.Count
$currentFile = 0

Write-Host "🔄 Memproses $totalFiles file PNG..." -ForegroundColor Cyan
Write-Host ""

$totalSizeBefore = 0
$totalSizeAfter = 0

foreach ($file in $pngFiles) {
    $currentFile++
    $sizeBefore = $file.Length
    $totalSizeBefore += $sizeBefore
    
    $percentComplete = [math]::Round(($currentFile / $totalFiles) * 100)
    Write-Progress -Activity "Compressing Images" -Status "$currentFile/$totalFiles - $($file.Name)" -PercentComplete $percentComplete
    
    # Compress dengan quality 85%, max width 800px
    $tempFile = $file.FullName + ".tmp"
    
    if ($magickInstalled) {
        & magick $file.FullName -quality 85 -resize "800x>" $tempFile 2>$null
    } else {
        & convert $file.FullName -quality 85 -resize "800x>" $tempFile 2>$null
    }
    
    if (Test-Path $tempFile) {
        $sizeAfter = (Get-Item $tempFile).Length
        $totalSizeAfter += $sizeAfter
        
        # Replace original hanya jika lebih kecil
        if ($sizeAfter -lt $sizeBefore) {
            Move-Item -Path $tempFile -Destination $file.FullName -Force
            $saved = $sizeBefore - $sizeAfter
            $savedPercent = [math]::Round(($saved / $sizeBefore) * 100)
            Write-Host "  ✓ $($file.Name): $([math]::Round($sizeBefore/1KB))KB → $([math]::Round($sizeAfter/1KB))KB (saved $savedPercent%)" -ForegroundColor Green
        } else {
            Remove-Item $tempFile -Force
            Write-Host "  → $($file.Name): sudah optimal" -ForegroundColor Gray
        }
    }
}

Write-Progress -Activity "Compressing Images" -Completed

Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "✅ SELESAI!" -ForegroundColor Green
Write-Host ""
Write-Host "📊 Statistik:" -ForegroundColor Cyan
Write-Host "  Total files: $totalFiles" -ForegroundColor White
Write-Host "  Size before: $([math]::Round($totalSizeBefore/1MB, 2)) MB" -ForegroundColor White
Write-Host "  Size after:  $([math]::Round($totalSizeAfter/1MB, 2)) MB" -ForegroundColor White
Write-Host "  Total saved: $([math]::Round(($totalSizeBefore - $totalSizeAfter)/1MB, 2)) MB ($([math]::Round((($totalSizeBefore - $totalSizeAfter) / $totalSizeBefore) * 100))%)" -ForegroundColor Green
Write-Host ""
Write-Host "💾 Backup disimpan di: $backupFolder" -ForegroundColor Yellow
Write-Host ""
