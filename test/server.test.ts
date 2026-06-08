import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { convert } from '../src/server.js';

test('parses ISO 8601 string', () => {
  const r = convert('2024-01-15T12:34:56Z');
  assert.equal(r.iso, '2024-01-15T12:34:56.000Z');
  assert.equal(r.year, 2024);
  assert.equal(r.month, 1);
  assert.equal(r.day, 15);
  assert.equal(r.hour, 12);
  assert.equal(r.minute, 34);
  assert.equal(r.second, 56);
  assert.equal(r.weekday, 'Monday');
});

test('treats small numbers as unix seconds', () => {
  // 1700000000 = 2023-11-14T22:13:20Z
  const r = convert(1700000000);
  assert.equal(r.iso, '2023-11-14T22:13:20.000Z');
  assert.equal(r.unix_s, 1700000000);
  assert.equal(r.unix_ms, 1700000000_000);
});

test('treats large numbers as unix milliseconds', () => {
  const r = convert(1700000000_000);
  assert.equal(r.iso, '2023-11-14T22:13:20.000Z');
  assert.equal(r.unix_s, 1700000000);
  assert.equal(r.unix_ms, 1700000000_000);
});

test('numeric strings are parsed as unix timestamps', () => {
  const a = convert('1700000000');
  const b = convert('1700000000000');
  assert.equal(a.iso, b.iso);
  assert.equal(a.iso, '2023-11-14T22:13:20.000Z');
});

test('weekday names are correct', () => {
  // 2024-01-01 is a Monday.
  assert.equal(convert('2024-01-01T00:00:00Z').weekday, 'Monday');
  // 2024-01-07 is a Sunday.
  assert.equal(convert('2024-01-07T00:00:00Z').weekday, 'Sunday');
});

test('rejects unparseable input', () => {
  assert.throws(() => convert('not a date'));
  assert.throws(() => convert(''));
});

test('handles negative unix seconds (pre-1970)', () => {
  // -86400 seconds = 1969-12-31T00:00:00Z
  const r = convert(-86400);
  assert.equal(r.iso, '1969-12-31T00:00:00.000Z');
  assert.equal(r.year, 1969);
});

test('large-magnitude negative numbers are treated as milliseconds', () => {
  // -2208988800000 ms = 1900-01-01T00:00:00Z. Magnitude >= 1e11, so it must
  // be read as ms, not multiplied by 1000.
  const r = convert(-2208988800000);
  assert.equal(r.iso, '1900-01-01T00:00:00.000Z');
  assert.equal(r.year, 1900);
  assert.equal(r.unix_ms, -2208988800000);
});

test('rejects non-finite numbers', () => {
  assert.throws(() => convert(NaN));
  assert.throws(() => convert(Infinity));
  assert.throws(() => convert(-Infinity));
});

test('rejects inputs that are neither string nor number', () => {
  // @ts-expect-error: exercising runtime guard against bad input types.
  assert.throws(() => convert(true));
  // @ts-expect-error: exercising runtime guard against bad input types.
  assert.throws(() => convert(null));
  // @ts-expect-error: exercising runtime guard against bad input types.
  assert.throws(() => convert({}));
});
