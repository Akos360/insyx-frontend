type Props = {
  checked: boolean;
  /** Some but not all rows selected (header checkbox only). */
  indeterminate?: boolean;
  label: string;
  onChange: () => void;
  disabled?: boolean;
};

/** Row/header checkbox for result tables; clicks never reach the row's own navigate handler. */
export default function SelectionCheckbox({ checked, indeterminate = false, label, onChange, disabled }: Props) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      ref={(el) => {
        if (el) el.indeterminate = indeterminate;
      }}
      onClick={(e) => e.stopPropagation()}
      onChange={onChange}
    />
  );
}
