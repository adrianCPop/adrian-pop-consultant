# Deckfin Cloud activity analysis

The private UI uses the existing Cloud API. Build with `python3 deckfin-cloud/build.py /tmp/DeckfinActivity`. Run `node --test tests/deckfin*.mjs`, `python3 deckfin-cloud/check.py`, `python3 -B deckfin-cloud/test_routes.py` and `python3 deckfin-cloud/test_release.py` from the repository root. Keep private recordings outside the source and deployment directories.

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

Logbook uses per-account browser storage, with JSON backup and non-overwriting restore. Only manually confirmed entries should be included in the personal progress tracker. Check the [RYA exam guidance](https://www.rya.org.uk/training/certificates-of-competence/yachtmaster-offshore-exam/) and [qualifying passages](https://www.rya.org.uk/training/certificates-of-competence/qualifying-passages). The tracker uses the standard first-certificate goals and a conservative combined tidal and under-24 m mileage target. It cannot certify eligibility, vessel size or overlapping days.

The Weather tab builds an optional [Open-Meteo archive](https://open-meteo.com/en/docs/historical-weather-api) link using the middle sample rounded to 0.1° and the trip dates. Save the response as JSON, then load it into the replay. The modelled hourly values stay separate from the instrument channels. Save PNG renders the voyage shape and statistics locally. Route geometry may still be identifiable.

## Deployment

The Mac launcher checks the previous release and uses existing SSH trust. The package combines the JavaScript modules, preserving the existing three frontend URLs. Exact nginx locations serve only these assets, with no embedded accounts or tracks. API and simulator routes continue to use the original service. The release locates the active Cloud proxy in `nginx -T` and records its configuration path for rollback. It saves the current frontend image and nginx configuration, then tests the three static resources in an isolated container. The first install uses a graceful nginx reload. For the existing Insights installation the launcher verifies the public assets, tagged image and running frontend against the previous release, then swaps only CSS, JavaScript and HTML. No nginx reload is needed for this upgrade. The updated image tag is available for future recreations. The printed rollback command is for the same running container. Public verification failures automatically restore the previous nginx configuration and image tag. A future rebuild from the base site should keep the existing protected simulator routes and reapply the Cloud static UI overlay.
