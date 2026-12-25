# Deckfin Cloud activity analysis

Build the UI and matching account service with `python3 -B deckfin-cloud/build_sharing.py /tmp/DeckfinTogether`. The standalone UI builder is for tests and previews only. Run `node --test tests/deckfin*.mjs`, `python3 deckfin-cloud/check.py`, `python3 -B deckfin-cloud/test_routes.py` and `python3 deckfin-cloud/test_release.py` from the repository root. Keep private recordings outside the source and deployment directories.

## Reading data

The cloud API currently returns time, location, speed, course, estimated significant wave height and roll. A missing measurement leaves a gap. Speed is in knots, distance in nautical miles, time in UTC. Average speed is GPS track distance divided by elapsed hours. Segments with intervals over five minutes are excluded and suppress the trip average. The server returns the last 20,000 points. The UI flags truncated tracks and limits summaries and exports to the visible window.

The north-up compass follows the selected sample. Orange shows course over ground (COG) in degrees clockwise from north. Local Black Box frames can supply true bow heading (HDT) in degrees via `hdt` or `headingTrue`, shown as a second teal arrow. The existing Cloud API and Strava imports only provide course. Missing readings hide the respective arrow.

Review locally reads a Deckfin voyage 1 JSON archive in browser memory. Additional available fields include water speed, wind, depth, trip meters, link state, radio counters, alerts and AIS targets. Enabling OpenStreetMap sends requests for tiles covering the viewed area. New local reviews start with map tiles off. Import Black Box writes only fields supported by the existing track API.

## Voyage analysis

Overview fetches GPX and device tracks on demand. The map highlights a voyage on hover or focus. Choose a voyage to open its replay. The speed map uses 2 kn intervals, with the highest band starting at 8 kn. Grey marks missing speed. Select segment anchors the current sample. Move the chart cursor in either direction and use Set end to pin the range. Clear returns to the full voyage. Time and distance axes use the same sample indices.

Import GPX accepts one timestamped track segment per file, up to 16 MiB and 20,000 points. Each timestamp needs a UTC offset. The browser computes speed and course, checks existing GPX fixes for duplicates, and submits up to 2,000 points per request. A failed transfer can leave a partial voyage. Reopen the same file to resume. Offline review keeps additional GPX tracks in memory until the page closes. Map tiles remain optional.

## Sailing intelligence

Replay computes a solar day/night split using the position and UTC timestamp of each fix with a solar altitude threshold of −0.833°. Direct distance is the endpoint great-circle distance. The direct/sailed percentage is a geometric measure, unsuitable for assessing safety, especially on loop routes. Gaps over five minutes are excluded. Course events compare moving samples over 30 seconds either side of the cursor and debounce for 60 seconds. Review these estimates on the timeline. Only signed true wind data enables possible tack or gybe labels.

Cockpit uses SOG, roll, depth and the available wind and wave readings. The estimate of set and drift assumes no leeway. Local Black Box frames may supply hdt (degrees true), stw and tws (knots), signed twa (degrees), hs (metres), wavePeriod (seconds) and heaveM (vertical displacement in metres). The observed polar folds port and starboard together. At least 12 complete zero-upcrossing cycles from heave sampled at 2 Hz or faster are required for boat motion statistics. These measurements do not directly measure the sea surface.

The passage log stores one versioned entry per account, source and voyage in the separate Cloud database. Boat details, crew names and roles are saved as they were for that voyage. Copy boat and crew fills only those fields on another voyage. Confirm the draft by saving it. A conflicting save asks for a reload. Copy any unsaved changes before reloading.

Use Sync local entries in the original browser to import matching entries missing from Cloud. This keeps local copies, skips unmatched entries and never uploads Black Box local reviews. Offline archives remain browser-only. JSON export includes crew and notes. Restore preserves existing entries. Only manually confirmed entries should be included in the personal progress tracker. Check the [RYA exam guidance](https://www.rya.org.uk/training/certificates-of-competence/yachtmaster-offshore-exam/) and [qualifying passages](https://www.rya.org.uk/training/certificates-of-competence/qualifying-passages). The tracker uses the standard first-certificate goals and a conservative combined tidal and under-24 m mileage target. It cannot certify eligibility, vessel size or overlapping days.

The Weather tab builds an optional [Open-Meteo archive](https://open-meteo.com/en/docs/historical-weather-api) link using the middle sample rounded to 0.1° and the trip dates. Save the response as JSON, then load it into the replay. The modelled hourly values stay separate from the instrument channels. Save PNG renders the voyage shape and statistics locally. Route geometry may still be identifiable.

## Sailing trips and crew

Open a recorded GPX or device voyage and choose Boat & crew. Under Group voyages into a sailing trip, enter a name and select additional legs. Save trip applies the vessel details and crew roster to all checked legs. A confirmation is required to replace other saved boat or crew details. Each leg retains its own logged mileage, notes, date and qualification flags. New logs use the individual track distance and start date. They start unconfirmed with zero qualifying days. Deselect legs to separate them without deleting their logs. Use the Sailing trip filter on Overview to view a combined map and totals.

An admin can select Add someone already invited before the person registers, enter the crew name if missing, choose a role and save. For a new crew member, enter the name and choose Invite. The optional email lookup checks member accounts and can open a draft in the local email app. It does not send anything. Only the invitation and a separate crew reference are linked on the server. Links are single use, expire after 24 hours and are not restricted to the email address. A member can redeem a link without being granted access to the owner's data. Check their email before granting access.

The upgrade associates still-valid, unused invitations with the sole active administrator. Previous links with unknown recipients appear under their expiry date. An invitation sent before the upgrade and already redeemed cannot be linked retrospectively from the old database.

## Planning an adventure

Choose New adventure to save a private plan. Only the name is required. Add dates, ports, vessel details, pending invitees or a crew list. Plan another copies only the boat and crew. From Overview use Edit / attach voyages to select ungrouped GPX and device recordings. Saving the selection replaces the plan with a recorded adventure in a single transaction. Dates and distance now come from the tracks. Only recorded adventures are visible to existing account viewers. New logbook entries start with unconfirmed GPS mileage and zero qualifying days. Use Edit adventure on a recorded card to adjust the boat, crew or selected legs.

Cloud replay and overview start with OpenStreetMap tiles enabled. Each map has its own switch. Local-only Black Box and offline archive views keep tiles off by default. When enabled the map provider receives requests for the viewed area.

## Adventure overview

Each sailing trip has one card named for the boat. The crew roster is common to the whole trip. Overview shows names and initials, with no role labels. The roster editor offers Crew and Skipper / Instructor. Legacy crew labels remain intact on ordinary saves. The separate personal role field still controls logbook progress.

Use Boat & crew to add an optional mood and a short crew moment to each leg. These are visible to existing account viewers. The card never reads the narrative from log notes, emails or invitation status. Expand Replay for individual recordings. Each band segment uses the route colour of that leg on the map.

## Theme and navigation

The header offers Auto, Light and Dark. Auto follows the device. The choice is stored in the browser. Dark keeps the original colours. Light values live in the two `/*light*/` blocks of `cloud.css`, which must stay identical. Canvas drawings take colours from `ui/theme.js`, which darkens each instrument colour until it reads on white. `tests/deckfin-theme.test.mjs` checks both.

Adventures, Memories, Crew, Replay and Logbook sit in one bar, fixed to the bottom on phones. Memories and Crew appear when an adventure is open. Choosing an adventure puts its cover and facts first. File imports are in the Import menu. Photo and memory cards show reactions once there are some, and opening a card offers the full set.

## Adventure crew access

Choose Invite crew on a recorded adventure. Pick someone from its crew list or enter a new name, then choose Crew (can add memories) or Guest (view only). A new crew member joins the crew list of every leg at once, before registering. Guests are not added to the crew list. Send the single-use link yourself. It expires after 24 hours and New link replaces it.

The same link works for a new or an existing account. Only an administrator's link can open a new account. Opening it attaches the account to that person in every adventure of the owner that is waiting for them. A person who already joined gets later adventures without a link. If the wrong person opened a link, revoke their access, then invite the same crew member with Send a new link instead.

A member sees one adventure: name, boat, crew names, routes, crew moments and memories. Log notes, registration, sailing roles, other voyages, plans, devices and email addresses are never sent. Access follows the owner's logbook on every request, so removing a leg from the adventure removes it for the crew. Application access (owner, crew, guest) is separate from the sailing role.

Contributors edit and remove only their own memories. The owner can remove any memory but cannot rewrite it. Revoking access takes effect on the next request and keeps the memories until the owner removes them. Account viewing below is independent: neither kind of access grants the other.

### Photos and timeline

Add photos in the shared adventure, several at once. The browser resizes each one to at most 2560 px, creates a thumbnail and uploads both. Originals stay on your device, so keep them. The server drops all remaining camera metadata. Files live in `photos/` next to the database on the Cloud volume and are served only after checking access to the adventure. The database backup made by a release does not include them.

Capture time comes from the photo with its recorded zone, or from its GPS clock. Cameras that record neither need the camera clock setting, prefilled with the offset that puts most photos on the voyage. A photo without any date goes under Date unknown until its author sets one. A dated photo joins the recorded position closest in time, within 15 minutes of a current leg. A photo with its own GPS location keeps that position, with a line to the boat in the replay, unless the uploader clears the box. With GPS but no date, it joins the closest track point within 0.5 NM. Photos appear as small pictures on the overview and replay maps, grouped with a count when they are close, and as marks on the chart, and Show on track jumps to that moment. Phones can remove the location before the browser sees the file, so it may be missing even when the gallery shows one. Authors can correct time, position and caption.

Only me hides a photo from everyone else, including the owner. Crew can react and comment, guests can look. The owner chooses the cover and can remove any shared photo, memory or comment. Authors can always remove their own photos while they can open the adventure. Hidden photos left by people without access can be cleared in Crew access. Adding the same file twice is skipped. Limits: 1,000 photos per adventure and 2 GB per person. Uploads stop when the server has less than 5 GB free.

The rules live in `service/adventures.py` and `service/photos.py`. Run `python3 -B deckfin-cloud/seed_test_server.py 8791` for a local preview with synthetic accounts.

## Finding your way

There are four places: Trips, Logbook, Passport and Account. Trips is only a list: upcoming plans, sailed trips, trips shared with you and single sails. A trip opens its own page with Journey (map and legs), Memories, Crew and Prepare. A leg opens the replay, with playback under the map and Charts, Moments, Analysis and Details below it. Each step has a way back, and the browser's Back button follows it, closing an open dialog first. `+ Add` asks what you want to add and is the only way in for plans, GPS files, past trips, CSV and logbook photos. Devices, administration, appearance and the lab tools are under Account.

`ui/shell.js` sets `data-page` on the dashboard and `cloud.css` shows the parts of that page. Text on screen says trip and leg; the API and the code keep `adventure`.

## One vocabulary

On screen a trip has legs, a GPS file is a track, a line of the logbook is an entry, and a passage is only the Yachtmaster term. Nothing on screen is a voyage or an adventure: `tests/deckfin-theme.test.mjs` reads the texts of the page, the strings of `ui/*.js` and the refusals of `service/*.py`, and fails on those words. It lets through the names the code keeps: `adventure` and `adventure-…` (the API and a style class) and the column names of an imported file. A string in the code can also be an answer of the service that the page compares with, such as `Adventure not found`; that one stays and is listed in the test.

Edit boat, crew and legs, in More on the page of a sailed trip, opens the form of the trip over that page: name, boat, crew and which legs belong. It is the form of a plan without dates and ports, which a sailed trip takes from its legs. Saving writes the name, boat and crew to every leg; a leg that leaves keeps its own log, and a trip keeps at least one recorded leg. What one leg holds, such as its miles, days and notes, is still under Details on that leg. `ui/planner.js` holds both, `test_trip.cjs` checks the sailed trip.

## Upcoming

Planned trips are at the top of Trips, soonest first. Each card says how soon it starts, the dates, route, boat, how many are aboard and how much is ticked. It opens the trip on Prepare. A plan whose dates have passed moves to the end and asks for its track.

## Getting ready

Prepare, on the page of a planned or sailed trip, shows everything there is to get ready with how far it is. It holds shared lists: tasks, provisions, personal kit, the boat check and the safety briefing. Everyone sailing can add a line, say who takes care of it and tick it; the list shows who ticked it. Guests read the lists. A line is removed by its author or the owner. Boat check, safety briefing and personal kit can start from a standard list, a reminder to adapt to the boat rather than a certified checklist.

Availability shows the plan's days, or the voyage's, for everyone with access; each person marks their own as yes, maybe or no. Watches is set by the owner: when the first watch starts, how long each lasts (2, 3, 4 or 6 hours), for how many days and who is in each team; everyone reads the rota, in boat time. Emergency keeps each person's contact ashore, phone and anything the skipper should know. Only that person and the owner see it, not the rest of the crew and not guests. A member who loses access disappears from both.

A plan stays private to its owner until the owner invites someone to it. An invited person sees the plan's name, dates, route, boat and crew names, never its registration or notes. Memories, photos and replays wait for the voyage itself. When the plan is recorded, its lists and members carry over, because the adventure keeps the same ID. `service/adventures.py` keeps the lists in `prepare_items`, a new table that earlier releases ignore.

## Inviting people again

Who, in the access window, lists the crew of this trip and, under From your other trips, everyone else the owner has sailed or planned with. Someone who accepted an invitation before gets access at once, without a link. Only the owner sees this list.

## Shared expenses

Crew, on the page of a planned or sailed trip, has Shared expenses. Anyone sailing adds a cost: what it was for, the amount, the currency, who paid and who it is split between, in equal shares. Its author or the owner corrects or removes it. Deckfin shows who owes whom with few transfers, separately for each currency; it never converts. How this is worked out lists what each person paid, their share and the balance, because combined debts can differ from a single expense. A new cost is split between everyone aboard until someone is unticked. Mark as paid records a payment between two people. The service accepts that only on the balance the person was looking at, so two people cannot tick the same debt twice. Deckfin only keeps count and moves no money. Guests do not see expenses.

Amounts are whole cents, and the cents that do not divide go to the first people of the split, so balances always add up to zero. A person is a key rather than a name: someone invited keeps the same costs when they join, are renamed or leave, also when invited again from the crew list, and two people with one name stay two. Which line of the crew list is the owner is asked once and can be changed; it is never guessed. Someone taken off the crew list and invited anew by name starts a new line; the earlier costs stay under the old one and can still be settled. Someone nobody invited is known by name only, so renaming them on the crew list leaves their earlier costs under the old name, and two uninvited people need different names. A trip with expenses cannot be taken apart until they are removed. `ui/expenses.js` does the sums, `tests/deckfin-expenses.test.mjs` checks them, and `trip_expenses` keeps the rows.

## Planned route

A planned trip has a Route tab. The owner taps the map to add points, drags them, taps the line to add one in between, or types a position in decimal degrees or degrees and minutes. Each leg shows its distance, initial true bearing and time at the planned speed. Changes wait on the open page until Save route, also when the voyage is added meanwhile; everyone with access reads the saved route. After the voyage is recorded, the plan stays as a dashed line on the trip's map. Lines are straight and know nothing of land, depth, tide or weather: it is for planning, not navigation. `ui/route.js` holds it, `tests/deckfin-route.test.mjs` checks the calculations, and `planned_routes` keeps one route per trip.

## Weather

Weather comes from Open-Meteo's free service, which is for private, non-commercial use. It is asked for only when someone taps for it. `service/weather.py` sends positions rounded to a tenth of a degree and dates, nothing else, asks for the sea cell so that a point near an island does not get its mountain, and keeps only the hours asked for in memory, half an hour for a forecast and a day for the past.

A recorded leg gets the wind, gusts, waves and sky for each hour where the boat was, in Analysis, Weather, with arrows on the map. The rows stay on the device. They are model estimates and can be wrong near land, so they never overrule the wind someone chose; Use the weather estimate is one of the answers to where the wind came from. An own Open-Meteo file still works.

A planned route gets the forecast for the hour the boat would be at each point, from the departure time and the planned speed, with where the wind would be seen from the boat. A forecast reaches 16 days; later times are said to be too far ahead, never guessed. Changing the route, speed or time removes it. `ui/weather.js` holds it, with `tests/deckfin-weather.test.mjs` and `service/test_weather.py`.

## Full-size maps

Every map has a button for the whole screen. There one finger or the mouse moves it and two fingers zoom it; the replay bar stays at the bottom. The button, Escape and Back close it. `ui/bigmap.js` does it without the browser's full-screen mode, which iPhones allow only for video.

## Icons and the boat

`ui/icons.js` holds one set of line icons on a 24-unit grid; `data-icon` places one in the page and `Icon.on` in code. The interface uses no emoji, checked by `tests/deckfin-theme.test.mjs`. The five reactions are still stored under their emoji, so earlier releases read them, and are drawn as icons. Country flags in Passport stay. `drawBoat` in `ui/cloud.js` draws the boat of the map and the film: upright, raked bow and small jib in front, mainsail, flat stern and wake behind, facing east or west, with a pointer for the exact course.

## What a leg shows

Analysis, on a recorded leg, starts with a summary in plain sentences and four figures, all calculated in the browser from the GPS track. The best mile is the shortest time over one continuous nautical mile; it never joins the track across a pause of over 5 minutes or a position no boat could have reached. Under way leaves out stops, and time tied up before leaving or after arriving is not part of the passage. Its miles leave out swinging at anchor and stray positions too, so they can be fewer than the recorded distance. A stop is over three minutes in one place, judged by how far the boat gets in three minutes, because a GPS position wanders at anchor and a single speed reading can be wrong. "No stops" needs positions at most two minutes apart. A recording cut to its last 20,000 points says so. Course wander is the typical deviation from the average course over 5 minutes, without the turns. A change of course shows the speed before it, the lowest speed and the time until 90% is back, only where positions are at most 20 seconds apart. A GPS track holds no wind, so a change of course is only a turn until the person says where the wind came from, or loads an hourly weather file. Analysis asks for it once per leg and shows what each direction would mean: so many tacks and gybes, and whether the boat often headed straight into it, which is unlikely under sail. Then bow through the wind is a possible tack, stern through it a possible gybe, and the rest heading up or bearing away. The courses come from positions up to 110 seconds before and after, never reaching into the next turn, and the way round is the sum of the recorded course steps. A slow turn found twice counts once. Turns below 1.5 kn, too short or recorded too sparsely keep their plain name, and the page says how many. The choice stays on the device, per leg. A recorded wind angle always comes first. What the track does not support stays empty. A trip shows its best mile and where it was. What stands out lists conclusions drawn by fixed rules, without any model: where the pace changed, what the turns cost and on which side, steering by day and by night, and how far the track is from the direct line. Each appears only with enough measurements and never guesses a reason. A trip compares its legs the same way. `ui/metrics.js` holds the calculations, `tests/deckfin-metrics.test.mjs` checks them.

## AI analysis

Optional, off until someone adds their own API key under Account, AI analysis. They choose Anthropic or OpenAI and one of the models their key can use; the list comes from the provider. Ask AI, on a leg or a trip, starts an analysis as soon as it opens, unless that is switched off in Account, and then takes questions. It sends the calculated figures, the conclusions of the fixed rules, the wind if someone gave it, and the person's questions; a later question also carries the first analysis and the latest five answers. Positions, crew, notes and photos are never sent; places and boat type only when ticked. It starts by itself only the first time: after a failure or a lost answer, which may have been billed, the person decides. The window shows the figures in words and as sent. The provider bills the key's owner.

The key stays in the browser, for that account, until it is removed or the person taps Sign out; a session that only expires leaves it. `service/ai.py` holds it in memory for one answer, sends it only to `api.anthropic.com` or `api.openai.com`, refuses redirects, and never stores or logs it. An answer can take longer than the 30 seconds nginx waits, so it runs in the background and the page asks for it; answers wait 15 minutes in memory and a restart loses them. The browser chooses the number of a question and keeps it, so a lost reply or a reloaded page finds the same answer instead of paying twice. One analysis at a time and 20 an hour per account. Answers are kept in the browser too. The service calls both APIs over HTTP because it has no packages beyond the Python standard library. `service/test_ai.py` and the demo server use a stand-in provider.

## Relive the trip

Relive the trip on an adventure opens a full-screen film of all its legs in date order. The boat moves along the GPS track and the camera follows it. Time is sailing time: pauses over five minutes play as one minute and nights in port disappear, so a week plays in about a minute and a half at 1×. Distance, GPS speed and course come from the track. Night is shaded where the sun had set at that position. Photos and debrief markers appear when the boat reaches them and hold for a moment. A leg without GPS is a card over the whole route, with no track. Legs recorded twice play one after another, as their sum in the adventure's total does. Weather is not shown, because the service keeps no weather data. Space plays and pauses, arrows step, Escape closes. `ui/cinema.js` builds the timeline, `tests/deckfin-cinema.test.mjs` checks it.

## Logbook

Logbook is the list of every trip, newest first and grouped by year. An adventure, a paper entry and a single recording are each one trip. Recorded legs, legs without GPS and passages sit inside their trip. A paper line covering days of a recorded trip is shown inside it and never added again until the person chooses No, count both. All miles is the sum of every trip: the person's own figure where there is one, otherwise GPS. `ui/logbook.js` builds trips and totals, `tests/deckfin-logbook.test.mjs` checks them. Adventures shows the same lifetime total under All voyages.

To check lists what keeps the record incomplete: overlapping lines, unconfirmed voyages, missing sea days, boat lengths and people. Each item has the buttons that settle it.

Past voyages can name the people aboard as Instructor, Skipper or Crew. The names are private and match the same person on recorded voyages. A CSV can carry them in Instructor, Skipper name and Crew names, separated by semicolons. Importing the same file again with names only fills in entries that had none. Passport is the summary of the Logbook: map, records, people, boats, places, targets and the CV. The form of one recorded voyage is Voyage details in its replay.

## Sailing Passport

Passport belongs to the signed-in person. It collects their own GPX and device voyages and the legs of every adventure they joined as crew. Guests get no miles. Demos, simulations and Black Box imports never count. The service computes it in `service/passport.py` with the rules the replay uses, checked by `tests/deckfin-passport.test.mjs`.

Every recorded hour counts once, and pauses over five minutes are not time at sea. A recording holds its hours across pauses of up to an hour. When recordings overlap, the hours go to a confirmed voyage first, then to the person's own recording, then to the longest one. A recording with less than half of its hours left adds no voyage, sea day or passage. This covers a repeated import, two phones on one boat and an adventure shared between accounts.

GPS miles are estimates. Confirmed miles come from the person: the logbook checkbox for their own voyages, the Confirm form for shared ones. An owner's confirmation never counts for the crew. I was not aboard leaves a voyage out. A confirmed entry keeps its figures, without the track, after the adventure is no longer shared.

Ports are the points where voyages start and end, grouped within one nautical mile. The person names each once and chooses island and country, so no position is sent to a lookup service. People are matched by account across adventures, otherwise by name. Sailing CV opens the browser's print dialog, where it can be saved as PDF. Logbook CSV lists every voyage with its status.

## Import, mark, share, keep

+ GPX leg on an adventure or a plan imports a file straight into it, with its boat and crew. In the replay of an adventure voyage the owner chooses Mark this moment and adds a title and a note. Numbered markers appear on the map, the chart and the Debrief list, and selecting one returns the replay to that moment. Markers are manual. The crew and guests read them, only the owner edits them, and they leave with their leg.

Add to my logbook creates one personal entry linked to the shared voyage, without copying the track. Role, sea days, miles, night hours and reflections belong to that person. The skipper, the crew and account viewers never receive them. Opening it again edits the same entry. On their own voyages owners get My private notes, separate from the log notes that account viewers can read.

+ Leg without GPS adds a passage that only the logbook knows: date, ports, miles and, if known, hours. It appears among the legs as From logbook · no GPS, with its miles shown apart from GPS miles, and it gets no track and no speed. Each person confirms it for themselves. If the recording turns up, Edit lets it take the place of the typed leg and everyone keeps their own entry and notes. A past voyage can also move into an own adventure with Add to adventure. An adventure still needs at least one recorded leg. It cannot be taken apart while it holds legs without GPS. Photos taken on the day of such a leg, and on no track, are listed with it by date and stay off the map.

Past experience covers voyages without GPS: typed by hand or imported from CSV. The importer recognises common RYA logbook headings, reads dates day first, names every row it cannot read and skips voyages that are already there. Copy AI prompt gives an assistant the exact structure. Entries on days with a recorded voyage wait until the person chooses Count it anyway. Photos of logbook pages are private, live in `logbook/` next to the database and are not part of the database backup.

Run `python3 -B deckfin-cloud/seed_test_server.py 8799 --demo` for a labelled Little Mia demo. `node deckfin-cloud/test_flow.cjs` runs the whole path with three accounts.

## Account viewing

Create a one-use invitation in Administration. After the friend registers, refresh Members and verify their identity separately. Select Share account on their row. Invites alone do not grant viewing access. A viewer can read and export current and future tracks and private log entries, see device names and status, and use replay. Use the account picker to return to their private workspace for uploads. Crew lists and permissions are independent. Revoke access to stop new reads. Previously saved files cannot be recalled.

## Deployment

Run `python3 -B deckfin-cloud/service/test_sharing.py`, `python3 -B deckfin-cloud/service/test_adventures.py`, `python3 -B deckfin-cloud/service/test_photos.py`, `python3 -B deckfin-cloud/service/test_passport.py`, `python3 -B deckfin-cloud/service/test_journal.py`, `python3 -B deckfin-cloud/service/test_school_access.py`, `python3 -B deckfin-cloud/service/test_school.py`, `python3 -B deckfin-cloud/service/test_school_places.py`, `python3 -B deckfin-cloud/service/test_geocode.py`, `python3 -B deckfin-cloud/test_package.py` and `node deckfin-cloud/test_sharing.cjs`, `node deckfin-cloud/test_crew.cjs`, `node deckfin-cloud/test_trip.cjs` and `node deckfin-cloud/test_past.cjs`, `node deckfin-cloud/test_single.cjs`, `node deckfin-cloud/test_goal.cjs`, `node deckfin-cloud/test_passages.cjs`, `node deckfin-cloud/test_school.cjs`, `node deckfin-cloud/test_schoolplaces.cjs`, `node deckfin-cloud/test_tracks.cjs`, `node deckfin-cloud/test_places.cjs`, `node deckfin-cloud/test_tripphotos.cjs` and `node deckfin-cloud/test_tripcover.cjs` with jsdom 26 on NODE_PATH. Use DeployDeckfinTogether.command from the generated archive. It requires the existing SSH host configuration, the previous matching release of both the UI and standalone Deckfin Cloud container. It stops before migration if the expected configuration differs.

The launcher verifies the running Cloud software, builds a replacement from the deployed image and tests schema initialization on a temporary database, then rehearses the migration on a copy of the live data. It saves an integrity-checked SQLite backup in the private VPS release directory and retains the old stopped container. The new service reuses the same volume. Only the dedicated Deckfin service restarts. A graceful frontend nginx reload refreshes its upstream address. The static release checks the existing UI, nginx configuration, tagged image and public routes before and after the swap.

Run the printed service/restore.sh command on the VPS to revert both parts of the release. The original Cloud application ignores the private plans table, preserving later data. Do not copy the backup into the live database while running. Keep backups private because they contain session and account data.

## Cover framing, seamarks and logbook review

On an adventure with a shared cover, its owner can select Reposition cover, drag the image or use the sliders and save. The two percentages are stored per photo. The original JPEG stays untouched.

The optional Marine switch overlays OpenSeaMap seamarks on OpenStreetMap in the overview, replay, planned route and Passport. Turning off tiles also disables Marine. Enabling either layer requests the viewed area from its provider. OpenSeaMap coverage varies. This is a review tool. OpenSeaMap tiles are CC BY-SA 2.0. See https://openseamap.org/en/imprint.

The optional Depth switch works the same way with EMODnet Bathymetry (CC BY 4.0, not for navigation): a shaded sea floor multiplied into the map tiles (`latest/mean_atlas_land`, levels to 15, z/x/y) and depth lines with figures from its WMS (`emodnet:contours`). The lines appear from zoom level 7 and start at 50 m, so shallow water is not marked, and coverage is mostly European. All layers are listed in `LAYERS` in ui/cloud.js. A new provider also has to be added to the image policy in service/server.py and to `IMAGES` in release/patch.py, with the earlier policy kept in `EARLIER`; a test compares the three. OpenCPN is a program, not a chart source; the charts sold for it are encrypted for its plugin and cannot be shown on a web page. A GPX export can be opened there.

In Passport, confirmed tidal miles are split by length. An entered LOA takes priority. For a missing LOA only confirm Under 24 m when verified. The batch action updates up to 100 unknown historical entries at a time without changing their tidal status. The passage log shows its own recorded entries. Passport includes historical and shared records and applies overlap checks.

Use + Passage only to record a passage whose mileage belongs to a longer trip. It adds no voyage, miles, days or night hours. Logged passages over 65 NM have a separate count. The personal Yachtmaster target uses planned distance strictly over 60 NM, see https://www.rya.org.uk/training/certificates-of-competence/qualifying-passages. This is not a determination of eligibility.

## My goal

The Passport shows one goal: the RYA level the person chose under My goal. Day Skipper and Coastal Skipper show what the RYA asks before the practical course; Yachtmaster Coastal and Yachtmaster Offshore show the minimum sea time of the exam. With no choice the goal is Yachtmaster Offshore, as it always was. Only the targets of that level are drawn, also in the printed CV and in what the Logbook asks to review.

| Level | Sea days | Skipper days | Miles | Night hours | Passages over 60 NM |
|---|---|---|---|---|---|
| Day Skipper, before the course | 5 | | 100 | 4 | |
| Coastal Skipper, before the course | 15 | 2 | 300 | 8 | |
| Yachtmaster Coastal, exam | 30 (12 with the Coastal Skipper course certificate) | 2 | 800 (400) | 12 | |
| Yachtmaster Offshore, exam | 50 | 5 | 2500 | | 5, of which 2 overnight and 2 as skipper |

The figures were read on rya.org.uk on 2026-12-25 and stand in `ui/log.js` with the address of each page; check them there when the RYA changes its pages. Half of the miles of an exam are asked in tidal waters on boats under 24 m. An exam counts what was confirmed in the past 10 years; a course counts everything confirmed and does not ask for the length of the boat. Night hours come from the track, by the position of the sun, or from what was typed for a past trip. Yachtmaster Ocean is not offered: its qualifying passage asks for things Deckfin does not record, such as the distance from land.

The choice is kept with the account in the table `passport_goals` (new, added on start) and saved by `passport-goal`. The box of targets on the page of a leg is only for a file opened without an account and stays Yachtmaster Offshore. A page of the previous release has no place to name the level, so it keeps the Offshore targets until it is reloaded. This is a personal record, not an RYA certificate. `test_goal.cjs`, `tests/deckfin-log.test.mjs` and `service/test_passport.py` check it.

Optional CSV columns include Under 24 m and Passage only (yes/no), plus Passage NM for the actual passage distance. For a passage-only row set Miles and Days to zero, enter Passage NM, and leave Planned NM at zero unless the shortest planned navigable route is known. Missing dates are reported and skipped. A duplicate import leaves the existing entry unchanged.

This release expects the UI and service files built from 314644f. Rebuild the combined package with build_sharing.py. The release checks every service module and all three existing static assets before making changes.

## Short first, the rest one press away

The Logbook shows its trips first: "Worth a look" is one line with a count until it is opened. A past trip asks for dates, ports, boat, role, days, miles, night hours and tides. Make and model, length, under 24 m, overnight, planned miles and "Passage only" wait under "More details"; that line opens by itself when the entry already holds one of them, for a long passage inside a trip, and when a value inside cannot be saved.

"Single sails" has a button, "Group into a trip". It opens the trip form for a new trip with the single sails to tick; the only one is ticked already. Each leg keeps its own track, notes and miles.

In the Passport, stops without a name wait under one line and dates are written as "8 Jun 2022". Times stay in UTC, and say so. In Account, AIS lab and Black Box sit under "Lab tools". Someone who opens the Logbook, Passport or Account while the app is still reading stays there. Nothing to press is under 44 px high, except a link inside a sentence.

`node deckfin-cloud/test_past.cjs` and `node deckfin-cloud/test_single.cjs` check this.

## Long passages, boats and places in the Passport

A passage counts toward "Passages >60 NM" by its planned distance, the shortest navigable route from departure to destination, not by the miles logged. A passage that still lacks it says so: one line under the target, and a "Planned NM" field with Save in the list of passages. A planned distance of 60 NM or less is said to stay out. Nothing is guessed from the logged miles. The list uses the rule of the target: for an exam, a passage older than ten years or dated in the future says that it does not count.

Boats come with the one sailed last first. The form that names a place shows it on a small map with the tracks around it, so the person sees which stop it is before naming it. The map follows the "Map tiles" choice of the Passport map.

`node deckfin-cloud/test_passages.cjs` checks this.

## GPS tracks of trips already logged

A trip typed in from a paper logbook can have its GPS tracks added later, for example from a watch. Add, Less common, "GPS tracks of trips already logged" takes several GPX files at once. Each track joins the logged trip whose days hold most of its hours. The logged line keeps its own miles, days and night hours: the tracks draw the route, give the trip a map and a replay, mark the harbours as visited, and add nothing to the totals. A watch is often started late, so the hand-logged figure is the one that stands. Tracks of one logged trip form one trip under Trips, named after its place and first day. A file that fits no logged trip is listed and not sent. Sending the same files again changes nothing. The logged trips are marked before the first track is sent: if the mark fails nothing is sent, and a file that stops part-way is already a route that counts nothing and is finished by choosing it again.

In the Logbook such a trip reads "Logbook · route from GPS" and its tracks read "Route only · no added mileage"; they ask for no confirmation. "Open the route on the map" opens the trip. The same choice is the third answer where a logged line covers the days of a recording: "Same trip, keep my figures". "Let the recordings count" on the logged line turns it round.

In the service this is one optional key on a past entry, `leads`. A leading entry holds the hours of its days (UTC days, like every day in the passport) before any recording does. A recording of the same account with more than half of its hours inside is returned with `covered` set to that entry and with no distance, time, days or confirmed miles; `gps`, the line and its two ends stay. A recording with less inside keeps what it sailed outside those days. A typed leg has no hours: it is covered only when it is the same passage, by the test that makes a logged line wait for it. Other lines on those days go on waiting. A confirmed leg on such a route that carries a planned distance keeps its place among the long passages and adds nothing else. `leads` does not go with a passage-only entry or with an entry longer than 92 days, and it switches off `separate` and `included`. An older page that does not know the key cannot drop it: the save is refused with 409.

`python3 -B deckfin-cloud/service/test_journal.py`, `node deckfin-cloud/test_tracks.cjs` and `node --test tests/deckfin-passport.test.mjs` check this.

## Tracks the browser keeps

The main screen draws every recorded leg, so it needs every track. It used to download all of them at every start: 60 tracks were about 30 MB each time. Now the trip list, which is asked at every start with the session checked, names the state of each track by its count of points and its last time. The page asks for a person's own track under that name (`api/track?...&v=<count>-<latest>`), and the service lets the browser keep that answer (`private, immutable`, `Vary: Cookie`). A track that has not changed is not asked for again; a track that changed has a new name. An address with an old name still answers with the track as it is now and says not to keep it. Tracks seen through a share are never kept: that access is checked on every view. A track whose last point is less than 12 hours old is not kept either, because it may still be growing. The copy lasts 7 days, the life of a session, and is tied to the session's cookie. Signing out tells the browser to empty what it kept (`Clear-Site-Data`), and so does any refusal of a session the service no longer knows. The checks during an import read the track from the service, never from a copy.

This stands on one fact: points are only ever added, never changed or removed. Whatever one day trims, edits or deletes points must give the track a new name too.

The first start on a device, and the first after signing in again (at least once a week), still download everything once. The page files themselves (`cloud.html`, `cloud.js`, `cloud.css`) are still sent in full at every start, about 180 KB compressed: the web server marks them `no-store`, and changing that is a change to the main site's web server.

`python3 -B deckfin-cloud/service/test_passport.py KeptTracks` and `node deckfin-cloud/test_sharing.cjs` check this.

## Names for places from the map

A stop without a name can take one from the map. Above the list of stops without a name, "Suggest names from the map" asks for each stop in turn and shows the answer on its line with Use and Change; "Save N suggested names" saves all of them in one press. The form that names one place fills itself the same way. A name is a suggestion: nothing is saved until the person presses a button, and each name can be changed later with Edit. A stop in open water gets no suggestion and stays as it was.

The browser may only talk to Deckfin, so the service asks: `service/geocode.py` calls the public name service of OpenStreetMap (Nominatim) with one position rounded to a thousandth of a degree, about 100 m, and nothing about the person or the boat. It takes the marina, harbour or bay at the spot when the map has one, otherwise the town, and prefers a name in Latin letters. It sends at most one request every 1.1 seconds for everyone together and keeps answers in memory for 30 days, as that service asks; a restart of the service forgets them. Forty stops take about a minute and a half. The island is filled only when the map gives one, which is rare. One position holds one place: saving the same stop twice renames it or changes nothing, and never adds a second place. Data © OpenStreetMap contributors, ODbL; the page says so where suggestions are shown. `place-name` returns the suggestion; `places-save` saves many new places at once, all or none.

`python3 -B deckfin-cloud/service/test_geocode.py`, `python3 -B deckfin-cloud/service/test_passport.py` and `node deckfin-cloud/test_places.cjs` check this with a stand-in for the map service.

## Photos of a past trip

A trip typed from the paper logbook keeps its own photos. Open its card in the Logbook and choose Add photos, several at once. The browser resizes each one to at most 2560 px, as for an adventure, so keep the originals. The photos stand in the order they were taken; one without a date goes to the end. A photo opens large, with Previous and Next, and Remove photo takes it away for good.

These photos are private in the same way as the trip: no other account sees them, not a viewer of the account and not an administrator. They share the person's one storage allowance with adventure photos and logbook pages, and a trip holds up to 200. Removing the trip removes its photos. Add to trip moves them with it into the adventure, where they arrive as Only me, so the crew sees none of them until their owner says so. A recorded trip keeps its photos in Memories, so its card shows no photo box.

A long pick goes in one photo at a time. The service takes 120 photos a minute from one person, so the page waits a little and goes on by itself. A trip that later becomes a passage only still shows the photos it holds and takes no new ones.

When the recordings of a trip in Your trips are the route of a logged trip, that trip shows the photos of the logged trip under Memories, in a part named From your logbook. Only the owner of both sees it; the page draws it from the person's own logbook, and the service sends nothing of it with the trip. Photos added there are photos of the logged trip. Use as cover, in the photo opened there, asks first, because everyone with access to the trip sees its cover; then the service places a shared copy of that one photo in the trip (`trip-photo-cover`) and makes it the cover. The photo on the logged trip stays private, and removing either one leaves the other.

In the Passport, a boat shows the cover of the latest trip sailed on it. For a logged trip that is the cover of the trip in Your trips made of its recordings. A boat with no such cover shows, to its owner only, the first photo kept on a logged trip of that boat.

The files sit beside the logbook pages on the server, so the daily backup already copies them and checks that each photo has its file. At start the service clears photos whose trip is gone, which can only happen after a step back to a release that did not know them.

## Sailing schools

A school is a link between accounts. It owns no logbook and no trip. `service/school.py` holds it in eight tables that are only added: `schools`, `school_members`, `school_links`, `school_trips`, for the places of a trip `school_offers` and `school_signups`, and for what was said after it `school_miles` and `school_skills`.

The school code is four files on the service and three on the page, cut the same way:

| Part | Service | Page |
| --- | --- | --- |
| The school: tables, people, invitations, the season, and the one view everyone reads | `service/school.py` | `ui/school.js` |
| Places: boats, sign-ups, recorded payments | `service/school_places.py` | `ui/schoolplaces.js` |
| The record: confirmed miles and skills | `service/school_record.py` | `ui/schoolrecord.js` |
| Who may read and do what | `service/school_access.py` | the first lines of `ui/school.js` |

What the roles of who asks let them do is one small function in `service/school_access.py`: a rule reads no database and is given who asks and the facts of the case (`runs`, `leads`, `vouches`, `on_record`, `sees_trip` and the others). The lookups that find who asks and the trip they ask about are in the same file, and those do read the database. The other three files ask a rule by name. They still weigh the roles of other people in six lines, through `admin_in` and `staff_in`: whether the school keeps an admin, and who may lead a boat. `service/test_school_access.py` holds the table of who each rule lets through, tests the lookups, and searches the other school files for the usual ways of deciding on a role there. That search is a net, not a proof: it knows the ways listed in the test and a count of those six lines, so a role decided in some new way still has to be caught in review. A new kind of reader, such as someone who has left the school, is a new rule there and a new line in that table. The page says once, at the top of `ui/school.js`, what it offers to whom; that only spares a press that would be refused, and the service decides every time. A change to places or to the record writes and returns nothing: `school.py` answers every change with the schools of who asked, read again.

Only the administrator of Deckfin creates a school, from Account. A role in a school is admin, instructor or student, and a person can hold more than one. It is apart from the role in Deckfin and from the sailing role in a crew list: it opens no trip and creates no school. A school keeps at least one admin.

An admin invites a person by a link with a name and roles. The link works once, for seven days, and can be cancelled; only its hash is stored, in `school_links` alone. It stops working when whoever issued it no longer runs the school. A link from the administrator of Deckfin can also open a new account, as a trip link does: `register` reads the school link in the same transaction. A link from any other admin needs an account, and its door asks to sign in. Someone already signed in is asked before they join.

A trip stays with the account that planned it. Its owner, an admin or an instructor of the school, gives it to the school before it leaves: planned, first day in the future, no recorded leg. Before that the page says who will see it. The school then sees a short card: name, dates, route, boat, who leads and how many are aboard. Notes, registration, photos, costs and logbooks stay with the crew. An admin sees the e-mail of each person; an instructor sees names; a student sees the staff, themselves and the school trips they are on. Opening a trip still takes an invitation to that trip.

The owner takes a trip back, or an admin takes it off the season, until a leg is recorded. Someone who leaves, or is no longer staff, takes their plans along. What was sailed with the school stays in its season as it was the day its owner left: the card is kept in `school_trips.card`, and their logbook is not read again. The plan of a disabled account is not shown. A person's logbook, miles and photos were never the school's.

The last person in a school does not leave it: they delete it. Every trip stays with its owner. A school whose admins are all gone or disabled is listed in Account for the administrator of Deckfin, who can take it over. A school holds up to 500 people and 300 trips.

The School tab shows only for someone who is in a school. It has Today, Season and People.

### Places, sign-ups and recorded payments

Who runs a school trip is an admin of the school or the instructor who owns the trip. They set its boats, the places for students on each boat, who of the staff leads each boat, the price for one person and the deposit inside that price. One boat or several: a flotilla is a trip with more boats. A boat can wait for its name. A boat that people hold is not made smaller or removed until they are moved.

Sign-ups are closed until who runs the trip opens them, and they close by themselves on its first day; a trip moved to a later date takes them again. Before opening, the page says that every student of the school will then see the card of the trip, with the price and the places left. A student who is not aboard reads no name and no count from the crew list of the trip: only who of the school's staff leads a boat. A student asks for a place, or goes on the waiting list when every place is taken, and can withdraw until they get a place. Who runs the trip gives a place on a boat that has room, moves a person to another boat or to the waiting list, declines, takes off, or adds a member who asked in person. The owner of the trip still invites the crew into the trip itself as before: a place in the school opens no trip.

Deckfin records what the school says it received: the deposit, then the rest. It takes no money and moves none, and the page says so. A person with a recorded payment is not taken off or moved to the waiting list until the record is cleared, and a record can always be cleared, also after the price was taken away.

What each role reads is decided by the service. A student reads the price, how many places are left and their own line: their state, their boat, who leads it and what the school recorded as paid. They never read who else asked or sailed. Staff read the boats and the names on the list. Only who runs the trip reads and writes payments. A change made on an old reading of the boats and price is refused.

A trip with people on its list stays in the school: it is not taken back or taken off the season, and its owner does not leave the school, is not removed and does not lose the staff role, until they are taken off. Only someone who is staff today runs a trip or is named as leading a boat. Someone who leaves the school frees their place on trips that have not sailed; the list of a sailed trip keeps their name, with no way to them. A refusal makes the page read the school again, and a save of boats and price made on an old reading shows the form as it stands now. A trip holds up to 12 boats, 20 places on each, and 200 people on its list.

### Miles confirmed by an instructor

Once a school trip has left, the miles of each person who had a place on it can be confirmed: miles, sea days, night hours, the role aboard and whether the waters were tidal. An admin of the school confirms, or the instructor who owns the trip, or the instructor who leads the boat that person sailed on, for that boat only. Nobody confirms their own miles. The last word stands, with the name of who gave it, and who could give it can take it back.

A confirmation is the school's word about one person on one trip. It is kept in `school_miles` under the person, with the names as they were that day: the school, the instructor, the trip and the boat. So it stays with the person when they leave the school, when the instructor leaves, and when the school is deleted. It belongs to one school: the same trip given to another school later has its own. While it stands, the person is not taken off the trip or moved to the waiting list: it is taken back first.

It writes nothing into anyone's logbook. The person reads it on the card of the trip and under Worth a look in their Logbook, and adds it themselves: the form of a past trip opens with what was confirmed, and they save it as their own line, changed if they logged it differently. If they had typed those days already, the logbook asks whether it is the same trip and marks that line, so the miles are counted once. The line then says who confirmed, and both figures where miles, days or role differ. One confirmation stands on one line, and that line stays a line of the logbook: it is not turned into a leg of a recorded trip. If the school takes it back, the line and its miles stay and the mark goes. The school never reads whether the person added it.

A student reads only their own confirmation. Staff read who has one; the figures go to who may confirm for that person and to who runs the trip. Every place that shows a confirmation says that it is not an RYA certificate.

### The competence record

Whoever may confirm a person's miles on a trip that has left can also mark what they saw that person do on the water. The list is fixed in `service/school.py`: safety briefing, steering a course, tacking, gybing, reefing, mooring alongside, anchoring, man overboard drill, pilotage, night watch. A skill is practised, or done on their own; set back to not yet, its line goes. Nobody marks their own. A line says what one instructor saw, in their name: another instructor adds what they saw themselves, and only that instructor or an admin of the school changes or removes it.

The sheet is one per person in a school, kept in `school_skills` under the person. Each line keeps who marked it and on which trip; a line that does not change keeps the name it had. The person reads it in their Passport, under With a sailing school, next to the miles the school confirmed, and keeps it when they leave and when the school is deleted. Staff read a person's sheet only where they may mark it, or run the trip. The page says that a mark from an instructor is not an RYA certificate.

Both are reached from the Sign off part of a school trip, which shows once the trip has left. Today asks for the miles of a trip for a month after it ended.

Not built yet: alumni and open trips, courses built on the competence record, and the papers and costs of a charter boat.

`python3 -B deckfin-cloud/service/test_school_access.py`, `python3 -B deckfin-cloud/service/test_school.py`, `python3 -B deckfin-cloud/service/test_school_places.py`, `python3 -B deckfin-cloud/service/test_school_record.py`, `python3 -B deckfin-cloud/service/test_school_skills.py`, `node deckfin-cloud/test_school.cjs`, `node deckfin-cloud/test_schoolplaces.cjs` and `node deckfin-cloud/test_schoolrecord.cjs` check this with separate accounts.

## Daily backup

`backup/deckfin-backup.sh --install` runs on the owner's Mac. Every day it copies the database, photos and logbook pages from the server to `~/DeckfinBackup`, opens the copy to check it, and keeps the last 30 databases. A failed copy shows a notification. To restore, stop the service and put one of `databases/`, `files/photos` and `files/logbook` back into the `deckfin-cloud-data` volume, owned by 10001:10001. The folder holds private data: never commit it.

## Website image

`python3 deckfin-cloud/build.py --site` writes the interface into `frontend/deckfin-ui`. Run it after every interface change, so a rebuild of the website keeps the current Deckfin.
