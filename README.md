<div align="center">

# 🕵️ js-recon-toolkit

**Find sinks, sources, endpoints and URLs from inside the running app.**
Four small JavaScript helpers for bug bounty hunters and pentesters.

![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Frida](https://img.shields.io/badge/Frida-Android%20hook-EF6456?style=for-the-badge)
![Browser](https://img.shields.io/badge/Browser-console%20%26%20bookmarklet-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)

<br>

<!-- Replace with a screenshot of the tools -->
<img src="assets/screenshot.png" alt="ReconSnippets screenshot" width="760">

[How it works](#-how-it-works) · [Features](#-features) · [Usage](#-usage) · [Categories](#-categories) · [Customize](#-customize) · [Responsible use](#%EF%B8%8F-responsible-use)

</div>

---

## 💡 What is it?

Reading minified bundles and watching traffic by hand is slow. These scripts pull out the interesting parts for you, both on web pages and in Android apps.

| File | Runs in | What it does |
|---|---|---|
| `SinkFinder.js` | Browser console | Searches HTML and scripts for DOM sinks |
| `sourceScan.js` | Browser console | Searches HTML and scripts for user-controllable sources |
| `webURLExtractor.js` | Bookmarklet | Collects static paths and live requests from a page |
| `mobileURLExtractor.js` | Frida | Extracts URLs from strings built by an Android app |

> 💡 The sink and source scanners only match patterns. They don't trace data flow or confirm a vulnerability.

---

## ⚙️ How it works

```mermaid
flowchart LR
    A[🎯 Target] --> B[🌐 Web page]
    A --> C[📱 Android app]
    B --> D[🔎 Scan sinks and sources]
    B --> E[🔗 Collect endpoints]
    C --> F[🪝 Hook string building]
    D --> G[📋 Review results]
    E --> G
    F --> G
```

## ✨ Features

| | |
|---|---|
| 🎯 **Sink scan** | Covers HTML and JS execution, navigation, jQuery, frameworks, Prototype Pollution and more. |
| 🚰 **Source scan** | Groups sources as Critical, High, Medium and Low. |
| 🎚️ **Two scan modes** | `strict` is the default. `full` adds more patterns. |
| 📜 **External scripts** | The scanners also fetch and search loaded `script[src]` files. |
| 📡 **Live hooks** | Records `fetch`, XHR, `sendBeacon`, WebSocket, EventSource, `window.open` and history calls. |
| 🧩 **DOM watching** | Catches new `src`, `href` and `action` values added to the page. |
| 📱 **Android URLs** | Prints each unique `http`, `https`, `ws`, `wss` and `ftp` URL once. |
| 💾 **Export** | Download scan results as JSON, or endpoints as a text file. |

---

## 🚀 Usage

### 🎯 SinkFinder.js

1. Open the target page and its DevTools console
2. Paste the content of `SinkFinder.js`
3. Run a scan

```js
await sinkScan()                              // strict mode, all categories
await sinkScan('full')                        // more patterns
await sinkScan('strict', 'jQuery')            // one category
await sinkScan('full', ['Attribute', 'Framework'])
copy(window.__sinkFindings)                   // copy results
downloadFindings()                            // save as JSON
downloadFindings('target.json')               // custom file name
```

The default file name is `sink-scan-<hostname>-<timestamp>.json`.

### 🚰 sourceScan.js

1. Paste the content of `sourceScan.js` into the console
2. Run a scan

```js
await sourceScan()                            // Critical and High
await sourceScan('full')                      // all four levels
await sourceScan('full', ['Medium', 'Low'])
copy(window.__sourceFindings)                 // copy results
downloadSourceFindings()                      // save as JSON
```

The default file name is `source-scan-<hostname>-<timestamp>.json`.

> 💡 `Medium` and `Low` only exist in `full` mode.

> 💡 Both scanners keep one result per unique match, category and source. External scripts that fail because of CORS or network errors are skipped silently. Inline script matches can show up twice, under `HTML` and under `inline-script-N`.

### 🔗 webURLExtractor.js

1. Create a new browser bookmark
2. Paste the whole file, including `javascript:`, into the URL field
3. Open the target page and click the bookmark
4. Use the app. A panel appears after about 3 seconds and refreshes every 2 seconds

| Panel part | Content |
|---|---|
| **STATIC** | Quoted paths starting with `/`, found in HTML and scripts |
| **DYNAMIC** | Requests and URLs seen by the hooks and resource timing |
| **Copy** | Copies the results |
| **Download** | Saves `endpoints.txt` |
| **Hide** | Hides the panel. Click the bookmark again to show it |

### 📱 mobileURLExtractor.js

You need Frida set up for your Android device or emulator.

```bash
frida -U -f <package.name> -l mobileURLExtractor.js
```

The script hooks `toString()` on `StringBuffer` and `StringBuilder`. Matches are printed with a `[URL]` prefix.

> 💡 All strings are logged by default, so the output is noisy and may contain sensitive data. Set `LOG_ALL = false` to print only URLs.

---

## 🗂️ Categories

### Sinks

| Category | Examples in `strict` | Added in `full` |
|---|---|---|
| HTML Execution | `innerHTML`, `document.write`, `srcdoc` | |
| JS Execution | `eval`, string `setTimeout`, `import()` | |
| Navigation / URL | `location.href =`, `window.open` | `history.pushState`, `history.replaceState` |
| Attribute | `setAttribute` with risky names | Any `setAttribute`, `style.cssText` |
| jQuery | `.html()`, `.append()`, `$.globalEval` | `.attr()`, `.load()`, `$.ajax` |
| Framework | `dangerouslySetInnerHTML`, `v-html` | `$eval`, `$watch`, `{{ }}` |
| Network / Storage | `postMessage`, `fetch`, `WebSocket` | `document.cookie =`, `localStorage.setItem` |
| Prototype Pollution | `Object.assign`, `__proto__`, `merge` | `JSON.parse` |

### Sources

| Level | Mode | Examples |
|---|:---:|---|
| Critical | `strict`, `full` | `location.hash`, `location.search`, `document.URL`, `URLSearchParams` |
| High | `strict`, `full` | `document.referrer`, `window.name`, `event.data` |
| Medium | `full` | `localStorage.getItem`, `document.cookie`, `history.state` |
| Low | `full` | `navigator.userAgent`, `document.title`, `indexedDB` |

---

## 🛠️ Customize

- **Sink patterns:** edit `BASE_SINK_PATTERNS` and `FULL_EXTRA` in `SinkFinder.js`
- **Source patterns:** edit `BASE_SOURCE_PATTERNS` in `sourceScan.js`
- **Endpoint regex:** edit `regex` in `webURLExtractor.js`
- **Log every string:** toggle `LOG_ALL` in `mobileURLExtractor.js`
- **Hook StringBuilder:** toggle `HOOK_BUILDER`, on by default

---

## ⚖️ Responsible use

These scripts are for authorized security research and bug bounty work. Only test targets that are **in scope** or that you have permission to test.

<div align="center">
<sub>Built for hunters who follow the data from source to sink. 🕵️</sub>
</div>
