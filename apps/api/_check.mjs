import { prisma } from 'db';
const companies = await prisma.company.findMany({ include: { personas: true } });
console.log('company'.padEnd(20), 'manager', 'techlead', 'recruiter', 'peer', 'total');
for (const c of companies) {
  const counts = {manager: 0, techlead: 0, recruiter: 0, peer: 0};
  for (const p of c.personas) counts[p.kind] = (counts[p.kind] || 0) + 1;
  console.log(
    c.slug.padEnd(20),
    String(counts.manager).padEnd(7),
    String(counts.techlead).padEnd(8),
    String(counts.recruiter).padEnd(9),
    String(counts.peer).padEnd(4),
    c.personas.length
  );
}
await prisma.$disconnect();
