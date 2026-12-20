# Meal Direct mobile apps

Native Android/iOS apps for Meal Direct, built with Expo (React Native). Each app
ships its own screens inside the APK and talks to the backend
(`https://api.mealdirectly.com/v1`) directly, so the apps keep working when the
web apps are down.

```
apps/
  admin/        MD Admin: operations console (first app)
  customer/     planned
  vendor/       planned
  rider/        planned
packages/
  core/         HTTP client (bearer + refresh + Idempotency-Key), formatters,
                typed admin API (core/admin)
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

### Develop

```bash
npm install
cd apps/admin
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
```

Keep the same keystore for every build: Android installs an update over the
existing app only when both are signed with the same key. The keystore and its
password never go in git.

Bump `expo.version` and `expo.android.versionCode` in `apps/admin/app.json`
before each new APK you install over an older one.
