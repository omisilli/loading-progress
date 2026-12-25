"use client";

import { Suspense, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ReactLenis, useLenis } from "lenis/react";
import { doneLoading, initLoadingProgress, startLoading } from "@plusguard/loading-progress";
import { initScrollbar } from "@plusguard/scrollbar";
import "lenis/dist/lenis.css";
import "@plusguard/skeleton/index.css";
import "@plusguard/loading-progress/index.css";
import "@plusguard/scrollbar/index.css";
import "../example.css";
// Demo only: the box at the top left. On a site, leave both out.
import { DemoWait, readWait } from "./DemoWait";
import "../demo.css";

/*
 * loading-progress, in practice: the same page as examples/react, the way we
 * would build it on a site — with our other packages doing their part.
 *
 *   skeleton           grey boxes where the cards will be; aria-busy on them is
 *                      what the line at the top waits for
 *   scrollbar, Lenis   Plus Scroll: the page's scroll and its bar — what we
 *                      recommend; the page works the same without them
 *
 * On the skeleton every site of ours has: .pg-body > .pg-bodyUp +
 * .pg-bodyDown.
 *
 * Next (App Router). Mount once, high in the tree — the root layout:
 *
 *   <body>
 *       <LoadingLine />
 *       <PlusGuard />
 *       <SmoothScroll />
 *       <Bar />
 *       <div className="pg-body">…</div>
 *   </body>
 */
export function PlusGuard() {
    useEffect(() => {
        const stops = [initLoadingProgress(), initScrollbar()];
        return () => stops.reverse().forEach((stop) => stop());
    }, []);
    // useSearchParams sits in its own Suspense, so the rest of the page still
    // prerenders.
    return (
        <Suspense fallback={null}>
            <RouteDone />
        </Suspense>
    );
}

/* The page change is over once the route has changed — the URL is the one
   sign Next gives. The line still waits for anything aria-busy (the grey
   cards, a loading.tsx) to go before it fills. */
function RouteDone() {
    const pathname = usePathname();
    const search = useSearchParams();
    useEffect(() => doneLoading(), [pathname, search]);
    return null;
}

/* Written "loading": it runs from the first paint, and fills once the page has
   loaded and nothing on it is aria-busy any more. */
export function LoadingLine() {
    return <div data-pg-loading-progress="" data-pg-loading-progress-state="loading" suppressHydrationWarning />;
}

/* Plus Scroll, recommended: Lenis and our own bar. Either works without the
   other, and there is nothing to hand over: the bar reads the real scroll, which
   Lenis moves. */
export function SmoothScroll() {
    return (
        <ReactLenis root options={{ autoToggle: true }}>
            <BarPress />
        </ReactLenis>
    );
}

/* The bar taken hold of: a glide still running stops there. */
function BarPress() {
    const lenis = useLenis();
    useEffect(() => {
        if (!lenis) return;
        const onPress = (e: PointerEvent) => {
            if ((e.target as Element).closest('[data-pg-scrollbar=""]')) lenis.scrollTo(lenis.scroll, { immediate: true });
        };
        addEventListener("pointerdown", onPress, true);
        return () => removeEventListener("pointerdown", onPress, true);
    }, [lenis]);
    return null;
}

/* The page's bar: the strip along the edge, the grip you hold, the thumb you
   see. Left out, the browser's own shows. */
export function Bar() {
    return (
        <div data-pg-scrollbar="">
            <div data-pg-scrollbar-grip="">
                <div data-pg-scrollbar-thumb="" />
            </div>
        </div>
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

/* The server, played by a timer: on a site, a fetch. It takes as long as the box
   at the top left says. */
const fetchCards = () =>
    new Promise<string[]>((done) => setTimeout(done, readWait(), ["One", "Two", "Three"]));

/*
 * 1 · Ready means: loaded, and nothing busy. The cards are the server's, on the
 * first load and after every page change; grey boxes, as tall, stand in for
 * them. Nothing to tell the line at the top: it waits for aria-busy.
 *
 * Next keeps this component when only the ?query changes, so what came is
 * remembered with the query it came for: another one, and the grey is back in
 * the same render — before the line is told the route has changed.
 */
export function Cards() {
    const query = useSearchParams().toString();
    const [came, setCame] = useState<{ query: string; cards: string[] } | null>(null);
    useEffect(() => {
        let gone = false;
        fetchCards().then((cards) => {
            if (!gone) setCame({ query, cards });
        });
        return () => {
            gone = true;
        };
    }, [query]);

    if (came?.query !== query) return <GreyCards />;
    return (
        <div className="cards" aria-busy="false" aria-label="Cards">
            {came.cards.map((name) => (
                <div key={name} className="card">
                    {name}
                </div>
            ))}
        </div>
    );
}

/* The same as a route's loading.tsx, or a <Suspense> fallback. */
export function GreyCards() {
    return (
        <div className="cards" aria-busy="true" aria-label="Loading cards">
            {[1, 2, 3].map((n) => (
                <div key={n} className="card" data-pg-skeleton="" />
            ))}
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
export default function InPractice() {
    // A site has both on: the switches are the example's.
    const [lenis, setLenis] = useKept("lenis");
    const [bar, setBar] = useKept("bar");
    return (
        <>
            {/* Demo only: how long the made-up server takes. */}
            <DemoWait />
            <LoadingLine />
            <PlusGuard />
            {lenis && <SmoothScroll />}
            {bar && <Bar />}
            <div className="pg-body">
                <div className="pg-bodyUp">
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
                            <p>
                                The same page as the example, with our other packages at work: skeleton, and Lenis with
                                our scrollbar. The cards come from a made-up server, on the first load and after every
                                page change — grey until they are here.
                            </p>
                            <div className="switches">
                                <SchemeSwitch />
                                <Switch label="Smooth scroll" on="Lenis" off="Without" value={lenis} set={setLenis} />
                                <Switch label="Scrollbar" on="Our scrollbar" off="Browser's" value={bar} set={setBar} />
                            </div>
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
                            {/* useSearchParams in its own Suspense: grey from the HTML on. */}
                            <Suspense fallback={<GreyCards />}>
                                <Cards />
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
                </div>
                <div className="pg-bodyDown">
                    <footer className="foot">@plusguard/loading-progress</footer>
                </div>
            </div>
        </>
    );
}

/* ---------- The example's own: its switches ---------- */

type SwitchProps = { label: string; on: string; off: string; value: boolean; set: (value: boolean) => void };

function Switch({ label, on, off, value, set }: SwitchProps) {
    return (
        <div className="scheme" role="group" aria-label={label}>
            <button type="button" aria-pressed={value} onClick={() => set(true)}>
                {on}
            </button>
            <button type="button" aria-pressed={!value} onClick={() => set(false)}>
                {off}
            </button>
        </div>
    );
}

/* On unless switched off in this tab: the form here, and the box at the top
   left, load the page again. On a site there is nothing to remember. */
function useKept(name: string) {
    const key = `pg-example-${name}`;
    const value = useSyncExternalStore(
        listen,
        () => sessionStorage.getItem(key) !== "off",
        () => true,
    );
    const set = (on: boolean) => {
        sessionStorage.setItem(key, on ? "on" : "off");
        dispatchEvent(new Event("pg-example:kept"));
    };
    return [value, set] as const;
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
