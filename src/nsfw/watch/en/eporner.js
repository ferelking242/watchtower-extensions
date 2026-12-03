const watchtowerSources = [{
    "name": "Eporner",
    "lang": "en",
    "baseUrl": "https://www.eporner.com",
    "apiUrl": "",
    "iconUrl": "https://www.eporner.com/favicon.ico",
    "typeSource": "single",
    "itemType": 1,
    "version": "1.1.0",
    "login": false,
    "forYou": false,
    "pkgPath": "nsfw/watch/en/eporner.js",
    "notes": "Adult content (18+) — ZeusDL powered streaming",
    "isNsfw": true,
    "videoQualities": ["2160p", "1080p", "720p", "480p", "360p", "240p"]
  }];

const EP_BASE = "https://www.eporner.com";

// `page` tells how the site paginates the route: most listings append the
// page (`/top-rated/2/`, `/cat/<slug>/2/`) while `/recent/` and
// `/most-viewed/` prepend it (`/2/recent/`, `/2/most-viewed/`).
const EP_SECTIONS = {
  best: { path: "/best-videos/", page: "suffix" },
  most_viewed: { path: "/most-viewed/", page: "prefix" },
  recommendations: { path: "/recommendations/", page: "suffix" },
  "4k": { path: "/cat/4k-porn/", page: "suffix" },
  vr: { path: "/cat/vr-porn/", page: "suffix" },
  fps60: { path: "/cat/60fps/", page: "suffix" },
  homemade: { path: "/cat/homemade/", page: "suffix" },
  milf: { path: "/cat/milf/", page: "suffix" },
  mature: { path: "/cat/mature/", page: "suffix" },
  hentai: { path: "/cat/hentai/", page: "suffix" },
  japanese: { path: "/cat/japanese/", page: "suffix" },
  indian: { path: "/cat/indian/", page: "suffix" },
  bbw: { path: "/cat/bbw/", page: "suffix" },
  big_tits: { path: "/cat/big-tits/", page: "suffix" },
  latina: { path: "/cat/latina/", page: "suffix" },
  amateur: { path: "/cat/amateur/", page: "suffix" }
};

class DefaultExtension extends MProvider {
  getHeaders(url) {
    return {
      "Referer": "https://www.eporner.com/",
      "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
    };
  }

  _clean(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  _absoluteUrl(value) {
    const url = String(value || "").trim();
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith("//")) return `https:${url}`;
    return `${EP_BASE}/${url.replace(/^\/+/, "")}`;
  }

  _pagePath(path, page, mode) {
    const current = Math.max(1, Number(page) || 1);
    if (current <= 1) return path;
    if (mode === "prefix") {
      if (path === "/recent/") return `/${current}/recent/`;
      return `/${current}${path}`;
    }
    return `${path}${current}/`;
  }

  async _listing(path, page, mode) {
    const url = `${EP_BASE}${this._pagePath(path, page, mode)}`;
    const res = await new Client().get(url, { headers: this.getHeaders(url) });
    return this._parse(res.body, page);
  }

  async getPopular(page) {
    return this._listing("/top-rated/", page, "suffix");
  }

  get supportsLatest() { return true; }

  async getLatestUpdates(page) {
    return this._listing("/recent/", page, "prefix");
  }

  async getCustomList(id, page) {
    if (id === "popular") return this.getPopular(page);
    if (id === "latest") return this.getLatestUpdates(page);
    const section = EP_SECTIONS[id];
    if (!section) throw new Error(`Unknown Eporner home section: ${id}`);
    return this._listing(section.path, page, section.page);
  }

  async search(query, page, filters) {
    const q = encodeURIComponent((query || "").trim());
    const current = Math.max(1, Number(page) || 1);
    const url = current <= 1
      ? `${EP_BASE}/search/${q}/`
      : `${EP_BASE}/search/${q}/${current}/`;
    const res = await new Client().get(url, { headers: this.getHeaders(url) });
    return this._parse(res.body, page);
  }

  _parse(html, page) {
    const doc = new Document(html);
    const items = [];
    const seen = {};
    const cards = doc.select("#categries article, .mb, .mbs");
    for (const card of cards) {
      const anchor = card.selectFirst("a[href*='/video']");
      if (!anchor) continue;
      const href = anchor.attr("href") || "";
      if (!href) continue;
      const link = this._absoluteUrl(href);
      if (seen[link]) continue;
      seen[link] = 1;
      const image = card.selectFirst("img");
      const title = [anchor.attr("title"), image?.attr("alt"), card.selectFirst("strong")?.text]
        .map((value) => this._clean(value))
        .find(Boolean) || "Unknown";
      const thumb = this._absoluteUrl(image?.attr("data-src") || image?.attr("src") || "");
      const meta = [
        card.selectFirst(".mbtim, .duration, .time")?.text,
        card.selectFirst(".mvhdico span")?.text,
        card.selectFirst(".mbvie")?.text,
        card.selectFirst(".mb-uploader a")?.text
      ].map((value) => this._clean(value)).filter(Boolean);
      items.push({
        name: title,
        imageUrl: thumb,
        link,
        description: meta.join(" · ")
      });
    }
    const hasNextPage = !!doc.selectFirst("link[rel='next'], .next, a[rel='next']");
    return { list: items, hasNextPage };
  }

  async getDetail(url) {
    const res = await new Client().get(url, { headers: this.getHeaders(url) });
    const doc = new Document(res.body);
    let title = this._clean(
      doc.selectFirst('meta[property="og:title"]')?.attr("content") || doc.selectFirst("h1")?.text || "Unknown"
    ).replace(/\s*-\s*EPORNER\s*$/i, "");
    if (!title) title = "Unknown";
    const imageUrl = doc.selectFirst('meta[property="og:image"]')?.attr("content") || "";
    const description = this._clean(doc.selectFirst('meta[property="og:description"]')?.attr("content"));

    const genre = [];
    const seen = {};
    const collect = (selector) => {
      for (const anchor of doc.select(selector)) {
        const name = this._clean(anchor.text || anchor.attr("title"));
        if (!name || seen[name]) continue;
        seen[name] = 1;
        genre.push({ name });
        if (genre.length >= 16) break;
      }
    };
    collect("a[href*='/tag/']");
    if (!genre.length) collect("a[href*='/cat/']");

    return {
      name: title,
      imageUrl,
      description,
      genre,
      episodes: [{ name: title, url }]
    };
  }

  async getVideoList(url) {
    const res = await new Client().get(url, { headers: this.getHeaders(url) });
    const html = res.body;
    const videos = [];
    const seen = {};
    const push = (source, quality) => {
      const value = String(source || "").trim();
      if (!value || seen[value]) return;
      seen[value] = 1;
      videos.push({
        url: value,
        quality: this._clean(quality) || "Auto",
        originalUrl: value,
        headers: this.getHeaders(url)
      });
    };

    // Watch pages embed: EP.video.player.vid = '<vid>'; EP.video.player.hash = '<32-hex>';
    const vidM = html.match(/EP\.video\.player\.vid\s*=\s*'([^']+)'/);
    const hashM = html.match(/EP\.video\.player\.hash\s*=\s*'([0-9a-f]{32})'/);
    if (vidM && hashM) {
      try {
        const vid = vidM[1];
        const hashed = hashM[1].match(/.{1,8}/g).map((part) => parseInt(part, 16).toString(36)).join("");
        const apiUrl = `${EP_BASE}/xhr/video/${vid}?hash=${hashed}&domain=www.eporner.com&playerWidth=1280&playerHeight=720&fallback=0&embed=0&supportedFormats=hls,mp4&_=${Date.now()}`;
        const apiRes = await new Client().get(apiUrl, {
          ...this.getHeaders(url),
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01"
        });
        const data = JSON.parse(apiRes.body);
        const sources = data?.sources || {};
        for (const format of ["mp4", "hls"]) {
          const group = sources[format];
          if (!group) continue;
          for (const label of Object.keys(group)) {
            const entry = group[label];
            if (!entry) continue;
            push(entry.src, entry.labelShort || label || format.toUpperCase());
          }
        }
      } catch (_) {}
    }

    if (videos.length === 0) {
      const hlsMatch = html.match(/['"]([^'"]+\.m3u8[^'"]*)['"]/);
      if (hlsMatch) push(hlsMatch[1], "Auto");
      const mp4Rx = /['"](https?:[^'"]+\.mp4[^'"]*)['"]/g;
      let match;
      while ((match = mp4Rx.exec(html)) !== null) {
        if (!match[1].includes("ad") && !match[1].includes("banner")) {
          push(match[1], "MP4");
          if (videos.length >= 6) break;
        }
      }
    }

    return videos;
  }

  async getPageList(url) { return []; }

  getFilterList() { return []; }

  getSourcePreferences() { return []; }
}
