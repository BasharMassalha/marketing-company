import "server-only";

import fs from "node:fs";
import path from "node:path";

import type {
  BrandRecord,
  DailyRecord,
  FlagRecord,
  MetaRecord,
  WeekRecord,
} from "@/lib/types";

const CLEAN_DIR = path.join(process.cwd(), "data", "clean");

function readJson<T>(filename: string): T {
  const full = path.join(CLEAN_DIR, filename);
  if (!fs.existsSync(full)) {
    throw new Error(
      `Missing ${filename}. Run \`npm run data:clean\` before starting the app.`,
    );
  }
  return JSON.parse(fs.readFileSync(full, "utf8")) as T;
}

export function getMeta(): MetaRecord {
  return readJson<MetaRecord>("meta.json");
}

export function getBrands(): BrandRecord[] {
  return readJson<BrandRecord[]>("brands.json");
}

export function getBrand(slug: string): BrandRecord | undefined {
  return getBrands().find((b) => b.slug === slug);
}

export function getWeeks(brandSlug?: string): WeekRecord[] {
  const weeks = readJson<WeekRecord[]>("weeks.json");
  if (!brandSlug) return weeks;
  return weeks.filter((w) => w.brand === brandSlug);
}

export function getDaily(brandSlug?: string): DailyRecord[] {
  const daily = readJson<DailyRecord[]>("daily.json");
  if (!brandSlug) return daily;
  return daily.filter((d) => d.brand === brandSlug);
}

export function getFlags(brandSlug?: string): FlagRecord[] {
  const flags = readJson<FlagRecord[]>("flags.json");
  if (!brandSlug) return flags;
  return flags.filter((f) => f.brand === brandSlug);
}
