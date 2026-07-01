// infra/scripts/seed-vaultx.ts
// ============================================================
// pnpm db:seed:vaultx
// ============================================================
// VaultX content-only drop-in. Proves the multi-company pipeline
// works without any code changes to persona-runtime, API, or web.
//
// Drop this file in once `content/companies/vaultx/` exists with the
// minimum viable content set (see SPEC.md open decision #6).
// ============================================================

import 'dotenv/config';
import { seedCompany, seedPersonas } from './seed.js';

async function main() {
  console.log('▶ Dropping in VaultX (BFSI) as content-only\n');
  await seedCompany('vaultx');
  await seedPersonas('vaultx');
  console.log('\n✓ VaultX content added. No code changes needed.');
}

main().catch((err) => {
  console.error('✗ VaultX seed failed:', err);
  process.exit(1);
});
