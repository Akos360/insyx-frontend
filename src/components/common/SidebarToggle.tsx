type Props = {
  open: boolean;
  onToggle: () => void;
  openTitle?: string;
  closedTitle?: string;
};

// One chevron that opens and closes an adjacent panel; points toward the panel when open.
// The caller positions it (see .scFiltersToggleWrap and .globePanelToggleWrap).
export default function SidebarToggle({ open, onToggle, openTitle = 'Hide panel', closedTitle = 'Show panel' }: Props) {
  return (
    <button
      type="button"
      className="uiSidebarToggleBtn"
      onClick={onToggle}
      title={open ? openTitle : closedTitle}
      aria-label={open ? openTitle : closedTitle}
    >
      {open ? '›' : '‹'}
    </button>
  );
}
