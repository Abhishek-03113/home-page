import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_ROOT = process.env.DATA_PATH ?? path.resolve(__dirname, "../../data");
const PROJECT_ROOT = path.resolve(__dirname, "../../");

export const WALLPAPERS_DIR = path.join(DATA_ROOT, "assets", "wallpapers");
export const FAVICONS_DIR = path.join(DATA_ROOT, "assets", "favicons");
export const DEFAULT_LOCAL_FAVICON = path.join(PROJECT_ROOT, "public", "favicon.svg");

export function ensureAssetDirs() {
  fs.mkdirSync(WALLPAPERS_DIR, { recursive: true });
  fs.mkdirSync(FAVICONS_DIR, { recursive: true });
}

export const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";

/** Long-lived cache that still revalidates on hard refresh (no immutable). */
export const WALLPAPER_CACHE = "public, max-age=31536000, must-revalidate";

/** Max wallpaper upload size — keep nginx `client_max_body_size` above this. */
export const MAX_WALLPAPER_BYTES = 5 * 1024 * 1024;
