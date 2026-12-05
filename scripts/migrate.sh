#!/usr/bin/env sh
set -eu

# 1. Tạo bảng & enum bằng Prisma
cd apps/api
npx prisma db push --schema=../../prisma/schema.prisma --skip-generate

# 2. Áp dụng trigger bất biến & ràng buộc CHECK / NULLS NOT DISTINCT
npx prisma db execute --schema=../../prisma/schema.prisma --file=../../prisma/sql/002_immutability_and_constraints.sql

echo "Migration và ràng buộc bất biến đã được áp dụng thành công."
