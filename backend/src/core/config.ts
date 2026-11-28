import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

function parseCsvList(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback;
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET || (nodeEnv === "production" ? "" : "pidrop-local-dev-secret-change-me");

if (nodeEnv === "production" && !jwtSecret) {
  throw new Error("JWT_SECRET environment variable must be set in production.");
}

export const Config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv,
  piApiBaseUrl: (process.env.PI_API_BASE_URL || "https://api.minepi.com/v2").replace(/\/+$/, ""),
  piAppStudioAuthUrl:
    process.env.PI_APPSTUDIO_AUTH_URL ||
    "https://backend.appstudio-u7cm9zhmha0ruwv8.piappengine.com/pi/auth/v1/login",
  piNetworkApiKey: process.env.PI_NETWORK_API_KEY || "",
  piWalletSeed: process.env.PI_WALLET_SEED || "",
  payoutMinPi: 0.1,
  payoutMaxSinglePi: Number(process.env.PI_PAYOUT_MAX_SINGLE_PI || 500),
  payoutDailyLimitPi: Number(process.env.PI_PAYOUT_DAILY_LIMIT_PI || 2000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  sqliteDbPath: path.resolve(process.cwd(), process.env.SQLITE_DB_PATH || "./data/pidrop.sqlite"),
  storageDir: path.resolve(process.cwd(), process.env.STORAGE_DIR || "./storage/uploads"),
  corsAllowedOrigins: parseCsvList(process.env.CORS_ALLOWED_ORIGINS, [
    "http://localhost:5173",
    "https://sandbox.minepi.com",
  ]),
} as const;
