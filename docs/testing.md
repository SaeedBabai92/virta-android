# Testing Virta for Android

Follow the [build instructions](../README.md#build-and-test) and run `npm run check`. The build signs a test APK. The browser tests load the packaged interface in Chrome, control the date and simulate network and platform responses. Java checks exercise the platform-independent parts of the Android integration.

## Automated checks

| Area | What to verify |
| --- | --- |
| [APK](../tests/package.test.cjs) and [offline startup](../tests/app.test.cjs) | Launch activity, SDK target, permissions, asset paths, alignment, signature, storage and calendar boundaries |
| [Price previews](../tests/quick.test.cjs), [entry](../tests/entry.test.cjs) and [labels](../tests/services.test.cjs) | Preview without saving, confirm a repeat, find a name or emoji and correct a purchase |
| [Bills](../tests/bills.test.cjs), [insights](../tests/insights.test.cjs) and [details](../tests/details.test.cjs) | Replace a reservation with one expense, compare matching dates and trace totals to purchases |
| [Savings](../tests/goal.test.cjs) and [widget](../tests/widget.test.cjs) | Carry a goal across months and handle widget state and date changes |
| [Annual report](../tests/annual.test.cjs), [sync](../tests/sync.test.cjs) and [cloud](../tests/cloud.test.cjs) | Generate a workbook and exercise the simulated upload flow, including failures |

## Reproduce the upgrade checks

[Three upgrade tests](../tests/upgrade.test.cjs) require earlier APKs. Supply local copies using the paths below or point the corresponding environment variables at the files. Run `npm run check` again. A missing file skips just that case. These checks exercise saved data across app versions in a browser. Android installation and signing are separate checks.

| Previous build | Default local path | Override |
| --- | --- | --- |
| 2.0.0 | `build/Virta-2.0.0.apk` | `VIRTA_PREVIOUS_APK` |
| 2.2.0 | `build/Virta-2.2.0.apk` | `VIRTA_220_APK` |
| 2.3.0 | `build/Virta-2.3.0.apk` | `VIRTA_230_APK` |

For 2.4.0 the local run passed all 99 tests. The hosted runner passed 96 and skipped these three because the repository excludes APKs.

## Exchange-rate regression

Use fixed example rates. A change of payment method should recalculate the purchase. A later change of description should preserve the corrected value.

| Action | Expected value |
| --- | --- |
| Enter 60,000 VND with a cash rate of 25,000 VND/EUR | €2.40 |
| Correct the payment to card with a reference rate of 27,770 VND/EUR | €2.16 |
| Refresh the reference rate to 30,000 VND/EUR and edit only the description | €2.16 |
| Enter a new card purchase of 60,000 VND | €2.00 |

## Android device checklist

Device verification is pending. Use an isolated test profile with fictional data. Record the Android version, launcher, WebView version, build and test date.

- [ ] Start in airplane mode, enter 60,000 VND, close the app and reopen it. Verify the saved amount and quote date. Reconnect and refresh the rate.
- [ ] Preview a purchase, cancel via the back gesture and confirm the ledger is unchanged. Check numeric input and the save button with the keyboard open.
- [ ] Add two widgets. Verify both start with hidden amounts. Reveal one with confirmation, leave the other hidden, then open a new expense from the widget. Check the date and amounts after midnight.
- [ ] Use the Android file picker offline. Cancel once, then save an Excel export to Downloads. Open the workbook and check the original currency, rate and EUR value.
- [ ] Install the update over a previous build signed with the same key. Verify purchases, custom categories and budgets survive. Do not uninstall between versions.
- [ ] If testing OneDrive, use a dedicated account with no important workbook in the app folder. Check sign-in, a replacement upload, retry after reconnect and disconnection.

To review the interface separately, [regenerate the tour](tour.md#regenerate-the-tour) and compare the screens with the recorded totals. Screenshots do not exercise Android system dialogs.
