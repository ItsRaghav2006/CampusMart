#!/bin/sh
set -eu
# All application writers must be stopped before this job starts.
test ! -e /backup/catalog.archive.gz
test ! -e /backup/uploads.tar
mongodump --uri="$MONGO_URI" --gzip --archive=/backup/catalog.archive.gz
tar -C /uploads -cf /backup/uploads.tar .
cd /backup
sha256sum catalog.archive.gz uploads.tar > SHA256SUMS
