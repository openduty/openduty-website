import { Bell, Globe, Check, AlertTriangle } from "lucide-react";

function Unit({ y, active = false }: { y: number; active?: boolean }) {
  return (
    <g
      transform={`translate(300 ${y})`}
      stroke="#192f4c"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path
        fill={active ? "url(#orange)" : "url(#metal)"}
        d="M-148 0H148V34Q148 42 138 47L12 112Q0 118 -12 112L-138 47Q-148 42 -148 34Z"
      />
      <path
        fill="none"
        stroke="#fff"
        opacity=".8"
        d="M-147 30Q-147 38 -137 43L-12 108Q0 114 12 108L137 43Q147 38 147 30"
      />
      <path
        fill="url(#lid)"
        d="M-140 -9L-13 -75Q0 -81 13 -75L140 -9Q156 0 140 9L13 75Q0 81 -13 75L-140 9Q-156 0 -140 -9Z"
      />
      <g transform="matrix(1 .52 0 1 -134 24)">
        {[0, 12, 24].map((x) => (
          <circle
            key={x}
            cx={x}
            r="3.5"
            fill={active ? "#fff" : x ? "#fff" : "#ff6029"}
          />
        ))}
        <rect x="49" y="-4" width="69" height="8" rx="4" fill="#203551" />
        <path
          stroke={active ? "#fff" : "#ff693c"}
          strokeWidth="3"
          d="M54 0h19"
        />
      </g>
      <g transform="matrix(1 -.52 0 1 17 85)">
        {Array.from({ length: 21 }, (_, i) => (
          <rect
            key={i}
            x={i * 5.8}
            y="-8"
            width="2.8"
            height="16"
            stroke="none"
            fill="#203551"
            rx="1.4"
          />
        ))}
      </g>
    </g>
  );
}

export function ServerArt({ failed }: { failed: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 600 460" className="art" fill="none">
      <defs>
        <linearGradient id="metal">
          <stop stopColor="#d0dbeb" />
          <stop offset=".46" stopColor="#f4f8ff" />
          <stop offset=".54" stopColor="#92a6c3" />
          <stop offset="1" stopColor="#c0cfe4" />
        </linearGradient>
        <linearGradient id="orange">
          <stop stopColor="#ff692e" />
          <stop offset=".46" stopColor="#ff8947" />
          <stop offset=".54" stopColor="#e44410" />
          <stop offset="1" stopColor="#ff6424" />
        </linearGradient>
        <linearGradient id="lid" x2="1" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#e2ebf8" />
        </linearGradient>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#9caec6" />
        </pattern>
        <radialGradient id="fade">
          <stop offset=".5" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="field">
          <ellipse cx="300" cy="230" rx="330" ry="250" fill="url(#fade)" />
        </mask>
        <filter id="blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="13" />
        </filter>
      </defs>
      <path fill="url(#dots)" mask="url(#field)" d="M0 0H600V460H0Z" />
      <g stroke="#acbdd2" strokeWidth="1.2">
        <path
          d="M40 232 413 38M73 362 571 103M45 99 527 350M167 47 569 256M99 315 300 420 501 315"
          strokeDasharray="4 5"
        />
        <path d="M151 64h12m-6 -6v12M466 393h12m-6 -6v12M60 257h12m-6 -6v12M551 192h12m-6 -6v12" />
      </g>
      <path
        stroke="#334d70"
        strokeDasharray="5 5"
        strokeWidth="1.7"
        d="M92 139v59l108 56M506 96v65l-113 59M392 252l119 62v-57M207 293l-97 51"
      />
      <g strokeWidth="6" strokeLinecap="round">
        <path
          className="packet probe"
          pathLength="1"
          d="M92 159v39l108 56"
          stroke="#f65822"
        />
        <path
          className="packet result"
          pathLength="1"
          d="M393 220l113-59v-38"
          stroke={failed ? "#e14b22" : "#0a996e"}
        />
        <path
          className="packet page"
          pathLength="1"
          d="M392 252l119 62"
          stroke="#f65822"
        />
      </g>
      <path
        d="m153 323 147-77 147 77-147 82Z"
        fill="#3f5d84"
        opacity=".26"
        filter="url(#blur)"
      />
      <Unit y={257} />
      <Unit y={192} active />
      <Unit y={127} />
      <path
        d="m179 127 121-63 121 63-121 63Z"
        stroke="#bccadd"
        strokeDasharray="4 4"
      />
      <path
        className="heartbeat"
        pathLength="1"
        d="m239 158 37-19 -16-23 74 28 -21-27 46-24"
        stroke="#fb571d"
        strokeWidth="9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {(
        [
          [92, 126, Globe, "#243e63"],
          [
            506,
            91,
            failed ? AlertTriangle : Check,
            failed ? "#e14b22" : "#0a996e",
          ],
          [511, 279, Bell, "#f35a20"],
        ] as const
      ).map(([x, y, Icon, color]) => (
        <g key={String(x)} transform={`translate(${x} ${y})`}>
          <circle
            cy="4"
            r="32"
            fill="#dbe4f3"
            stroke="#263e61"
            strokeWidth="1.6"
          />
          <circle r="32" fill="white" stroke="#263e61" strokeWidth="1.6" />
          <circle
            className={`halo node-${x}`}
            r="32"
            stroke={color}
            strokeWidth="3"
            opacity="0"
          />
          <Icon
            className={`symbol node-${x}`}
            x="-16"
            y="-16"
            size={32}
            color={String(color)}
            strokeWidth={Icon === Check ? 3 : 1.8}
          />
        </g>
      ))}
      <g fill="#ff6329" stroke="#fff" strokeWidth="2">
        <circle cx="110" cy="344" r="6" />
        <circle cx="92" cy="198" r="5" />
        <circle cx="506" cy="161" r="5" />
      </g>
    </svg>
  );
}
