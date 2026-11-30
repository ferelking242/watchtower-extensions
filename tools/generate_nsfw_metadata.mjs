#!/usr/bin/env node
/**
 * generate_nsfw_metadata.mjs — Fills the adult catalogue with real metadata.
 *
 * For every entry flagged `isNsfw`, this script:
 *
 *   adultTags     classifies the source through `tools/adult_taxonomy.mjs`
 *                 (The Porn Dude root category, plus unambiguous brand-name
 *                 tokens; notes and paths only for sources it does not list)
 *                 and stores the result on the entry. Tags are still generated
 *                 by `generate_tags.mjs`, which merges this field, so the
 *                 `tags` array stays a pure derivation.
 *
 *   descriptions  replaces the generic "free adult streaming, 18+ only" blurb
 *                 with the review summary the source's own The Porn Dude page
 *                 publishes in each locale (`data/porndude_descriptions.json`).
 *                 Locales The Porn Dude does not publish are kept, so an entry
 *                 never loses a translation it already had. `es_419`/`pt_BR`
 *                 reuse their base language.
 *
 *   notes         the English one-liner shown by older app builds and used as
 *                 the fallback when a locale has no summary.
 *
 * Sources The Porn Dude does not list keep their existing descriptions: the
 * script never invents a review. Their adult tags come from unambiguous name
 * tokens, so they are not left unclassified without evidence.
 *
 * Usage:
 *   node tools/generate_nsfw_metadata.mjs --dry-run
 *   node tools/generate_nsfw_metadata.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { adultTagsFor } from "./adult_taxonomy.mjs";
import { orderTags } from "./catalog_taxonomy.mjs";
import { cleanDescription } from "./fetch_porndude.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const DRY_RUN = process.argv.includes("--dry-run");
const INDEX_FILES = ["index/watch.json", "index/manga.json"];
const TPD_LOCALES = ["en", "fr", "es", "de", "it", "pt", "ru", "zh"];
const LOCALE_ALIASES = { es_419: "es", pt_br: "pt" };

const sites = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data/porndude_sites.json"), "utf8"),
);
const descriptionsFile = path.join(ROOT, "data/porndude_descriptions.json");
const descriptions = fs.existsSync(descriptionsFile)
  ? JSON.parse(fs.readFileSync(descriptionsFile, "utf8"))
  : {};

const normalizeName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const hostOf = (url) => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};

const sitesByHost = new Map();
const sitesByName = new Map();
for (const site of sites) {
  const host = site.host;
  if (host) {
    const current = sitesByHost.get(host);
    if (!current || site.categories.length > current.categories.length) {
      sitesByHost.set(host, site);
    }
  }
  const key = normalizeName(site.name);
  if (key) {
    const list = sitesByName.get(key) ?? [];
    list.push(site);
    sitesByName.set(key, list);
  }
}

function matchSite(entry) {
  const byHost = sitesByHost.get(hostOf(entry.baseUrl));
  if (byHost) return byHost;
  const candidates = sitesByName.get(normalizeName(entry.name)) ?? [];
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) {
    return [...candidates].sort(
      (a, b) => b.categories.length - a.categories.length,
    )[0];
  }
  return null;
}

/** Source file an index entry points at, or null. */
function sourceFileFor(entry) {
  const url = typeof entry.sourceCodeUrl === "string" ? entry.sourceCodeUrl : "";
  const relative = url.match(/@[^/]+\/(src\/[^?#\s]+)/)?.[1];
  if (!relative) return null;
  const absolute = path.join(ROOT, decodeURIComponent(relative));
  return fs.existsSync(absolute) ? absolute : null;
}

function localizedDescriptions(site) {
  const published = descriptions[site?.id] ?? {};
  const result = {};
  for (const locale of TPD_LOCALES) {
    const value = cleanDescription(published[locale] ?? "");
    if (value) result[locale] = value;
  }
  if (!result.en) {
    const fallback = cleanDescription(site?.description ?? "");
    if (fallback) result.en = fallback;
  }
  for (const [alias, base] of Object.entries(LOCALE_ALIASES)) {
    if (result[base]) result[alias] = result[base];
  }
  return result;
}

let changedEntries = 0;
let matchedEntries = 0;

for (const relative of INDEX_FILES) {
  const file = path.join(ROOT, relative);
  const entries = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const entry of entries) {
    if (entry.isNsfw !== true) continue;
    const source = sourceFileFor(entry);
    const code = source ? fs.readFileSync(source, "utf8") : "";
    const site = matchSite(entry);
    const tags = new Set(
      adultTagsFor({
        categories: site?.categories ?? [],
        name: entry.name,
        notes: entry.notes ?? "",
        sourcePath: source ? path.relative(ROOT, source) : "",
        lang: entry.lang ?? "",
      }),
    );
    // An NSFW reading catalogue is hentai by definition; the source cannot be
    // anything else. This is a fact of the catalogue, not a name guess.
    if ([0, 2].includes(entry.itemType)) {
      tags.add("hentai");
      tags.delete("cartoon");
    }
    const ordered = orderTags([...tags]);
    if (ordered.length) entry.adultTags = ordered;
    else delete entry.adultTags;

    if (site) {
      matchedEntries++;
      // Keep locales The Porn Dude does not publish (Arabic, Japanese, Thai…):
      // they are already written, and dropping them would silently regress the
      // card to English for those users. The Porn Dude text wins where it exists.
      const localized = {
        ...(entry.descriptions ?? {}),
        ...localizedDescriptions(site),
      };
      if (Object.keys(localized).length) {
        entry.descriptions = localized;
        if (localized.en) {
          entry.notes =
            localized.en.length > 200
              ? `${localized.en.slice(0, 197).trimEnd()}…`
              : localized.en;
        }
      }
    }
    changedEntries++;
  }
  if (!DRY_RUN) {
    fs.writeFileSync(file, `${JSON.stringify(entries, null, 2)}\n`);
  }
}

console.log(
  `   ${changedEntries} NSFW entries, ${matchedEntries} matched to The Porn Dude${
    DRY_RUN ? " (dry run)" : ""
  }`,
);
