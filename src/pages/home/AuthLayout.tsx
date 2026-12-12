import type { ReactNode } from "react";
import { LuChartColumn, LuFolderOpen, LuGlobe, LuSearch } from "react-icons/lu";
import ThemeToggle from "../../components/layout/ThemeToggle";
import "./home.css";

const FEATURES = [
  { icon: LuSearch, text: "Search papers, authors and institutions" },
  { icon: LuChartColumn, text: "Charts of citations, open access and APCs" },
  { icon: LuGlobe, text: "Research activity on a 3D globe" },
  { icon: LuFolderOpen, text: "Research workspaces you can save and share" },
];

// Decorative "citation network": fixed pseudo-random points (same picture on every load),
// each linked to its three nearest neighbours.
function buildNetwork() {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const nodes = Array.from({ length: 46 }, () => ({ x: rand() * 600, y: rand() * 600, r: 2 + rand() * 4 }));
  const edges: [number, number][] = [];
  nodes.forEach((a, i) => {
    nodes
      .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 }))
      .filter(({ j }) => j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 3)
      .forEach(({ j }) => { if (i < j || !edges.some(([x, y]) => x === j && y === i)) edges.push([i, j]); });
  });
  return { nodes, edges };
}
const NETWORK = buildNetwork();

/** Shared frame of the public auth pages: brand panel on the left, the page's card on the right. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="authPage">
      <section className="authIntro">
        <svg className="authNetwork" viewBox="0 0 600 600" aria-hidden="true">
          {NETWORK.edges.map(([a, b]) => (
            <line key={`${a}-${b}`} x1={NETWORK.nodes[a].x} y1={NETWORK.nodes[a].y} x2={NETWORK.nodes[b].x} y2={NETWORK.nodes[b].y} />
          ))}
          {NETWORK.nodes.map((n, i) => <circle key={i} cx={n.x} cy={n.y} r={n.r} />)}
        </svg>

        <div className="authBrand">
          <span className="authLogo" aria-hidden="true">I</span>
          <span>Insyx</span>
        </div>

        <div className="authIntroBody">
          <p className="authEyebrow">OpenAlex-powered bibliometrics</p>
          <h1 className="authTitle">Explore research in three dimensions</h1>
          <p className="authLead">
            Search papers, trace author and institution profiles, and follow global research
            activity, all from OpenAlex's open scholarly dataset.
          </p>
          <ul className="authFeatures">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>

        <ThemeToggle compact />
      </section>

      <section className="authMain">
        <div className="authCard">{children}</div>
      </section>
    </main>
  );
}
