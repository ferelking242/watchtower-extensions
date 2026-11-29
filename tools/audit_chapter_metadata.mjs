#!/usr/bin/env node
/**
 * Chapter metadata coverage report.
 *
 * A chapter object can carry more than a name and a URL:
 *
 *   dateUpload    upload date, epoch milliseconds
 *   scanlator     scanlation group name
 *   isFiller      marks a filler chapter
 *   thumbnailUrl  row thumbnail
 *   description   row subtitle line
 *
 * The detail row shows `filler • date • progress • group • size`, and progress
 * comes from the app, so a source that sends none of the above still renders.
 * This tool reports what each source actually sends and writes
 * `docs/chapter-metadata.md`.
 *
 * `description` is the only key that also exists on the series object, so it is
 * only counted inside chapter literals; the other keys appear nowhere else.
 *
 * Usage:
 *   node tools/audit_chapter_metadata.mjs            # rewrite the report
 *   node tools/audit_chapter_metadata.mjs --check    # print the summary only
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mangaDir = path.join(root, "src/manga");
const reportPath = path.join(root, "docs/chapter-metadata.md");

const FIELDS = [
  { key: "dateUpload", label: "date" },
  { key: "scanlator", label: "group" },
  { key: "isFiller", label: "filler" },
  { key: "thumbnailUrl", label: "thumb" },
  { key: "description", label: "desc", chaptersOnly: true },
];

const EMPTY_VALUES = new Set([
  '""',
  "''",
  "``",
  "null",
  "undefined",
  "0",
  '"0"',
  "'0'",
  "false",
]);

/** True when `key` is set to something that is not an empty placeholder. */
function provides(source, key) {
  const withValue = new RegExp(`${key}\\s*:\\s*([^,\\n}]+)`, "g");
  for (const match of source.matchAll(withValue)) {
    if (!EMPTY_VALUES.has(match[1].trim())) return true;
  }
  // Object shorthand: { name, url, dateUpload }
  const stripped = source.replace(withValue, "");
  return new RegExp(`[{,]\\s*${key}\\s*[,}]`).test(stripped);
}

/** Top-level `{…}` literals, with strings and nesting handled. */
function objectLiterals(source) {
  const out = [];
  for (let i = 0; i < source.length; i++) {
    if (source[i] !== "{") continue;
    let depth = 0;
    let quote = null;
    let j = i;
    for (; j < source.length; j++) {
      const char = source[j];
      if (quote) {
        if (char === "\\") j++;
        else if (char === quote) quote = null;
        continue;
      }
      if (char === '"' || char === "'" || char === "`") quote = char;
      else if (char === "{") depth++;
      else if (char === "}" && --depth === 0) {
        j++;
        break;
      }
    }
    out.push(source.slice(i, j));
    i = j - 1;
  }
  return out;
}

/**
 * Chapter literals carry a `url` and a `name` and no statement; class bodies
 * and functions are excluded that way.
 */
function chapterObjects(source) {
  return objectLiterals(source)
    .filter((literal) => {
      // Only the literal's own keys count: the series object nests its chapter
      // array, so a `url` after the first `{` belongs to a chapter, not to it.
      const nested = literal.indexOf("{", 1);
      const head = nested > 0 ? literal.slice(0, nested) : literal;
      return (
        /[{,]\s*url\s*[:,}]/.test(head) &&
        /[{,]\s*name\s*[:,}]/.test(head) &&
        !/[;]|\bfunction\b|=>/.test(literal)
      );
    })
    .join("\n");
}

function manifestOf(source) {
  const raw = source.match(
    /const (?:watchtowerSources|mangayomiSources) = (\[[\s\S]*?\]);/,
  );
  if (!raw) return null;
  try {
    // Manifests carry trailing commas.
    return JSON.parse(raw[1].replace(/,\s*([}\]])/g, "$1"))[0];
  } catch {
    return null;
  }
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.name.endsWith(".js") ? [full] : [];
  });
}

const rows = [];
for (const file of walk(mangaDir).sort()) {
  const source = fs.readFileSync(file, "utf8");
  const manifest = manifestOf(source);
  if (!manifest) continue;
  if (!/chapter/i.test(source)) continue;
  const chapters = chapterObjects(source);
  const fields = Object.fromEntries(
    FIELDS.map(({ key, chaptersOnly }) => [
      key,
      provides(chaptersOnly ? chapters : source, key),
    ]),
  );
  rows.push({
    file: path.relative(root, file),
    name: manifest.name ?? "?",
    lang: manifest.langs?.join("/") ?? manifest.lang ?? "?",
    fields,
  });
}

const count = (predicate) => rows.filter(predicate).length;
console.log(`Chapter metadata coverage — ${rows.length} manga sources`);
for (const { key, label } of FIELDS) {
  console.log(`  ${label.padEnd(7)}: ${count((row) => row.fields[key])}`);
}
console.log(
  `  none   : ${count((row) => FIELDS.every(({ key }) => !row.fields[key]))}`,
);

if (!process.argv.includes("--check")) {
  const cell = (value) => (value ? "yes" : "—");
  const header = FIELDS.map(({ label }) => `\`${label}\``).join(" | ");
  const separator = FIELDS.map(() => "---").join(" | ");
  const lines = [
    "# Chapter metadata coverage",
    "",
    "Generated by `node tools/audit_chapter_metadata.mjs` — do not edit by hand.",
    "",
    "A chapter can carry `dateUpload` (epoch milliseconds), `scanlator` (group",
    "name), `isFiller`, `thumbnailUrl` and `description`. The detail row shows",
    "`filler • date • progress • group • size`; `progress` comes from the app and",
    "is therefore never missing. An em dash means the source does not send the",
    "field, which is normal for sites that only publish a link and a title.",
    "",
    `| Source | Lang | ${header} | File |`,
    `| --- | --- | ${separator} | --- |`,
    ...rows.map((row) => {
      const cells = FIELDS.map(({ key }) => cell(row.fields[key])).join(" | ");
      return `| ${row.name} | ${row.lang} | ${cells} | \`${row.file}\` |`;
    }),
    "",
  ];
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, lines.join("\n"));
  console.log(`Report written to ${path.relative(root, reportPath)}`);
}
