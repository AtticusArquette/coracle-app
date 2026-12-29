import "./fonts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { loadLanguage, preferredLanguage } from "./i18n.ts";
import "./styles.css";

await loadLanguage(preferredLanguage());
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Lets phones and desktops install Coracle like an app (public/sw.js). Browsers only allow
// this over HTTPS or on localhost, and only the built site has the file worth caching.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
