import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { StateManager } from '../src/core/StateManager';

test('a setState call made from inside a state-change listener is not dropped', async () => {
  const sm = new StateManager();

  // Mirrors what JsonViewer.render() does: it runs as a StateManager
  // subscriber (invoked from PreviewPane.render(), itself a subscriber),
  // and publishes derived data back into the store via setState().
  sm.subscribe((state) => {
    if (state.previewTab === 'preview' && state.flattenedJsonNodes.length === 0) {
      sm.setState({
        flattenedJsonNodes: [{ path: 'a' }, { path: 'b' }, { path: 'c' }] as any,
      });
    }
  });

  sm.setState({ previewTab: 'preview' });

  // Let the outer update's animation frame run, and give a nested
  // setState call's own frame a chance to run too.
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));

  assert.equal(
    sm.getState().flattenedJsonNodes.length,
    3,
    'nested setState update should be merged into state, not silently dropped'
  );
});
