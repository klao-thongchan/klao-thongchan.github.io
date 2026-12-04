import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const source of ['services/data/db.js', 'test/services/data/db.js']) {
  const text = readFileSync(new URL(`../../${source}`, import.meta.url), 'utf8');
  const api = await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
  test(source, async t => {
    const db = api.initDatabase(':memory:');
    t.after(() => db.close());
    await t.test('enables foreign keys and creates a required submission schema plus email lookup index', () => {
      assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
      const columns = db.prepare('PRAGMA table_info(submissions)').all();
      assert.deepEqual(columns.map(column => column.name), ['id', 'name', 'email', 'message', 'created_at']);
      assert.equal(columns.find(column => column.name === 'id').pk, 1);
      for (const name of ['name', 'email', 'message', 'created_at']) {
        assert.equal(columns.find(column => column.name === name).notnull, 1, name);
      }
      const index = db.prepare('PRAGMA index_info(idx_submissions_email)').all();
      assert.deepEqual(index.map(column => column.name), ['email']);
    });
    await t.test('normalizes values and binds injection payloads in insert, id and email lookups', () => {
      const message = "'; DROP TABLE submissions; --";
      const id = "identity' OR 1=1 --";
      const record = api.insertSubmission(db, {
        id, name: "  Name' OR '1'='1  ", email: '  USER@EXAMPLE.TEST  ', message: `  ${message}  `
      });
      assert.equal(record.name, "Name' OR '1'='1");
      assert.equal(record.email, 'user@example.test');
      assert.equal(record.message, message);
      const fetched = api.getSubmissionById(db, id);
      assert.equal(fetched.id, id);
      assert.equal(fetched.message, message);
      assert.equal(api.findSubmissionsByEmail(db, ' USER@EXAMPLE.TEST ').length, 1);
      assert.equal(api.getSubmissionById(db, "' OR 1=1 --"), null);
      assert.deepEqual(api.findSubmissionsByEmail(db, "user@example.test' OR '1'='1"), []);
      assert.equal(db.prepare('SELECT COUNT(*) AS count FROM submissions').get().count, 1);
    });
    await t.test('writes a corresponding audit entry with bound metadata and rejects duplicate IDs', () => {
      const before = db.prepare('SELECT COUNT(*) AS count FROM audit_logs').get().count;
      const record = api.insertSubmission(db, { id: 'audit-id', name: 'Name', email: "actor'@example.test", message: 'message' });
      const audit = db.prepare('SELECT action, actor, metadata FROM audit_logs WHERE actor = ?').get(record.email);
      assert.equal(audit.action, 'SUBMISSION_CREATED');
      assert.equal(audit.actor, "actor'@example.test");
      assert.deepEqual(JSON.parse(audit.metadata), { id: 'audit-id' });
      assert.equal(db.prepare('SELECT COUNT(*) AS count FROM audit_logs').get().count, before + 1);
      assert.throws(() => api.insertSubmission(db, { ...record, name: 'Duplicate' }));
      assert.equal(db.prepare('SELECT COUNT(*) AS count FROM audit_logs').get().count, before + 1);
    });
    await t.test('missing fields fail before creating submission or audit rows', () => {
      const count = table => db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
      const before = { submissions: count('submissions'), audit_logs: count('audit_logs') };
      for (const field of ['name', 'email', 'message']) {
        const input = { name: 'Name', email: 'email@example.test', message: 'message' };
        delete input[field];
        assert.throws(() => api.insertSubmission(db, input), /required/);
      }
      assert.equal(count('submissions'), before.submissions);
      assert.equal(count('audit_logs'), before.audit_logs);
    });
  });
}
