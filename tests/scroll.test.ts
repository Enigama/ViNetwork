import test from 'node:test';
import assert from 'node:assert/strict';
import { isScrollAtBottom } from '../src/utils/scroll';

test('a container scrolled exactly to its bottom is at the bottom', () => {
  // 1000px of content in a 600px viewport, scrolled all the way down.
  const atBottom = isScrollAtBottom({ scrollTop: 400, clientHeight: 600, scrollHeight: 1000 });

  assert.equal(atBottom, true);
});

test('a container scrolled to within the 30px tolerance still counts as at the bottom', () => {
  // 20px short of the true bottom (400) - within the default tolerance.
  const atBottom = isScrollAtBottom({ scrollTop: 380, clientHeight: 600, scrollHeight: 1000 });

  assert.equal(atBottom, true);
});

test('a container scrolled 100px short of the bottom is not at the bottom', () => {
  // 100px short of the true bottom (400) - well past the tolerance.
  const atBottom = isScrollAtBottom({ scrollTop: 300, clientHeight: 600, scrollHeight: 1000 });

  assert.equal(atBottom, false);
});

test('a short list that does not fill the viewport is trivially at the bottom', () => {
  // Content shorter than the viewport - nothing to scroll, so an empty or
  // freshly-cleared request list should count as "at the bottom".
  const atBottom = isScrollAtBottom({ scrollTop: 0, clientHeight: 600, scrollHeight: 200 });

  assert.equal(atBottom, true);
});
