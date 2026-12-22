/**
 * @param {number|null} ratio 0..1, or null for an indeterminate phase
 */
const ProgressBar = ({ ratio, label }) => {
  const percent = ratio === null || ratio === undefined
    ? null
    : Math.round(Math.min(1, Math.max(0, ratio)) * 100);

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-gray-600">
        <span>{label}</span>
        {percent !== null && <span>{percent}%</span>}
      </div>
      <div
        className="h-2 w-full bg-gray-200 rounded-sm overflow-hidden"
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full bg-red-700 transition-[width] duration-200 ${
            percent === null ? 'animate-pulse w-1/3' : ''
          }`}
          style={percent === null ? undefined : { width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

export default ProgressBar;
