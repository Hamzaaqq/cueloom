$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$out = Join-Path $PWD 'build/windows'
if (Test-Path $out) { throw 'Please choose a clean checkout without build/windows.' }
if (!(Test-Path 'web/vendor/transformers.min.js')) {
    python scripts/runtime.py
    if ($LASTEXITCODE -ne 0) { throw 'Runtime staging failed.' }
}
& "$PSScriptRoot/icon.ps1"
dotnet build windows/CueLoom.csproj -c Release -o $out
if ($LASTEXITCODE -ne 0) { throw 'Windows build failed.' }
$web = New-Item -ItemType Directory -Path (Join-Path $out 'web')
foreach ($asset in 'index.html','atlas.svg','studio.css','core.js','studio.js','languages.js','ai.js','engine.js','vendor') {
    Copy-Item "web/$asset" -Destination $web -Recurse
}
Copy-Item 'LICENSE' -Destination $out
Copy-Item 'windows/README.txt' -Destination $out
$pkg = Join-Path $HOME '.nuget/packages/microsoft.web.webview2/1.0.3537.50'
Get-ChildItem -Path $pkg -File | Where-Object { $_.Name -match 'LICENSE|NOTICE' } | ForEach-Object {
    Copy-Item $_.FullName (Join-Path $out "WebView2-$($_.Name)")
}
Get-ChildItem $out -File -Filter '*.pdb' | Remove-Item
$process = Start-Process -FilePath "$out/CueLoom.exe" -WorkingDirectory $out -ArgumentList '--smoke-test' -PassThru
if (!$process.WaitForExit(225000)) {
    $process.Kill()
    throw 'WebView2 startup test timed out.'
}
if ($process.ExitCode -ne 0) {
    if (Test-Path "$out/smoke-test-error.txt") { Get-Content "$out/smoke-test-error.txt" }
    throw "WebView2 startup test failed ($($process.ExitCode))."
}
Write-Host 'Windows app opened, displayed six cues and loaded the AI controls.'
if ($env:CUELOOM_TEST_MODEL -eq '1') { Write-Host 'Translated six sample cues in Windows WebView2.' }
Compress-Archive -Path "$out/*" -DestinationPath 'build/CueLoom-Windows-x64.zip' -CompressionLevel Optimal
Get-FileHash 'build/CueLoom-Windows-x64.zip' -Algorithm SHA256
