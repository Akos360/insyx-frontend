import { Link } from "react-router-dom";
import { SITE } from "../../legal/site";
import LegalLayout from "./LegalLayout";

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of use">
      <h2>What Insyx is</h2>
      <p>
        {SITE.name} is an academic research tool, a {SITE.context}. By creating an account you agree to these terms and
        to the <Link to="/privacy">Privacy policy</Link>.
      </p>

      <h2>No warranty</h2>
      <p>
        Insyx is provided as-is, without any warranty and without any uptime commitment. It may change, be unavailable
        or be shut down at any time.
      </p>

      <h2>Data</h2>
      <p>
        Bibliometric data comes from OpenAlex (CC0). It may contain errors or gaps, so check important figures against
        the original sources.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Do not abuse the service: no automated scraping, no attacks or attempts to break in, no overloading it and no
        accessing other users' data. Accounts that break these rules can be removed.
      </p>

      <h2>Your content</h2>
      <p>The researches and notes you create stay yours. You can export or delete them at any time.</p>

      <h2>Changes</h2>
      <p>These terms may change; the date at the top shows the latest version.</p>

      <h2>Contact</h2>
      <p>
        {SITE.author}, <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </LegalLayout>
  );
}
