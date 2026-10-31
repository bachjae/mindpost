// Lin the owl, drawn as SVG to match the app icon (navy body, cream face).
export type LinMood = "happy" | "thinking" | "celebrate" | "sleepy" | "curious";

export function Lin({ mood = "happy", size = 64, className = "", title }: { mood?: LinMood; size?: number; className?: string; title?: string }) {
  const eyes = (() => {
    switch (mood) {
      case "celebrate":
        return (
          <g fill="none" stroke="#1b2a49" strokeWidth="7" strokeLinecap="round">
            <path d="M33 58 q8 -10 16 0" />
            <path d="M71 58 q8 -10 16 0" />
          </g>
        );
      case "sleepy":
        return (
          <g fill="none" stroke="#1b2a49" strokeWidth="6" strokeLinecap="round">
            <path d="M33 58 q8 6 16 0" />
            <path d="M71 58 q8 6 16 0" />
          </g>
        );
      case "thinking":
        return (
          <g fill="#1b2a49">
            <circle cx="43" cy="52" r="9" />
            <circle cx="81" cy="52" r="9" />
          </g>
        );
      case "curious":
        return (
          <g fill="#1b2a49">
            <circle cx="41" cy="57" r="10" />
            <circle cx="79" cy="57" r="8" />
          </g>
        );
      default:
        return (
          <g fill="#1b2a49">
            <circle cx="41" cy="57" r="9.5" />
            <circle cx="79" cy="57" r="9.5" />
          </g>
        );
    }
  })();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={className}
    >
      {/* body + ear tufts */}
      <path
        d="M22 34 q-1 -14 9 -14 q6 0 9 9 q20 -9 40 0 q3 -9 9 -9 q10 0 9 14 q12 16 12 40 q0 40 -50 40 q-50 0 -50 -40 q0 -24 12 -40z"
        fill="var(--lin-body, #1b2a49)"
      />
      {/* face */}
      <path d="M60 30 q-30 -6 -36 22 q-4 26 36 30 q40 -4 36 -30 q-6 -28 -36 -22z" fill="#f7e9d2" />
      {eyes}
      {/* beak */}
      <path d="M55 66 q5 -4 10 0 q-5 8 -10 0z" fill="#f2b705" />
      {mood === "celebrate" && (
        <g fill="#f2b84b">
          <circle cx="12" cy="20" r="3" />
          <circle cx="108" cy="16" r="3" />
          <circle cx="104" cy="40" r="2" />
        </g>
      )}
    </svg>
  );
}
