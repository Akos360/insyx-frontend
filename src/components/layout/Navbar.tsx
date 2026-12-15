import type { RefObject } from "react";
import { Link, useLocation } from "react-router-dom";
import { LuMenu, LuPlus } from "react-icons/lu";
import { useAuth } from "../../auth/useAuth";
import AvatarMenu from "./AvatarMenu";
import ThemeToggle from "./ThemeToggle";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import "./navbar.css";

// Matched on whole path segments ("/author" covers "/author/:id" but not
// "/authors"; "/explore" doesn't swallow "/explore-net").
const TITLES: Array<[string, string]> = [
  ["/explore", "Overview"],
  ["/search", "Search"],
  ["/authors", "Authors"],
  ["/author", "Author"],
  ["/institutions", "Institutions"],
  ["/institution", "Institution"],
  ["/explore-net", "Explore Net"],
  ["/graph", "Graph"],
  ["/paper", "Paper"],
  ["/globe", "Globe"],
  ["/research", "Research"],
  ["/settings", "Settings"],
  ["/account", "Profile"],
];

function titleForPath(pathname: string): string | undefined {
  return TITLES.find(([base]) => pathname === base || pathname.startsWith(base + "/"))?.[1];
}

type NavbarProps = {
  menuButtonRef?: RefObject<HTMLButtonElement | null>;
  mobileNavOpen?: boolean;
  onOpenMobileNav: () => void;
};

export default function Navbar({ menuButtonRef, mobileNavOpen = false, onOpenMobileNav }: NavbarProps) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const title = titleForPath(pathname);
  // Route-level tab title for every shell page; detail pages override it with the item's name.
  useDocumentTitle(title);

  return (
    <header className="topNavbar">
      <div className="topNavbarLeft">
        <button
          ref={menuButtonRef}
          type="button"
          className="topNavbarMenuBtn"
          aria-label="Open navigation"
          aria-expanded={mobileNavOpen}
          onClick={onOpenMobileNav}
        >
          <LuMenu aria-hidden="true" />
        </button>
        <h1 className="topNavbarTitle">{title ?? "Insyx"}</h1>
      </div>
      <div className="topNavbarActions">
        {pathname !== "/search" && (
          <Link to="/search" className="uiBtn uiBtnPrimary">
            <LuPlus aria-hidden="true" />
            <span>New search</span>
          </Link>
        )}
        <ThemeToggle />
        {user ? <AvatarMenu /> : <Link to="/" className="topNavbarLogin">Login</Link>}
      </div>
    </header>
  );
}
