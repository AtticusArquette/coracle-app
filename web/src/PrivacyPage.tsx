// What Coracle keeps about you. If you change what is stored, change this page too, and its Chinese.
import { SITE } from "../site/url.ts";
import { Panel } from "./hud";
import { t } from "./i18n.ts";
import { Rich } from "./Rich";

const GITHUB = "https://github.com/AtticusArquette";
const away = (href: string) => (text: string) => (
  <a href={href} target="_blank" rel="noreferrer">
    {text}
  </a>
);

export function PrivacyPage() {
  return (
    <>
      <h1>{t("Privacy")}</h1>
      <p className="lede">
        {t("Coracle wants to know as little about you as it can. No email address, no adverts, no tracking, and nothing is sold or passed on for marketing.")}
      </p>
      <p className="muted">
        <Rich
          text="Last changed on 29 December 2026. This is about the copy of Coracle at {site}, which Nathaniel (<a>AtticusArquette on GitHub</a>) runs. If someone else runs the copy you use, ask them."
          values={{ site: new URL(SITE).host }}
          tags={{ a: away(GITHUB) }}
        />
      </p>
      <Panel>
        <h2>{t("What is kept")}</h2>
        <ul>
          <li>
            <Rich text="<strong>If you skip login</strong>, only what you do: your decks, reviews and exam results, under a made-up name. You can delete it at once in Settings. Otherwise it is deleted after about a day, unless you make an account to keep it." />
          </li>
          <li>
            <Rich text="<strong>Your username</strong>, and a display name if you add one. They don't have to be your real name. Accounts made before version 1.8 may still have an email address as their username: you can change it in Settings." />
          </li>
          <li>
            <Rich text="<strong>Your password and recovery code</strong>, scrambled one way, so that nobody can read them back." />
          </li>
          <li>
            <Rich text="<strong>Your decks, cards, reviews and exam results</strong>, and your study settings, such as your time zone. They are what decides which card comes next." />
          </li>
          <li>
            <Rich text="<strong>Keys for the Claude connector</strong>, if you make any: their name, a scrambled copy, and when each was last used. Once you connect Claude, what it reads goes to Anthropic." />
          </li>
        </ul>
      </Panel>
      <Panel>
        <h2>{t("Your internet address")}</h2>
        <p>
          {t("The server remembers it in memory for up to about an hour, to stop people guessing passwords or flooding the site. Coracle doesn't save it with your account. Railway, the company that hosts Coracle, keeps technical logs of its own, which can include it.")}
        </p>
      </Panel>
      <Panel>
        <h2>{t("In your browser")}</h2>
        <p>
          {t("There are no cookies. Your browser keeps your login, how many times you've logged in, your language, your sound setting and which terminal jobs you've finished. If you skip login, your browser forgets your login and your progress when you close the tab. What you type in the practice terminal stays in your browser.")}
        </p>
        <p>{t("The front page has a video from YouTube. Nothing is sent to YouTube unless you press play.")}</p>
      </Panel>
      <Panel>
        <h2>{t("Where, and for how long")}</h2>
        <p>
          {t("Your account is stored on Railway's servers in Amsterdam until you delete it. Deleting it in Settings removes everything above straight away, though a backup can hold a copy until that backup is deleted.")}
        </p>
      </Panel>
      <Panel>
        <h2>{t("Your rights")}</h2>
        <p>
          <Rich
            text="In Settings you can download everything kept about you, correct it or delete it. For anything else, get in touch through <a>GitHub</a>. In the UK you can also complain to the <ico>Information Commissioner's Office</ico>. Your details are used only to give you the account you asked for and to keep the site safe."
            tags={{ a: away(GITHUB), ico: away("https://ico.org.uk/make-a-complaint/") }}
          />
        </p>
      </Panel>
    </>
  );
}
