#!/usr/bin/env node
/**
 * fetch_porndude.mjs — Builds the adult classification snapshot.
 *
 * The Marketplace needs a category for every 18+ source. The Porn Dude already
 * curates that taxonomy, so the catalogue reuses it instead of inventing one
 * from domain names.
 *
 * Two files are produced, both committed so a normal build is offline:
 *
 *   data/porndude_sites.json
 *     One record per site, taken from its *root* review only:
 *     { id, name, host, url, review, categories[], description }.
 *     Niche sub-page reviews ("XNXX Double Penetration") are ignored: a big
 *     tube appears in dozens of them and would end up tagged with everything.
 *
 *   data/porndude_descriptions.json
 *     { "<site id>": { en: "...", fr: "...", ... } }, the review summary the
 *     site itself publishes in each locale (og:description). These are real
 *     reviews, not machine translations, and are used verbatim after cleanup.
 *
 * Usage:
 *   node tools/fetch_porndude.mjs                  # categories only
 *   node tools/fetch_porndude.mjs --descriptions   # + localised summaries
 *
 * The site rate-limits aggressively (HTTP 429). Keep the concurrency low; the
 * cache under .cache/porndude makes the run resumable.
 */
import fs from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, ".cache", "porndude");
const DATA = path.join(ROOT, "data");
const WITH_DESCRIPTIONS = process.argv.includes("--descriptions");
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";
const SITE = "https://theporndude.com";
const LANGS = ["en", "fr", "es", "de", "it", "pt", "ru", "zh"];
const LANG_PREFIXES = new Set([
  "ar", "cs", "da", "de", "el", "es", "fi", "fr", "he", "hi", "hr", "hu",
  "id", "it", "ja", "ko", "nl", "no", "pl", "pt", "ro", "ru", "sl", "sv",
  "th", "tr", "vi", "zh",
]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function cachePath(key) {
  const file = path.join(CACHE, encodeURIComponent(key));
  return file;
}

async function fetchText(url, { cacheKey = url, retries = 5 } = {}) {
  const file = cachePath(cacheKey);
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": UA,
          "Accept-Language": "en-US,en;q=0.9",
          "Accept-Encoding": "gzip",
        },
      });
      if (response.status === 404) {
        fs.writeFileSync(file, "");
        return "";
      }
      if (!response.ok) {
        const wait = response.status === 429 ? 5000 : 2000;
        await sleep(wait * (attempt + 1) + Math.random() * 2000);
        continue;
      }
      let buffer = Buffer.from(await response.arrayBuffer());
      if (response.headers.get("content-encoding") === "gzip") {
        buffer = gunzipSync(buffer);
      }
      const text = buffer.toString("utf8");
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(file, text);
      await sleep(250 + Math.random() * 300);
      return text;
    } catch {
      await sleep(2000 * (attempt + 1));
    }
  }
  console.warn(`  ! could not fetch ${url}`);
  return "";
}

async function pool(items, worker, concurrency = 3) {
  let cursor = 0;
  const runners = Array.from({ length: concurrency }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      await worker(items[index], index);
    }
  });
  await Promise.all(runners);
}

function decodeEntities(text) {
  return text
    .replace(/&#0*39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function stripTags(text) {
  return decodeEntities(text.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Trims a review summary to a readable card blurb.
 *
 * The meta description is cut mid-sentence by the site. Keeping that fragment
 * looks like a bug, so the text is cut at the last sentence end that fits, or
 * at a word boundary with an ellipsis. Keyword lists (some locales publish
 * "XXNX, XNXC, XNNX…") are rejected outright.
 */
export function cleanDescription(raw) {
  let text = stripTags(raw || "");
  if (!text) return "";
  if (text.length < 40) return "";
  const letters = (text.match(/[A-Za-zÀ-ÿ\u0400-\u04ff\u0600-\u06ff\u4e00-\u9fff]/g) ?? []).length;
  if (letters < 25) return "";
  const commas = (text.match(/,/g) ?? []).length;
  if (commas > 6 && !/[.!?。！？]/.test(text)) return "";
  if (/^[A-Z0-9\s,.'-]+$/.test(text) && commas > 2) return "";
  text = text.replace(/\s+([,.;:!?])/g, "$1");
  const endsCleanly = /[.!?。！？…][)"'»”]?$/.test(text);
  if (!endsCleanly) {
    const lastStop = Math.max(
      text.lastIndexOf(". "),
      text.lastIndexOf("! "),
      text.lastIndexOf("? "),
      text.lastIndexOf("。"),
      text.lastIndexOf("！"),
      text.lastIndexOf("？"),
    );
    if (lastStop > 80) {
      text = text.slice(0, lastStop + 1);
    } else {
      const cut = text.lastIndexOf(" ");
      text = `${text.slice(0, cut > 0 ? cut : text.length).trimEnd()}…`;
    }
  }
  const limit = 260;
  if (text.length > limit) {
    const slice = text.slice(0, limit + 1);
    const lastStop = Math.max(
      slice.lastIndexOf(". "),
      slice.lastIndexOf("! "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf("。"),
      slice.lastIndexOf("！"),
      slice.lastIndexOf("？"),
    );
    if (lastStop > 100) {
      text = text.slice(0, lastStop + 1);
    } else {
      const cut = slice.lastIndexOf(" ");
      text = `${text.slice(0, cut > 0 ? cut : limit).trimEnd()}…`;
    }
  }
  return text.trim();
}

async function englishCategories() {
  const xml = await fetchText(`${SITE}/sitemap.category.0.xml`, {
    cacheKey: "sitemap.category.xml",
  });
  const paths = new Set();
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = new URL(match[1]);
    const parts = url.pathname.replace(/^\/|\/$/g, "").split("/");
    if (parts.length !== 1 || !parts[0]) continue;
    if (LANG_PREFIXES.has(parts[0])) continue;
    paths.add(parts[0]);
  }
  return [...paths].sort();
}

function parseCategoryPage(html, category) {
  const sites = [];
  const blocks = html.split(/<div class="review-card\s*"/).slice(1);
  for (const block of blocks) {
    const attrs = block.slice(0, block.indexOf(">"));
    const id = attrs.match(/data-site-id="(\d+)"/)?.[1];
    const external = attrs.match(/data-external-link="([^"]+)"/)?.[1];
    const review = attrs.match(/data-internal-link="([^"]+)"/)?.[1];
    if (!id || !external) continue;
    const url = decodeEntities(external);
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      continue;
    }
    // Root reviews only. A niche page links to /search/... or /categories/...
    // on the same tube; that is evidence for that sub-page, not for the site.
    // `pdude.link` is the site's own brand page, so it is kept even when the
    // path is not "/".
    const isBrandPage = parsed.hostname === "pdude.link";
    if (
      !isBrandPage &&
      (!["", "/"].includes(parsed.pathname) || parsed.search)
    ) {
      continue;
    }
    const name = stripTags(
      block.match(/<span class="review-card-name">\s*([\s\S]*?)<\/span>/)?.[1] ??
        hostOf(url),
    );
    const description = stripTags(
      block.match(/<div class="review-card-footer">([\s\S]*?)<\/div>/)?.[1] ?? "",
    );
    sites.push({
      id,
      name,
      host: hostOf(url),
      url,
      review: review ? decodeEntities(review) : "",
      category,
      description,
    });
  }
  return sites;
}

async function buildSites() {
  const categories = await englishCategories();
  console.log(`  ${categories.length} English category pages`);
  const byId = new Map();
  await pool(
    categories,
    async (category) => {
      const html = await fetchText(`${SITE}/${category}`, {
        cacheKey: `category/${category}.html`,
      });
      for (const site of parseCategoryPage(html, category)) {
        const current = byId.get(site.id);
        if (!current) {
          byId.set(site.id, { ...site, categories: [category] });
        } else {
          if (!current.categories.includes(category)) current.categories.push(category);
          if (!current.description && site.description) current.description = site.description;
        }
      }
    },
    2,
  );
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

async function addDescriptions(sites) {
  const result = {};
  const jobs = [];
  for (const site of sites) {
    const match = site.review.match(/theporndude\.com\/(?:[a-z]{2}\/)?(\d+)\/(.+)$/);
    if (!match) continue;
    for (const lang of LANGS) {
      const prefix = lang === "en" ? "" : `${lang}/`;
      jobs.push({
        siteId: site.id,
        lang,
        url: `${SITE}/${prefix}${match[1]}/${match[2]}`,
      });
    }
  }
  console.log(`  ${jobs.length} localised review summaries`);
  await pool(
    jobs,
    async (job) => {
      const html = await fetchText(job.url, {
        cacheKey: `review/${job.siteId}.${job.lang}.html`,
      });
      const meta = html.match(/<meta name="description" content="([^"]*)"/);
      const text = cleanDescription(meta?.[1] ?? "");
      if (!text) return;
      result[job.siteId] ??= {};
      result[job.siteId][job.lang] = text;
    },
    3,
  );
  return result;
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true });
  console.log("▶ The Porn Dude snapshot");
  const sites = await buildSites();
  fs.writeFileSync(
    path.join(DATA, "porndude_sites.json"),
    `${JSON.stringify(sites, null, 2)}\n`,
  );
  console.log(`   ${sites.length} root sites written`);
  if (WITH_DESCRIPTIONS) {
    const descriptions = await addDescriptions(sites);
    fs.writeFileSync(
      path.join(DATA, "porndude_descriptions.json"),
      `${JSON.stringify(descriptions, null, 2)}\n`,
    );
    console.log(`   ${Object.keys(descriptions).length} sites with descriptions`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
