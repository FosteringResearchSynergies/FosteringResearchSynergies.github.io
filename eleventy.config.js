// Eleventy 3: sources in src/, output in _site/ (the only thing published, see docs/ROADMAP.md).
//   npm run build               # deletes _site/, then builds it
//   npm run dev -- --port=N     # local preview; a busy port is an error, never a silent switch
import { readFileSync } from "node:fs";
import { load as loadYaml } from "js-yaml";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
    "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// Italian: months in lower case, as the language writes them; a day heading starts with a capital.
const MONTHS_IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre",
    "ottobre", "novembre", "dicembre"];
const WEEKDAYS_IT = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
const monthsOf = (lang) => (lang === "it" ? MONTHS_IT : MONTHS);

// Languages of the site (src/_data/locales.yml lists them for the templates): English at the root,
// Italian under /it/. The Italian texts are in src/_data/translations.yml.
const TRANSLATIONS = "src/_data/translations.yml";

export default function (eleventyConfig) {
    // Data files in YAML (src/_data/*.yml). An empty or comment-only file is null. Unquoted dates
    // become JavaScript dates: the data files quote them ("2026-05-12").
    // js-yaml 5 refuses a file without a document, so such a file is null before it gets there.
    eleventyConfig.addDataExtension("yml,yaml", (contents) =>
        /^[ \t]*[^#\s]/m.test(contents) ? (loadYaml(contents) ?? null) : null);

    // Static files, copied as they are. src/assets/ is served as /assets/; pictures/ comes from the old
    // static site and keeps its URLs; favicon.ico stays at the root, where browsers ask for it.
    eleventyConfig.addPassthroughCopy("src/assets");
    eleventyConfig.addPassthroughCopy("src/pictures");
    eleventyConfig.addPassthroughCopy("src/favicon.ico");

    // Italian version. Every page exists once per language (pagination over src/_data/locales.yml, see
    // src/src.11tydata.js); the templates write the English text and pass it through "t":
    //   {{ "Next edition" | t(lang) }}      {{ edition.summary | t(lang) }}
    // In English "t" returns the text as it is. In Italian it returns the text paired with it in
    // src/_data/translations.yml (pairs "en" / "it", matched on the whole English text); a text with no pair
    // stays in English. FRS_I18N_REPORT=1 npm run build lists the texts that have no pair.
    // An optional third argument, the context, tells apart two uses of the same English text.
    let italian = new Map();
    const pairKey = (text, context) => (context ? `${context}\u0000${text}` : text);
    const missing = new Set();
    eleventyConfig.on("eleventy.before", () => {
        const pairs = loadYaml(readFileSync(TRANSLATIONS, "utf8")) ?? [];
        italian = new Map();
        for (const pair of pairs) {
            if (!pair || typeof pair.en !== "string" || typeof pair.it !== "string") {
                throw new Error(`${TRANSLATIONS}: every entry needs the texts "en" and "it"`);
            }
            const key = pairKey(pair.en, pair.context);
            if (italian.has(key)) throw new Error(`${TRANSLATIONS}: two entries for "${pair.en}"`);
            italian.set(key, pair.it);
        }
        missing.clear();
    });
    eleventyConfig.on("eleventy.after", () => {
        if (!process.env.FRS_I18N_REPORT) return;
        console.log(`[i18n] texts without an Italian pair: ${missing.size}`);
        for (const text of missing) console.log(`[i18n]   ${JSON.stringify(text)}`);
    });
    eleventyConfig.addFilter("t", (text, lang, context) => {
        if (lang !== "it" || typeof text !== "string" || !text) return text;
        const key = pairKey(text, context);
        if (italian.has(key)) return italian.get(key);
        missing.add(context ? `${text} (context: ${context})` : text);
        return text;
    });

    // Address of a page of the site in a language: the path as it is in English, under /it in Italian.
    // Only for pages, never for files of /assets/. {{ "/editions/" | localeUrl(lang) }}
    eleventyConfig.addFilter("localeUrl", (path, lang) => (lang === "it" ? "/it" + path : path));
    // The same page in English, from its address in any language: "/it/press/" -> "/press/".
    // {{ page.url | baseUrl }}
    eleventyConfig.addFilter("baseUrl", (url) => String(url).replace(/^\/it(?=\/)/, ""));

    // Stops the build with a message, for templates that receive invalid arguments:
    // {{ "what went wrong" | fail }}
    eleventyConfig.addFilter("fail", (message) => {
        throw new Error(message);
    });

    // Items of a list whose key (dotted path allowed) equals a value:
    // {% set next = editions | where("status", "upcoming") | first %}
    eleventyConfig.addFilter("where", (list, key, value) =>
        (list || []).filter((item) => key.split(".").reduce((v, k) => (v == null ? v : v[k]), item) === value),
    );

    // Letters of a city for the classes chars-4 ... chars-12 of the CSS, which size a name to fill its
    // column: the length, between 4 and 12 (a missing city counts as 4). chars-{{ edition.city | fitChars }}
    eleventyConfig.addFilter("fitChars", (text) => Math.min(12, Math.max(4, String(text ?? "").length)));

    // Dates of an edition as one string, from the quoted "YYYY-MM-DD" values of the data files:
    // "18–20 December 2025", "30 November – 2 December 2026", "18 December 2025" (no end or same day).
    // "YYYY-MM" while only the month is known: "November 2023", "November – December 2023".
    // Returns "" when start is null: the template shows the TBA placeholder instead. The space before
    // the year is a no-break space, so the year never ends up alone on a line. Third argument: the
    // language ("it": "16–18 dicembre 2026").
    eleventyConfig.addFilter("dateRange", (start, end, lang) => {
        if (!start) return "";
        return formatRange(start, end, monthsOf(lang)).replace(/ (\d{4})$/, "\u00a0$1");
    });
    const formatRange = (start, end, months) => {
        const parse = (value) => {
            const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(value));
            if (!match) throw new Error(`dateRange: "${value}" is not a quoted "YYYY-MM-DD" or "YYYY-MM" date`);
            return { y: match[1], m: months[Number(match[2]) - 1], d: match[3] ? String(Number(match[3])) : null };
        };
        const a = parse(start);
        const b = end ? parse(end) : a;
        if (!a.d !== !b.d) throw new Error(`dateRange: "${start}" and "${end}" must have the same format`);
        if (!a.d) {
            if (a.y !== b.y) return `${a.m} ${a.y} – ${b.m} ${b.y}`;
            return a.m === b.m ? `${a.m} ${a.y}` : `${a.m} – ${b.m} ${b.y}`;
        }
        if (a.y !== b.y) return `${a.d} ${a.m} ${a.y} – ${b.d} ${b.m} ${b.y}`;
        if (a.m !== b.m) return `${a.d} ${a.m} – ${b.d} ${b.m} ${b.y}`;
        if (a.d !== b.d) return `${a.d}–${b.d} ${b.m} ${b.y}`;
        return `${a.d} ${a.m} ${a.y}`;
    };

    // Day of a program, for its heading: "Thursday 18 December", from a quoted "YYYY-MM-DD" value. The
    // year is left out: the dates of the edition give it. {{ day.date | dayDate }}
    // With the language: {{ day.date | dayDate("it") }} is "Giovedì 18 dicembre".
    eleventyConfig.addFilter("dayDate", (value, lang) => {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
        if (!match) throw new Error(`dayDate: "${value}" is not a quoted "YYYY-MM-DD" date`);
        const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
        const weekdays = lang === "it" ? WEEKDAYS_IT : WEEKDAYS;
        return `${weekdays[date.getUTCDay()]} ${date.getUTCDate()} ${monthsOf(lang)[date.getUTCMonth()]}`;
    });

    // Label of an edition, the same in page titles and on the home: its name if it has one, otherwise
    // "FRS <year> · <City>" (no year while it is unknown, "TBA" for a missing city).
    // {{ edition | editionLabel(site.short_name) }}; a third argument replaces the city (its Italian name).
    eleventyConfig.addFilter("editionLabel", (edition, shortName, city) =>
        edition.name || `${shortName}${edition.year ? " " + edition.year : ""} · ${city || edition.city || "TBA"}`,
    );

    // Public address of a page, the one search engines should list: the site URL plus the page path,
    // without a final "index.html" ("/index.html" -> ".../", "/press/index.html" -> ".../press/").
    // {{ page.url | canonical(site.url) }}
    eleventyConfig.addFilter("canonical", (url, base) => base + String(url).replace(/index\.html$/, ""));

    // Plain text of a data file with links written as [text](https://...): escapes the text, then turns
    // each such pair into a link. Nothing else is interpreted. {{ point.text | inlineLinks | safe }}
    const escapeHtml = (text) => String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    eleventyConfig.addFilter("inlineLinks", (text) =>
        escapeHtml(text).replace(/\[([^\]]+)\]\((https:\/\/[^\s()]+)\)/g, '<a href="$2">$1</a>'),
    );

    // scripts/preview.sh prints the URL before the server starts: the port must be the one asked for.
    eleventyConfig.setServerOptions({ portReassignmentRetryCount: 0 });
}

export const config = {
    dir: {
        input: "src",
        includes: "_includes",
        layouts: "_includes/layouts",
        data: "_data",
        output: "_site",
    },
    templateFormats: ["njk", "md", "html"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
};
