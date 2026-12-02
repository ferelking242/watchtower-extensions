const watchtowerSources = [{
    "name": "Narto Drama",
    "lang": "all",
    "baseUrl": "https://narto-drama.com",
    "apiUrl": "https://narto-drama.com",
    "iconUrl": "https://narto-drama.com/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.1.0",
    "pkgPath": "watch/multi/narto_drama.js",
    "notes": "Narto Drama — multi-provider short drama hub with curated sections, provider/genre filters and import links",
    "editableBaseUrl": true,
    "hasCloudflare": true
}];

const DEFAULT_BASE = "https://narto-drama.com";
const DEFAULT_PROVIDER = "anyreel";
const LANG = "en-US";

const PROVIDERS = [
    ["AnyReel", "anyreel"],
    ["BibiShort", "bibishort"],
    ["CandyJar", "candyjar"],
    ["CinerraShort", "cinerrashort"],
    ["CubeTV", "cubetv"],
    ["DotDrama", "dotdrama"],
    ["DotDrama II", "dotdrama2"],
    ["Dramabite", "dramabite"],
    ["DramaBox", "dramabox"],
    ["DramaNova", "dramanova"],
    ["DramaShine", "dramashine"],
    ["DramaShorts", "dramashorts"],
    ["DramaTV", "dramatv"],
    ["DramaWave", "dramawave"],
    ["DreameShort", "dreameshort"],
    ["FlareFlow", "flareflow"],
    ["FlexTV", "flextv"],
    ["FlickReels", "flickreels"],
    ["FreeDrama", "freedrama"],
    ["FreeReels", "freereels"],
    ["Fun Drama", "fundrama"],
    ["GoodShort", "goodshort"],
    ["GoroGoro", "gorogoro"],
    ["HappyShort", "happyshort"],
    ["iDrama", "idrama"],
    ["JoyReels", "joyreels"],
    ["KalosTV", "kalostv"],
    ["Melolo", "melolo"],
    ["MicroDrama", "microdrama"],
    ["MiniShorts", "minishorts"],
    ["MinuteDrama", "minutedrama"],
    ["MoboReels", "moboreels"],
    ["My Drama", "mydrama"],
    ["MyRelle", "myrelle"],
    ["NetShort", "netshort"],
    ["OhMyTV", "ohmytv"],
    ["PineDrama", "pinedrama"],
    ["Playlet", "playlet"],
    ["RapidTV", "rapidtv"],
    ["RapidTV II", "rapidtv2"],
    ["RaptDrama", "raptdrama"],
    ["Reelala", "reelala"],
    ["ReelBuzz", "reelbuzz"],
    ["Reelife", "reelife"],
    ["ReelShort", "reelshort"],
    ["SAROS TV", "sarostv"],
    ["Sereal+", "serealplus"],
    ["Shortical", "shortical"],
    ["ShortMax", "shortmax"],
    ["ShortPeak", "shortpeak"],
    ["SixthShort", "sixthshort"],
    ["StardustTV", "stardusttv"],
    ["StarShort", "starshort"],
    ["Storeel", "storeel"],
    ["StoryReel", "storyreel"],
    ["TopDrama", "topdrama"],
    ["Velolo", "velolo"],
    ["Vigloo", "vigloo"],
    ["Vyntage", "vyntage"]
];

const GENRES = [
    ["Romance", "romance"],
    ["Sweet Romance", "sweet-romance"],
    ["Revenge", "revenge"],
    ["CEO", "ceo"],
    ["Mafia", "mafia"],
    ["Heiress", "heiress"],
    ["Elite Families", "elite-families"],
    ["Hidden Identity", "hidden-identity"],
    ["Strong Female Lead", "strong-female-lead"],
    ["Counterattack", "counterattack"],
    ["Zero to Hero", "zero-to-hero"],
    ["Boss Lady", "boss-lady"],
    ["High Society", "high-society"],
    ["Time Travel", "time-travel"],
    ["Fantasy", "fantasy"],
    ["System", "system"],
    ["Modern", "modern"],
    ["Urban", "urban"],
    ["Drama", "drama"],
    ["Male Lead", "male-lead-2"]
];

const SECTION_ALIASES = {
    hot: ["hot", "trending", "picks", "for you", "foryou", "home"],
    new: ["new", "latest", "recent", "nouveautes"],
    forbidden: ["forbidden love", "forbidden"],
    romance: ["romance"],
    original: ["original", "originals"],
    asian: ["asian"]
};

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this._tabKeys = {};
    }

    getBaseUrl() {
        return (this.getPref("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    getPref(key) {
        const prefs = new SharedPreferences();
        try {
            // The app bridge requires a non-null default for getString.
            if (typeof prefs.getString === "function") {
                const value = prefs.getString(key, "");
                if (value !== undefined && value !== null && value !== "") return String(value);
            }
            if (typeof prefs.get === "function") {
                const value = prefs.get(key);
                if (value !== undefined && value !== null) return String(value);
            }
        } catch (_) {}
        return "";
    }

    setPref(key, value) {
        const prefs = new SharedPreferences();
        try {
            if (typeof prefs.setString === "function") {
                prefs.setString(key, value);
                return;
            }
            if (typeof prefs.set === "function") prefs.set(key, value);
        } catch (_) {}
    }

    cookie() {
        let value = this.getPref("nd_cookie");
        if (!value) {
            value = "nd_ck=" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
            this.setPref("nd_cookie", value);
        }
        return value;
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
            "Referer": String(this.getBaseUrl()) + "/",
            "Cookie": String(this.cookie())
        };
    }

    apiHeaders() {
        const headers = this.getHeaders();
        headers["Accept"] = "application/json, text/plain, */*";
        headers["X-Requested-With"] = "XMLHttpRequest";
        return headers;
    }

    decode(value) {
        return String(value || "")
            .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
            .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
            .replace(/&nbsp;/g, " ")
            .replace(/&hellip;/g, "…")
            .replace(/&mdash;/g, "—")
            .replace(/&ndash;/g, "–")
            .replace(/&quot;/g, "\"")
            .replace(/&#0?39;/g, "'")
            .replace(/&apos;/g, "'")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&amp;/g, "&");
    }

    stripTags(value) {
        return this.decode(String(value || "").replace(/<[^>]*>/g, " "))
            .replace(/\s+/g, " ")
            .trim();
    }

    absolute(url) {
        const value = this.decode(url || "").trim();
        if (!value) return "";
        if (/^https?:\/\//i.test(value)) return value;
        if (value.startsWith("//")) return "https:" + value;
        return this.getBaseUrl() + (value.startsWith("/") ? value : "/" + value);
    }

    relative(url) {
        const value = this.decode(url || "").trim();
        if (!value) return "";
        if (/^https?:\/\//i.test(value)) return value.replace(/^https?:\/\/[^/]+/i, "") || "/";
        if (value.startsWith("//")) return value.replace(/^\/\/[^/]+/i, "") || "/";
        return value.startsWith("/") ? value : "/" + value;
    }

    buildQuery(params) {
        const parts = [];
        Object.keys(params || {}).forEach((key) => {
            const value = params[key];
            if (value === undefined || value === null || String(value) === "") return;
            parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)));
        });
        return parts.join("&");
    }

    queryParams(path) {
        const out = {};
        const query = String(path || "").split("?")[1] || "";
        query.split("&").forEach((pair) => {
            if (!pair) return;
            const index = pair.indexOf("=");
            const key = index === -1 ? pair : pair.slice(0, index);
            const raw = index === -1 ? "" : pair.slice(index + 1);
            try {
                out[decodeURIComponent(key)] = decodeURIComponent(raw.replace(/\+/g, " "));
            } catch (_) {
                out[key] = raw;
            }
        });
        return out;
    }

    normalizeKey(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/[àáâãäå]/g, "a")
            .replace(/[èéêë]/g, "e")
            .replace(/[ìíîï]/g, "i")
            .replace(/[òóôõö]/g, "o")
            .replace(/[ùúûü]/g, "u")
            .replace(/ç/g, "c")
            .replace(/[^a-z0-9]+/g, " ")
            .trim();
    }

    firstMatch(html, patterns) {
        const text = String(html || "");
        for (const pattern of patterns) {
            const match = text.match(pattern);
            if (match && match[1]) return match[1];
        }
        return "";
    }

    withTimeout(promise, ms) {
        return Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error("timeout after " + ms + "ms")), ms))
        ]);
    }

    async page(path) {
        const started = Date.now();
        try {
            const res = await this.withTimeout(
                new Client().get(this.getBaseUrl() + path, this.getHeaders()),
                45000
            );
            console.log("[Narto] page " + path + " " + (Date.now() - started) + "ms status=" + (res && res.statusCode));
            return res && res.body ? res.body : "";
        } catch (e) {
            console.warn("[Narto] page " + path + " failed in " + (Date.now() - started) + "ms: " + (e && e.message ? e.message : e));
            throw e;
        }
    }

    async api(path, params) {
        const query = this.buildQuery(params || {});
        const url = this.getBaseUrl() + path + (query ? "?" + query : "");
        const started = Date.now();
        try {
            const res = await this.withTimeout(
                new Client().get(url, this.apiHeaders()),
                45000
            );
            const elapsed = Date.now() - started;
            console.log("[Narto] api " + path + " " + elapsed + "ms status=" + (res && res.statusCode));
            const body = res && res.body ? res.body : "";
            if (!body) throw new Error("Empty response from " + path);
            return JSON.parse(body);
        } catch (e) {
            console.warn("[Narto] api " + path + " failed in " + (Date.now() - started) + "ms: " + (e && e.message ? e.message : e));
            throw e;
        }
    }

    async fetchSections(options) {
        const opts = options || {};
        const key = JSON.stringify(opts);
        this._sectionsCache = this._sectionsCache || {};
        if (this._sectionsCache[key]) return this._sectionsCache[key];
        const params = {
            provider: opts.provider || DEFAULT_PROVIDER,
            lang: LANG,
            target_lang: LANG
        };
        if (opts.typeContext) params.type_context = opts.typeContext;
        if (opts.query) params.q = opts.query;
        if (opts.onlyTab) {
            params.only_tab = opts.onlyTab;
            params["tab_pages[" + opts.onlyTab + "]"] = Math.max(1, Number(opts.page) || 1);
        }
        const request = (async () => {
            const data = await this.api("/home/providers/sections", params);
            if (!data || data.ok !== true) throw new Error("Narto sections unavailable");
            return data;
        })();
        this._sectionsCache[key] = request;
        try {
            return await request;
        } catch (e) {
            delete this._sectionsCache[key];
            throw e;
        }
    }

    parseCards(html) {
        const list = [];
        const seen = {};
        const push = (rawLink, rawName, rawImage, rawDescription) => {
            const link = this.relative(rawLink);
            if (!link) return;
            if (!/\/detail\/watch\/|\/search\/import|\/watch\//.test(link)) return;
            const key = link.split("#")[0];
            if (seen[key]) return;
            seen[key] = true;
            list.push({
                name: this.stripTags(rawName) || "Untitled",
                link,
                imageUrl: this.absolute(rawImage),
                description: this.stripTags(rawDescription)
            });
        };

        const chunks = String(html || "").split(/<article\b/i).slice(1);
        chunks.forEach((raw) => {
            const block = raw.split(/<\/article>/i)[0];
            const classes = (block.match(/class=["']([^"']*)["']/i) || [])[1] || "";
            if (/hero|promo|card-ad|nd-search-ad/i.test(classes)) return;
            const link =
                (block.match(/data-watch-url=["']([^"']+)["']/i) || [])[1] ||
                (block.match(/<a[^>]+href=["']([^"']+)["']/i) || [])[1] ||
                "";
            if (!link) return;
            const name =
                (block.match(/data-movie-title=["']([^"']*)["']/i) || [])[1] ||
                (block.match(/<h3[^>]*class=["'][^"']*title[^"']*["'][^>]*title=["']([^"']*)["']/i) || [])[1] ||
                (block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] ||
                (block.match(/<img[^>]+alt=["']([^"']*)["']/i) || [])[1] ||
                (block.match(/aria-label=["'](?:Open\s+)?([^"']+)["']/i) || [])[1] ||
                "";
            const image =
                (block.match(/<img[^>]*class=["'][^"']*poster[^"']*["'][^>]*src=["']([^"']+)["']/i) || [])[1] ||
                (block.match(/<img[^>]+data-src=["']([^"']+)["']/i) || [])[1] ||
                (block.match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1] ||
                "";
            const description =
                (block.match(/class=["'][^"']*(?:description|movie-meta-line|provider-search-desc)[^"']*["'][^>]*>([\s\S]*?)<\//i) || [])[1] ||
                "";
            push(link, name, image, description);
        });

        if (!list.length) {
            const re = /<a[^>]+href=["']([^"']+)["'][^>]*>[\s\S]{0,600}?<img[^>]+(?:data-src|src)=["']([^"']+)["'][^>]*(?:alt=["']([^"']*)["'])?/gi;
            let match;
            while ((match = re.exec(html)) !== null) {
                push(match[1], match[3] || "", match[2], "");
            }
        }
        return list;
    }

    parsePager(html, page) {
        const text = String(html || "");
        const label = text.match(/Page\s+(\d+)\s+of\s+(\d+)/i);
        if (label) return Number(label[1]) < Number(label[2]);
        const next = Number(page) + 1;
        if (new RegExp("page=" + next + "(?:[&\"'])", "i").test(text)) return true;
        return /<a[^>]+class=["'][^"']*pager-link[^"']*["'][^>]*>\s*(?:Next|Suivant)\s*</i.test(text);
    }

    itemFromJson(item) {
        if (!item || typeof item !== "object") return null;
        let link = this.relative(item.watch_url || item.url || "");
        if (!link) return null;
        const extra = {};
        if (item.poster_url) extra.poster = this.absolute(item.poster_url);
        if (item.description) extra.desc = String(item.description);
        if (Array.isArray(item.tag_names) && item.tag_names.length) extra.tags = item.tag_names.join(",");
        if (item.category_name) extra.provider_name = item.category_name;
        if (item.book_id) extra.book_id = item.book_id;
        const query = this.buildQuery(extra);
        if (query) link += (link.indexOf("?") === -1 ? "?" : "&") + query;
        return {
            name: this.stripTags(item.title || item.name || "Untitled"),
            link,
            imageUrl: this.absolute(item.poster_url || item.poster || item.image || ""),
            description: this.stripTags(item.description || ""),
            genre: Array.isArray(item.tag_names) ? item.tag_names.slice(0, 6) : []
        };
    }

    itemsFromSection(section) {
        const items = Array.isArray(section && section.items) ? section.items : [];
        return items.map((item) => this.itemFromJson(item)).filter((item) => item && item.link);
    }

    findSection(sections, id) {
        const key = this.normalizeKey(id);
        if (!key) return null;
        for (const section of sections) {
            if (this.normalizeKey(section.tab_key) === key) return section;
            if (this.normalizeKey(section.tab_label) === key) return section;
        }
        const aliases = SECTION_ALIASES[key] || [];
        for (const section of sections) {
            const label = this.normalizeKey(section.tab_label);
            if (aliases.some((alias) => label.indexOf(this.normalizeKey(alias)) !== -1)) return section;
        }
        return null;
    }

    async getPopular(page) {
        const pageNumber = Math.max(1, Number(page) || 1);
        try {
            if (pageNumber > 1 && this._tabKeys.popular) {
                const data = await this.fetchSections({ page: pageNumber, onlyTab: this._tabKeys.popular });
                const section = (data.sections || [])[0] || {};
                const list = this.itemsFromSection(section);
                return { list, hasNextPage: list.length >= 20 };
            }
            const data = await this.fetchSections({ page: 1 });
            const sections = Array.isArray(data.sections) ? data.sections : [];
            if (!sections.length) throw new Error("No sections");
            const section = sections[0];
            this._tabKeys.popular = section.tab_key || "";
            const list = this.itemsFromSection(section);
            return { list, hasNextPage: list.length >= 20 };
        } catch (e) {
            console.warn("[Narto] getPopular failed: " + (e && e.message ? e.message : e));
            return { list: [], hasNextPage: false };
        }
    }

    async getLatestUpdates(page) {
        const pageNumber = Math.max(1, Number(page) || 1);
        try {
            if (pageNumber > 1 && this._tabKeys.latest) {
                const data = await this.fetchSections({ page: pageNumber, onlyTab: this._tabKeys.latest });
                const section = (data.sections || [])[0] || {};
                const list = this.itemsFromSection(section);
                return { list, hasNextPage: list.length >= 20 };
            }
            const data = await this.fetchSections({ page: 1 });
            const sections = Array.isArray(data.sections) ? data.sections : [];
            if (!sections.length) throw new Error("No sections");
            const section = this.findSection(sections, "new") || sections[1] || sections[0];
            this._tabKeys.latest = section.tab_key || "";
            const list = this.itemsFromSection(section);
            return { list, hasNextPage: list.length >= 20 };
        } catch (e) {
            console.warn("[Narto] getLatestUpdates failed: " + (e && e.message ? e.message : e));
            return { list: [], hasNextPage: false };
        }
    }

    async getCustomList(id, page) {
        const pageNumber = Math.max(1, Number(page) || 1);
        const listId = String(id || "").trim();
        if (!listId) return this.getPopular(pageNumber);
        if (listId.indexOf("search_preview:") === 0) {
            const query = decodeURIComponent(listId.slice("search_preview:".length));
            return this.search(query, pageNumber);
        }
        if (listId.indexOf("search_tab:") === 0) {
            const rest = listId.slice("search_tab:".length);
            const sep = rest.indexOf(":");
            const tabId = sep === -1 ? rest : rest.slice(0, sep);
            const query = sep === -1 ? "" : decodeURIComponent(rest.slice(sep + 1));
            const result = await this.search(query, pageNumber);
            if (tabId && tabId !== "all") {
                const key = this.normalizeKey(tabId);
                const filtered = result.list.filter((item) =>
                    (item.genre || []).some((genre) => this.normalizeKey(genre).indexOf(key) !== -1)
                );
                if (filtered.length) return { list: filtered, hasNextPage: result.hasNextPage };
            }
            return result;
        }
        try {
            const cacheKey = "custom:" + listId;
            if (pageNumber > 1 && this._tabKeys[cacheKey]) {
                const data = await this.fetchSections({ page: pageNumber, onlyTab: this._tabKeys[cacheKey] });
                const section = (data.sections || [])[0] || {};
                const list = this.itemsFromSection(section);
                return { list, hasNextPage: list.length >= 20 };
            }
            const data = await this.fetchSections({ page: 1 });
            const sections = Array.isArray(data.sections) ? data.sections : [];
            const section = this.findSection(sections, listId) || sections[0];
            if (!section) return { list: [], hasNextPage: false };
            this._tabKeys[cacheKey] = section.tab_key || "";
            const list = this.itemsFromSection(section);
            return { list, hasNextPage: list.length >= 20 };
        } catch (e) {
            // The HTML fallback is Cloudflare-protected and slower than the
            // extension budget; surface an empty shelf instead of hanging.
            console.warn("[Narto] getCustomList " + listId + " failed: " + (e && e.message ? e.message : e));
            return { list: [], hasNextPage: false };
        }
    }

    async tagPage(slug, page) {
        const html = await this.page("/tag/" + encodeURIComponent(slug) + "?lang=" + LANG + "&page=" + page);
        return { list: this.parseCards(html), hasNextPage: this.parsePager(html, page) };
    }

    async providerFirstSection(provider, page) {
        const data = await this.fetchSections({ provider, page: 1 });
        const sections = Array.isArray(data.sections) ? data.sections : [];
        const section = sections.find((entry) => (entry.items || []).length) || sections[0];
        if (!section) return { list: [], hasNextPage: false };
        if (page > 1) {
            const paged = await this.fetchSections({ provider, page, onlyTab: section.tab_key });
            const next = (paged.sections || [])[0] || {};
            const list = this.itemsFromSection(next);
            return { list, hasNextPage: list.length >= 20 };
        }
        const list = this.itemsFromSection(section);
        return { list, hasNextPage: list.length >= 20 };
    }

    async customListForProvider(provider, id, page) {
        const data = await this.fetchSections({ provider: provider || DEFAULT_PROVIDER, page: 1 });
        const sections = Array.isArray(data.sections) ? data.sections : [];
        const section = this.findSection(sections, id) || sections[0];
        if (!section) return { list: [], hasNextPage: false };
        if (page > 1) {
            const paged = await this.fetchSections({ provider: provider || DEFAULT_PROVIDER, page, onlyTab: section.tab_key });
            const next = (paged.sections || [])[0] || {};
            const list = this.itemsFromSection(next);
            return { list, hasNextPage: list.length >= 20 };
        }
        const list = this.itemsFromSection(section);
        return { list, hasNextPage: list.length >= 20 };
    }

    async typePage(type, page) {
        try {
            const data = await this.fetchSections({ page: 1, typeContext: type });
            const sections = Array.isArray(data.sections) ? data.sections : [];
            const section = sections.find((entry) => (entry.items || []).length) || sections[0];
            if (section && (section.items || []).length) {
                return { list: this.itemsFromSection(section), hasNextPage: false };
            }
        } catch (_) {}
        const html = await this.page("/?lang=" + LANG + "&type=" + encodeURIComponent(type) + "&page=" + page);
        return { list: this.parseCards(html), hasNextPage: this.parsePager(html, page) };
    }

    filterOptions(filters) {
        const out = { provider: "", section: "", genre: "", type: "" };
        const readValue = (filter) => {
            if (!filter || typeof filter !== "object") return "";
            if (typeof filter.state === "string") return filter.state;
            if (typeof filter.state === "number" && Array.isArray(filter.values) && filter.values[filter.state]) {
                return String(filter.values[filter.state].value || "");
            }
            if (Array.isArray(filter.state)) {
                const selected = filter.state.find((entry) => entry && (entry.state === true || entry.state === 1));
                if (selected) return String(selected.value || "");
            }
            return "";
        };
        (Array.isArray(filters) ? filters : []).forEach((filter) => {
            const name = this.normalizeKey(filter && filter.name);
            const value = readValue(filter);
            if (!value) return;
            if (name.indexOf("provider") !== -1 || name.indexOf("fournisseur") !== -1) out.provider = value;
            else if (name.indexOf("section") !== -1) out.section = value;
            else if (name.indexOf("genre") !== -1 || name.indexOf("tag") !== -1) out.genre = value;
            else if (name.indexOf("type") !== -1) out.type = value;
        });
        return out;
    }

    async search(query, page, filters) {
        const pageNumber = Math.max(1, Number(page) || 1);
        const opts = this.filterOptions(filters);
        const keyword = String(query || "").trim();

        if (!keyword) {
            if (opts.section) return this.customListForProvider(opts.provider, opts.section, pageNumber);
            if (opts.genre) return this.tagPage(opts.genre, pageNumber);
            if (opts.type) {
                const typed = await this.typePage(opts.type, pageNumber);
                if (typed && typed.list && typed.list.length) return typed;
            }
            if (opts.provider) return this.providerFirstSection(opts.provider, pageNumber);
            return this.getPopular(pageNumber);
        }

        let list = [];
        try {
            const params = { q: keyword, limit: 50, lang: LANG };
            if (opts.genre) params.tag = opts.genre;
            const data = await this.api("/search", params);
            if (data && data.ok && Array.isArray(data.items)) {
                list = data.items.map((item) => this.itemFromJson(item)).filter((item) => item && item.link);
            }
        } catch (_) {}

        if (!list.length) {
            try {
                let path = "/search?q=" + encodeURIComponent(keyword) + "&lang=" + LANG;
                if (opts.genre) path += "&tag=" + encodeURIComponent(opts.genre);
                list = this.parseCards(await this.page(path));
            } catch (_) {}
        }

        if (opts.provider) {
            const provider = opts.provider.toLowerCase();
            const filtered = list.filter((item) => String(item.link || "").toLowerCase().indexOf("provider=" + provider) !== -1);
            if (filtered.length) list = filtered;
        }
        return { list, hasNextPage: false };
    }

    titleFromSlug(slug) {
        const value = String(slug || "").split(/[?#]/)[0].split("/").filter(Boolean).pop() || "Narto Drama";
        return value.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
    }

    extractRedirect(html, currentPath) {
        const patterns = [
            /<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"']+)["']/i,
            /window\.location(?:\.href)?\s*=\s*["']([^"']+)["']/i,
            /location\.replace\(\s*["']([^"']+)["']\s*\)/i,
            /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
            /<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i
        ];
        for (const pattern of patterns) {
            const match = String(html || "").match(pattern);
            if (!match || !match[1]) continue;
            const next = this.relative(match[1]);
            if (next && next !== currentPath && /\/detail\/watch\/|\/watch\/|\/search\/import/.test(next)) return next;
        }
        return "";
    }

    parseChapters(html, path) {
        const chapters = [];
        const seen = {};
        const add = (rawLink, rawLabel) => {
            const link = this.relative(rawLink);
            if (!link || seen[link]) return;
            seen[link] = true;
            chapters.push({
                name: this.stripTags(rawLabel) || ("Episode " + (chapters.length + 1)),
                url: link,
                dateUpload: ""
            });
        };

        const patterns = [
            /<a[^>]+href=["']([^"']*(?:[?&]ep=|\/episode\/|\/ep\/|\/watch\/[^"']*\/\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,
            /<option[^>]+value=["']([^"']*(?:[?&]ep=|\/episode\/)[^"']*)["'][^>]*>([\s\S]*?)<\/option>/gi,
            /<button[^>]+data-(?:url|href|episode-url)=["']([^"']*(?:[?&]ep=|\/episode\/)[^"']*)["'][^>]*>([\s\S]*?)<\/button>/gi
        ];
        patterns.forEach((pattern) => {
            let match;
            while ((match = pattern.exec(html)) !== null) add(match[1], match[2]);
        });

        if (!chapters.length) {
            const jsonPattern = /"(?:episodes|episode_list|playlist)"\s*:\s*(\[[\s\S]*?\])/gi;
            let jsonMatch;
            while ((jsonMatch = jsonPattern.exec(html)) !== null) {
                try {
                    const entries = JSON.parse(jsonMatch[1]);
                    if (!Array.isArray(entries)) continue;
                    entries.forEach((entry) => {
                        if (!entry || typeof entry !== "object") return;
                        const link = entry.url || entry.link || entry.play_url || entry.src || entry.href || "";
                        const label = entry.name || entry.title || entry.label || entry.episode || "";
                        if (link) add(link, label);
                    });
                } catch (_) {}
            }
        }

        if (!chapters.length && this.firstVideoUrl(html)) {
            chapters.push({ name: "Episode 1", url: path, dateUpload: "" });
        }
        return chapters;
    }

    async getDetail(url) {
        let path = this.relative(url);
        const params = this.queryParams(path);
        const meta = {
            name: params.title || "",
            imageUrl: params.poster || "",
            description: params.desc || "",
            genres: params.tags ? params.tags.split(",").map((tag) => tag.trim()).filter(Boolean) : []
        };

        let html = "";
        try {
            html = await this.page(path);
        } catch (_) {}

        const redirect = this.extractRedirect(html, path);
        if (redirect) {
            path = redirect;
            try {
                html = await this.page(path);
            } catch (_) {}
        }

        if (/turn off your vpn|proxy detected/i.test(html)) {
            const slug = (path.match(/\/detail\/watch\/([^/?#]+)/) || [])[1] || "Narto Drama";
            return {
                name: meta.name || this.titleFromSlug(slug),
                description: meta.description || "Narto Drama refused this request (VPN or proxy detected). Open the source without a VPN to load episodes.",
                imageUrl: this.absolute(meta.imageUrl),
                genres: meta.genres,
                status: 0,
                chapters: []
            };
        }

        const title = this.firstMatch(html, [
            /<h1[^>]*>([\s\S]*?)<\/h1>/i,
            /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i,
            /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']*)["']/i,
            /<title[^>]*>([\s\S]*?)<\/title>/i
        ]);
        const description = this.firstMatch(html, [
            /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i,
            /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i,
            /<div[^>]+class=["'][^"']*(?:synopsis|description|detail-desc)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
        ]);
        const imageUrl = this.firstMatch(html, [
            /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i,
            /<img[^>]+class=["'][^"']*poster[^"']*["'][^>]+src=["']([^"']*)["']/i,
            /<img[^>]+src=["']([^"']+)["'][^>]+(?:class=["'][^"']*poster|alt=["'][^"']*poster)/i
        ]);

        const genres = meta.genres.slice();
        const genrePattern = /href=["'][^"']*\/tag\/([^"?#]+)[^"']*["'][^>]*>([^<]+)</gi;
        let genreMatch;
        while ((genreMatch = genrePattern.exec(html)) !== null) {
            const name = this.decode(genreMatch[2]).replace(/^#/, "").trim();
            if (name && genres.indexOf(name) === -1) genres.push(name);
        }

        const chapters = this.parseChapters(html, path);
        return {
            name: this.stripTags(title) || meta.name || this.titleFromSlug(path),
            description: this.stripTags(description) || meta.description,
            imageUrl: this.absolute(imageUrl || meta.imageUrl),
            genres,
            status: 0,
            chapters: chapters.length ? chapters : [{ name: "Episode 1", url: path, dateUpload: "" }]
        };
    }

    firstVideoUrl(html) {
        const text = String(html || "").replace(/\\\//g, "/");
        const match = text.match(/https?:\/\/[^"'\s<>]+\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/i);
        return match ? match[0] : "";
    }

    collectVideos(html, add) {
        const text = String(html || "").replace(/\\\//g, "/");
        const patterns = [
            /https?:\/\/[^"'\s<>]+\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/gi,
            /(?:https?:)?\/\/[^"'\s<>]+\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/gi
        ];
        patterns.forEach((pattern) => {
            let match;
            while ((match = pattern.exec(text)) !== null) {
                add(match[0].startsWith("//") ? "https:" + match[0] : match[0]);
            }
        });
    }

    async getVideoList(url) {
        const path = this.relative(url);
        const videos = [];
        const seen = {};
        const add = (raw) => {
            const value = this.decode(String(raw || "").replace(/\\\//g, "/")).replace(/[",;]+$/, "");
            if (!/^https?:\/\//i.test(value)) return;
            if (!/\.(?:m3u8|mp4)(?:\?|$)/i.test(value)) return;
            if (seen[value]) return;
            seen[value] = true;
            videos.push({ url: value, quality: "Auto", originalUrl: value });
        };

        let html = "";
        try {
            html = await this.page(path);
        } catch (_) {}
        this.collectVideos(html, add);

        if (!videos.length) {
            const frame = this.firstMatch(html, [
                /<iframe[^>]+src=["']([^"']+)["']/i,
                /<video[^>]+src=["']([^"']+)["']/i,
                /<(?:div|button)[^>]+data-(?:src|url|video|play)[^>]*=["']([^"']+)["']/i
            ]);
            if (frame) {
                try {
                    this.collectVideos(await this.page(this.relative(frame)), add);
                } catch (_) {}
            }
        }
        if (!videos.length) {
            const watchLink = this.firstMatch(html, [
                /<a[^>]+href=["']([^"']*(?:provider=|book_id=|ep=)[^"']*)["']/i,
                /<a[^>]+href=["']([^"']*\/detail\/watch\/[^"']*)["']/i
            ]);
            if (watchLink) {
                try {
                    this.collectVideos(await this.page(this.relative(watchLink)), add);
                } catch (_) {}
            }
        }
        return videos;
    }

    getFilterList() {
        const select = (type, name, options, searchable) => {
            const filter = {
                type,
                name,
                type_name: "SelectFilter",
                state: 0,
                values: options.map((option) => ({
                    type_name: "SelectOption",
                    name: option[0],
                    value: option[1]
                }))
            };
            if (searchable) filter.searchable = true;
            return filter;
        };
        return [
            select("provider", "Provider", [["All providers", ""]].concat(PROVIDERS), true),
            select("section", "Section", [
                ["All sections", ""],
                ["Hot", "hot"],
                ["New", "new"],
                ["Forbidden Love", "forbidden"],
                ["Romance", "romance"],
                ["Original", "original"],
                ["Asian", "asian"]
            ]),
            select("genre", "Genre", [["All genres", ""]].concat(GENRES)),
            select("type", "Type", [
                ["Short dramas", ""],
                ["Movies & Series", "movie-series"],
                ["Anime", "anime"]
            ])
        ];
    }

    getSourcePreferences() {
        return [{
            key: "base_url",
            editTextPreference: {
                title: "Site URL",
                summary: DEFAULT_BASE,
                value: DEFAULT_BASE,
                dialogTitle: "Narto Drama URL",
                dialogMessage: "Base URL used for catalogue and episode requests."
            }
        }];
    }
}
