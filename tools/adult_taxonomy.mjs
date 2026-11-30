#!/usr/bin/env node
/**
 * adult_taxonomy.mjs — Maps adult-catalogue evidence to marketplace tags.
 *
 * The marketplace vocabulary lives in `catalog_taxonomy.mjs`. This file only
 * answers one question: which adult tags does a given 18+ source really
 * deserve?
 *
 * Evidence, strongest first:
 *
 *   1. The canonical category The Porn Dude lists the site under. A site is
 *      classified from its *root* review only; the niche sub-page reviews
 *      ("XNXX Double Penetration") are deliberately ignored, because a big tube
 *      appears in dozens of them and would otherwise be tagged with everything.
 *   2. An unambiguous token in the extension name ("HentaiFox", "JAVDoe",
 *      "Analdin"). A brand name is evidence; a filter list is not.
 *   3. Notes and source path tokens, only when The Porn Dude has no root
 *      category for the site.
 *
 * `getFilterList()` / `CATEGORIES` are deliberately never read. They enumerate
 * every niche a tube hosts, which describes its search index rather than the
 * site: XNXX declares two dozen rails and would land in every shelf.
 *
 * The generated `adultTags` field records the result so it can be reviewed.
 */
import { isKnownTag, normalizeTag } from "./catalog_taxonomy.mjs";

/**
 * Canonical The Porn Dude category → marketplace tags.
 *
 * Only root categories are used. The table is intentionally explicit: a new
 * category on their side must be mapped here, otherwise it contributes no tag
 * rather than a guessed one.
 */
export const TPD_CATEGORY_TO_TAGS = {
  "top-porn-tube-sites": ["amateur"],
  "top-amateur-porn-sites": ["amateur"],
  "amateur-premium-sites": ["amateur"],
  "premium-amateur-porn-sites": ["amateur"],
  "top-sex-cam-sites": ["cams"],
  "free-sex-cam-sites": ["cams"],
  "free-cam-girl-video-sites": ["cams"],
  "live-anal-sex-cams": ["cams", "anal"],
  "live-bbw-sex-cams": ["cams", "bbw"],
  "live-bdsm-sex-cams": ["cams", "bdsm"],
  "live-ebony-sex-cams": ["cams", "ebony"],
  "live-granny-sex-cams": ["cams", "mature"],
  "live-indian-sex-cams": ["cams", "indian"],
  "live-latina-sex-cams": ["cams", "latina"],
  "live-mature-sex-cams": ["cams", "mature"],
  "live-squirt-cams": ["cams"],
  "live-teen-sex-cams": ["cams", "teen"],
  "live-trans-sex-cams": ["cams", "trans"],
  "live-voyeur-cams-sites": ["cams", "voyeur"],
  "top-asian-porn-tube-sites": ["asian"],
  "asian-porn-premium-sites": ["asian"],
  "top-ebony-porn-tube-sites": ["ebony"],
  "ebony-porn-premium-sites": ["ebony"],
  "top-latin-porn-tube-sites": ["latina"],
  "latin-porn-premium-sites": ["latina"],
  "top-indian-porn-tube-sites": ["indian"],
  "indian-porn-premium-sites": ["indian"],
  "top-arab-porn-tube-sites": ["arab"],
  "arab-porn-premium-sites": ["arab"],
  "top-fetish-porn-tube-sites": ["fetish"],
  "fetish-porn-premium-sites": ["fetish"],
  "top-scat-porn-tube-sites": ["fetish"],
  "scat-and-piss-premium-porn": ["fetish"],
  "hentai-streaming-sites": ["hentai"],
  "hentai-porn-sites": ["hentai"],
  "best-premium-hentai-sites": ["hentai"],
  "hentai-manga-sites": ["hentai"],
  "premium-hentai-manga-sites": ["hentai"],
  "manhwa-hentai-sites": ["hentai"],
  "best-porn-comic-sites": ["cartoon"],
  "premium-porn-comic-sites": ["cartoon"],
  "cartoon-porn-sites": ["cartoon"],
  "premium-cartoon-porn-sites": ["cartoon"],
  "3d-porn-sites": ["cartoon"],
  "best-gay-porn-sites": ["gay"],
  "best-shemale-porn-sites": ["trans"],
  "shemale-porn-premium-sites": ["trans"],
  "best-trans-onlyfans-models-reviews": ["trans", "onlyfans"],
  "trans-vr-porn-sites-reviews": ["trans", "vr"],
  "ftm-porn-sites-reviews": ["trans"],
  "best-lesbian-porn-sites": ["lesbian"],
  "lesbian-porn-premium-sites": ["lesbian"],
  "bisexual-porn-sites-reviews": ["bisexual"],
  "onlyfans-porn-sites": ["onlyfans", "amateur"],
  "free-onlyfans-accounts": ["onlyfans", "amateur"],
  "premium-onlyfans-sites": ["onlyfans"],
  "sites-like-onlyfans-reviews": ["onlyfans"],
  "premium-onlyfans-account": ["onlyfans"],
  "mature-porn-sites": ["mature"],
  "mature-porn-premium-sites": ["mature"],
  "granny-porn-sites": ["mature"],
  "premium-granny-porn-sites": ["mature"],
  "teen-porn-sites": ["teen"],
  "teen-porn-premium-sites": ["teen"],
  "bbw-porn-sites": ["bbw"],
  "premium-bbw-porn-sites": ["bbw"],
  "anal-porn-sites": ["anal"],
  "anal-porn-premium-sites": ["anal"],
  "double-penetration-sites-reviews": ["anal"],
  "best-vintage-porn-sites": ["vintage"],
  "vintage-porn-premium-sites": ["vintage"],
  "best-vr-porn-sites": ["vr"],
  "interactive-porn-sites-reviews": ["vr"],
  "interracial-porn-sites": ["interracial"],
  "premium-interracial-porn-sites": ["interracial"],
  "pov-porn-sites": ["pov"],
  "premium-pov-porn-sites": ["pov"],
  "creampie-porn-sites": ["creampie"],
  "premium-creampie-porn-sites": ["creampie"],
  "blowjob-porn-sites": ["blowjob"],
  "premium-blowjob-porn-sites": ["blowjob"],
  "threesome-porn-sites-reviews": ["threesome"],
  "gangbang-porn-sites": ["threesome"],
  "premium-gangbang-porn-sites": ["threesome"],
  "voyeur-porn-sites": ["voyeur"],
  "premium-voyeur-porn-sites": ["voyeur"],
  "hairy-pussy-porn-sites-reviews": ["hairy"],
  "cosplay-porn-sites-reviews": ["cosplay"],
  "ballbusting-porn-sites-reviews": ["bdsm"],
  "spanking-porn-sites-reviews": ["bdsm"],
  "pegging-porn-sites-reviews": ["bdsm"],
  "fisting-porn-sites-reviews": ["bdsm"],
  "facesitting-porn-sites-reviews": ["bdsm"],
  "tickling-porn-sites-reviews": ["bdsm"],
  "hypno-porn-sites-reviews": ["bdsm"],
  "joi-porn-sites-reviews": ["bdsm"],
  "porn-picture-sites": ["pictures"],
  "best-porn-pictures-sites": ["pictures"],
  "premium-porn-pictures-sites": ["pictures"],
  "tiktok-porn-sites": ["amateur", "onlyfans"],
  "the-fappening": ["pictures", "amateur"],
  "porn-aggregators": ["amateur"],
  "best-gif-porn-sites": ["pictures"],
  "free-porn-download-sites": ["amateur"],
  "taboo-porn-sites": ["fetish"],
  "taboo-porn-premium-sites": ["fetish"],
  "extreme-porn-websites": ["fetish"],
  "premium-extreme-porn-sites": ["fetish"],
  "best-porn-forums": ["amateur"],
  "asmr-porn-sites": ["fetish"],
  "best-funny-porn-sites": ["comedy"],
  "twitter-porn-creators-reviews": ["amateur", "onlyfans"],
  "best-nsfw-reddit-sites": ["amateur"],
};

/**
 * The Porn Dude category → marketplace tag mapping is the only curated
 * evidence. An extension's own `CATEGORIES` / `getFilterList()` rails are not
 * used: a big tube lists every niche it hosts, so reading that list as a
 * classification puts XNXX in fifteen shelves. A brand name can add a niche
 * when it states one ("Analdin"); notes and paths are the fallback for sources
 * The Porn Dude does not list.
 */

/**
 * Unambiguous brand tokens. A name is read for every source; notes and source
 * paths are only read when The Porn Dude has no root category.
 *
 * Long, distinctive tokens are matched as substrings because source names glue
 * them to digits ("Hentai0", "Hentai2W"). Short or ambiguous ones use word
 * boundaries so "ass" cannot match "classic" and "cam" cannot match "camera".
 */
export const ADULT_KEYWORD_PATTERNS = [
  [
    "hentai",
    /hentai|hanime|hstream|e-hentai|nhentai|tsumino|pururin|asmhentai|imhentai|hentaifox|hentai2read|multporn|e621|kemono|furaffinity|rule34|iwara|hmv/,
  ],
  ["jav", /\bjav|japanese|tokyo|\bav\b/],
  ["gay", /\bgay|boyfriend/],
  ["trans", /trans|shemale|tranny|ladyboy|\bts-/],
  ["lesbian", /lesbian|sapphic/],
  ["bisexual", /bisexual/],
  ["amateur", /amateur|homemade|realgirls|gonewild|socialmedia|thot|tiktok|snapchat/],
  ["onlyfans", /onlyfans|fansly|leak|simpcity|thot|socialmedia/],
  [
    "cams",
    /cams?\b|chaturbate|stripchat|bongacams|camsoda|livejasmin|flirt4free|imlive|streamate|myfreecams|cam4|camster|sexchat/,
  ],
  ["asian", /asian|japan|korea|china|thai|desi|filipina|vietnam/],
  ["indian", /indian|desi|hindi/],
  ["arab", /arab|moroccan|tunisian|egypt/],
  ["ebony", /ebony|black|african/],
  ["latina", /latina|latino|latin|colombian|brazil|mexican/],
  ["milf", /milf|\bmom\b|mature|granny|cougar/],
  ["mature", /mature|granny|cougar/],
  ["teen", /teen|18yo|barely/],
  ["bbw", /bbw|chubby|\bfat\b/],
  ["anal", /anal|double penetration|\bdp\b/],
  ["bdsm", /bdsm|bondage|kink|spank|pegging|fisting|domination|slave|ballbusting/],
  ["fetish", /fetish|kink|feet|foot|latex|scat|piss|watersports|fart|smoking/],
  ["pov", /\bpov\b/],
  ["vintage", /vintage|retro|classic/],
  ["vr", /\bvr\b|virtual/],
  ["cartoon", /cartoon|comic|\b3d\b|toon/],
  ["interracial", /interracial|\bbbc\b/],
  ["hairy", /hairy|\bbush\b/],
  ["cosplay", /cosplay/],
  ["voyeur", /voyeur|hidden|\bspy\b/],
  ["creampie", /creampie/],
  ["threesome", /threesome|gangbang|orgy/],
  ["blowjob", /blowjob|blow job/],
  ["pictures", /\bpic|photo|gallery|image/],
];

function pushUnique(set, tag) {
  const normalized = normalizeTag(tag);
  if (normalized && isKnownTag(normalized)) set.add(normalized);
}

/**
 * Adult tags for one 18+ entry.
 *
 * Returns a de-duplicated array of known tags. `hentai` wins over `cartoon`
 * (an animated adult source is not a western-cartoon source) and `jav` wins
 * over `asian` (Japanese AV is its own vertical, not a generic Asian tube).
 */
export function adultTagsFor({
  categories = [],
  name = "",
  notes = "",
  sourcePath = "",
  lang = "",
} = {}) {
  const tags = new Set();

  for (const category of categories) {
    for (const tag of TPD_CATEGORY_TO_TAGS[normalizeTag(category)] ?? []) {
      pushUnique(tags, tag);
    }
  }

  // A brand name is evidence: "Analdin", "MILF Hunter", "Blacked" or "JAVDoe"
  // say what the site is. Notes and source paths are not, because marketing
  // copy lists every niche a tube hosts, so they are only read when The Porn
  // Dude has no root category at all.
  for (const [tag, pattern] of ADULT_KEYWORD_PATTERNS) {
    if (pattern.test(String(name).toLowerCase())) pushUnique(tags, tag);
  }
  if (categories.length === 0) {
    const blob = [notes, sourcePath].join(" ").toLowerCase();
    for (const [tag, pattern] of ADULT_KEYWORD_PATTERNS) {
      if (pattern.test(blob)) pushUnique(tags, tag);
    }
  }
  if (normalizeTag(lang) === "ja") pushUnique(tags, "jav");
  if (tags.has("jav")) tags.delete("asian");
  if (tags.has("hentai")) tags.delete("cartoon");
  return [...tags];
}

/** Validates a curated `adultTags` field. */
export function validateAdultTags(tags) {
  if (tags === undefined) return [];
  if (!Array.isArray(tags)) return ["adultTags must be an array"];
  const problems = [];
  const seen = new Set();
  for (const raw of tags) {
    const tag = normalizeTag(raw);
    if (!isKnownTag(tag)) {
      problems.push(`unknown adult tag "${raw}"`);
      continue;
    }
    if (seen.has(tag)) {
      problems.push(`duplicate adult tag "${tag}"`);
      continue;
    }
    seen.add(tag);
    if (tag !== raw) {
      problems.push(`adult tag "${raw}" is not canonical`);
    }
  }
  return problems;
}
