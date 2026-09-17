'use client'

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { CatalogImage } from "@/components/catalog/CatalogImage";
import { getProductDetailHref, useProductList } from "@/features/catalog";
import type { CardProduct } from "@/features/catalog";

const QUERIES = [
  "Procurement suite for a 400-person manufacturer",
  "HRIS that integrates with NetSuite",
  "Field service platform with offline mode",
  "Revenue ops stack for a Series B SaaS",
];

/** Quick intents — always on screen, so the console explains itself at a glance. */
const INTENTS = [
  { label: "Procurement", query: "Procurement suite for a 400-person manufacturer" },
  { label: "HR & payroll", query: "HRIS that integrates with NetSuite" },
  { label: "Field service", query: "Field service platform with offline mode" },
  { label: "Revenue ops", query: "Revenue ops stack for a Series B SaaS" },
];

const MATCHES = [
  { name: "Vantiq Procure", fit: 96, tag: "Procurement", note: "Pre-negotiated · −22% list" },
  { name: "Northlake ERP", fit: 91, tag: "Finance", note: "3 vetted implementers" },
  { name: "Cadence Ops", fit: 87, tag: "Operations", note: "6-week deploy plan" },
];

/** Live search fires from 2 characters, like the rest of the catalog surfaces. */
export const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 220;
const LIVE_RESULT_COUNT = 3;

/**
 * The demo reel types in chunks rather than one character per tick. A per-character
 * interval re-rendered the whole console ~44 times per query, which on a busy main
 * thread stretched a 1.5s reel to well over ten seconds and left the card sitting
 * empty — the "awkward, unfinished" read from the design review.
 */
const TYPE_STEP_MS = 45;
const TYPE_CHUNK = 3;

/**
 * Rows animate on a CSS clock, not a JS one, so they land on time even when the
 * typing reel is being starved. Kept just behind the end of a typical query.
 */
const ROW_DELAY_MS = 900;
const ROW_STAGGER_MS = 140;

/**
 * Typography: the console sits inside the landing-page grid, so it speaks the page's
 * own voice (DM Sans display + Inter body). The monospace treatment this card used to
 * carry read as a different product bolted onto the page.
 */
const MICRO =
  "font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-ink-soft";

/** Every row is exactly one 8rem slot, so skeletons and real results are interchangeable. */
const ROW_H = "h-32";

/**
 * Every swappable body state reserves the demo reel's footprint, so activating
 * the console never resizes the card under the pointer. The console is now a
 * full-width panel under the hero search: from `sm` the three rows sit side by
 * side, so the reserved footprint is one 8rem row plus the 1rem padding either
 * side rather than three stacked rows.
 */
const BODY_MIN_H = "min-h-[27rem] sm:min-h-[10rem]";

/** Results run across the card, matching the horizontal "Discover / Decide / Deploy / Done" beat. */
const BODY_GRID = "grid gap-2 p-4 sm:grid-cols-3";

/** Ratings are 0–5; the match bar reads one as a share of the track. */
export function ratingToBarWidth(rating: number | null): number {
  if (rating === null || Number.isNaN(rating)) return 0;
  return Math.max(0, Math.min(100, (rating / 5) * 100));
}

/**
 * Secondary line for a live result — real catalog signal only. The vendor is
 * skipped when it just restates the product name (Odoo / Odoo S.A.).
 */
export function resultNote(product: CardProduct): string {
  if (product.product_description) return product.product_description;

  const parts: string[] = [];
  if (product.vendor_name && !restatesName(product.vendor_name, product.product_name)) {
    parts.push(product.vendor_name);
  }
  if (product.free_trial_available) parts.push("Free trial");
  else if (product.free_plan_available) parts.push("Free plan");
  if (product.reviews) parts.push(`${product.reviews.toLocaleString()} reviews`);

  return parts.join(" · ") || "Vetted implementers available";
}

function restatesName(vendor: string, product: string) {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const a = normalize(vendor);
  const b = normalize(product);
  return a === b || a.startsWith(b) || b.startsWith(a);
}

/**
 * A bare printable keystroke typed while the console is hovered should land in
 * the search field, so "hover, then type" works without the card grabbing focus
 * off the page (which would hijack space/arrow scrolling).
 */
export function isTypeThroughKey(
  key: string,
  modifiers: { ctrlKey: boolean; metaKey: boolean; altKey: boolean },
): boolean {
  if (modifiers.ctrlKey || modifiers.metaKey || modifiers.altKey) return false;
  return key.length === 1 && key !== " ";
}

export function MatchConsole() {
  const [live, setLive] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [qIndex, setQIndex] = useState(0);
  /** Reel text is stored with the query it belongs to, so switching queries
   *  clears the line by derivation rather than by a setState in the effect. */
  const [reel, setReel] = useState({ index: 0, text: "" });

  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hoveredRef = useRef(false);

  const trimmed = query.trim();
  const hasQuery = trimmed.length >= MIN_QUERY_LENGTH;
  const typed = reel.index === qIndex ? reel.text : "";

  // ── Demo reel — runs only while idle ───────────────────────────────────────
  useEffect(() => {
    if (live) return;
    const full = QUERIES[qIndex];
    let i = 0;
    const type = setInterval(() => {
      i = Math.min(i + TYPE_CHUNK, full.length);
      setReel({ index: qIndex, text: full.slice(0, i) });
      if (i >= full.length) clearInterval(type);
    }, TYPE_STEP_MS);

    // The rows have finished their staggered entrance by ~1.4s; hold the result
    // on screen long enough to read it before the next query starts.
    const advance = setTimeout(() => setQIndex((v) => (v + 1) % QUERIES.length), 5600);

    return () => {
      clearInterval(type);
      clearTimeout(advance);
    };
  }, [qIndex, live]);

  // ── Debounce keystrokes before they reach the catalog ──────────────────────
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(trimmed), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const activate = useCallback(() => setLive(true), []);

  /** Empties the field but keeps the console live — the visitor is still here. */
  const clearQuery = useCallback(() => {
    setQuery("");
    inputRef.current?.focus();
  }, []);

  /** Hands the card back to the idle demo reel. */
  const exitLive = useCallback(() => {
    setQuery("");
    setLive(false);
    inputRef.current?.blur();
  }, []);

  const handlePointerLeave = useCallback(() => {
    hoveredRef.current = false;
  }, []);

  /** A quick intent both activates the console and runs the search. */
  const pickIntent = useCallback((next: string) => {
    setLive(true);
    setQuery(next);
    inputRef.current?.focus();
  }, []);

  /**
   * Rewinding to the demo is driven by where the pointer actually is, not by a
   * pointerleave event: activating swaps the card's children, and React can
   * swallow the synthetic leave that follows. Only armed while the console is
   * live and empty — once something is typed, the visitor keeps their results.
   */
  useEffect(() => {
    if (!live || query) return;

    const onPointerMove = (event: PointerEvent) => {
      const card = cardRef.current;
      if (!card) return;

      const rect = card.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;

      hoveredRef.current = inside;
      if (inside) return;
      if (card.contains(document.activeElement)) return;
      setLive(false);
    };

    document.addEventListener("pointermove", onPointerMove);
    return () => document.removeEventListener("pointermove", onPointerMove);
  }, [live, query]);

  // Type-through: keystrokes while hovered flow into the field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!hoveredRef.current) return;
      if (document.activeElement === inputRef.current) return;
      if (!isTypeThroughKey(event.key, event)) return;
      event.preventDefault();
      setLive(true);
      setQuery((prev) => prev + event.key);
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    exitLive();
  };

  const showLiveFooter = live && hasQuery;

  return (
    <div
      ref={cardRef}
      onPointerEnter={() => {
        hoveredRef.current = true;
        activate();
      }}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={activate}
      data-live={live}
      className="glass-card relative overflow-hidden rounded-2xl transition-[box-shadow,border-color] duration-500 data-[live=true]:border-[color-mix(in_oklab,var(--cobalt)_38%,var(--line))] data-[live=true]:shadow-[0_34px_80px_-40px_color-mix(in_oklab,var(--cobalt)_60%,transparent)]"
    >
      {/* scan beam — idle only */}
      {!live && (
        <div
          aria-hidden
          className="scan pointer-events-none absolute inset-x-0 top-0 h-24 bg-[linear-gradient(to_bottom,transparent,color-mix(in_oklab,var(--cobalt)_10%,transparent),transparent)]"
        />
      )}

      {/* ── Title bar ─────────────────────────────────────────────────────── */}
      <div className="flex h-12 items-center gap-2.5 border-b border-border px-4">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full bg-cobalt ${live ? "" : "pulse-dot"}`} />
        <span className="font-display text-[0.9375rem] font-semibold tracking-[-0.01em] text-ink">
          Match Engine
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-white/70 px-2.5 py-1">
          <span className="h-1 w-1 rounded-full bg-success-500" />
          <span className={MICRO}>{live ? "Searching" : "Live"}</span>
        </span>
      </div>

      {/*
        ── Search + quick intents ──────────────────────────────────────────
        The console is a full-width panel now, so on a wide screen the intents
        sit beside the field instead of taking a second near-empty row. Both
        keep their 3rem slot, so the card's height is the same in either
        arrangement.
      */}
      <div className="flex flex-col px-4 pt-4 lg:flex-row lg:items-center lg:gap-3">
        <div
          onClick={() => inputRef.current?.focus()}
          className="flex h-12 flex-1 cursor-text items-center gap-3 rounded-xl border border-border bg-white px-3.5 transition-colors duration-300 focus-within:border-[color-mix(in_oklab,var(--cobalt)_45%,var(--line))]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-cobalt" fill="none" aria-hidden>
            <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>

          {live ? (
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search real software — try “CRM” or “payroll”"
              aria-label="Search software products"
              className="w-full min-w-0 bg-transparent text-[0.875rem] text-ink outline-none placeholder:text-ink-soft/60"
            />
          ) : (
            <p className="truncate text-[0.875rem] text-ink">
              {typed}
              <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-cobalt align-middle" />
            </p>
          )}

          {live && query.length > 0 && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                clearQuery();
              }}
              aria-label="Clear search"
              className="shrink-0 rounded-md px-1 text-ink-soft transition-colors hover:text-ink"
            >
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" aria-hidden>
                <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        {/* Quick intents — constant height in every state. */}
        <div className="flex h-12 shrink-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {INTENTS.map((intent) => (
            <button
              key={intent.label}
              type="button"
              onClick={() => pickIntent(intent.query)}
              className="shrink-0 rounded-full border border-border bg-white/70 px-3 py-1.5 text-[0.75rem] font-medium text-ink-soft transition-colors duration-300 hover:border-[color-mix(in_oklab,var(--cobalt)_45%,var(--line))] hover:bg-cobalt-soft/60 hover:text-cobalt-deep"
            >
              {intent.label}
            </button>
          ))}
        </div>
      </div>

      {live ? (
        hasQuery ? (
          <LiveResults
            query={debouncedQuery.length >= MIN_QUERY_LENGTH ? debouncedQuery : trimmed}
          />
        ) : (
          <Suggestions
            onPick={(suggestion) => {
              setQuery(suggestion);
              inputRef.current?.focus();
            }}
          />
        )
      ) : (
        <ul key={qIndex} className={`${BODY_GRID} ${BODY_MIN_H}`}>
          {MATCHES.map((m, i) => (
            <li
              key={`${m.name}-${i}`}
              className={`${ROW_H} flex flex-col justify-center rounded-xl border border-border bg-white/70 px-3.5`}
              style={{
                animation: "fade-in 0.55s cubic-bezier(0.22,1,0.36,1) both",
                animationDelay: `${ROW_DELAY_MS + i * ROW_STAGGER_MS}ms`,
              }}
            >
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cobalt-soft font-display text-[0.85rem] font-semibold text-cobalt-deep">
                  {m.name[0]}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[0.875rem] font-semibold text-ink">{m.name}</p>
                  <p className="mt-0.5 truncate text-[0.75rem] text-ink-soft">{m.tag}</p>
                </div>
                <div className="ml-auto shrink-0 text-right">
                  <p className="font-display text-[1.125rem] font-semibold tabular-nums leading-none text-cobalt-deep">
                    {m.fit}
                    <span className="text-[0.75rem] font-medium">%</span>
                  </p>
                  <p className={`${MICRO} mt-1 !text-[0.625rem]`}>fit</p>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-deep">
                <div
                  className="h-full origin-left rounded-full bg-[linear-gradient(90deg,var(--cobalt-deep),var(--cobalt))]"
                  style={{
                    width: `${m.fit}%`,
                    animation: "bar-fill 0.9s cubic-bezier(0.22,1,0.36,1) both",
                    animationDelay: `${ROW_DELAY_MS + i * ROW_STAGGER_MS + 120}ms`,
                  }}
                />
              </div>
              <p className="mt-2 truncate text-[0.75rem] text-ink-soft">{m.note}</p>
            </li>
          ))}
        </ul>
      )}

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <div className="flex h-14 items-center justify-between gap-3 border-t border-border px-4">
        {showLiveFooter ? (
          <>
            <span className={MICRO}>Top rated matches</span>
            <Link
              href={`/products?search=${encodeURIComponent(trimmed)}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-3 py-2 text-[0.8125rem] font-semibold text-white transition-colors duration-300 hover:bg-cobalt-deep"
            >
              View all
              <span aria-hidden>→</span>
            </Link>
          </>
        ) : (
          <>
            <div className="min-w-0">
              <p className="truncate text-[0.8125rem] font-medium text-ink">
                Vetted experts attached
              </p>
              <p className={`${MICRO} mt-0.5`}>Matched to every result</p>
            </div>
            <div className="flex shrink-0 -space-x-2">
              {["A", "M", "R", "K"].map((c) => (
                <span
                  key={c}
                  className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-ink font-display text-[0.65rem] font-semibold text-paper"
                >
                  {c}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Empty live state ─────────────────────────────────────────────────────────

function Suggestions({ onPick }: { onPick: (suggestion: string) => void }) {
  return (
    <div className={`flex flex-col justify-center gap-2.5 p-4 ${BODY_MIN_H}`}>
      <p className={MICRO}>Start typing — or try one</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {QUERIES.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onPick(suggestion)}
            className="flex items-center gap-3 rounded-xl border border-border bg-white/70 px-3.5 py-3 text-left text-[0.8125rem] text-ink-soft transition-colors duration-300 hover:border-[color-mix(in_oklab,var(--cobalt)_40%,var(--line))] hover:bg-white hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-cobalt" fill="none" aria-hidden>
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="min-w-0 flex-1 truncate">{suggestion}</span>
            <span aria-hidden className="shrink-0 text-ink-soft/50">→</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Live result list ─────────────────────────────────────────────────────────

/**
 * Mounted only once there is a real query, so an idle hero never calls the
 * catalog. Top-rated ordering keeps the match bars descending like the reel.
 */
function LiveResults({ query }: { query: string }) {
  const { products, loading, error } = useProductList({
    search: query,
    sort: "rating",
    limit: LIVE_RESULT_COUNT,
  });

  if (loading && products.length === 0) {
    return (
      <ul className={`${BODY_GRID} ${BODY_MIN_H}`}>
        {[0, 1, 2].map((i) => (
          <li
            key={i}
            className="h-32 animate-pulse rounded-xl border border-border bg-white/50"
            style={{ animationDelay: `${i * 90}ms` }}
          />
        ))}
      </ul>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col justify-center p-4 ${BODY_MIN_H}`}>
        <p className="rounded-xl border border-border bg-white/70 p-3.5 text-[0.8125rem] text-ink-soft">
          Search is unavailable right now. Try again in a moment.
        </p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className={`flex flex-col justify-center p-4 ${BODY_MIN_H}`}>
        <p className="rounded-xl border border-border bg-white/70 p-3.5 text-[0.8125rem] text-ink-soft">
          No products match “{query}”. Try a broader term — or{" "}
          <Link href="/experts" className="text-cobalt-deep underline underline-offset-2">
            ask a vetted expert
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <ul
      key={query}
      className={`${BODY_GRID} ${BODY_MIN_H}`}
      style={{ opacity: loading ? 0.55 : 1, transition: "opacity .2s" }}
    >
      {products.slice(0, LIVE_RESULT_COUNT).map((product, i) => (
        <li key={product.product_id}>
          <Link
            href={getProductDetailHref(product.product_id)}
            className={`${ROW_H} flex flex-col justify-center rounded-xl border border-border bg-white/70 px-3.5 transition-colors duration-300 hover:border-[color-mix(in_oklab,var(--cobalt)_45%,var(--line))] hover:bg-white`}
            style={{
              animation: "fade-in 0.5s cubic-bezier(0.22,1,0.36,1) both",
              animationDelay: `${i * 70}ms`,
            }}
          >
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-cobalt-soft font-display text-[0.85rem] font-semibold text-cobalt-deep">
                {product.product_logo ? (
                  <CatalogImage
                    src={product.product_logo}
                    alt=""
                    className="h-full w-full object-contain p-1"
                    fallback={<span>{product.product_name.charAt(0)}</span>}
                  />
                ) : (
                  <span>{product.product_name.charAt(0)}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[0.875rem] font-semibold text-ink">
                  {product.product_name}
                </p>
                <p className="mt-0.5 truncate text-[0.75rem] text-ink-soft">
                  {product.primary_category ?? "Software"}
                </p>
              </div>
              <div className="ml-auto shrink-0 text-right">
                <p className="font-display text-[1.125rem] font-semibold tabular-nums leading-none text-cobalt-deep">
                  {product.rating !== null ? product.rating.toFixed(1) : "—"}
                </p>
                <p className={`${MICRO} mt-1 !text-[0.625rem]`}>
                  {product.rating !== null ? "rating" : "new"}
                </p>
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-deep">
              <div
                className="h-full origin-left rounded-full bg-[linear-gradient(90deg,var(--cobalt-deep),var(--cobalt))]"
                style={{
                  width: `${ratingToBarWidth(product.rating)}%`,
                  animation: "bar-fill 0.9s cubic-bezier(0.22,1,0.36,1) both",
                  animationDelay: `${i * 70 + 120}ms`,
                }}
              />
            </div>
            <p className="mt-2 truncate text-[0.75rem] text-ink-soft">{resultNote(product)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
