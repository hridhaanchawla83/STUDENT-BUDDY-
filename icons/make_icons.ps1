Add-Type -AssemblyName System.Drawing

$baseDir = 'C:\Users\hridh\.gemini\antigravity\scratch\student-buddy\icons'
$sizes = @(16, 48, 128)

foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

    # Dark background
    $bgColor = [System.Drawing.Color]::FromArgb(255, 15, 10, 35)
    $g.Clear($bgColor)

    # Purple glow circle
    $glowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(50, 139, 92, 246))
    $glowSize = [int]($size * 0.8)
    $glowOff  = [int](($size - $glowSize) / 2)
    $g.FillEllipse($glowBrush, $glowOff, $glowOff, $glowSize, $glowSize)

    # Graduation cap diamond
    $capBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 139, 92, 246))
    $cx  = [int]($size / 2)
    $cy  = [int]($size * 0.42)
    $hw  = [int]($size * 0.35)
    $hh  = [int]($size * 0.15)

    $diamond = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new($cx, ($cy - $hh)),
        [System.Drawing.PointF]::new(($cx + $hw), $cy),
        [System.Drawing.PointF]::new($cx, ($cy + $hh)),
        [System.Drawing.PointF]::new(($cx - $hw), $cy)
    )
    $g.FillPolygon($capBrush, $diamond)

    # Stem
    $stemW   = [float]([Math]::Max(1.0, $size * 0.06))
    $stemPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 139, 92, 246), $stemW)
    $stemPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $stemPen.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round
    $stemY2 = [int]($cy + $hh + $size * 0.18)
    $g.DrawLine($stemPen, $cx, ($cy + $hh), $cx, $stemY2)

    # Tassel line
    $cyanPenW = [float]([Math]::Max(1.0, $size * 0.04))
    $cyanPen  = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 34, 211, 238), $cyanPenW)
    $cyanPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $cyanPen.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round
    $tx  = [int]($cx + $hw)
    $ty2 = [int]($cy + $size * 0.24)
    $g.DrawLine($cyanPen, $tx, $cy, $tx, $ty2)

    # Tassel ball
    $cyanBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 34, 211, 238))
    $br = [int]([Math]::Max(2, $size * 0.06))
    $g.FillEllipse($cyanBrush, ($tx - $br), $ty2, ($br * 2), ($br * 2))

    # Sparkle dots
    $sparkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(180, 167, 139, 250))
    $sr = [int]([Math]::Max(1, $size * 0.04))
    $g.FillEllipse($sparkBrush, [int]($size * 0.12), [int]($size * 0.18), ($sr * 2), ($sr * 2))
    $g.FillEllipse($sparkBrush, [int]($size * 0.76), [int]($size * 0.14), [int]($sr * 1.5), [int]($sr * 1.5))

    $outPath = Join-Path $baseDir "icon${size}.png"
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
    Write-Host "Created icon${size}.png at $outPath"
}

Write-Host "All icons created successfully!"
