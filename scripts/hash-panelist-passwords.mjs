#!/usr/bin/env node
// Generates SQL statements with PBKDF2-SHA256 hashed passwords for panelist accounts.
// Usage:
//   node scripts/hash-panelist-passwords.mjs [count]
//   PANELIST_SEED_PREFIX=custom node scripts/hash-panelist-passwords.mjs 11
import { generateRandomPassword, hashPassword } from '../functions/lib/auth.js';

const count = Math.max(1, parseInt(process.argv[2] || '11', 10) || 11);
const nowIso = new Date().toISOString();

console.log('-- Generated PBKDF2-SHA256 Panelist Seed / Reset SQL');
console.log('-- Save the generated plaintext passwords securely before executing against D1!\n');

for (let i = 1; i <= count; i++) {
  const username = `panelis${i}`;
  const displayName = `Panelis ${i}`;
  const plainPassword = generateRandomPassword(12);
  const hashed = await hashPassword(plainPassword);
  console.log(`-- ${username} (${displayName}) | temporary password: ${plainPassword}`);
  console.log(
    `INSERT INTO panelists (username, display_name, password, is_active, updated_at) ` +
      `VALUES ('${username}', '${displayName}', '${hashed}', 1, '${nowIso}') ` +
      `ON CONFLICT(username) DO UPDATE SET password = excluded.password, updated_at = excluded.updated_at;`
  );
}
