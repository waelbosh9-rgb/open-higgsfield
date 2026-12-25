# Putting the app in the stores

"Fretwise" is the working name on claude.ai. Another guitar practice app already uses it, so the store apps are called **Blue Oud**. The first upload fixes the app id `app.blueoud.school` for ever. Change the name before that, or keep it.

## What is ready

- `android/`: the Android app. `ios/`: the iPhone and iPad app. Both hold the whole school inside, so no website is needed to run them and the paid part is not open to everyone.
- The first level of every course, the tuner and the metronome are free. `full_year` or `full_life` opens the rest.
- `LISTING.md`: store texts. `MARKETING.md`: posts and plan. `shots.cjs`: store pictures.
- On every push, GitHub builds both apps, opens them and keeps a picture (`.github/workflows/blue-oud-apps.yml`).

## What only you can do

Accounts, identity papers, tax forms, bank details and payments must come from you.

### Google Play

1. Open a Play Console account (US$25, one time).
2. Create the app and upload `blue-oud.aab` to a closed test.
3. Create the products from `LISTING.md`. Fill in the store page and the forms with its answers.
4. Put `privacy.html` on a public address and enter that address.
5. A new personal account needs 12 testers for 14 days in a row. Then ask for production access.

### App Store

1. Join the Apple Developer Program (US$99 each year) and the Small Business Program.
2. In App Store Connect, create the app with the id `app.blueoud.school` and the same two products.
3. Create an App Store Connect API key. With it, GitHub's Mac can sign and send the app, so you need no Mac. Keep the key in GitHub's repository secrets, never in a file or a chat.
4. Test with TestFlight, then send it for review.

## Building

```bash
node guitar-app/store/build.mjs guitar-app/store/android/app/src/main/assets/www "Blue Oud" --app
```

```bash
cd guitar-app/store/android && KEY_PROPERTIES=/path/to/key.properties gradle bundleRelease
```

The output folder must be empty. For the iPhone app the folder is `guitar-app/store/ios/www`, then run `xcodegen` in `store/ios`. Raise `versionCode` (Android) and `CURRENT_PROJECT_VERSION` (iPhone) for every upload.

**Keep the signing key and its password in two safe places.** They are not in the repository. Without them you must ask Google for a new upload key.

## Good to know

- The AI teacher needs its own server and a paid API key, so the store apps hide it.
- Purchases are checked by the phone with the store. A determined person can get around that on a changed phone. A server check can be added later.
- This repository is public. Anyone can read the code and the lessons. Consider a private one before you sell.
- The piano and nylon guitar recordings are CC BY 3.0. You may sell the app, but the credit line at the bottom of the page must stay.
