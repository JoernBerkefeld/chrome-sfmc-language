# SFMC Language (Chrome extension)

Manifest V3 extension that runs on **Salesforce Marketing Cloud** UI hosts (`*.exacttarget.com`, `*.marketingcloud.com`). It injects a small **MAIN-world bridge** that reads text and caret position from CodeMirror surfaces (including `.gear-codemirror-editor` with CM6 `.cm-content` / `.cm-line` or CM5 `.CodeMirror-line`), then runs the same **`sfmc-language-lsp`** logic as the VS Code extension in the isolated content script.

## Features (v0.1)

- **Diagnostics** — floating panel (bottom-right) when AMPscript or SSJS markers are present.
- **Hover** — debounced tooltip (top-right) for identifiers under the caret.
- **Completions** — **Ctrl+Space** opens a list; choosing an item uses `document.execCommand('insertText')` (best-effort in CodeMirror).

Syntax **colors** inside Marketing Cloud’s editor are unchanged unless you integrate [`codemirror-sfmc`](../codemirror-sfmc) in an app you control; this package focuses on **language intelligence** overlays.

## Build

```bash
cd chrome-sfmc-language
npm ci
npm run build
```

Load **this folder** in Chrome → Extensions → Load unpacked (manifest references `dist/*.js`).

## Manual QA

1. Open Content Builder (or any MC screen with `.gear-codemirror-editor` HTML).
2. Confirm the diagnostics panel shows “No AMPscript/SSJS markers” for plain HTML, then add `%%=1=%%` and see validation update.
3. Hover a function name; use Ctrl+Space for completions.

## License

MIT — see [LICENSE](./LICENSE).
