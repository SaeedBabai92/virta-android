# Virta · Daily budgeting for Android

[![Android checks](https://github.com/SaeedBabai92/virta-android/actions/workflows/android.yml/badge.svg?branch=main)](https://github.com/SaeedBabai92/virta-android/actions/workflows/android.yml)

[Product tour](docs/tour.md) · [Build locally](#build-and-test) · [Test coverage](docs/testing.md) · [Käyttöohje suomeksi](docs/kaytto.md)

**What would an €80 purchase leave for the rest of the month?** With €300 left for ten days, your daily average would fall from €30 to €22. Virta shows that change as you type, before you save.

[![Six scenes from Virta 2.4 showing the daily allowance, an €80 purchase preview, VND conversion, category analysis, subscriptions and a savings goal](docs/screenshots/tour.gif)](docs/tour.md)

*24-second tour · Finnish interface · Sample data · [View the 15 still images at your own pace](docs/tour.md)*

## Try it offline

1. Open **Asetukset → Kokeile esimerkkitiedoilla** to explore the separate sample ledger.
2. Tap **+** and type a price. Check the monthly balance and the new average per remaining day. Close the sheet to discard the preview.
3. For a purchase abroad, tap **+ → EUR**, search for **viet**, choose **VND**, enter **60** and tap **000**. Pick a category to record the purchase. Search for **VND** under **Tapahtumat** to find it again.
4. Open **Analyysi** and tap a category to inspect the purchases behind its total. Go to **Budjetti → Säästöt** to create a goal that spans several months.

Return to **Asetukset → Takaisin omiin tietoihin** before entering personal expenses or looking for the 12-month report.

## What the app handles

| Question | Where to look |
| --- | --- |
| What can I spend today? | **Koti** shows the daily allowance, the monthly balance and a forecast. Choose and reorder the cards. |
| Can I repeat an expense? | **Pikakirjaus** suggests up to two frequent purchases for confirmation. Choose a name, emoji, favorite category or a category of your own. |
| Where did the money go? | **Analyysi** compares matching dates, estimates annual subscription costs and links to individual purchases. **Tapahtumat** filters by text, month, category or type. |
| What is already committed? | **Budjetti** tracks spending limits, income, recurring bills, savings and investments. The app records amounts without moving money. |
| Can I check without opening the app? | The optional Android widget hides amounts by default. Confirm visibility per widget or use **+ Lisää meno** to open quick entry. |
| Can I take my data with me? | Save an Excel workbook locally or generate a rolling 12-month report. OneDrive uploads are optional and one-way. |

## Three decisions behind the numbers

**Lock the rate at purchase time.** At a sample rate of 27,770 VND per euro, 60,000 VND rounds to €2.16. A cash rate of 25,000 VND per euro gives €2.40. Each entry keeps its original amount, rate and euro value. A later rate update leaves earlier purchases unchanged.

**Reserve a bill once.** A scheduled bill reduces the available budget before its due date. On the first use on or after that date, the bill becomes an expense and the reservation disappears. A €750 limit, €400 spent and a €50 bill leave €300 available on either side of that change.

**Estimate future spending from completed days.** The forecast uses the average of everyday expenses from past days. Fixed costs count once. The estimate subtracts what was spent today from today's expected amount, down to zero. A category comparison requires records in both periods.

## Code map

| Area | Implementation |
| --- | --- |
| Android host | [MainActivity](src/fi/virta/kulut/MainActivity.java) hosts a WebView. [LocalClient](src/fi/virta/kulut/LocalClient.java) serves bundled files and requests rates from [Frankfurter](https://frankfurter.dev/). |
| Entry and storage | [Quick entry](assets/js/quick.js) handles price previews and repeat confirmation. [Currency conversion](assets/js/fx.js) rounds to cents. [Local storage](assets/js/net.js) validates ledger data. |
| Budget and trends | [Monthly calculations](assets/js/model.js), [bills](assets/js/bills.js), [goals](assets/js/goal.js) and [insights](assets/js/insights.js) share the same entries. |
| Widget | [Widget bridge](src/fi/virta/kulut/WidgetBridge.java) passes dated budget figures to the [Android provider](src/fi/virta/kulut/BudgetWidget.java). |
| Reports | [Excel export](assets/js/export.js) and [annual report](assets/js/annual.js) build workbooks. [SyncJob](src/fi/virta/kulut/SyncJob.java) handles optional background uploads. |

## Build and test

Use Node.js 20+, JDK 21, Android SDK Platform 36 and Build Tools 36.0.0. Set `ANDROID_HOME` and `JAVA_HOME`. UI tests require Google Chrome.

```sh
# Build the test APK with the installed SDK.
node tools/build.cjs

# Install the test dependency, rebuild and run the checks.
npm ci --omit=optional --ignore-scripts
npm run check
```

The build produces `build/Virta-2.4.0.apk` for Android 8.0 or later with an up-to-date System WebView. The first build creates a local test key in `.local/`. Keep the key private and reuse it for upgrades. A fresh clone creates a different key.

See the [test plan](docs/testing.md) for the three optional offline upgrade fixtures, physical device checks and known limits. The [tour generator](tools/tour.cjs) uses a clean browser profile and invented purchases.

## Data and limitations

- The app works offline without an account or bank access. Clearing app data or uninstalling removes local records. Excel exports cannot restore them.
- Connecting to OneDrive sends the full personal report to the account's app folder. Future uploads replace that workbook, even when the ledger is empty. Keep manual edits in a separate copy. Disconnecting leaves the uploaded file in place.
- Reference rates can differ from card charges. The offline table has a date and the app flags stale quotes.
- Automated checks cover bundled screens and simulated integrations. Physical widget behavior, an Android installation upgrade and live OneDrive sign-in still need device verification.

<details>
<summary>Optional OneDrive setup</summary>

Register a public client in [Microsoft Entra](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app) for personal Microsoft accounts. Enable public client flows for device sign-in. Virta requests delegated [Files.ReadWrite.AppFolder](https://learn.microsoft.com/en-us/graph/onedrive-working-with-appfolder) and offline access for background updates. In **12 kuukauden raportti → Yhdistä OneDriveen**, enter the public application ID. Never include a client secret.

</details>

## Acknowledgements

This personal project was built with AI assistance. [JSZip and pako](assets/lib/LICENSE.txt) provide workbook compression. [Bundled icons](assets/index.html) include the Lucide and Feather notices. [Unicode Emoji and CLDR](assets/lib/UNICODE.txt) supply emoji data and search labels.
