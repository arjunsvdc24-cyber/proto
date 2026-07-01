const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
(async () => {
  const persona = await p.persona.findUnique({ where: { id: 'nexara-manager-priya-raman' } });
  console.log(JSON.stringify({
    id: persona?.id,
    name: persona?.name,
    llmVendor: persona?.llmVendor,
    llmModel: persona?.llmModel,
  }, null, 2));
  await p.$disconnect();
})();
