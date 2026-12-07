#!/bin/sh
set -eu

sqlcmd=/opt/mssql-tools18/bin/sqlcmd
if [ ! -x "$sqlcmd" ]; then
  sqlcmd=/opt/mssql-tools/bin/sqlcmd
fi
export SQLCMDPASSWORD="$MSSQL_SA_PASSWORD"

query() {
  "$sqlcmd" -S 127.0.0.1 -U sa -C -b -l 2 "$@"
}

if [ "${1:-}" = '--check' ]; then
  query -d sql_studio_demo -Q 'SET NOCOUNT ON; SELECT TOP (1) order_no FROM dbo.v_order_summary;' >/dev/null
  exit
fi

attempts=0
until query -d master -Q 'SELECT 1;' >/dev/null 2>&1; do
  attempts=$((attempts + 1))
  if [ "$attempts" -ge 60 ]; then
    query -d master -Q 'SELECT 1;' >&2
    exit 1
  fi
  sleep 2
done

query -d master -f 65001 -i /fixtures/init.sql
