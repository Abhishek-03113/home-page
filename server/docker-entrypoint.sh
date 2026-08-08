#!/bin/sh
set -eu

# Bind-mounted ./data is often owned by the host user. Ensure the app user can
# write SQLite + WAL files before dropping privileges.
mkdir -p /app/data
chown -R ap3x:ap3x /app/data

exec su-exec ap3x "$@"
