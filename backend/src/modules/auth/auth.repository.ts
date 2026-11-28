import { getDatabase } from "../../models/database";

export interface UserRecord {
  id: number;
  pi_uid: string;
  username: string;
  created_at: string;
  updated_at: string;
}

export class AuthRepository {
  static upsertPioneer(piUid: string, username: string): UserRecord {
    const db = getDatabase();
    return db
      .prepare(
        `INSERT INTO users (pi_uid, username, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(pi_uid) DO UPDATE SET
           username = excluded.username,
           updated_at = datetime('now')
         RETURNING id, pi_uid, username, created_at, updated_at`
      )
      .get(piUid, username) as UserRecord;
  }

  static findById(id: number): UserRecord | undefined {
    const db = getDatabase();
    return db
      .prepare("SELECT id, pi_uid, username, created_at, updated_at FROM users WHERE id = ?")
      .get(id) as UserRecord | undefined;
  }

  static findByUsername(username: string): UserRecord | undefined {
    const db = getDatabase();
    return db
      .prepare("SELECT id, pi_uid, username, created_at, updated_at FROM users WHERE LOWER(username) = LOWER(?)")
      .get(username) as UserRecord | undefined;
  }
}
