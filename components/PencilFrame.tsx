import styles from './studio-workspace.module.css';

export function PencilFrame({
  variant = 'card',
}: {
  variant?: 'composer' | 'card' | 'notice' | 'frame';
}) {
  const isNotice = variant === 'notice';
  const strokeMain = variant === 'composer' ? 1.15 : isNotice ? 0.95 : 1.05;
  return (
    <svg
      className={`${styles.pencilFrame} ${variant === 'composer' ? styles.pencilFrameComposer : ''}`}
      viewBox="0 0 400 200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* Primary hand-sketched graphite construction lines overshooting each corner like the "N" in NOVORA */}
      <path
        d="M 1 11.4 Q 112 9.2, 232 11.8 T 399 10.6"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeMain}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.62"
      />
      <path
        d="M 2 189.2 Q 138 190.8, 274 188.4 T 399 189.6"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeMain}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.6"
      />
      <path
        d="M 11.2 1 Q 9.8 66, 11.7 132 T 10.8 199"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeMain}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.6"
      />
      <path
        d="M 389.2 1 Q 390.4 68, 388.4 134 T 389.4 199"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeMain}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.58"
      />

      {/* Secondary fine ghost pencil strokes echoing double-drawn graphite edges */}
      <path
        d="M 5 13.8 Q 168 15.1, 304 13.1 T 396 13.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.55"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.28"
      />
      <path
        d="M 5 186.6 Q 178 185.2, 310 187.1 T 396 186.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.55"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.26"
      />
      <path
        d="M 13.8 5 Q 15 96, 13.1 154 T 13.7 195"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.55"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.25"
      />
      <path
        d="M 386.6 5 Q 385.5 96, 387.2 154 T 386.5 195"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.55"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.24"
      />

      {/* Whisper-subtle diagonal 2B graphite shading ticks in opposite corners */}
      {!isNotice ? (
        <>
          <path
            d="M 11 22 L 18 11 M 11 30 L 23 11 M 11 38 L 28 11"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.6"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            opacity="0.22"
          />
          <path
            d="M 389 178 L 382 189 M 389 170 L 377 189 M 389 162 L 372 189"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.6"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            opacity="0.22"
          />
        </>
      ) : null}
    </svg>
  );
}
