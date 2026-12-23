import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { openDb, migrate } from '../server/db.js';

test('migration 005 backfills legacy note content without overwriting existing content', () => {
  const migrationDir = join(import.meta.dirname, '..', 'server', 'migrations');
  const tempDir = mkdtempSync(join(tmpdir(), 'lead-desk-migrations-'));

  try {
    for (const file of readdirSync(migrationDir).filter((name) => name !== '005_backfill_note_content.sql')) {
      copyFileSync(join(migrationDir, file), join(tempDir, file));
    }

    const db = openDb(':memory:');
    migrate(db, tempDir);

    db.prepare(
      'INSERT INTO users (id, name, email, role, team) VALUES (?, ?, ?, ?, ?)',
    ).run(1, 'Test User', 'test@example.com', 'admin', 'sales');
    const leadId = db.prepare(
      'INSERT INTO leads (name, email, message) VALUES (?, ?, ?)',
    ).run('Test Lead', 'lead@example.com', 'Test message').lastInsertRowid;

    db.prepare(
      'INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, ?, ?, ?)',
    ).run(leadId, 1, 'Legacy note body', null);
    db.prepare(
      'INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, ?, ?, ?)',
    ).run(leadId, 1, 'Old body', 'Populated content');

    copyFileSync(
      join(migrationDir, '005_backfill_note_content.sql'),
      join(tempDir, '005_backfill_note_content.sql'),
    );

    const firstRun = migrate(db, tempDir);
    assert.deepEqual(firstRun, ['005_backfill_note_content.sql']);

    const notes = db.prepare(
      'SELECT body, content FROM notes ORDER BY id',
    ).all().map(({ body, content }) => ({ body, content }));
    assert.deepEqual(notes, [
      { body: 'Legacy note body', content: 'Legacy note body' },
      { body: 'Old body', content: 'Populated content' },
    ]);

    const secondRun = migrate(db, tempDir);
    assert.deepEqual(secondRun, []);

    const finalNotes = db.prepare(
      'SELECT body, content FROM notes ORDER BY id',
    ).all().map(({ body, content }) => ({ body, content }));
    assert.deepEqual(finalNotes, notes);

    db.close();
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});
