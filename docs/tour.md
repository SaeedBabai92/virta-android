# Virta · A month in 15 screens

[Back to the project](../README.md) · [Watch the 24-second tour](screenshots/tour.gif) · [Finnish guide](kaytto.md)

These are captures of the packaged Finnish interface running in offline mobile Chrome. Each image opens at full size. The examples share one fictional ledger, frozen on 22 January. The €80 purchase and the currency conversion are previews, so the recorded total stays at €400.

## 1. Check before spending

A €750 monthly limit minus €400 of purchases and a €50 bill leaves **€300 for ten days**. Entering €80 shows what would change. A repeated coffee purchase appears as a shortcut that still needs confirmation.

<p align="center">
  <img src="screenshots/home.png" width="31%" alt="Home shows €30 left today and €300 for the rest of the month">
  <img src="screenshots/preview.png" width="31%" alt="The €80 preview reduces the monthly remainder to €220 and the daily average to €22">
  <img src="screenshots/repeat.png" width="31%" alt="Quick entry offers a previous three-euro coffee purchase">
</p>

## 2. Record a purchase in its original currency

Type **viet** to find Vietnam. Enter 60,000 đồng to see the euro estimate and the date of the stored rate. Add a description, pick an emoji or select a service shortcut.

<p align="center">
  <img src="screenshots/currency.png" width="31%" alt="Country search finds Vietnam and the VND currency">
  <img src="screenshots/entry.png" width="31%" alt="A 60,000 VND entry has a sample euro value of €2.16">
  <img src="screenshots/labels.png" width="31%" alt="The picker offers service names, everyday purchases, emojis and text search">
</p>

## 3. Follow the total back to its purchases

Groceries were **€120 instead of €80** over the same dates last month. Subscriptions add up to €33. Open **Näytä tilaukset** to see €11 for Netflix and €22 for ChatGPT. The €396 yearly figure assumes the same monthly spend.

<p align="center">
  <img src="screenshots/insights.png" width="31%" alt="The category chart accounts for €400 in recorded purchases">
  <img src="screenshots/notes.png" width="31%" alt="Matched-date comparison, annual subscription estimate and projected spending">
  <img src="screenshots/subscriptions.png" width="31%" alt="Two named subscription payments explain the full €33">
</p>

## 4. Separate the spending limit from income

Search by description or currency, choose a category and edit a transaction. The €1,350 income entry affects cash flow. It does not change the €750 spending limit. The monthly bill holds €50 until the due date.

<p align="center">
  <img src="screenshots/history.png" width="31%" alt="History filters and daily groups of income and expenses">
  <img src="screenshots/budget.png" width="31%" alt="Monthly limit split into spent, reserved and available amounts">
  <img src="screenshots/bills.png" width="31%" alt="A scheduled internet bill of €50 is due on 28 January">
</p>

## 5. Track a longer goal

A €900 opening balance covers **60% of a €1,500 travel fund**. Track new contributions across months, save a workbook on Android or switch the home screen to dark mode.

<p align="center">
  <img src="screenshots/goal.png" width="31%" alt="Travel goal shows €600 left to save">
  <img src="screenshots/report.png" width="31%" alt="Android report controls for local saving and optional OneDrive uploads">
  <img src="screenshots/dark.png" width="31%" alt="The same monthly budget in dark mode">
</p>

## Android features outside this gallery

The launcher widget opens quick entry and can display dated amounts. Each widget starts with amounts hidden. The Android file picker, launcher and Microsoft sign-in run outside the web interface. Follow the [device checklist](testing.md#android-device-checklist) to test them.

## Regenerate the tour

After [building and installing test dependencies](../README.md#build-and-test), run `npm run demo`. The [capture script](../tools/tour.cjs) creates a new offline browser profile, enters the fictional purchases, checks the totals and saves the images under `build/tour/`. The [GIF writer](../tools/TourGif.java) uses the build JDK. Review the images before updating the gallery. No phone, credentials or personal ledger are used.
