# Recovery plan

Proposed objectives for an approved environment are a 15-minute recovery point and four-hour recovery time. These are targets, not measured service guarantees. Local practice is ephemeral. The test suite restores an isolated PGlite snapshot in memory. It does not exercise a hosted recovery point or encrypted archive.

## Prepare

- Obtain a separate dedicated Supabase project per environment. Verify encrypted storage, backup retention, [PITR availability and costs](https://supabase.com/docs/guides/platform/backups), restore permissions, regional resilience and alerting. Verify data categories included in platform backups. A nightly dump alone cannot meet the proposed recovery point.
- scripts/backup.mjs streams a custom-format pg_dump through age into an exclusively created private file. ops/veylora-backup.service and .timer are inactive systemd templates for an isolated backup worker. Install matching pg_dump, Node and age there. Provision a named PGSERVICE of veylora-staging or veylora-production with a dedicated consistent-read login, TLS verification, restricted pgpass file, BACKUP_DIR=/var/backups/veylora and an approved public BACKUP_RECIPIENT. Keep decryption keys offline in separate custody. Do not put any secrets in this repository.
- Use an immutable offsite vault with separate write-only ingestion. Admit archives only after successful process status, signed digest and validation. Alert on failure, missing runs and unexpected size. Quarantine partial files. Configure retention and deletion with counsel. Validate managed schemas, Auth identities, roles, private documents and infrastructure settings independently. Store migrations and approved artifacts in isolated version control.

## Restore drill

1. Declare incident and stop writes. Choose a known-good recovery point before the event. Preserve current evidence. For ransomware isolate all affected infrastructure and rebuild hosts first.
2. Restore via the provider into a **new isolated** test tenant or decrypt an authenticated archive into pg_restore using a protected pipeline and separate recovery credentials. Never target an existing project. Disable all outbound mail, payment, webhook and identity effects. Recreate approved roles and extensions in the right order.
3. Verify schema and policy inventory, account and transaction counts, balances, pending reservations, approval uniqueness, journal totals, valuation dates, attachment access and chronological audit events. Compare independent statements and late events. Reject missing or altered postings. Reapply only reviewed migrations.
4. Revoke every restored session and rotate secrets and keys before switching any traffic. Test private read-only functionality, role isolation and defensive tests. For application-only failures use the last verified compatible build and keep incompatible writes disabled. For network outages leave financial operations closed until authoritative state is available.
5. Record actual loss window, elapsed time, restored artifact digest, deviations and two reviewers. Require explicit technical, legal and owner approval before any external relaunch. Schedule regular drills in dedicated infrastructure. No worker, archive vault or hosted PITR was provisioned in this workspace.
