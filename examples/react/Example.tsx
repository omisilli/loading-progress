"use client";

import { Suspense, useEffect, useLayoutEffect, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { doneLoading, initLoadingProgress, startLoading } from "@plusguard/loading-progress";
import "@plusguard/loading-progress/index.css";

/*
 * Next (App Router). The bar itself is markup in the root layout, written
 * "loading" so it runs from the first paint — before any script — and
 * fills once the page is ready:
 *
 *   // app/layout.tsx
 *   <body>
 *       <div data-pg-loading-progress data-pg-loading-progress-state="loading" />
 *       <LoadingProgress />
 *       {children}
 *   </body>
 *
 * This example page draws the bar itself, so it stands alone.
 */

/* The page change is over once the route has changed — the URL is the one
   sign Next gives. The bar still waits for anything aria-busy (a
   loading.tsx skeleton) to go before it fills. */
function RouteDone() {
    const pathname = usePathname();
    const search = useSearchParams();
    useEffect(() => doneLoading(), [pathname, search]);
    return null;
}

/* Mount once, high in the tree. Starts on link clicks and fills the first
   load's bar; useSearchParams sits in its own Suspense, so the rest of the
   page still prerenders. */
export function LoadingProgress() {
    useEffect(() => initLoadingProgress(), []);
    return (
        <Suspense fallback={null}>
            <RouteDone />
        </Suspense>
    );
}

/* A route's loading skeleton — app/videos/loading.tsx. aria-busy is what
   the bar waits for; any skeleton, or none, will do. */
export function VideosLoading() {
    return (
        <section aria-busy="true" aria-label="Loading videos">
            <div style={{ aspectRatio: "16 / 9", background: "rgb(127 127 127 / 0.15)" }} />
        </section>
    );
}

/*
 * Demo only — the made-up wait (the box, top left): how long the cards'
 * "data" takes, from 0s to 5s, and the bar timed for it. Kept in
 * localStorage; letting go of the slider reloads the page, to show the
 * first load with it.
 *
 * The bar's timing must be there before the first paint, as the bar runs
 * from it — so a script in <head>, and a rule that hands its variables to
 * the bar:
 *
 *   // app/layout.tsx
 *   <head>
 *       <script dangerouslySetInnerHTML={{ __html: demoBarScript }} />
 *   </head>
 *
 *   html[data-demo-bar] [data-pg-loading-progress] {
 *       --pg-loading-progress-delay: var(--demo-bar-delay);
 *       --pg-loading-progress-duration: var(--demo-bar-duration);
 *       --pg-loading-progress-easing: var(--demo-bar-easing);
 *   }
 */
const WAIT_KEY = "pg-demo-wait";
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

/* The bar for a wait of `ms`: 200ms delay, so fast pages never show it; to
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

function readWait(): number {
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

const seconds = (ms: number) => `${Number((ms / 1000).toFixed(2))}s`;

export function DemoWait() {
    const wait = useDemoWait();
    const [held, setHeld] = useState<number | null>(null);
    if (wait === null) return null;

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
        <aside className="wait" aria-label="Made-up wait">
            <p className="wait-lines">
                {`server wait : ${seconds(stop.ms)}${stop.name === "pg" ? " · plusguard" : ""}\n` +
                    `bar delay   : ${t.delay}ms\n` +
                    `bar to 90%  : ${seconds(t.duration)}\n` +
                    `bar start   : ${t.easing ? "gentle" : "fast"}`}
            </p>
            <p className="wait-note">made up — demo only</p>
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
            <div className="wait-stops">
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
        </aside>
    );
}

/* Where you are: the page number, or what was searched. */
function Here() {
    const page = useSearchParams();
    const search = page.get("search");
    return (
        <span className="here">
            {search !== null
                ? `Searched for "${search}"${page.get("speed") ? " (quick)" : ""}`
                : `You are on: Page ${page.get("page") ?? 1}`}
        </span>
    );
}

/* 1 · Ready means: loaded, and nothing busy. The cards are aria-busy until
   their made-up "data" arrives — the bar waits for them, on the first load
   and after every page change. Next keeps this component when only the
   ?query changes, so what came is remembered with the query it came for:
   another one, and the cards are busy again, in the same render. */
export function DemoCards() {
    const wait = useDemoWait();
    const query = useSearchParams().toString();
    const [came, setCame] = useState<string | null>(null);
    useEffect(() => {
        if (wait === null) return;
        const timer = setTimeout(() => setCame(query), wait);
        return () => clearTimeout(timer);
    }, [wait, query]);
    return <Cards busy={came !== query} />;
}

function Cards({ busy }: { busy: boolean }) {
    return (
        <div className="cards" aria-busy={busy} aria-label="Loading cards">
            <div className="card">One</div>
            <div className="card">Two</div>
            <div className="card">Three</div>
        </div>
    );
}

/*
 * 2 · Links: a link to another page of the site starts the bar. Timing on
 * the link, or on anything above it — the nearest wins. A page change
 * that stays on this page (a page number, a filter) can keep the scroll
 * with scroll={false}; a new route opens at the top otherwise — Next's
 * choice, not the bar's.
 */
export function Links() {
    const pathname = usePathname();
    return (
        <ul className="list">
            <li>
                <Link href={pathname}>Page 1</Link>{" "}
                <span>
                    this page, loaded afresh — no <code>?page</code>, no <code>#hash</code>
                </span>
            </li>
            <li>
                <Link href="?page=2">Page 2</Link> <span>the defaults</span>
            </li>
            <li>
                <Link href="?page=3" data-pg-loading-progress-duration="6000">
                    Page 3
                </Link>{" "}
                <span>
                    <code>-duration=&quot;6000&quot;</code>: creeps three times slower
                </span>
            </li>
            <li>
                <Link href="?page=4" data-pg-loading-progress-easing="linear">
                    Page 4
                </Link>{" "}
                <span>
                    <code>-easing=&quot;linear&quot;</code>: the same speed all the way to 90%
                </span>
            </li>
            <li>
                <Link href="?page=5" data-pg-loading-progress-delay="2000">
                    Page 5
                </Link>{" "}
                <span>
                    <code>-delay=&quot;2000&quot;</code>: shows only if not ready within 2 s — with a wait under 2 s,
                    it never shows
                </span>
            </li>
            <li>
                <Link href="?page=6" data-pg-loading-progress-finish="1200">
                    Page 6
                </Link>{" "}
                <span>
                    <code>-finish=&quot;1200&quot;</code>: fills slowly once ready
                </span>
            </li>
            <li data-pg-loading-progress="off">
                <Link href="?page=7">Page 7</Link>{" "}
                <span>
                    inside <code>data-pg-loading-progress=&quot;off&quot;</code>: the click starts nothing. On a static
                    site the next page&apos;s own first load still shows its bar; here there is no such load
                </span>
            </li>
            <li>
                <a href="#links">#links</a> <span>this page: no bar</span>
            </li>
            <li>
                <Link href="?page=8" target="_blank">
                    Page 8
                </Link>{" "}
                <span>in a new tab: no bar here</span>
            </li>
        </ul>
    );
}

/* 3 · Forms: a form sent the browser's own way starts it too, and takes
   the same attributes — on the form, or on the button that sends it.
   Next's <Form> sends itself (preventDefault, then a route change), so it
   does not: call startLoading() in its onSubmit instead. */
export function SearchForm() {
    return (
        <form className="row" action="#forms" data-pg-loading-progress-duration="15000">
            <input name="search" placeholder="Search" aria-label="Search" />
            <button>Search</button>
            <button name="speed" value="quick" data-pg-loading-progress-duration="1000">
                Quick search
            </button>
        </form>
    );
}

/* 4 · Your own jobs: startLoading() starts it and returns done() — for a
   button that fetches data, "load more", a filter. Several at once: it
   fills when the last one is done. */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function job(ms: number, timing?: Parameters<typeof startLoading>[0]) {
    const done = startLoading(timing);
    try {
        await wait(ms); // your fetch
    } finally {
        done();
    }
}

export function Jobs() {
    return (
        <div className="row">
            <button type="button" onClick={() => job(2000)}>
                A 2-second job
            </button>
            <button
                type="button"
                onClick={() => {
                    job(1000);
                    job(3000);
                }}
            >
                Two jobs: 1 s and 3 s
            </button>
            <button type="button" onClick={() => job(6000, { duration: 6000, easing: "linear" })}>
                A 6-second job, linear
            </button>
        </div>
    );
}

/* The example page, as the static one: the same sections, in the same
   order. */
export default function Example() {
    return (
        <>
            {/* In the root layout, in a real app. */}
            <div data-pg-loading-progress data-pg-loading-progress-state="loading" />
            <LoadingProgress />
            <DemoWait />

            <main>
                <header>
                    <h1>loading-progress</h1>
                    <p>
                        The thin red line along the top. It cannot know how long anything takes — it creeps, fast then
                        slow, and fills only once the page is ready.
                    </p>
                    {/* As tall while it is not known yet: nothing moves. */}
                    <Suspense fallback={<span className="here">&nbsp;</span>}>
                        <Here />
                    </Suspense>
                    <SchemeSwitch />
                </header>

                <section>
                    <h2>Ready means: loaded, and nothing busy</h2>
                    <p>
                        These cards wait for their &quot;data&quot; — as long as the box at the top left says — marked{" "}
                        <code>aria-busy=&quot;true&quot;</code> until then. The bar waits for them too — on the first
                        load and after every page change.{" "}
                        <a
                            href="#"
                            onClick={(e) => {
                                e.preventDefault();
                                location.reload();
                            }}
                        >
                            Load this page again
                        </a>{" "}
                        to watch it.
                    </p>
                    {/* useSearchParams in its own Suspense: busy from the HTML on. */}
                    <Suspense fallback={<Cards busy />}>
                        <DemoCards />
                    </Suspense>
                </section>

                <section id="links">
                    <h2>Links</h2>
                    <p>
                        A link to another page of this site starts the bar; the next page carries on from where it
                        was. Timing goes on the link, or on anything above it.
                    </p>
                    <Links />
                </section>

                <section id="forms">
                    <h2>Forms</h2>
                    <p>
                        A form sent the browser&apos;s own way starts it too, and takes the same attributes — on the
                        form, or on the button that sends it. It opens a new page, which starts at the top — or, with{" "}
                        <code>action=&quot;#forms&quot;</code> as here, at this form.
                    </p>
                    <SearchForm />
                </section>

                <section>
                    <h2>Your own jobs</h2>
                    <p>
                        <code>startLoading()</code> starts it and returns <code>done()</code> — for a button that
                        fetches data, &quot;load more&quot;, a filter. No page change, so the page stays where it is.
                        Several at once: it fills when the last one is done.
                    </p>
                    <Jobs />
                </section>
            </main>
        </>
    );
}

/* ---------- The example's own: the colour scheme, one for every example ---- */

function SchemeSwitch() {
    const [choice, setChoice] = useScheme();
    // Before the paint, not after it: no flash of the other one.
    useLayoutEffect(() => {
        const system = matchMedia("(prefers-color-scheme: dark)");
        const apply = () => {
            const dark = choice === "dark" || (choice === "system" && system.matches);
            document.documentElement.dataset.scheme = dark ? "dark" : "light";
        };
        apply();
        system.addEventListener("change", apply);
        return () => system.removeEventListener("change", apply);
    }, [choice]);
    return (
        <div className="scheme" role="group" aria-label="Colour scheme">
            {["system", "light", "dark"].map((c) => (
                <button key={c} type="button" aria-pressed={c === choice} onClick={() => setChoice(c)}>
                    {c[0].toUpperCase() + c.slice(1)}
                </button>
            ))}
        </div>
    );
}

function useScheme() {
    const value = useSyncExternalStore(
        listen,
        () => localStorage.getItem("pg-example-scheme") || "system",
        () => "system",
    );
    const set = (next: string) => {
        localStorage.setItem("pg-example-scheme", next);
        dispatchEvent(new Event("pg-example:kept"));
    };
    return [value, set] as const;
}
function listen(changed: () => void) {
    addEventListener("storage", changed);
    addEventListener("pg-example:kept", changed);
    return () => {
        removeEventListener("storage", changed);
        removeEventListener("pg-example:kept", changed);
    };
}
