import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('today counter counts leads from the database using IST date boundaries', async () => {
  const t = await startTestServer({
    clock: () => new Date('2026-12-23T12:00:00.000Z'),
  });

  // Two leads received on December 23 in IST.
  // One lead received before today's IST midnight.
  const insert = t.db.prepare(
    'INSERT INTO leads (name, email, message, created_at) VALUES (?, ?, ?, ?)'
  );

  insert.run('Lead 1', 'one@test.com', 'Hello', '2026-12-22T18:30:00.000Z');
  insert.run('Lead 2', 'two@test.com', 'Hello', '2026-12-23T06:00:00.000Z');
  insert.run('Yesterday', 'old@test.com', 'Hello', '2026-12-22T18:29:59.999Z');

  const res = await t.request('/api/stats');

  assert.equal(res.status, 200);
  assert.equal(res.body.leadsToday, 2);

  await t.close();
});
