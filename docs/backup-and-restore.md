# Backup and restore runbook

Use this procedure with a PostgreSQL production database. Replace the example paths and target database with approved values. Keep backup files encrypted and access-restricted because they contain inquiry details and resume files.

## Create a PostgreSQL backup

Run from a trusted operator machine with `pg_dump` installed. Supply a standard PostgreSQL connection URL through your password manager or `PGPASSFILE`; avoid putting credentials in shell history or chat.

```sh
pg_dump --format=custom --no-owner --file="sholit-$(date -u +%Y%m%dT%H%M%SZ).dump" "$BACKUP_DATABASE_URL"
```

Check the command exit status and file size, then copy the encrypted artifact to the approved restricted backup location. Apply the approved retention period and record the backup date without including customer data.

## Restore drill

Create a new, empty PostgreSQL database for the drill. Never use the production connection as the target for a restore test.

```sh
createdb --maintenance-db="$RESTORE_ADMIN_URL" "$RESTORE_DATABASE_NAME"
pg_restore --exit-on-error --no-owner --dbname="$RESTORE_DATABASE_URL" "$BACKUP_FILE"
```

Then run `python -m alembic upgrade head` from `apps/api` using the restored database URL, start the API against that database, and check `/ready`. Use a restricted temporary account to confirm staff pages can read records. Delete the drill database and temporary backup copy after the result is recorded.

If the restore uses an already-populated test database, `pg_restore --clean --if-exists` drops objects before restoring. Only use it when that test database is disposable and its URL has been checked carefully.

## SQLite Compose data

For local Compose data, create a SQLite-consistent backup using SQLite's online backup API while the container is running:

```sh
docker compose exec -T api python -c 'import sqlite3; source=sqlite3.connect("/data/sholit.db"); target=sqlite3.connect("/tmp/sholit-backup.db"); source.backup(target); target.close(); source.close()'
docker compose cp api:/tmp/sholit-backup.db ./sholit-backup.db
```

Keep that file private. A production deployment should use PostgreSQL and its provider's automated encrypted backups rather than relying on the local Compose volume.

## Recovery record

Record the backup timestamp, database environment, restore duration, `/ready` result, and the operator who ran the drill. Do not place credentials, inquiry contents, or resume data in the record. Assign a recovery owner and repeat the drill at least quarterly and after database-provider changes.
