# Project Findings & Learnings

> Read `## Active` before starting any task. Write after any mistake or discovery.
> See `mrW-AI/prompts/instructions/shared-context.md` for read/write rules.

## Active

- [finding] Deckfin Black Box lives under /deckfin/voyage.html. Keep the simulated log browser-local and separate from the live /voyage tracker.

- [finding] The public map builds its markers once per mount. Include voyage status in its React key so a scheduled departure removes the Romanian port illustration even when the first offshore fix is still pending.

- [finding] `portfolio-rebrand-ai.eval.yml` targets legacy section files; evaluate against the routed site architecture that `frontend/src/App.tsx` actually renders
- [finding] `backend_test.py` requires a live backend on `localhost:8001` — baseline capture fails without starting the API server
- [finding] Bootstrap created the mrw-sdlc scaffold for this project
- [finding] Keep generated project documentation in root `docs/`, not in `mrW-AI/`
- [finding] Supabase anon key is hardcoded in frontend/src/integrations/supabase/client.ts — this is expected for anon/publishable keys
- [finding] No .env.example exists — document required env vars before onboarding contributors
- [finding] Backend uses both .dict() (legacy) and .model_dump() (Pydantic v2) — standardise to model_dump()
- [finding] Front-end unit tests exist since 2026-11-16 for pure logic only: `cd frontend && npm test` (vitest; `src/lib/*.test.ts`). Pages and the map are still checked by hand in the browser
- [finding] VPS production serves `adrianpop.tech` from `/root/docker-compose.yml`, but the image is rebuilt from the separate repo checkout at `/root/APT/adrian-pop-consultant`
- [finding] Corrected 2026-11-16: the VPS copy at `/root/APT/adrian-pop-consultant` only looks dirty in git. It cannot fetch from GitHub, so its history is far behind while its files are synced copies of `main`; compare files with `main` directly (they matched) instead of trusting `git status` there. Deploys are file syncs from a clean export of the commit (`git archive`), followed by image rebuilds
- [finding] Shared VPS apps are routed through the external Docker network `root_default` and the central Traefik stack in `/root/docker-compose.yml`; new web projects should use unique Compose/router names and must not bind host ports 80 or 443
- [finding] VPS host security posture observed 2026-08-16: UFW inactive, SSH root/password login enabled, several app/database ports bound on all interfaces, fail2ban active, unattended upgrades active, and a system restart pending
- [finding] `frontend/nginx.conf` has a regex location for static file extensions (js, css, png, jpg, ...) that wins over the `/api/` prefix, so an API URL ending in one of them is served as a missing static file; voyage photos are therefore at `/api/voyage/photos/<id>` with no extension
- [finding] The voyage tracker (`docs/VOYAGE.md`) was deployed on 2026-11-16, back end included (new route and service files, `Pillow` in requirements); a frontend-only deploy is no longer enough for this site
- [finding] Deploy order matters: rebuild the back-end image before new back-end code reaches a folder the running container reads, and recreate the front-end containers after the back end, because their nginx resolves `portfolio-backend` once, at start
- [finding] A healthy `/health` does not prove the API can use its database: it only pings. After a deploy, request `/api/voyage` (it reads the database) and expect 200
- [finding] Leaflet (1.9.4) markers: the marker's element does not exist until the map has a view, so `getElement()` right after `addTo()` can be undefined; attach DOM listeners in the marker's `add` event. Markers are focusable but do nothing on Enter or Space unless the code adds it
- [finding] A Radix `Dialog` opened from code (no `DialogTrigger`) does not hand focus back on close; do it in `onCloseAutoFocus`. And render its content from a kept copy, or it fades out as an empty frame
- [finding] The API publishes no position for an entry written before departure or after landfall. Since 2026-11-16 the page still draws the newest such entry from each port on the map, just below the port's dot (front end only; the API is unchanged). Before that, the map had nothing to click until departure, which the user read as "the new version is not live"
- [finding] Testing in a hidden Browser pane: CSS animations never finish there, so a closing Radix dialog never unmounts and looks "still open". Inject a style that switches animations and transitions off before testing open/close behaviour
- [finding] Leaflet draws a route as straight legs on a Mercator map, so anything measured "against the planned route" (nearest point, bearing of a leg) has to use Mercator geometry too. Great-circle bearings or a flat lat/lon sheet disagree with the drawn line by several degrees and miles on a long leg. Test such maths against a brute-force search along the drawn leg: tests where the boat is due north or south of an east-west leg pass with a wrong east-west scale
- [finding] When two parts of a page describe the same thing (a line on the map and figures under it), derive both from one value and one condition, or they will contradict each other in the edge cases (boat stopped, position old)
- [finding] A page that shows nothing until there is data reads as broken. Before departure the voyage page now has a "The plan" panel (planned distance, departure, forecast for the port of departure); when adding a data-driven panel, decide at the same time what its empty state shows
- [finding] Key handlers added to a dialog (`onKeyDown` for the arrow keys) must ignore the key when Alt, Ctrl, Cmd or Shift is held, and must think about what has the focus: a focused element that the key press removes drops the focus onto the dialog's root
- [finding] An effect keyed on "the open item's id" also runs when the id becomes null on closing, while the content is still mounted for its exit animation; guard it
- [finding] `nc -z` port checks from the development Mac report every port as open, even ones nothing listens on; confirm on the server with `ss -ltn` or with a real HTTP request
- [finding] The voyage pages are in English and Romanian since 2026-11-16. Texts: `frontend/src/lib/voyageMessages.ts`; pages use `useVoyageTexts()` (`t`, `rich`, and formats for numbers, dates, compass points, positions). The older `useTranslation` hook and `TranslationProvider` belong to the pre-routing site and are not mounted anywhere; do not build on them
- [finding] A new visible text on a voyage page goes into both languages in `voyageMessages.ts`. `npm test` fails when the two sets differ, when a placeholder differs, or when a server sentence (`HTTPException(..., "...")`) has no Romanian text in `SERVER_TEXT_RO`
- [finding] Anything a callback needs from the language hook that would otherwise change the callback's identity (and so re-run an effect that refetches or resets a form) is read through a ref: see `textsRef` in `VoyageAdminPage.tsx`
- [finding] The site's sticky top bar is not rendered on `/voyage*` (`SiteLayout.tsx`); offsets on those pages must not assume its height
- [finding] The crew log's offline worker (`frontend/public/voyage-sw.js`) saves a page only when the page that reported its files is the same build as the page on the server. Before 2026-11-16 a visit answered from the saved copy after a deploy left the new page saved with the old scripts, and the log would not open offline. `frontend/src/lib/voyageServiceWorker.test.ts` runs the real worker against a pretend browser and server; extend it when the worker changes
- [finding] The key `language` in visitors' localStorage is polluted: the site's older switch wrote "EN" there for everyone between 2025-08 and 2026-04. The voyage pages keep their choice under `voyage-language`
- [finding] A field added to a settings form must survive a save from a page loaded before the field existed (an open admin tab, or the log's saved offline copy): make it optional on the server and keep the stored value when it is not sent (`_romanian` in `backend/routes/voyage.py`)
- [finding] Open-Meteo counts every location in a multi-location request as one call (free tier: 10,000 a day, 5,000 an hour, 600 a minute per IP; over it, HTTP 429). Its bounding-box mode works only with a named model and returns every model cell in the box, each counted: unusable for an ocean
- [finding] In a zsh command never name a loop variable `path`: it is tied to PATH, and every command after it is "not found"
- [finding] On the voyage page `clockOffset` changes with every data refresh (every five minutes). A `useCallback` or effect that depends on it is rebuilt each time, which silently restarts any longer timer. Keep such callbacks free of changing dependencies (`loadSea` in `VoyagePage.tsx`)
- [finding] The map forecasts (waves, wind) are generic "layers": the server sends `value`, `direction`, `extra` and a `scale`; `frontend/src/lib/seaField.ts` knows nothing of what they mean except the colour scales. A third layer needs an entry in `SEA_LAYERS` (server), `SEA_SCALES` and the texts
- [finding] Anything that costs calls to the weather service is guarded on the server by tests that were checked by planting the mistake (gap between fetches, recall after a restart, late answers for a changed route, deadline). Keep that habit when touching `_sea_body` or `_refresh_sea`
- [finding] When replacing a block of a large file by start and end markers, check the end marker is the first thing after the block: a far-off marker silently deletes everything in between (it happened once; `tsc` caught it)
- [finding] Voyage API tests need no services: `.venv/bin/python -m pytest tests/test_voyage_api.py -q` (in-memory MongoDB; set `VOYAGE_TEST_MONGO_URL` to run them against a real one)

- [finding] Deckfin ships as a standalone Vite public directory. Use a normal anchor to /deckfin/ so the browser loads its own document instead of the React Router fallback.

- [finding] Deckfin hardware is a prototype. The P0 CAD model is for unpowered fit checks only. Keep the Pocket and Link tables in sync with deckfin-bom.csv and run node --test tests/deckfin.test.mjs after changing either.

- [finding] Package the Deckfin Cloud activity UI with deckfin-cloud/build.py. Keep raw recordings and GPX files out of the public bundle.

- [finding] Deckfin Cloud frontend releases must retain all existing Docker network attachments. Validate static routes in isolation and reload the running nginx frontend.

## Archive

### FINDING-4: Separate the simulated watch from the real ship’s log
**Date** 2026-12-19

Deckfin simulations use local IndexedDB and a dedicated static page. Check that viewing an earlier frame disables live log actions and that printing in another simulator view never includes stored notes.

### FINDING-3: Eval criteria lagged behind the routed-site migration
**Date:** 2026-04-22
**Context:** End-of-run evaluation for `portfolio-rebrand-ai`.
**Detail:** `mrW-AI/plans/portfolio-rebrand-ai.eval.yml` still points at legacy files like `HeroSection.tsx`, `ServicesSection.tsx`, `Index.tsx`, and `Footer.tsx`, but the live app now renders the routed site from `frontend/src/App.tsx` and `frontend/src/pages/site/*`. Eval conclusions must therefore be made against the rendered architecture, not the stale file map.

### FINDING-2: backend_test.py needs a live backend server
**Date:** 2026-04-22
**Context:** Pre-run baseline capture for resumed `mrw-run`.
**Detail:** Running `.venv/bin/python backend_test.py` writes a valid baseline file, but all checks fail with connection errors unless the backend is already serving on `http://localhost:8001`. Direct `TestClient` verification is more reliable for route-level task review when the stack is not running.

### FINDING-1: Unresolved merge conflict in server.py
**Date:** 2026-04-22
**Context:** Detected during ingest analysis of `backend/server.py`.
**Detail:** Lines 60–141 contain a `<<<<<<< HEAD` / `=======` / `>>>>>>> deb71a9 (Sync: server changes)` conflict. The HEAD side adds routes directly to `app` (with duplicate middleware/logging setup); the deb71a9 side is the clean version with proper lifecycle hooks only. The conflict must be resolved before any backend task — the file will fail to import as-is.

### FINDING-0: Initial scaffold
**Date:** 2026-04-22
**Context:** Scaffold installed by mrw-bootstrap.
**Detail:** Framework scaffold created. Project documentation belongs in root `docs/`.

### FINDING-5: Keep GPS analytics separate from raw recordings
**Date** 2026-12-19

A GPX can have no speed at its first fix. Pick the default graph from the channels present across the track. The Cloud service exposes only cloud.js and cloud.css beside its HTML, so bundle the analysis module into cloud.js. Keep raw Black Box review local and turn off external map tiles before loading a new private recording.

### FINDING-6: A working frontend can have multiple network endpoints
**Date** 2026-12-20

The first Activity release stopped after validating the existing files because its preflight assumed a single network. The regression test exercises a frontend with multiple network attachments and verifies rollback without recreating the container.

### FINDING-7: Resolve the active nginx file before updating Deckfin
**Date** 2026-12-20

The frontend contains a stock /etc/nginx/conf.d/default.conf while the active Cloud proxy lives in /etc/nginx/nginx.conf. Match the route in `nginx -T` and use the same path for validation, image creation, reload and rollback.

### FINDING-8: Distinguish course over ground from heading in replay
**Date** 2026-12-20

Strava GPS points provide course over ground. Only draw a bow heading when a true heading sensor reading is present. The V3 deployment keeps the original running frontend container while updating the image tag. Follow-up releases must independently verify the image and the running files and save both identities for rollback.

### FINDING-9: Keep demo voyages and repeated imports out of totals
**Date** 2026-12-20

Cloud uses the simulation source for both Strava imports and simulated voyages. Identify seeded GPX records using the existing label format. Compare timestamps and coordinates before uploading a track because browser and seeding tools may generate different IDs and derived readings for identical GPS fixes. Verify overview totals using the four private tracks outside Git.

### FINDING-10: Keep estimates separate from logbook evidence
**Date** 2026-12-20

A change of course alone cannot identify a tack or a gybe. Unknown SOG alone cannot establish a stop. A non-increasing timestamp makes the endpoint-to-track ratio unreliable. Keep planned passage distance and eligibility manual. Historical weather uses an explicit archive link and local JSON import to preserve the same-origin rule for Cloud API requests.

### FINDING-11: Separate account grants from voyage crew
**Date** 2026-12-20

An invitation creates an independent member account. A named owner-to-member grant is required on each shared read, including the voyage list, individual track, passage log and device status. A crew name alone conveys no access. Keep boat and crew as voyage snapshots. When copying the crew to another passage, leave the original notes and logged mileage behind. Normalize the voyage key, check account identity and row versions on save, and never migrate local-only reviews into a shared account.

The sharing UI requires the matching Deckfin service. The release preserves the existing data volume, tests the additive schema on a temporary database and keeps a separate checked backup. Reverting the frontend alone does not revoke service access.

### FINDING-12: Crew membership can precede registration
**Date** 2026-12-20

Give each invitation a separate crew reference. Reuse it across voyages without copying the registration link or email into the logbook. Assign legacy pending invitations only when the owner is unambiguous. Scope invitation display, selection and revocation to that owner. Registration updates status without granting access to the logbook.

Multi-leg edits use a single versioned batch to preserve each leg's own dates, mileage, eligibility and notes. Check the resulting group for consistent boat and crew and reject stale edits. Test both rejecting and accepting the replacement of an existing crew.

### FINDING-13: Render the adventure from saved trip membership
**Date** 2026-12-20

Group by the saved sailing trip ID. The server requires a common boat and crew across the group, so one roster represents all legs. The editor displays two crew categories while preserving previous labels on unrelated updates. Crew moments belong to individual legs. Only explicit highlights appear on a card, keeping the general log notes off the overview. Sort replay links by time while retaining the map's original colour index.

### FINDING-14: Keep future plans independent of recorded voyages
**Date** 2026-12-20

A plan has no GPS points and is visible only to its owner. Attaching real tracks converts the plan atomically using version checks. Preserve the ID on single-leg edits, allow detaching that leg explicitly, and leave GPS mileage unconfirmed. Plan-only saves must not advance the version of an unrelated open log draft.

Default to tiles on each authenticated map and keep the attribution visible. A local recording retains the opt-in behaviour and must not overwrite the Cloud map preference.

### FINDING-13: Adventure access is resolved from the logbook, not copied
**Date** 2026-12-20

Adventure members never use the account-level endpoints. `service/adventures.py` builds an allowlisted view from the owner's current legs on each request, so regrouping legs cannot leave stale access. Keep new member-visible fields in that allowlist and add them to the secrets check in `test_adventures.py`. Both invitation tables share one link hash: revoking in Administration must close the adventure link too.

jsdom reports `document.hidden` as true unless `pretendToBeVisual` is set, which silently skips every visibility-driven refresh in UI tests.

### FINDING-14: Photo positions are derived, and metadata is stripped twice
**Date** 2026-12-20

A photo stores its time and, only if its author chose one, an exact position. The position on the track is computed on each read from the legs currently in the adventure, so a removed leg takes its positions along. The browser re-encodes photos and the server also drops APP1, IPTC and comment segments. Nginx limits Cloud requests to 2 MB, so full-size originals would need a chunked upload.

Pillow 9 silently drops EXIF sub-directories set on a new `Exif()` object. Build the EXIF bytes by hand when a test photo needs capture data, and check that the file has it before blaming the parser.


### FINDING-15: Cache by identity, not by version
**Date** 2026-12-20

A cache keyed by a leg's point count kept a full copy for every new fix of a live device and could exceed the container's 512 MB. Key it by the leg and replace the entry when the version changes. Thin positions to one per 0.0001 degree square before holding them.

Colours used by canvas drawings do not follow CSS. Route them through `ui/theme.js`, and keep the two light blocks in `cloud.css` identical.

### FINDING-16: Count hours, not recordings
**Date** 2026-12-20

Lifetime mileage is deduplicated by time, because one person is on one boat at a time. Comparing files or names misses a second phone on the same boat. Keep `passport.measure` in step with `Activity.segment` and `Sailing.summary`; the parity test runs both on one track.

### FINDING-17: Private notes need their own table
**Date** 2026-12-20

Log notes of an account are readable by its account viewers, and memories by the crew. Personal reflections therefore live in `passport_legs.journal`, which only `passport.view` returns, to its own person. Test a private field against every endpoint of every other role, not only the page that shows it.

### FINDING-18: Moving a personal entry must end in exactly one entry
**Date** 2026-12-20

`UPDATE OR IGNORE` on a person's entry leaves the old row behind when the target exists, and it then counts again. Merge the rows, delete the old one and refresh its snapshot. Test every move with an entry on neither, one and both sides, and after the source or the access is gone.

### FINDING-19: Keep logged passages separate from voyage mileage
**Date** 2026-12-20

A passage can already be included in a longer log entry, even outside its recorded dates. Keep its explicit passage-only flag, preserve logged and planned distances separately and suppress extra days, hours and mileage. Use the same ten-year window for tidal totals and the held-mileage explanation. A zero LOA is unknown. A derived length flag must be cleared when changing boats.

### FINDING-20: Cloud image sources have two policies

The local Cloud service and the deployed nginx exact locations each supply a CSP. Check both when adding map layers. Updating only the JS leaves the new map provider blocked in production. Test fresh installation, static upgrades with and without policy changes, and rollback.

### FINDING-21: One list, one total
**Date** 2026-12-20

The app had two things called Logbook and a headline of GPS miles only, so 2,000 logged miles looked missing. Show a person's trips in one place, with one figure that says what it is made of. Put details such as passages and duplicate lines inside the trip they describe, and offer the decision next to the problem.

### FINDING-22: A list, a thing and its parts are three pages
**Date** 2026-12-21

Each phase added its feature to the page that was open, until one page held the list, one opened trip, lifetime totals and settings, with the same action offered in several places. Give each feature one home by asking what it belongs to: the account, a trip or a leg. When reorganising, take every control of the old page and check in a browser that it is visible somewhere in the new one, for each role: owner, crew, guest, shared account and archive. Clear the previous item before loading the next, or an action can reach the wrong trip.

### FINDING-23: Text over a photo needs its own surfaces too
**Date** 2026-12-21

The cover sets light text for both themes, but a menu inside it took its white panel from the light theme, so the More menu was white on white in production. When a block overrides text colours, override every surface used inside it. Checking screens by eye missed it, because the demo has no cover photo. Scan the contrast of all visible text on every page in both themes, with menus and dialogs open and a cover set. Symbols such as ↕ and ↗ also need U+FE0E, or iPhones draw them as emoji.

### FINDING-24: Never key money on a name
**Date** 2026-12-21

Shared expenses first stored names and matched them on every read. Inviting a second Adrian then moved the owner's payment to the newcomer, and similar spellings merged two people. Store a stable key, keep the name as a label, and ask when only the person can know, such as which crew line is the owner. Test identity by changing the people after the money was written: invite, namesake, rename, leave, correct the answer. After a failed save, never adopt the newer version while the form still shows the older figures.

### FINDING-25: Calls to a slow provider stay outside the request and the database
**Date** 2026-12-21

nginx waits 30 seconds for the Cloud service and every write action holds the SQLite write lock. A model can take minutes, so an AI answer runs in its own thread, with no database open, and the page polls for it. A new service module must be added in four places: `build_sharing.py`, the `cp` and the Dockerfile in `service/update.sh`, and `test_package.py`; after its first release, also to the baselines in `update.sh`. Send calculated figures rather than raw tracks to a provider, and show the person exactly what leaves.

### FINDING-26: A sentence about a track needs adversarial tracks
**Date** 2026-12-21

The leg summary passed its first tests and still called short tacking a stop, hours at anchor "No stops", and a slower new course the price of a turn. Speed worked out from positions is noise at anchor, so stillness is judged by displacement over three minutes. Test every statement against synthetic tracks whose truth is known: anchorage with GPS wander at 1 to 30 s, short tacks, light air, dropouts, stray positions, dock blips, recorder pauses and triangular courses, plus random ones. Each fix here broke an earlier case, so keep all of them as tests.

### FINDING-27: A correct figure that cannot be checked looks wrong
**Date** 2026-12-21

The owner doubted a split that was right: combined debts showed a payment larger than any single share, with nothing to explain it. Show how a balance is made up next to it. The form also carried over the last split, which quietly left someone out of the next cost; a default that excludes people must be visible or absent. In the same way "no tacks" meant that the wind was unknown. Say what is missing and ask for it.

### FINDING-28: A weather model is an opinion
**Date** 2026-12-21

For one hour off Tenerife, two Open-Meteo models gave wind from 99° and 229°, and a point near Gran Canaria got the 13 °C of its mountain until the request asked for the sea cell. Show model weather as an estimate with its source, ask for `cell_selection=sea`, and never let it overrule what someone aboard says. Try a provider's real answers before building on them.

### FINDING-29: Open every menu on a phone
**Date** 2026-12-21

More on a leg and + Add leg opened at the bottom of the page on phones, out of sight, because `.menu` was `position:static` below 700 px and only the trip header happened to have a positioned parent. Reachability checks had set `open` and looked for visibility, not for a place on the screen. After opening something, compare its rectangle with the viewport.

### FINDING-30: A feature inside a tab needs a door where people look
**Date** 2026-12-21

After the trip got its own pages, photos could only be added under the form in Memories, and the owner could not find it. Put the few things people do with a trip, such as adding photos, on its header, and let them lead to the place where the result appears. The same person read raw JSON to learn what is sent to a model: say it in words first.

### FINDING-31: Look at a map layer before adding it
**Date** 2026-12-21

EMODnet's prettiest tiles carry no figures, its colourful ones hide the coast, and its lines turn into a white band below zoom 7. Only drawing the candidates over the real base map in several places and zooms showed that relief multiplied into it, with lines on top, was the useful one. Write down what the data leaves out as well: its first line is at 50 m, exactly where a skipper starts to care. And a new control must be optional for the script, because during a release the new script can meet the previous page.

### FINDING-32: One limit per address is not a limit per person
**Date** 2026-12-24

Behind nginx every visitor can look like one address, and a shared address can hold a whole crew. Count failed sign-ins per account as well as per visitor, take the visitor from a header that only the proxy can set, and answer the same for an account that does not exist.

### FINDING-33: A rule written in two languages drifts
**Date** 2026-12-24

The browser and the service both decide which GPS miles are plausible. They disagreed, so the same voyage had two lengths. Test both against the same tracks, and store the version of the rule beside a stored measurement so that it is worked out again when the rule changes.

### FINDING-34: What exists only on the server is lost at the next rebuild
**Date** 2026-12-24

The Deckfin route lived only in the running nginx container. A rebuild of the website would have removed it. Production configuration belongs in the repository, and a backup on the same machine as the data is not a backup.

### FINDING-35: Style after structure, and look at every page
**Date** 2026-12-24

The redesign is one layer, `look.css`, after the old stylesheet, and `build.py` joins the two. That kept every feature and its tests. Tests passed while empty round buttons, an oval ring and a label the colour of its background were on the screen: jsdom draws nothing. Capture each page, dialog and role in light, dark, phone and desktop, and look. Ask one question once, where it arises (the day of undated photos, your name in the expenses), instead of leaving a repair for later.

### FINDING-36: A nicer way in needs the guards of the old one
**Date** 2026-12-24

The review of the redesign found old gaps made easy: leg chips above an open form lost its text in one tap, Cancel deleted a new memory, and "All days" replaced every answer. Before adding a shortcut, ask what it can destroy. A rule for wide screens also beat the one that hides a tab's content, so check what is visible per tab at desktop width too. `test_previous.cjs` boots the live page (`release/previous.html`) with the new script; replace that file after each release.

### FINDING-37: The server deletes unused images every night
**Date** 2026-12-24

`/etc/cron.d/docker-image-prune` removes every image that no container uses and that is older than a day. The tag that the release keeps for the frontend, and the images that its rollback needs, were gone, so a release stopped halfway and restored itself. `publish.sh` now takes a missing image from the running container and keeps both images through containers that never start. Look at scheduled jobs on a shared server before relying on something staying there.

### FINDING-38: An instrument must look like the instrument
**Context**: The first 3D compass put a small boat in place of the needle. The owner rejected it and asked for a classic compass with a lid.
**Rule**: When the request names a real object, draw that object. Add an idea of your own only as a question, not as the result.
**Also**: A bearing chart must not join 359° to 1°. Break the line where two samples differ by more than 180°.

### FINDING-39: One word for one thing, and a test that reads every text
**Context**: The audit counted four words on screen for the same thing: trip, voyage, adventure, passage. The first pass renamed them by hand and still left "2 voyages not confirmed" in the Logbook, a file called `deckfin-past-voyages.csv` and fourteen answers of the service.
**Rule**: On screen a trip has legs, a GPS file is a track, a logbook line is an entry, a passage is the Yachtmaster term. `tests/deckfin-theme.test.mjs` reads the page, the strings of `ui/*.js` and the refusals of `service/*.py`. A new text goes through it without any step.
**Also**: A string in code is not always text for people. `Adventure not found` is an answer of the service that the page compares with; renaming it on one side broke `test_crew`. Before renaming a string, search for it on the other side.
**Also**: A renamed column of an export must still be read by the import of the same app. `Leg` was added to the names `ui/pastlog.js` accepts.

### FINDING-40: Edit a thing on the page of that thing
**Context**: Edit on a sailed trip opened the page of its first leg and the form of that leg. The owner of the trip lost the place and saw fields of one leg.
**Rule**: An edit opens over the page it was asked from and holds only what belongs to that thing. The trip form holds name, boat, crew and which legs; miles, days and notes stay on each leg.
**Also**: A form that writes many rows through a shared helper can change a field it does not show. `Passage.applyBoat` cleared "under 24 m" on every leg when the registration was corrected. The independent review found it, not the tests. For every row a form writes, list the fields it does not show and test that they stay.
**Also**: A flag such as `saving` must fall as soon as the save is through, not after the page is drawn again, or the next press does nothing.

### FINDING-41: Tabs before figures, explanations behind one line
**Context**: On a phone the tabs of a leg (Analysis, Charts, Moments, Details) came after the totals, about two screens down, and three long paragraphs of explanation stood on every tab.
**Rule**: What changes the page stands right under the title and stays in reach (sticky on a phone). A press on a tab that sits low brings its content into view. A long explanation is folded behind one quiet line that says what it is; a warning such as "Never for navigation" stays in that line, in sight.
**Also**: A tab with nothing to show is not offered: Polar and sea is hidden for a plain GPS track.

### FINDING-42: A figure from a rule book is read at its source, dated, and kept in one place
**Context**: The owner asked for all RYA levels (Day Skipper, Coastal Skipper, Yachtmaster) with only his own goal on screen. The Offshore figures were scattered: a list in `ui/log.js`, and 2500 and 1250 typed again in `ui/logbook.js` and in two headings.
**Rule**: The figures of every level stand once, in `ui/log.js`, with the address of the RYA page and the day they were read. Every screen asks `DeckLog.targets(goal)`. Do not write a figure from memory: two course addresses given from memory answered 404, and the Offshore page states no night hours.
**Also**: Do not offer a level whose rule the app cannot count. Yachtmaster Ocean asks for 200 miles more than 50 miles from land; Deckfin does not record that, so the level is not in the list.
**Also**: Right after sign-in the app settles on Trips and closes a page opened meanwhile; a Passport opened in that second can stay on "Reading your trips". Seen in the test of the goal, not fixed yet.

### FINDING-43: Hiding a block hides everything that block says
**Context**: To shorten a leg page, `#scope` and `#myLog` were hidden outside Analysis. `#scope` is also the only place that says "Showing the last 20,000 samples", and `#myLog` is the main action of a shared leg. The independent review found both.
**Rule**: Before hiding an element by a rule of style, list every text the code can put in it. A warning and a main action stay on every tab.
**Also**: A sticky bar needs a `scroll-margin-top` of its own height on whatever is scrolled into view below it. An `order` rule on `:last-child` stops matching when the last child changes its tag.
**Also**: A button drawn before a save holds the old name. A form reads the name from the saved data when it opens, not from the button that opened it.

### FINDING-44: Check that a box is seen before feeding it
**Context**: The goal was also wired into the box of targets on the page of a leg, with a copy in the browser and a test. That box is hidden for everyone who is signed in (`$('localGoals').hidden=!archive`). The test read the text of a hidden element and passed. The independent review found it.
**Rule**: Before changing what an element shows, find who hides it and when. A test of the page asserts that the element is shown, not only what it says.
**Also**: `until(name, async()=>…)` returns at once: a promise is truthy. Await the value, then assert.
**Also**: A control that saves on change stays enabled while it saves and the last choice wins; a disabled select loses the keyboard. A write bumps the same counter a late read checks, or the late read draws the old value back.
**Also**: With the new script, a page of the previous release keeps its own fixed heading. If the heading cannot follow new data, the data must not either.

### FINDING-45: Folding a field away must not hide it from the flows that ask for it
**Context**: The past trip form moved the boat length under "More details". "Enter a length" in the Logbook and "Tidal waters" both need that field, and both then led to a form that did not show it. A new trip from single sails was prefilled with the boat and crew of a sail that was not ticked, and saving wrote them over the ticked one. The independent review found both by running them.
**Rule**: Before a field goes behind a closed line, list every button and message that sends the person to it. Each of them opens the line, and the one that names the field puts the cursor in it. A value inside that cannot be saved opens the line too.
**Rule**: A form that writes one set of values over several records is prefilled only from a record the person chose.
**Also**: A list that is drawn again after each change keeps what the person opened: read the open state before replacing the node.
**Also**: A text that depends on a state reads the state, not the words another element happens to show.
**Also**: The start of the app draws the first page only for someone who is still on it. A shared view always opens on what was shared.
**Also**: Strava's API policy, read on 2026-12-25, limits kept data to seven days and bars use with AI features. A lasting import takes the person's own export file, not the API.

### FINDING-46: One invitation is one record, and a label says what the count says
**Context**: Sailing schools, stage 1, and three fixes in the Passport. A school link from the administrator of Deckfin was written twice: in the school's own table and in `invites`, so it could open an account. An independent review then used one link for two people, opened an account after the link was cancelled on one side, and found it listed on the Account page as a nameless crew invitation after a restart. In the Passport, a passage showed "counts" while the target ignored it, because the list and the target used different rules (the target also asks for the past ten years).
**Rule**: A thing that can be used once lives in one table. Another flow that needs it reads that table in its own transaction; it does not get a copy.
**Rule**: A label next to a number is computed by the rule that makes the number. When something stays out, say which rule kept it out.
**Rule**: When a count shows 0 and the person has the entries, the page says what each entry lacks and takes the missing value where the entry is listed. A reason in small print under a closed line is not an answer.
**Also**: What a group may read of a person's data is checked again when the person leaves. A school keeps a sailed trip as it was that day; it does not go on reading the logbook of someone who left.
**Also**: A rule such as "keep one admin" has more than one way around it: an admin can also be disabled from elsewhere. Give the state a way out (take over, delete) instead of trusting every door.
**Also**: A page opened while the app is still starting must be on the list of pages start-up leaves alone. Each new page is added to that list.
**Also**: A reading that started before a change is dropped when it answers after it.
**Also**: Tests for access use accounts that are disabled and people who lost their role, not only strangers. Removing a check from the code and running the tests shows whether a test would notice.
**Also**: In zsh an unquoted variable is one word. Captures for four screen sizes ran as four copies of the phone until the arguments were passed one by one.
**Decided here, open to change**: a school is a tab, not a switch between two spaces; a school link lasts seven days; a plan with open dates may be given to a school; the owner can still move the dates of a school trip afterwards.

### FINDING-47: The end of start-up must not move someone who already went somewhere
**Context**: After the release with schools, the crew page test failed about one run in ten. Start-up ends by showing the list of trips. Someone who had opened a leg while start-up was still reading the account list was thrown back to that list. The gap was old; one more request at start-up (the schools) made it wide enough to see. The same family: a second reading of the schools replaced the first, and the page that waited for the first was left without an answer.
**Rule**: Whatever start-up does last, it asks first whether the person already chose a place: a leg, the Logbook, the Passport, the Account, the School. Each new page and each new way to open one is added to that question.
**Rule**: Two callers that read the same thing share one request. Dropping the older answer is right only when a change came in between, never when the newer caller is still waiting.
**Also**: A test that fails one run in ten is a finding, not noise. Run it on the commit before the change: eight clean runs there showed the change had made it worse.
**Also**: A test of a race holds the slow answer itself and lets it go when the step is ready. A fixed delay passes on one machine and proves nothing on a slower one. Put the hook in before the code can reach the request.
**Also**: Run every suite after the release is pinned, and before saying the release is done. The pin was right; the flake showed only then.

### FINDING-48: When the person's own figure is the truth, a recording is a picture of the trip, not a second count
**Context**: Tracks from a watch for trips already typed into the logbook. The watch was often started late, so the typed miles are right and the track is short. The owner's rule: every track belongs to a trip he logged; no new logbook trip, no miles twice. Built as a third answer to "same days": the logged line keeps its figures (`leads`), and recordings on its days draw the route and count nothing. An independent review then broke the first version in five ways.
**Rule**: When two records describe the same sailing, ask which one the person trusts, and let that one count. Do not doubt a typed figure because a sensor shows less: ask why first. Here the answer was one sentence.
**Rule**: An import in several steps does the step that makes the data safe first. The first version sent the tracks and marked the logged trip last: a dropped connection left 270 logged miles waiting and 30 GPS miles counting. Marked first, every failure leaves the totals as they were, and the same files again finish the work.
**Rule**: When one thing stops counting, look at what was waiting behind it. Lines that waited for a recording started to count when that recording became a route. A thing that stops counting still stands in the way.
**Rule**: Take hours, not whole legs. A leg that only starts on the last logged day lost two days sailed outside them. The service already gives every hour to one recording; the logged trip now holds the hours of its days in the same list.
**Also**: A typed leg has no hours. It is matched to a leading trip by the test that already matches a logged line to it (same miles or same harbours), so a different sail of that day still counts.
**Also**: A key that silences other data needs a limit: a line with a slip in the year would have covered ten years of recordings. `leads` is refused over 92 days.
**Also**: A key the service refuses to lose must be sent as false, not deleted, when the page turns it off.
**Also**: A test whose account has no data proves nothing about that account. The "only its own account" test passed with a member who had no legs.
**Also**: A test that waits for a message must clear the old message first: two imports that say the same sentence looked finished at once.
**Also**: Strava closed the door for over 15 minutes after about 50 quick requests. One request every 3 seconds went through 56 files without a refusal. Files from there are data: kept outside the repository, read with `python3 -I`.
**Also**: `test_crew.cjs` timed out once at "confirmed" while 25 suites and a browser ran together; six runs alone and three more full rounds were clean. Not explained. If it shows again, it is a finding of its own.
**Known limit**: days are UTC days everywhere in the passport. East of Greenwich a track started in the first hours of the first logged day can be left out of the import, and is listed. West of it an evening sail before the trip can lose its last hours to the trip.
**Decided here, open to change**: the tracks of one logged trip form one trip under Trips, named after its place and first day, so the route has a map and a replay; the Trips page shows GPS miles there while the Logbook keeps the logged figure.

### FINDING-49: A name from an outside service is a suggestion, and a list that fills itself needs one save at a time
**Date**: 2026-12-25
**Context**: The owner had 38 stops shown as coordinates and asked for place names from geolocation. Built as `service/geocode.py` (asks OpenStreetMap's Nominatim from the server), `places-save`, and suggestions in the Passport list and in the form.
**What the first version got wrong** (found by the independent review, all fixed with tests):
- "Use" pressed twice, or "Use" with "Save all" right behind, saved the same stop twice. The extra place had no visits, so the page never showed it and nobody could delete it. Fix on both sides: one save at a time on the page, and on the service one position holds one place.
- A filter for "office" words, written without anchors, dropped real names: "Provincetown", "Marina Municipal de Lagos". A filter on words in names must name the exact shapes it removes, and must not touch the name of the thing itself.
- An answer of an unexpected shape was kept for 30 days as "no name here". Only the service's own "nothing here" may be remembered as nothing; everything else is a failure.
- A failed second request threw away a good first answer.
- A button that disables itself needs `finally`, or one refusal leaves it dead.
- The whole list was drawn again on every answer, every second or two: keyboard focus was lost each time and a press could land on a line just replaced. Now one answer changes one line, progress is said in one `role=status` element that stays on the page, and focus is put back after a redraw.
- The button sat inside a closed list, so with more than two stops nobody would find it.
**Rules that came out of it**:
- An outside service is asked by the server, with the least it needs (a position rounded to about 100 m, a generic client name, nothing about the person), slowly (one request every 1.1 s for everyone), and its answers are data: cut to length, checked for type, never trusted to have a shape.
- Nominatim refuses a client that does not say what it is (403 for a bare word). It gives the marina only with `zoom=18&layer=poi,natural,manmade`; `zoom=17` gives roads; `zoom=14` gives the town. `address.island` almost never comes, so the island stays for the person to type.
- A file of the page that is read before `cloud.js` cannot call `el()` while it loads: make such elements at the first drawing. The page died at start-up and the only sign was a test that timed out at "ready".
- A test that waits for "asking" on a fast stand-in is a race. Hold the stand-in's answers and release them one at a time.
- A capture script that waits for a button must be updated when the button moves, or it waits ten minutes on a page that finished long ago.
- `test_previous.cjs` failed in 2 of 4 full runs after it had printed PASS: the page was closed with a request still on its way, woke up without a document and threw. A fixed wait of 400 ms was the only guard. `ui_harness.cjs` now counts requests in flight and closes a page only when it has been quiet; three full runs of 27 suites were clean after that. This is likely what the unexplained `test_crew` timeout in FINDING-48 was about: more suites in parallel make every fixed wait shorter than it looks.
**Decided here, open to change**: the town wins over the suburb (Athens over a quarter of it is possible in a big city); a name in Greek letters is kept when the map has no Latin one; answers are kept in memory only; a stop in open water gets no name.

### FINDING-50: "No caching" was 30 MB of tracks at every start, and it grew with the feature shipped the same morning
**Date**: 2026-12-25
**Context**: The owner wrote that the main screen loads everything from zero each time. Measured in a real browser on a copy of his data: 123 requests at start, 60 of them `api/track`, 30.5 MB, one after another. The 56 tracks imported from Strava that morning (FINDING-48) had turned a small cost into a large one.
**Lesson**: a feature that adds many rows must be measured at the place that reads all of them. The import was proven on totals and screens; nobody opened the network tab on the main screen afterwards. Measure the start of the page (requests, bytes) after any change in how much data an account holds.
**Fix**: the trip list already names the state of a track (count and last time). The page asks for its own tracks under that name and the service lets the browser keep the answer; everything else stays `no-store`. Second start in real Chrome: 0 of 60 tracks from the network.
**What the independent review added** (all done, with tests):
- A track still being recorded would leave a full copy at every 15-second refresh: nothing younger than 12 hours is kept.
- The new page with the previous service got 400 for every track: the page falls back to the plain address once.
- A year of `max-age` bought nothing past the 7-day session and left tracks on disk after a password change elsewhere: 7 days, and a 401 for a session the service no longer knows tells the browser to empty its cache.
- The import checks compare a saved track with a file: they read from the service, never from a copy.
- The design stands on "points are only ever added". That is now written at the one INSERT and in the README.
**How to measure it**: Chrome's `Network.responseReceived` with `fromDiskCache` tells a kept answer from a network one; `requestServedFromCache` alone misses the disk cache, and counting requests counts both.
**Not done, and why**: the copy is separated between accounts by `Vary: Cookie` alone, so it does not survive a new sign-in (weekly). A key per account in the address would, at the price of copies that outlive the session; left for a decision. The three page files are still `no-store` (about 180 KB compressed per start): that header lives in the main site's nginx. Not verified on an iPhone: Safari's cache was not tested here.


### FINDING-51: Photos had only one home, the adventure; thirteen of fourteen outings had none
**Date**: 2026-12-25
**Context**: The owner asked to put photos from his own library on each outing. Only a recorded adventure could hold photos, and almost all of his sailing is past trips typed from the paper logbook. Turning those into adventures would have touched the miles he logged, which stand. He chose photos directly on the past trip.
**Lesson**: before preparing content for a feature, check that every place the content belongs to can hold it. The selection (139 photos, 14 outings) was finished before anyone asked where 13 of the outings keep a photo.
**A second lesson, on the selection itself**: a photo dated on a sailing day is not a sailing photo. About half of the pictures on those days were received through a chat app: food, memes, screenshots, documents. The owner had to say so. Sort by where a picture came from (camera or received) first, then look at each one, and leave out anything with papers, bills, numbers or passwords.
**Fix**: table `trip_photos`, private like the trip. Upload, picture and removal each check the owner. The files sit with the logbook pages, so the daily backup copies them and now checks each has its file. Removing a trip removes its photos; adding a trip to an adventure moves them there as Only me.
**What the independent review added** (no way for another account to see a photo was found; all below done, with tests):
- Photos were drawn only on the one line that describes a card. A trip changed to a passage only, or a second logbook line on the same card, kept its photos stored, counted and out of sight. Every past line now shows what it holds.
- A move cut off between copying files and writing the database left copies that refused every later try. The move now links the files under their new names and replaces what an unwritten move left. A photo whose file is lost no longer holds the trip back.
- After the upload the logbook is read again; when that failed, every Add photos button stayed disabled and the progress text stayed. The result is now said and the buttons freed first.
- The viewer opened again by itself when it was closed while a removal was on its way.
- One pick of 200 photos meets the limit of 120 a minute: the page now waits and goes on, stops after a refusal that asking again cannot change, and names at most three files.
- A status line that arrives in the page with its words already in it is not announced. The card is drawn first, the words written after. Inside the open viewer the card cannot be heard, so the viewer has its own line.
- Arrow keys with Alt, Ctrl or Cmd belong to the browser (the rule at the top of this file, missed again). A button that goes grey while it holds the keyboard takes the arrow keys with it: focus moves to Close first.
- The previous release removes a trip without knowing its photos. After a step back and forward they would stay unreachable and fill the allowance: cleared at start.
- The refactor of the logbook-page upload had moved a wide read ahead of the cheap checks and the rate limit. Put back after them.
**Not done, on purpose**: one picker that sends many photos each to its trip by date. Photos carried into an adventure count toward its limit of 1000, which the crew shares. When a camera wrote no zone, the photo's place among the others follows the camera's clock.
**Not verified**: a real iPhone, and a screen reader.


### FINDING-52: Photos put on a logged trip were out of sight in the trip sailed on it
**Date**: 2026-12-25
**Context**: After photos went on past trips in the Logbook, the same outing existed twice for its owner: the logged trip (with its photos) and the trip in Your trips made of its GPS tracks (with none). To give those trips a cover, the same picture had been uploaded a second time by hand, eleven times.
**Lesson**: when one event has two records, a thing added to one is expected in the other. Ask "where else will the person look for this?" before calling a place for content finished.
**Fix**: the trip shows the photos of the logged trip under Memories, in "From your logbook", for the owner of both only. The page draws it from the person's own logbook; the service sends nothing of it with the trip, so nobody else can receive it. A cover is taken with one press, after a question that says everyone with access to the trip will see it; the service then places one shared copy in the trip (`trip-photo-cover`). The private photo stays private.
**What the independent review added** (no way for another account to see a photo was found; all below done, with tests):
- The part stayed hidden when the trip was opened before the logbook had been read: nothing drew it again when the logbook arrived. Whoever reads the logbook first now tells the trip on screen, and the part asks for the logbook once.
- The question named one trip and the request was built from another variable. They could not differ today; the request is now refused unless the trip on screen is the trip in the question.
- A person who stepped to another photo while the request ran was told of a failure but not of a success.
- The page test passed without the three checks that keep the part to this trip and this owner. It now tries another trip, a crew member, and someone else's recording.
**The same gap, a third place** (found by the owner the same day): in the Passport a boat took its picture from a counted leg's own trip. A logged trip has none; the cover sits on the trip made of its recordings, which count nothing and were skipped. Eight of nine boats had no picture although their trips had covers. A boat now shows the cover of the latest trip sailed on it, through the logged trip's recordings, and otherwise the first photo kept on a logged trip (owner only). When a record has two forms, every reader of one form must be checked against the other: here the Logbook card, the trip and the boat list each had to learn it separately.
**Not done, on purpose**: a cover whose commit fails after the files were placed leaves two files without a row (no space as links). The same photo shows twice under Memories for a trip whose cover came from the logbook: once shared, once in "From your logbook".
**Not verified**: a real iPhone, and a screen reader.


### FINDING-53: Sailing schools, stage 2: opening sign-ups widened who reads a trip card, and the card held names from the crew list
**Date**: 2026-12-25
**Context**: Stage 2 of the school module: boats and places on a school trip (a flotilla is a trip with more boats), sign-ups by students, a waiting list, and a record of deposit and rest received. Deckfin records payments and takes no money. Built from the owner's working design in the handover note and the prototype; he was away, so the choices below are mine and open to change.
**Lesson**: a feature that shows an existing card to a new audience must re-read every field of that card for the new audience. The card of stage 1 was written for staff and for the students aboard; it carried `lead` (every Skipper on the owner's crew list) and the crew count. Opening sign-ups showed it to every student of the school. My tests checked the new fields and never looked again at the old ones.
**A second lesson**: where two paths end the same thing, they must agree on what is lost. Taking a trip back was refused while people were signed up; a change of role, a removal or leaving took the same trip out and deleted its list and its recorded payments without a word.
**Fix**: a student who is not aboard reads only who of the school's staff leads a boat, and no name or count from the crew list. Only someone who is staff today is named as a lead or runs a trip. The owner of a trip with people on its list does not leave, is not removed and does not lose the staff role until they are taken off.
**What the independent review added** (no authorization hole on a write path; the two leaks of names above; all below done, with tests):
- After a refusal the page never read the school again, so "Someone else changed this trip" repeated forever, and "That boat is full" stayed true on screen. Every refusal now reads again, and the form of boats and price is drawn from what stands now.
- Payment flags could be locked in: price set to 0 after a payment, or a move to the waiting list with a deposit. Clearing is now always possible; a move to the waiting list with a payment is refused; the Payments part still lists such a record.
- A student could sign up on a trip whose plan was gone or whose owner's account was disabled.
- "Join the waiting list" stored a plain question. With every place taken, the person now goes on the waiting list and reads it as that.
- The page left the owner out of "Add a person" by name; a student with the same name could not be added. The service now says which member is the owner.
- Tests passed with several checks removed (owner must be staff, owner is not placed, a boat's own occupant in the full count, forged boat ids, deleting a school). Each now has a test; the page test now presses Withdraw, checks where the keyboard is, meets a version conflict, and looks as a non-running instructor.
**Decided here, open to change**: an admin of the school, not only the owner, may open sign-ups; a place in the school opens no trip (the owner still invites the crew); amounts are whole numbers in one currency per trip; a student withdraws only before getting a place; a trip moved to a later date takes sign-ups again; the papers and costs of a charter boat (firm, rent, security deposit) are left for a later stage.
**Not done, on purpose**: a sailed school trip that its owner takes apart leaves the season; its list stays in the database out of sight when a payment is recorded on it, and is cleared otherwise. Deckfin tells nobody anything by itself: a person given a place, declined or taken off learns it when they open the School tab.
**Not verified**: a real iPhone, a screen reader, and real people from a school.

### FINDING-54: Sailing schools, stage 3: a confirmation is a record about a person, and it was tied to the trip alone
**Date**: 2026-12-25 | **Area**: deckfin-cloud/service/school.py, journal.py, passport.py, ui/school.js, ui/passport.js, ui/logbook.js
**What was built**: after a school trip has left, who sailed with a person confirms their miles (`school_miles`) and marks skills seen on the water (`school_skills`). Both are kept under the person, with the names as they were, and stay when the person leaves, the instructor leaves or the school is deleted. A confirmation writes nothing into a logbook: the person adds it as their own line, which then says who confirmed. Every place that shows either says it is not an RYA certificate.
**Why the person adds it themselves**: the passport's own rule is that only what the person confirmed counts as experience. A school writing miles into a logbook would break that rule and count a trip the person had already typed a second time.
**Mistake**: the first version read and deleted `school_miles` by owner and trip only. A trip taken back and given to another school let that school read, overwrite and clear the first school's confirmation. A person taken off the list after a confirmation kept it in their passport with no way for the school to take it back.
**Fix**: a confirmation belongs to one school (`UNIQUE(school,owner,adventure,uid)`, every read and write names the school). While it stands, the person's place is not taken away: it is taken back first, the same rule as for a recorded payment.
**What the independent review added** (no hole on who may confirm; the two above; all below done, with tests):
- Double counting: a person who had typed the trip and then pressed "Add to my logbook" got two counted lines. The logbook now asks whether it is the same trip and marks the line that stands. A new line that is a twin of one already there marks that one instead of being skipped in silence; before, the page said "already in your logbook" while the notice said it was not, with no way out.
- The mark on a line compared miles only. It now says both where miles, days or role differ.
- The form took an empty "Sea days" as 0. The service took 1e-9 miles and more night hours than the days hold. Both now refuse.
- "Also for the others on this boat" stopped at the first refusal without saying who was saved.
- The form that opens with the confirmed figures did not say that this is not an RYA certificate.
- The trip of a disabled account, hidden from the school, still took a confirmation.
- "Miles to confirm" on Today had no end for a school that confirms nothing. It now asks for a month after the trip ended.
**What the second review added, on the competence record** (all done, with tests):
- The sheet of skills is one per person in a school, and anyone who could mark could also lower or remove what another instructor had marked: an instructor who puts a student on their own trip could erase the whole sheet, with no trace. A line is now changed only by who marked it or by an admin of the school; others add what they saw themselves. The page greys the lines of others.
- The Passport grouped by the name of the school: a school that changed its name showed as two, and two schools of one name as one. Both records now carry the key of the school.
- A logbook line with a confirmation could be turned into a leg of a recorded trip, and the confirmation then could never be added again. Such a line now stays a line.
- A new line with a confirmation was matched to a line by where that line came from, also after the person had corrected it into another trip. Only a line that says the same today is the same trip.
- "Take back" was offered for someone who had left the school and always failed. It is no longer offered: what was said about them is theirs.
- The form opened with the figures of an older reading after the school had corrected them. The keyboard fell off the question after the list was drawn again.
- Seven checks could be removed with every test still passing (a sheet read before the trip left, for someone on the waiting list, across schools; a skill no longer on the list; what a marked twin keeps). Each now has a test.
**Lesson**: a shared sheet that several people may write needs a rule for what each may undo, not only for who may write. "May mark" was checked; "may erase what a colleague marked" was not asked.
**Lesson**: a record that outlives its container needs the container in its key. "By trip" was enough while the list of a trip was the only reader; the moment the record went to the person, the trip could move and the record could not follow. Ask of every new table: what else can change hands while this row stands?
**Lesson**: when a person may add something to their own data from two sides (typed by hand, offered by someone else), look for the twin before writing. The page offered a button and never asked whether the trip was already there.
**Decided here, open to change**: an admin of the school, the staff owner of the trip, or the instructor leading that person's boat confirms and marks; nobody for themselves; only for someone with a place; from the first day of the trip on. The ten skills and the two levels (practised, on their own) come from the prototype and are fixed in the service. The sheet of skills is one per person in a school, not one per trip. The part of the trip is called "Sign off".
**Not done, on purpose**: Deckfin tells nobody anything by itself: the person learns of a confirmation when they open the School tab or their Logbook. The notice under Worth a look stays until the person adds the miles or the school takes them back. An instructor who runs a trip can put a student of the school on it and then confirm miles and mark skills in their own name: the record says who said it, the admin of the school reads it, and nothing reaches a logbook unless the person adds it. Staff who have a person on a trip read that person's whole sheet in the school. A person on the crew of the recorded school trip who adds the confirmed miles is asked by the logbook's own "same days as a recorded trip" question, not by the new one. A person who leaves the school before a trip is sailed frees their place; what was confirmed for them stays theirs, and the school can no longer take it back from its list.
**Not verified**: a real iPhone, a screen reader, an old page meeting the new server in a real release (covered by tests of the service and by guards in the page, not by a page test), and real people from a school.

### FINDING-55: The school code was split in four files with the access rules in one; the split itself changed one answer, and its own guard test claimed more than it held
**Date**: 2026-12-25 | **Area**: deckfin-cloud/service/school.py, school_access.py, school_places.py, school_record.py, ui/school.js, ui/schoolplaces.js, ui/schoolrecord.js
**What was done**: `service/school.py` (one file, three stages) became four: `school.py` (tables, the view, people, invitations, the season), `school_access.py` (who asks and what their roles let them do), `school_places.py` (boats, places, sign-ups, recorded payments), `school_record.py` (confirmed miles and skills). The page became `ui/school.js`, `ui/schoolplaces.js` and `ui/schoolrecord.js`, with what it offers to whom said once at the top of `ui/school.js`. No new feature, no new table, no change to any request.
**How it was checked**: every school read and write of the four service suites was run twice on the same data, by the committed code and by the new code, and compared in what it answers, refuses and stores (1182 reads, 961 writes). The reviewer added a randomized run of the same kind (37,352 reads, 14,807 writes, mixed roles, disabled accounts, raw role strings) and a comparison of the drawn page, old one file against new three files (about 97,000 comparisons of the document, the focus, the form values and every request sent). A real-browser walk of the whole school on a phone and a desktop, light and dark, showed nothing changed.
**Mistake 1, a changed answer**: the old code had two gates that looked alike. The list of trips showed a trip that takes sign-ups to `student and taking`; the question about a place let anyone through on `taking` alone and then said "Only a student of the school asks". Gathering them under one rule (`sees_trip`) changed the answer of `school-ask` for a member who holds neither a staff role nor the student role: 404 "Trip not found" where it was 403, or 200 for taking a question back. No request can write such a line (every write of roles goes through `role_list`), so it cannot happen on real data. My own comparison did not see it, because it only visits states the suites reach. The reviewer's truth table over role strings did.
**Decision**: the new answer is kept and pinned by a test over HTTP and a line in the table. A trip someone does not read in their list is not there when they ask about it; the old answer told such a person that the trip exists. A fifth role (alumni, stage 4) would otherwise have met this by accident.
**Mistake 2, a guard that claimed more than it held**: the README said the access test "fails when a role is looked at anywhere else". It failed for five ways and passed for ten others the reviewer tried (`reach(mine).get('admin')`, a role compared in a query, `u.get('role')`, a role name in a set, a role read inside `card()` of `ui/school.js`, which was not searched at all). It also searched three files named by hand. The search now takes every `school*.py` and `ui/school*.js`, knows those ways (they are listed in the test as `FOOLS`), and counts the six lines where the roles of other people are weighed. The README and the docstrings now say what is true: a net, not a proof, and the other files do weigh the roles of other people in six lines.
**Old gaps the review found on the way** (in code that did not change; each now has a test): the owner of a trip told to someone on its list after sign-ups closed; a revoked crew member counted as aboard; a trip that starts today; an invitation from a disabled administrator; a trip kept after its owner left; a missing field in a request; the text of the refusals; a disabled account in a school. On the page: "Miles to confirm" before "Waiting for an answer"; a student never offered as the lead of a boat; "You pay the school directly" for a price with no deposit; "Take back" for who runs a trip that was moved to a later day while a confirmation stands.
**Lesson**: "no behaviour change" is a claim about every state the code can be handed, not about the states the tests visit. Running the suites through both versions proves the suites agree. To compare two versions of a rule, enumerate the rule: all roles (also none, also unknown), all facts. It is cheap for a pure function and it found the one difference.
**Lesson**: when two checks look alike and one rule replaces them, write down the truth table of each before merging. They were alike for every valid role and different for the empty one.
**Lesson**: a test that says "nothing else does X" must be attacked before it is believed. Write the ways around it into the test as cases it has to catch, and say in the documentation that it is a net.
**For the next release**: `school_access.py`, `school_places.py` and `school_record.py` are not live. The `SUMS` list in `service/update.sh` holds the nine files that are; after the release that carries the split, add the three there, with `school.py` changed. `build_sharing.py`, `test_package.py`, the `cp` line and the `COPY` line already name them.
**Not verified**: the split has not been through a release, so the image with the four files was never built on the server (only the listings are tested, and an emulated start). A real iPhone, a screen reader, a real school with people.
