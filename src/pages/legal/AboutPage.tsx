import { SITE } from "../../legal/site";
import LegalLayout from "./LegalLayout";

export default function AboutPage() {
  return (
    <LegalLayout title="About">
      <p>{SITE.name} is a bibliometric and science-of-science explorer, a {SITE.context}.</p>

      <h2>Contact</h2>
      <p>
        {SITE.author}, <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
      </p>

      <h2>Data credits</h2>
      <ul>
        <li>
          Bibliometric data: <a href="https://openalex.org" target="_blank" rel="noreferrer">OpenAlex</a> (CC0).
        </li>
        <li>
          Maps: <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">© MapTiler</a>{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>.
        </li>
        <li>
          Geocoding (city borders):{" "}
          <a href="https://nominatim.org" target="_blank" rel="noreferrer">Nominatim</a> / OpenStreetMap.
        </li>
      </ul>
    </LegalLayout>
  );
}
