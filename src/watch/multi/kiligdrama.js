const watchtowerSources = [{
    "name": "KiligDrama",
    "lang": "all",
    "baseUrl": "https://kiligdrama.com",
    "apiUrl": "https://kiligdrama.com",
    "iconUrl": "https://kiligdrama.com/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.2.0",
    "pkgPath": "watch/multi/kiligdrama.js",
    "notes": "KiligDrama — free HD short dramas, English catalogue",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://kiligdrama.com";
const GCM_KEY_B64 = "QC6Ir2trghxRAyyyWZEOEFR4GgLhnfQ4A19I3QBlQkc=";

function kg_fromUtf8(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    if (b < 0x80) { s += String.fromCharCode(b); i++; }
    else if (b >= 0xc0 && b < 0xe0) { s += String.fromCharCode(((b & 31) << 6) | (bytes[i + 1] & 63)); i += 2; }
    else if (b >= 0xe0 && b < 0xf0) { s += String.fromCharCode(((b & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63)); i += 3; }
    else {
      let cp = ((b & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63);
      cp -= 0x10000;
      s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023));
      i += 4;
    }
  }
  return s;
}

const KG_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function kg_b64u(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i], b1 = i + 1 < bytes.length ? bytes[i + 1] : 0, b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += KG_B64.charAt(b0 >> 2) + KG_B64.charAt(((b0 & 3) << 4) | (b1 >> 4));
    if (i + 1 < bytes.length) out += KG_B64.charAt(((b1 & 15) << 2) | (b2 >> 6));
    if (i + 2 < bytes.length) out += KG_B64.charAt(b2 & 63);
  }
  return out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function kg_unb64u(str) {
  const s = String(str).replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/]/g, "");
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const n0 = KG_B64.indexOf(s.charAt(i)), n1 = KG_B64.indexOf(s.charAt(i + 1));
    const n2 = i + 2 < s.length ? KG_B64.indexOf(s.charAt(i + 2)) : -1;
    const n3 = i + 3 < s.length ? KG_B64.indexOf(s.charAt(i + 3)) : -1;
    out.push((n0 << 2) | (n1 >> 4));
    if (n2 >= 0) out.push(((n1 & 15) << 4) | (n2 >> 2));
    if (n3 >= 0) out.push(((n2 & 3) << 6) | n3);
  }
  return out;
}

function kg_hex(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
  return s;
}

// ── AES-256-GCM (block cipher + GHASH) ───────────────────────────────────────
const KG_SBOX = [
99,124,119,123,242,107,111,197,48,1,103,43,254,215,171,118,202,130,201,125,250,89,71,240,173,212,162,175,156,164,114,192,
183,253,147,38,54,63,247,204,52,165,229,241,113,216,49,21,4,199,35,195,24,150,5,154,7,18,128,226,235,39,178,117,
9,131,44,26,27,110,90,160,82,59,214,179,41,227,47,132,83,209,0,237,32,252,177,91,106,203,190,57,74,76,88,207,
208,239,170,251,67,77,51,133,69,249,2,127,80,60,159,168,81,163,64,143,146,157,56,245,188,182,218,33,16,255,243,210,
205,12,19,236,95,151,68,23,196,167,126,61,100,93,25,115,96,129,79,220,34,42,144,136,70,238,184,20,222,94,11,219,
224,50,58,10,73,6,36,92,194,211,172,98,145,149,228,121,231,200,55,109,141,213,78,169,108,86,244,234,101,122,174,8,
186,120,37,46,28,166,180,198,232,221,116,31,75,189,139,138,112,62,181,102,72,3,246,14,97,53,87,185,134,193,29,158,
225,248,152,17,105,217,142,148,155,30,135,233,206,85,40,223,140,161,137,13,191,230,66,104,65,153,45,15,176,84,187,22];

function kg_xtime(x) { x <<= 1; if (x & 0x100) x ^= 0x11b; return x & 255; }
function kg_gmul(a, b) { let p = 0; for (let i = 0; i < 8; i++) { if (b & 1) p ^= a; b >>= 1; a = kg_xtime(a); } return p & 255; }

function kg_expandKey(key) {
  const Nk = 8, Nr = 14, w = [];
  for (let i = 0; i < Nk; i++) w.push([key[4 * i], key[4 * i + 1], key[4 * i + 2], key[4 * i + 3]]);
  let rcon = 1;
  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let t = w[i - 1].slice(0);
    if (i % Nk === 0) {
      t = [t[1], t[2], t[3], t[0]];
      for (let j = 0; j < 4; j++) t[j] = KG_SBOX[t[j]];
      t[0] ^= rcon; rcon = kg_xtime(rcon);
    } else if (i % Nk === 4) {
      for (let j = 0; j < 4; j++) t[j] = KG_SBOX[t[j]];
    }
    const prev = w[i - Nk];
    w.push([prev[0] ^ t[0], prev[1] ^ t[1], prev[2] ^ t[2], prev[3] ^ t[3]]);
  }
  return w;
}

function kg_addRoundKey(s, w, round) {
  for (let c = 0; c < 4; c++) {
    const word = w[round * 4 + c];
    for (let r = 0; r < 4; r++) s[4 * c + r] ^= word[r];
  }
}

function kg_encryptBlock(w, block) {
  const s = block.slice(0);
  kg_addRoundKey(s, w, 0);
  for (let round = 1; round <= 13; round++) {
    for (let i = 0; i < 16; i++) s[i] = KG_SBOX[s[i]];
    const t = s.slice(0);
    s[0] = t[0]; s[1] = t[5]; s[2] = t[10]; s[3] = t[15];
    s[4] = t[4]; s[5] = t[9]; s[6] = t[14]; s[7] = t[3];
    s[8] = t[8]; s[9] = t[13]; s[10] = t[2]; s[11] = t[7];
    s[12] = t[12]; s[13] = t[1]; s[14] = t[6]; s[15] = t[11];
    for (let c = 0; c < 4; c++) {
      const a0 = s[4 * c], a1 = s[4 * c + 1], a2 = s[4 * c + 2], a3 = s[4 * c + 3];
      s[4 * c] = kg_gmul(a0, 2) ^ kg_gmul(a1, 3) ^ a2 ^ a3;
      s[4 * c + 1] = a0 ^ kg_gmul(a1, 2) ^ kg_gmul(a2, 3) ^ a3;
      s[4 * c + 2] = a0 ^ a1 ^ kg_gmul(a2, 2) ^ kg_gmul(a3, 3);
      s[4 * c + 3] = kg_gmul(a0, 3) ^ a1 ^ a2 ^ kg_gmul(a3, 2);
    }
    kg_addRoundKey(s, w, round);
  }
  for (let i = 0; i < 16; i++) s[i] = KG_SBOX[s[i]];
  const u = s.slice(0);
  s[0] = u[0]; s[1] = u[5]; s[2] = u[10]; s[3] = u[15];
  s[4] = u[4]; s[5] = u[9]; s[6] = u[14]; s[7] = u[3];
  s[8] = u[8]; s[9] = u[13]; s[10] = u[2]; s[11] = u[7];
  s[12] = u[12]; s[13] = u[1]; s[14] = u[6]; s[15] = u[11];
  kg_addRoundKey(s, w, 14);
  return s;
}

function kg_gfMul(X, Y) {
  const Z = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  const V = X.slice(0);
  for (let i = 0; i < 128; i++) {
    if ((Y[Math.floor(i / 8)] >> (7 - (i % 8))) & 1) {
      for (let j = 0; j < 16; j++) Z[j] ^= V[j];
    }
    const lsb = V[15] & 1;
    for (let j = 15; j > 0; j--) V[j] = ((V[j] >> 1) | ((V[j - 1] & 1) << 7)) & 255;
    V[0] = (V[0] >> 1) & 255;
    if (lsb) V[0] ^= 0xe1;
  }
  return Z;
}

function kg_gcmTag(keyW, aad, ct) {
  const H = kg_encryptBlock(keyW, [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]);
  let Y = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  const absorb = (data) => {
    for (let i = 0; i < data.length; i += 16) {
      const blk = data.slice(i, i + 16);
      while (blk.length < 16) blk.push(0);
      for (let j = 0; j < 16; j++) Y[j] ^= blk[j];
      Y = kg_gfMul(H, Y);
    }
  };
  absorb(aad || []);
  absorb(ct);
  const lenBlock = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  const aadBits = (aad ? aad.length : 0) * 8, ctBits = ct.length * 8;
  lenBlock[4] = (aadBits >>> 24) & 255; lenBlock[5] = (aadBits >>> 16) & 255; lenBlock[6] = (aadBits >>> 8) & 255; lenBlock[7] = aadBits & 255;
  lenBlock[12] = (ctBits >>> 24) & 255; lenBlock[13] = (ctBits >>> 16) & 255; lenBlock[14] = (ctBits >>> 8) & 255; lenBlock[15] = ctBits & 255;
  for (let k = 0; k < 16; k++) Y[k] ^= lenBlock[k];
  return kg_gfMul(H, Y);
}

function kg_ctrNext(counter) {
  for (let k = 15; k >= 12; k--) { counter[k] = (counter[k] + 1) & 255; if (counter[k] !== 0) break; }
}

function kg_gcmEncrypt(key, iv, aad, plaintext) {
  const w = kg_expandKey(key);
  const J0 = iv.concat([0, 0, 0, 1]);
  const ct = [], counter = J0.slice(0);
  for (let i = 0; i < plaintext.length; i += 16) {
    kg_ctrNext(counter);
    const ks = kg_encryptBlock(w, counter);
    const blk = plaintext.slice(i, i + 16);
    for (let j = 0; j < blk.length; j++) ct.push(blk[j] ^ ks[j]);
  }
  const S = kg_gcmTag(w, aad, ct);
  const ek = kg_encryptBlock(w, J0);
  const tag = [];
  for (let t = 0; t < 16; t++) tag.push(S[t] ^ ek[t]);
  return { ct, tag };
}

function kg_gcmDecrypt(key, iv, aad, ct, tag) {
  const w = kg_expandKey(key);
  const J0 = iv.concat([0, 0, 0, 1]);
  const pt = [], counter = J0.slice(0);
  for (let i = 0; i < ct.length; i += 16) {
    kg_ctrNext(counter);
    const ks = kg_encryptBlock(w, counter);
    const blk = ct.slice(i, i + 16);
    for (let j = 0; j < blk.length; j++) pt.push(blk[j] ^ ks[j]);
  }
  const S = kg_gcmTag(w, aad, ct);
  const ek = kg_encryptBlock(w, J0);
  for (let t = 0; t < 16; t++) if ((S[t] ^ ek[t]) !== tag[t]) throw new Error("handshake token auth failed");
  return pt;
}


function kg_decryptGcm(encB64) {
    const raw = kg_unb64u(encB64);
    if (raw.length < 29) throw new Error("descriptor too short");
    const iv = raw.slice(0, 12);
    const tag = raw.slice(raw.length - 16);
    const ct = raw.slice(12, raw.length - 16);
    return kg_fromUtf8(kg_gcmDecrypt(kg_unb64u(GCM_KEY_B64), iv, [], ct, tag));
}

class DefaultExtension extends MProvider {
    constructor() { super(); }

    getBaseUrl() {
        return (new SharedPreferences().get("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml",
            "Referer": this.getBaseUrl() + "/en"
        };
    }

    absolute(url) {
        if (!url) return "";
        if (url.startsWith("//")) return "https:" + url;
        return url.startsWith("http") ? url : this.getBaseUrl() + (url.startsWith("/") ? url : "/" + url);
    }

    titleFromSlug(slug) {
        return slug.replace(/^\d+-/, "").split("-").filter(Boolean)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
    }

    decode(value) {
        return String(value || "")
            .replace(/&#x27;/g, "'")
            .replace(/&#0?39;/g, "'")
            .replace(/&quot;/g, "\"")
            .replace(/&amp;/g, "&")
            .trim();
    }

    parseCards(html) {
        const list = [];
        const seen = {};
        const re = /<a[^>]+aria-label="([^"]+)"[^>]+href="(?:https?:\/\/[^"\s]+)?\/en\/drama\/([a-z0-9-]+)"[\s\S]*?<img[^>]+src="([^"]+)"/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            const slug = match[2];
            if (seen[slug] || slug === "drama") continue;
            seen[slug] = true;
            list.push({
                name: this.decode(match[1]),
                link: "/en/drama/" + slug,
                imageUrl: this.absolute(this.decode(match[3])),
                description: ""
            });
        }
        return list;
    }

    sectionHtml(html, title) {
        const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const m = new RegExp("<h2[^>]*>[\\s\\S]{0,900}?" + escaped, "i").exec(html);
        if (!m) return "";
        const start = m.index;
        const next = html.indexOf("<h2", start + 4);
        return html.slice(start, next > start ? next : html.length);
    }

    async page(path) {
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        return res.body;
    }

    async listing(path, page) {
        const suffix = page > 1 ? "/page/" + page : "";
        const html = await this.page(path + suffix);
        const main = html.split(/<aside/i)[0];
        return {
            list: this.parseCards(main),
            hasNextPage: html.indexOf(path + "/page/" + (page + 1)) !== -1
        };
    }

    async getPopular(page) {
        return this.listing("/en/genre/popular", page);
    }

    async getLatestUpdates(page) {
        return this.listing("/en/genre/new-releases", page);
    }

    async search(query, page, filters) {
        const html = await this.page("/en/search?q=" + encodeURIComponent(query) + (page > 1 ? "&page=" + page : ""));
        let list = this.parseCards(html);
        if (list.length === 0 && page === 1) {
            const catalogue = this.parseCards((await this.page("/en/drama")).split(/<aside/i)[0]);
            const needle = String(query || "").toLowerCase();
            list = catalogue.filter((item) =>
                item.name.toLowerCase().indexOf(needle) !== -1 ||
                item.link.toLowerCase().indexOf(needle) !== -1
            );
        }
        return {
            list,
            hasNextPage: html.indexOf("page=" + (page + 1)) !== -1
        };
    }

    async getCustomList(id, page) {
        page = Math.max(1, Number(page) || 1);
        if (id === "featured") {
            const html = await this.page("/en");
            const marker = html.indexOf('aria-label="Featured short dramas"');
            let list = [];
            if (marker >= 0) {
                const end = html.indexOf("<h2", marker);
                list = this.parseCards(html.slice(marker, end > marker ? end : marker + 30000));
            }
            if (list.length === 0) list = this.parseCards(this.sectionHtml(html, "Featured"));
            return { list, hasNextPage: false };
        }
        const lists = {
            "trending": "/en/genre/trending",
            "new-this-week": "/en/genre/new-releases",
            "most-watched": "/en/genre/popular",
            "adored": "/en/genre/adored",
            "anime": "/en/genre/anime",
            "bl-lgbtq": "/en/genre/bl-lgbtq",
            "ceo-billionaire": "/en/genre/ceo-billionaire",
            "dark-romance": "/en/genre/dark-romance",
            "divorce-remarriage": "/en/genre/divorce-remarriage",
            "enemies-to-lovers": "/en/genre/enemies-to-lovers",
            "family-drama": "/en/genre/family-drama",
            "fantasy": "/en/genre/fantasy",
            "harem-polyamory": "/en/genre/harem-polyamory",
            "hidden-identity": "/en/genre/hidden-identity",
            "historical": "/en/genre/historical",
            "mafia": "/en/genre/mafia",
            "marriage-love": "/en/genre/marriage-love",
            "modern-drama": "/en/genre/modern-drama",
            "mystery-suspense": "/en/genre/mystery-suspense",
            "new-releases": "/en/genre/new-releases",
            "popular": "/en/genre/popular",
            "powerful-hero": "/en/genre/powerful-hero",
            "pregnancy-babies": "/en/genre/pregnancy-babies",
            "regret": "/en/genre/regret",
            "reunion": "/en/genre/reunion",
            "revenge": "/en/genre/revenge",
            "rich-family": "/en/genre/rich-family",
            "rise-comeback": "/en/genre/rise-comeback",
            "romance": "/en/genre/romance",
            "second-chance": "/en/genre/second-chance",
            "strong-women": "/en/genre/strong-women",
            "system": "/en/genre/system",
            "youth-campus": "/en/genre/youth-campus"
        };
        return lists[id] ? this.listing(lists[id], page) : { list: [], hasNextPage: false };
    }

    async getDetail(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const html = await this.page(path);
        const title = (html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const description = (html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const imageUrl = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const slug = (path.match(/\/en\/drama\/([^/?#]+)/) || [])[1] || "";
        const chapters = [];
        const seen = {};
        const re = /(?:href="|\\")((?:\/en)?\/drama\/[^"\\]+\/episode-(\d+))/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            const link = match[1].replace(/\\\//g, "/");
            if (seen[link]) continue;
            seen[link] = true;
            chapters.push({ name: "Episode " + match[2], url: link, dateUpload: "" });
        }
        if (chapters.length === 0 && slug) {
            const count = Number((html.match(/(\d+)\s+episodes?/i) || [])[1] || 0);
            for (let i = 1; i <= count; i++) {
                chapters.push({ name: "Episode " + i, url: "/en/drama/" + slug + "/episode-" + i, dateUpload: "" });
            }
        }
        chapters.sort((a, b) => Number(a.name.split(" ").pop()) - Number(b.name.split(" ").pop()));
        return {
            name: this.decode(title).replace(/\s*[·|]\s*KiligDrama.*$/i, "").trim(),
            description: this.decode(description),
            imageUrl: this.absolute(imageUrl),
            genres: [],
            status: 0,
            chapters
        };
    }

    async getVideoList(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const html = await this.page(path);
        const output = [];
        const seen = {};
        const push = (stream, quality, type) => {
            stream = String(stream || "").trim();
            const kind = String(type || "").toLowerCase();
            if (kind === "srt" || kind === "vtt" || kind === "ass" || kind === "subtitle" || kind === "text") return;
            if (!/^https?:\/\//i.test(stream) || seen[stream]) return;
            const videoType = kind === "mp4" || kind === "hls" || kind === "dash" ||
                kind === "storyreel" || kind === "dramawave" || kind === "video";
            const looksVideo = /\.(m3u8|mp4)(?:[?#]|$)/i.test(stream) ||
                stream.indexOf(".m3u8") !== -1 || stream.indexOf(".mp4") !== -1;
            if (!videoType && !looksVideo) return;
            seen[stream] = true;
            output.push({
                url: stream,
                quality: quality || "Auto",
                originalUrl: stream
            });
        };

        // The API descriptor is the only reliable source: the copy embedded in
        // the SSR page can carry an expired `verify` signature, and signed CDNs
        // reject a Referer header, so videos must stay header-free.
        const bookId = (html.match(/\\?"book_?[Ii]d\\?"\s*:\s*\\?"([A-Za-z0-9-]+)\\?"/) || [])[1];
        const serial = (path.match(/episode-(\d+)/) || [])[1];
        const addChain = (chain) => {
            if (!Array.isArray(chain)) return;
            const fresh = chain.filter((item) => item && item.enc && item.refresh === true);
            for (const item of (fresh.length ? fresh : chain)) {
                if (!item || !item.enc) continue;
                const quality = item.type === "hls" ? "HLS" : item.type === "mp4" ? "MP4" : "Auto";
                try {
                    push(kg_decryptGcm(item.enc), quality, item.type);
                } catch (_) {}
            }
        };
        if (bookId && serial) {
            const queries = ["?lang=en&refresh=1", "?lang=en", ""];
            for (const query of queries) {
                if (output.length > 0) break;
                try {
                    const res = await new Client().get(
                        this.getBaseUrl() + "/api/episode-source/" + bookId + "/" + serial + query,
                        {
                            "User-Agent": this.getHeaders()["User-Agent"],
                            "Accept": "application/json",
                            "Referer": this.getBaseUrl() + "/en"
                        }
                    );
                    const data = JSON.parse(res.body);
                    addChain(data.descriptor && data.descriptor.chain);
                    addChain(data.chain);
                    addChain(data.sources);
                } catch (_) {}
            }
        }

        if (output.length === 0) {
            const re = /\\?"enc\\?"\s*:\s*\\?"([A-Za-z0-9+/=_-]{40,})\\?"/g;
            let match;
            while ((match = re.exec(html)) !== null) {
                try {
                    push(kg_decryptGcm(match[1]), "HLS");
                } catch (_) {}
            }
        }

        if (output.length === 0) {
            const direct = /https?:\\?\/\\?\/[^"'\s<>]+\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/gi;
            let match;
            while ((match = direct.exec(html)) !== null) {
                push(match[0].replace(/\\\//g, "/"), "Auto");
            }
        }
        return output;
    }

    getFilterList() { return []; }

    getSourcePreferences() {
        return [{
            key: "base_url",
            editTextPreference: {
                title: "Site URL",
                summary: DEFAULT_BASE,
                value: DEFAULT_BASE,
                dialogTitle: "KiligDrama URL",
                dialogMessage: "Base URL used for catalogue and episode requests."
            }
        }];
    }
}
