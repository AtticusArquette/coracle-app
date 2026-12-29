// The crew: a small animated creature (or plant, or ship's part) for every deck. All drawn for
// Coracle. They move with CSS, so they are sharp at any size and stop when the reader's system
// asks for less motion.
import { type CSSProperties, type ReactNode, useId } from "react";
import { t } from "./i18n.ts";

const eye = (x: number, y: number, r = 4) => (
  <>
    <circle cx={x} cy={y} r={r} fill="#fff" />
    <circle cx={x + r * 0.25} cy={y} r={r * 0.55} fill="#101b3d" />
  </>
);
const sand = <path d="M0 92 Q30 84 60 90 T120 88 V100 H0Z" fill="#c9a769" />;
const sea = <path d="M-20 84 q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V100 H-20Z" fill="#2a63c9" className="s-drift" />;

const padlock = (
  <g className="s-lock">
    <path className="shackle" d="M51 72 V63 C51 51 69 51 69 63 V72" fill="none" stroke="#b8c4e0" strokeWidth="5" />
    <rect x="44" y="69" width="32" height="25" rx="5" fill="#ffc651" />
    <path d="M44 88 h32 v1 a5 5 0 0 1 -5 5 h-22 a5 5 0 0 1 -5 -5Z" fill="#d99a2b" />
    <circle cx="60" cy="78" r="3.8" fill="#4a2d12" />
    <path d="M60 79 V87" stroke="#4a2d12" strokeWidth="3.6" strokeLinecap="round" />
  </g>
);

const CREW: Record<string, { name: string; art: ReactNode }> = {
  bash: {
    name: "Hermit crab, at home in its shell",
    art: (
      <>
        {sand}
        <g className="s-scuttle">
          <path d="M78 80 l12 10 M70 82 l6 10 M60 82 l-2 10" stroke="#e8623f" strokeWidth="5" strokeLinecap="round" />
          <path d="M28 82 C16 54 34 24 58 26 C82 28 84 60 74 82Z" fill="#f0b45c" />
          <path d="M58 74 C40 74 38 48 54 46 C68 46 68 64 58 63 C52 62 53 55 57 55" fill="none" stroke="#b9772c" strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="80" cy="74" rx="14" ry="10" fill="#ff7d5a" />
          <path d="M82 66 V52 M90 68 L94 54" stroke="#ff7d5a" strokeWidth="3.5" />
          {eye(82, 50)}
          {eye(95, 52)}
          <g className="s-snip">
            <path d="M92 78 q14 4 16 -6 q-2 -12 -12 -8 q8 4 2 8 q-6 0 -6 6" fill="#ff7d5a" />
          </g>
        </g>
      </>
    ),
  },
  python: {
    name: "Sea serpent",
    art: (
      <>
        <g className="s-bob">
          <path d="M10 92 C10 62 34 62 34 92 M46 92 C46 56 74 56 74 92" fill="none" stroke="#4fbf7b" strokeWidth="13" />
          <path d="M86 94 V44" stroke="#4fbf7b" strokeWidth="14" />
          <path d="M22 66 l-5 -9 l10 3Z M60 61 l-6 -10 l12 4Z M92 60 l10 -4 l-3 9Z M92 76 l10 -4 l-3 9Z" fill="#ffc651" />
          <path d="M78 46 C76 26 90 22 102 28 C114 32 116 44 106 46 L92 50Z" fill="#4fbf7b" />
          {eye(94, 35, 4.5)}
          <path className="s-tongue" d="M110 42 h8 M118 42 l4 -3 M118 42 l4 3" stroke="#ff7d6e" strokeWidth="2.5" fill="none" />
        </g>
        {sea}
      </>
    ),
  },
  go: {
    name: "Flying fish",
    art: (
      <>
        <g className="s-leap">
          <path d="M20 50 L4 38 L10 52 L4 66Z" fill="#2fb3c9" />
          <path d="M16 52 C36 30 78 30 100 50 C80 68 38 70 16 52Z" fill="#56d9ff" />
          <path d="M24 56 C44 66 76 66 94 53 C78 70 40 71 24 56Z" fill="#dff7ff" />
          <path className="s-flap" d="M58 44 C44 20 26 12 14 12 C26 24 34 38 46 46Z" fill="#a5ecff" />
          {eye(86, 46)}
          <path d="M96 52 q-4 3 -8 2" stroke="#17607a" strokeWidth="2" fill="none" />
        </g>
        {sea}
      </>
    ),
  },
  docker: {
    name: "Whale, blowing water",
    art: (
      <>
        <g className="s-bob">
          <g className="s-spout" fill="none" stroke="#a5ecff" strokeWidth="4" strokeLinecap="round">
            <path d="M76 42 V20" />
            <path d="M76 22 C74 10 64 8 60 14" />
            <path d="M76 22 C78 10 88 8 92 14" />
          </g>
          <g className="s-drops" fill="#a5ecff">
            <circle cx="58" cy="22" r="2.5" />
            <circle cx="94" cy="22" r="2.5" />
            <circle cx="76" cy="8" r="2.5" />
          </g>
          <path className="s-tail" d="M22 66 C14 62 8 52 4 44 C12 44 18 46 22 52 C24 44 28 40 36 38 C36 50 32 60 26 68Z" fill="#7d6bd6" />
          <path d="M16 66 C30 60 38 42 68 42 C96 42 112 56 112 74 C112 84 100 90 78 90 H50 C30 90 20 80 16 66Z" fill="#8f7ee8" />
          <path d="M112 74 C112 84 100 90 78 90 H56 C78 88 94 82 112 74Z" fill="#e9e4ff" />
          <path d="M66 78 C62 88 52 92 46 90 C48 82 54 76 62 74Z" fill="#7d6bd6" />
          {eye(94, 66)}
          <path d="M110 76 q-8 4 -15 1" stroke="#40358a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
        {sea}
      </>
    ),
  },
  kubernetes: {
    name: "Ship's wheel, spinning",
    art: (
      <g className="s-wheel">
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 60} 60 50)`}>
            <path d="M60 50 V12" stroke="#a5652c" strokeWidth="5" />
            <rect x="56" y="2" width="8" height="13" rx="4" fill="#e9b06c" />
          </g>
        ))}
        <circle cx="60" cy="50" r="28" fill="none" stroke="#c98a4b" strokeWidth="9" />
        <circle cx="60" cy="50" r="33" fill="none" stroke="#8f5b2c" strokeWidth="2" />
        <circle cx="60" cy="50" r="23" fill="none" stroke="#8f5b2c" strokeWidth="2" />
        <circle cx="60" cy="50" r="9" fill="#ffc651" />
        <circle cx="60" cy="50" r="3.5" fill="#8f5b2c" />
        <circle cx="60" cy="8" r="2.5" fill="#ff7d6e" />
      </g>
    ),
  },
  argo: {
    name: "The Argo, Jason's ship, under oars",
    art: (
      <>
        <g className="s-bob">
          <path d="M60 70 V10" stroke="#8f5b2c" strokeWidth="4" strokeLinecap="round" />
          <path d="M32 14 H88" stroke="#8f5b2c" strokeWidth="4" strokeLinecap="round" />
          <g className="s-sail">
            <path d="M34 16 H86 C92 32 90 44 84 54 H36 C42 44 42 30 34 16Z" fill="#fdf6e8" />
            <path d="M46 16 C52 30 52 44 47 54 H57 C61 44 61 30 56 16Z M68 16 C73 30 73 44 68 54 H77 C82 44 83 30 78 16Z" fill="#ff7d6e" />
          </g>
          <path d="M60 10 l14 -5 l-3 5 l3 4Z" fill="#ffc651" />
          <path d="M12 66 C8 54 12 46 20 44 C16 50 18 58 24 64 H94 C102 62 106 54 104 46 L112 50 C114 70 100 88 82 88 H36 C22 88 14 78 12 66Z" fill="#c98a4b" />
          <path d="M20 72 H102" stroke="#8f5b2c" strokeWidth="3" />
          {eye(96, 70, 4.5)}
          <g className="s-row" stroke="#e9b06c" strokeWidth="3.5" strokeLinecap="round">
            <path d="M36 76 L26 94 M50 76 L40 94 M64 76 L54 94 M78 76 L68 94" />
          </g>
        </g>
        {sea}
      </>
    ),
  },
  gitops: {
    name: "Sea turtle, always back on course",
    art: (
      <>
        <g className="s-float">
          <path d="M96 52 C100 40 116 42 116 52 C116 62 102 66 96 60Z" fill="#7ccf8a" />
          {eye(108, 50, 3.6)}
          <path d="M106 58 q5 1 8 -2" stroke="#2c6b45" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M14 62 L4 70 L18 70Z" fill="#7ccf8a" />
          <g className="s-paddle">
            <path d="M74 60 C84 70 84 86 74 94 C64 88 60 74 62 62Z" fill="#5fb873" />
          </g>
          <path d="M30 62 C26 70 20 76 14 78 C16 70 20 64 26 60Z" fill="#5fb873" />
          <path d="M12 62 C16 32 42 20 60 22 C82 24 98 42 100 62 C76 70 36 70 12 62Z" fill="#c98a4b" />
          <path d="M44 34 L62 30 L74 42 L64 54 L46 52 L36 42Z" fill="#e9b06c" />
          <path d="M44 34 L38 25 M62 30 L66 23 M74 42 L90 42 M64 54 L68 67 M46 52 L42 66 M36 42 L19 47" stroke="#8f5b2c" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g className="s-bubbles" fill="none" stroke="#56d9ff" strokeWidth="2">
          <circle cx="104" cy="34" r="3" />
          <circle cx="111" cy="24" r="2" />
        </g>
      </>
    ),
  },
  terraform: {
    name: "An island, growing",
    art: (
      <>
        <g className="s-grow">
          <path d="M24 88 C30 66 48 60 62 62 C80 64 94 72 98 88Z" fill="#e2c078" />
          <path d="M34 80 C44 66 78 64 88 80 C70 74 50 74 34 80Z" fill="#6fcf72" />
          <g className="s-sway">
            <path d="M60 68 C58 52 60 40 66 30" stroke="#a5652c" strokeWidth="6" fill="none" strokeLinecap="round" />
            <path d="M66 30 C54 18 42 20 36 28 C48 26 58 28 66 32 C64 18 74 8 86 10 C78 16 72 24 68 32 C78 24 92 26 96 36 C86 32 76 32 66 32Z" fill="#4fbf7b" />
            <circle cx="64" cy="35" r="3.5" fill="#7a4a1e" />
            <circle cx="70" cy="36" r="3.5" fill="#7a4a1e" />
          </g>
          <path d="M84 78 q2 -9 8 -10 q-1 7 -4 10Z M38 80 q-5 -7 -10 -6 q3 5 8 7Z" fill="#4fbf7b" />
        </g>
        {sea}
      </>
    ),
  },
  prometheus: {
    name: "Anglerfish, with its own light",
    art: (
      <>
        <g className="s-bob">
          <path d="M60 32 C56 8 86 4 94 22" fill="none" stroke="#7a5fb0" strokeWidth="3.5" />
          <circle className="s-glow" cx="95" cy="27" r="15" fill="#ffc651" opacity="0.35" />
          <circle cx="95" cy="27" r="6" fill="#ffe9a8" />
          <path d="M20 58 L4 44 V74Z" fill="#7a5fb0" />
          <path d="M14 58 C22 32 62 24 84 42 C96 50 98 66 88 76 C66 92 26 86 14 58Z" fill="#5c458f" />
          <path d="M96 58 C82 60 70 66 64 76 C74 80 84 78 88 76 C94 70 96 64 96 58Z" fill="#23143f" />
          <path d="M92 59 l-3 8 l-5 -6 l-3 8 l-5 -5 l-2 7 l-4 -3 M88 76 l-3 -6 l-4 7 l-4 -6 l-3 6" fill="#fff" />
          {eye(68, 48, 6)}
          <path d="M40 62 q-10 4 -6 14 q10 -2 14 -10Z" fill="#7a5fb0" />
        </g>
        <g className="s-bubbles" fill="none" stroke="#56d9ff" strokeWidth="2">
          <circle cx="106" cy="60" r="3" />
          <circle cx="112" cy="48" r="2" />
        </g>
      </>
    ),
  },
  "aws-identity": {
    name: "Clam, guarding a pearl",
    art: (
      <>
        {sand}
        <path d="M18 72 C22 92 98 92 102 72Z" fill="#d987b5" />
        <circle cx="60" cy="68" r="11" fill="#fdf6ff" />
        <circle cx="56" cy="64" r="3.5" fill="#fff" />
        <g className="s-lid">
          <path d="M18 72 C14 34 40 20 60 20 C80 20 106 34 102 72 Q92 64 81 72 Q70 64 60 72 Q50 64 39 72 Q28 64 18 72Z" fill="#f0a6cd" />
          <path d="M60 24 V66 M44 28 L39 66 M76 28 L81 66 M31 38 L23 66 M89 38 L97 66" stroke="#c4699a" strokeWidth="2.5" />
          {eye(50, 48)}
          {eye(68, 48)}
        </g>
      </>
    ),
  },
  "aws-network-compute": {
    name: "Jellyfish, well connected",
    art: (
      <g className="s-float">
        <g fill="none" stroke="#ff9fd0" strokeWidth="4" strokeLinecap="round" className="s-trail">
          <path d="M36 48 C28 60 44 70 34 90" />
          <path d="M52 50 C46 64 60 74 50 96" />
          <path d="M68 50 C76 64 62 74 72 96" />
          <path d="M84 48 C92 60 76 70 88 90" />
        </g>
        <path className="s-pulse" d="M22 48 C20 16 42 4 60 4 C78 4 100 16 98 48 Q90 42 82 49 Q74 42 67 49 Q60 42 53 49 Q46 42 38 49 Q30 42 22 48Z" fill="#ff7db8" />
        <path d="M34 28 C38 16 48 11 56 10" stroke="#ffd0e8" strokeWidth="4" fill="none" strokeLinecap="round" />
        {eye(50, 34)}
        {eye(68, 34)}
        <path d="M55 41 q4 4 8 0" stroke="#7a2553" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>
    ),
  },
  "aws-storage-operations": {
    name: "Treasure chest, among the kelp",
    art: (
      <>
        <g className="s-kelp" fill="none" stroke="#3f9e63" strokeWidth="6" strokeLinecap="round">
          <path d="M12 92 C4 74 20 62 12 42 C8 32 14 24 14 18" />
          <path d="M108 92 C116 76 100 64 108 46 C112 38 106 32 108 26" />
        </g>
        {sand}
        <path d="M30 58 H90 V88 H30Z" fill="#a5652c" />
        <path d="M34 58 C40 48 80 48 86 58Z" fill="#ffc651" className="s-glint" />
        <g className="s-chest">
          <path d="M28 58 C28 34 92 34 92 58Z" fill="#c98a4b" />
          <path d="M42 58 V42 M78 58 V42" stroke="#ffc651" strokeWidth="5" />
        </g>
        <path d="M42 60 V88 M78 60 V88" stroke="#ffc651" strokeWidth="5" />
        <rect x="53" y="55" width="14" height="14" rx="2" fill="#ffc651" />
        <circle cx="60" cy="61" r="2.5" fill="#6d4220" />
      </>
    ),
  },
  "infra-ascent": {
    name: "Parrot, asking the questions",
    art: (
      <>
        <path d="M14 88 H106" stroke="#a5652c" strokeWidth="7" strokeLinecap="round" />
        <path d="M46 84 L34 98 L54 94Z" fill="#3a86d8" />
        <path d="M44 86 C34 50 48 22 68 22 C86 22 90 40 84 58 C80 74 70 86 58 88Z" fill="#e8483f" />
        <path className="s-flap" d="M44 82 C38 58 46 46 58 46 C68 52 66 72 52 84Z" fill="#ffc651" />
        <g className="s-nod">
          <path d="M82 34 C98 32 100 46 90 52 C90 44 86 42 80 44Z" fill="#ffe0a0" />
          <circle cx="74" cy="36" r="8" fill="#fff" />
          <circle cx="76" cy="36" r="3.5" fill="#101b3d" />
          <path d="M62 24 C56 12 62 8 66 6 C66 14 70 16 72 22Z" fill="#c4f04f" />
        </g>
        <text className="s-ask" x="98" y="26" fontSize="24" fontWeight="700" fill="#c4f04f">
          ?
        </text>
      </>
    ),
  },
  "treasure-map": {
    name: "Pirate's treasure map: X marks the spot, under a padlock",
    art: (
      <>
        <g className="map-sheet">
          <path d="M12 18 Q30 13 48 18 T84 18 T108 17 V77 Q92 82 76 77 T40 78 T12 77Z" fill="#ecd6a0" />
          <path d="M12 66 Q24 58 34 66 T54 70 L52 78 Q30 80 12 77Z" fill="#9cc4c9" />
          <path d="M82 18 Q80 28 92 27 T108 32 V17 Q96 19 82 18Z" fill="#9cc4c9" />
          <path d="M12 22 l7 4 l-5 5 M66 77 l3 -6 l5 5" fill="none" stroke="#c9a769" strokeWidth="2" />
          <path d="M30 34 l6 -10 l6 10Z M39 35 l5 -8 l5 8Z" fill="#b98a4a" />
          <path d="M66 32 C65 27 67 24 68 21 M68 21 q-6 -3 -9 2 M68 21 q6 -3 9 2 M68 21 q-1 -4 3 -6" fill="none" stroke="#2f7d53" strokeWidth="2.6" strokeLinecap="round" />
          <g className="s-step-a">
            <path d="M22 46 l6 3 M33 51 l6 -1" stroke="#7a4a22" strokeWidth="3.4" strokeLinecap="round" />
          </g>
          <g className="s-step-b">
            <path d="M44 47 l5 -4 M54 41 l6 0" stroke="#7a4a22" strokeWidth="3.4" strokeLinecap="round" />
          </g>
          <g className="s-step-c">
            <path d="M65 43 l5 4 M75 51 l6 1" stroke="#7a4a22" strokeWidth="3.4" strokeLinecap="round" />
          </g>
          <g className="s-mark">
            <path d="M87 42 L101 58 M101 42 L87 58" stroke="#d8392f" strokeWidth="6" strokeLinecap="round" />
          </g>
        </g>
        <g className="roll-left">
          <rect x="6" y="12" width="11" height="71" rx="5.5" fill="#d2b06f" />
          <path d="M11.5 8 V13 M11.5 82 V88" stroke="#a5652c" strokeWidth="6" strokeLinecap="round" />
        </g>
        <g className="roll-right">
          <rect x="103" y="12" width="11" height="71" rx="5.5" fill="#d2b06f" />
          <path d="M108.5 8 V13 M108.5 82 V88" stroke="#a5652c" strokeWidth="6" strokeLinecap="round" />
        </g>
        <g className="coins" opacity="0">
          {[-34, -20, -7, 6, 17].map((x, i) => (
            <circle key={x} cx={94} cy={48} r={5} fill="#ffc651" stroke="#b9772c" strokeWidth="1.5" style={{ "--to": `${x}px`, animationDelay: `${0.5 + i * 0.07}s` } as CSSProperties} />
          ))}
        </g>
        {padlock}
      </>
    ),
  },
  captain: {
    name: "Atticus Arquette, pirate captain",
    art: (
      <>
        <path d="M18 120 V100 C24 84 40 78 60 78 C80 78 96 84 102 100 V120Z" fill="#b3262e" />
        <path d="M50 78 L60 98 L70 78Z" fill="#f4ead2" />
        <path d="M30 86 L44 80 L58 120 H38Z M90 86 L76 80 L62 120 H82Z" fill="#8d1b24" />
        <circle cx="42" cy="92" r="2.2" fill="#ffc651" />
        <circle cx="78" cy="92" r="2.2" fill="#ffc651" />
        <g className="s-nod">
          <path d="M34 44 C30 60 33 72 38 78 L44 60Z M86 44 C90 60 87 72 82 78 L76 60Z" fill="#4a2d1a" />
          <path d="M38 40 H82 V60 C82 74 72 82 60 82 C48 82 38 74 38 60Z" fill="#eebd92" />
          <path d="M38 60 C44 68 50 64 60 64 C70 64 76 68 82 60 C82 78 72 92 60 95 C48 92 38 78 38 60Z" fill="#5d3a22" />
          <path d="M47 65 C52 60 57 61 60 64 C63 61 68 60 73 65 C68 69 63 69 60 67 C57 69 52 69 47 65Z" fill="#7a4e2e" />
          <path d="M54 72 Q60 76 66 72" fill="none" stroke="#f4ead2" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M57 54 Q60 61 64 56" fill="none" stroke="#c98f63" strokeWidth="2.6" strokeLinecap="round" />
          {eye(71, 51, 4.6)}
          <path d="M65 44 L77 43" stroke="#4a2d1a" strokeWidth="3" strokeLinecap="round" />
          <path d="M37 42 L83 49" stroke="#1a2038" strokeWidth="2" />
          <path d="M42 45 H57 C58 54 54 58 49.5 58 C45 58 41 54 42 45Z" fill="#1a2038" />
          <circle cx="36" cy="66" r="4" fill="none" stroke="#ffc651" strokeWidth="2.2" />
          <path d="M24 42 C18 26 30 26 38 18 C46 8 74 8 82 18 C90 26 102 26 96 42 C78 33 42 33 24 42Z" fill="#1f2a55" />
          <path d="M24 42 C42 33 78 33 96 42" fill="none" stroke="#ffc651" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M50 21 H70 C70 29 66 31 60 31 C54 31 50 29 50 21Z" fill="#c98a4b" />
          <path d="M49 21 H71" stroke="#e9b06c" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M66 14 L57 28" stroke="#c4f04f" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M88 24 C98 8 110 10 112 2 C116 18 106 28 92 30Z" fill="#ff7d6e" />
        </g>
      </>
    ),
  },
  seal: {
    name: "Seal, with a stamp",
    art: (
      <>
        {sand}
        <path d="M18 88 C10 80 6 84 2 78 C10 76 16 78 22 82Z" fill="#7b8fb8" />
        <path d="M16 86 C30 80 40 66 46 46 C50 26 62 18 74 20 C90 22 94 36 88 46 C84 60 86 78 76 90 H30Z" fill="#93a8d3" />
        <path d="M54 88 C54 66 60 56 74 52 C78 66 80 80 74 90Z" fill="#dbe4f7" />
        {eye(76, 34)}
        <ellipse cx="92" cy="40" rx="4" ry="3" fill="#27345c" />
        <path d="M84 44 l-10 4 M84 46 l-8 7" stroke="#27345c" strokeWidth="1.5" />
        <g className="s-stamp">
          <path d="M66 62 C78 60 88 62 96 66 L92 72 C82 70 74 72 66 74Z" fill="#7b8fb8" />
          <rect x="91" y="52" width="9" height="18" rx="4" fill="#a5652c" />
          <rect x="84" y="69" width="23" height="8" rx="2" fill="#ffc651" />
        </g>
        <path className="s-ink" d="M84 90 h23" stroke="#ff7d6e" strokeWidth="5" />
      </>
    ),
  },
};

export function Sprite({ slug, size = 96, still = false, className = "" }: { slug: string; size?: number; still?: boolean; className?: string }) {
  const crew = CREW[slug];
  if (!crew) return null;
  return (
    <svg className={`sprite crew-${slug} ${still ? "still" : ""} ${className}`} width={size} height={(size * 100) / 120} viewBox="0 0 120 100" role="img" aria-label={t(crew.name)}>
      {crew.art}
    </svg>
  );
}

export type Earned = { slug: string; name: string };

/** The grand prize, for mastering every deck. Its slug is a sprite's, not a deck's. */
export const SEAL: Earned = { slug: "seal", name: "KubeSeal of approval" };

/** The badges someone has: one for each exam passed, led by the seal once that is all of them. */
export function badgesFrom(exams: (Earned & { passed: boolean })[]): Earned[] {
  const passed = exams.filter((e) => e.passed);
  return passed.length > 0 && passed.length === exams.length ? [SEAL, ...passed] : passed;
}

/** Starfish all the way round the rim, in turn coral, pink and lime. */
const starfish = Array.from({ length: 9 }, (_, i) => (
  <g key={i} transform={`rotate(${i * 40} 24 24) translate(24 2.5) rotate(${i * 25})`}>
    <path d="M0 -5.2 L1.5 -1.9 L5 -1.6 L2.4 0.8 L3.1 4.3 L0 2.5 L-3.1 4.3 L-2.4 0.8 L-5 -1.6 L-1.5 -1.9Z" fill={["#ff7d6e", "#f0a6cd", "#c4f04f"][i % 3]} stroke="#13204a" strokeWidth="1.1" strokeLinejoin="round" />
    <circle r="0.7" fill="#13204a" opacity="0.55" />
  </g>
));

/** Earned by passing a deck's master exam. `plain` leaves the name to whatever is around it. */
export function Badge({ slug, name, size = 34, plain = false, still = true }: Earned & { size?: number; plain?: boolean; still?: boolean }) {
  const clip = useId();
  const crew = CREW[slug];
  return (
    <span className="badge" title={plain ? undefined : t("Mastered: {deck}", { deck: t(name) })} aria-hidden={plain || undefined}>
      <svg viewBox={slug === SEAL.slug ? "-5 -5 58 58" : "0 0 48 48"} width={size} height={size} role="img" aria-label={t("Mastered: {deck}", { deck: t(name) })}>
        <clipPath id={clip}>
          <circle cx="24" cy="24" r="19" />
        </clipPath>
        <circle cx="24" cy="24" r="23" fill="#ffc651" />
        <circle cx="24" cy="24" r="19" fill="#13204a" />
        <g clipPath={`url(#${clip})`}>
          <svg className={`sprite ${still ? "still" : ""}`} x="6" y="9" width="36" height="30" viewBox="0 0 120 100">
            {crew?.art}
          </svg>
        </g>
        {slug === SEAL.slug && starfish}
      </svg>
    </span>
  );
}

/** Not earned with an exam: he is under the same lock as the Hidden Booty, and the same key frees him. */
export function CaptainBadge({ size = 132, locked }: { size?: number; locked: boolean }) {
  const id = useId();
  return (
    <svg className="captain" viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={t(locked ? "Atticus Arquette, pirate captain, locked up" : "Atticus Arquette, pirate captain")}>
      <defs>
        <clipPath id={`${id}c`}>
          <circle cx="60" cy="60" r="41" />
        </clipPath>
        <path id={`${id}t`} d="M14.5 60 A45.5 45.5 0 0 1 105.5 60" />
        <path id={`${id}b`} d="M9.5 60 A50.5 50.5 0 0 0 110.5 60" />
      </defs>
      <circle cx="60" cy="60" r="59" fill="#b9772c" />
      <circle cx="60" cy="60" r="57" fill="#ffc651" />
      <circle cx="60" cy="60" r="43" fill="#b9772c" />
      <circle cx="60" cy="60" r="41" fill="#13204a" />
      <g fill="#4a2d12" fontWeight="700" fontSize="11.5" textAnchor="middle" className="captain-name">
        <text letterSpacing="1.5">
          <textPath href={`#${id}t`} startOffset="50%">
            ATTICUS ARQUETTE
          </textPath>
        </text>
        <text fontSize="9" letterSpacing="2">
          <textPath href={`#${id}b`} startOffset="50%">
            PIRATE CAPTAIN
          </textPath>
        </text>
      </g>
      <g clipPath={`url(#${id}c)`}>
        <g className={locked ? "behind-bars" : ""}>
          <svg className={`sprite ${locked ? "still" : ""}`} x="14" y="25" width="92" height="76.7" viewBox="0 0 120 100" overflow="visible">
            {CREW.captain!.art}
          </svg>
        </g>
        {locked && <path d="M32 14 V106 M46 14 V106 M60 14 V106 M74 14 V106 M88 14 V106" stroke="#5f6f9c" strokeWidth="3.5" />}
      </g>
      {locked && (
        <svg className="sprite" x="25" y="48" width="70" height="58.3" viewBox="0 0 120 100" overflow="visible">
          {padlock}
        </svg>
      )}
    </svg>
  );
}

/** Kelp, coral and a passer-by along the bottom of a page. Decoration only. */
export function Reef() {
  return (
    <svg className="reef" viewBox="0 0 1000 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 96 Q130 78 270 92 T560 88 T820 94 T1000 84 V110 H0Z" fill="#1c2d63" />
      <g fill="none" strokeLinecap="round" strokeWidth="9" stroke="#2f7d53">
        {[40, 66, 330, 610, 636, 940].map((x, i) => (
          <path key={x} className={`s-kelp k${i}`} d={`M${x} 100 c-10 -18 10 -28 0 -46 c-6 -12 4 -20 0 -${26 + (i % 3) * 9}`} />
        ))}
      </g>
      <g fill="none" strokeLinecap="round" strokeWidth="8" stroke="#ff7d6e">
        <path d="M180 98 V62 M180 82 L164 66 V54 M180 76 L198 62 V48" />
        <path d="M780 98 V68 M780 86 L766 72 M780 82 L796 66 V56" stroke="#d987b5" />
      </g>
      <path d="M470 80 l6 -13 l6 13 l14 1 l-10 9 l3 8 h-26 l3 -8 l-10 -9Z" fill="#ffc651" />
      <g className="s-swim">
        <path d="M0 44 l-14 -9 v18Z" fill="#ffc651" />
        <ellipse cx="14" cy="44" rx="18" ry="10" fill="#ffc651" />
        <path d="M10 35 v18 M18 35 v18" stroke="#fff" strokeWidth="4" />
        {eye(26, 42, 3)}
      </g>
    </svg>
  );
}
