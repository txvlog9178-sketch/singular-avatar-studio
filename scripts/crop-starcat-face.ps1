$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$srcPath = 'f:\Live2d\avatars\singular-starcat\assets\03_body_full.png'
$outPath = 'C:\Users\rqh24\.gemini\antigravity\brain\f5fdd3e2-0ec2-4dfe-8332-27e4b87d1ac4\scratch\starcat_face_ref.png'
$dir = Split-Path -Parent $outPath
New-Item -ItemType Directory -Force -Path $dir | Out-Null

$src = New-Object System.Drawing.Bitmap($srcPath)
$out = New-Object System.Drawing.Bitmap(512, 512, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($out)
$g.Clear([System.Drawing.Color]::FromArgb(255, 255, 249, 247))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, 512, 512)), (New-Object System.Drawing.Rectangle(348, 120, 512, 512)), [System.Drawing.GraphicsUnit]::Pixel)
$out.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $out.Dispose(); $src.Dispose()
Write-Output "Exported $outPath"
