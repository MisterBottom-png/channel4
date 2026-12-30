#!/bin/bash
# usage: queue.sh DATA JOBS_FILE WORKERS   (one training command line per row; finished rows are skipped)
D=$1; mkdir -p $D/logs
xargs -a $2 -P $3 -d '\n' -I{} bash -c 'n=$(echo "{}" | tr " =[]{}\":," "_________" | cut -c1-120); [ -f '$D'/logs/$n.done ] || { '${PY:-python}' train.py '$D' {} > '$D'/logs/$n.log 2>&1 && touch '$D'/logs/$n.done; }'
