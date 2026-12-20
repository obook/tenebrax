// Checks the alert thresholds and the copied summary of src/content.js: node test.js
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");

// content.js changes the page when it loads: it gets the bare minimum it needs.
const context = {
  XMLHttpRequest: function () {},
  fetch() {},
  MutationObserver: class { observe() {} },
  document: {},
  window: {},
  Intl,
};
vm.runInNewContext(fs.readFileSync(`${__dirname}/src/content.js`, "utf8"), context);
const { alerts, report } = context;

const now = Date.parse("2026-10-25T00:00:00Z");
const old = Date.parse("2015-01-01T00:00:00Z");
// Array.from: arrays created in the vm context have a different prototype from Node arrays.
const levels = (c) => Array.from(alerts({ created: old, ...c }, now), ([, level]) => level);

// Regular account: no alert.
assert.deepStrictEqual(levels({ following: 300, followers: 500 }), []);
// Under 200 followed accounts: no imbalance alert, only "no follower".
assert.deepStrictEqual(levels({ following: 50, followers: 0 }), [2]);
// Imbalance, orange then red.
assert.deepStrictEqual(levels({ following: 3000, followers: 150 }), []);
assert.deepStrictEqual(levels({ following: 1000, followers: 10 }), [1]);
assert.deepStrictEqual(levels({ following: 20000, followers: 10 }), [2]);
// Few followers.
assert.deepStrictEqual(levels({ following: 20, followers: 5 }), [1]);
// Recent account: orange under 90 days, red under 30.
assert.deepStrictEqual(levels({ following: 20, followers: 50, created: now - 60 * 86400000 }), [1]);
assert.deepStrictEqual(levels({ following: 20, followers: 50, created: now - 10 * 86400000 }), [2]);
// Missing date: no age alert.
assert.deepStrictEqual(levels({ following: 20, followers: 50, created: NaN }), []);
// Protected posts: orange.
assert.deepStrictEqual(levels({ following: 300, followers: 500, isProtected: true }), [1]);
// Real case @A8236278: 6,779 followed accounts, no follower.
assert.deepStrictEqual(levels({ following: 6779, followers: 0 }), [2, 2]);

// Copied summary: compact counts and plain-language alerts.
const text = report({ following: 6779, followers: 0, posts: 999, created: old }, "A8236278", now);
assert.match(text, /^@A8236278 \(https:\/\/x\.com\/A8236278\)$/m);
assert.match(text, /^Created January 1, 2015$/m);
assert.match(text, /^Following: 6\.8K$/m);
assert.match(text, /^Followers: 0$/m);
assert.match(text, /^Posts: 999$/m);
assert.match(text, /^- follows 6\.8K accounts with no followers \(strong\)$/m);
assert.match(text, /^- no followers \(strong\)$/m);
assert.match(report({ following: 300, followers: 500, created: old }, "x", now), /No alerts\./);
assert.match(
  report({ following: 300, followers: 500, created: old, isProtected: true }, "x", now),
  /- protected account: posts visible to approved followers only \(moderate\)/,
);
// Singular and plural.
assert.match(report({ following: 20, followers: 1, created: old }, "x", now), /- only 1 follower \(moderate\)/);
assert.match(report({ following: 20, followers: 50, created: now - 2 * 86400000 }, "x", now), /- account created 2 days ago \(strong\)/);

console.log("tests OK");
