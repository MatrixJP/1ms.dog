// The page's script, run against a small synthetic DOM: every service page must start without throwing and draw its
// result area, with no network at all. A real browser (`npm run dev`, open the page) is the fuller check; this covers
// the class of bug that took /disneyplus/ down on 2026-12-06 (#169): a lookup that found nothing, threw before
// anything was drawn, and left the page on the "finding your exit IP" placeholder. It runs inside `npm test`, so it
// needs no browser installed.

export function runPage({ src, core = "", lib, svc, lang, strings, data, meta = {} }) {
  const calls = { fetch: [], html: {}, text: {} };
  const node = (name = "") => ({
    name, id: name.replace(/^#/, ""), textContent: "", innerHTML: "", hidden: false, checked: false, value: "",
    style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => "" }, dataset: {}, offsetWidth: 0, isConnected: true,
    className: "", classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    addEventListener() {}, removeEventListener() {}, append: () => {}, appendChild: c => c, removeChild() {}, insertBefore: c => c,
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, hasAttribute: () => false, focus() {}, blur() {}, click() {}, remove() {},
    getContext: () => null, insertAdjacentHTML() {}, before() {}, after() {}, scrollIntoView() {},
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }),
    querySelector: () => null, querySelectorAll: () => [], replaceWith() {}, closest: () => null,
    get offsetHeight() { return 0; },
  });
  const nodes = new Map();
  const el = s => nodes.get(s) || (nodes.set(s, node(s)), nodes.get(s));
  // a write is recorded where the page puts its result links, so the test can read them back
  const wrap = e => {
    let html = "";
    Object.defineProperty(e, "innerHTML", { get: () => html, set: v => { html = v; calls.html[e.name] = v; } });
    let text = "";
    Object.defineProperty(e, "textContent", { get: () => text, set: v => { text = v; calls.text[e.name] = v; } });
    return e;
  };
  const document = {
    querySelector: s => s === "#data" ? { textContent: JSON.stringify(data) }
      : s.startsWith("meta[") ? meta[/name="([^"]+)"/.exec(s)?.[1]] || null : wrap(el(s)),
    querySelectorAll: () => [], getElementById: id => el("#" + id),
    documentElement: Object.assign(node("html"), { style: {} }), body: node("body"), head: node("head"),
    createElement: () => node(), createDocumentFragment: () => node(), createTextNode: () => node(),
    addEventListener() {}, removeEventListener() {},
  };
  const window = {
    L1MS: strings, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1, isSecureContext: true, crypto: { randomUUID: () => "00000000-0000-4000-8000-000000000000" },
    location: { pathname: data.paths[lang], search: "", hash: "", origin: "https://1ms.dog", href: "https://1ms.dog/", replace() {} },
    localStorage: { getItem: () => null, setItem() {} }, performance: { now: () => 0 },
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, ResizeObserver: undefined,
  };
  const sandbox = {
    window, document, location: window.location, localStorage: window.localStorage, history: { replaceState() {}, pushState() {} },
    navigator: { languages: ["en"], language: "en" },
    fetch: (u, o = {}) => { calls.fetch.push(String(u)); return new Promise(() => {}); },    // the network never answers
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, addEventListener() {}, removeEventListener() {},
    matchMedia: window.matchMedia, crypto: window.crypto, performance: window.performance,
    URL, URLSearchParams, TextEncoder, TextDecoder, Intl, JSON, Math, Date, Number, String, Boolean, Array, Object, Map, Set, WeakMap,
    WeakSet, Promise, Error, TypeError, RangeError, RegExp, Symbol, isNaN, parseInt, parseFloat, structuredClone, console,
    AbortController: class { constructor() { this.signal = { aborted: false }; } abort() { this.signal.aborted = true; } },
    AbortSignal: { timeout: () => ({ aborted: false }) },
    DOMParser: class { parseFromString() { return { documentElement: node("svg") }; } },
    MutationObserver: class { observe() {} disconnect() {} },
    Image: class { constructor() { this.onload = this.onerror = null; } set src(v) {} },
  };
  sandbox.globalThis = sandbox;
  return { sandbox, calls, src: `const SVC = ${JSON.stringify(svc)};\n` + src.replace("/* @lib */", () => core + "\n" + lib) };
}
