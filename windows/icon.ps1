# Draw the same frame and two lines as the editor logo.
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::new(64,64)
$g = [System.Drawing.Graphics]::FromImage($img)
$g.Clear([System.Drawing.ColorTranslator]::FromHtml('#163e37'))
$pen = [System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml('#dcf77b'),4)
foreach ($i in 1,-1) {
    foreach ($j in 1,-1) {
        $g.DrawLine($pen,32+19*$i,32+18*$j,32+6*$i,32+18*$j)
        $g.DrawLine($pen,32+19*$i,32+18*$j,32+19*$i,32+6*$j)
    }
}
$pen.Color = [System.Drawing.Color]::White
$g.DrawLine($pen,22,29,42,29)
$g.DrawLine($pen,22,36,36,36)
$icon = [System.Drawing.Icon]::FromHandle($img.GetHicon())
$stream = [System.IO.File]::Create((Join-Path $PSScriptRoot 'app.ico'))
try { $icon.Save($stream) }
finally { $stream.Dispose(); $icon.Dispose(); $g.Dispose(); $pen.Dispose(); $img.Dispose() }
