import { getDatabase } from "../../models/database";

export interface DropRow {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: string;
  price_pi: number;
  creator_id: number;
  creator_username: string;
  preview_excerpt: string;
  file_name: string;
  file_mime: string;
  file_size_bytes: number;
  storage_path: string;
  download_count: number;
  created_at: string;
}

export interface CreateDropInput {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: string;
  pricePi: number;
  creatorId: number;
  previewExcerpt: string;
  fileName: string;
  fileMime: string;
  fileSizeBytes: number;
  storagePath: string;
}

const BASE_SELECT = `
  SELECT
    d.id, d.slug, d.title, d.tagline, d.description, d.category,
    d.price_pi, d.creator_id, u.username AS creator_username,
    d.preview_excerpt, d.file_name, d.file_mime, d.file_size_bytes,
    d.storage_path, d.download_count, d.created_at
  FROM drops d
  INNER JOIN users u ON u.id = d.creator_id
  WHERE d.is_published = 1
`;

export class DropsRepository {
  static list(filters: { category?: string; q?: string }): DropRow[] {
    const db = getDatabase();
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (filters.category && filters.category !== "All") {
      clauses.push("d.category = ?");
      params.push(filters.category);
    }

    if (filters.q) {
      clauses.push("(LOWER(d.title) LIKE ? OR LOWER(d.tagline) LIKE ? OR LOWER(u.username) LIKE ?)");
      const pattern = `%${filters.q.toLowerCase()}%`;
      params.push(pattern, pattern, pattern);
    }

    const whereExtra = clauses.length ? ` AND ${clauses.join(" AND ")}` : "";
    return db.prepare(`${BASE_SELECT}${whereExtra} ORDER BY d.created_at DESC, d.id DESC`).all(...params) as DropRow[];
  }

  static findBySlugOrId(identifier: string): DropRow | undefined {
    const db = getDatabase();
    const numericId = /^\d+$/.test(identifier) ? Number(identifier) : -1;
    return db
      .prepare(`${BASE_SELECT} AND (d.slug = ? OR d.id = ?) LIMIT 1`)
      .get(identifier, numericId) as DropRow | undefined;
  }

  static getUnlockedDropIdsForUser(userId: number): Set<number> {
    const db = getDatabase();
    const rows = db
      .prepare("SELECT drop_id FROM entitlements WHERE user_id = ?")
      .all(userId) as Array<{ drop_id: number }>;
    return new Set(rows.map((r) => r.drop_id));
  }

  static hasEntitlement(userId: number, dropId: number): boolean {
    const db = getDatabase();
    const row = db
      .prepare("SELECT 1 as ok FROM entitlements WHERE user_id = ? AND drop_id = ? LIMIT 1")
      .get(userId, dropId);
    return Boolean(row);
  }

  static listLibraryForUser(userId: number): DropRow[] {
    const db = getDatabase();
    return db
      .prepare(
        `SELECT
          d.id, d.slug, d.title, d.tagline, d.description, d.category,
          d.price_pi, d.creator_id, u.username AS creator_username,
          d.preview_excerpt, d.file_name, d.file_mime, d.file_size_bytes,
          d.storage_path, d.download_count, d.created_at
        FROM entitlements e
        INNER JOIN drops d ON d.id = e.drop_id
        INNER JOIN users u ON u.id = d.creator_id
        WHERE e.user_id = ?
        ORDER BY e.granted_at DESC`
      )
      .all(userId) as DropRow[];
  }

  static create(input: CreateDropInput): DropRow {
    const db = getDatabase();
    const inserted = db
      .prepare(
        `INSERT INTO drops (
          slug, title, tagline, description, category, price_pi, creator_id,
          preview_excerpt, file_name, file_mime, file_size_bytes, storage_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING id`
      )
      .get(
        input.slug,
        input.title,
        input.tagline,
        input.description,
        input.category,
        input.pricePi,
        input.creatorId,
        input.previewExcerpt,
        input.fileName,
        input.fileMime,
        input.fileSizeBytes,
        input.storagePath
      ) as { id: number };

    return this.findBySlugOrId(String(inserted.id))!;
  }

  static incrementDownloadCount(dropId: number): void {
    const db = getDatabase();
    db.prepare("UPDATE drops SET download_count = download_count + 1 WHERE id = ?").run(dropId);
  }
}
