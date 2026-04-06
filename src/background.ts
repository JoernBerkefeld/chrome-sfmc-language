/**
 * Injects the MAIN-world bridge so we can read CodeMirror DOM from the page JS realm.
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'sfmc-inject-bridge') {
        return undefined;
    }
    const tabId = sender.tab?.id;
    if (tabId === undefined) {
        sendResponse({ ok: false, error: 'no tab' });
        return undefined;
    }
    const frameId = sender.frameId;
    const target: chrome.scripting.InjectionTarget =
        frameId === undefined ? { tabId, allFrames: true } : { tabId, frameIds: [frameId] };

    void chrome.scripting
        .executeScript({
            target,
            files: ['bridge.js'],
            world: 'MAIN',
        })
        .then(() => sendResponse({ ok: true }))
        .catch((err: unknown) => sendResponse({ ok: false, error: String(err) }));
    return true;
});
