#!/usr/bin/env node
/**
 * Regression checks for the MKissa anime source.
 *
 * The 12-section home must be ONE aliased GraphQL POST: the app serialises the
 * extension calls of a source, so 12 separate calls were paced 700 ms apart and
 * the tail was answered "Too many requests" (measured 2026-11-29). A dropped
 * connection arrives from JsHttpClient as `statusCode: 0` + empty body and must
 * be retried instead of rendering an empty rail.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extensionSource = fs.readFileSync(
  path.join(root, "src/watch/en/mkissa.js"),
  "utf8",
);

const API = "https://api.mkissa.net/api";

function loadExtension(response) {
  const calls = [];
  const timers = [];
  const context = {
    MProvider: class {},
    SharedPreferences: class {
      get() {
        return null;
      }
    },
    Client: class {
      async post(url, headers, body) {
        calls.push({ url, headers, body });
        return typeof response === "function" ? response(url, body) : response;
      }
    },
    setTimeout: (fn, ms) => {
      timers.push(ms);
      fn();
    },
  };
  vm.runInNewContext(
    `${extensionSource}\nglobalThis.MKissaForTest = DefaultExtension;`,
    context,
  );
  return { provider: new context.MKissaForTest(), calls, timers };
}

const ok = (data) => ({ statusCode: 200, body: JSON.stringify({ data }) });
const card = (id) => ({
  _id: id,
  name: id,
  englishName: id,
  nativeName: id,
  thumbnail: `mcovers/m_tbs/${id}/001.webp`,
});
const cards = (prefix, count = 26) =>
  Array.from({ length: count }, (_, i) => card(`${prefix}${i}`));
const isHomeBatch = (body) => String(body.query).includes("popular: queryPopular");
const batchData = (overrides = {}) => ({
  popular: { recommendations: cards("pop").map((anyCard) => ({ anyCard })) },
  trending: { recommendations: cards("trend").map((anyCard) => ({ anyCard })) },
  top_week: { recommendations: cards("week").map((anyCard) => ({ anyCard })) },
  latest: { edges: cards("latest") },
  category_action: { edges: cards("action") },
  category_fantasy: { edges: cards("fantasy") },
  category_romance: { edges: cards("romance") },
  category_comedy: { edges: cards("comedy") },
  category_sci_fi: { edges: cards("scifi") },
  category_slice_of_life: { edges: cards("slice") },
  ...overrides,
});

// ── 1. Manifest ──────────────────────────────────────────────────────────────
{
  const manifest = JSON.parse(
    extensionSource.match(/const watchtowerSources = (\[[\s\S]*?\]);/)[1],
  );
  assert.equal(manifest[0].itemType, 1, "itemType 1 is watch");
  assert.equal(manifest[0].pkgPath, "anime/src/en/mkissa.js");
  assert.equal(manifest[0].version, "0.4.0");
}

// ── 2. Every home rail comes from ONE aliased POST ───────────────────────────
{
  const { provider, calls } = loadExtension((url, body) =>
    isHomeBatch(body)
      ? ok(batchData())
      : ok({ shows: { edges: cards("fallback") } }),
  );

  const expected = {
    spotlight: ["pop0", 8],
    popular: ["pop0", 26],
    latest: ["latest0", 26],
    trending: ["trend0", 26],
    top_week: ["week0", 26],
    new: ["latest0", 26],
    category_action: ["action0", 26],
    category_fantasy: ["fantasy0", 26],
    category_romance: ["romance0", 26],
    category_comedy: ["comedy0", 26],
    "category_sci-fi": ["scifi0", 26],
    "category_slice-of-life": ["slice0", 26],
  };
  for (const [id, [firstName, length]] of Object.entries(expected)) {
    const page = await provider.getCustomList(id, 1);
    assert.equal(page.list.length, length, `${id} length`);
    assert.equal(page.list[0].name, firstName, `${id} reads its own feed`);
  }
  assert.equal(calls.length, 1, "twelve rails cost one POST");
  assert.equal(calls[0].url, API);
  assert.equal(calls[0].headers["from-app"], "true");
  assert.equal(calls[0].body.variables.type, "anime");
  assert.equal(calls[0].body.variables.origin, "ALL");
  assert.match(String(calls[0].body.query), /top_week: queryPopular/);

  // A "see all" page leaves the batch and filters by genre on its own.
  const page2 = await provider.getCustomList("category_sci-fi", 2);
  assert.equal(calls.length, 2);
  assert.deepEqual([...calls.at(-1).body.variables.search.genres], ["Sci-Fi"]);
  assert.equal(page2.list[0].name, "fallback0");
}

// ── 3. A dropped connection is retried, not read as an empty payload ────────
{
  let attempt = 0;
  const { provider, calls, timers } = loadExtension(() => {
    attempt += 1;
    if (attempt === 1) {
      return {
        statusCode: 0,
        body: "",
        reasonPhrase:
          "Error: ClientException: Connection closed before full header was received",
      };
    }
    return ok(batchData());
  });
  const page = await provider.getPopular(1);
  assert.equal(calls.length, 2);
  assert.ok(timers.length >= 1);
  assert.equal(page.list.length, 26);
}

// ── 4. A popular payload without recommendations falls back to the listing ──
{
  const { provider, calls } = loadExtension((url, body) => {
    if (isHomeBatch(body)) return ok(batchData({ popular: null }));
    if (String(body.query).includes("queryPopular")) return ok({ queryPopular: {} });
    return ok({ shows: { edges: cards("ranked") } });
  });
  const page = await provider.getPopular(1);
  assert.equal(page.list[0].name, "ranked0");
  assert.equal(calls.length, 3, "batch, then popular, then the listing query");
}

console.log(
  "MKissa anime checks passed (manifest, batched home, transport retry, popular fallback).",
);
