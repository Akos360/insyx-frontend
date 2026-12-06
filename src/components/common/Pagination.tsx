import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { PAGE_SIZE_OPTIONS } from "../../utils/pageSize";

/** Footer bar shared by the Search/Authors/Institutions list tables. */
export default function Pagination({
  offset,
  pageSize,
  total,
  itemCount,
  onOffsetChange,
  onPageSizeChange,
}: {
  offset: number;
  pageSize: number;
  total: number;
  /** Rows actually on the current page (the last page can be short). */
  itemCount: number;
  onOffsetChange: (offset: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const page = Math.floor(offset / pageSize) + 1;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeFrom = total === 0 ? 0 : offset + 1;
  const rangeTo = Math.min(offset + itemCount, total);

  return (
    <div className="searchPagination">
      <label className="searchPageSizeControl">
        Rows per page
        <select
          className="searchPageSizeSelect"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
        >
          {PAGE_SIZE_OPTIONS.map((n) => (
            <option key={n} value={n}>{n.toLocaleString()}</option>
          ))}
        </select>
      </label>

      <div className="searchPaginationNav">
        <span className="searchPaginationRange">
          {rangeFrom.toLocaleString()}–{rangeTo.toLocaleString()} of {total.toLocaleString()}
        </span>
        <button
          type="button"
          className="uiBtn uiBtnGhost"
          disabled={offset === 0}
          onClick={() => onOffsetChange(Math.max(0, offset - pageSize))}
        >
          <LuChevronLeft aria-hidden="true" /> Prev
        </button>
        <span className="searchPaginationPage">Page {page} of {totalPages}</span>
        <button
          type="button"
          className="uiBtn uiBtnGhost"
          disabled={offset + pageSize >= total}
          onClick={() => onOffsetChange(offset + pageSize)}
        >
          Next <LuChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
