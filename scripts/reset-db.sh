#!/usr/bin/env bash
set -euo pipefail

# Baca variabel dari .env jika ada, lalu fallback ke default compose.yaml
if [ -f .env ]; then
	set -a
	# shellcheck disable=SC1091
	. ./.env
	set +a
fi

DB_NAME="${DB_NAME:-moocoffee_dev}"
MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-example}"

echo "Mereset tabel aplikasi di database '${DB_NAME}' (service 'db')..."

# Pastikan service db aktif
docker compose up -d db

# Tunggu sampai mysqld siap menerima koneksi
until docker compose exec -T db mysqladmin ping -h 127.0.0.1 -uroot -p"${MYSQL_ROOT_PASSWORD}" --silent >/dev/null 2>&1; do
	sleep 1
done

# Pastikan database ada, lalu drop khusus tabel aplikasi (aman walau DB_NAME=mysql)
docker compose exec -T db mysql -h 127.0.0.1 -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "
  CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  USE \`${DB_NAME}\`;
  SET FOREIGN_KEY_CHECKS = 0;
  DROP TABLE IF EXISTS order_items, orders, menu_items, admin_sessions, admin_users;
  SET FOREIGN_KEY_CHECKS = 1;
"

echo "Tabel di database '${DB_NAME}' berhasil di-reset. Jalankan/restart app.js untuk membuat ulang tabel & seed."
