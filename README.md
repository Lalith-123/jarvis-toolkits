# Jarvis Toolkits

A static directory of browser utilities. [Open the site](https://lalith-123.github.io/jarvis-toolkits/).

## Development

Use Node 24 with current npm. Run `npm ci`, then `npm run dev`. This builds the directory and serves the output. Rebuild after changes. `npm run build` produces dist. `npm test` runs against a local preview with installed Chrome.

The site has no application server, database, accounts, remote analytics, or upload endpoints. The host still receives ordinary web requests. A browser speech provider may process audio remotely after the user opts in. Recent tools, theme, favorites and explicit planner data live on the device. Clear local data in the footer removes Jarvis local storage.

## Customization

Edit disabled in settings.js, for example `['video', 'games']`, and rebuild to remove those pages from navigation, search and sitemap. catalog.js lists IDs and modes. forms.js defines the calculator families. Feature links use ?mode= and a zero-based mode index. English commands use local matching rules. Try “add 2 and 3”, “roll 3 dice”, “convert 10 km to miles”, or “set a timer for 2 minutes”.

## Publishing

The main branch contains source. The gh-pages branch serves the contents of dist at the root, with .nojekyll. Run `npm run build` and `npm test` before deploying. Use `node publish.mjs` to push the current build to gh-pages. If you change the domain or project name, update site in settings.js and rebuild. Submit sitemap.xml in Google Search Console after verifying ownership.

## Monetization and privacy

Ads are off. The desktop rail on tool pages and the inline placement below content on mobile are conditional. No ad script loads until settings.js has a publisher and slot and an appropriate consent integration sends the jarvis-ad-consent event. Before enabling, confirm site approval, update the privacy notice, address regional consent and withdrawal, check the host’s commercial-use rules and set up ads.txt at the domain root when applicable. Do not send user content to ads. The project does not include a consent platform.

## Limits

Conversions use local libraries loaded on demand. Large media files may exceed memory. Preview conversions on disposable copies. Document export is text-oriented. PDF compression rasterizes, removes interactivity and may increase size. No OCR or generative models are included. File, recording and speech support varies across browsers. Financial and fitness calculations are estimates based on the supplied numbers. Math graphs use a fixed domain. Alarms require an active tab. Some planner modes use editable templates.

See notices.txt in the published build and package-lock.json for third-party components. The FFmpeg WebAssembly runtime is distributed separately under GPL-2.0-or-later. Review dependency and codec terms for your intended distribution.

## Hands-free voice assistant

Choose Voice assistant and Enable hands-free. Approve the microphone prompt if needed. In a visible tab, start a command with Hey Jarvis, Hi Jarvis, Hello Jarvis or OK Jarvis. You can also say the wake phrase, pause, then ask a question. Follow-up commands stay active for 15 seconds by default. Change the quiet period in the voice dialog or say "set standby timeout to 15 minutes". Say "go to sleep" to return to standby, or "mic off" to turn off recognition. The header also has a Mic off control. Speak once remains available.

Standby uses continuous Web Speech recognition, including for the wake phrase. Depending on the browser, ambient audio may be processed remotely even before a wake phrase. This is an opt-in tab session, not an operating system service. Hiding the page pauses input. The browser can interrupt recognition or require a new gesture. Say "voice help" for commands. Use "open all tools", "search for PDF", "open first result", "show numbers", "click 4", "set width to 800", "choose PNG", "type hello world", or "download result". For long sessions the assistant retries temporary speech interruptions. Permission failures need manual intervention. Some actions require a spoken confirmation. File picking, private password entry, browser prompts and freehand gestures still require manual input.

Run node voice-test.mjs after building. Pass --live for the published site. Tests simulate recognition and speech synthesis without microphone access.
