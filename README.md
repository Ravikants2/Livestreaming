# Venue Onboarding Tracker

A lightweight, responsive page for maintaining venue details and tracking onboarding status by unique TC Code.

## Run locally

Open `index.html` in a browser, or serve this folder with any static web server.

## Deploy

The GitHub Actions workflow in `.github/workflows/pages.yml` publishes the site to GitHub Pages whenever changes are pushed to `main`. After the first successful run, the published URL is available in the workflow run summary and the repository's **Settings → Pages**.

## Data storage

Venue records are saved in the current browser's local storage. They are not shared with other users or devices. Use **Export CSV** to download a backup of the current list.

## Tracked fields

Venue details: Zone, State, City, TC Type, TC Code, and Test Center Name.

Onboarding: CCTV Status, Camera Count, CMDB Received, iCamera Installation, Landscape Completed, TCM Live Status, CCM Live Status, and Remarks.

TC Code is unique (case-insensitive). Onboarding progress is based on the six Yes/No status fields; Camera Count and Remarks are additional details.
