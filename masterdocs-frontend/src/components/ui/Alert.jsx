const TONES = {
  error: 'bg-red-50 border-red-200 text-red-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-900',
  info: 'bg-blue-50 border-blue-200 text-blue-900',
  success: 'bg-green-50 border-green-200 text-green-900',
};

/**
 * Status messages are announced to screen readers: errors assertively, anything
 * else politely. Previously errors were plain divs, so a non-sighted user got
 * no feedback at all when a file was rejected.
 */
const Alert = ({ tone = 'error', children, className = '' }) => {
  if (!children) return null;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`border rounded-sm p-3 text-sm ${TONES[tone]} ${className}`}
    >
      {children}
    </div>
  );
};

export default Alert;
