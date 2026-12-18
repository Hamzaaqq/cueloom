# CueLoom for Windows

1. Download **[CueLoom-Windows-x64.zip](https://github.com/Hamzaaqq/cueloom/releases/download/v0.2.0/CueLoom-Windows-x64.zip)** and [SHA256SUMS.txt](https://github.com/Hamzaaqq/cueloom/releases/download/v0.2.0/SHA256SUMS.txt) from the same release.
2. In PowerShell, run `Get-FileHash .\CueLoom-Windows-x64.zip -Algorithm SHA256` in the download folder. Compare the hash with the ZIP entry in the checksum file. Stop if they differ.
3. Use **Extract All** and open **CueLoom.exe** inside the extracted folder. Keep the adjacent files together. This community build is unsigned. If your device requires signed apps, use the [web editor](https://hamzaaqq.github.io/cueloom/) instead.
4. Open a subtitle file or use **Open media** and [draft captions](ai.md). Export before closing.

The app targets 64-bit Windows 10 and 11 with .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). It opens the editor in a local WebView2 window. It does not run a listening server. The browser profile and cached models live in `%LOCALAPPDATA%\CueLoom\WebView`. To remove the app, close it and delete the extracted folder. Remove that profile separately if you also want to clear its cache. Keep your exported files.

## Build from source

On Windows x64, install a recent .NET SDK, the .NET Framework 4.8 targeting pack, Python 3.10+, PowerShell 7 and WebView2 Runtime. In a clean checkout run `pwsh -File windows/build.ps1`. The script stages browser dependencies, builds the executable, runs a startup test in a separate profile and writes `build/CueLoom-Windows-x64.zip`. Build in an interactive Windows session with access to NuGet and the runtime sources.
