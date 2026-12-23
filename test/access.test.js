import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('admins, managers and members can only access permitted leads', async () => {
  const t = await startTestServer();

  // Create users.
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  addUser(t.db, { id: 2, role: 'manager', team: 'sales' });
  addUser(t.db, { id: 3, role: 'manager', team: 'accounts' });
  addUser(t.db, { id: 4, role: 'member', team: 'sales' });
  addUser(t.db, { id: 5, role: 'member', team: 'sales' });
  addUser(t.db, { id: 6, role: 'member', team: 'accounts' });

  // Create leads across both teams.
  const insertLead = t.db.prepare(`
    INSERT INTO leads (name, email, message, team, owner_id)
    VALUES (?, ?, ?, ?, ?)
  `);

  const ownSales = Number(insertLead.run(
    'Own Sales Lead', 'own@test.com', 'Sales enquiry', 'sales', 4
  ).lastInsertRowid);

  const otherSales = Number(insertLead.run(
    'Other Sales Lead', 'other@test.com', 'Sales enquiry', 'sales', 5
  ).lastInsertRowid);

  const unassignedSales = Number(insertLead.run(
    'Unassigned Sales Lead', 'unassigned@test.com', 'Sales enquiry', 'sales', null
  ).lastInsertRowid);

  const accountsLead = Number(insertLead.run(
    'Accounts Lead', 'accounts@test.com', 'Accounts enquiry', 'accounts', 6
  ).lastInsertRowid);

  // Admin should see every lead.
  const admin = await t.request('/api/leads', { userId: 1 });
  assert.equal(admin.status, 200);
  assert.equal(admin.body.length, 4);

  // Sales manager should see all Sales leads, but no Accounts leads.
  const salesManager = await t.request('/api/leads', { userId: 2 });
  assert.equal(salesManager.status, 200);
  assert.deepEqual(
    salesManager.body.map((lead) => lead.id).sort((a, b) => a - b),
    [ownSales, otherSales, unassignedSales].sort((a, b) => a - b)
  );

  // Accounts manager should see only Accounts leads.
  const accountsManager = await t.request('/api/leads', { userId: 3 });
  assert.equal(accountsManager.status, 200);
  assert.deepEqual(accountsManager.body.map((lead) => lead.id), [accountsLead]);

  // Sales member should see their own and unassigned Sales leads only.
  const member = await t.request('/api/leads', { userId: 4 });
  assert.equal(member.status, 200);
  assert.deepEqual(
    member.body.map((lead) => lead.id).sort((a, b) => a - b),
    [ownSales, unassignedSales].sort((a, b) => a - b)
  );

  // Direct access to another team's lead must be denied.
  const crossTeamDetail = await t.request(`/api/leads/${accountsLead}`, {
    userId: 2,
  });
  assert.equal(crossTeamDetail.status, 404);

  // A member must not access another member's assigned lead.
  const otherMemberDetail = await t.request(`/api/leads/${otherSales}`, {
    userId: 4,
  });
  assert.equal(otherMemberDetail.status, 404);

  // Unauthorized users must not be able to add notes to inaccessible leads.
  const deniedNote = await t.request(`/api/leads/${accountsLead}/notes`, {
    method: 'POST',
    userId: 2,
    body: { text: 'Unauthorized note' },
  });

  assert.equal(deniedNote.status, 404);

  const noteCount = t.db.prepare(
    'SELECT COUNT(*) AS count FROM notes WHERE lead_id = ?'
  ).get(accountsLead).count;

  assert.equal(noteCount, 0);

  // An authorized member can add a note to their own lead.
  const allowedNote = await t.request(`/api/leads/${ownSales}/notes`, {
    method: 'POST',
    userId: 4,
    body: { text: 'Authorized note' },
  });

  assert.equal(allowedNote.status, 201);

  await t.close();
});
