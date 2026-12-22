const Action = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="text-sm text-red-700 hover:text-red-800 font-medium"
  >
    {children}
  </button>
);

const SelectionToolbar = ({ count, total, onSelectAll, onClear, onInvert }) => (
  <div className="flex items-center justify-between gap-4 flex-wrap text-sm">
    <p className="text-gray-700" role="status" aria-live="polite">
      <span className="font-medium">{count}</span> of {total} pages selected
    </p>
    <div className="flex items-center gap-4">
      <Action onClick={onSelectAll}>Select all</Action>
      {onInvert && <Action onClick={onInvert}>Invert</Action>}
      <Action onClick={onClear}>Clear</Action>
    </div>
  </div>
);

export default SelectionToolbar;
