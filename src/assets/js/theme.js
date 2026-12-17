// Theme of the site: light or dark (the colours are in assets/css/tokens.css).
// Loaded in the head, before the page is painted: it applies the theme saved in this browser, if any,
// and marks <html> with the class "js", which shows the theme button of the header. With no saved
// choice the page follows the system setting. A press on the button switches theme and saves it.
(function () {
    var root = document.documentElement;
    var KEY = "frs-theme";
    var saved = null;
    try {
        saved = window.localStorage.getItem(KEY);
    } catch (error) {
        // storage blocked: the choice lasts for this page only
    }
    if (saved === "dark" || saved === "light") root.setAttribute("data-theme", saved);
    root.classList.add("js");

    document.addEventListener("click", function (event) {
        var button = event.target instanceof Element ? event.target.closest("[data-theme-toggle]") : null;
        if (!button) return;
        var current = root.getAttribute("data-theme") ||
            (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
        var next = current === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", next);
        try {
            window.localStorage.setItem(KEY, next);
        } catch (error) {
            // storage blocked: see above
        }
    });
})();
