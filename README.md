# Meal Direct mobile apps

Native Android/iOS apps for Meal Direct, built with Expo (React Native). Each app
ships its own screens inside the APK and talks to the backend
(`https://api.mealdirectly.com/v1`) directly, so the apps keep working when the
web apps are down.

```
apps/
  admin/        MD Admin: operations console (first app)
  customer/     Meal Direct: the customer ordering app
  vendor/       MD Vendor: kitchen app for food vendors
  rider/        MD Rider: delivery app for riders (live GPS)
packages/
  core/         HTTP client (bearer + refresh + Idempotency-Key), formatters,
                typed admin, vendor, rider and customer APIs (core/admin,
                core/vendor, core/rider, core/customer)
  ui/           Brand theme, components, auth (SecureStore), biometric lock,
                toasts, prompts, paged lists
```

## Admin app

- Login: `POST /auth/admin/login`. Tokens live in Android Keystore-backed
  SecureStore; refreshed through `POST /auth/refresh`.
- Fingerprint / face / phone-PIN lock on launch and after 30 seconds in the
  background.
- Screens: dashboard, orders, escalations, refunds, payments, vendors, riders,
  users, batches (rider assignment + delivery chat), settlements, payouts,
  system health, notifications. Actions follow the same role rules as the web
  admin (`packages/core/src/admin/rbac.ts`); the backend still authorizes
  every call.

## Vendor app

- Login `POST /auth/vendor/login`, signup `POST /auth/vendor/signup`, then store
  setup (`POST /vendor/onboard`) for new accounts. Fingerprint lock after 5
  minutes in the background.
- Orders board for any day, grouped by delivery slot, with a prep list (total
  portions to cook per slot) and "mark all ready". Pages through every order,
  not just the latest 20.
- Batches and rider pickup, menu editor (photo, price, category, soup, weekly
  schedule), soups, inventory (set total, adjust, sold out today), store
  status and weekly slots, payouts with withdraw, reviews, notifications,
  store settings (logo, takeaway fee, payout account). Staff see settings read
  only; the backend enforces owner rights.

## Rider app

- Login `POST /auth/rider/login`, signup `POST /auth/rider/signup`, then rider
  setup (`POST /rider/onboard`) with a live selfie.
- Online switch. While online and the app is open, the phone sends its GPS to
  `PUT /rider/location` about every 15 seconds (feeds dispatch ETAs and the
  admin live map). Going offline sends `DELETE /rider/location`.
- Pickup queue (accept, decline, arrived, confirm pickup), deliveries (start,
  arrived, confirm by the customer's 4-digit code, report issue), route with
  ETAs, batch chat with location share, earnings, payouts with withdraw and
  bank account, notifications, profile, notification settings.

## Customer app (Meal Direct)

- Login `POST /auth/customer/login`, signup `POST /auth/customer/signup` (with
  email confirmation), then first-run setup: name, phone, campus, default
  delivery spot and an optional referral code (`POST /me/complete-onboarding`).
- Home: pick a day (today to 7 days ahead) and a delivery slot; closed slots
  are greyed out using the backend's per-date cutoff. Kitchens and menus come
  from the public catalog, with stock for the chosen day and slot.
- Single-kitchen cart with soup choice, saved on the phone. Checkout uses the
  server quote (fees, discount, stock, large-order fee), room number for
  hostels, promo codes, point delivery, and wallet or Paystack payment.
- Paystack runs inside the app. When Paystack returns to the Meal Direct
  callback, the app confirms the payment with `GET /orders/:id/payment-status`
  (never trusts the checkout page) and polls for about a minute.
- Orders with live status, delivery code, rider ETA and position
  (`GET /orders/:id/tracking`), timeline, rider chat, rating, problem reports
  and reorder. Wallet with top-up, personal bank account number and history.
  Referrals, WhatsApp link, profile photo, notifications and settings.

### Develop

```bash
npm install
cd apps/admin           # or apps/vendor, apps/rider, apps/customer
npx expo start          # dev server
npx tsc --noEmit        # typecheck
```

### Build a signed APK

Needs the Android SDK (platform 37, build-tools 37, NDK 27.1.12297006) and
Java 21.

```bash
export ANDROID_HOME=/path/to/android-sdk
export MD_KEYSTORE_PATH=/secure/place/md-admin-upload.jks
export MD_KEYSTORE_PASSWORD=...
export MD_KEY_ALIAS=mdadmin
npm run admin:apk       # -> apps/admin/dist/md-admin-<version>.apk
npm run vendor:apk      # -> apps/vendor/dist/md-vendor-<version>.apk
npm run rider:apk       # -> apps/rider/dist/md-rider-<version>.apk
npm run customer:apk    # -> apps/customer/dist/md-customer-<version>.apk
```

Keep the same keystore for every build: Android installs an update over the
existing app only when both are signed with the same key. The keystore and its
password never go in git.

All four apps can share one upload key; each has its own package name
(`com.mealdirect.admin`, `.vendor`, `.rider`, `.customer`), so they install
side by side. Before publishing the customer app on Google Play, consider a
separate key for it.

Bump `expo.version` and `expo.android.versionCode` in the app's `app.json`
before each new APK you install over an older one.
