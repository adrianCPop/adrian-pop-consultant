# Deckfin Cloud activity analysis

The private UI uses the existing Cloud API. Build with `python3 deckfin-cloud/build.py /tmp/DeckfinActivity`. Run `node --test tests/deckfin-activity.test.mjs`, `python3 deckfin-cloud/check.py`, `python3 -B deckfin-cloud/test_routes.py` and `python3 deckfin-cloud/test_release.py` from the repository root. Keep private recordings outside the source and deployment directories.

## Reading data

The cloud API currently returns time, location, speed, course, estimated significant wave height and roll. A missing measurement leaves a gap. Speed is in knots, distance in nautical miles, time in UTC. Average speed is GPS track distance divided by elapsed hours. Segments with intervals over five minutes are excluded and suppress the trip average. The server returns the last 20,000 points. The UI flags truncated tracks and limits summaries and exports to the visible window.

The north-up compass follows the selected sample. Orange shows course over ground (COG) in degrees clockwise from north. Local Black Box frames can supply true bow heading (HDT) in degrees via `hdt` or `headingTrue`, shown as a second teal arrow. The existing Cloud API and Strava imports only provide course. Missing readings hide the respective arrow.

Review locally reads a Deckfin voyage 1 JSON archive in browser memory. Additional available fields include water speed, wind, depth, trip meters, link state, radio counters, alerts and AIS targets. Enabling OpenStreetMap sends requests for tiles covering the viewed area. New local reviews start with map tiles off. Import Black Box writes only fields supported by the existing track API.

## Deployment

The Mac launcher checks the previous release and uses existing SSH trust. The package combines the two JavaScript sources, preserving the existing three frontend URLs. Exact nginx locations serve only these assets, with no embedded accounts or tracks. API and simulator routes continue to use the original service. The release locates the active Cloud proxy in `nginx -T` and records its configuration path for rollback. It saves the current frontend image and nginx configuration, then tests the three static resources in an isolated container. The first install uses a graceful nginx reload. For an existing V3 installation the launcher verifies the public assets, tagged image and running frontend against the previous release, then swaps only CSS, JavaScript and HTML. No nginx reload is needed for this upgrade. The updated image tag is available for future recreations. The printed rollback command is for the same running container. Public verification failures automatically restore the previous nginx configuration and image tag. A future rebuild from the base site should keep the existing protected simulator routes and reapply the Cloud static UI overlay.
