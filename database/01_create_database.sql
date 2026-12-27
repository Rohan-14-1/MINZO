-- 01_create_database.sql
-- Creates the minzo_store PostgreSQL database if it does not already exist.
-- Run as a superuser (e.g. postgres) against the default 'postgres' database:
--   psql -h 127.0.0.1 -U postgres -f database/01_create_database.sql

SELECT 'CREATE DATABASE minzo_store'
WHERE NOT EXISTS (
  SELECT FROM pg_database WHERE datname = 'minzo_store'
)\gexec
