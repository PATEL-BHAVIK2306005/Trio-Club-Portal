#!/usr/bin/env node
/**
 * Dry-run by default migration script:
 * Moves legacy key-value rows from `brandings` into normalized V4 tables
 * (`chapter_branding`, `certificates`, `meetings`, `cloud_services`, `outreach_partners`).
 *
 * Usage:
 *   node scripts/migrate_from_brandings.js          # dry-run (default)
 *   node scripts/migrate_from_brandings.js --apply  # execute writes
 */

const { createClient } = require('@supabase/supabase-js');

const isApply = process.argv.includes('--apply');
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function main() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  console.log(`[migrate_from_brandings] Mode: ${isApply ? 'APPLY' : 'DRY-RUN'}`);

  const { data: rows, error } = await supabase.from('brandings').select('*');
  if (error) {
    console.error('Failed to read legacy brandings table:', error.message);
    process.exit(1);
  }

  console.log(`Found ${rows?.length || 0} legacy rows in brandings.`);

  for (const row of rows || []) {
    const key = row.organization;
    if (key === 'GLOBAL_SMTP') {
      console.log(' - Skipping GLOBAL_SMTP (secrets must not be migrated to DB; use env vars).');
      continue;
    }

    if (['AWS_SBG', 'TECHNO_LAB', 'GDGOC'].includes(key)) {
      console.log(` - Would upsert chapter_branding for ${key}`);
      if (isApply) {
        await supabase.from('chapter_branding').upsert({
          chapter_code: key,
          config: row.config || {},
          updated_at: new Date().toISOString()
        }, { onConflict: 'chapter_code' });
      }
    } else {
      console.log(` - Legacy key "${key}" inspected (no automatic mapping).`);
    }
  }

  console.log(isApply ? 'Migration applied.' : 'Dry-run complete. Pass --apply to write.');
}

main();
