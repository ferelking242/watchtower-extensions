#!/usr/bin/env node
/**
 * Regression checks for the MKissa manga source.
 *
 * MKissa serves the AllAnime GraphQL schema from api.mkissa.net. The bugs being
 * locked down:
 *  - a GET with the query in the URL is answered `403 cf-mitigated: challenge`,
 *    so the client must POST the JSON body;
 *  - covers come back as relative `mcovers/…` paths that only exist as WebP on
 *    the youtube-anime CDN (a legacy `.jpg` suffix 404s);
 *  - the detail must return both `name` and `imageUrl` so the item does not
 *    render as a bare watch row;
 *  - the 12-section home must be ONE aliased POST, not 12 paced calls the API
 *    throttles (measured 2026-11-29: the 11th call in a 2.5 s run is refused);
 *  - a dropped connection arrives as `statusCode: 0` + empty body and must be
 *    retried, never parsed as an empty GraphQL payload.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extensionSource = fs.readFileSync(
  path.join(root, "src/manga/en/mkissa.js"),
  "utf8",
);

const API = "https://api.mkissa.net/api";
const IMAGE_HEAD = "https://aln.youtube-anime.com";
const READER_HEAD = "https://ytimgf.youtube-anime.com";

function loadExtension(response, sharedPrefs) {
  const calls = [];
  const timers = [];
  const prefs = sharedPrefs || new Map();
  const context = {
    MProvider: class {},
    // The extension keeps chapter dates in SharedPreferences; the mock is a Map
    // so a test can check what a later call reads back.
    SharedPreferences: class {
      get(key) {
        return prefs.has(key) ? prefs.get(key) : null;
      }
      getString(key, fallback) {
        return prefs.has(key) ? prefs.get(key) : fallback;
      }
      setString(key, value) {
        prefs.set(key, value);
      }
    },
    Client: class {
      async post(url, headers, body) {
        calls.push({ url, headers, body });
        return typeof response === "function" ? response(url, body) : response;
      }
    },
    // The extension retries a throttled call after a delay; the test records the
    // delay and resolves immediately so it never waits in real time.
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
const card = (id, name) => ({
  _id: id,
  name: name || id,
  englishName: name || id,
  thumbnail: `mcovers/m_tbs/${id}/001.webp`,
});
const edges = (prefix, count = 26) =>
  Array.from({ length: count }, (_, i) => card(`${prefix}${i}`, `${prefix} ${i}`));
const isHomeBatch = (body) => String(body.query).includes("popular: queryPopular");
const batchData = (overrides = {}) => ({
  popular: { recommendations: edges("pop").map((anyCard) => ({ anyCard })) },
  latest: { edges: edges("latest") },
  top_rated: { edges: edges("top") },
  trending: { edges: edges("trend") },
  new: { newSeries: edges("new", 24) },
  category_action: { edges: edges("action") },
  category_romance: { edges: edges("romance") },
  category_fantasy: { edges: edges("fantasy") },
  category_comedy: { edges: edges("comedy") },
  category_drama: { edges: edges("drama") },
  category_slice_of_life: { edges: edges("slice") },
  ...overrides,
});

// ── 1. The source manifest advertises a manga item, not a watch one ────────────
{
  const manifest = JSON.parse(
    extensionSource.match(/const watchtowerSources = (\[[\s\S]*?\]);/)[1],
  );
  assert.equal(manifest.length, 1);
  assert.equal(manifest[0].name, "MKissa");
  assert.equal(manifest[0].itemType, 0, "itemType 0 is manga");
  assert.equal(manifest[0].isManga, true);
  assert.equal(manifest[0].pkgPath, "manga/src/en/mkissa.js");
  assert.equal(manifest[0].apiUrl, API);
  assert.equal(manifest[0].version, "0.5.1");
}

// ── 2. The home is ONE aliased POST with the CF-friendly headers ──────────────
{
  const { provider, calls } = loadExtension((url, body) =>
    isHomeBatch(body) ? ok(batchData()) : ok({ mangas: { edges: [] } }),
  );
  const page = await provider.getPopular(1);

  assert.equal(calls.length, 1, "the popular rail comes from the home batch");
  assert.equal(calls[0].url, API);
  assert.equal(calls[0].headers["from-app"], "true");
  assert.match(String(calls[0].body.query), /popular: queryPopular/);
  assert.match(String(calls[0].body.query), /top_rated: mangas/);
  assert.equal(calls[0].body.variables.type, "manga");
  assert.equal(page.list.length, 26);
  assert.equal(page.list[0].name, "pop 0");
  assert.equal(page.list[0].link, "/manga/pop0/pop-0");
}

// ── 3. Covers resolve on the CDN; a legacy suffix is rewritten to WebP ────────
{
  const { provider } = loadExtension(
    ok({
      mangas: {
        edges: [
          {
            _id: "abc",
            name: "Series",
            englishName: "Series",
            thumbnail: "mcovers/m_tbs/abc/001.webp",
          },
          {
            _id: "jpg",
            name: "Legacy",
            englishName: "Legacy",
            thumbnail: "mcovers/m_tbs/jpg/002.jpg",
          },
          {
            _id: "abs",
            name: "Absolute",
            englishName: "Absolute",
            thumbnail: "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx1.jpg",
          },
        ],
      },
    }),
  );
  const page = await provider.search("series", 1, []);

  assert.equal(page.list[0].imageUrl, `${IMAGE_HEAD}/mcovers/m_tbs/abc/001.webp`);
  assert.equal(
    page.list[1].imageUrl,
    `${IMAGE_HEAD}/mcovers/m_tbs/jpg/002.webp`,
    "a legacy .jpg cover must be rewritten to the WebP the CDN actually stores",
  );
  assert.equal(
    page.list[2].imageUrl,
    "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx1.jpg",
    "an absolute cover URL is kept as-is",
  );
}

// ── 4. Detail returns both a name and an imageUrl (never a bare watch row) ────
{
  const { provider } = loadExtension(
    ok({
      manga: {
        name: "The Doomsday Ruthless Man",
        englishName: "The Doomsday Ruthless Man",
        thumbnail: "mcovers/m_tbs/vfEkX8rQgWnfkJ9YK/002.jpg",
        description: "desc",
        genres: ["Action"],
        status: "releasing",
        score: 8.2,
        availableChaptersDetail: { sub: ["2", "1"], raw: [] },
      },
    }),
  );
  const detail = await provider.getDetail("/manga/vfEkX8rQgWnfkJ9YK/doomsday");

  assert.equal(detail.name, "The Doomsday Ruthless Man");
  assert.equal(
    detail.imageUrl,
    `${IMAGE_HEAD}/mcovers/m_tbs/vfEkX8rQgWnfkJ9YK/002.webp`,
  );
  assert.equal(detail.chapters.length, 2);
  assert.equal(detail.chapters[0].name, "Chapter 1");
}

// ── 5. The reader keeps the API's page extension and carries CDN headers ─────
{
  const { provider } = loadExtension(
    ok({
      chaptersForRead: {
        edges: [
          {
            pictureUrlHead: null,
            // A `.png` page must NOT be rewritten to `.webp`: the CDN serves
            // reader pages in exactly the extension the API reports.
            pictureUrls: [
              { url: "images125/abc/0/sub_1/1.png" },
              { url: "images125/abc/0/sub_1/2.webp" },
            ],
          },
        ],
      },
    }),
  );
  const pages = await provider.getPageList(
    JSON.stringify({ mangaId: "abc", chapterString: "0", chapType: "sub" }),
  );
  assert.equal(pages.length, 2);
  // Reader pages are requested from `ytimgf` directly: `aln` only 301s them to
  // `ytimgf`, and the app's Rust client rewrites `Referer` to the redirecting
  // `aln` URL on that 301, which the CDN answers with 403 (the download bug).
  assert.equal(pages[0].url, `${READER_HEAD}/images125/abc/0/sub_1/1.png`);
  assert.equal(pages[1].url, `${READER_HEAD}/images125/abc/0/sub_1/2.webp`);
  assert.equal(
    pages[0].headers.Referer,
    "https://mkissa.to/",
    "reader pages must carry the CDN Referer or the hotlink CDN answers 403",
  );
  assert.equal(
    pages[0].headers["User-Agent"],
    undefined,
    "the UA must be left to the app's cleared browser session, not pinned here",
  );
}

// ── 6. Mirror edges of one chapter are not concatenated ───────────────────────
{
  const { provider } = loadExtension(
    ok({
      chaptersForRead: {
        edges: [
          {
            pictureUrlHead: null,
            pictureUrls: [
              { url: "images133/abc/1/sub/1.png" },
              { url: "images133/abc/1/sub/2.png" },
            ],
          },
          {
            // Second mirror of the SAME chapter (dead `file/imghub` host).
            pictureUrlHead: null,
            pictureUrls: [
              { url: "file/imghub/abc/1/1.jpg" },
              { url: "file/imghub/abc/1/2.jpg" },
            ],
          },
        ],
      },
    }),
  );
  const pages = await provider.getPageList(
    JSON.stringify({ mangaId: "abc", chapterString: "1", chapType: "sub" }),
  );
  assert.equal(pages.length, 2, "only the first usable mirror is returned");
  assert.equal(pages[0].url, `${READER_HEAD}/images133/abc/1/sub/1.png`);
}

// ── 7. Reader pages use the ytimgf head, never the aln head ───────────────────
{
  // `aln` 301s every reader page to `ytimgf`; the app's Rust client then rewrites
  // `Referer` to the `aln` URL on the redirect, which the CDN answers with 403.
  // The download worker only has that client, so it must never receive an `aln`
  // reader URL. A non-`aln` `pictureUrlHead` is still respected.
  const { provider } = loadExtension(
    ok({
      chaptersForRead: {
        edges: [
          {
            pictureUrlHead: "https://aln.youtube-anime.com",
            pictureUrls: [{ url: "images133/abc/9/sub/1.jpg" }],
          },
        ],
      },
    }),
  );
  const pages = await provider.getPageList(
    JSON.stringify({ mangaId: "abc", chapterString: "9", chapType: "sub" }),
  );
  assert.equal(pages[0].url, `${READER_HEAD}/images133/abc/9/sub/1.jpg`);

  const custom = loadExtension(
    ok({
      chaptersForRead: {
        edges: [
          {
            pictureUrlHead: "https://cdn.example.com",
            pictureUrls: [{ url: "images133/abc/9/sub/1.jpg" }],
          },
        ],
      },
    }),
  );
  const customPages = await custom.provider.getPageList(
    JSON.stringify({ mangaId: "abc", chapterString: "9", chapType: "sub" }),
  );
  assert.equal(
    customPages[0].url,
    "https://cdn.example.com/images133/abc/9/sub/1.jpg",
    "a non-aln pictureUrlHead must be kept",
  );
}

// ── 8. A manga source must not expose a video method ──────────────────────────
{
  const { provider } = loadExtension(ok({}));
  assert.equal(
    typeof provider.getVideoList,
    "undefined",
    "a manga source must not implement getVideoList",
  );
  assert.equal(typeof provider.getPageList, "function");
}

// ── 9. Every home rail id resolves to its own feed from ONE request ───────────
{
  const { provider, calls } = loadExtension((url, body) =>
    isHomeBatch(body)
      ? ok(batchData())
      : ok({ mangas: { edges: edges("fallback") } }),
  );

  const expected = {
    spotlight: ["pop 0", 8],
    popular: ["pop 0", 26],
    latest: ["latest 0", 26],
    trending: ["trend 0", 26],
    top_rated: ["top 0", 26],
    new: ["new 0", 24],
    category_action: ["action 0", 26],
    category_romance: ["romance 0", 26],
    category_fantasy: ["fantasy 0", 26],
    category_comedy: ["comedy 0", 26],
    category_drama: ["drama 0", 26],
    "category_slice-of-life": ["slice 0", 26],
  };
  for (const [id, [firstName, length]] of Object.entries(expected)) {
    const page = await provider.getCustomList(id, 1);
    assert.equal(page.list.length, length, `${id} length`);
    assert.equal(page.list[0].name, firstName, `${id} reads its own feed`);
  }
  assert.equal(calls.length, 1, "twelve rails cost one POST");
  assert.equal(
    (await provider.getCustomList("spotlight", 1)).hasNextPage,
    false,
    "the spotlight is a slice, not a page",
  );

  // A "see all" page leaves the batch and queries that rail on its own.
  const page2 = await provider.getCustomList("category_action", 2);
  assert.equal(calls.length, 2);
  assert.deepEqual([...calls.at(-1).body.variables.search.genres], ["Action"]);
  assert.equal(calls.at(-1).body.variables.page, 2);
  assert.equal(page2.list[0].name, "fallback 0");
}

// ── 10. The home batch is memoised, and a throttled call is retried ───────────
{
  let batchCalls = 0;
  const { provider } = loadExtension((url, body) => {
    if (isHomeBatch(body)) batchCalls += 1;
    return ok(batchData());
  });

  await provider.getCustomList("popular", 1);
  await provider.getCustomList("latest", 1);
  await provider.getPopular(1);
  await provider.getLatestUpdates(1);
  assert.equal(batchCalls, 1, "four section reads share one home request");

  let attempt = 0;
  const throttled = loadExtension(() => {
    attempt += 1;
    if (attempt === 1) {
      return {
        statusCode: 200,
        body: JSON.stringify({
          errors: [{ message: "Too many requests, please try again in 8 seconds." }],
        }),
      };
    }
    return ok(batchData());
  });
  const page = await throttled.provider.getCustomList("category_action", 1);
  assert.equal(page.list[0].name, "action 0", "the retried call returns the payload");
  assert.equal(throttled.calls.length, 2, "one throttled call, then one retry");
  assert.ok(
    throttled.timers.some((ms) => ms >= 8000),
    "the retry waits at least the advertised delay",
  );
}

// ── 11. A dropped connection is retried, not read as an empty payload ────────
{
  let attempt = 0;
  const { provider, calls, timers } = loadExtension(() => {
    attempt += 1;
    if (attempt === 1) {
      // What JsHttpClient returns when the socket dies before the headers
      // arrive: statusCode 0 and no body. The old code parsed it as `{}` and
      // `getPopular` threw "did not contain recommendations".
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
  assert.equal(calls.length, 2, "one failed transport, then one retry");
  assert.ok(timers.length >= 1, "the retry backs off before resending");
  assert.equal(page.list.length, 26);
}

// ── 12. A popular payload without recommendations falls back to the ranking ───
{
  const { provider, calls } = loadExtension((url, body) => {
    const query = String(body.query);
    if (isHomeBatch(body)) return ok(batchData({ popular: null }));
    if (query.includes("queryPopular")) return ok({ queryPopular: {} });
    return ok({ mangas: { edges: edges("ranked") } });
  });

  const page = await provider.getPopular(1);
  assert.equal(page.list[0].name, "ranked 0");
  assert.equal(calls.length, 3, "batch, then popular, then the ranking query");
}

console.log(
  "MKissa manga checks passed (manifest, batched home, POST client, WebP covers, detail, reader, rails, retries).",
);

// ── 12. Chapter dates come from `chaptersForRead`, two per detail call ────────
{
  const router = (url, body) => {
    const query = String(body.query);
    if (query.includes("manga(_id:")) {
      return ok({
        manga: {
          name: "Dated",
          englishName: "Dated",
          thumbnail: "mcovers/m_tbs/abc/001.webp",
          availableChaptersDetail: { sub: ["4", "3", "2", "1"], raw: [] },
          lastChapterDate: {
            sub: { year: 2026, month: 10, date: 25, hour: 12, minute: 0, second: 0 },
          },
          lastChapterInfo: { sub: { chapterString: "4", pictureUrlsProcessed: 24 } },
        },
      });
    }
    const numbers = [...query.matchAll(/chapterString:"([^"]+)"/g)].map((m) => m[1]);
    const data = {};
    numbers.forEach((num, index) => {
      data[`c${index}`] = {
        edges: [
          {
            uploadDate: {
              year: 2026,
              month: 10,
              date: Number(num),
              hour: 0,
              minute: 0,
              second: 0,
            },
          },
        ],
      };
    });
    return ok(data);
  };

  const { provider, calls } = loadExtension(router);
  const detail = await provider.getDetail("/manga/abc/dated");
  const dates = Object.fromEntries(
    detail.chapters.map((chapter) => [chapter.name, chapter.dateUpload]),
  );

  assert.equal(
    dates["Chapter 4"],
    String(Date.UTC(2026, 9, 25, 12, 0, 0)),
    "the newest chapter is dated for free from lastChapterDate",
  );
  assert.equal(dates["Chapter 3"], String(Date.UTC(2026, 9, 3)));
  assert.equal(dates["Chapter 2"], String(Date.UTC(2026, 9, 2)));
  assert.equal(dates["Chapter 1"], "", "the backfill is bounded, not a 360-call burst");
  assert.equal(calls.length, 2, "one detail call and one backfill call");

  const backfill = String(calls[1].body.query);
  assert.match(backfill, /c0: chaptersForRead/);
  assert.match(backfill, /chapterString:"3"/);
  assert.match(backfill, /chapterString:"2"/);
  assert.match(backfill, /translationType:sub/);

  // A second detail inside the cooldown spends no request and still returns
  // the dates already known.
  const again = await provider.getDetail("/manga/abc/dated");
  assert.equal(calls.length, 3, "the second detail spends its own request only");
  assert.ok(
    !String(calls[2].body.query).includes("chaptersForRead"),
    "the backfill cools down between detail calls",
  );
  assert.equal(
    again.chapters.find((chapter) => chapter.name === "Chapter 3").dateUpload,
    String(Date.UTC(2026, 9, 3)),
    "cached dates survive a revisit",
  );
}

// ── 13. Reading a chapter dates it for free ──────────────────────────────────
{
  const router = (url, body) => {
    const query = String(body.query);
    if (query.includes("chaptersForRead")) {
      return ok({
        chaptersForRead: {
          edges: [
            {
              pictureUrlHead: null,
              uploadDate: { year: 2026, month: 11, date: 1, hour: 8, minute: 0, second: 0 },
              pictureUrls: [{ url: "images133/abc/1/sub/1.jpg" }],
            },
          ],
        },
      });
    }
    return ok({
      manga: {
        name: "Dated",
        englishName: "Dated",
        thumbnail: "mcovers/m_tbs/abc/001.webp",
        availableChaptersDetail: { sub: ["1"], raw: [] },
        lastChapterDate: null,
        lastChapterInfo: null,
      },
    });
  };

  const { provider } = loadExtension(router);
  await provider.getPageList(
    JSON.stringify({ mangaId: "abc", chapterString: "1", chapType: "sub" }),
  );
  const detail = await provider.getDetail("/manga/abc/dated");
  assert.equal(
    detail.chapters[0].dateUpload,
    String(Date.UTC(2026, 10, 1, 8, 0, 0)),
    "the date carried by the reader call is remembered for the list",
  );
}

// ── N. A batch that cannot reach the API replays the last good home ───────────
// The home is one request, so one dropped connection used to blank every rail.
// The payload of the last successful batch is persisted and replayed instead.
{
  const prefs = new Map();
  const warm = loadExtension(
    (url, body) => (isHomeBatch(body) ? ok(batchData()) : ok({ mangas: { edges: [] } })),
    prefs,
  );
  const first = await warm.provider.getPopular(1);
  assert.ok(first.list.length > 0, "the warm-up batch renders the home");
  assert.ok(prefs.has("mkissa_home_snapshot"), "a successful batch is persisted");

  // Every request now fails the way a closed connection does in the app.
  const dead = loadExtension(() => ({ statusCode: 0, body: "" }), prefs);
  const trending = await dead.provider.getCustomList("trending", 1);
  assert.equal(trending.list.length, 26, "the snapshot serves the rail");
  assert.equal(trending.list[0].name, "trend 0");

  const popular = await dead.provider.getPopular(1);
  assert.equal(popular.list[0].name, "pop 0", "the hero rail is replayed too");
}
