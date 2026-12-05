-- FoodForThought: one-time local MySQL setup (run as root).
-- Paste CREATE DATABASE into the Progress Report 3 DDL section as well.
--
-- Run this once, then 01_foodforthought.sql (tables, procedures, event and
-- seed data) whenever you want a fresh database.
-- SQLTools: connection "FoodForThought" (root, 127.0.0.1:33060, xprotocol).

CREATE DATABASE IF NOT EXISTS foodforthought;

CREATE USER IF NOT EXISTS 'fft_app'@'localhost' IDENTIFIED BY 'change-me';
CREATE USER IF NOT EXISTS 'fft_app'@'127.0.0.1' IDENTIFIED BY 'change-me';

GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON foodforthought.* TO 'fft_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON foodforthought.* TO 'fft_app'@'127.0.0.1';

FLUSH PRIVILEGES;
