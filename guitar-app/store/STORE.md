# Putting the app in the stores

"Fretwise" is only the working name. Another guitar practice app already uses it, so choose a new name first. `Blue Oud` below is an example.

## 1. Make the store version

```bash
node guitar-app/store/build.mjs my-app "Blue Oud" contact@example.com
```

This writes a website folder with the new name, fonts, icons, offline mode and the privacy page. It needs internet once, for the fonts.

```bash
NODE_PATH=$(npm root -g) node guitar-app/store/shots.cjs my-app store-pictures
```

This makes the store pictures in three languages (needs Playwright).

## 2. Put the folder on a website

Any web host with https works. Use your own domain name, because the Android app is tied to it. Open the address on a phone and test it.

## 3. Google Play

1. Open a Play Console account (one payment of US$25) and confirm your identity.
2. On pwabuilder.com, enter the website address and choose the Android package. **Keep the signing key file and its password safe.** You need them for every update.
3. Put the `assetlinks.json` file from the package on the website at `/.well-known/assetlinks.json`. Add the app signing fingerprint that Play Console shows, or the app opens with a browser bar.
4. Upload the package to a closed test. A new personal account needs at least 12 testers for 14 days in a row.
5. Fill in the store page with `LISTING.md` and the pictures.
6. Ask for production access.

## 4. Apple App Store

US$99 each year, and the app must be built with Xcode on a Mac or in a cloud service. Apple may reject an app that is only a website in a frame, so do this second, with the files inside the app and Apple's own purchase system.

## 5. Payment

There is no payment lock in the app yet. To add one:

- Free: the first level of every instrument, tuner, metronome.
- Paid: the other levels, the jazz studio and the libraries, by year or once for life.
- On Google Play and in the App Store, use the store's own purchase system by default. It needs product numbers from your store accounts, so it comes after step 3.1.

The website folder is public. When there is a paid part, a small server must check the purchase, or anyone with the address can open the full app.

## What is different from the claude.ai version

- The AI teacher needs its own server and a paid API key, so the store version hides it.
- The voice of the phone reads the lessons.
- Progress stays on the phone. My page has a code to move it.

## Keep the credits

The piano and nylon guitar recordings are CC BY 3.0. You may sell the app, but the credit line at the bottom of the page must stay.
