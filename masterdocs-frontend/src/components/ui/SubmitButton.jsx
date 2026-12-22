const Spinner = () => (
  <svg
    className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
    fill="none"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
    />
  </svg>
);

const SubmitButton = ({ onClick, busy, disabled, busyLabel = 'Working…', children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={busy || disabled}
    aria-busy={busy || undefined}
    className={`w-full py-3 px-4 rounded-sm font-medium transition-colors ${
      busy || disabled
        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
        : 'bg-red-700 text-white hover:bg-red-800'
    }`}
  >
    {busy ? (
      <span className="flex items-center justify-center">
        <Spinner />
        {busyLabel}
      </span>
    ) : (
      children
    )}
  </button>
);

export default SubmitButton;
