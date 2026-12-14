import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactElement } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { modules } from "../modules";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { DashboardIcon, GoalsIcon, moduleIcons, type IconProps } from "./icons";
import { Favicon } from "./Logo";

type Item = {
  id: string;
  to: string;
  label: string;
  color: string;
  Icon: (p: IconProps) => ReactElement;
};

const ITEMS: Item[] = [
  { id: "dashboard", to: "/dashboard", label: "Dashboard", color: "var(--wealth)", Icon: DashboardIcon },
  ...modules.map((m) => ({
    id: m.id,
    to: m.path,
    label: m.navLabel,
    color: `var(--${m.id})`,
    Icon: (moduleIcons[m.id] ?? GoalsIcon) as (p: IconProps) => ReactElement,
  })),
];

function clamp(v: number, min: number, max: number) { return Math.max(min, Math.min(max, v)); }

/** Tiny spring (no deps). */
function useSpring(target: number, config = { stiffness: 0.18, damping: 0.72 }) {
  const [value, setValue] = useState(target);
  const state = useRef({ v: 0, x: target, t: target });
  const raf = useRef<number>();
  useEffect(() => { state.current.t = target; }, [target]);
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) { state.current.x = state.current.t; state.current.v = 0; setValue(state.current.t); return; }
    const tick = () => {
      const s = state.current;
      const dx = s.t - s.x;
      s.v = s.v * config.damping + dx * config.stiffness;
      s.x += s.v;
      if (Math.abs(dx) < 0.2 && Math.abs(s.v) < 0.2) { s.x = s.t; s.v = 0; setValue(s.x); return; }
      setValue(s.x);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [target, config.stiffness, config.damping]);
  return value;
}

export function Sidebar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();
  const { logout } = useAuth();
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pointerY, setPointerY] = useState<number | null>(null);
  const [pointerX, setPointerX] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [holding, setHolding] = useState(false);
  const holdTimer = useRef<number | null>(null);
  const dragIndex = useRef<number | null>(null);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 760px)").matches);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const on = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const activeIndex = useMemo(() => {
    const idx = ITEMS.findIndex((it) => (it.to === "/dashboard" ? pathname === "/dashboard" : pathname === it.to || pathname.startsWith(it.to + "/")));
    return idx >= 0 ? idx : 0;
  }, [pathname]);

  const activeColor = ITEMS[activeIndex]?.color ?? "var(--wealth)";
  // set --mc on root
  useEffect(() => {
    document.documentElement.style.setProperty("--mc", activeColor);
  }, [activeColor]);

  const targetIndex = dragging && dragIndex.current != null ? dragIndex.current : (hovered ?? activeIndex);
  const [indicator, setIndicator] = useState({ x: 0, y: 0, w: 52, h: 52, ready: false });

  const measure = () => {
    const nav = navRef.current;
    const el = itemRefs.current[targetIndex];
    if (!nav || !el) return;
    const nr = nav.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (isMobile) {
      setIndicator({ x: r.left - nr.left + (r.width - 52) / 2, y: r.top - nr.top + (r.height - 52) / 2, w: 52, h: 52, ready: true });
    } else {
      setIndicator({ x: r.left - nr.left + (r.width - 52) / 2, y: r.top - nr.top + (r.height - 52) / 2, w: 52, h: 52, ready: true });
    }
  };

  useEffect(() => { measure(); }, [targetIndex, isMobile, pathname, hovered, dragging]);
  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  const springX = useSpring(indicator.x, { stiffness: 0.2, damping: 0.74 });
  const springY = useSpring(indicator.y, { stiffness: 0.2, damping: 0.74 });

  const nearestIndex = (clientX: number, clientY: number) => {
    let best = activeIndex;
    let bestDist = Infinity;
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const d = isMobile ? Math.abs(clientX - cx) : Math.abs(clientY - cy);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  };

  const clearHold = () => {
    if (holdTimer.current) { window.clearTimeout(holdTimer.current); holdTimer.current = null; }
  };

  const onPointerDown = (index: number, e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragIndex.current = index;
    clearHold();
    holdTimer.current = window.setTimeout(() => {
      setHolding(true);
      setDragging(true);
      try { navigator.vibrate?.(10); } catch { /* ignore */ }
    }, 260);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    setPointerX(e.clientX);
    setPointerY(e.clientY);
    if (!dragging) return;
    const idx = nearestIndex(e.clientX, e.clientY);
    dragIndex.current = idx;
  };

  const didDrag = useRef(false);
  const onPointerUp = () => {
    clearHold();
    if (dragging && dragIndex.current != null) {
      const idx = dragIndex.current;
      didDrag.current = true;
      setDragging(false);
      setHolding(false);
      dragIndex.current = null;
      const item = ITEMS[idx];
      if (item) navigate(item.to);
      window.setTimeout(() => { didDrag.current = false; }, 0);
      return;
    }
    setHolding(false);
    dragIndex.current = null;
  };

  const onPointerLeaveNav = () => {
    setHovered(null);
    setPointerX(null);
    setPointerY(null);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    let next = activeIndex;
    if (e.key === "Home") next = 0;
    else if (e.key === "End") next = ITEMS.length - 1;
    else {
      const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
      next = forward ? (activeIndex + 1) % ITEMS.length : (activeIndex - 1 + ITEMS.length) % ITEMS.length;
    }
    itemRefs.current[next]?.focus();
    const item = ITEMS[next];
    if (item && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      // move focus only; Enter activates. But also make navigation on arrows feel natural? Spec says "arrow keys move focus, Enter activates"
    }
  };

  const magnify = (index: number) => {
    if (pointerX == null || pointerY == null) return { scale: 1, shift: 0 };
    const el = itemRefs.current[index];
    if (!el) return { scale: 1, shift: 0 };
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dist = isMobile ? Math.abs(pointerX - cx) : Math.abs(pointerY - cy);
    const t = clamp(1 - dist / 96, 0, 1);
    const scale = 1 + t * 0.34;
    const shift = isMobile ? 0 : (pointerX < cx ? -1 : 1) * t * 4;
    return { scale, shift };
  };

  return (
    <aside className={`liquid-nav ${isMobile ? "is-mobile" : "is-desktop"}`} aria-label={t("Main navigation")}>
      <div className="liquid-nav__brand">
        <Favicon size={28} />
      </div>
      <nav
        ref={navRef}
        className="liquid-nav__bar glass"
        aria-label={t("Sections")}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerLeaveNav}
        onKeyDown={onKeyDown}
      >
        {indicator.ready && (
          <span
            className={`liquid-nav__indicator ${holding ? "is-holding" : ""}`}
            aria-hidden="true"
            style={{
              transform: `translate(${springX}px, ${springY}px) scale(${holding ? 1.3 : 1})`,
              width: indicator.w,
              height: indicator.h,
              background: `color-mix(in srgb, ${activeColor} 22%, var(--glass-2))`,
              boxShadow: `inset 0 1px 0 var(--hi), 0 8px 24px color-mix(in srgb, ${activeColor} 28%, transparent)`,
            }}
          />
        )}
        {ITEMS.map((item, index) => {
          const active = index === activeIndex;
          const { scale, shift } = dragging ? { scale: 1, shift: 0 } : magnify(index);
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              ref={(el) => { itemRefs.current[index] = el; }}
              type="button"
              className={`liquid-nav__item ${active ? "is-active" : ""}`}
              aria-label={t(item.label)}
              aria-current={active ? "page" : undefined}
              data-tooltip={t(item.label)}
              onMouseEnter={() => setHovered(index)}
              onFocus={() => setHovered(index)}
              onBlur={() => setHovered((h) => (h === index ? null : h))}
              onClick={() => { if (!dragging && !didDrag.current) navigate(item.to); }}
              onPointerDown={(e) => onPointerDown(index, e)}
              style={{ "--item-color": item.color } as CSSProperties}
            >
              <span className="liquid-nav__icon-wrap" style={{ transform: `translateX(${shift}px) scale(${scale})` }}>
                <Icon className="liquid-nav__icon" />
              </span>
              <span className="liquid-nav__tooltip" role="presentation">{t(item.label)}</span>
            </button>
          );
        })}
      </nav>
      <button
        type="button"
        className="liquid-nav__logout"
        onClick={() => void logout()}
        aria-label={t("Logout")}
        title={t("Logout")}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      </button>
    </aside>
  );
}
