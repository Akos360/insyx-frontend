import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import { useIdlePrefetch } from "../../lib/useIdlePrefetch";
import { PageLoading } from "../common/PageState";
import CommandMenu from "../command/CommandMenu";
import "./app-shell.css";

export default function AppShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  useIdlePrefetch();

  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMobileNavOpen(false);
      menuButtonRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  return (
    <div className="appShell">
      <Navbar
        menuButtonRef={menuButtonRef}
        mobileNavOpen={mobileNavOpen}
        onOpenMobileNav={() => setMobileNavOpen(true)}
        onOpenCommandMenu={() => setCommandOpen(true)}
      />
      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
      <div className="appShellBody">
        <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={closeMobileNav} />
        <div className="appShellContent">
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
