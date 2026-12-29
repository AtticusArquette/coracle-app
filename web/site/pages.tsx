// The public pages, turned into plain HTML when the site is built (plugin.tsx), so that they
// open fast and search engines can read them. Nothing here runs in the browser: client.tsx does that part.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BugLink, GithubLink, HomepageLink, KofiLink, LanguageSwitch, Panel, SvgBoat, YouTubeLink } from "../src/hud";
import { cardText, type Lang, LANGUAGES, language, locale, pageIn, setLanguage, t } from "../src/i18n.ts";
import { Markdown } from "../src/Markdown";
import { PrivacyPage } from "../src/PrivacyPage";
import { Rich } from "../src/Rich";
import { Reef, Sprite } from "../src/Sprites";
import chinese from "../src/zh/index.ts";
import { DECK_PAGES } from "./decks.ts";
import { Drill } from "./Drill";
import type { PublicDeck, Samples } from "./library.ts";
import json from "./samples.json";
import { SITE } from "./url.ts";

const { decks } = json as Samples;
const REPO = "https://github.com/AtticusArquette/coracle-app";
const VIDEO = "https://www.youtube.com/watch?v=cOYcOjj4mcs";
const TRY = "/app#/try";
const total = Math.floor(decks.reduce((n, d) => n + d.fronts.length, 0) / 100) * 100;
const info = (deck: PublicDeck) => {
  const page = DECK_PAGES[deck.slug];
  if (!page) throw new Error(`Give the deck "${deck.slug}" a page in site/decks.ts`);
  return { ...page, topic: t(page.topic), title: t(page.title), exams: t(page.exams), intro: t(page.intro) };
};
/** A link to another public page, in the same language. */
const to = (path: string) => pageIn(language(), path);
const home = (part = "") => `${to("/")}?home${part}`;

/** `about`: the page has the links to me already, so the footer leaves them out. */
function Frame({ path, about = false, children }: { path: string; about?: boolean; children: ReactNode }) {
  return (
    <div className="site">
      <header className="site-top">
        <a className="site-name" href={home()}>
          Coracle
        </a>
        <LanguageSwitch site={(lang) => (path === "/" ? `${pageIn(lang, "/")}?home` : pageIn(lang, path))} />
        <div role="navigation" aria-label={t("Main")} className="site-links">
          <a href={home("#decks")}>{t("Decks")}</a>
          <a href={home("#help")}>{t("Help build it")}</a>
          <a href={home("#about")}>{t("About")}</a>
          <a className="btn" href="/app">
            {t("Log in")}
          </a>
        </div>
      </header>
      {children}
      <footer>
        <p className="row center login-links">
          {!about && (
            <>
              <GithubLink />
              <YouTubeLink />
              <KofiLink />
            </>
          )}
          <BugLink />
          <a href={to("/privacy")}>{t("Privacy")}</a>
        </p>
        <p className="muted small-print">
          {t("Coracle is independent. The exam and product names belong to their owners, who haven't approved or endorsed it.")}
        </p>
        <Reef />
      </footer>
    </div>
  );
}

function Home() {
  return (
    <Frame path="/" about>
      <main>
        <section className="hero">
          <div>
            <h1>
              {t("You know the command.")} <span>{t("Can you type it?")}</span>
            </h1>
            <p className="lede">
              {t("Coracle is free DevOps flashcards with a practice terminal in your browser. {n} decks, from Bash to Kubernetes, Terraform and AWS.", { n: decks.length })}
            </p>
            <div className="row">
              <a className="btn primary big" href={TRY}>
                {t("Try it now")}
              </a>
              <a href="/app#/register">{t("Create an account")}</a>
            </div>
            <p className="muted">{t("No account or email address needed. No adverts and no tracking.")}</p>
          </div>
          <div id="drill">
            <Drill />
          </div>
        </section>

        <section>
          <h2>{t("How it works")}</h2>
          <div className="three">
            <div>
              <h3>{t("Type it, don't just read it")}</h3>
              <p>{t("Bash commands really run, on practice files in your browser, and you're marked on what they do. If yours gets the right result a different way, it still counts.")}</p>
            </div>
            <div>
              <h3>{t("Cards come back when you need them")}</h3>
              <p>{t("Study a little each day. The ones you find hard come back sooner, and the ones you know leave you alone for longer.")}</p>
            </div>
            <div>
              <h3>{t("Fix things that are broken")}</h3>
              <p>{t("The practice terminal gives you jobs to solve. Docker, Kubernetes, Terraform and AWS are safe imitations, so there's nothing to install and no bill.")}</p>
            </div>
          </div>
        </section>

        <section id="decks">
          <h2>
            {t("{n} decks, over {total} cards", { n: decks.length, total })}
          </h2>
          <p className="muted">{t("Each has three levels and a timed exam at the end. You can add your own decks too.")}</p>
          <ul className="deck-links">
            {decks.map((deck) => (
              <li key={deck.slug}>
                <a href={to(`/${info(deck).path}`)}>
                  <Sprite slug={deck.slug} size={84} />
                  <span>
                    <strong>{info(deck).topic}</strong>
                    <small>
                      {t("{n} cards", { n: deck.fronts.length })}
                      {info(deck).exams && `${t(". ")}${info(deck).exams}`}
                    </small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="watch">
          <div>
            <h2>{t("See it in two minutes")}</h2>
            <p>{t("A quick look round: the decks, the terminal, the exams and the crew.")}</p>
            <p className="muted">{t("It plays from YouTube, and only once you press play.")}</p>
          </div>
          <a className="video" href={VIDEO} data-video="cOYcOjj4mcs">
            <img src="/video.jpg" width={1200} height={630} loading="lazy" alt={t("Play the video: a two-minute look at Coracle")} />
          </a>
        </section>

        <section id="help">
          <Panel tone="amber">
            <div className="with-sprite">
              <div>
                <h2>{t("Help build it")}</h2>
                <p>
                  {t("Coracle is open source, and I'd love your help. You don't have to be an expert: if you've just learned something, you know best what was confusing about it.")}
                </p>
                <ul>
                  <li>
                    <Rich text="<strong>Fix a card</strong> that's wrong, out of date or hard to follow. They're plain Markdown files." />
                  </li>
                  <li>
                    <Rich text="<strong>Write a deck</strong> for a tool you know well." />
                  </li>
                  <li>
                    <Rich text="<strong>Add a terminal job</strong> based on something that really broke." />
                  </li>
                  <li>
                    <Rich text="<strong>Improve the code</strong>: Python and FastAPI behind, React and TypeScript in front." />
                  </li>
                  <li>
                    <Rich text="<strong>Improve the Chinese</strong>, or add another language." />
                  </li>
                </ul>
                <div className="row">
                  <a className="btn primary" href={`${REPO}/blob/main/CONTRIBUTING.md`}>
                    {t("How to join in")}
                  </a>
                  <a href={REPO}>{t("See the code")}</a>
                </div>
              </div>
              <Sprite slug="gitops" size={150} />
            </div>
          </Panel>
        </section>

        <section id="about" className="about">
          <div>
            <h2>{t("About Coracle")}</h2>
            <p>
              {t("I built Coracle while learning DevOps, because reading an answer isn't the same as being able to type it. It's free, to help other people who are learning too.")}
            </p>
            <p>{t("A coracle is a small round boat for one. You bring the paddle.")}</p>
          </div>
          <ul className="login-links">
            <li>
              <GithubLink />
              <p>{t("Coracle's code, and my other projects.")}</p>
            </li>
            <li>
              <YouTubeLink />
              <p>{t("DevOps and home lab videos.")}</p>
            </li>
            <li>
              <KofiLink />
              <p>{t("If Coracle helped you, you can buy me a coffee.")}</p>
            </li>
          </ul>
        </section>
      </main>
    </Frame>
  );
}

function Deck({ deck }: { deck: PublicDeck }) {
  const page = info(deck);
  const others = decks.filter((d) => d !== deck);
  return (
    <Frame path={`/${page.path}`}>
      <main>
        <HomepageLink />
        <div className="deck-head">
          <div>
            <h1>{page.title}</h1>
            <p className="lede">{page.intro}</p>
            <div className="row">
              <a className="btn primary big" href={`${TRY}?deck=${deck.slug}`}>
                {t("Study this deck free")}
              </a>
              {page.tab && <a href={`/app#/terminal?in=${page.tab}`}>{t("Open the practice terminal")}</a>}
            </div>
            <p className="muted">
              {t("{n} cards in three levels. No account needed.", { n: deck.fronts.length })}
              {page.exams && ` ${t("Useful for {exams}.", { exams: page.exams })}`}
            </p>
          </div>
          <Sprite slug={deck.slug} size={220} />
        </div>

        <h2>{t("Try a few of the {topic} cards", { topic: page.topic })}</h2>
        <p className="muted">{t("Answer in your head first, then open the card.")}</p>
        {deck.levels.map((name, i) => (
          <section key={name}>
            <h3>
              {t("Level {n}", { n: i + 1 })}{t(": ")}
              {t(name)}
            </h3>
            <ul className="cards">
              {deck.samples
                .filter((card) => card.level === i + 1)
                .map((card) => (
                  <li key={card.front}>
                    <details>
                      <summary>
                        <Markdown text={cardText(card.front)} />
                      </summary>
                      <div className="answer">
                        {card.answers && <pre className="accepted">{card.answers.split("\n")[0]}</pre>}
                        <Markdown text={cardText(card.back)} />
                      </div>
                    </details>
                  </li>
                ))}
            </ul>
          </section>
        ))}

        <h2>{t("Everything in the deck")}</h2>
        <ul className="fronts">
          {deck.fronts.map((front) => (
            <li key={front}>
              <Markdown text={cardText(front)} />
            </li>
          ))}
        </ul>
        <p className="row">
          <a className="btn primary" href={`${TRY}?deck=${deck.slug}`}>
            {t("Study all {n} cards free", { n: deck.fronts.length })}
          </a>
          <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>{t("Spotted a mistake? Help fix it")}</a>
        </p>

        <h2>{t("More decks")}</h2>
        <p className="row more">
          {others.map((d) => (
            <a key={d.slug} href={to(`/${info(d).path}`)}>
              {info(d).topic}
            </a>
          ))}
        </p>
      </main>
    </Frame>
  );
}

const Privacy = () => (
  <Frame path="/privacy">
    <main>
      <PrivacyPage />
    </main>
  </Frame>
);

const Missing = () => (
  <Frame path="/">
    <main className="missing">
      <SvgBoat mood="oops" charge={0} beat={0} />
      <h1>{t("Nothing here but sea")}</h1>
      <p>{t("That page doesn't exist, or it has moved.")}</p>
      <p>
        <a className="btn primary" href={home()}>
          {t("Back to Coracle")}
        </a>
      </p>
    </main>
  </Frame>
);

type Page = { path: string; title: string; description: string; body: ReactNode; listed?: boolean; head?: string };

const app = () => ({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Coracle",
  url: `${SITE}${to("/")}`,
  description: t("Free DevOps flashcards with a practice terminal in your browser."),
  inLanguage: locale(),
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any, in a web browser",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: 0, priceCurrency: "GBP" },
});

/** Every page, in the language that is set. Paths are the English ones: pageIn() gives the others. */
const pages = (): Page[] => [
  {
    path: "/",
    title: t("Coracle: free DevOps flashcards with a practice terminal"),
    description: t("Free flashcards for Bash, Docker, Kubernetes, Terraform, AWS and more, with a practice terminal in your browser. {n} decks. No account needed.", { n: decks.length }),
    body: <Home />,
    listed: true,
    head: `<script src="/go.js"></script><script type="application/ld+json">${JSON.stringify(app())}</script>`,
  },
  ...decks.map((deck) => ({
    path: `/${info(deck).path}`,
    title: `${info(deck).title} | Coracle`,
    description: `${t("{n} free {topic} flashcards in three levels, with answers.", { n: deck.fronts.length, topic: info(deck).topic })} ${info(deck).intro.split(/(?<=[.?]) |(?<=[。？])/)[0]} ${t("No account needed.")}`,
    body: <Deck deck={deck} />,
    listed: true,
  })),
  {
    path: "/privacy",
    title: `${t("Privacy")} | Coracle`,
    description: t("What Coracle keeps about you: as little as it can. No email address, no adverts and no tracking."),
    body: <Privacy />,
    listed: true,
  },
  { path: "/404", title: `${t("Page not found")} | Coracle`, description: t("That page doesn't exist."), body: <Missing /> },
];

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const other = (path: string) => LANGUAGES.map(({ lang, locale }) => ({ lang: locale, url: `${SITE}${pageIn(lang, path)}` }));

function headOf({ path, title, description, listed, head = "" }: Page): string {
  const url = `${SITE}${to(path)}`;
  return [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    // Tells search engines that these are one page in several languages, not copies.
    ...(listed
      ? [`<link rel="canonical" href="${url}" />`, ...other(path).map((o) => `<link rel="alternate" hreflang="${o.lang}" href="${o.url}" />`), `<link rel="alternate" hreflang="x-default" href="${SITE}${path}" />`]
      : [`<meta name="robots" content="noindex" />`]),
    `<meta property="og:title" content="${escape(path === "/" ? `Coracle${t(": ")}${t("You know the command.")} ${t("Can you type it?")}` : title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    head,
  ].join("\n    ");
}

/** Runs once for each language. */
function inEach<T>(make: (lang: Lang) => T[]): T[] {
  return LANGUAGES.flatMap(({ lang }) => {
    setLanguage(lang, lang === "zh" ? chinese : undefined);
    return make(lang);
  });
}

/** Every public page, put into the template. */
export const render = (template: string) =>
  inEach((lang) =>
    pages()
      .filter((page) => page.listed || lang === "en") // the server has one 404 page
      .map((page) => {
        const path = pageIn(lang, page.path);
        return {
          path,
          file: path === "/" ? "index.html" : `${path.slice(1)}.html`,
          // Functions, because a plain replacement would treat the $ in shell commands as special.
          html: template
            .replace('lang="en-GB"', () => `lang="${locale()}"`)
            .replace("<!--head-->", () => headOf(page))
            .replace("<!--body-->", () => renderToStaticMarkup(page.body)),
        };
      }),
  );

export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${inEach((lang) =>
    pages()
      .filter((p) => p.listed)
      .map((p) => `  <url><loc>${SITE}${pageIn(lang, p.path)}</loc></url>\n`),
  ).join("")}</urlset>\n`;

export const robots = () => `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`;
