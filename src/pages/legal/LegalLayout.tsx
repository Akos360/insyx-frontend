import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import ThemeToggle from "../../components/layout/ThemeToggle";
import LegalLinks from "../../legal/LegalLinks";
import { LEGAL_UPDATED } from "../../legal/site";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import "./legal.css";

// Public, login-free text pages (privacy, terms, about).
export default function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  useDocumentTitle(title);
  return (
    <div className="legalPage">
      <header className="legalHeader">
        <Link to="/" className="legalBrand">
          <span className="legalLogo" aria-hidden="true">I</span>
          Insyx
        </Link>
        <ThemeToggle />
      </header>
      <main className="legalBody">
        <h1>{title}</h1>
        <p className="legalUpdated">Last updated: {LEGAL_UPDATED}</p>
        {children}
      </main>
      <footer className="legalFooter">
        <LegalLinks />
      </footer>
    </div>
  );
}
