const watchtowerSources = [{
    "name": "DramaFren",
    "lang": "all",
    "baseUrl": "https://v2.dramafren.org",
    "apiUrl": "https://v2.dramafren.org/wp-admin/admin-ajax.php",
    "iconUrl": "https://v2.dramafren.org/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/dramafren.js",
    "notes": "DramaFren — Dramabox catalogue with direct MP4 episode sources",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://v2.dramafren.org";

class DefaultExtension extends MProvider {
    constructor() { super(); }

    getBaseUrl() {
        return (new SharedPreferences().get("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "text/html,application/json",
            "Referer": this.getBaseUrl() + "/"
        };
    }

    decode(value) {
        return String(value || "")
            .replace(/&#0?38;/g, "&")
            .replace(/&amp;/g, "&")
            .replace(/&quot;/g, "\"")
            .replace(/&#0?39;/g, "'")
            .replace(/<[^>]+>/g, "")
            .trim();
    }

    parseCards(html) {
        const list = [];
        const re = /<article class="msdb-card">([\s\S]*?)<\/article>/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            const block = match[1];
            const href = (block.match(/href="([^"]+)"/i) || [])[1] || "";
            const img = (block.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || "";
            const title = (block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || "";
            const desc = (block.match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || "";
            if (!href) continue;
            list.push({
                name: this.decode(title),
                link: href.replace(/^https?:\/\/[^/]+/, ""),
                imageUrl: this.decode(img),
                description: this.decode(desc)
            });
        }
        return list;
    }

    async getPopular(page) {
        const html = (await new Client().get(this.getBaseUrl() + "/?msdb_catalog=1&msdb_page=" + page, this.getHeaders())).body;
        return { list: this.parseCards(html), hasNextPage: html.includes("msdb_page=" + (page + 1)) };
    }

    async getLatestUpdates(page) {
        return this.getPopular(page);
    }

    async search(query, page, filters) {
        const html = (await new Client().get(this.getBaseUrl() + "/?msdb_catalog=1&s=" + encodeURIComponent(query), this.getHeaders())).body;
        return { list: this.parseCards(html), hasNextPage: false };
    }

    async playlist(book, lang) {
        const body = "action=msdb_playlist&book=" + encodeURIComponent(book) + "&chapter=&lang=" + encodeURIComponent(lang || "en");
        const res = await new Client().post(
            this.getBaseUrl() + "/wp-admin/admin-ajax.php",
            Object.assign(this.getHeaders(), { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" }),
            body
        );
        const data = JSON.parse(res.body);
        return data.success ? (data.data.episodes || []) : [];
    }

    async getDetail(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const html = (await new Client().get(this.getBaseUrl() + path, this.getHeaders())).body;
        const book = (html.match(/data-book="(\d+)"/i) || [])[1] || (path.match(/msdb_book=(\d+)/) || [])[1];
        const lang = (html.match(/data-lang="([^"]+)"/i) || [])[1] || "en";
        const title = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "";
        const synopsis = (html.match(/class="msdb-synopsis"[^>]*>([\s\S]*?)<\/(?:p|div)>/i) || [])[1] || "";
        const imageUrl = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i) || [])[1] ||
            (html.match(/class="msdb-detail-poster"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"/i) || [])[1] || "";
        const chapters = [];
        if (book) {
            const episodes = await this.playlist(book, lang);
            episodes.forEach((ep, index) => {
                chapters.push({
                    name: ep.name || ("Episode " + (index + 1)),
                    url: "/?msdb_book=" + book + "&msdb_lang=" + lang + "&msdb_episode=" + (ep.id || (index + 1)),
                    dateUpload: "",
                    description: ep.id || ""
                });
            });
        }
        return {
            name: this.decode(title),
            description: this.decode(synopsis),
            imageUrl,
            genres: [],
            status: 0,
            chapters
        };
    }

    async getVideoList(url) {
        if (/^https?:\/\/.+\.(m3u8|mp4)(\?|$)/i.test(url)) {
            return [{ url, quality: "Auto", originalUrl: url }];
        }
        const book = (url.match(/msdb_book=(\d+)/) || [])[1];
        const lang = (url.match(/msdb_lang=([^&]+)/) || [])[1] || "en";
        const episodeId = (url.match(/msdb_episode=([^&]+)/) || [])[1];
        if (!book) return [];
        const episodes = await this.playlist(book, lang);
        const episode = episodes.find((ep) => String(ep.id) === String(episodeId)) || episodes[0];
        if (!episode || !episode.sources) return [];
        const sources = episode.sources;
        const output = [];
        ["1080", "720", "540", "auto"].forEach((quality) => {
            if (sources[quality]) output.push({ url: sources[quality], quality, originalUrl: sources[quality] });
        });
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
                dialogTitle: "DramaFren URL",
                dialogMessage: "Base URL used for catalogue and episode requests."
            }
        }];
    }
}
