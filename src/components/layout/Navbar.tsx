import type { RefObject } from "react";
import { Link, useLocation } from "react-router-dom";
import { LuMenu, LuPlus } from "react-icons/lu";
import { useAuth } from "../../auth/useAuth";
import AvatarMenu from "./AvatarMenu";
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
  ["/settings", "Settings"],
  ["/account", "Profile"],
];

function titleForPath(pathname: string): string {
  const match = TITLES.find(([base]) => pathname === base || pathname.startsWith(base + "/"));
  return match?.[1] ?? "Insyx";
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
        <h1 className="topNavbarTitle">{title}</h1>
      </div>
      <div className="topNavbarActions">
        {pathname !== "/search" && (
          <Link to="/search" className="uiBtn uiBtnPrimary">
            <LuPlus aria-hidden="true" />
            <span>New search</span>
          </Link>
        )}
        {user ? <AvatarMenu /> : <Link to="/" className="topNavbarLogin">Login</Link>}
      </div>
    </header>
  );
}
