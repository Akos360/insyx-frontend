import { Link } from "react-router-dom";
import "./explore-net-page.css";

// The citation network explorer is a separate thesis by another student and is
// not built yet; this page says so instead of rendering an empty screen.
export default function ExploreNetPage() {
  return (
    <main className="exploreNetPage">
      <section className="exploreNetPageCard">
        <header className="exploreNetPageHeader">
          <p className="exploreNetPageEyebrow">In development</p>
          <h1 className="exploreNetPageTitle">Citation network</h1>
        </header>
        <div className="exploreNetPageNote">
          <p>
            An interactive network of how papers cite each other is being built as a
            separate project and is not available yet.
          </p>
          <p>
            Related views you can use now: <Link to="/search">search papers</Link>, open a
            paper to see its co-authors and topics, or explore institutions on
            the <Link to="/globe">globe</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
