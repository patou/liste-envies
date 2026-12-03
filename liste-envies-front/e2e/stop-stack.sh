#!/usr/bin/env bash
cd "$(dirname "$0")/.run" 2>/dev/null || exit 0
for f in backend datastore auth; do [ -f $f.pid ] && kill "$(cat $f.pid)" 2>/dev/null; rm -f $f.pid; done
pkill -f CloudDatastore.jar 2>/dev/null; pkill -f 'firebase.*emulators' 2>/dev/null
exit 0
