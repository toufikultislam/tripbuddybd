# TripBuddy
Dhaka travel guide: places, food, hotels, cost comparison. Static site, no build step.

## Files
- `data.json`: places, food, hotels (+ USD rate). Edit names, prices and the `updated` date here.
- `comparison.json`: hotel/ride/food tiers for the cost calculator.
- `firebase-config.js`: admin login settings (see below).

## Deploy (Vercel)
Import the repo, Framework Preset "Other", no build command, Deploy.

## Admin login (Firebase)
1. console.firebase.google.com -> Add project -> Build -> Authentication -> Get started -> enable "Google".
2. Authentication -> Settings -> Authorized domains -> add your Vercel domain.
3. Project settings -> Your apps -> Web (</>) -> copy the config into `firebase-config.js`, and put your Google email in `ownerEmail`.
The email check only gates the screen. Any future editable data must be protected with Firebase security rules.
