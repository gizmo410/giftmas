#!/bin/sh
# Runs a pipeline command, then cleans generated files even when it fails.
set -u

"$@"
status=$?

sh "$(CDPATH= cd -- "$(dirname "$0")" && pwd)/clean-pipeline.sh"
clean_status=$?

if [ "$status" -ne 0 ]; then
  exit "$status"
fi
exit "$clean_status"
