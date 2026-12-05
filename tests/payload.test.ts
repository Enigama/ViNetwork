import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRequestPayload, hasPayloadContent } from '../src/utils/payload';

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
