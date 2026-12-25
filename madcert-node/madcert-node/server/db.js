import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import path from 'node:path';

export const TYPES = {
  completion: ['Certificate of Completion', 'has successfully completed'],
  internship: ['Certificate of Internship', 'has successfully completed an internship in'],
  training: ['Certificate of Training', 'has successfully completed training in'],
  participation: ['Certificate of Participation', 'has participated in'],
  appreciation: ['Certificate of Appreciation', 'is recognised for outstanding contribution to']
};

export function openDb(dir, prefix) {
  mkdirSync(dir, { recursive: true });
  const db = new Database(path.join(dir, 'certificates.sqlite'));
  db.pragma('journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT, course TEXT NOT NULL,
    type TEXT NOT NULL, hours TEXT, issue_date TEXT NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`);

  const find = id => db.prepare('SELECT * FROM certificates WHERE id = ?').get(String(id).trim().toUpperCase());

  const newId = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I confusion
    let id;
    do id = `${prefix}-` + Array.from({ length: 10 }, () => chars[randomInt(chars.length)]).join('');
    while (find(id));
    return id;
  };

  const add = input => {
    const v = {};
    for (const k of ['name', 'email', 'course', 'type', 'hours', 'issue_date']) v[k] = String(input?.[k] ?? '').trim();
    v.type = v.type.toLowerCase() || 'completion';
    v.issue_date ||= new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    if (!v.name || !v.course) return { error: 'name and course are required' };
    if ([...v.name].length > 60) return { error: 'name is longer than 60 characters' };
    if ([...v.course].length > 100) return { error: 'course is longer than 100 characters' };
    if (!Object.hasOwn(TYPES, v.type)) return { error: `unknown type "${v.type}"` };
    const d = new Date(v.issue_date + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.issue_date) || isNaN(d) || d.toISOString().slice(0, 10) !== v.issue_date)
      return { error: 'date must be YYYY-MM-DD' };
    const id = newId();
    db.prepare(`INSERT INTO certificates (id,name,email,course,type,hours,issue_date,created_at)
      VALUES (@id,@name,@email,@course,@type,@hours,@issue_date,@created_at)`)
      .run({ ...v, id, created_at: new Date().toISOString() });
    return { id };
  };

  return { db, find, add };
}
