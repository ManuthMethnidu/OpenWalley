"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LandingHero } from "@/components/LandingHero";
import { importAccounts, parseImportedRecords } from "@/lib/import-records";
import {
  DRAFT_STORE_KEY,
  isNativeCapacitor,
  isSyncAvailable,
  loadPreferences,
  loadProfile,
  localIsoDateTime,
  PREFERENCE_KEY,
  PROFILE_KEY,
  PROFILE_PENDING_KEY,
  readLedger,
  savePreferences,
  SETUP_COMPLETE_KEY,
  SYNC_EMAIL_KEY,
} from "@/lib/storage";
import type { LedgerRecord } from "@/lib/types";

type Step = "landing" | "tour" | "welcome" | "profile" | "history" | "balances" | "ready";

const SLIDES = [
  {
    title: "Your finances in one place",
    copy: "Track cash, bank balances, and everyday spending in an open-source ledger that works offline.",
    art: (
      <svg className="tour-art" viewBox="0 0 320 240" fill="none" aria-hidden="true">
        <rect x="71" y="40" width="178" height="160" rx="16" className="card" />
        <path className="fine-rule" d="M160 40v160M71 120h178" />
        <g className="engrave">
          <rect x="92" y="65" width="47" height="30" rx="4" />
          <path d="M93 74h45m-39 13h12" />
          <path d="m181 76 23-13 23 13zm4 20h38m-33-15v10m14-10v10m14-10v10" />
          <rect x="91" y="146" width="48" height="29" rx="4" />
          <circle cx="115" cy="160" r="6" />
          <ellipse cx="204" cy="152" rx="18" ry="7" />
          <path d="M186 152v16c0 9 36 9 36 0v-16m-36 8c0 9 36 9 36 0" />
        </g>
      </svg>
    ),
  },
  {
    title: "Bring your accounts together",
    copy: "Start with cash. Add a bank account if you use one.",
    art: (
      <svg className="tour-art" viewBox="0 0 320 240" fill="none" aria-hidden="true">
        <ellipse className="shadow" cx="160" cy="187" rx="95" ry="9" />
        <g className="art-enter">
          <path className="card" d="m59 98 62-35 61 35zM65 154h112v10H65z" />
          <path className="engrave heavy" d="M78 108v37m28-37v37m28-37v37m28-37v37" />
        </g>
        <g className="art-follow">
          <rect className="cover" x="156" y="115" width="92" height="62" rx="8" />
          <path className="slot" d="M166 134h72m-72 27h27" />
          <circle cx="228" cy="159" r="6" className="clasp" />
        </g>
      </svg>
    ),
  },
  {
    title: "Track your spending",
    copy: "Record an expense and see how much of your spending goes to each category.",
    art: (
      <svg className="tour-art" viewBox="0 0 320 240" fill="none" aria-hidden="true">
        <rect className="card" x="65" y="58" width="190" height="124" rx="8" />
        <g className="bar-grow">
          <path className="engrave heavy" d="M85 88h121" />
        </g>
        <g className="bar-grow second">
          <path className="engrave heavy" d="M85 120h78" />
        </g>
        <g className="bar-grow third">
          <path className="engrave heavy" d="M85 152h43" />
        </g>
        <path className="fine-rule" d="M84 102h151m-151 32h151" />
      </svg>
    ),
  },
  {
    title: "Save toward a goal",
    copy: "Give your goal a target and see how much you still need to set aside.",
    art: (
      <svg className="tour-art" viewBox="0 0 320 240" fill="none" aria-hidden="true">
        <path className="fine-rule" d="M60 179h200" />
        <g className="step-rise">
          <path className="card" d="M74 177v-31h34v31z" />
        </g>
        <g className="step-rise second">
          <path className="card" d="M123 177v-64h34v64z" />
        </g>
        <g className="step-rise third">
          <path className="cover" d="M172 177V88h35v89z" />
          <path className="engrave" d="M206 87V49l35 6-35 14" />
        </g>
      </svg>
    ),
  },
  {
    title: "Budget your money",
    copy: "Set a spending limit for the month and check what’s left as you go.",
    art: (
      <svg className="tour-art" viewBox="0 0 320 240" fill="none" aria-hidden="true">
        <circle cx="160" cy="121" r="61" stroke="var(--surface)" strokeWidth="23" />
        <g transform="rotate(-90 160 121)">
          <circle className="ring-reveal" cx="160" cy="121" r="61" pathLength={100} stroke="var(--ink)" strokeWidth="23" strokeDasharray="58 42" />
        </g>
        <g className="art-follow">
          <ellipse className="card" cx="204" cy="159" rx="28" ry="10" />
          <path className="card" d="M176 159v16c0 13 56 13 56 0v-16c0 13-56 13-56 0Z" />
          <path className="fine-rule" d="M176 167c0 13 56 13 56 0" />
        </g>
      </svg>
    ),
  },
  {
    title: "Plan what comes next",
    copy: "Keep upcoming payments together and review them alongside your daily records.",
    art: (
      <svg className="tour-art" viewBox="0 0 320 240" fill="none" aria-hidden="true">
        <rect className="card" x="100" y="46" width="122" height="148" rx="7" />
        <rect className="cover" x="133" y="39" width="56" height="16" rx="5" />
        <path className="fine-rule" d="M146 90h53m-53 34h53m-53 34h53" />
        <path className="tick" pathLength={1} d="m114 87 6 6 11-13" />
        <path className="tick second" pathLength={1} d="m114 121 6 6 11-13" />
        <path className="tick third" pathLength={1} d="m114 155 6 6 11-13" />
      </svg>
    ),
  },
];

const FALLBACK_CURRENCIES = ["LKR", "USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "SGD", "AED"];

export default function OnboardingPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<Step>("landing");
  const [hasExistingLedger, setHasExistingLedger] = useState(false);
  const [slide, setSlide] = useState(0);
  const [replay, setReplay] = useState(false);
  const [syncOk, setSyncOk] = useState(false);
  const [currencyLocked, setCurrencyLocked] = useState(false);

  // Brand intro state matching design/brand-intro.js
  const [introActive, setIntroActive] = useState(false);
  const curtainRef = useRef<HTMLDivElement>(null);
  const symbolRef = useRef<SVGSVGElement>(null);
  const leafRef = useRef<SVGPathElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const introDoneRef = useRef(false);
  const animsRef = useRef<Animation[]>([]);

  // Form & import state
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("LKR");
  const [age, setAge] = useState("");
  const [imported, setImported] = useState<LedgerRecord[]>([]);
  const [importSummary, setImportSummary] = useState("");
  const [importDate, setImportDate] = useState("");
  const [useBank, setUseBank] = useState(false);
  const [cash, setCash] = useState("");
  const [bank, setBank] = useState("");
  const [notice, setNotice] = useState("");
  const [readyName, setReadyName] = useState("");

  const snapshotRef = useRef<string | null>(null);
  const prevRowsRef = useRef<LedgerRecord[]>([]);
  const readVersionRef = useRef(0);
  const touchStartRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const currencies = useMemo(() => {
    try {
      if (typeof Intl !== "undefined" && typeof (Intl as any).supportedValuesOf === "function") {
        const list = (Intl as any).supportedValuesOf("currency") as string[];
        if (list.length) return [...new Set(["LKR", "USD", "EUR", "GBP", ...list])];
      }
    } catch {}
    return FALLBACK_CURRENCIES;
  }, []);

  const finishIntro = useCallback(() => {
    if (introDoneRef.current) return;
    introDoneRef.current = true;
    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];
    setIntroActive(false);
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      const params = new URLSearchParams(location.search);
      const tourParam = params.get("tour");
      const requested = Number(tourParam);
      const isReplay = Number.isInteger(requested) && requested >= 1 && requested <= 7;
      const setupProfile = params.get("setup") === "profile";
      const prefs = loadPreferences();
      setCurrency(prefs.currency || "LKR");
      setCurrencyLocked(Boolean(localStorage.getItem(PREFERENCE_KEY) && localStorage.getItem(SYNC_EMAIL_KEY)));
      setSyncOk(isSyncAvailable());
      setReplay(isReplay);

      const existing =
        localStorage.getItem(SETUP_COMPLETE_KEY) ||
        localStorage.getItem(DRAFT_STORE_KEY) ||
        localStorage.getItem(SYNC_EMAIL_KEY);
      const hasLedger = Boolean(loadProfile() || existing);
      setHasExistingLedger(hasLedger);

      if (setupProfile || (!isReplay && !loadProfile() && localStorage.getItem(PROFILE_PENDING_KEY))) {
        if (loadProfile()) {
          location.replace("/home.html");
          return;
        }
        snapshotRef.current = localStorage.getItem(DRAFT_STORE_KEY);
        prevRowsRef.current = snapshotRef.current ? readLedger() : [];
        setStep("profile");
        setReady(true);
        return;
      }

      if (requested === 7) {
        setStep("welcome");
        setReady(true);
        return;
      }

      if (isReplay) {
        setSlide(Math.max(0, Math.min(SLIDES.length - 1, requested - 1)));
        setStep("tour");
        const shouldPlayIntro =
          tourParam === "1" &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches &&
          typeof Element !== "undefined" &&
          typeof Element.prototype.animate === "function";
        if (shouldPlayIntro) setIntroActive(true);
        setReady(true);
        return;
      }

      // Inside native APK/IPA, never show the public web marketing landing page.
      // Returning users jump straight to /home.html (replacing `/` so Back exits cleanly);
      // brand-new users start directly in the 6-slide onboarding tour.
      if (isNativeCapacitor()) {
        if (hasLedger) {
          location.replace("/home.html");
          return;
        }
        setSlide(0);
        setStep("tour");
        if (
          !matchMedia("(prefers-reduced-motion: reduce)").matches &&
          typeof Element !== "undefined" &&
          typeof Element.prototype.animate === "function"
        ) {
          setIntroActive(true);
        }
        setReady(true);
        return;
      }

      // Concept 4: Render the public Hero Landing page on web `/` by default.
      setStep("landing");
      setReady(true);
    };
    syncRoute();
    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, [router]);

  // Run the exact 2850ms Web Animations API brand intro matching design/brand-intro.js
  useEffect(() => {
    if (!introActive || !ready) return;
    const curtain = curtainRef.current;
    const nameEl = nameRef.current;
    const symbolEl = symbolRef.current;
    const leafEl = leafRef.current;
    if (!curtain || !nameEl || !symbolEl || !leafEl) {
      finishIntro();
      return;
    }

    const duration = 2850;
    const ease = "cubic-bezier(.32, 0, .18, 1)";
    const initialWidth = document.documentElement.clientWidth;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    const onResize = () => {
      if (document.documentElement.clientWidth !== initialWidth) finishIntro();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finishIntro();
    };
    const onReduced = () => finishIntro();

    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pagehide", finishIntro);
    reduced.addEventListener("change", onReduced);
    const fallbackTimer = window.setTimeout(finishIntro, duration + 600);

    const pos = (el: Element, x: number, y: number, scale: number) => {
      const box = el.getBoundingClientRect();
      const dx = x - box.left - box.width / 2;
      const dy = y - box.top - box.height / 2;
      return `translate(${dx}px,${dy}px) scale(${scale})`;
    };

    let alive = true;
    (async () => {
      try {
        await Promise.race([
          document.fonts?.load?.("650 28px Bricolage") ?? Promise.resolve(),
          new Promise((r) => setTimeout(r, 300)),
        ]);
        if (!alive || introDoneRef.current || reduced.matches) {
          finishIntro();
          return;
        }
        const x = document.documentElement.clientWidth / 2;
        const y = (window.visualViewport?.height || window.innerHeight) / 2;
        const scale = Math.min(2.35, (x * 1.56) / Math.max(1, nameEl.offsetWidth));
        const nameCenter = pos(nameEl, x, y, scale);
        const below = pos(nameEl, x, y + 52, scale);
        const logoCenter = pos(symbolEl, x, y - 13, Math.min(86, x * 0.48) / Math.max(1, symbolEl.clientWidth));
        const dock = "translate(0px,0px) scale(1)";
        const ink = getComputedStyle(nameEl).color;
        const white = "#fff";

        const anim = (el: Element, frames: Keyframe[]) => {
          const a = el.animate(frames, { duration, fill: "both" });
          animsRef.current.push(a);
          return a;
        };

        anim(nameEl, [
          { offset: 0, transform: pos(nameEl, x - 32, y, scale), opacity: 0, filter: "blur(9px)", color: white },
          { offset: 0.055, transform: pos(nameEl, x - 32, y, scale), opacity: 0, filter: "blur(9px)", color: white, easing: ease },
          { offset: 0.27, transform: nameCenter, opacity: 1, filter: "blur(0px)", color: white },
          { offset: 0.34, transform: nameCenter, opacity: 1, filter: "blur(0px)", color: white, easing: ease },
          { offset: 0.53, transform: below, opacity: 1, filter: "blur(0px)", color: white },
          { offset: 0.68, transform: below, opacity: 1, filter: "blur(0px)", color: white, easing: ease },
          { offset: 1, transform: dock, opacity: 1, filter: "blur(0px)", color: ink },
        ]);
        anim(symbolEl, [
          { offset: 0, transform: logoCenter, opacity: 0, filter: "blur(9px)", color: white },
          { offset: 0.44, transform: logoCenter, opacity: 0, filter: "blur(9px)", color: white, easing: ease },
          { offset: 0.54, transform: logoCenter, opacity: 1, filter: "blur(0px)", color: white },
          { offset: 0.68, transform: logoCenter, opacity: 1, filter: "blur(0px)", color: white, easing: ease },
          { offset: 1, transform: dock, opacity: 1, filter: "blur(0px)", color: ink },
        ]);
        anim(leafEl, [
          { offset: 0, transform: "scaleX(-.86)", opacity: 0.55 },
          { offset: 0.48, transform: "scaleX(-.86)", opacity: 0.55, easing: ease },
          { offset: 0.66, transform: "scaleX(1)", opacity: 1 },
          { offset: 1, transform: "scaleX(1)", opacity: 1 },
        ]);
        const reveal = anim(curtain, [
          { offset: 0, opacity: 1 },
          { offset: 0.68, opacity: 1, easing: ease },
          { offset: 1, opacity: 0 },
        ]);
        await reveal.finished;
      } catch {}
      finally {
        finishIntro();
      }
    })();

    return () => {
      alive = false;
      clearTimeout(fallbackTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", finishIntro);
      reduced.removeEventListener("change", onReduced);
    };
  }, [introActive, ready, finishIntro]);

  useEffect(() => {
    if (!ready || introActive) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [step, slide, ready, introActive]);

  if (!ready) return null;

  if (step === "landing") {
    return (
      <LandingHero
        hasLedger={hasExistingLedger}
        onStartTour={() => {
          setSlide(0);
          setReplay(false);
          introDoneRef.current = false;
          setStep("tour");
          if (
            !matchMedia("(prefers-reduced-motion: reduce)").matches &&
            typeof Element !== "undefined" &&
            typeof Element.prototype.animate === "function"
          ) {
            setIntroActive(true);
          }
        }}
      />
    );
  }

  const beginProfile = () => {
    if (loadProfile()) {
      router.replace("/home");
      return;
    }
    snapshotRef.current = localStorage.getItem(DRAFT_STORE_KEY);
    prevRowsRef.current = snapshotRef.current ? readLedger() : [];
    setNotice("");
    setStep("profile");
  };

  const complete = (entries: LedgerRecord[], bankOn: boolean) => {
    try {
      if (loadProfile()) {
        router.replace("/home");
        return;
      }
      if (snapshotRef.current !== null && snapshotRef.current !== localStorage.getItem(DRAFT_STORE_KEY)) {
        setNotice("Your ledger changed in another tab. Reopen setup to use its latest balance.");
        return;
      }
      const rows = [...entries, ...prevRowsRef.current];
      const trimmedName = name.trim();
      const profile = {
        name: trimmedName,
        age: age.trim() || null,
        bank: bankOn || rows.some((r) => r.account === "Bank" || r.destination === "Bank"),
      };
      const saved = JSON.stringify(rows);
      localStorage.setItem(DRAFT_STORE_KEY, saved);
      try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      } catch (err) {
        if (localStorage.getItem(DRAFT_STORE_KEY) === saved) {
          if (snapshotRef.current === null) localStorage.removeItem(DRAFT_STORE_KEY);
          else localStorage.setItem(DRAFT_STORE_KEY, snapshotRef.current);
        }
        throw err;
      }
      if (!localStorage.getItem(PREFERENCE_KEY)) {
        const accounts = importAccounts(rows, profile.bank ? ["Cash", "Bank"] : ["Cash"]);
        savePreferences({ currency, accounts });
      }
      localStorage.setItem(SETUP_COMPLETE_KEY, "1");
      localStorage.removeItem(PROFILE_PENDING_KEY);
      setReadyName(trimmedName);
      setNotice("");
      setStep("ready");
    } catch {
      setNotice("Could not save setup on this device. Check available browser storage.");
    }
  };

  const handleImportChange = async (file?: File) => {
    const version = ++readVersionRef.current;
    setImported([]);
    setImportSummary("");
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Choose a file smaller than 2 MB.");
      const rows = parseImportedRecords(
        await file.text(),
        file.name.toLowerCase().endsWith(".json"),
        currency,
        useBank ? ["Cash", "Bank"] : ["Cash"],
      );
      if (version !== readVersionRef.current) return;
      setImported(rows);
      setImportSummary(`${rows.length} records ready to add.`);
    } catch (err: any) {
      if (version === readVersionRef.current) setImportSummary(err?.message || "Could not read this file.");
    }
  };

  const current = SLIDES[slide];
  const lastSlide = slide === SLIDES.length - 1;
  const needsImportDate = imported.some((r) => !r.dateTime);

  return (
    <div className={introActive ? "ow-ob-intro-active" : undefined}>
      {introActive && (
        <div ref={curtainRef} className="ow-ob-intro-curtain" aria-hidden="true" onClick={finishIntro} />
      )}

      <header className="ow-ob-header">
        <h1 className="ow-ob-wordmark" id="tour-brand">
          <svg ref={symbolRef} className="ow-ob-brand-symbol" aria-hidden="true" viewBox="0 0 48 48" fill="currentColor">
            <path d="M23 14 38 5v22l-15 9ZM42 13l3-1.5v19L23 42v-3.5L42 28.5Z" />
            <path ref={leafRef} className="ow-ob-brand-leaf" d="M3 9 20 15.5V38L3 31.5Z" />
          </svg>
          <span ref={nameRef} className="ow-ob-brand-name">OpenWalley</span>
        </h1>
      </header>

      <main className={`setup${step === "tour" ? " setup-tour" : ""}`}>
        {step === "tour" && (
          <section id="tour" aria-label="Welcome to OpenWalley" aria-roledescription="carousel">
            <div
              className="tour-stage"
              aria-live="polite"
              aria-atomic="true"
              onTouchStart={(e) => {
                touchStartRef.current = e.touches.length === 1 ? { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY } : null;
              }}
              onTouchCancel={() => {
                touchStartRef.current = null;
              }}
              onTouchEnd={(e) => {
                const start = touchStartRef.current;
                touchStartRef.current = null;
                if (!start) return;
                const touch = e.changedTouches[0];
                const dx = touch.clientX - start.clientX;
                const dy = touch.clientY - start.clientY;
                if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                  setSlide((s) => Math.max(0, Math.min(SLIDES.length - 1, s + (dx < 0 ? 1 : -1))));
                }
              }}
            >
              <article key={`slide-${slide}`} className="tour-slide">
                {current.art}
                <div className="tour-copy">
                  <h2 ref={headingRef} tabIndex={-1}>{current.title}</h2>
                  <p>{current.copy}</p>
                </div>
              </article>
            </div>

            <nav
              className="tour-nav"
              aria-label="Tour slides"
              onKeyDown={(e) => {
                if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                e.preventDefault();
                const next = Math.max(0, Math.min(SLIDES.length - 1, slide + (e.key === "ArrowLeft" ? -1 : 1)));
                setSlide(next);
                dotRefs.current[next]?.focus();
              }}
            >
              <div id="tour-dots">
                {SLIDES.map((s, i) => (
                  <button
                    key={s.title}
                    ref={(el) => {
                      dotRefs.current[i] = el;
                    }}
                    type="button"
                    aria-label={`Slide ${i + 1} of ${SLIDES.length}, ${s.title}`}
                    aria-current={i === slide ? "step" : undefined}
                    onClick={() => setSlide(i)}
                  />
                ))}
              </div>
              <div className="tour-actions">
                <button
                  type="button"
                  className="ow-ob-secondary"
                  onClick={() => {
                    if (slide > 0) setSlide(slide - 1);
                    else if (replay) router.push("/screens#menu");
                    else {
                      introDoneRef.current = false;
                      setIntroActive(true);
                    }
                  }}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="ow-ob-primary"
                  onClick={() => {
                    if (lastSlide) setStep("welcome");
                    else setSlide(slide + 1);
                  }}
                >
                  {lastSlide ? "Get started" : "Next"}
                </button>
              </div>
              {!lastSlide && (
                <button id="start-setup" type="button" onClick={() => setStep("welcome")}>
                  Start now
                </button>
              )}
            </nav>
          </section>
        )}

        {step === "welcome" && (
          <section className="ow-ob-step">
            <button type="button" className="ow-ob-back" onClick={() => { setNotice(""); setStep("tour"); }}>
              ‹ Back
            </button>
            <h2 ref={headingRef} tabIndex={-1}>Start your ledger</h2>
            <p>{syncOk ? "Keep your ledger on this device or create an account to sync between devices." : "Set up your ledger on this device."}</p>
            <button type="button" className="ow-ob-primary" onClick={beginProfile}>
              Continue locally
            </button>
            <Link className="ow-ob-secondary" href="/screens#193">
              Restore encrypted backup
            </Link>
            {syncOk && (
              <Link className="ow-ob-secondary" href="/sync?setup=1">
                Continue with Google
              </Link>
            )}
          </section>
        )}

        {step === "profile" && (
          <form
            className="ow-ob-step"
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = name.trim();
              if (!trimmed || trimmed.length > 32) return;
              setNotice("");
              setStep("history");
            }}
          >
            <button type="button" className="ow-ob-back" onClick={() => { setNotice(""); setStep("welcome"); }}>
              ‹ Back
            </button>
            <h2 ref={headingRef} tabIndex={-1}>About you</h2>
            <p>Your profile stays on this device.</p>
            <label className="ow-ob-field">
              <span>Name (up to 32 characters)</span>
              <input className="ow-input" name="name" maxLength={32} autoComplete="given-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="ow-ob-field">
              <span>Ledger currency</span>
              <select className="ow-select" name="currency" required disabled={currencyLocked} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {currencies.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </label>
            <label className="ow-ob-field">
              <span>Age (optional)</span>
              <input className="ow-input" name="age" type="number" min={1} max={120} step={1} inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} />
            </label>
            <button type="submit" className="ow-ob-primary">Continue</button>
          </form>
        )}

        {step === "history" && (
          <section className="ow-ob-step">
            <button type="button" className="ow-ob-back" onClick={() => { setNotice(""); setStep("profile"); }}>
              ‹ Back
            </button>
            <h2 ref={headingRef} tabIndex={-1}>Bring your records</h2>
            <p>
              {prevRowsRef.current.length
                ? "Your existing records will be kept. You can add records from a file."
                : "Import previous records or start with the cash you have today."}
            </p>
            <label className="ow-ob-field">
              <span>Previous records (.csv or .json)</span>
              <input
                className="ow-input"
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={(e) => void handleImportChange(e.target.files?.[0])}
              />
            </label>
            <p className="ow-ob-note">
              CSV needs a name and signed amount. Optional columns include date, account, category, and destination. JSON accepts an OpenWalley record list.
            </p>
            {needsImportDate && (
              <label className="ow-ob-field">
                <span>Date for undated records</span>
                <input className="ow-input" type="date" value={importDate} onChange={(e) => setImportDate(e.target.value)} />
              </label>
            )}
            {importSummary && <p role="status" className="ow-ob-note">{importSummary}</p>}
            <button
              type="button"
              className="ow-ob-primary"
              disabled={!imported.length}
              onClick={() => {
                if (!imported.length) return;
                if (needsImportDate && !importDate) {
                  setImportSummary("Choose a date for records missing a date.");
                  return;
                }
                complete(
                  imported.map((row) => ({ ...row, dateTime: row.dateTime || importDate })),
                  false,
                );
              }}
            >
              Use these records
            </button>
            <button
              type="button"
              className="ow-ob-secondary"
              onClick={() => {
                if (prevRowsRef.current.length) complete([], useBank);
                else setStep("balances");
              }}
            >
              {prevRowsRef.current.length ? "Use my existing balance" : "Enter opening balance"}
            </button>
          </section>
        )}

        {step === "balances" && (
          <form
            className="ow-ob-step"
            onSubmit={(e) => {
              e.preventDefault();
              const entries: LedgerRecord[] = [];
              const dateTime = localIsoDateTime();
              for (const account of useBank ? ["Cash", "Bank"] : ["Cash"]) {
                const raw = (account === "Cash" ? cash : bank).trim().replace(",", ".") || "0";
                if (!/^-?\d{1,9}(\.\d{1,2})?$/.test(raw) || (account === "Cash" && Number(raw) < 0)) {
                  setNotice(`Enter a valid ${account.toLowerCase()} balance with up to two decimals.`);
                  return;
                }
                const cents = Math.round(Number(raw) * 100);
                if (cents) {
                  entries.push({
                    id: `opening-${account.toLowerCase()}`,
                    title: "Opening balance",
                    account,
                    category: "Opening",
                    cents,
                    dateTime,
                    day: Number(dateTime.slice(8, 10)) || 1,
                    label: "Opening",
                  });
                }
              }
              complete(entries, useBank);
            }}
          >
            <button type="button" className="ow-ob-back" onClick={() => { setNotice(""); setStep("history"); }}>
              ‹ Back
            </button>
            <h2 ref={headingRef} tabIndex={-1}>Opening balance</h2>
            <label className="ow-ob-field">
              <span>Cash</span>
              <span className="ow-ob-amount">
                <input name="Cash" inputMode="decimal" placeholder="0.00" maxLength={12} value={cash} onChange={(e) => setCash(e.target.value)} />
                <small>{currency}</small>
              </span>
            </label>
            <label className="ow-ob-quick-option">
              <input type="checkbox" checked={useBank} onChange={(e) => setUseBank(e.target.checked)} />
              <span>Add a bank account</span>
            </label>
            {useBank && (
              <label className="ow-ob-field">
                <span>Bank</span>
                <span className="ow-ob-amount">
                  <input name="Bank" inputMode="decimal" placeholder="0.00" maxLength={13} value={bank} onChange={(e) => setBank(e.target.value)} />
                  <small>{currency}</small>
                </span>
              </label>
            )}
            <button type="submit" className="ow-ob-primary">Create ledger</button>
          </form>
        )}

        {step === "ready" && (
          <section className="ow-ob-step">
            <h2 ref={headingRef} tabIndex={-1}>Your ledger is ready</h2>
            <p>{readyName}, your ledger is ready on this device.</p>
            <a
              className="ow-ob-primary"
              href="/home.html#add-record"
              onClick={(e) => {
                e.preventDefault();
                try {
                  sessionStorage.setItem("ow-enter-home", "1");
                } catch {}
                location.replace("/home.html#add-record");
              }}
            >
              Add your first record
            </a>
            <a
              className="ow-ob-secondary"
              href="/home.html"
              onClick={(e) => {
                e.preventDefault();
                try {
                  sessionStorage.setItem("ow-enter-home", "1");
                } catch {}
                location.replace("/home.html");
              }}
            >
              Open Home
            </a>
            {syncOk && (
              <Link className="ow-ob-secondary" href="/sync">
                Set up device sync
              </Link>
            )}
          </section>
        )}

        {notice && <p role="status" className="ow-ob-note">{notice}</p>}
      </main>
    </div>
  );
}
