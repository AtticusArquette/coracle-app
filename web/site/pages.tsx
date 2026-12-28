// The public pages, turned into plain HTML when the site is built (plugin.tsx), so that they
// open fast and search engines can read them. Nothing here runs in the browser: client.tsx does that part.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BugLink, GithubLink, HomepageLink, KofiLink, Panel, SvgBoat, YouTubeLink } from "../src/hud";
import { Markdown } from "../src/Markdown";
import { PrivacyPage } from "../src/PrivacyPage";
import { Reef, Sprite } from "../src/Sprites";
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
  return page;
};

/** `about`: the page has the links to me already, so the footer leaves them out. */
function Frame({ about = false, children }: { about?: boolean; children: ReactNode }) {
  return (
    <div className="site">
      <header className="site-top">
        <a className="site-name" href="/?home">
          Coracle
        </a>
        <div role="navigation" aria-label="Main" className="site-links">
          <a href="/?home#decks">Decks</a>
          <a href="/?home#help">Help build it</a>
          <a href="/?home#about">About</a>
          <a className="btn" href="/app">
            Log in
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
          <a href="/privacy">Privacy</a>
        </p>
        <p className="muted small-print">
          Coracle is independent. The exam and product names belong to their owners, who haven't approved or endorsed it.
        </p>
        <Reef />
      </footer>
    </div>
  );
}

function Home() {
  return (
    <Frame about>
      <main>
        <section className="hero">
          <div>
            <h1>
              You know the command. <span>Can you type it?</span>
            </h1>
            <p className="lede">
              Coracle is free DevOps flashcards with a practice terminal in your browser. {decks.length} decks, from Bash to Kubernetes, Terraform and AWS.
            </p>
            <div className="row">
              <a className="btn primary big" href={TRY}>
                Try it now
              </a>
              <a href="/app#/register">Create an account</a>
            </div>
            <p className="muted">No account or email address needed. No adverts and no tracking.</p>
          </div>
          <div id="drill">
            <Drill />
          </div>
        </section>

        <section>
          <h2>How it works</h2>
          <div className="three">
            <div>
              <h3>Type it, don't just read it</h3>
              <p>Bash commands really run, on practice files in your browser, and you're marked on what they do. If yours gets the right result a different way, it still counts.</p>
            </div>
            <div>
              <h3>Cards come back when you need them</h3>
              <p>Study a little each day. The ones you find hard come back sooner, and the ones you know leave you alone for longer.</p>
            </div>
            <div>
              <h3>Fix things that are broken</h3>
              <p>The practice terminal gives you jobs to solve. Docker, Kubernetes, Terraform and AWS are safe imitations, so there's nothing to install and no bill.</p>
            </div>
          </div>
        </section>

        <section id="decks">
          <h2>
            {decks.length} decks, over {total} cards
          </h2>
          <p className="muted">Each has three levels and a timed exam at the end. You can add your own decks too.</p>
          <ul className="deck-links">
            {decks.map((deck) => (
              <li key={deck.slug}>
                <a href={`/${info(deck).path}`}>
                  <Sprite slug={deck.slug} size={84} />
                  <span>
                    <strong>{info(deck).topic}</strong>
                    <small>
                      {deck.fronts.length} cards{info(deck).exams && `. ${info(deck).exams}`}
                    </small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="watch">
          <div>
            <h2>See it in two minutes</h2>
            <p>A quick look round: the decks, the terminal, the exams and the crew.</p>
            <p className="muted">It plays from YouTube, and only once you press play.</p>
          </div>
          <a className="video" href={VIDEO} data-video="cOYcOjj4mcs">
            <img src="/video.jpg" width={1200} height={630} loading="lazy" alt="Play the video: a two-minute look at Coracle" />
          </a>
        </section>

        <section id="help">
          <Panel tone="amber">
            <div className="with-sprite">
              <div>
                <h2>Help build it</h2>
                <p>
                  Coracle is open source, and I'd love your help. You don't have to be an expert: if you've just learned something, you know best what was confusing about it.
                </p>
                <ul>
                  <li>
                    <strong>Fix a card</strong> that's wrong, out of date or hard to follow. They're plain Markdown files.
                  </li>
                  <li>
                    <strong>Write a deck</strong> for a tool you know well.
                  </li>
                  <li>
                    <strong>Add a terminal job</strong> based on something that really broke.
                  </li>
                  <li>
                    <strong>Improve the code</strong>: Python and FastAPI behind, React and TypeScript in front.
                  </li>
                </ul>
                <div className="row">
                  <a className="btn primary" href={`${REPO}/blob/main/CONTRIBUTING.md`}>
                    How to join in
                  </a>
                  <a href={REPO}>See the code</a>
                </div>
              </div>
              <Sprite slug="gitops" size={150} />
            </div>
          </Panel>
        </section>

        <section id="about" className="about">
          <div>
            <h2>About Coracle</h2>
            <p>
              I built Coracle while learning DevOps, because reading an answer isn't the same as being able to type it. It's free, to help other people who are learning too.
            </p>
            <p>A coracle is a small round boat for one. You bring the paddle.</p>
          </div>
          <ul className="login-links">
            <li>
              <GithubLink />
              <p>Coracle's code, and my other projects.</p>
            </li>
            <li>
              <YouTubeLink />
              <p>DevOps and home lab videos.</p>
            </li>
            <li>
              <KofiLink />
              <p>If Coracle helped you, you can buy me a coffee.</p>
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
    <Frame>
      <main>
        <HomepageLink />
        <div className="deck-head">
          <div>
            <h1>{page.title}</h1>
            <p className="lede">{page.intro}</p>
            <div className="row">
              <a className="btn primary big" href={`${TRY}?deck=${deck.slug}`}>
                Study this deck free
              </a>
              {page.tab && <a href={`/app#/terminal?in=${page.tab}`}>Open the practice terminal</a>}
            </div>
            <p className="muted">
              {deck.fronts.length} cards in three levels. No account needed.{page.exams && ` Useful for ${page.exams}.`}
            </p>
          </div>
          <Sprite slug={deck.slug} size={220} />
        </div>

        <h2>Try a few of the {page.topic} cards</h2>
        <p className="muted">Answer in your head first, then open the card.</p>
        {deck.levels.map((name, i) => (
          <section key={name}>
            <h3>
              Level {i + 1}: {name}
            </h3>
            <ul className="cards">
              {deck.samples
                .filter((card) => card.level === i + 1)
                .map((card) => (
                  <li key={card.front}>
                    <details>
                      <summary>
                        <Markdown text={card.front} />
                      </summary>
                      <div className="answer">
                        {card.answers && <pre className="accepted">{card.answers.split("\n")[0]}</pre>}
                        <Markdown text={card.back} />
                      </div>
                    </details>
                  </li>
                ))}
            </ul>
          </section>
        ))}

        <h2>Everything in the deck</h2>
        <ul className="fronts">
          {deck.fronts.map((front) => (
            <li key={front}>
              <Markdown text={front} />
            </li>
          ))}
        </ul>
        <p className="row">
          <a className="btn primary" href={`${TRY}?deck=${deck.slug}`}>
            Study all {deck.fronts.length} cards free
          </a>
          <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>Spotted a mistake? Help fix it</a>
        </p>

        <h2>More decks</h2>
        <p className="row more">
          {others.map((d) => (
            <a key={d.slug} href={`/${info(d).path}`}>
              {info(d).topic}
            </a>
          ))}
        </p>
      </main>
    </Frame>
  );
}

const Privacy = () => (
  <Frame>
    <main>
      <PrivacyPage />
    </main>
  </Frame>
);

const Missing = () => (
  <Frame>
    <main className="missing">
      <SvgBoat mood="oops" charge={0} beat={0} />
      <h1>Nothing here but sea</h1>
      <p>That page doesn't exist, or it has moved.</p>
      <p>
        <a className="btn primary" href="/?home">
          Back to Coracle
        </a>
      </p>
    </main>
  </Frame>
);

type Page = { path: string; file: string; title: string; description: string; body: ReactNode; listed?: boolean; head?: string };

const app = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Coracle",
  url: `${SITE}/`,
  description: "Free DevOps flashcards with a practice terminal in your browser.",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any, in a web browser",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: 0, priceCurrency: "GBP" },
};

const PAGES: Page[] = [
  {
    path: "/",
    file: "index.html",
    title: "Coracle: free DevOps flashcards with a practice terminal",
    description: `Free flashcards for Bash, Docker, Kubernetes, Terraform, AWS and more, with a practice terminal in your browser. ${decks.length} decks. No account needed.`,
    body: <Home />,
    listed: true,
    head: `<script src="/go.js"></script><script type="application/ld+json">${JSON.stringify(app)}</script>`,
  },
  ...decks.map((deck) => ({
    path: `/${info(deck).path}`,
    file: `${info(deck).path}.html`,
    title: `${info(deck).title} | Coracle`,
    description: `${deck.fronts.length} free ${info(deck).topic} flashcards in three levels, with answers. ${info(deck).intro.split(/(?<=[.?]) /)[0]} No account needed.`,
    body: <Deck deck={deck} />,
    listed: true,
  })),
  {
    path: "/privacy",
    file: "privacy.html",
    title: "Privacy | Coracle",
    description: "What Coracle keeps about you: as little as it can. No email address, no adverts and no tracking.",
    body: <Privacy />,
    listed: true,
  },
  { path: "/404", file: "404.html", title: "Page not found | Coracle", description: "That page doesn't exist.", body: <Missing /> },
];

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

function headOf({ path, title, description, listed, head = "" }: Page): string {
  const url = `${SITE}${path}`;
  return [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    listed ? `<link rel="canonical" href="${url}" />` : `<meta name="robots" content="noindex" />`,
    `<meta property="og:title" content="${escape(path === "/" ? "Coracle: you know the command. Can you type it?" : title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    head,
  ].join("\n    ");
}

/** Every public page, put into the template. */
export const render = (template: string) =>
  PAGES.map((page) => ({
    path: page.path,
    file: page.file,
    // Functions, because a plain replacement would treat the $ in shell commands as special.
    html: template.replace("<!--head-->", () => headOf(page)).replace("<!--body-->", () => renderToStaticMarkup(page.body)),
  }));

export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.filter((p) => p.listed)
    .map((p) => `  <url><loc>${SITE}${p.path}</loc></url>\n`)
    .join("")}</urlset>\n`;

export const robots = () => `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`;
