import test from 'node:test';
import assert from 'node:assert/strict';
import { hasRequestListChanged } from '../src/utils/requestList';

test('a request pushed in place onto the same array object still counts as a change', () => {
  // Reproduces the real bug: StateManager.addRequest() grows state.requests
  // via push() without reassigning it, and getFilteredRequests() hands back
  // that same array by reference when no filter/search is active - so the
  // "previous" and "current" arrays are literally the same object, just
  // longer. Reference equality alone would miss this.
  const requests = [{ id: '1' }];
  const previousCount = requests.length;

  requests.push({ id: '2' }); // same array object, mutated in place

  const changed = hasRequestListChanged({
    previousRequests: requests,
    previousCount,
    currentRequests: requests,
  });

  assert.equal(changed, true);
});

test('the same array object at the same length is not a change', () => {
  const requests = [{ id: '1' }, { id: '2' }];

  const changed = hasRequestListChanged({
    previousRequests: requests,
    previousCount: requests.length,
    currentRequests: requests,
  });

  assert.equal(changed, false);
});

test('a freshly spread array with the same item count still counts as a change', () => {
  // Mirrors NetworkCapture's completion-update path: `setState({ requests:
  // [...state.requests] })` produces a new array object with the same
  // length (an existing request's status/size changed in place, nothing was
  // added or removed).
  const previousRequests = [{ id: '1' }];
  const currentRequests = [...previousRequests];

  const changed = hasRequestListChanged({
    previousRequests,
    previousCount: previousRequests.length,
    currentRequests,
  });

  assert.equal(changed, true);
});
