/**
 * Content script: bundles `sfmc-language-lsp` + `codemirror-sfmc/detect` for hover, diagnostics,
 * and Ctrl+Space completions on Marketing Cloud CodeMirror surfaces.
 */

import { detectTemplateLanguage, templateKindToLanguageId } from 'codemirror-sfmc/detect';
import { sfmcLanguageService, DEFAULT_SETTINGS } from 'sfmc-language-lsp';
import {
    DiagnosticSeverity,
    type Hover,
    type Position,
    type CompletionItem,
} from 'vscode-languageserver-types';

function offsetToPosition(text: string, offset: number): Position {
    const clamped = Math.max(0, Math.min(offset, text.length));
    const before = text.slice(0, clamped);
    const lines = before.split('\n');
    return {
        line: lines.length - 1,
        character: lines[lines.length - 1].length,
    };
}

const BRIDGE = 'sfmc-lang-bridge-v1';

interface EditorStateMsg {
    source: string;
    kind: string;
    text: string;
    offset: number;
    href: string;
}

let lastText = '';
let lastOffset = 0;
let hoverTimer: ReturnType<typeof setTimeout> | null = null;

function ensureShell(): void {
    if (document.getElementById('sfmc-lang-diagnostics')) {
        return;
    }
    const host = document.createElement('div');
    host.id = 'sfmc-lang-ui-root';
    host.setAttribute('data-sfmc-lang', '1');
    host.innerHTML = `
<div id="sfmc-lang-diagnostics" class="sfmc-lang-panel" aria-live="polite"></div>
<div id="sfmc-lang-hover" class="sfmc-lang-hover" hidden></div>
<div id="sfmc-lang-complete" class="sfmc-lang-complete" hidden></div>
`;
    document.documentElement.appendChild(host);
}

function hoverContentsToString(contents: Hover['contents']): string {
    if (typeof contents === 'string') {
        return contents;
    }
    if (Array.isArray(contents)) {
        return contents
            .map((c) => (typeof c === 'string' ? c : c.value))
            .join('\n');
    }
    return contents.value;
}

function runDiagnostics(text: string): void {
    const panel = document.getElementById('sfmc-lang-diagnostics');
    if (!panel) {
        return;
    }
    const langId = templateKindToLanguageId(detectTemplateLanguage(text));
    if (!langId) {
        panel.innerHTML =
            '<div class="sfmc-lang-muted">No AMPscript/SSJS markers — SFMC language tools idle.</div>';
        return;
    }
    const diags = sfmcLanguageService.validate({ text, languageId: langId }, DEFAULT_SETTINGS);
    if (!diags.length) {
        panel.innerHTML = '<div class="sfmc-lang-ok">No issues reported.</div>';
        return;
    }
    const rows = diags
        .map((d) => {
            const sev =
                d.severity === DiagnosticSeverity.Error
                    ? 'err'
                    : d.severity === DiagnosticSeverity.Warning
                      ? 'warn'
                      : 'info';
            const line = (d.range.start.line + 1).toString();
            const col = (d.range.start.character + 1).toString();
            return `<div class="sfmc-lang-diag sfmc-lang-${sev}"><span class="sfmc-lang-loc">L${line}:C${col}</span> ${escapeHtml(d.message)}</div>`;
        })
        .join('');
    panel.innerHTML = `<div class="sfmc-lang-diag-title">Diagnostics (${diags.length})</div>${rows}`;
}

function escapeHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showHover(text: string, position: Position): void {
    const el = document.getElementById('sfmc-lang-hover');
    if (!el) {
        return;
    }
    const langId = templateKindToLanguageId(detectTemplateLanguage(text));
    if (!langId) {
        el.hidden = true;
        return;
    }
    const lines = text.split('\n');
    const line = lines[position.line] ?? '';
    const doc = { text, languageId: langId, uri: 'template://mc' };
    const hover = sfmcLanguageService.getHover(doc, line, position);
    if (!hover) {
        el.hidden = true;
        return;
    }
    const body = hoverContentsToString(hover.contents);
    el.replaceChildren();
    const inner = document.createElement('div');
    inner.className = 'sfmc-lang-hover-inner';
    inner.textContent = body;
    el.appendChild(inner);
    el.hidden = false;
}

function debouncedHover(): void {
    if (hoverTimer) {
        clearTimeout(hoverTimer);
    }
    hoverTimer = setTimeout(() => {
        const pos = offsetToPosition(lastText, lastOffset);
        showHover(lastText, pos);
    }, 220);
}

function showCompletionList(items: CompletionItem[]): void {
    const box = document.getElementById('sfmc-lang-complete');
    if (!box) {
        return;
    }
    if (!items.length) {
        box.hidden = true;
        return;
    }
    const resolved = items.slice(0, 40).map((item) => sfmcLanguageService.resolveCompletion(item));
    const opts = resolved
        .map((it, i) => `<button type="button" class="sfmc-lang-complete-item" data-idx="${i}">${escapeHtml(it.label)}</button>`)
        .join('');
    box.innerHTML = `<div class="sfmc-lang-complete-title">Completions</div>${opts}`;
    box.hidden = false;
    box.querySelectorAll<HTMLButtonElement>('button[data-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.idx);
            const item = resolved[idx];
            if (!item) {
                return;
            }
            const insert = item.insertText ?? item.label;
            document.execCommand('insertText', false, insert);
            box.hidden = true;
        });
    });
}

function openCompletions(): void {
    const langId = templateKindToLanguageId(detectTemplateLanguage(lastText));
    if (!langId) {
        return;
    }
    const pos = offsetToPosition(lastText, lastOffset);
    const items = sfmcLanguageService.getCompletions({ text: lastText, languageId: langId }, pos);
    showCompletionList(items);
}

function onMessage(ev: MessageEvent): void {
    if (ev.source !== window) {
        return;
    }
    const data = ev.data as EditorStateMsg | undefined;
    if (!data || data.source !== BRIDGE || data.kind !== 'editor-state') {
        return;
    }
    const origin = String(ev.origin ?? '');
    if (!origin.includes('exacttarget.com') && !origin.includes('marketingcloud.com')) {
        return;
    }
    lastText = data.text;
    lastOffset = data.offset;
    runDiagnostics(lastText);
    debouncedHover();
}

function requestBridge(): void {
    void chrome.runtime.sendMessage({ type: 'sfmc-inject-bridge' }, () => {
        void chrome.runtime.lastError;
    });
}

ensureShell();
requestBridge();

window.addEventListener('message', onMessage, false);

document.addEventListener(
    'keydown',
    (e) => {
        if (e.ctrlKey && (e.key === ' ' || e.code === 'Space')) {
            e.preventDefault();
            openCompletions();
        }
    },
    true,
);
