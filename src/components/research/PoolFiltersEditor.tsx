import type { ResearchFilters } from "../../api/research";
import { SCHOLARLY_HINT } from "../../api/works";

type Props = {
  value: ResearchFilters;
  onChange: (next: ResearchFilters) => void;
  fields: string[];
  domains?: string[];
};

function yearOrUndefined(raw: string): number | undefined {
  const n = Number(raw);
  return raw !== "" && Number.isInteger(n) ? n : undefined;
}

// The live filter half of a research pool: every matching paper is in the pool.
export default function PoolFiltersEditor({ value, onChange, fields, domains = [] }: Props) {
  const set = (patch: Partial<ResearchFilters>) => onChange({ ...value, ...patch });
  return (
    <div className="poolFilters">
      <label className="poolFilter poolFilterGrow">
        <span className="uiFieldLabel">Title or abstract contains</span>
        <input
          className="uiInput"
          value={value.search ?? ""}
          maxLength={200}
          placeholder="e.g. language model"
          onChange={(e) => set({ search: e.target.value || undefined })}
        />
      </label>
      {(domains.length > 1 || value.domain) && (
        <label className="poolFilter">
          <span className="uiFieldLabel">Domain</span>
          <select className="uiInput" value={value.domain ?? ""} onChange={(e) => set({ domain: e.target.value || undefined })}>
            <option value="">Any domain</option>
            {domains.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
      )}
      <label className="poolFilter">
        <span className="uiFieldLabel">Field</span>
        <select className="uiInput" value={value.field ?? ""} onChange={(e) => set({ field: e.target.value || undefined })}>
          <option value="">Any field</option>
          {fields.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </label>
      <label className="poolFilter poolFilterYear">
        <span className="uiFieldLabel">From year</span>
        <input className="uiInput" type="number" value={value.yearFrom ?? ""} onChange={(e) => set({ yearFrom: yearOrUndefined(e.target.value) })} />
      </label>
      <label className="poolFilter poolFilterYear">
        <span className="uiFieldLabel">To year</span>
        <input className="uiInput" type="number" value={value.yearTo ?? ""} onChange={(e) => set({ yearTo: yearOrUndefined(e.target.value) })} />
      </label>
      <label className="poolFilter">
        <span className="uiFieldLabel">Open access</span>
        <select
          className="uiInput"
          value={value.is_oa === undefined ? "" : value.is_oa ? "open" : "closed"}
          onChange={(e) => set({ is_oa: e.target.value === "" ? undefined : e.target.value === "open" })}
        >
          <option value="">Any</option>
          <option value="open">Open only</option>
          <option value="closed">Closed only</option>
        </select>
      </label>
      <label className="uiCheck poolFilter" title={SCHOLARLY_HINT}>
        <input type="checkbox" checked={value.scholarly ?? false} onChange={(e) => set({ scholarly: e.target.checked || undefined })} />
        <span>Scholarly works only</span>
      </label>
    </div>
  );
}
