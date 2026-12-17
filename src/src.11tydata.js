// Data for every template of src/. "lang" is the language of the page: the code of its entry of
// src/_data/locales.yml when the template is generated once per language (front matter: pagination over
// "locales" with the alias "locale"; the editions pair each edition with each language, see
// src/editions/edition.11tydata.js), otherwise English (the 404 page, the redirects of the old addresses).
export default {
    eleventyComputed: {
        lang: (data) => (data.locale || data.entry?.locale)?.code || "en",
    },
};
