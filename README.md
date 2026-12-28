# Virta

[![Android checks](https://github.com/SaeedBabai92/virta-android/actions/workflows/android.yml/badge.svg?branch=main)](https://github.com/SaeedBabai92/virta-android/actions/workflows/android.yml)

**An offline expense tracker for Android.** Record a purchase in local currency and see what is left in your euro budget.

While planning a trip to Vietnam, I wanted to answer one question. If lunch costs 60,000 đồng, how much can I still spend today? Virta shows the answer as I type, even without a connection.

<p align="center">
  <img src="docs/screenshots/home.png" width="31%" alt="Trip dashboard with today's allowance, a spending forecast and a category chart">
  <img src="docs/screenshots/entry.png" width="31%" alt="Quick entry converting 60,000 Vietnamese dong into an estimated 2.16 euros">
  <img src="docs/screenshots/insights.png" width="31%" alt="Weekly spending bars and a comparison of food purchases">
</p>

<p align="center"><sub>Finnish interface · Demo data · Mobile Chrome rendering of the packaged UI</sub></p>

## Try it

1. Start with the empty travel budget. You can also explore sample purchases under **Asetukset → Kokeile esimerkkitiedoilla**. The app opens your own entries on a fresh start.
2. Tap **+**, choose **VND**, then tap **6**, **0** and **000**. Pick a payment method and **Ruoka** (food). Selecting a category saves a small purchase.
3. Switch to airplane mode and reopen the app. The purchase and its euro value should still be there. If you used the demo, switch back to that profile.
4. Use **Asetukset → Vie Exceliin** to save an XLSX workbook with a summary and a filterable list of transactions.

[Suomenkielinen käyttöohje](docs/kaytto.md) · [Device test checklist](docs/testing.md)

## Two decisions behind the app

**Keep the cost of a purchase stable.** At a sample rate of 27,770 VND per euro, 60,000 VND rounds to €2.16. A cash exchange at 25,000 VND per euro makes the same purchase €2.40. Virta stores the original amount, rate, date and euro value with each entry. Refreshing rates leaves past entries alone. A confirmed card charge can replace an estimate.

**Separate daily spending from one-off costs.** A hotel payment reduces the trip budget once. It stays out of the daily average, so the forecast does not repeat the hotel bill every day. The forecast appears after a completed day with everyday spending.

## Code map

| Area | Implementation |
| --- | --- |
| Android | [MainActivity](src/fi/virta/kulut/MainActivity.java) hosts a WebView. [LocalClient](src/fi/virta/kulut/LocalClient.java) serves bundled files and handles a fixed HTTPS request for [Frankfurter](https://frankfurter.dev/) rates. |
| Money and budgets | [fx.js](assets/js/fx.js) rounds conversions to cents. [model.js](assets/js/model.js) calculates the daily allowance, category totals and forecast. |
| Offline data | [net.js](assets/js/net.js) validates and caches rates and saves entries in local WebView storage. [calendar.js](assets/js/calendar.js) handles trip and month boundaries. |
| Excel | [export.js](assets/js/export.js) builds the workbook. [ExcelSave](src/fi/virta/kulut/ExcelSave.java) writes it to a document chosen through Android's file picker. |

## Build and test

Use Node.js 20+, JDK 21, Android SDK Platform 36 and Build Tools 36.0.0. Set `ANDROID_HOME` and `JAVA_HOME`. The UI tests also require Google Chrome.

```sh
# Build the test APK with the installed SDK. No npm install is needed here.
node tools/build.cjs

# Install the test dependency, rebuild and run all checks.
npm ci --omit=optional --ignore-scripts
npm run check
```

The APK is written to `build/Virta-0.1.0.apk`. The first build generates a local test key in `.local/`. Keep that directory private and reuse the same key for updates. The app requires Android 8.0 or later with an up-to-date Android System WebView.

## Status and limits

This is a personal project built with AI assistance. It started as a web prototype and now runs in an Android app with a Java host and a JavaScript interface.

- Automated tests exercise the UI extracted from the APK in Chrome, validate the workbook on the JVM and check the package signature and permissions. [See the tests](tests/app.test.cjs).
- The tests simulate exchange-rate responses and the file picker. Installation, live connectivity and file saving on a physical Android phone still need verification.
- Entries stay on the device. Clearing app data or uninstalling removes them. Excel export is a snapshot, with no import or cloud sync.
- A bundled rate table supports first use without a connection. Quotes older than three days show a warning. A reference rate can differ from a bank's final charge.

### Third-party code

[JSZip and pako](assets/lib/LICENSE.txt) provide workbook compression. The [bundled SVG icons](assets/index.html) include the Lucide and Feather license notices.
