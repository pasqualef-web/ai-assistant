# Third-party notices

The source code in this repository contains no third-party code and has no npm dependencies.

Both builds of SBK Assistant download the components below:

- The Mac app build (`mac/costruisci.sh` and `mac/sbk-incluso.sh`) puts Node.js and, in the Apple Silicon build only,
  Python, Python packages and SBK inside `Assistente AI.app`. Its license information was read on 15 December 2026.
- The Windows installer build (`windows/costruisci.ps1`) puts Node.js and three libraries from the Microsoft WebView2
  SDK inside `Assistente-AI-Setup-<version>.exe`. Its license information was read on 16 December 2026.

Versions and checksums are pinned in those scripts. The license information here was read from the pinned files
themselves (checksums verified) and from the official sources linked below.

When you change a pinned version, update this file.

## Where the full license texts are

Both apps carry this project's license and this file in their kit folder: `Contents/Resources/kit/LICENSE` and
`Contents/Resources/kit/THIRD_PARTY_NOTICES.md` in the Mac app, `kit\LICENSE` and `kit\THIRD_PARTY_NOTICES.md` in the
Windows installation folder.

In the Mac app, the full license texts travel inside the app, next to each component:

| Component | Full license text inside the app |
|---|---|
| Node.js | `Contents/Resources/Node-LICENSE.txt` |
| Python (CPython) | `…/python/lib/python3.12/LICENSE.txt` |
| Python packages | each package's `*.dist-info/` folder in `…/python/lib/python3.12/site-packages/` (except pyarrow, see below) |
| SBK | `…/sbk/LICENSE` |

The only exception is pyarrow: its wheel ships no license file. Its NOTICE file is reproduced below, and its license is
[Apache-2.0](https://github.com/apache/arrow/blob/apache-arrow-23.0.0/LICENSE.txt).

On Windows, the installer puts them in the installation folder, `%LOCALAPPDATA%\Programs\Assistente AI`:

| Component | Full license text in the installation folder |
|---|---|
| Node.js | `node\LICENSE.txt` |
| Microsoft WebView2 SDK | `WebView2-LICENSE.txt` |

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

## Python (Apple Silicon build only)

- CPython 3.12.15 from [python-build-standalone](https://github.com/astral-sh/python-build-standalone), release
  20261013, archive `cpython-3.12.15+20261013-aarch64-apple-darwin-install_only_stripped.tar.gz`
- CPython license: Python Software Foundation License Version 2 (PSF-2.0). Copyright (c) 2001-2023 Python Software
  Foundation; All Rights Reserved. Full text and history: `python/lib/python3.12/LICENSE.txt` in the archive.
- python-build-standalone itself (the build scripts, not shipped) is under MPL-2.0.
- Libraries built into this Python. The licenses are the ones python-build-standalone records for each library
  (`pythonbuild/downloads.json` at tag 20261013), and the versions were checked on the archive:

  | Library | Version | License |
  |---|---|---|
  | OpenSSL | 3.5.9 | Apache-2.0 |
  | SQLite | 3.53.1 | public domain |
  | expat | 2.9.0 | MIT |
  | libffi | 3.8.0 | MIT |
  | mpdecimal | 4.0.0 | BSD-2-Clause |
  | bzip2 | 1.0.8 | bzip2-1.0.6 |
  | xz (liblzma) | 5.8.4 | 0BSD |
  | libuuid | 1.0.3 | BSD-3-Clause |
  | Tcl/Tk, with the itcl and thread packages that come with Tcl | 9.0.4 | TCL |

  zlib, libedit and ncurses are not bundled: this Python uses the ones that come with macOS.
- pip 26.2.1 comes with this Python and stays in the app: MIT, Copyright (c) 2008-present The pip developers. Its
  vendored libraries are listed, with their licenses, in `pip-26.2.1.dist-info/licenses/`.

## Python packages (Apple Silicon build only)

From PyPI, pinned with hashes in `mac/sbk-requisiti.txt`. The license is the one declared in each wheel's metadata, and
the copyright is from the license file inside the wheel.

| Package | Version | License | Copyright |
|---|---|---|---|
| [numpy](https://numpy.org) | 2.4.2 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 | NumPy Developers |
| [pandas](https://pandas.pydata.org) | 3.0.0 | BSD-3-Clause | AQR Capital Management, LLC, Lambda Foundry, Inc. and PyData Development Team; open source contributors |
| [pyarrow](https://arrow.apache.org) | 23.0.0 | Apache-2.0 | The Apache Software Foundation (NOTICE below) |
| [python-dateutil](https://github.com/dateutil/dateutil) | 2.9.0.post0 | Apache-2.0 AND BSD-3-Clause (Apache-2.0 for contributions after 2017-12-01, BSD-3-Clause for older code) | Paul Ganssle, dateutil contributors, Gustavo Niemeyer and others |
| [six](https://github.com/benjaminp/six) | 1.17.0 | MIT | Benjamin Peterson |
| [tzdata](https://github.com/python/tzdata) | 2025.3 | Apache-2.0 | Paul Ganssle (Google) |
| [python-dotenv](https://github.com/theskumar/python-dotenv) | 1.2.1 | BSD-3-Clause | Saurabh Kumar (python-dotenv), Ted Tieken (django-dotenv-rw), Jacob Kaplan-Moss (django-dotenv) |
| [RapidFuzz](https://github.com/rapidfuzz/RapidFuzz) | 3.14.3 | MIT | Max Bachmann; Adam Cohen |
| [jellyfish](https://jellyfish.jpt.sh/) | 1.2.1 | MIT | James Turk |
| [NetworkX](https://networkx.org) | 3.6.1 | BSD-3-Clause | NetworkX Developers |
| [SciPy](https://scipy.org) | 1.17.0 | BSD-3-Clause | Enthought, Inc.; SciPy Developers |

The macOS wheels of numpy and scipy also bundle these libraries, as their own license files say:

| Library | License |
|---|---|
| OpenBLAS | BSD-3-Clause |
| LAPACK (inside OpenBLAS) | BSD-3-Clause-Open-MPI |
| GCC runtime libraries (libgfortran, libgcc_s) | GPL-3.0-or-later WITH GCC-exception-3.1 |
| libquadmath | LGPL-2.1-or-later |

The full texts are in `numpy-2.4.2.dist-info/licenses/LICENSE.txt` and `scipy-1.17.0.dist-info/LICENSE.txt`.

## SBK (Apple Silicon build only)

- [SBK](https://github.com/BhblastedIT/sbk) (Super Brain Kernel) 0.1.0, commit
  `123877e27ba83ab9a87fe85e682b024a0d47325e`. It is a separate project. The app ships its `tools/` folder,
  `LICENSE`, `VERSION`, `README.md`, `pyproject.toml`, `uv.lock` and `sbk.config.example.json`.
- License: MIT.

```
MIT License

Copyright (c) 2026 salvatoresng

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Apache Arrow NOTICE (for pyarrow 23.0.0)

From <https://github.com/apache/arrow/blob/apache-arrow-23.0.0/NOTICE.txt>:

```
Apache Arrow
Copyright 2016-2024 The Apache Software Foundation

This product includes software developed at
The Apache Software Foundation (http://www.apache.org/).

This product includes software from the SFrame project (BSD, 3-clause).
* Copyright (C) 2015 Dato, Inc.
* Copyright (c) 2009 Carnegie Mellon University.

This product includes software from the Feather project (Apache 2.0)
https://github.com/wesm/feather

This product includes software from the DyND project (BSD 2-clause)
https://github.com/libdynd

This product includes software from the LLVM project
 * distributed under the University of Illinois Open Source

This product includes software from the mman-win32 project
 * Copyright https://code.google.com/p/mman-win32/
 * Licensed under the MIT License;

This product includes software from the LevelDB project
 * Copyright (c) 2011 The LevelDB Authors. All rights reserved.
 * Use of this source code is governed by a BSD-style license that can be
 * Moved from Kudu http://github.com/cloudera/kudu

This product includes software from the CMake project
 * Copyright 2001-2009 Kitware, Inc.
 * Copyright 2012-2014 Continuum Analytics, Inc.
 * All rights reserved.

This product includes software from https://github.com/matthew-brett/multibuild (BSD 2-clause)
 * Copyright (c) 2013-2016, Matt Terry and Matthew Brett; all rights reserved.

This product includes software from the Ibis project (Apache 2.0)
 * Copyright (c) 2015 Cloudera, Inc.
 * https://github.com/cloudera/ibis

This product includes software from Dremio (Apache 2.0)
  * Copyright (C) 2017-2018 Dremio Corporation
  * https://github.com/dremio/dremio-oss

This product includes software from Google Guava (Apache 2.0)
  * Copyright (C) 2007 The Guava Authors
  * https://github.com/google/guava

This product include software from CMake (BSD 3-Clause)
  * CMake - Cross Platform Makefile Generator
  * Copyright 2000-2019 Kitware, Inc. and Contributors

The web site includes files generated by Jekyll.

--------------------------------------------------------------------------------

This product includes code from Apache Kudu, which includes the following in
its NOTICE file:

  Apache Kudu
  Copyright 2016 The Apache Software Foundation

  This product includes software developed at
  The Apache Software Foundation (http://www.apache.org/).

  Portions of this software were developed at
  Cloudera, Inc (http://www.cloudera.com/).

--------------------------------------------------------------------------------

This product includes code from Apache ORC, which includes the following in
its NOTICE file:

  Apache ORC
  Copyright 2013-2019 The Apache Software Foundation

  This product includes software developed by The Apache Software
  Foundation (http://www.apache.org/).

  This product includes software developed by Hewlett-Packard:
  (c) Copyright [2014-2015] Hewlett-Packard Development Company, L.P
```
