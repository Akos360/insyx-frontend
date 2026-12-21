import { Link } from "react-router-dom";
import "./legal-links.css";

const LINKS = [
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
  { to: "/about", label: "About" },
];

export default function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav className={`legalLinks ${className}`} aria-label="Legal">
      {LINKS.map(({ to, label }) => (
        <Link key={to} to={to}>{label}</Link>
      ))}
    </nav>
  );
}
