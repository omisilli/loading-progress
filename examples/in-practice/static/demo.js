/*
 * Demo only — the box at the top left: how long the made-up server takes, from
 * 0s to 5s, and the line at the top timed for it. Not part of the page: on a
 * site, leave out this file and ../demo.css, and fetch your own data.
 *
 * The same file in every in-practice example, and one choice for all of them.
 * A plain script, first in <body>: the line runs from the first paint, so its
 * timing must be there before it. The page's script reads the wait from
 * window.pgDemo.ms.
 */
(() => {
    const key = "pg-demo-wait";
    // "1" while the box is folded to its first line, "0" while it is open.
    const foldKey = "pg-demo-wait-folded";
    // Stops only. "pg": our own sites — pages in about 0.2s.
    const stops = [
        { ms: 0, name: "0s" },
        { ms: 200, name: "pg" },
        { ms: 500, name: "0.5s" },
        { ms: 1000, name: "1s" },
        { ms: 2500, name: "2.5s" },
        { ms: 5000, name: "5s" },
    ];
    // The line for a wait of `ms`: 200ms delay, so fast pages never show it; to
    // 90% in about 1.2 × the wait (at least 2s), so it is near 90% when the page
    // is ready, not standing there; a gentle start for long waits.
    const timing = (ms) => ({
        delay: 200,
        duration: Math.max(2000, Math.round((ms * 1.2) / 500) * 500),
        easing: ms >= 4000 ? "cubic-bezier(0.3, 0.4, 0.4, 1)" : null,
    });

    let ms = 1000;
    // Not chosen yet: open where the screen is wide, folded where it is not.
    let folded = !matchMedia("(min-width: 80rem)").matches;
    try {
        folded = { 0: false, 1: true }[localStorage.getItem(foldKey)] ?? folded;
        const saved = localStorage.getItem(key);
        if (saved !== null && stops.some((s) => s.ms === Number(saved))) ms = Number(saved);
    } catch {
        // No storage: the default.
    }
    window.pgDemo = { ms };

    const root = document.documentElement;
    const now = timing(ms);
    root.style.setProperty("--demo-bar-delay", now.delay + "ms");
    root.style.setProperty("--demo-bar-duration", now.duration + "ms");
    if (now.easing) root.style.setProperty("--demo-bar-easing", now.easing);
    root.setAttribute("data-demo-bar", "");

    /* ---------- The box ---------- */

    const box = document.createElement("aside");
    box.className = "demo-wait";
    box.setAttribute("aria-label", "Made-up wait");
    box.innerHTML = `
        <button type="button" class="demo-wait-fold"></button>
        <div class="demo-wait-body">
            <p class="demo-wait-lines"></p>
            <p class="demo-wait-note">made up — demo only</p>
            <input type="range" min="0" max="${stops.length - 1}" step="1" aria-label="Wait" />
            <div class="demo-wait-stops"></div>
        </div>`;
    const fold = box.querySelector(".demo-wait-fold");
    fold.setAttribute("aria-expanded", String(!folded));
    fold.addEventListener("click", () => {
        folded = !folded;
        fold.setAttribute("aria-expanded", String(!folded));
        try {
            localStorage.setItem(foldKey, folded ? "1" : "0");
        } catch {
            // No storage: nothing to keep.
        }
    });
    const range = box.querySelector("input");
    const seconds = (n) => `${Number((n / 1000).toFixed(2))}s`;
    const buttons = stops.map((stop, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = stop.name;
        button.style.left = `${(i / (stops.length - 1)) * 100}%`;
        button.addEventListener("click", () => save(i));
        return button;
    });
    box.querySelector(".demo-wait-stops").append(...buttons);

    const show = (i) => {
        const t = timing(stops[i].ms);
        fold.textContent = `server wait : ${seconds(stops[i].ms)}${stops[i].name === "pg" ? " · plusguard" : ""}`;
        box.querySelector(".demo-wait-lines").textContent =
            `bar delay   : ${t.delay}ms\n` +
            `bar to 90%  : ${seconds(t.duration)}\n` +
            `bar start   : ${t.easing ? "gentle" : "fast"}`;
        buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    };
    const save = (i) => {
        try {
            localStorage.setItem(key, String(stops[i].ms));
        } catch {
            // No storage: nothing to keep.
        }
        location.reload();
    };

    const chosen = stops.findIndex((s) => s.ms === ms);
    range.value = String(chosen);
    show(chosen);
    // While held: show; let go: keep, and load the page again.
    range.addEventListener("input", () => show(Number(range.value)));
    range.addEventListener("change", () => save(Number(range.value)));
    document.currentScript.after(box);
})();
