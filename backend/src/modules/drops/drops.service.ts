import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { IRequest } from "../../@types/interfaces";
import { Config } from "../../core/config";
import { HTTP_CODES } from "../../core/httpCodes";
import { slugify, throwError } from "../../core/utils";
import { DROP_CATEGORIES } from "./drops.schema";
import { DropRow, DropsRepository } from "./drops.repository";

function formatDropDto(row: DropRow, unlockedIds?: Set<number>, currentUserId?: number) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    category: row.category,
    pricePi: row.price_pi,
    creatorUsername: row.creator_username,
    previewExcerpt: row.preview_excerpt,
    fileName: row.file_name,
    fileSizeBytes: row.file_size_bytes,
    downloadCount: row.download_count,
    createdAt: row.created_at,
    unlocked: Boolean(
      (unlockedIds && unlockedIds.has(row.id)) || (currentUserId && row.creator_id === currentUserId)
    ),
  };
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "-");
  return base || "drop-asset.txt";
}

function inferMimeType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === ".json") return "application/json; charset=utf-8";
  if (ext === ".csv") return "text/csv; charset=utf-8";
  if (ext === ".md") return "text/markdown; charset=utf-8";
  return "text/plain; charset=utf-8";
}

export class DropsService {
  static async listDrops(req: IRequest) {
    const { category, q } = (req.query || {}) as { category?: string; q?: string };
    const drops = DropsRepository.list({ category, q });
    const unlockedIds = req.user ? DropsRepository.getUnlockedDropIdsForUser(req.user.id) : undefined;

    return {
      data: {
        categories: ["All", ...DROP_CATEGORIES],
        items: drops.map((row) => formatDropDto(row, unlockedIds, req.user?.id)),
      },
    };
  }

  static async getDrop(req: IRequest) {
    const { id } = req.params as { id: string };
    const drop = DropsRepository.findBySlugOrId(id);
    if (!drop) {
      throwError("Digital drop not found.", HTTP_CODES.NOT_FOUND);
    }

    const unlocked = req.user
      ? drop.creator_id === req.user.id || DropsRepository.hasEntitlement(req.user.id, drop.id)
      : false;

    const unlockedSet = unlocked ? new Set<number>([drop.id]) : undefined;
    return {
      data: formatDropDto(drop, unlockedSet, req.user?.id),
    };
  }

  static async getLibrary(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }
    const drops = DropsRepository.listLibraryForUser(req.user.id);
    const unlockedSet = new Set(drops.map((d) => d.id));
    return {
      data: {
        items: drops.map((row) => formatDropDto(row, unlockedSet, req.user?.id)),
      },
    };
  }

  static async createDrop(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }

    const body = req.body as {
      title: string;
      tagline: string;
      description: string;
      category: string;
      pricePi: number;
      previewExcerpt: string;
      fileName: string;
      fileContent: string;
    };

    const safeFileName = sanitizeFileName(body.fileName);
    const uniqueSuffix = crypto.randomBytes(3).toString("hex");
    const slug = `${slugify(body.title) || "drop"}-${uniqueSuffix}`;

    fs.mkdirSync(Config.storageDir, { recursive: true });
    const storedName = `${slug}-${safeFileName}`;
    const storagePath = path.resolve(Config.storageDir, storedName);
    if (!storagePath.startsWith(path.resolve(Config.storageDir))) {
      throwError("Invalid asset file path.", HTTP_CODES.BAD_REQUEST);
    }

    fs.writeFileSync(storagePath, body.fileContent, "utf8");
    const stat = fs.statSync(storagePath);

    const created = DropsRepository.create({
      slug,
      title: body.title.trim(),
      tagline: body.tagline.trim(),
      description: body.description.trim(),
      category: body.category,
      pricePi: Number(body.pricePi.toFixed(4)),
      creatorId: req.user.id,
      previewExcerpt: body.previewExcerpt.trim(),
      fileName: safeFileName,
      fileMime: inferMimeType(safeFileName),
      fileSizeBytes: stat.size,
      storagePath,
    });

    return {
      code: HTTP_CODES.CREATED,
      message: "Digital drop published successfully",
      data: formatDropDto(created, new Set([created.id]), req.user.id),
    };
  }

  static resolveAuthorizedDownload(userId: number, identifier: string): {
    filePath: string;
    fileName: string;
    fileMime: string;
    dropId: number;
  } {
    const drop = DropsRepository.findBySlugOrId(identifier);
    if (!drop) {
      throwError("Digital drop not found.", HTTP_CODES.NOT_FOUND);
    }

    const isCreator = drop.creator_id === userId;
    const isEntitled = isCreator || DropsRepository.hasEntitlement(userId, drop.id);
    if (!isEntitled) {
      throwError("Purchase required before downloading this digital drop.", HTTP_CODES.FORBIDDEN);
    }

    const resolvedStorageRoot = path.resolve(Config.storageDir);
    const resolvedFilePath = path.resolve(drop.storage_path);
    if (!resolvedFilePath.startsWith(resolvedStorageRoot) || !fs.existsSync(resolvedFilePath)) {
      throwError("Digital drop asset file is currently unavailable on storage.", HTTP_CODES.NOT_FOUND);
    }

    DropsRepository.incrementDownloadCount(drop.id);
    return {
      filePath: resolvedFilePath,
      fileName: drop.file_name,
      fileMime: drop.file_mime,
      dropId: drop.id,
    };
  }
}
