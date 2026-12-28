// What runs in the browser on the public pages: the terminal on the front page, and the video.
import "../src/fonts";
import "../src/styles.css";
import "./site.css";
import { createRoot } from "react-dom/client";
import { Drill } from "./Drill";

const drill = document.getElementById("drill");
if (drill) createRoot(drill).render(<Drill />);

// Nothing is asked of YouTube until you press play. Without JavaScript, it's a link.
document.querySelector<HTMLAnchorElement>("a[data-video]")?.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return; // you asked for a new tab
  event.preventDefault();
  const link = event.currentTarget as HTMLAnchorElement;
  const player = document.createElement("iframe");
  player.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1`;
  player.title = "A two-minute look at Coracle";
  player.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
  player.allowFullscreen = true;
  link.replaceWith(player);
  player.focus();
});
