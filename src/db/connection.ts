import Database from 'better-sqlite3';

const databasePath = getDatabasePath();

export const db = new Database(databasePath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function getDatabasePath(): string {
    if (process.env.DATABASE_PATH) {
        return process.env.DATABASE_PATH;
    }

    if (process.env.NODE_ENV === 'test') {
        return ':memory:';
    }

    return './memory.db';
}
