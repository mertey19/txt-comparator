const assert = require('node:assert/strict');
const { compareTexts, parseLines } = require('../src/diffEngine');

const left = 'ilk satir\r\nbosluk: a b\nsol\tsekme\n';
const right = 'ilk satir\nbosluk: a  b\nsag\tsekme\n';
const result = compareTexts(left, right);

assert.equal(compareTexts('same\n', 'same\n').stats.exactEqual, true);
assert.equal(parseLines('a\r\nb\nc\rd').length, 4);
assert.equal(result.stats.exactEqual, false);
assert.ok(result.stats.diffRows >= 3);
assert.ok(result.stats.changedLines >= 3);
assert.ok(result.stats.whitespaceChanges >= 2);
assert.ok(result.rows.some((row) => row.type === 'changed'));

console.log('Smoke test OK: line, character, whitespace, and line ending differences were detected.');
