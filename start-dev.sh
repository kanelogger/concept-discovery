#!/bin/sh
set -eu

usage='用法：./start-dev.sh [start|stop|restart]'
if [ "$#" -gt 1 ]; then
  printf '%s\n' "$usage" >&2
  exit 2
fi

CDPATH='' cd -- "$(dirname -- "$0")"
case "${1-start}" in
  start|restart) exec npm start ;;
  stop) exec npm stop ;;
  -h|--help) printf '%s\n' "$usage" ;;
  *) printf '%s\n' "$usage" >&2; exit 2 ;;
esac
