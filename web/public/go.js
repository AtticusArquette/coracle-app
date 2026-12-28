// Runs first on the front page. The app used to live here, and now it is at /app: this sends old
// links, installed copies and people who are logged in straight there. /?home always shows the page.
(function () {
  if (location.hash.startsWith("#/")) return location.replace("/app" + location.hash);
  if (location.search === "?home") return;
  var token = null;
  try {
    token = sessionStorage.getItem("coracle.token") || localStorage.getItem("coracle.token");
  } catch (_) {
    /* storage is blocked, so nobody can be logged in */
  }
  if (token || matchMedia("(display-mode: standalone)").matches) location.replace("/app");
})();
