const watchtowerSources = [{
    "name": "KiligDrama",
    "lang": "all",
    "baseUrl": "https://kiligdrama.com",
    "apiUrl": "https://kiligdrama.com",
    "iconUrl": "https://kiligdrama.com/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/kiligdrama.js",
    "notes": "KiligDrama — free HD short dramas, English catalogue",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://kiligdrama.com";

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

    decode(value) {
        return String(value || "")
            .replace(/&#x27;/g, "'")
            .replace(/&#0?39;/g, "'")
            .replace(/&quot;/g, "\"")
            .replace(/&amp;/g, "&")
            .trim();
    }

    async page(path) {
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        return res.body;
    }

    async getPopular(page) {
        const html = await this.page("/en?page=" + page);
        return { list: this.parseCards(html), hasNextPage: html.includes("page=" + (page + 1)) };
    }

    async getLatestUpdates(page) {
        const html = await this.page("/en?page=" + page);
        return { list: this.parseCards(html), hasNextPage: false };
    }

    async search(query, page, filters) {
        let list = this.parseCards(await this.page("/en/search?q=" + encodeURIComponent(query)));
        if (list.length === 0) {
            const needle = query.toLowerCase();
            list = this.parseCards(await this.page("/en")).filter((item) =>
                item.name.toLowerCase().includes(needle)
            );
        }
        return { list, hasNextPage: false };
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
            description,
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
        const direct = /https?:\\?\/\\?\/[^"'\s<>]+\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/gi;
        let match;
        while ((match = direct.exec(html)) !== null) {
            const stream = match[0].replace(/\\\//g, "/");
            if (seen[stream]) continue;
            seen[stream] = true;
            output.push({ url: stream, quality: "Auto", originalUrl: stream });
        }
        if (output.length === 0) {
            const iframe = html.match(/<iframe[^>]+src="([^"]+)"/i);
            if (iframe) {
                const stream = this.absolute(iframe[1]);
                output.push({ url: stream, quality: "WebView", originalUrl: stream });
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
