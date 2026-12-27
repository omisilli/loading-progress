"use client";

import { useState, useSyncExternalStore, type KeyboardEvent } from "react";

/*
 * Demo only — the box at the top left: how long the made-up server takes, from
 * 0s to 5s, and the line at the top timed for it. Not part of the page: on a
 * site, leave out this file and ../demo.css, and fetch your own data.
 *
 * The same file in every in-practice example, and one choice for all of them,
 * kept in localStorage; letting go of the slider loads the page again, to show
 * the first load with it.
 *
 * The line's timing must be there before the first paint, as it runs from it —
 * so a script in <head>:
 *
 *   // app/layout.tsx
 *   <html lang="en" suppressHydrationWarning>
 *       <head>
 *           <script dangerouslySetInnerHTML={{ __html: demoBarScript }} />
 *       </head>
 */
const WAIT_KEY = "pg-demo-wait";
/* "1" while the box is folded to its first line, "0" while it is open. */
const FOLD_KEY = "pg-demo-wait-folded";
const DEFAULT_WAIT = 1000;
/* Stops only. "pg": our own sites — pages in about 0.2s. */
const STOPS = [
    { ms: 0, name: "0s" },
    { ms: 200, name: "pg" },
    { ms: 500, name: "0.5s" },
    { ms: 1000, name: "1s" },
    { ms: 2500, name: "2.5s" },
    { ms: 5000, name: "5s" },
];

/* The line for a wait of `ms`: 200ms delay, so fast pages never show it; to
   90% in about 1.2 × the wait (at least 2s), so it is near 90% when the
   page is ready, not standing there; a gentle start for long waits.
   Self-contained: also written into demoBarScript as text. */
function demoTiming(ms: number): { delay: number; duration: number; easing: string | null } {
    return {
        delay: 200,
        duration: Math.max(2000, Math.round((ms * 1.2) / 500) * 500),
        easing: ms >= 4000 ? "cubic-bezier(0.3, 0.4, 0.4, 1)" : null,
    };
}

export const demoBarScript = `(() => {
    const timing = ${demoTiming.toString()};
    let ms = ${DEFAULT_WAIT};
    try {
        const saved = localStorage.getItem("${WAIT_KEY}");
        if (saved !== null && ${JSON.stringify(STOPS.map((s) => s.ms))}.includes(Number(saved))) ms = Number(saved);
    } catch {}
    const t = timing(ms);
    const root = document.documentElement.style;
    root.setProperty("--demo-bar-delay", t.delay + "ms");
    root.setProperty("--demo-bar-duration", t.duration + "ms");
    if (t.easing) root.setProperty("--demo-bar-easing", t.easing);
    document.documentElement.setAttribute("data-demo-bar", "");
})();`;

/* The chosen wait, in ms: the page's made-up fetch takes this long. */
export function readWait(): number {
    try {
        const saved = localStorage.getItem(WAIT_KEY);
        if (saved !== null && STOPS.some((s) => s.ms === Number(saved))) return Number(saved);
    } catch {
        // No storage: the default.
    }
    return DEFAULT_WAIT;
}

/* The wait — null on the server, which cannot read localStorage: the box
   is drawn only once it is known, so it never shows a wrong one. */
function useDemoWait(): number | null {
    return useSyncExternalStore(
        () => () => {},
        readWait,
        () => null,
    );
}

/* Not chosen yet: open where the screen is wide, folded where it is not. */
function readFolded(): boolean {
    try {
        const saved = localStorage.getItem(FOLD_KEY);
        if (saved === "0" || saved === "1") return saved === "1";
    } catch {
        // No storage: the default.
    }
    return !matchMedia("(min-width: 80rem)").matches;
}

const seconds = (ms: number) => `${Number((ms / 1000).toFixed(2))}s`;

export function DemoWait() {
    const wait = useDemoWait();
    const [held, setHeld] = useState<number | null>(null);
    const [pressed, setPressed] = useState<boolean | null>(null);
    if (wait === null) return null;

    const folded = pressed ?? readFolded();
    const fold = () => {
        setPressed(!folded);
        try {
            localStorage.setItem(FOLD_KEY, folded ? "0" : "1");
        } catch {
            // No storage: nothing to keep.
        }
    };

    const now = held ?? STOPS.findIndex((s) => s.ms === wait);
    const stop = STOPS[now];
    const t = demoTiming(stop.ms);
    const save = (i: number) => {
        try {
            localStorage.setItem(WAIT_KEY, String(STOPS[i].ms));
        } catch {
            // No storage: nothing to keep.
        }
        location.reload();
    };
    // Let go with the keys that move the slider — not Tab passing through.
    const keyUp = (e: KeyboardEvent<HTMLInputElement>) => {
        if (/^(Arrow|Home|End|Page)/.test(e.key)) save(Number(e.currentTarget.value));
    };

    return (
        <aside className="demo-wait" aria-label="Made-up wait">
            <button type="button" className="demo-wait-fold" aria-expanded={!folded} onClick={fold}>
                {`server wait : ${seconds(stop.ms)}${stop.name === "pg" ? " · plusguard" : ""}`}
            </button>
            <div className="demo-wait-body">
                <p className="demo-wait-lines">
                    {`bar delay   : ${t.delay}ms\n` +
                        `bar to 90%  : ${seconds(t.duration)}\n` +
                        `bar start   : ${t.easing ? "gentle" : "fast"}`}
                </p>
                <p className="demo-wait-note">made up — demo only</p>
                {/* While held: show; let go: keep and reload. */}
                <input
                    type="range"
                    min={0}
                    max={STOPS.length - 1}
                    step={1}
                    value={now}
                    aria-label="Wait"
                    onChange={(e) => setHeld(Number(e.target.value))}
                    onPointerUp={(e) => save(Number(e.currentTarget.value))}
                    onKeyUp={keyUp}
                />
                <div className="demo-wait-stops">
                    {STOPS.map((s, i) => (
                        <button
                            key={s.ms}
                            type="button"
                            aria-pressed={i === now}
                            style={{ left: `${(i / (STOPS.length - 1)) * 100}%` }}
                            onClick={() => save(i)}
                        >
                            {s.name}
                        </button>
                    ))}
                </div>
            </div>
        </aside>
    );
}
