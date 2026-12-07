'use strict';
// SQLite storage using Node's built-in driver (no native modules to compile).
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

function open(dataDir) {
  const db = new DatabaseSync(path.join(dataDir, 'wispwoods.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL,
      admin INTEGER NOT NULL DEFAULT 0, pw TEXT NOT NULL, email TEXT, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, profile TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, version TEXT NOT NULL,
      latest TEXT, repo TEXT NOT NULL, pinned TEXT, thumbnail TEXT, features TEXT,
      added INTEGER NOT NULL, updated INTEGER NOT NULL, status TEXT);
    CREATE TABLE IF NOT EXISTS saves (
      profile TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, game TEXT NOT NULL,
      data TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (profile, game));
    CREATE TABLE IF NOT EXISTS scores (
      profile TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, game TEXT NOT NULL,
      score REAL NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (profile, game));
    CREATE TABLE IF NOT EXISTS played (
      profile TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, game TEXT NOT NULL,
      at INTEGER NOT NULL, PRIMARY KEY (profile, game));
  `);
  return db;
}

module.exports = { open };
