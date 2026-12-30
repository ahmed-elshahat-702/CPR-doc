import { openDatabaseAsync } from 'expo-sqlite';

import {
  DATABASE_NAME,
  initializeDatabase,
  type Database,
} from './migrations';

export {
  DATABASE_NAME,
  initializeDatabase,
  migrateDatabase,
  SCHEMA_VERSION,
  type Database,
} from './migrations';

export async function openAppDatabase(): Promise<Database> {
  const db = await openDatabaseAsync(DATABASE_NAME);
  await initializeDatabase(db);
  return db;
}
