import { test } from 'node:test';
import assert from 'node:assert';

function offsetToPosition(text, offset) {
    const clamped = Math.max(0, Math.min(offset, text.length));
    const before = text.slice(0, clamped);
    const lines = before.split('\n');
    return {
        line: lines.length - 1,
        character: lines[lines.length - 1].length,
    };
}

test('offset at start', () => {
    assert.deepStrictEqual(offsetToPosition('a\nbc', 0), { line: 0, character: 0 });
});

test('offset after newline', () => {
    assert.deepStrictEqual(offsetToPosition('a\nbc', 2), { line: 1, character: 0 });
});
