import test from 'node:test';
import assert from 'node:assert/strict';
import { flattenJsonTree, createSubtreeCache } from '../src/utils/jsonTree';

test('toggling one subtree does not rebuild sibling subtrees that did not change', () => {
  const data = { a: { x: 1 }, b: { y: 2 } };
  const cache = createSubtreeCache();
  const expanded = new Set(['a', 'b']);
  const isPathExpanded = (path: string) => expanded.has(path);

  const first = flattenJsonTree(data, '', 0, isPathExpanded, cache);
  const bNodeBefore = first.find((n) => n.path === 'b');

  // Collapse 'a' only - 'b' and its subtree are untouched by this toggle.
  expanded.delete('a');
  const second = flattenJsonTree(data, '', 0, isPathExpanded, cache);
  const bNodeAfter = second.find((n) => n.path === 'b');

  assert.equal(
    bNodeAfter,
    bNodeBefore,
    "the 'b' node, unaffected by the 'a' toggle, should be the same cached object, not freshly rebuilt"
  );
});

test('collapsing a node removes its children from the flattened list, even though the cache is reused', () => {
  const data = { a: { x: 1 } };
  const cache = createSubtreeCache();
  const expanded = new Set(['a']);
  const isPathExpanded = (path: string) => expanded.has(path);

  const before = flattenJsonTree(data, '', 0, isPathExpanded, cache);
  assert.deepEqual(before.map((n) => n.path), ['a', 'a.x']);

  expanded.delete('a');
  const after = flattenJsonTree(data, '', 0, isPathExpanded, cache);
  assert.deepEqual(after.map((n) => n.path), ['a']);
});

test('a changed value at the same path is not served from a stale cache entry', () => {
  const cache = createSubtreeCache();
  const isPathExpanded = () => true;

  const first = flattenJsonTree({ a: 1 }, '', 0, isPathExpanded, cache);
  const second = flattenJsonTree({ a: 2 }, '', 0, isPathExpanded, cache);

  assert.equal(first.find((n) => n.path === 'a')?.value, 1);
  assert.equal(second.find((n) => n.path === 'a')?.value, 2);
});
