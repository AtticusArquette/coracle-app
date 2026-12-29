// What runs in the browser on the public pages: the terminal on the front page, and the video.
import "../src/fonts";
import "../src/styles.css";
import "./site.css";
import { createRoot } from "react-dom/client";
import { loadLanguage, saveLanguage, t } from "../src/i18n.ts";
import { Drill } from "./Drill";

// The address decides the language here. The app opens in the same one.
const lang = document.documentElement.lang.startsWith("zh") ? "zh" : "en";
if (!document.querySelector(".missing")) saveLanguage(lang); // there is only one 404 page, in English

const drill = document.getElementById("drill");
if (drill) {
  await loadLanguage(lang);
  createRoot(drill).render(<Drill />);
}

// Nothing is asked of YouTube until you press play. Without JavaScript, it's a link.
document.querySelector<HTMLAnchorElement>("a[data-video]")?.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return; // you asked for a new tab
  event.preventDefault();
  const link = event.currentTarget as HTMLAnchorElement;
  const player = document.createElement("iframe");
  player.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1`;
  player.title = t("Play the video: a two-minute look at Coracle");
  player.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
  player.allowFullscreen = true;
  link.replaceWith(player);
  player.focus();
});
