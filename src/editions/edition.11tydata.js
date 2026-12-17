// One page per edition and per language: the entries of src/_data/editions.yml, each paired with each
// entry of src/_data/locales.yml (Eleventy paginates over one list only, so the pairs are built here).
// The template reads the pair as "entry"; "edition" is its edition, as the layout expects.
import { readFileSync } from "node:fs";
import { load as loadYaml } from "js-yaml";

const locales = loadYaml(readFileSync(new URL("../_data/locales.yml", import.meta.url), "utf8"));

export default {
    pagination: {
        data: "editions",
        size: 1,
        alias: "entry",
        // every page in collections.all, so that each edition is in the sitemap (only the first one otherwise)
        addAllPagesToCollections: true,
        before: (editions) => editions.flatMap((edition) => locales.map((locale) => ({ edition, locale }))),
    },
    eleventyComputed: {
        edition: (data) => data.entry.edition,
    },
};
