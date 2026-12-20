# TripBuddy
Dhaka travel guide: places, food, hotels, platform price comparison, trip cost. Static site (no build step).

## Deploy
Push to GitHub. Vercel (Framework Preset "Other", no build command) redeploys automatically on every commit.

## Files you edit
- `data.json`: places (with Adult/Child/Tourist fees), food, hotels, USD rate.
- `platforms.json`: per-platform estimated price factors, links, logos (`logo-*.png`). All numbers are estimates: replace with your own observations and update the date.
- `comparison.json`: ride base fare + per-km rates, routes, trip-cost tiers.

## Admin panel (add photos, food, places, fees) - Firebase setup
1. console.firebase.google.com -> Add project (Spark/free plan is enough).
2. Build -> Authentication -> Get started -> enable **Email/Password** (and Google if you want). Users tab -> **Add user**: your email + a strong NEW password.
3. Authentication -> Settings -> Authorized domains -> add your Vercel domain.
4. Build -> Firestore Database -> Create database (production mode) -> Rules tab -> paste, replacing YOUR_EMAIL, then Publish:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{col}/{id} {
      allow read: if true;
      allow write: if request.auth != null
        && request.auth.token.email == 'YOUR_EMAIL'
        && request.auth.token.email_verified == true;
    }
  }
}
```
5. Project settings -> Your apps -> Web (</>) -> copy apiKey, authDomain, projectId, appId into `firebase-config.js`, and put the same email in `ownerEmail`.
6. Commit. Open the site, tap the lock, sign in. On first login verify your email (a link is sent), then tap "I verified".

Only the owner email can write (enforced by the rules above, not just by the screen). Never put a password in any file.
