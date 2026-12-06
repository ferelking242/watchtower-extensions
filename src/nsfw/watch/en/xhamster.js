const watchtowerSources = [{
    "name": "xHamster",
    "lang": "en",
    "baseUrl": "https://xhamster.com",
    "apiUrl": "",
    "iconUrl": "https://xhamster.com/favicon.ico",
    "typeSource": "single",
    "itemType": 1,
    "version": "1.1.1",
    "login": false,
    "forYou": false,
    "pkgPath": "nsfw/watch/en/xhamster.js",
    "notes": "Adult content (18+) — ZeusDL powered streaming",
    "isNsfw": true,
    "videoQualities": ["720p", "480p", "360p", "240p", "144p"]
  }];

const XH_BASE = "https://xhamster.com";

const XH_SECTIONS = {
  best_monthly: { path: "/best/monthly" },
  hd: { path: "/hd" },
  "4k": { path: "/4k" },
  vr: { path: "/vr" },
  amateur: { path: "/categories/amateur" },
  milf: { path: "/categories/milf" },
  mature: { path: "/categories/mature" },
  anal: { path: "/categories/anal" },
  "big-tits": { path: "/categories/big-tits" },
  japanese: { path: "/categories/japanese" },
  hentai: { path: "/categories/hentai" },
  homemade: { path: "/categories/homemade" },
  latina: { path: "/categories/latina" },
  black: { path: "/categories/black" }
};

class DefaultExtension extends MProvider {
  getHeaders(url) {
    return {
      "Referer": "https://xhamster.com/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8"
    };
  }

  _clean(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  _absolute(value) {
    const url = String(value || "").trim();
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith("//")) return `https:${url}`;
    return `${XH_BASE}/${url.replace(/^\/+/, "")}`;
  }

  _unescape(value) {
    return String(value || "").replace(/\\\//g, "/");
  }

  _pagePath(path, page) {
    const current = Math.max(1, Number(page) || 1);
    return current <= 1 ? path : `${path}/${current}`;
  }

  _formatDuration(value) {
    const seconds = Math.max(0, Number(value) || 0);
    if (!seconds) return "";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = Math.floor(seconds % 60);
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
    }
    return `${minutes}:${String(rest).padStart(2, "0")}`;
  }

  _formatViews(value) {
    const views = Number(value) || 0;
    if (!views) return "";
    const short = (divisor, suffix) =>
      `${(views / divisor).toFixed(1).replace(/\.0$/, "")}${suffix} views`;
    if (views >= 1e9) return short(1e9, "B");
    if (views >= 1e6) return short(1e6, "M");
    if (views >= 1e3) return short(1e3, "K");
    return `${views} views`;
  }

  async _listing(path, page) {
    const url = `${XH_BASE}${this._pagePath(path, page)}`;
    const res = await new Client().get(url, { headers: this.getHeaders(url) });
    return this._parse(res.body, page);
  }

  async getPopular(page) {
    return this._listing("/best/weekly", page);
  }

  get supportsLatest() { return true; }

  async getLatestUpdates(page) {
    return this._listing("/newest", page);
  }

  async getCustomList(id, page) {
    if (id === "popular") return this.getPopular(page);
    if (id === "latest") return this.getLatestUpdates(page);
    const section = XH_SECTIONS[id];
    if (!section) throw new Error(`Unknown xHamster home section: ${id}`);
    return this._listing(section.path, page);
  }

  async search(query, page, filters) {
    const q = encodeURIComponent((query || "").trim());
    const current = Math.max(1, Number(page) || 1);
    const url = `${XH_BASE}/search/${q}?page=${current}`;
    const res = await new Client().get(url, { headers: this.getHeaders(url) });
    return this._parse(res.body, page);
  }

  _parse(html, page) {
    const doc = new Document(html);
    const items = [];
    const seen = {};
    const push = (link, title, thumb, duration, views, uploader) => {
      const href = this._absolute(link);
      const name = this._clean(title);
      if (!href || !name || seen[href]) return;
      seen[href] = 1;
      const meta = [duration, views, uploader].map((value) => this._clean(value)).filter(Boolean);
      items.push({
        name,
        imageUrl: this._absolute(thumb),
        link: href,
        description: meta.join(" · ")
      });
    };

    // The mobile and React listings embed the whole page in a JSON blob. It is
    // both faster and immune to the hashed CSS class names changing.
    const videoBlock = this._jsonBlock(html, '"videoThumbProps":');
    if (videoBlock) {
      try {
        const videos = JSON.parse(videoBlock);
        if (Array.isArray(videos)) {
          for (const video of videos) {
            if (!video || typeof video !== "object") continue;
            push(
              video.pageURL || video.pageUrl,
              video.title || video.name,
              video.imageURL || video.thumbURL,
              this._formatDuration(video.duration),
              this._formatViews(video.views),
              video.landing?.name || video.uploader
            );
          }
        }
      } catch (_) {}
    }

    for (const card of doc.select(".video-thumb")) {
      const anchor = card.selectFirst("a[href*='/videos/']");
      if (!anchor) continue;
      const image = card.selectFirst("img");
      const nameEl = card.selectFirst(".video-thumb-info__name");
      push(
        anchor.attr("href"),
        nameEl?.attr("title") || nameEl?.text || image?.attr("alt") || anchor.attr("aria-label"),
        image?.attr("data-src") || image?.attr("src"),
        card.selectFirst("[data-role='video-duration'], .thumb-image-container__duration")?.text,
        card.selectFirst(".video-thumb-views")?.text,
        card.selectFirst(".video-uploader__name")?.text
      );
    }

    if (!items.length) {
      for (const anchor of doc.select("a.video-thumb__image-container[href*='/videos/']")) {
        const image = anchor.selectFirst("img");
        push(
          anchor.attr("href"),
          image?.attr("alt") || anchor.attr("aria-label") || anchor.attr("title"),
          image?.attr("data-src") || image?.attr("src"),
          anchor.selectFirst("[data-role='video-duration'], .thumb-image-container__duration")?.text
        );
      }
    }

    const nextPage = Math.max(1, Number(page) || 1) + 1;
    let hasNextPage = false;
    for (const link of doc.select(".page-button-link")) {
      const href = link.attr("href") || "";
      if (href.includes(`page=${nextPage}`) || new RegExp(`/${nextPage}/?$`).test(href)) {
        hasNextPage = true;
        break;
      }
    }
    if (!hasNextPage) hasNextPage = !!doc.selectFirst("a[rel='next']");
    if (!hasNextPage) {
      const paginationBlock = this._jsonBlock(html, '"paginationProps":');
      if (paginationBlock) {
        try {
          const pagination = JSON.parse(paginationBlock);
          const current = Number(pagination.currentPageNumber) || 1;
          const last = Number(pagination.lastPageNumber) || current;
          hasNextPage = current < last;
        } catch (_) {}
      }
    }

    return { list: items, hasNextPage };
  }

  _jsonBlock(html, marker) {
    const start = html.indexOf(marker);
    if (start < 0) return "";
    let cursor = start + marker.length;
    while (cursor < html.length && html[cursor] !== "[" && html[cursor] !== "{") cursor += 1;
    if (cursor >= html.length) return "";
    const open = html[cursor];
    const close = open === "[" ? "]" : "}";
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = cursor; index < html.length; index += 1) {
      const char = html[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === open) depth += 1;
      else if (char === close) {
        depth -= 1;
        if (depth === 0) return html.slice(cursor, index + 1);
      }
    }
    return "";
  }

  async getDetail(url) {
    const res = await new Client().get(url, { headers: this.getHeaders(url) });
    const html = res.body;
    const doc = new Document(html);
    const title = this._clean(
      doc.selectFirst('meta[property="og:title"]')?.attr("content") || doc.selectFirst("h1")?.text || "Unknown"
    );
    const thumbMatch = html.match(/"thumbURL"\s*:\s*"([^"]+)"/);
    const imageUrl = this._unescape(
      thumbMatch ? thumbMatch[1] : (doc.selectFirst('meta[property="og:image"]')?.attr("content") || "")
    );
    const description = this._clean(doc.selectFirst('meta[property="og:description"]')?.attr("content"));

    const genre = [];
    const seen = {};
    try {
      const block = this._jsonBlock(html, '"tags":');
      const tags = block ? JSON.parse(block) : [];
      for (const tag of tags) {
        if (!tag || !tag.name || !(tag.isCategory || tag.isTag)) continue;
        const name = this._clean(tag.name);
        if (!name || seen[name]) continue;
        seen[name] = 1;
        genre.push({ name });
        if (genre.length >= 20) break;
      }
    } catch (_) {}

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
      const value = this._unescape(source);
      if (!value || seen[value]) return;
      seen[value] = 1;
      videos.push({
        url: value,
        quality: this._clean(quality) || "Auto",
        originalUrl: value,
        headers: this.getHeaders(url)
      });
    };

    const block = this._jsonBlock(html, '"sources":');
    if (block) {
      try {
        const data = JSON.parse(block);
        const groups = data && data.sources ? data.sources : data;
        for (const format of Object.keys(groups || {})) {
          if (format === "download") continue;
          const group = groups[format];
          if (!group || typeof group !== "object") continue;
          for (const label of Object.keys(group)) {
            const entry = group[label];
            if (typeof entry === "string") {
              push(entry, label);
            } else if (entry) {
              push(entry.src || entry.url || entry.file, entry.labelShort || label);
            }
          }
        }
      } catch (_) {}
    }

    const hls = html.match(/"hlsMasterPlaylistUrl"\s*:\s*"([^"]+)"/);
    if (hls) push(hls[1], "Auto (HLS)");

    if (!videos.length) {
      const mp4 = /"(https?:\\?\/\\?\/[^"]+?\.mp4[^"]*)"/g;
      let match;
      while ((match = mp4.exec(html)) !== null) {
        push(match[1], "MP4");
        if (videos.length >= 6) break;
      }
      const stream = /"(https?:\\?\/\\?\/[^"]+?\.m3u8[^"]*)"/g;
      while ((match = stream.exec(html)) !== null) {
        push(match[1], "Auto (HLS)");
        break;
      }
    }

    return videos;
  }

  async getPageList(url) { return []; }

  getFilterList() { return []; }

  getSourcePreferences() { return []; }
}
