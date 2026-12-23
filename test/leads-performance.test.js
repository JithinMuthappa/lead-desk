import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('lead listing uses one query and preserves owner and note metadata', async () => {
  const t = await startTestServer();

  // Create admin and lead owner.
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  addUser(t.db, { id: 2, role: 'member', team: 'sales' });

  // Create two leads.
  const insertLead = t.db.prepare(`
    INSERT INTO leads (name, email, message, team, owner_id)
    VALUES (?, ?, ?, ?, ?)
  `);

  const first = insertLead.run(
    'Owned Lead',
    'owned@test.com',
    'First enquiry',
    'sales',
    2
  );

  insertLead.run(
    'Unassigned Lead',
    'unassigned@test.com',
    'Second enquiry',
    'sales',
    null
  );

  // Add two notes to the first lead.
  const insertNote = t.db.prepare(`
    INSERT INTO notes (lead_id, author_id, body, content)
    VALUES (?, ?, ?, ?)
  `);

  insertNote.run(first.lastInsertRowid, 1, 'First note', 'First note');
  insertNote.run(first.lastInsertRowid, 1, 'Second note', 'Second note');

  // Count database prepare calls during the API request.
  let prepareCalls = 0;
  const originalPrepare = t.db.prepare.bind(t.db);

  t.db.prepare = (sql) => {
    prepareCalls++;
    return originalPrepare(sql);
  };

  const res = await t.request('/api/leads', { userId: 1 });

  assert.equal(res.status, 200);
  assert.equal(res.body.length, 2);

  const owned = res.body.find((lead) => lead.name === 'Owned Lead');
  const unassigned = res.body.find(
    (lead) => lead.name === 'Unassigned Lead'
  );

  assert.equal(owned.owner_name, 'User 2');
  assert.equal(owned.notes_count, 2);

  assert.equal(unassigned.owner_name, null);
  assert.equal(unassigned.notes_count, 0);

  // One user lookup + one combined leads query.
  assert.equal(prepareCalls, 2);

  await t.close();
});
