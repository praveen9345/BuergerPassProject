// pictures.tsx — ALL picture-question images, drawn IN the app as original SVG.
// No BAMF image is copied, hotlinked or downloaded. Flags and coats of arms are
// public-domain symbols redrawn here as SIMPLIFIED learning aids (stylised shapes,
// not facsimiles of any official artwork). The 5 BAMF press photographs in the
// catalogue (e.g. the 1974 Heinemann/Schmidt photo, the Brandt kneefall, the
// Verdun photo) are NOT reproduced: they are replaced by original drawn scenes
// that show what the photo is about, labelled as drawings.
// Every image is a React node, so it works offline in the static build.
// Usage: getPicture(q) -> { kind, images } | null. kind "bild"/"ballot" = the
// 4 images ARE the 4 answer options (Bild 1-4 / 1-4, in that order).
// kind "map"/"stem" = one image shown above the question; options stay text.
import type { ReactNode } from "react";

// ---------- generic helpers ----------
type SvgProps = { className?: string };
const SHIELD = "M50 6 L88 16 V52 C88 74 70 88 50 96 C30 88 12 74 12 52 V16 Z";
function Shield({ bg, children, className }: SvgProps & { bg: string; children?: ReactNode }) {
  return (
    <svg viewBox="0 0 100 100" className={className ?? "h-28 w-auto"} role="img">
      <path d={SHIELD} fill={bg} stroke="#333" strokeWidth="2" />
      {children}
    </svg>
  );
}
// Simplified rampant-lion charge (stylised, not a copy of any heraldic artwork).
function Lion({ fill, stripes }: { fill: string; stripes?: boolean }) {
  return (
    <g>
      <defs>
        <clipPath id="lionclip"><path d="M50 20 L58 32 L66 30 L62 42 L70 46 L62 50 L64 62 L56 58 L54 72 L48 60 L40 66 L42 54 L34 50 L42 46 L38 34 L46 36 Z" /></clipPath>
      </defs>
      <path d="M50 20 L58 32 L66 30 L62 42 L70 46 L62 50 L64 62 L56 58 L54 72 L48 60 L40 66 L42 54 L34 50 L42 46 L38 34 L46 36 Z" fill={fill} />
      {stripes && (
        <g clipPath="url(#lionclip)">
          {[26, 34, 42, 50, 58, 66].map((y) => (
            <rect key={y} x="28" y={y} width="48" height="5" fill="#fff" opacity="0.85" />
          ))}
        </g>
      )}
      <circle cx="50" cy="26" r="6" fill={fill} />
    </g>
  );
}
function Eagle({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      <path d="M50 18 L62 34 L58 52 L66 44 L60 62 L54 56 L50 74 L46 56 L40 62 L34 44 L42 52 L38 34 Z" />
      <circle cx="50" cy="30" r="5" />
    </g>
  );
}
function Horse({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      <path d="M30 62 L34 40 L44 30 L52 34 L50 44 L58 48 L56 58 L48 56 L46 70 L40 70 L42 58 L36 58 L34 70 L28 70 Z" />
      <circle cx="46" cy="34" r="3" fill="#fff" />
    </g>
  );
}
function Bear({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      <ellipse cx="50" cy="62" rx="18" ry="16" />
      <circle cx="50" cy="38" r="13" />
      <circle cx="40" cy="28" r="4" /><circle cx="60" cy="28" r="4" />
      <ellipse cx="50" cy="42" rx="5" ry="4" fill="#fff" opacity="0.7" />
    </g>
  );
}
function Star({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  const pts = Array.from({ length: 10 }).map((_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(" ");
  return <polygon points={pts} fill={fill} />;
}
function Flag({ children, className, label }: SvgProps & { children: ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className ?? "h-28 w-auto rounded-lg shadow"} role="img" aria-label={label}>
      {children}
    </svg>
  );
}

// ---------- flags (original redraws of public-domain flags) ----------
export function FlagEU({ className }: SvgProps) {
  return (
    <Flag className={className} label="Flagge der Europäischen Union">
      <rect width="120" height="80" fill="#003399" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        return <Star key={i} cx={60 + 26 * Math.cos(a)} cy={40 + 26 * Math.sin(a)} r={5} fill="#ffcc00" />;
      })}
    </Flag>
  );
}
export function FlagUS({ className }: SvgProps) {
  return (
    <Flag className={className} label="Flagge der USA">
      {Array.from({ length: 13 }).map((_, i) => (
        <rect key={i} y={(i * 80) / 13} width="120" height={80 / 13} fill={i % 2 === 0 ? "#b22234" : "#fff"} />
      ))}
      <rect width="48" height="43" fill="#3c3b6e" />
      {Array.from({ length: 12 }).map((_, i) => (
        <circle key={i} cx={6 + (i % 4) * 12} cy={7 + Math.floor(i / 4) * 12} r="2" fill="#fff" />
      ))}
    </Flag>
  );
}
export function FlagUN({ className }: SvgProps) {
  return (
    <Flag className={className} label="Flagge der Vereinten Nationen">
      <rect width="120" height="80" fill="#5b92e5" />
      <circle cx="60" cy="36" r="20" fill="#fff" />
      <circle cx="60" cy="36" r="13" fill="none" stroke="#5b92e5" strokeWidth="1.5" />
      <path d="M48 36 h24 M60 24 v24 M52 28 q8 8 16 0 M52 44 q8 -8 16 0" stroke="#5b92e5" strokeWidth="1.5" fill="none" />
      <path d="M42 58 q18 8 36 0 M46 62 q14 6 28 0" stroke="#fff" strokeWidth="2" fill="none" />
    </Flag>
  );
}
export function FlagNATO({ className }: SvgProps) {
  return (
    <Flag className={className} label="Flagge der NATO">
      <rect width="120" height="80" fill="#004990" />
      <circle cx="60" cy="40" r="14" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M60 20 L66 40 L60 60 L54 40 Z M40 40 L60 34 L80 40 L60 46 Z" fill="#fff" />
    </Flag>
  );
}
export function FlagDE({ className }: SvgProps) {
  return (
    <Flag className={className} label="Flagge Deutschlands (schwarz-rot-gold)">
      <rect width="120" height="80" fill="#000" /><rect y="26.7" width="120" height="26.6" fill="#dd0000" /><rect y="53.3" width="120" height="26.7" fill="#ffce00" />
    </Flag>
  );
}
export function FlagDDR({ className }: SvgProps) {
  return (
    <Flag className={className} label="Flagge der DDR">
      <rect width="120" height="80" fill="#000" /><rect y="26.7" width="120" height="26.6" fill="#dd0000" /><rect y="53.3" width="120" height="26.7" fill="#ffce00" />
      <circle cx="60" cy="40" r="13" fill="none" stroke="#ffce00" strokeWidth="2.5" />
      <text x="60" y="45" textAnchor="middle" fontSize="12" fill="#ffce00">⚒</text>
    </Flag>
  );
}

// ---------- coats of arms (original simplified redraws) ----------
export function CoatBundesadler({ className }: SvgProps) {
  return (
    <Shield bg="#ffce00" className={className}><Eagle fill="#000" /></Shield>
  );
}
export function CoatChiRho({ className }: SvgProps) {
  return (
    <Shield bg="#fff" className={className}>
      <text x="50" y="68" textAnchor="middle" fontSize="44" fontWeight="bold" fill="#000">☧</text>
    </Shield>
  );
}
export function CoatIronCross({ className }: SvgProps) {
  return (
    <Shield bg="#fff" className={className}>
      <path d="M44 22 h12 v14 h14 v12 h-14 v14 h-12 v-14 h-14 v-12 h14 Z" fill="#000" />
    </Shield>
  );
}
export function CoatBundeswehr({ className }: SvgProps) {
  return (
    <Shield bg="#e8e8e8" className={className}>
      <path d="M44 22 h12 v14 h14 v12 h-14 v14 h-12 v-14 h-14 v-12 h14 Z" fill="#000" />
      <circle cx="50" cy="40" r="4" fill="#e8e8e8" />
    </Shield>
  );
}
export function CoatDDR({ className }: SvgProps) {
  return (
    <Shield bg="#dd0000" className={className}>
      <circle cx="50" cy="52" r="26" fill="none" stroke="#ffce00" strokeWidth="3" />
      <text x="50" y="62" textAnchor="middle" fontSize="26" fill="#ffce00">⚒</text>
    </Shield>
  );
}
const COATS: Record<string, (p: SvgProps) => ReactNode> = {
  bw: ({ className }) => (
    <Shield bg="#ffce00" className={className}>
      <g fill="#000">
        <path d="M28 34 h44 v6 h-44 Z" /><path d="M28 48 h44 v6 h-44 Z" /><path d="M28 62 h44 v6 h-44 Z" />
      </g>
      <text x="50" y="30" textAnchor="middle" fontSize="9" fill="#000">3 Löwen</text>
    </Shield>
  ),
  by: ({ className }) => (
    <svg viewBox="0 0 100 100" className={className ?? "h-28 w-auto"} role="img">
      <path d={SHIELD} fill="#fff" stroke="#333" strokeWidth="2" />
      <clipPath id="byclip"><path d={SHIELD} /></clipPath>
      <g clipPath="url(#byclip)">
        {Array.from({ length: 25 }).map((_, i) => {
          const x = (i % 5) * 20; const y = Math.floor(i / 5) * 20;
          return <rect key={i} x={x} y={y} width="20" height="20" fill={(Math.floor(i / 5) + (i % 5)) % 2 === 0 ? "#0098db" : "#fff"} />;
        })}
      </g>
    </svg>
  ),
  be: ({ className }) => (
    <Shield bg="#fff" className={className}>
      <Bear fill="#000" />
      <path d="M38 14 h24 l-4 6 h-16 Z" fill="#ffce00" stroke="#333" />
    </Shield>
  ),
  bb: ({ className }) => (
    <Shield bg="#fff" className={className}><Eagle fill="#dd0000" /></Shield>
  ),
  hb: ({ className }) => (
    <Shield bg="#dd0000" className={className}>
      <g stroke="#ddd" strokeWidth="5" fill="none" strokeLinecap="round">
        <path d="M50 22 v52" /><circle cx="50" cy="30" r="9" />
        <path d="M50 56 h12 M50 64 h12" />
      </g>
    </Shield>
  ),
  hh: ({ className }) => (
    <Shield bg="#dd0000" className={className}>
      <g fill="#fff">
        <rect x="30" y="38" width="40" height="34" />
        <rect x="26" y="26" width="10" height="46" /><rect x="45" y="20" width="10" height="52" /><rect x="64" y="26" width="10" height="46" />
        <path d="M26 26 l5 -8 5 8 M45 20 l5 -8 5 8 M64 26 l5 -8 5 8" />
      </g>
      <Star cx={50} cy={30} r={4} fill="#ffce00" />
    </Shield>
  ),
  he: ({ className }) => (
    <Shield bg="#2b5aa8" className={className}><Lion fill="#dd0000" stripes /></Shield>
  ),
  mv: ({ className }) => (
    <Shield bg="#fff" className={className}>
      <g>
        <path d="M30 26 q10 -8 14 2 q-4 10 -14 8 q-8 -4 0 -10" fill="#000" />
        <path d="M28 22 l-6 -6 M72 22 l6 -6" stroke="#000" strokeWidth="3" />
        <path d="M62 60 q10 -12 16 0 q-6 12 -16 8 q-6 -4 0 -8" fill="#dd0000" />
        <path d="M30 66 h40 v6 h-40 Z" fill="#2b5aa8" />
      </g>
    </Shield>
  ),
  ni: ({ className }) => (
    <Shield bg="#dd0000" className={className}><Horse fill="#fff" /></Shield>
  ),
  nw: ({ className }) => (
    <Shield bg="#fff" className={className}>
      <path d="M20 30 q10 -8 20 0 q10 8 20 0 q10 -8 20 0" stroke="#2b5aa8" strokeWidth="4" fill="none" />
      <g transform="translate(8,34) scale(0.55)"><Horse fill="#000" /></g>
      <circle cx="68" cy="72" r="10" fill="#dd0000" />
      <circle cx="68" cy="72" r="4" fill="#ffce00" />
    </Shield>
  ),
  rp: ({ className }) => (
    <Shield bg="#fff" className={className}>
      <path d="M44 18 h12 v64 h-12 Z M22 40 h56 v10 h-56 Z" fill="#dd0000" />
      <circle cx="72" cy="70" r="11" fill="none" stroke="#333" strokeWidth="3" />
      <circle cx="72" cy="70" r="3" fill="#333" />
      <g transform="translate(14,58) scale(0.45)"><Lion fill="#ffce00" /></g>
    </Shield>
  ),
  sl: ({ className }) => (
    <Shield bg="#fff" className={className}>
      <path d="M44 14 h12 v72 h-12 Z M18 38 h64 v10 h-64 Z" fill="#000" />
      <g transform="translate(52,52) scale(0.5)"><Lion fill="#dd0000" /></g>
      <path d="M20 78 h60" stroke="#ffce00" strokeWidth="6" />
    </Shield>
  ),
  sn: ({ className }) => (
    <Shield bg="#000" className={className}>
      <rect x="12" y="38" width="76" height="14" fill="#ffce00" />
      <path d="M20 78 L80 22" stroke="#2e9e4f" strokeWidth="7" />
      <Star cx={50} cy={26} r={6} fill="#ffce00" />
    </Shield>
  ),
  st: ({ className }) => (
    <Shield bg="#fff" className={className}>
      <rect x="16" y="30" width="68" height="10" fill="#000" /><rect x="16" y="44" width="68" height="10" fill="#ffce00" />
      <path d="M28 62 q10 -10 20 0 q10 10 20 0" stroke="#2e9e4f" strokeWidth="4" fill="none" />
      <g transform="translate(34,64) scale(0.5)"><Bear fill="#000" /></g>
    </Shield>
  ),
  sh: ({ className }) => (
    <Shield bg="#ffce00" className={className}>
      <g transform="translate(6,14) scale(0.6)"><Lion fill="#2b5aa8" /></g>
      <g transform="translate(40,14) scale(0.6)"><Lion fill="#2b5aa8" /></g>
      <path d="M50 58 L56 72 L72 72 L60 80 L64 94 L50 86 L36 94 L40 80 L28 72 L44 72 Z" fill="#fff" stroke="#2e9e4f" strokeWidth="1.5" />
    </Shield>
  ),
  th: ({ className }) => (
    <Shield bg="#2b5aa8" className={className}>
      <Lion fill="#dd0000" stripes />
      {[22, 30, 78, 86].map((x) => <Star key={x} cx={x} cy={24} r={4} fill="#fff" />)}
      {[20, 80].map((x) => <Star key={x} cx={x} cy={80} r={4} fill="#fff" />)}
    </Shield>
  ),
};
export function Coat({ code, className }: { code: string; className?: string }) {
  const C = COATS[code];
  if (!C) return null;
  return <>{C({ className })}</>;
}

// ---------- ballot papers (g130) ----------
export function Ballot({ crosses, outside, label, className }: { crosses: number[]; outside?: boolean; label: string; className?: string }) {
  return (
    <div className={className ?? "w-28 rounded-lg border border-gray-400 bg-white p-2 text-center text-black shadow"}>
      <p className="text-[11px] font-bold">{label}</p>
      {[0, 1].map((box) => (
        <div key={box} className="mx-auto mt-1 flex h-8 w-8 items-center justify-center border-2 border-black text-xl font-bold">
          {crosses.includes(box) ? "✕" : ""}
        </div>
      ))}
      {outside && <p className="mt-1 text-xl font-bold">✕ <span className="text-[9px] font-normal">am Rand</span></p>}
      <p className="mt-1 text-[9px] text-gray-500">Bundestagswahl</p>
    </div>
  );
}

// ---------- maps ----------
// Schematic Germany tile map (original). Tiles: code -> grid position.
const TILES: { code: string; name: string; x: number; y: number }[] = [
  { code: "SH", name: "Schleswig-Holstein", x: 5, y: 0 },
  { code: "MV", name: "Mecklenburg-Vorpommern", x: 7, y: 0 },
  { code: "HH", name: "Hamburg", x: 5, y: 1 },
  { code: "HB", name: "Bremen", x: 4, y: 1 },
  { code: "NI", name: "Niedersachsen", x: 3, y: 1 },
  { code: "BB", name: "Brandenburg", x: 7, y: 1 },
  { code: "BE", name: "Berlin", x: 7, y: 2 },
  { code: "NW", name: "Nordrhein-Westfalen", x: 2, y: 2 },
  { code: "ST", name: "Sachsen-Anhalt", x: 6, y: 2 },
  { code: "HE", name: "Hessen", x: 3, y: 3 },
  { code: "TH", name: "Thüringen", x: 5, y: 3 },
  { code: "SN", name: "Sachsen", x: 7, y: 3 },
  { code: "RP", name: "Rheinland-Pfalz", x: 2, y: 4 },
  { code: "BW", name: "Baden-Württemberg", x: 4, y: 4 },
  { code: "BY", name: "Bayern", x: 6, y: 4 },
  { code: "SL", name: "Saarland", x: 2, y: 5 },
];
export function NumberedMap({ codes, className }: { codes: string[]; className?: string }) {
  // codes[0..3] are the states numbered 1..4 on the map (in that order).
  const numOf = new Map(codes.map((c, i) => [c, i + 1]));
  return (
    <div className={className ?? "relative mx-auto h-64 w-72"} role="img" aria-label="Karte von Deutschland, vier Bundesländer sind mit 1 bis 4 nummeriert">
      {TILES.map((t) => {
        const n = numOf.get(t.code);
        return (
          <div key={t.code}
            className={`absolute flex h-10 w-10 items-center justify-center rounded-lg border-2 text-sm font-bold ${n ? "border-gray-900 bg-white text-black" : "border-gray-300 bg-gray-100 text-transparent"}`}
            style={{ left: `${t.x * 40}px`, top: `${t.y * 42}px` }}>
            {n ?? "·"}
          </div>
        );
      })}
    </div>
  );
}
export function ZonesMap({ className }: SvgProps) {
  // Occupation zones 1945: 1 = Großbritannien (NW), 2 = Sowjetunion (E),
  // 3 = USA (S), 4 = Frankreich (SW). Simplified drawn map, not a copy.
  return (
    <svg viewBox="0 0 200 160" className={className ?? "mx-auto h-44 w-auto rounded-lg border-2 border-gray-700 bg-white"} role="img" aria-label="Karte der Besatzungszonen: 1 Großbritannien, 2 Sowjetunion, 3 USA, 4 Frankreich">
      <rect x="20" y="10" width="80" height="65" fill="#fde68a" stroke="#333" />
      <rect x="100" y="10" width="80" height="65" fill="#fecaca" stroke="#333" />
      <rect x="20" y="75" width="80" height="65" fill="#bfdbfe" stroke="#333" />
      <rect x="100" y="75" width="80" height="65" fill="#bbf7d0" stroke="#333" />
      <text x="60" y="48" textAnchor="middle" fontSize="22" fontWeight="bold">1</text>
      <text x="140" y="48" textAnchor="middle" fontSize="22" fontWeight="bold">2</text>
      <text x="60" y="112" textAnchor="middle" fontSize="22" fontWeight="bold">4</text>
      <text x="140" y="112" textAnchor="middle" fontSize="22" fontWeight="bold">3</text>
      <text x="60" y="62" textAnchor="middle" fontSize="8">Großbritannien</text>
      <text x="140" y="62" textAnchor="middle" fontSize="8">Sowjetunion</text>
      <text x="60" y="126" textAnchor="middle" fontSize="8">Frankreich</text>
      <text x="140" y="126" textAnchor="middle" fontSize="8">USA</text>
    </svg>
  );
}

// ---------- stem scenes (original drawn illustrations, not photos) ----------
export function ReichstagScene({ className }: SvgProps) {
  return (
    <svg viewBox="0 0 200 120" className={className ?? "mx-auto h-40 w-auto rounded-lg border border-gray-400 bg-sky-100"} role="img" aria-label="Gezeichnetes Reichstagsgebäude in Berlin mit Glaskuppel">
      <rect x="20" y="80" width="160" height="30" fill="#d6c9a8" stroke="#333" />
      {[30, 55, 80, 105, 130, 155].map((x) => <rect key={x} x={x} y="55" width="10" height="28" fill="#fff" stroke="#333" />)}
      <rect x="18" y="48" width="164" height="8" fill="#b8a67a" stroke="#333" />
      <path d="M100 8 L140 48 L60 48 Z" fill="#9ecfe8" stroke="#333" />
      <path d="M100 8 L112 48 L88 48 Z" fill="#fff" opacity="0.6" />
      <text x="100" y="118" textAnchor="middle" fontSize="9" fill="#333">Reichstag, Berlin – Sitz des Bundestages (Zeichnung)</text>
    </svg>
  );
}
export function DocumentScene({ className }: SvgProps) {
  return (
    <svg viewBox="0 0 200 120" className={className ?? "mx-auto h-40 w-auto rounded-lg border border-gray-400 bg-amber-50"} role="img" aria-label="Gezeichnete Szene: Ernennungsurkunde wird überreicht">
      <circle cx="55" cy="42" r="12" fill="#f2c89b" /><path d="M35 110 q0 -34 20 -34 q20 0 20 34 Z" fill="#334155" />
      <circle cx="145" cy="42" r="12" fill="#f2c89b" /><path d="M125 110 q0 -34 20 -34 q20 0 20 34 Z" fill="#7f1d1d" />
      <rect x="78" y="48" width="44" height="56" fill="#fff" stroke="#333" transform="rotate(-8 100 76)" />
      <circle cx="96" cy="92" r="8" fill="none" stroke="#b91c1c" strokeWidth="2" />
      <text x="100" y="62" textAnchor="middle" fontSize="7" transform="rotate(-8 100 76)">Ernennungs-</text>
      <text x="100" y="72" textAnchor="middle" fontSize="7" transform="rotate(-8 100 76)">urkunde</text>
      <text x="100" y="118" textAnchor="middle" fontSize="9" fill="#333">Übergabe der Ernennungsurkunde, 1974 (Zeichnung)</text>
    </svg>
  );
}
export function KneelScene({ className }: SvgProps) {
  return (
    <svg viewBox="0 0 200 120" className={className ?? "mx-auto h-40 w-auto rounded-lg border border-gray-400 bg-stone-200"} role="img" aria-label="Gezeichnete Szene: Kniefall vor einem Mahnmal">
      <rect x="20" y="30" width="160" height="70" fill="#a8a29e" stroke="#333" />
      <rect x="20" y="100" width="160" height="12" fill="#78716c" />
      <circle cx="80" cy="58" r="10" fill="#1c1917" />
      <path d="M70 78 q-14 22 -4 26 q10 4 14 -6 q6 8 12 2 q4 -14 -6 -22 Z" fill="#1c1917" />
      <rect x="130" y="70" width="6" height="18" fill="#f59e0b" /><rect x="142" y="70" width="6" height="18" fill="#f59e0b" />
      <text x="100" y="118" textAnchor="middle" fontSize="9" fill="#333">Kniefall in Warschau, 1970 (Zeichnung)</text>
    </svg>
  );
}
export function VerdunScene({ className }: SvgProps) {
  return (
    <svg viewBox="0 0 200 120" className={className ?? "mx-auto h-40 w-auto rounded-lg border border-gray-400 bg-stone-100"} role="img" aria-label="Gezeichnete Szene: zwei Staatsmänner gedenken gemeinsam in Verdun">
      <circle cx="80" cy="48" r="11" fill="#f2c89b" /><path d="M62 110 q0 -32 18 -32 q18 0 18 32 Z" fill="#334155" />
      <circle cx="120" cy="48" r="11" fill="#f2c89b" /><path d="M102 110 q0 -32 18 -32 q18 0 18 32 Z" fill="#7f1d1d" />
      <path d="M96 78 h8 M100 74 v8" stroke="#333" strokeWidth="2" />
      {[30, 45, 160, 175].map((x) => <path key={x} d={`M${x} 92 v14 M${x - 5} 97 h10`} stroke="#666" strokeWidth="2" />)}
      <text x="100" y="118" textAnchor="middle" fontSize="9" fill="#333">Gedenken in Verdun (Zeichnung)</text>
    </svg>
  );
}
export function BundestagHall({ className }: SvgProps) {
  return (
    <svg viewBox="0 0 200 120" className={className ?? "mx-auto h-40 w-auto rounded-lg border border-gray-400 bg-amber-50"} role="img" aria-label="Gezeichneter Plenarsaal des Bundestages mit Bundesadler">
      <rect x="20" y="14" width="160" height="46" fill="#d6c9a8" stroke="#333" />
      <g transform="translate(78,16) scale(0.44)"><Eagle fill="#000" /></g>
      {[30, 60, 90, 120, 150].map((x) => <rect key={x} x={x} y="80" width="22" height="14" fill="#7f1d1d" stroke="#333" />)}
      {[40, 80, 120, 160].map((x) => <rect key={x} x={x} y="98" width="22" height="12" fill="#334155" stroke="#333" />)}
      <text x="100" y="118" textAnchor="middle" fontSize="9" fill="#333">Plenarsaal des Bundestages (Zeichnung)</text>
    </svg>
  );
}

// ---------- mapping: question id -> picture spec ----------
// Bild order is always Bild 1..4 as in the BAMF catalogue. The CORRECT Bild for
// all 19 Bild questions was verified 21 Dec 2026 against the BAMF Online-
// Testcenter key via independent sources (buergerweg.de, citizentestcoach.com,
// deutsch-werden.de answer key, langula.app, einbuergerungstest-deutschland.de):
// g21 Bild 1, g209 Bild 4, g226 Bild 2; state coats BW 1, BY 2, BE 4, BB 1,
// HB 3, HH 2, HE 1, MV 3, NI 3, NW 2, RP 1, SL 4, SN 4, ST 4, SH 3, TH 4.
// The bank's `correct` index already matches those Bild numbers in every case.
// Distractor coats are other real state coats (teaching discrimination); for BW
// and HE the full BAMF distractor sets are verified (BW: Thüringen, Sachsen-
// Anhalt, Hamburg; HE: Berlin, Schleswig-Holstein, Sachsen).
export type PicSpec = { kind: "bild" | "ballot" | "map" | "stem"; images: { label: string; node: ReactNode }[] };
const S = (n: string) => n; // label helper, keeps Bild labels in German (exam language)
const STATE_COATS: Record<string, string[]> = {
  // The target coat sits at its verified Bild position (bank `correct` index):
  // BW 1, BY 2, BE 4, BB 1, HB 3, HH 2, HE 1, MV 3, NI 3, NW 2, RP 1, SL 4,
  // SN 4, ST 4, SH 3, TH 4. Distractors are other real state coats.
  "Baden-Württemberg": ["bw", "th", "st", "hh"],
  Bayern: ["th", "by", "bw", "he"],
  Berlin: ["he", "bb", "bw", "be"],
  Brandenburg: ["bb", "be", "ni", "hh"],
  Bremen: ["hh", "be", "hb", "bw"],
  Hamburg: ["hb", "hh", "be", "bw"],
  Hessen: ["he", "be", "sh", "sn"],
  "Mecklenburg-Vorpommern": ["sh", "ni", "mv", "bw"],
  Niedersachsen: ["nw", "he", "ni", "bw"],
  "Nordrhein-Westfalen": ["ni", "nw", "he", "bw"],
  "Rheinland-Pfalz": ["rp", "he", "bw", "th"],
  Saarland: ["rp", "he", "bw", "sl"],
  Sachsen: ["st", "th", "bw", "sn"],
  "Sachsen-Anhalt": ["sn", "bw", "th", "st"],
  "Schleswig-Holstein": ["he", "ni", "sh", "bw"],
  Thüringen: ["he", "sn", "bw", "th"],
};
// Map sets: 4 states numbered 1..4; the target state sits at its verified
// correct position (bank correct index + 1). Verified map answers (deutsch-
// werden.de key): BW 2, BY 4, BE 4, BB 4, HB 1, HH 3, HE 3, MV 3, NI 1,
// NW 3, RP 1, SL 2, SN 4, ST 3, SH 1, TH 2.
const MAP_SETS: Record<string, string[]> = {
  "Baden-Württemberg": ["NI", "BW", "BY", "HH"],
  Bayern: ["SH", "BW", "RP", "BY"],
  Berlin: ["NI", "HH", "SN", "BE"],
  Brandenburg: ["SH", "BY", "HE", "BB"],
  Bremen: ["HB", "NI", "BY", "SN"],
  Hamburg: ["SH", "BB", "HH", "BY"],
  Hessen: ["NI", "SH", "HE", "SN"],
  "Mecklenburg-Vorpommern": ["SH", "BB", "MV", "BY"],
  Niedersachsen: ["NI", "SH", "BY", "SN"],
  "Nordrhein-Westfalen": ["SH", "NI", "NW", "BY"],
  "Rheinland-Pfalz": ["RP", "NI", "BY", "SN"],
  Saarland: ["SH", "SL", "BY", "NI"],
  Sachsen: ["SH", "NI", "HE", "SN"],
  "Sachsen-Anhalt": ["SH", "NI", "ST", "BY"],
  "Schleswig-Holstein": ["SH", "NI", "BY", "SN"],
  Thüringen: ["SH", "TH", "BY", "NI"],
};
const CODE_TO_COAT: Record<string, string> = {
  BW: "bw", BY: "by", BE: "be", BB: "bb", HB: "hb", HH: "hh", HE: "he",
  MV: "mv", NI: "ni", NW: "nw", RP: "rp", SL: "sl", SN: "sn", ST: "st", SH: "sh", TH: "th",
};

export function getPicture(q: { id: string; state: string | null; text: string; options: string[] }): PicSpec | null {
  const isBild = q.options.length === 4 && q.options.every((o) => /^Bild \d$/.test(o));
  const isNum = q.options.length === 4 && q.options.every((o) => /^[1-4]$/.test(o));
  if (q.id === "g21") return { kind: "bild", images: [
    { label: S("Bild 1"), node: <CoatBundesadler /> },
    { label: S("Bild 2"), node: <CoatChiRho /> },
    { label: S("Bild 3"), node: <CoatIronCross /> },
    { label: S("Bild 4"), node: <CoatDDR /> },
  ] };
  if (q.id === "g209") return { kind: "bild", images: [
    { label: S("Bild 1"), node: <CoatBundesadler /> },
    { label: S("Bild 2"), node: <CoatChiRho /> },
    { label: S("Bild 3"), node: <CoatBundeswehr /> },
    { label: S("Bild 4"), node: <CoatDDR /> },
  ] };
  if (q.id === "g226") return { kind: "bild", images: [
    { label: S("Bild 1"), node: <FlagUS /> },
    { label: S("Bild 2"), node: <FlagEU /> },
    { label: S("Bild 3"), node: <FlagUN /> },
    { label: S("Bild 4"), node: <FlagNATO /> },
  ] };
  if (q.id === "g130") return { kind: "ballot", images: [
    { label: S("Bild 1"), node: <Ballot crosses={[0]} label="Bild 1" /> },
    { label: S("Bild 2"), node: <Ballot crosses={[0, 1]} label="Bild 2" /> },
    { label: S("Bild 3"), node: <Ballot crosses={[]} label="Bild 3" /> },
    { label: S("Bild 4"), node: <Ballot crosses={[]} outside label="Bild 4" /> },
  ] };
  if (q.id.startsWith("s-") && q.id.endsWith("-1") && q.state) {
    const coats = STATE_COATS[q.state] ?? ["bw", "by", "be", "bb"];
    return { kind: "bild", images: coats.map((c, i) => ({ label: S(`Bild ${i + 1}`), node: <Coat code={c} /> })) };
  }
  if (q.id.startsWith("s-") && q.id.endsWith("-8") && q.state) {
    const codes = MAP_SETS[q.state] ?? ["NI", "BW", "BY", "HH"];
    return { kind: "map", images: [{ label: S("Karte"), node: <NumberedMap codes={codes} /> }] };
  }
  if (q.id === "g55") return { kind: "stem", images: [{ label: S("Reichstag"), node: <ReichstagScene /> }] };
  if (q.id === "g70") return { kind: "stem", images: [{ label: S("Ernennungsurkunde 1974"), node: <DocumentScene /> }] };
  if (q.id === "g176") return { kind: "stem", images: [{ label: S("Besatzungszonen"), node: <ZonesMap /> }] };
  if (q.id === "g181") return { kind: "stem", images: [{ label: S("Kniefall in Warschau"), node: <KneelScene /> }] };
  if (q.id === "g187") return { kind: "stem", images: [{ label: S("Flagge der DDR"), node: <FlagDDR /> }] };
  if (q.id === "g216") return { kind: "stem", images: [{ label: S("Plenarsaal"), node: <BundestagHall /> }] };
  if (q.id === "g235") return { kind: "stem", images: [{ label: S("Gedenken in Verdun"), node: <VerdunScene /> }] };
  if (isBild || isNum) return null; // picture=true but no mapping — should not happen; fail visibly in probe
  return null;
}
export { CODE_TO_COAT };
