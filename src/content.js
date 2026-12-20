// Counts are read from the API responses X already loads: no extra request.
const counts = new Map();
const compact = new Intl.NumberFormat("en-US", { notation: "compact" });
const exact = new Intl.NumberFormat("en-US");
const longDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Lucide 0.460.0 paths (ISC, https://lucide.dev): user-check for following, users for
// followers. The head circle is rewritten as two arcs so each icon fits in a single path.
const HEAD = "M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0";
const FOLLOWING_ICON = `M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2${HEAD}M16 11l2 2l4-4`;
const FOLLOWERS_ICON = `M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2${HEAD}M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75`;
// Lucide message-square for posts, triangle-alert in front of a flagged badge.
const POSTS_ICON = "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z";
const ALERT_ICON = "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4M12 17h.01";

// Alert thresholds: [orange, red]. Colors stay readable on both X light and dark themes.
const COLORS = [null, "rgb(214,98,0)", "rgb(244,33,46)"];
// Following / followers, from MIN_FOLLOWING followed accounts: an account following
// 50 people with 5 followers is not suspicious.
const MIN_FOLLOWING = 200;
const RATIO = [100, 1000];
// Followers: alert below FEW_FOLLOWERS, red at zero.
const FEW_FOLLOWERS = 10;
// Account age in days: orange below 90, red below 30.
const AGE_DAYS = [90, 30];
const DAY_MS = 86400000;

// For each area: how to find it, how to read the account, where to put the badge.
// The account must read the same on every pass, otherwise the badge flickers.
const linkHandle = (el) => el.querySelector('a[href^="/"]')?.getAttribute("href").slice(1);
// X no longer has data-testid attributes: the displayed @handle is read from the innermost
// element whose whole text is "@handle". The badge text is never part of that element.
const handleSpan = (el) =>
  [...el.querySelectorAll("span")].find((s) => !s.firstElementChild && /^@\w+$/.test(s.textContent));
const textHandle = (el) => handleSpan(el)?.textContent.slice(1);
const TARGETS = [
  // Name above a post: avatar, name and @handle, then the date. The badge goes after the name block.
  { selector: ".x-middot-group", handle: textHandle, spot: (el) => el.firstElementChild },
  // Profile page header: the div holding the h1 (name) and the @handle line.
  {
    selector: "div:has(> span > h1)",
    handle: textHandle,
    spot: (el) => el,
  },
  // Row in a followers or following list (old markup, not checked on the new X).
  {
    selector: '[data-testid="UserCell"]',
    handle: linkHandle,
    spot: (el, handle) => [...el.querySelectorAll(`a[href="/${handle}"]`)].at(-1)?.parentElement,
  },
];

function collect(node) {
  if (!node || typeof node !== "object") return;
  const { legacy, relationship_counts: rel } = node;
  // X moved these fields from legacy to core and relationship_counts; both formats are read.
  const handle = node.core?.screen_name ?? legacy?.screen_name;
  const followers = rel?.followers ?? legacy?.followers_count;
  const following = rel?.following ?? legacy?.friends_count;
  const posts = node.tweet_counts?.tweets ?? legacy?.statuses_count;
  const created = Date.parse(node.core?.created_at ?? legacy?.created_at);
  const isProtected = Boolean(node.privacy?.protected ?? legacy?.protected);
  if (handle && followers !== undefined) {
    counts.set(handle.toLowerCase(), { following, followers, posts, created, isProtected });
  }
  for (const value of Object.values(node)) collect(value);
}

function icon(path) {
  // createElementNS rather than innerHTML, which X's CSP may block.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText =
    "display:inline-block;width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;" +
    "stroke-linejoin:round;vertical-align:-3px;margin:0 3px 0 8px;";
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}

// Returns the alerts as [short text, severity, optional detailed text].
// Severity 1 = orange, 2 = red.
function alerts(c, now = Date.now()) {
  const list = [];
  const ratio = c.following / Math.max(c.followers, 1);
  const ratioLevel = c.following >= MIN_FOLLOWING ? RATIO.filter((r) => ratio >= r).length : 0;
  if (ratioLevel) {
    list.push([
      c.followers
        ? `follows ${Math.round(ratio)} times more accounts than it has followers`
        : `follows ${compact.format(c.following)} accounts with no followers`,
      ratioLevel,
    ]);
  }
  if (c.followers === 0) list.push(["no followers", 2]);
  else if (c.followers < FEW_FOLLOWERS) list.push([`only ${plural(c.followers, "follower")}`, 1]);
  const days = Math.floor((now - c.created) / DAY_MS);
  const ageLevel = AGE_DAYS.filter((d) => days < d).length;
  if (ageLevel) list.push([`account created ${plural(days, "day")} ago`, ageLevel]);
  if (c.isProtected) list.push(["protected", 1, "protected account: posts visible to approved followers only"]);
  return list;
}

// Summary copied when the badge is clicked.
function report(c, handle, now = Date.now()) {
  // Compact format: exact up to 999, in thousands above.
  const lines = [`@${handle} (https://x.com/${handle})`];
  if (!Number.isNaN(c.created)) lines.push(`Created ${longDate.format(c.created)}`);
  lines.push(`Following: ${compact.format(c.following)}`, `Followers: ${compact.format(c.followers)}`);
  if (c.posts !== undefined) lines.push(`Posts: ${compact.format(c.posts)}`);
  const found = alerts(c, now);
  lines.push("", found.length ? "Alerts:" : "No alerts.");
  for (const [text, level, detail] of found) {
    lines.push(`- ${detail ?? text} (${level === 2 ? "strong" : "moderate"})`);
  }
  return lines.join("\n");
}

// A single reused toast: quick clicks replace the message instead of stacking toasts.
let toastBox = null;
let toastTimer = 0;
function toast(message) {
  if (!toastBox) {
    toastBox = document.createElement("div");
    toastBox.setAttribute("role", "status");
    toastBox.style.cssText =
      "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;" +
      "padding:10px 16px;border-radius:6px;background:rgb(0,96,170);color:#fff;" +
      "font:700 15px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);" +
      "transition:opacity .3s;pointer-events:none;";
    document.body.append(toastBox);
  }
  toastBox.textContent = message;
  toastBox.style.opacity = "1";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.style.opacity = "0"), 2000);
}

function badge(c, handle) {
  const span = document.createElement("span");
  span.dataset.tenebrax = "";
  span.style.cssText = "color:rgb(113,118,123);font-size:13px;white-space:nowrap;cursor:copy;";
  span.addEventListener("click", (event) => {
    // Otherwise the click would also open the tweet or the profile.
    event.preventDefault();
    event.stopPropagation();
    navigator.clipboard.writeText(report(c, handle)).then(
      () => toast(`Summary of @${handle} copied`),
      () => toast("Copy failed"),
    );
  });
  const lines = [`${exact.format(c.following)} following`, `${exact.format(c.followers)} followers`];
  if (c.posts !== undefined) lines.push(`${exact.format(c.posts)} posts`);
  if (!Number.isNaN(c.created)) lines.push(`Created ${longDate.format(c.created)}`);
  const found = alerts(c);
  const level = Math.max(0, ...found.map(([, l]) => l));
  if (level) {
    span.style.color = COLORS[level];
    span.style.fontWeight = "700";
    span.append(icon(ALERT_ICON));
    lines.push("", ...found.map(([text]) => `⚠ ${text}`));
  }
  lines.push("", "Click to copy a summary");
  span.title = lines.join("\n");
  span.append(icon(FOLLOWING_ICON), compact.format(c.following), icon(FOLLOWERS_ICON), compact.format(c.followers));
  if (c.posts !== undefined) span.append(icon(POSTS_ICON), compact.format(c.posts));
  return span;
}

function decorate() {
  for (const target of TARGETS) {
    for (const el of document.querySelectorAll(target.selector)) {
      const handle = target.handle(el);
      // X reuses elements across accounts: the badge is rebuilt when the account changes.
      if (!handle || el.dataset.counts === handle) continue;
      if (el.dataset.counts) {
        el.querySelector("[data-tenebrax]")?.remove();
        delete el.dataset.counts;
      }
      const c = counts.get(handle.toLowerCase());
      const spot = c && target.spot(el, handle);
      if (!spot) continue;
      el.dataset.counts = handle;
      spot.append(badge(c, handle));
    }
  }
}

// At most one pass per frame: caps the cost even when X keeps changing the page.
let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    decorate();
    // Badges added by decorate must not trigger another pass.
    observer.takeRecords();
  });
}
const observer = new MutationObserver(schedule);

function onApiData(data) {
  collect(data);
  schedule();
}

const API = /\/(i\/api|graphql)\//;
const originalSend = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.send = function (...args) {
  this.addEventListener("load", () => {
    if (!API.test(this.responseURL)) return;
    try {
      onApiData(this.responseType === "json" ? this.response : JSON.parse(this.responseText));
    } catch {}
  });
  return originalSend.apply(this, args);
};

// X now loads profile and timeline data with fetch (GraphQL). Only those responses are
// cloned: they are plain JSON, unlike streaming responses that clone() would keep in memory.
const originalFetch = fetch;
window.fetch = function (...args) {
  const promise = originalFetch.apply(this, args);
  promise.then((response) => {
    if (API.test(response.url)) response.clone().json().then(onApiData, () => {});
  }, () => {});
  return promise;
};

observer.observe(document, { childList: true, subtree: true });
