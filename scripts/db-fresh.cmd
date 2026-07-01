@echo off
echo === Wipe DB ===
docker exec dreamclerk-postgres psql -U dreamclerk -d dreamclerk -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO dreamclerk;" 2>&1
echo === Deploy ===
docker exec -w /app/packages/db dreamclerk-api pnpm exec prisma migrate deploy 2>&1