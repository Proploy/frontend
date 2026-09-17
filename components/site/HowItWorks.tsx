'use client'

import { useCallback, useEffect, useRef, useState } from "react";
import { Reveal } from "./Reveal";

const STEPS = [
  {
    n: "01",
    key: "discover",
    title: "Discover",
    lead: "AI curates solutions around your actual needs.",
    body: "Describe the problem in plain language. Proploy reads your stack, team size, sector and constraints, then curates a shortlist scored on fit — not on who paid for placement.",
    bullets: ["Requirements captured in minutes", "Fit scoring against your stack", "No RFP cycle required"],
  },
  {
    n: "02",
    key: "decide",
    title: "Decide",
    lead: "Pre-negotiated enterprise pricing, fully transparent.",
    body: "See real costs before you commit. Proploy's vendor partnerships unlock enterprise terms, and every line — licences, services, renewal uplift — is on the table up front.",
    bullets: ["Pre-negotiated enterprise pricing", "Transparent total cost of ownership", "Direct vendor partnerships"],
  },
  {
    n: "03",
    key: "deploy",
    title: "Deploy",
    lead: "Vetted specialists and managed delivery.",
    body: "Matched with implementation specialists we have vetted, plus project management that owns the plan. Execution is the deliverable — not an optional extra you source later.",
    bullets: ["Vetted implementation specialists", "Project management included", "Guaranteed execution path"],
  },
];

/** Auto-advance cadence while the section is on screen and nobody is touching it. */
const AUTOPLAY_MS = 5200;

/** Past this share of the deck width, releasing a drag commits to the next step. */
const COMMIT_RATIO = 0.18;

/** Drag past either end and the deck pushes back instead of running off. */
const EDGE_RESISTANCE = 0.32;

export function HowItWorks() {
  const [active, setActive] = useState(0);
  /** Live drag offset as a share of the deck width, so the track transform stays
   *  in percentages and never has to read a ref during render. */
  const [dragPct, setDragPct] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  /** Without an IntersectionObserver the deck just plays; nothing in the markup
   *  depends on this, so the lazy initialiser is safe across hydration. */
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");

  const sectionRef = useRef<HTMLElement | null>(null);
  const dragStart = useRef<{ x: number; id: number; width: number } | null>(null);

  const go = useCallback((next: number) => {
    setActive(Math.max(0, Math.min(STEPS.length - 1, next)));
  }, []);

  // ── Only run the deck while it is actually on screen ──────────────────────
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /**
   * The steps used to advance only when the pointer landed on one of three small
   * rail buttons, so most visitors scrolled past without ever seeing Decide or
   * Deploy. The deck now walks itself while it is in view, and any interaction —
   * hover, drag, click, keyboard — hands control straight back.
   */
  useEffect(() => {
    if (!inView || paused || dragging) return;
    if (typeof window !== "undefined"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = setInterval(
      () => setActive((v) => (v + 1) % STEPS.length),
      AUTOPLAY_MS,
    );
    return () => clearInterval(timer);
  }, [inView, paused, dragging]);

  // ── Drag / swipe ──────────────────────────────────────────────────────────
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragStart.current = {
      x: event.clientX,
      id: event.pointerId,
      width: event.currentTarget.offsetWidth || 1,
    };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start || start.id !== event.pointerId) return;

    let dx = event.clientX - start.x;
    const atStart = active === 0 && dx > 0;
    const atEnd = active === STEPS.length - 1 && dx < 0;
    if (atStart || atEnd) dx *= EDGE_RESISTANCE;
    setDragPct((dx / start.width) * 100);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start || start.id !== event.pointerId) return;

    // Commit past a fifth of the deck, but never demand more than a short flick.
    const thresholdPct = Math.max(COMMIT_RATIO, 56 / start.width) * 100;
    if (dragPct <= -thresholdPct) go(active + 1);
    else if (dragPct >= thresholdPct) go(active - 1);

    dragStart.current = null;
    setDragPct(0);
    setDragging(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(active + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(active - 1);
    }
  };

  return (
    <section
      id="how"
      ref={sectionRef}
      className="relative py-24 lg:py-32"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <div aria-hidden className="blueprint pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(90%_60%_at_50%_50%,black,transparent)]" />
      <div className="relative mx-auto max-w-[1240px] px-6 lg:px-10">
        <Reveal>
          <span className="label">How Proploy works</span>
          <h2 className="display mt-5 max-w-[16ch] text-[clamp(2rem,4.2vw,3.25rem)] text-ink">
            Three moves from problem to production.
          </h2>
        </Reveal>

        <Reveal delay={80}>
          <div className="mt-14 grid gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
            {/* rail */}
            <ol className="relative">
              <span
                aria-hidden
                className="absolute left-[27px] top-4 bottom-4 w-px bg-border"
              />
              <span
                aria-hidden
                className="absolute left-[27px] w-px bg-cobalt transition-all duration-500 ease-out"
                style={{ top: `${8 + active * 86}px`, height: "70px" }}
              />
              {STEPS.map((s, i) => {
                const on = i === active;
                return (
                  <li key={s.key} className="relative">
                    <button
                      onMouseEnter={() => setActive(i)}
                      onFocus={() => setActive(i)}
                      onClick={() => setActive(i)}
                      aria-current={on}
                      className="group flex w-full items-center gap-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt"
                    >
                      <span
                        className={`grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full border font-mono text-[0.75rem] transition-all duration-500 ${
                          on
                            ? "border-cobalt bg-cobalt text-white shadow-[0_16px_34px_-18px_var(--cobalt)]"
                            : "border-border bg-paper text-ink-soft group-hover:border-cobalt/50"
                        }`}
                      >
                        {s.n}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`display block text-[1.6rem] transition-colors duration-300 ${
                            on ? "text-ink" : "text-ink-soft/55"
                          }`}
                        >
                          {s.title}
                        </span>
                        <span className="mt-1 block truncate text-[0.85rem] text-ink-soft">
                          {s.lead}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* deck — drag or swipe through all three steps */}
            <div className="min-w-0">
              <div
                role="group"
                tabIndex={0}
                aria-roledescription="carousel"
                aria-label="How Proploy works — drag or use the arrow keys to move between steps"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onKeyDown={onKeyDown}
                data-dragging={dragging}
                className="relative overflow-hidden rounded-2xl touch-pan-y select-none cursor-grab data-[dragging=true]:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt"
              >
                <div
                  className={`flex ${dragging ? "" : "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"}`}
                  style={{ transform: `translate3d(${-active * 100 + dragPct}%, 0, 0)` }}
                >
                  {STEPS.map((step, i) => (
                    <article
                      key={step.key}
                      aria-hidden={i !== active}
                      className="glass-card relative w-full shrink-0 overflow-hidden rounded-2xl p-8 lg:p-10"
                    >
                      <div
                        aria-hidden
                        className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--cobalt)_22%,transparent),transparent_70%)] blur-xl"
                      />
                      <div className="relative">
                        <span className="label">Step {step.n}</span>
                        <h3 className="display mt-4 text-[2rem] text-ink">{step.title}</h3>
                        <p className="mt-4 text-[1rem] leading-relaxed text-ink-soft">{step.body}</p>
                        <ul className="mt-8 space-y-3">
                          {step.bullets.map((b) => (
                            <li key={b} className="flex items-center gap-3">
                              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-cobalt-soft">
                                <svg viewBox="0 0 14 14" className="h-3 w-3 text-cobalt-deep" fill="none" aria-hidden>
                                  <path d="m3 7.4 2.6 2.6L11 4.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </span>
                              <span className="text-[0.9rem] text-ink">{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              {/* progress + drag affordance */}
              <div className="mt-5 flex items-center gap-4">
                <div className="flex items-center gap-2">
                  {STEPS.map((step, i) => (
                    <button
                      key={step.key}
                      type="button"
                      onClick={() => go(i)}
                      aria-label={`Show step ${step.n} — ${step.title}`}
                      aria-current={i === active}
                      className={`h-1.5 rounded-full transition-all duration-500 ${
                        i === active ? "w-8 bg-cobalt" : "w-3 bg-border hover:bg-cobalt/40"
                      }`}
                    />
                  ))}
                </div>
                <span className="label inline-flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden>
                    <path d="M9 7 5 12l4 5M15 7l4 5-4 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Drag to explore
                </span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
