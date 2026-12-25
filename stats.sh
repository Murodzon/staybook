#!/bin/sh
# Статистика на сервере: sh stats.sh            — за 24 часа
#                       sh stats.sh "7 days ago" — за другой срок
cd "$(dirname "$0")" || exit 1
since="${1:-24 hours ago}"
journalctl CONTAINER_NAME=staybook-prod-app-1 --since "$since" -o cat --no-pager |
  docker compose -f docker-compose.prod.yml exec -T app node dist/stats-cli.js
