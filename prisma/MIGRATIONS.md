# Database Migration Workflow

`npm run build` now runs only `prisma generate && next build` (no `prisma db push --accept-data-loss`). Schema changes must go through reviewed, versioned Prisma migrations validated on a staging database before production.

## Applying Reviewed Migrations (Staging First)

1. Generate and inspect a migration locally (without modifying staging or production):
   ```bash
   npx prisma migrate diff \
     --from-schema-datasource prisma/schema.prisma \
     --to-schema-datamodel prisma/schema.prisma \
     --script
   ```
   Or create a versioned migration directory locally against a local dev PostgreSQL instance:
   ```bash
   npx prisma migrate dev --name <descriptive_name>
   ```
2. Review the generated `prisma/migrations/<timestamp>_<name>/migration.sql` file in code review to verify there are no unintended `DROP COLUMN`, `DROP TABLE`, or data-truncating statements.
3. Apply the reviewed migration to a **staging** database first:
   ```bash
   DATABASE_URL="$STAGING_DATABASE_URL" npx prisma migrate deploy
   ```
   Run smoke tests and verify existing event/guest/wish records on staging.
4. Only after staging passes, apply the exact same reviewed migration during deployment or maintenance:
   ```bash
   DATABASE_URL="$PRODUCTION_DATABASE_URL" npx prisma migrate deploy
   ```

## Proposed Backward-Compatible Migration for Explicit Event Schedule & Public RSVP Controls

Currently, calendar start/end parsing uses existing `Event.eventDate`, `Event.receptionTime`, and `Event.ceremonyTime` in `Asia/Phnom_Penh` (`+07:00`). If explicit machine-readable timestamps and per-event public RSVP opt-out are needed later, propose the following additive, backward-compatible migration separately:

```prisma
// Proposed additions to model Event (all nullable or safely defaulted):
// receptionStartAt DateTime?
// receptionEndAt   DateTime?
// allowPublicRsvp  Boolean   @default(true)
```

```sql
ALTER TABLE "Event"
  ADD COLUMN IF NOT EXISTS "receptionStartAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "receptionEndAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "allowPublicRsvp" BOOLEAN NOT NULL DEFAULT true;
```

- All existing rows retain `allowPublicRsvp = true` and `NULL` explicit timestamps until backfilled or edited in the dashboard, avoiding breaking changes or data loss.
