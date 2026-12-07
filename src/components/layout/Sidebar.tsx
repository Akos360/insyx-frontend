import { useEffect, useRef, useState } from "react";
import { NavLink, Link } from "react-router-dom";
import {
  LuBuilding2,
  LuLayoutGrid,
  LuSearch,
  LuUsers,
  LuShare2,
  LuChartBar,
  LuGlobe,
  LuFolderOpen,
  LuPanelLeftClose,
  LuPanelLeftOpen,
} from "react-icons/lu";
import "./sidebar.css";

const exploreItems = [
  { to: "/search", label: "Search", icon: LuSearch },
  { to: "/authors", label: "Authors", icon: LuUsers },
  { to: "/institutions", label: "Institutions", icon: LuBuilding2 },
  { to: "/explore-net", label: "Explore Net", icon: LuShare2 },
  { to: "/graph", label: "Graph", icon: LuChartBar },
  { to: "/globe", label: "Globe", icon: LuGlobe },
  { to: "/research", label: "Research", icon: LuFolderOpen },
];

const COLLAPSE_KEY = "sidebar-collapsed";
// Keep in sync with the drawer @media in sidebar.css/navbar.css (App.css's 1024px breakpoint).
const DRAWER_QUERY = "(max-width: 1024px)";

type SidebarProps = {
  mobileOpen: boolean;
  onCloseMobile: () => void;
};

export default function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(() => window.localStorage.getItem(COLLAPSE_KEY) === "true");
  const [isDrawer, setIsDrawer] = useState(() => window.matchMedia(DRAWER_QUERY).matches);
  const asideRef = useRef<HTMLElement>(null);
  // The saved desktop "collapsed" preference doesn't apply to the drawer.
  const showLabels = !collapsed || isDrawer;

  useEffect(() => {
    const media = window.matchMedia(DRAWER_QUERY);
    function onChange() {
      setIsDrawer(media.matches);
      if (!media.matches) onCloseMobile();
    }
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [onCloseMobile]);

  useEffect(() => {
    if (mobileOpen) asideRef.current?.querySelector<HTMLElement>("a")?.focus();
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(COLLAPSE_KEY, String(next));
      return next;
    });
  }

  return (
    <>
      {mobileOpen && <div className="sidebarOverlay" onClick={onCloseMobile} aria-hidden="true" />}
      <aside
        ref={asideRef}
        aria-label="Primary"
        // A closed drawer is only translated off-screen; inert keeps its links out of the Tab order.
        inert={isDrawer && !mobileOpen}
        className={
          "sideNav" +
          (collapsed ? " sideNavCollapsed" : "") +
          (mobileOpen ? " sideNavMobileOpen" : "")
        }
      >
        <div className="sideNavHeader">
          <Link to="/explore" className="sideNavBrand" onClick={onCloseMobile}>
            <span className="sideNavBrandMark" aria-hidden="true">I</span>
            {showLabels && <span>Insyx</span>}
          </Link>
          <button
            type="button"
            className="sideNavCollapseBtn"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleCollapsed}
          >
            {collapsed ? <LuPanelLeftOpen aria-hidden="true" /> : <LuPanelLeftClose aria-hidden="true" />}
          </button>
        </div>

        <nav className="sideNavGroup" aria-label="Overview">
          <NavLink
            to="/explore"
            onClick={onCloseMobile}
            className={({ isActive }) => "sideNavLink" + (isActive ? " sideNavLinkActive" : "")}
            title={showLabels ? undefined : "Overview"}
          >
            <LuLayoutGrid aria-hidden="true" />
            {showLabels && <span>Overview</span>}
          </NavLink>
        </nav>

        <nav className="sideNavGroup" aria-label="Explore">
          {showLabels && <div className="sideNavLabel">Explore</div>}
          {exploreItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={({ isActive }) => "sideNavLink" + (isActive ? " sideNavLinkActive" : "")}
              title={showLabels ? undefined : item.label}
            >
              <item.icon aria-hidden="true" />
              {showLabels && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
