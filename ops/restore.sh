#!/bin/sh
set -eu
test "$MAIL_MODE" = disabled
cd /backup
sha256sum -c SHA256SUMS
mongosh "$MONGO_URI" --quiet --eval 'if (db.getCollectionNames().length) throw Error("Restore requires an empty database")'
test -z "$(ls -A /uploads)"
mongorestore --uri="$MONGO_URI" --gzip --archive=/backup/catalog.archive.gz --nsInclude='campusmart.*' --stopOnError
tar -C /uploads -xf uploads.tar
chown -R 1000:1000 /uploads
