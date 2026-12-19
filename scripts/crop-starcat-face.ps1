param(
    [string]$SrcPath = (Join-Path (Split-Path -Parent $PSScriptRoot) 'avatars\singular-starcat\assets\03_body_full.png'),
    [string]$OutPath = (Join-Path (Split-Path -Parent $PSScriptRoot) 'scratch\starcat_face_ref.png')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$dir = Split-Path -Parent $OutPath
New-Item -ItemType Directory -Force -Path $dir | Out-Null

$src = New-Object System.Drawing.Bitmap($SrcPath)
$out = New-Object System.Drawing.Bitmap(512, 512, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($out)
$g.Clear([System.Drawing.Color]::FromArgb(255, 255, 249, 247))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, 512, 512)), (New-Object System.Drawing.Rectangle(348, 120, 512, 512)), [System.Drawing.GraphicsUnit]::Pixel)
$out.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $out.Dispose(); $src.Dispose()
Write-Output "Exported $OutPath"
