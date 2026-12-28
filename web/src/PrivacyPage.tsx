// What Coracle keeps about you. If you change what is stored, change this page too.
import { SITE } from "../site/url.ts";
import { Panel } from "./hud";

export function PrivacyPage() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="lede">Coracle wants to know as little about you as it can. No email address, no adverts, no tracking, and nothing is sold or passed on for marketing.</p>
      <p className="muted">
        Last changed on 28 December 2026. This is about the copy of Coracle at {new URL(SITE).host}, which Nathaniel (
        <a href="https://github.com/AtticusArquette" target="_blank" rel="noreferrer">
          AtticusArquette on GitHub
        </a>
        ) runs. If someone else runs the copy you use, ask them.
      </p>
      <Panel>
        <h2>What is kept</h2>
        <ul>
          <li>
            <strong>If you skip login</strong>, only what you do: your decks, reviews and exam results, under a made-up name. You can delete it at once in Settings. Otherwise it is
            deleted after about a day, unless you make an account to keep it.
          </li>
          <li>
            <strong>Your username</strong>, and a display name if you add one. They don't have to be your real name. Accounts made before version 1.8 may still have an
            email address as their username: you can change it in Settings.
          </li>
          <li>
            <strong>Your password and recovery code</strong>, scrambled one way, so that nobody can read them back.
          </li>
          <li>
            <strong>Your decks, cards, reviews and exam results</strong>, and your study settings, such as your time zone. They are what decides which card comes next.
          </li>
          <li>
            <strong>Keys for the Claude connector</strong>, if you make any: their name, a scrambled copy, and when each was last used. Once you connect Claude, what it reads goes to
            Anthropic.
          </li>
        </ul>
      </Panel>
      <Panel>
        <h2>Your internet address</h2>
        <p>
          The server remembers it in memory for up to about an hour, to stop people guessing passwords or flooding the site. Coracle doesn't save it with your account. Railway, the
          company that hosts Coracle, keeps technical logs of its own, which can include it.
        </p>
      </Panel>
      <Panel>
        <h2>In your browser</h2>
        <p>There are no cookies. Your browser keeps your login, how many times you've logged in, your sound setting and which terminal jobs you've finished. If you skip login, your browser forgets it all when you close the tab. What you type in the practice terminal stays in your browser.</p>
        <p>The front page has a video from YouTube. Nothing is sent to YouTube unless you press play.</p>
      </Panel>
      <Panel>
        <h2>Where, and for how long</h2>
        <p>
          Your account is stored on Railway's servers in Amsterdam until you delete it. Deleting it in Settings removes everything above straight away, though a backup can hold a copy until that
          backup is deleted.
        </p>
      </Panel>
      <Panel>
        <h2>Your rights</h2>
        <p>
          In Settings you can download everything kept about you, correct it or delete it. For anything else, get in touch through{" "}
          <a href="https://github.com/AtticusArquette" target="_blank" rel="noreferrer">
            GitHub
          </a>
          . In the UK you can also complain to the{" "}
          <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noreferrer">
            Information Commissioner's Office
          </a>
          . Your details are used only to give you the account you asked for and to keep the site safe.
        </p>
      </Panel>
    </>
  );
}
