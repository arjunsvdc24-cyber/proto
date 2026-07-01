import { prisma } from 'db';
const apps = await prisma.application.findMany({
  orderBy: { createdAt: 'desc' },
  take: 5,
  include: { track: { include: { company: { include: { personas: true } } } } }
});
for (const a of apps) {
  const recruiters = a.track.company.personas.filter(p => p.kind === 'recruiter');
  console.log(`App ${a.id.slice(-8)} status=${a.status} company=${a.track.company.name} recruiters=${recruiters.length}`);
  for (const r of recruiters) console.log(`  - ${r.name} (id=${r.id})`);
}
await prisma.$disconnect();
