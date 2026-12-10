# HoneyFinder Experimental

This Senior Project I prototype opens on Home. Choose **Discover sellers** for the map, or **Product lookup** if you have a public code. The app uses the supplied public API client for all seller, product and origin information.

## Screens and design

| Screen | What you can do |
| --- | --- |
| Home | Open discovery, enter the product lookup flow or preview Saved. The wordmark uses system type. The small hive photograph is a generated illustration for Home and has no association with a seller. |
| Discover | Browse all public sellers or submit a five-digit ZIP and a radius of 5, 10, 25 or 50 miles. Switch between Map + list, Map and List. Tap a marker or a result to open its profile. Long-press a result to focus it. Clear reloads the directory. |
| Saved | Preview the future saved list and return to discovery. Saving and persistence are planned. |
| Product lookup | Manually enter a public product code, including its original capitalization. Lookup uses the existing QR endpoint. Camera scanning is planned. |
| Seller profile | Read the seller’s description, ZIP, approximate-location notice and origin disclaimer. Use public contact details when supplied. Open a published product or see an empty state. |
| Product and QR details | Read available descriptions, availability, batch and origin details. Follow links among the seller, product and QR pages. Missing origin fields retain their seller-provided-data message. |

The three primary tabs keep discovery close at hand. Lookup and detail pages use a stack so Back returns to the previous screen. Dark charcoal surfaces, fine dividers, system type and compact rectangular controls carry through the app. Gold identifies primary actions, selections and links. Search failures use a distinct error color.

The discovery screen uses the original MapLibre map, OpenFreeMap Liberty style, GeoJSON seller source and circle layer. Search results and pins share the same response. Changing a radius selects the value for the next Search. The status line describes the submitted search while the fields remain editable. Retry repeats the failed request, and Clear or a new search supersedes an earlier request.

## Files and dependencies

- Navigation and screens — updated `src/app/_layout.tsx`, moved the original discovery entry to `src/app/(tabs)/discover.tsx`, and added the tab layout, Home and Saved in the same folder. Added `src/app/lookup.tsx`.
- Detail pages — refined `src/app/sellers/[id].tsx`, `src/app/products/[sellerId]/[slug].tsx` and `src/app/qr/[code].tsx`.
- Shared presentation — updated `src/theme.ts`, `src/components/Screen.tsx`, `StatusBlock.tsx` and `OriginFacts.tsx`. Added `src/components/Action.tsx` for primary buttons.
- Assets and native identity — updated `app.json` and the launcher, foreground, monochrome, splash artwork and favicon PNGs. Added `assets/apiary.jpg` and three tab icons under `assets/navigation/`. The original reference art remains in the assets folder. The new screens use the text wordmark.
- Dependencies — the packaged `package.json` and `package-lock.json` match the input archive byte for byte. Expo 58.1.2, Expo Router 58.0.35, React Native 0.88.1 and MapLibre 11.5.1 are the locked versions. The API client and configuration also matched the original byte for byte.
- Scope — accounts, authentication, reviews, seller management and backend writes are outside this prototype. Home, Discover and Saved are accessible to guests.

## Cloud validation

| Check | Result |
| --- | --- |
| Clean dependency install | `npm ci --ignore-scripts` installed 795 packages from the lockfile. `npm ls --depth=0` passed. Cloud used Node 24.22.3 and npm 11.19.1. |
| Expo dependency compatibility | Online `expo install --check` reported “Dependencies are up to date.” The SDK’s offline fallback recommended React Native 0.88.2. The delivered lockfile retains the supplied 0.88.1. |
| ESLint and TypeScript | `npm run lint -- --max-warnings 0` and `tsc --noEmit` passed, including a pass with Expo’s route declarations generated from the new file tree. |
| Android JavaScript bundle | `expo export --platform android` produced the Hermes bundle and assets. Expo resolved the experimental Android package and scheme. |
| Route matching | The installed Expo Router matched Home, Discover, Saved, lookup, seller, product and QR paths. Parameter checks included an encoded space in a product code. |
| Screen interactions | An isolated React renderer exercised the actual screen components. Checks covered tab destinations, code trimming, blank-code and ZIP validation, radius submission, retry after editing the form, stale responses after Clear, seller selection from a row and marker, all three view modes, seller empty states and links between product and QR details. The test intercepted nine GET requests. Test fixtures and native component substitutes existed only in the cloud test harness. |
| Source and assets | Compared both manifests, the API client and server configuration with the input archive. Decoded and verified the image assets. |
| Dependency security | npm audit reported **8 affected package entries** in the supplied lockfile: **1 critical, 2 high, 5 moderate**. The critical entry is `cross-spawn` and concerns Windows process invocation. High entries are `ws` and `zod`. Moderate entries include `terser`, `minimatch` and three packages affected through dependency chains. npm also marked the locked ESLint 9 release deprecated. No audit fixes or forced upgrades were applied. |

The Android SDK, emulator and local Express/PostgreSQL services were unavailable in Cloud. Native compilation, touch gestures, actual tiles and markers, live seller counts, external contact handlers and on-device screenshots require the local setup. The Android export above is a bundle check. Production services were never contacted.

## Launch on the local Android emulator

1. Extract this ZIP into a fresh experimental directory. Open PowerShell in the folder containing `package.json`.
2. Start the existing Express API on port 3002 with its configured PostgreSQL database and boot the Pixel 9 Pro XL emulator. The development app reaches the host at `http://10.0.2.2:3002`. To verify the read-only service from Windows, use `Invoke-RestMethod 'http://127.0.0.1:3002/sellers'`.
3. Use the existing Node 22.22.3, npm, JDK and Android SDK configuration. Run the following from the extracted application folder.

```powershell
npm ci
npx expo run:android --port 8090
```

Expo generates the native project locally on the first build. The debug app installs as **HoneyFinder Experimental**, package `com.example.honeyfinder.experimental`, with scheme `honeyfinder-experimental`. Port 8090 keeps Metro separate from the original project’s default port. MapLibre requires this native build. Use the debug build for local API tests because the supplied release configuration addresses a different service.

## Local acceptance checks

| Action | Expected outcome with the supplied development dataset |
| --- | --- |
| Open Home, tap Discover sellers, then Clear | The directory returns 4 active sellers. Compare the list with the markers, and pan and zoom the map. |
| Enter 93301, choose 10 mi and tap Search | 3 sellers, with distances. Select 25 mi and search again for 4 sellers. Check 5 and 50 mi too. Other ZIPs depend on the local ZIP table. |
| Switch Map + list → List → Map | The displayed results correspond to the same submitted search. Tap a marker and a row on separate visits. Back should return to Discover with the search retained. |
| Open a seller | Inspect the real description, approximate location, public contact actions, disclaimer and products section. Sellers without products should show the empty message. |
| Open a published product or enter its public code from Home | Check the product, seller and QR links and the origin fields. If the database has no published product/code, record that limitation and check the missing-code error with an unknown code. |
| Stop the development API, submit a search, restart the API and tap Retry | An error and Retry appear, followed by results for the submitted ZIP and radius when the service recovers. |
| Open Saved, switch tabs, use Android Back and increase system text size | Check the bottom inset, keyboard, scroll, focus, labels and control reachability on the device. Saved explains the planned feature. |
| Open an experimental deep link | From PowerShell, run `adb shell am start -a android.intent.action.VIEW -d "honeyfinder-experimental://discover" com.example.honeyfinder.experimental`. Confirm that the experimental app handles the link and the original app can still launch separately. |
