# Tenebrax

Firefox extension for x.com. It adds a badge next to each profile name with the
number of followed accounts, followers and posts, and flags accounts that look
suspicious.

The badge appears in tweets, in followers and following lists and in the
profile page header. Its tooltip gives the exact counts and the reasons for an
alert. Clicking it copies a plain-text summary of the account to the clipboard.

The badge, tooltip and copied summary are in French.

## Alerts

A flagged badge turns orange or red and starts with a warning icon. The most
severe alert sets the color.

| Signal | Orange | Red |
|---|---|---|
| Account age | under 90 days | under 30 days |
| Followers | under 10 | none |
| Following / followers, from 200 followed accounts | 3 or more | 10 or more |
| Protected posts | yes | |

Thresholds are constants at the top of `src/content.js`.

## How it works

The extension makes no request of its own. It reads the counts from the API
responses that x.com already loads (XHR calls under `/i/api/`), then adds the
badges to the page. The content script runs in the page context (`"world":
"MAIN"`) at `document_start`, which requires Firefox 128 or later.

## Development

Load the extension without building it:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click "Load Temporary Add-on" and pick `src/manifest.json`.
3. Reload x.com.

Run the tests (Node.js):

```sh
node test.js
```

Build the package:

```sh
./build.sh
```

`build.sh` runs the tests, then writes `dist/tenebrax-v<version>.xpi`. The
package is unsigned: a release version of Firefox only installs it
permanently once it is signed by addons.mozilla.org.

## Credits

Icons from [Lucide](https://lucide.dev) 0.460.0 (`user-check`, `users`,
`message-square`, `triangle-alert`), ISC license. The paths are copied into
`src/content.js`.

## License

MIT, see [LICENSE](LICENSE).
