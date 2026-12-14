import { useId } from "react";
import "./Logo.css";

export interface LogoProps {
  /** Badge size in px. Clamped to 24-32 for UI consistency (spec: 28px default). */
  size?: number;
  /** Show the "Life MaxXing" wordmark next to the badge. */
  withWordmark?: boolean;
  /** Wordmark size in px (spec: 18px). */
  wordmarkSize?: number;
  className?: string;
}

function clampSize(size: number) {
  return Math.min(32, Math.max(24, size));
}

/**
 * Refined Life MaxXing mark (64x64): thinner silver bezel, flatter brushed face,
 * rounded X with a thin inner highlight, and a teal top tick.
 * Rendered as one inline SVG so it stays crisp at small sizes.
 */
function Badge({ size, className }: { size: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const bezel = `${uid}-bezel`;
  const face = `${uid}-face`;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Life MaxXing"
      focusable="false"
      style={{ display: "block", flex: "0 0 auto" }}
    >
      <defs>
        <linearGradient id={bezel} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6F8FA" />
          <stop offset=".5" stopColor="#9AA4AF" />
          <stop offset="1" stopColor="#E4E8EC" />
        </linearGradient>
        <linearGradient id={face} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B3139" />
          <stop offset="1" stopColor="#0E1216" />
        </linearGradient>
        <symbol id="lm-badge-symbol" viewBox="0 0 64 64">
          <path d="M19 3.5h26L60.5 19v26L45 60.5H19L3.5 45V19z" fill={`url(#${bezel})`} stroke="#6B7480" strokeWidth=".8" strokeLinejoin="round" />
          <path d="M21 8.5h22L55.5 21v22L43 55.5H21L8.5 43V21z" fill={`url(#${face})`} stroke="#06090C" strokeWidth=".8" strokeLinejoin="round" />
          <g strokeLinecap="round" strokeWidth="2.2">
            <path d="M32 13.5v4.5" stroke="#3DD6C0" />
            <path d="M32 46v4.5M13.5 32H18M46 32h4.5" stroke="#C9D0D8" />
          </g>
          <g strokeLinecap="round">
            <path d="M23 23l18 18M41 23L23 41" stroke="#EEF1F4" strokeWidth="4.4" />
            <path d="M23 23l18 18M41 23L23 41" stroke="#8E98A3" strokeWidth=".9" />
          </g>
        </symbol>
      </defs>
      <use href="#lm-badge-symbol" width="64" height="64" />
    </svg>
  );
}

export function Logo({ size = 28, withWordmark = true, wordmarkSize = 18, className = "" }: LogoProps) {
  const badgeSize = clampSize(size);
  return (
    <span className={`lm-logo ${withWordmark ? "" : "lm-logo--badge-only"} ${className}`.trim()}>
      <Badge size={badgeSize} className="lm-logo__badge" />
      {withWordmark ? (
        <span className="lm-logo__wordmark" style={{ fontSize: wordmarkSize }} aria-hidden="true">
          Life MaxXing
        </span>
      ) : null}
    </span>
  );
}

/** Badge-only variant for tight spaces / loading states. */
export function Favicon({ size = 28, className = "" }: Pick<LogoProps, "size" | "className">) {
  return <Logo size={size} withWordmark={false} className={className} />;
}

export const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Life MaxXing">
  <defs>
    <linearGradient id="lmBezel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6F8FA"/><stop offset=".5" stop-color="#9AA4AF"/><stop offset="1" stop-color="#E4E8EC"/></linearGradient>
    <linearGradient id="lmFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B3139"/><stop offset="1" stop-color="#0E1216"/></linearGradient>
  </defs>
  <path d="M19 3.5h26L60.5 19v26L45 60.5H19L3.5 45V19z" fill="url(#lmBezel)" stroke="#6B7480" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M21 8.5h22L55.5 21v22L43 55.5H21L8.5 43V21z" fill="url(#lmFace)" stroke="#06090C" stroke-width=".8" stroke-linejoin="round"/>
  <g stroke-linecap="round" stroke-width="2.2"><path d="M32 13.5v4.5" stroke="#3DD6C0"/><path d="M32 46v4.5M13.5 32H18M46 32h4.5" stroke="#C9D0D8"/></g>
  <g stroke-linecap="round"><path d="M23 23l18 18M41 23L23 41" stroke="#EEF1F4" stroke-width="4.4"/><path d="M23 23l18 18M41 23L23 41" stroke="#8E98A3" stroke-width=".9"/></g>
</svg>`;

export const logoSprite = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">
  <defs>
    <linearGradient id="lmBezel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6F8FA"/><stop offset=".5" stop-color="#9AA4AF"/><stop offset="1" stop-color="#E4E8EC"/></linearGradient>
    <linearGradient id="lmFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B3139"/><stop offset="1" stop-color="#0E1216"/></linearGradient>
  </defs>
  <symbol id="lm-badge" viewBox="0 0 64 64">
    <path d="M19 3.5h26L60.5 19v26L45 60.5H19L3.5 45V19z" fill="url(#lmBezel)" stroke="#6B7480" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M21 8.5h22L55.5 21v22L43 55.5H21L8.5 43V21z" fill="url(#lmFace)" stroke="#06090C" stroke-width=".8" stroke-linejoin="round"/>
    <g stroke-linecap="round" stroke-width="2.2"><path d="M32 13.5v4.5" stroke="#3DD6C0"/><path d="M32 46v4.5M13.5 32H18M46 32h4.5" stroke="#C9D0D8"/></g>
    <g stroke-linecap="round"><path d="M23 23l18 18M41 23L23 41" stroke="#EEF1F4" stroke-width="4.4"/><path d="M23 23l18 18M41 23L23 41" stroke="#8E98A3" stroke-width=".9"/></g>
  </symbol>
</svg>`;
