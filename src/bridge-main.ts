/**
 * Runs in the page MAIN world. Reads CodeMirror 6 (`.cm-content` / `.cm-line`) and
 * CodeMirror 5 (`.CodeMirror-code` / `.CodeMirror-line`) under `.gear-codemirror-editor`.
 */
const PREFIX = 'sfmc-lang-bridge-v1';

function getEditorRoots(): Element[] {
    return Array.from(document.querySelectorAll('.gear-codemirror-editor'));
}

function getTextFromRoot(root: Element): string {
    const cm6 = root.querySelector('.cm-content');
    if (cm6) {
        const lines = cm6.querySelectorAll('.cm-line');
        if (lines.length > 0) {
            return Array.from(lines)
                .map((line) => line.textContent ?? '')
                .join('\n');
        }
        return cm6.textContent ?? '';
    }
    const cm5 = root.querySelector('.CodeMirror-code');
    if (cm5) {
        const lines = cm5.querySelectorAll('.CodeMirror-line');
        if (lines.length > 0) {
            return Array.from(lines)
                .map((line) => line.textContent ?? '')
                .join('\n');
        }
    }
    return '';
}

function getAnchorOffsetInRoot(root: Element): number {
    const sel = document.getSelection();
    if (!sel?.anchorNode) {
        return 0;
    }
    const content = root.querySelector('.cm-content') ?? root.querySelector('.CodeMirror-code');
    if (!content || !content.contains(sel.anchorNode)) {
        return 0;
    }
    const range = document.createRange();
    range.setStart(content, 0);
    range.setEnd(sel.anchorNode, sel.anchorOffset);
    return range.toString().length;
}

function postState(): void {
    for (const root of getEditorRoots()) {
        const text = getTextFromRoot(root);
        const offset = getAnchorOffsetInRoot(root);
        window.postMessage(
            {
                source: PREFIX,
                kind: 'editor-state',
                text,
                offset,
                href: location.href,
            },
            '*',
        );
    }
}

let scheduled = false;
function schedule(): void {
    if (scheduled) {
        return;
    }
    scheduled = true;
    requestAnimationFrame(() => {
        scheduled = false;
        postState();
    });
}

document.addEventListener('input', schedule, true);
document.addEventListener('selectionchange', schedule);
window.addEventListener('focusin', schedule, true);

const observer = new MutationObserver(schedule);
observer.observe(document.documentElement, { childList: true, subtree: true });

schedule();
