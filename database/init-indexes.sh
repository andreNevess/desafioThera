#!/bin/sh
set -eu
for migration in /migrations/*.sql; do
  [ -f "$migration" ] || continue
  psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 --file "$migration"
done
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 --command 'ANALYZE;'
