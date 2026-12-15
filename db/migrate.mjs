import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import { migrationBody } from './migration-sql.mjs';

// Use createRequire to resolve deps from server's node_modules
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../server');
const require = createRequire(path.join(serverDir, 'noop.mjs'));
const pkg = require('pg');

dotenv.config({ path: path.join(serverDir,'.env') });
const { Pool } = pkg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hmwssb',
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.join(__dirname, 'migrations');
const TRACKING_TABLE = '_migrations';

async function ensureTrackingTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS "${TRACKING_TABLE}" (
      "Name" TEXT PRIMARY KEY,
      "AppliedAt" TIMESTAMP NOT NULL DEFAULT now(),
      "Checksum" TEXT
    )
  `);
  await client.query(`ALTER TABLE "${TRACKING_TABLE}" ADD COLUMN IF NOT EXISTS "Checksum" TEXT`);
}

async function getAppliedMigrations(client) {
  const { rows } = await client.query(`SELECT "Name","Checksum" FROM "${TRACKING_TABLE}" ORDER BY "Name"`);
  return new Map(rows.map(r => [r.Name,r.Checksum]));
}

async function recordMigration(client,name,checksum) {
  await client.query(`INSERT INTO "${TRACKING_TABLE}" ("Name","Checksum") VALUES ($1,$2)`, [name,checksum]);
}

async function migrate() {
  const client=await pool.connect();
  try {
  await client.query("SELECT pg_advisory_lock(hashtext('hmwssb-schema-migrations'))");
  await ensureTrackingTable(client);
  const applied = await getAppliedMigrations(client);

  const files = fs.readdirSync(migrationsDir).sort();
  let count = 0;

  for (const file of files) {
    if (!file.endsWith('.sql')) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    const checksum=crypto.createHash('sha256').update(sql.replace(/\r\n/g,'\n')).digest('hex');
    if (applied.has(file)) {
      if(applied.get(file)&&applied.get(file)!==checksum)throw new Error(`Applied migration checksum changed: ${file}`);
      console.log(`  Skipped (already applied): ${file}`);
      continue;
    }
    console.log(`Running migration: ${file}`);
    await client.query('BEGIN');
    try {await client.query(migrationBody(sql));await recordMigration(client,file,checksum);await client.query('COMMIT');}
    catch(error){await client.query('ROLLBACK');throw error;}
    console.log(`  Done.`);
    count++;
  }

  if (count === 0) {
    console.log('No new migrations to apply.');
  } else {
    console.log(`Applied ${count} migration(s).`);
  }
  } finally {await client.query("SELECT pg_advisory_unlock(hashtext('hmwssb-schema-migrations'))").catch(()=>{});client.release();await pool.end();}
}

migrate().catch((err) => { console.error('Migration failed:', err); process.exit(1); });
