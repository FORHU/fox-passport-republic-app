import { useId } from "react";
import { FOX_STAMP_ARC } from "./foxStampPaths";

/** The stamp's ink. */
export const FOX_STAMP_INK = "#D6246E";

/** The band is 306 units wide; text keeps a margin inside it. */
const BAND_TEXT_WIDTH = 286;

/**
 * Each character's width, in em, in the widest font the band can be drawn
 * in. Without Arial Narrow or Roboto Condensed, a browser draws weight 800 in
 * Arial Black (measured in Chromium on Windows, app#495), much wider than the
 * narrow font, so names are sized for it: a name that fits here fits in any of
 * the band's fonts.
 */
const WIDE_EM: Record<string, number> = {
  I: 0.389,
  F: 0.667,
  J: 0.667,
  L: 0.667,
  E: 0.722,
  P: 0.722,
  S: 0.722,
  T: 0.722,
  Z: 0.722,
  A: 0.778,
  B: 0.778,
  C: 0.778,
  D: 0.778,
  R: 0.778,
  V: 0.778,
  X: 0.778,
  Y: 0.778,
  G: 0.833,
  H: 0.833,
  K: 0.833,
  N: 0.833,
  O: 0.833,
  Q: 0.833,
  U: 0.833,
  M: 0.944,
  W: 1,
  " ": 0.333,
  "-": 0.333,
  ".": 0.333,
  ",": 0.333,
  "'": 0.278,
  "/": 0.278,
  "(": 0.389,
  ")": 0.389,
  "&": 0.889,
};
/** Digits are 0.667; anything not listed counts as a wide letter. */
const DIGIT_EM = 0.667;
const OTHER_EM = 0.833;
/** Room for fonts a little wider than the one measured. */
const SAFETY = 1.04;

/** The name's `letterSpacing`, added after every letter but the last. */
const NAME_LETTER_SPACING = 1;

/** The name's width at 1px, in the widest font, without letter spacing. */
function widthInEm(text: string) {
  let em = 0;
  for (const char of text) {
    // "Ñ" and "É" are as wide as "N" and "E".
    const base = char.normalize("NFD")[0];
    em += WIDE_EM[base] ?? (/\d/.test(base) ? DIGIT_EM : OTHER_EM);
  }
  return em * SAFETY;
}

/** Letter spacing the name adds after every character but the last. */
function spacingOf(text: string) {
  return Math.max(0, [...text].length - 1) * NAME_LETTER_SPACING;
}

/** How wide `text` can be at `size`, in the widest font. */
export function estimateWidth(text: string, size: number) {
  return widthInEm(text) * size + spacingOf(text);
}

export interface FoxStampProps {
  /** The Venue or Place, in the band's first line. */
  placeName?: string | null;
  /**
   * The band's second line: the date it was earned, or (where the date is
   * private, as on someone else's profile) the city.
   */
  detail?: string | null;
  /** Rendered width in px; the height follows. */
  size?: number;
  /** Degrees; the grid tilts each stamp slightly so it looks hand-stamped. */
  rotate?: number;
  className?: string;
}

/** "02 DEC 2026", the date line a stamp carries. */
export function formatStampDate(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("en-US", { day: "2-digit" });
  const month = date
    .toLocaleDateString("en-US", { month: "short" })
    .toUpperCase();
  return `${day} ${month} ${date.getFullYear()}`;
}

/**
 * A size that fits the band in any font the stamp can be drawn in, between
 * `min` and `max`. Past `min`, `textLength` squeezes the rest.
 */
function fitFontSize(text: string, max: number, min: number) {
  if (!text) return max;
  const size = (BAND_TEXT_WIDTH - spacingOf(text)) / widthInEm(text);
  return Math.max(min, Math.min(max, size));
}

/**
 * The one FoxPassport passport stamp (app#457): the oval, "FOX PASSPORT",
 * two stars and the fox, with the place name and date in the band. Every
 * stamp is drawn from its own data; no stamp image is stored.
 */
export default function FoxStamp({
  placeName,
  detail,
  size = 160,
  rotate = 0,
  className,
}: FoxStampProps) {
  const filterId = `fox-ink-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const name = (placeName ?? "").trim().toUpperCase() || "FOXPASSPORT";
  const second = (detail ?? "").trim().toUpperCase();
  const nameSize = fitFontSize(name, second ? 21 : 26, 11);
  const nameTooLong = estimateWidth(name, nameSize) > BAND_TEXT_WIDTH;
  const label = ["Passport stamp", placeName, detail]
    .filter(Boolean)
    .join(", ");

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={(size * 320) / 420}
      viewBox="-35 -35 420 320"
      className={className}
      style={{ transform: rotate ? `rotate(${rotate}deg)` : undefined }}
    >
      <title>{label}</title>
      <defs>
        <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.6"
            numOctaves={2}
            seed={21}
            result="n"
          />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4 2.9"
            result="m"
          />
          <feComposite in="SourceGraphic" in2="m" operator="in" result="c" />
          <feTurbulence
            type="turbulence"
            baseFrequency="0.035"
            numOctaves={2}
            seed={9}
            result="w"
          />
          <feDisplacementMap in="c" in2="w" scale={1.8} />
        </filter>
      </defs>
      <g transform="rotate(-4 175 125)">
        <g filter={`url(#${filterId})`} fill="none" stroke={FOX_STAMP_INK}>
          <ellipse cx="175" cy="125" rx="168" ry="118" strokeWidth={7} />
          <path d="M24.2 104 A154 104 0 0 1 325.8 104" strokeWidth={2} />
          <path d="M28 156 A154 104 0 0 0 322 156" strokeWidth={2} />
          <path d={FOX_STAMP_ARC} fill={FOX_STAMP_INK} stroke="none" />
          <rect x="22" y="104" width="306" height="52" strokeWidth={4} />
          <g
            fill={FOX_STAMP_INK}
            stroke="none"
            fontFamily="'Arial Narrow', 'Roboto Condensed', Arial, sans-serif"
            fontWeight={800}
            textAnchor="middle"
          >
            <text
              x="175"
              y={second ? 131 : 139}
              fontSize={nameSize}
              letterSpacing={NAME_LETTER_SPACING}
              {...(nameTooLong
                ? {
                    textLength: BAND_TEXT_WIDTH,
                    lengthAdjust: "spacingAndGlyphs",
                  }
                : {})}
            >
              {name}
            </text>
            {second && (
              <text x="175" y="149" fontSize={12} letterSpacing={3}>
                {second}
              </text>
            )}
          </g>
          <g
            transform="translate(175 197) scale(0.4) translate(-100 -108)"
            strokeWidth={9}
          >
            <path d="M100 178 L38 116 L28 36 L76 68 L100 58 L124 68 L172 36 L162 116 Z" />
            <path
              d="M42 56 L70 76 L48 98 Z"
              fill={FOX_STAMP_INK}
              stroke="none"
            />
            <path
              d="M158 56 L130 76 L152 98 Z"
              fill={FOX_STAMP_INK}
              stroke="none"
            />
            <path
              d="M52 112 L86 122 L76 140 Z"
              fill={FOX_STAMP_INK}
              stroke="none"
            />
            <path
              d="M148 112 L114 122 L124 140 Z"
              fill={FOX_STAMP_INK}
              stroke="none"
            />
            <circle
              cx="100"
              cy="112"
              r="12"
              fill={FOX_STAMP_INK}
              stroke="none"
            />
            <path
              d="M94 118 L90 144 L110 144 L106 118 Z"
              fill={FOX_STAMP_INK}
              stroke="none"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
