// Existing migrations use one BEGIN/COMMIT pair around part or all of a file.
// The runner owns the outer transaction so DDL and its tracking row commit together.
export function migrationBody(sql) {
  const starts=[...sql.matchAll(/^\s*BEGIN\s*;\s*$/gim)].length;
  const ends=[...sql.matchAll(/^\s*COMMIT\s*;\s*$/gim)].length;
  if(starts!==ends||starts>1)throw new Error('Migration must have at most one balanced transaction wrapper');
  return sql.replace(/^\s*(?:BEGIN|COMMIT)\s*;\s*$/gim,'');
}
