const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
(async () => {
  // Update all personas to use opusmax
  const r = await p.persona.updateMany({
    data: { llmVendor: 'opusmax', llmModel: 'opusmax-1' },
  });
  console.log('Updated personas:', r.count);
  // Show all
  const all = await p.persona.findMany({ select: { id: true, name: true, llmVendor: true, llmModel: true } });
  console.log(JSON.stringify(all, null, 2));
  await p.$disconnect();
})();
