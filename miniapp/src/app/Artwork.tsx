const paths = {
  home: "M3 10 12 3l9 7v10H15v-6H9v6H3z",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2",
  income: "M4 20v-6h3v6zm7 0V4h3v16zm7 0V9h3v11z",
  settings:
    "M4 7h5m4 0h7M4 17h9m4 0h3M13 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  next: "m9 6 6 6-6 6",
  prev: "m15 6-6 6 6 6",
  plus: "M5 12h14M12 5v14",
  shift: "M3 21V8l9-5 9 5v13H3ZM8 21v-9h8v9m-8-5h8",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  pay: "M3 6h18v13H3zM3 10h18M7 15h4",
  check: "m5 12 5 5 9-10",
  down: "m6 9 6 6 6-6",
};
export function Icon({
  name,
  size = 22,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Wallet() {
  return (
    <svg className="wallet" viewBox="0 0 108 96" aria-hidden="true">
      <defs>
        <linearGradient id="pocket" x1="0" y1="0" x2="0.9" y2="1">
          <stop stopColor="#70b9ff" />
          <stop offset="1" stopColor="#1962ee" />
        </linearGradient>
        <linearGradient id="token" x2=".7" y2="1">
          <stop stopColor="#ffe791" />
          <stop offset="1" stopColor="#ffb020" />
        </linearGradient>
      </defs>
      <g transform="rotate(-9 54 48)">
        <rect x="12" y="26" width="82" height="58" rx="13" fill="#174bbb" />
        <rect
          x="22"
          y="19"
          width="58"
          height="36"
          rx="6"
          fill="#94ead6"
          transform="rotate(-10 22 19)"
        />
        <rect
          x="24"
          y="19"
          width="62"
          height="38"
          rx="6"
          fill="#e9f6ff"
          transform="rotate(8 24 19)"
        />
        <path
          d="M35 30l23 3"
          stroke="#80b9ff"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <rect
          x="12"
          y="36"
          width="82"
          height="51"
          rx="12"
          fill="url(#pocket)"
        />
        <rect x="72" y="51" width="27" height="20" rx="8" fill="#164cc6" />
        <circle cx="81" cy="61" r="3" fill="white" />
      </g>
      <circle cx="82" cy="24" r="18" fill="#ff9620" />
      <circle cx="81" cy="22" r="18" fill="url(#token)" />
      <path
        d="m71 16 5 13 5-12 5 12 5-13m-21 6h22"
        stroke="#a45b05"
        strokeWidth="2.4"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
