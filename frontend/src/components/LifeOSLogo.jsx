export function LifeOSMark({ size = 34, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="-28 -28 156 156"
      width={size}
      height={size}
      className={"lifeos-mark " + className}
      aria-hidden="true"
    >
      <rect x="-28" y="-28" width="156" height="156" rx="36" fill="#0d111c" />
      <path
        d="M0 8 A8 8 0 0 1 8 0 H22 A8 8 0 0 1 30 8 V34 A36 36 0 0 0 66 70 H92 A8 8 0 0 1 100 78 V92 A8 8 0 0 1 92 100 H30 A30 30 0 0 1 0 70 Z"
        fill="#f4f2ec"
      />
      <circle cx="66" cy="34" r="26" fill="#c6f24e" />
    </svg>
  );
}

export function LifeOSWordmark({ size = 34, showMark = true }) {
  return (
    <span className="lifeos-wordmark">
      {showMark && <LifeOSMark size={size} />}
      <span>LifeOS</span>
    </span>
  );
}
