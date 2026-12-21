import { SITE } from "../../legal/site";
import LegalLayout from "./LegalLayout";

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy policy">
      <h2>Who is responsible</h2>
      <p>
        {SITE.name} is run by {SITE.author} as a {SITE.context}. {SITE.author} is the data controller.
        Contact: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>Your email address and, if you give it, your name and affiliation.</li>
        <li>A hash of your password (never the password itself).</li>
        <li>Your Google account id, only if you sign in with Google.</li>
        <li>When you accepted the Terms of use and this Privacy policy.</li>
        <li>The researches, notes and shares you create.</li>
        <li>Server logs with your IP address, kept for security (for example against password guessing).</li>
      </ul>

      <h2>Why, and on what legal basis</h2>
      <p>
        Only to run your account and its features: the contract between you and the project (GDPR Art. 6(1)(b)).
        Security logs rely on legitimate interest in keeping the service safe (Art. 6(1)(f)). We do not sell your data,
        send marketing or use it for anything else.
      </p>

      <h2>Cookies</h2>
      <p>
        Only essential cookies: httpOnly login cookies that keep you signed in. There are no analytics,
        advertising or tracking cookies, so there is no cookie banner.
      </p>

      <h2>Third parties</h2>
      <ul>
        <li>Google Sign-In, only if you choose to use it.</li>
        <li>MapTiler serves the map tiles of the globe and the research map.</li>
        <li>
          OpenStreetMap Nominatim draws city borders on the globe; it receives the map coordinates of the selected
          institution.
        </li>
        <li>OpenAlex is the source of the bibliometric data; it receives none of your personal data.</li>
      </ul>
      <p>Fonts are hosted by Insyx itself. Your account data stays on the project server.</p>

      <h2>How long we keep it</h2>
      <p>
        Accounts whose email was never confirmed are deleted after 30 days. Everything else is kept until you delete
        your account.
      </p>

      <h2>Your rights</h2>
      <ul>
        <li>Access and export: “Download my data” on the Account page.</li>
        <li>Correction: edit your details on the Account page.</li>
        <li>Deletion: “Delete account” on the Account page removes your account and all your research.</li>
        <li>
          Complaint: you can contact the Slovak data protection authority, Úrad na ochranu osobných údajov SR
          (<a href="https://dataprotection.gov.sk" target="_blank" rel="noreferrer">dataprotection.gov.sk</a>).
        </li>
      </ul>
      <p>For anything else, write to <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
    </LegalLayout>
  );
}
