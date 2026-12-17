# Third-party notices

The source code in this repository contains no third-party code and has no npm dependencies.

The two builds of AI Assistant by BH Blasted download the components below:

- The Mac app build (`mac/costruisci.sh`) puts Node.js inside `Assistente AI.app`. Its license information was read on
  15 December 2026.
- The Windows installer build (`windows/costruisci.ps1`) puts Node.js and three libraries from the Microsoft WebView2
  SDK inside `Assistente-AI-Setup-<version>.exe`. Its license information was read on 16 December 2026.

Versions and checksums are pinned in those scripts. The license information here was read from the pinned files
themselves (checksums verified) and from the official sources linked below.

When you change a pinned version, update this file.

## Where the full license texts are

Both apps carry this project's license and this file in their kit folder: `Contents/Resources/kit/LICENSE` and
`Contents/Resources/kit/THIRD_PARTY_NOTICES.md` in the Mac app, `kit\LICENSE` and `kit\THIRD_PARTY_NOTICES.md` in the
Windows installation folder, `%LOCALAPPDATA%\Programs\Assistente AI`.

The license texts of the other components travel with the apps too:

| Component | In the Mac app | In the Windows installation folder |
|---|---|---|
| Node.js | `Contents/Resources/Node-LICENSE.txt` | `node\LICENSE.txt` |
| Microsoft WebView2 SDK | not used | `WebView2-LICENSE.txt` |

The Windows installer itself is made with Inno Setup 6, see the
[Inno Setup License](https://jrsoftware.org/files/is/license.txt).

## Node.js

- Version: v26.14.0, from <https://nodejs.org/dist/v26.14.0/>. The Mac app ships the macOS arm64 or x64 binary. The
  Windows installer ships only `node.exe` and `LICENSE` from `node-v26.14.0-win-x64.zip` (npm, npx and the rest of the
  zip are left out).
- License: MIT. Copyright Node.js contributors. The binary also contains third-party components (V8, OpenSSL, ICU,
  libuv and others), each under its own license, all listed in Node's LICENSE file:
  <https://github.com/nodejs/node/blob/v26.14.0/LICENSE>

## Microsoft WebView2 SDK (Windows installer only)

- NuGet package [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4370.26)
  1.0.4370.26, from <https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4370.26/>. The installer ships
  three files from it, `lib/net462/Microsoft.Web.WebView2.Core.dll`, `lib/net462/Microsoft.Web.WebView2.WinForms.dll`
  and `runtimes/win-x64/native/WebView2Loader.dll`, plus the package's `LICENSE.txt`.
- License: the 3-clause BSD license in the package's `LICENSE.txt`. Copyright (C) Microsoft Corporation. All rights
  reserved.
- The package's `NOTICE.txt` lists two third-party components, Antlr3.Runtime and StringTemplate4 (BSD 3-Clause). They
  belong to the package's `tools/wv2winrt/` code generator, which is not shipped.
- The Microsoft Edge WebView2 Runtime is neither shipped nor downloaded: the app uses the one already installed on
  Windows. If it is missing, the app opens in Microsoft Edge in app mode instead, and if Edge is missing too, it asks
  the user to install the WebView2 Runtime from Microsoft.
