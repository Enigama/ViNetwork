import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRequestPayload, hasPayloadContent, decidePayloadTabState } from '../src/utils/payload';

test('a request with no query string and no body has nothing to show', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/users',
    requestHeaders: {},
    requestBody: undefined,
  });

  assert.deepEqual(sections, {
    queryParams: [],
    formData: null,
    jsonPayload: null,
    rawPayload: null,
  });
  assert.equal(hasPayloadContent(sections), false);
});

test('query string parameters are parsed from the URL', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/users?page=2&limit=10',
    requestHeaders: {},
    requestBody: undefined,
  });

  assert.deepEqual(sections.queryParams, [
    { key: 'page', value: '2' },
    { key: 'limit', value: '10' },
  ]);
  assert.equal(hasPayloadContent(sections), true);
});

test('a non-JSON request body falls back to rawPayload', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/users',
    requestHeaders: { 'content-type': 'text/plain' },
    requestBody: 'hello, this is not json',
  });

  assert.equal(sections.jsonPayload, null);
  assert.equal(sections.rawPayload, 'hello, this is not json');
  assert.equal(hasPayloadContent(sections), true);
});

test('a urlencoded form body is parsed into formData', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/login',
    requestHeaders: { 'content-type': 'application/x-www-form-urlencoded' },
    requestBody: 'username=ada&password=secret',
  });

  assert.deepEqual(sections.formData, [
    { key: 'username', value: 'ada' },
    { key: 'password', value: 'secret' },
  ]);
  assert.equal(sections.jsonPayload, null);
  assert.equal(sections.rawPayload, null);
  assert.equal(hasPayloadContent(sections), true);
});

test('a multipart/form-data body is not parsed as form data (deferred, out of scope)', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/upload',
    requestHeaders: { 'content-type': 'multipart/form-data; boundary=----abc123' },
    requestBody: '------abc123\r\nContent-Disposition: form-data; name="file"\r\n\r\n',
  });

  assert.equal(sections.formData, null);
});

test('Content-Type header lookup is case-insensitive on the header name', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/login',
    requestHeaders: { 'Content-Type': 'application/x-www-form-urlencoded' },
    requestBody: 'username=ada',
  });

  assert.deepEqual(sections.formData, [{ key: 'username', value: 'ada' }]);
});

test('a charset suffix on Content-Type does not prevent form-data parsing', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/login',
    requestHeaders: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    requestBody: 'username=ada',
  });

  assert.deepEqual(sections.formData, [{ key: 'username', value: 'ada' }]);
});

test('an unparseable URL yields no query params instead of throwing', () => {
  const sections = parseRequestPayload({
    url: 'not a valid url',
    requestHeaders: {},
    requestBody: undefined,
  });

  assert.deepEqual(sections.queryParams, []);
});

test('a JSON request body is parsed into jsonPayload', () => {
  const sections = parseRequestPayload({
    url: 'https://example.com/api/users',
    requestHeaders: { 'content-type': 'application/json' },
    requestBody: '{"name":"Ada","age":30}',
  });

  assert.deepEqual(sections.jsonPayload, { name: 'Ada', age: 30 });
  assert.equal(sections.rawPayload, null);
  assert.equal(hasPayloadContent(sections), true);
});

test('parsing the same request object twice reuses the cached sections, instead of re-parsing', () => {
  const request = {
    url: 'https://example.com/api/users?page=2',
    requestHeaders: { 'content-type': 'application/json' },
    requestBody: '{"name":"Ada"}',
  };

  const first = parseRequestPayload(request);
  const second = parseRequestPayload(request);

  assert.equal(
    second,
    first,
    'calling parseRequestPayload twice with the same request object should return the same cached result, not a freshly parsed one'
  );
});

test('parsing a different request after a cached one returns fresh sections, not the stale cached ones', () => {
  const requestA = {
    url: 'https://example.com/api/users?page=2',
    requestHeaders: {},
    requestBody: undefined,
  };
  const requestB = {
    url: 'https://example.com/api/orders?page=9',
    requestHeaders: {},
    requestBody: undefined,
  };

  parseRequestPayload(requestA);
  const sectionsB = parseRequestPayload(requestB);

  assert.deepEqual(sectionsB.queryParams, [{ key: 'page', value: '9' }]);
});

test('switching to a request stays on the currently active tab, even if that request has no payload', () => {
  const decision = decidePayloadTabState(false, 'preview');

  assert.equal(
    decision.nextPreviewTab,
    'preview',
    'the active tab should never be forced back to headers unless it was the Payload tab itself'
  );
});

test('switching to a request that still has payload keeps the Payload tab visible and active', () => {
  const decision = decidePayloadTabState(true, 'payload');

  assert.equal(decision.payloadTabVisible, true);
  assert.equal(decision.nextPreviewTab, 'payload');
});

test('switching to a request with no payload while Payload is active falls back to Headers and hides the tab', () => {
  const decision = decidePayloadTabState(false, 'payload');

  assert.equal(decision.payloadTabVisible, false);
  assert.equal(decision.nextPreviewTab, 'headers');
});
