# Testing Virta

## What runs automatically

Run `npm run check` from the repository root. The build script signs a test APK. The tests read the bundled resources from that APK, so a missing script or a Windows-only archive path breaks the check.

| Test boundary | What it covers |
| --- | --- |
| [Package](../tests/package.test.cjs) | Launch activity, application ID, SDK target, permissions, asset paths, alignment and APK signature |
| [UI](../tests/app.test.cjs) | Offline first launch, stored purchases, invalid rates, reconnect, cash versus card, corrections, calendar boundaries and storage failures |
| [Workbook](../tests/WorkbookTest.java) | File name, size limit, ZIP structure and transfer of the generated XLSX bytes |

The UI runs in Chrome with a fixed date and simulated network responses. The tests change the rate between purchases and check that earlier euro amounts stay the same. A simulated message channel replaces Android's document picker.

## One regression worth checking

A purchase saved as cash used to keep the cash exchange rate if I corrected the payment method to card. That changed the label but left the wrong amount in the budget.

| Action | Expected value |
| --- | --- |
| Enter 60,000 VND with a cash rate of 25,000 VND/EUR | €2.40 |
| Correct the payment to card with a reference rate of 27,770 VND/EUR | €2.16 |
| Refresh the reference rate to 30,000 VND/EUR and edit only the description | The corrected purchase stays at €2.16 |
| Enter a new card purchase of 60,000 VND | €2.00 |

These are fixed example rates. The live rate can be different.

## Android device checklist

Physical device verification is pending. Use sample data and record the Android version, WebView version and test date.

- [ ] Install the APK and launch it for the first time in airplane mode. The dashboard should open with a dated reference rate.
- [ ] Record 60,000 VND as food. Close the app, reopen it offline and compare the amount and rate.
- [ ] Reconnect and open **VND → Päivitä**. Check the last successful request time separately from the quote date. The rate may stay the same.
- [ ] Add a personal cash rate. Switch between cash and card, then verify the actual charge field on a card expense.
- [ ] Use the Android back gesture with the quick entry sheet and the currency converter open. Check that the keyboard does not hide the save button.
- [ ] Export to **Downloads** offline. Cancel once, then save. Open both sheets and check the amount, currency, rate and EUR value.
- [ ] Install an update signed with the same test key and verify that previous entries remain.
