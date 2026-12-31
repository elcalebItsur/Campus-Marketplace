# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Campus Marketplace ("Marketplace ITSUR"): an Expo / React Native app (iOS, Android, and web PWA) where members of ITSUR buy and sell items. The backend is Firebase only (Auth + Firestore); there is no custom server. UI text, comments, and docs are mostly in Spanish, so keep new user-facing strings in Spanish.

The license is source-available for academic use only, with commercial use prohibited (see `LICENSE`).

## Commands

```bash
npm install
npm start                 # expo start (press a / i / w for Android / iOS / web)
npm run web               # expo start --web
npm test                  # jest (ts-jest, node env)
npx jest src/utils/__tests__/validators.test.ts   # single test file
npx jest -t "test name"                           # single test by name
npx tsc --noEmit          # type-check (no lint script exists)
npm run build:web         # expo export --platform web + scripts/postbuild.js -> dist/
npm run test:rules        # firestore.rules tests (firestore-tests/) on the Firestore emulator; needs Java
npm run deploy:rules      # publish firestore.rules to the Firebase project (needs `firebase login`)
npm run deploy:indexes    # publish firestore.indexes.json (the home catalog query needs it)
npm run deploy:functions  # build and deploy functions/ (push notifications; needs the Blaze plan)
npm run build:android:preview   # EAS cloud build (APK); also build:ios:simulator, build:android, build:ios. Setup in README (EAS section)
npm run emulators         # local Auth + Firestore emulators (leave running)
npm run seed:emulators    # sample school, users (password demo1234), products and a chat
node scripts/seed-emulators.js --many   # same, plus 100 extra products to test catalog pagination
npm run web:emulators     # web app wired to the emulators (no .env needed)
npm run go                # Expo Go on a phone with the real Firebase project (.env)
npm run emulators:lan     # emulators listening on the LAN (0.0.0.0) so a phone can reach them
npm run go:emulators      # Expo Go wired to the LAN emulators (detects this PC's IP; --host <ip> to override)
node scripts/schools.js   # manage schools/domains/admin roles (needs GOOGLE_APPLICATION_CREDENTIALS); see file header
```

- Copy `.env.template` to `.env` and fill in the `EXPO_PUBLIC_FIREBASE_*` values. `src/config/firebase.ts` reads them.
- Jest only picks up `**/__tests__/**/*.test.ts`. Tests cover pure modules in `src/utils/` and `src/theme/` (including a WCAG contrast check of the palette). Code that imports Firebase or React Native isn't unit-tested.
- To review UI changes, use the emulator workflow above: seeded accounts are listed in `scripts/seed-emulators.js`.
- Expo Go: phone and PC on the same Wi-Fi; allow ports 8081, 9099 and 8080 through the PC firewall. Google sign-in doesn't work in Expo Go (the login screen falls back to email and password there). Check native bundling with `npx expo export --platform android --platform ios`.
- Google sign-in: web uses Firebase's popup (`loginWithGoogleWeb`); native uses `@react-native-google-signin/google-signin` (lazy-required in `hooks/useGoogleSignIn.ts`, unavailable in Expo Go) and passes the idToken to `loginWithGoogleNative`. It needs `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (both platforms), the build's SHA-1 registered on the Firebase Android app, and on iOS `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, from which `app.config.js` derives the URL scheme plugin. Steps in README.
- Push notifications: `functions/` (own package, Node 22, `firebase-functions` v2) has `sendPushOnNotification`, triggered on every new `/notifications` doc; it reads `users/{uid}/pushTokens` with the Admin SDK and posts to Expo's push API (pure logic in `functions/src/push.ts`, tested by the root jest). The app side is `services/pushService.ts` (lazy-requires `expo-notifications`; `PUSH_SUPPORTED` is false on web, Expo Go, simulators and before `eas init`), `hooks/usePushNotifications.ts` (in `_layout.tsx`: registers the token, foreground handler, tap -> `utils/notificationRoute.ts`) and `components/notifications/PushPermissionCard.tsx` (asks in context). Logout deletes the device token before signing out. Android needs `GOOGLE_SERVICES_JSON` (EAS file variable, read by `app.config.js`). Root `tsconfig.json` excludes `functions/`; build it with `npm --prefix functions run build`.
- Native builds use EAS (`eas.json`: `preview` APK, `simulator`, `production` with remote auto-increment). `.env` isn't uploaded; variables live in EAS environments (`eas env:push`). The `eas-build-post-install` hook runs `scripts/check-build-env.js`, which fails the build if Firebase variables are missing or `EXPO_PUBLIC_USE_EMULATORS=1`.
- Vercel deploys with `npm run build:web` and serves from `dist`, with SPA rewrites and a strict CSP in `vercel.json`. If a new external origin is added (APIs, images, scripts), the CSP must be updated or the web build will block it.

## Architecture

**Layers:** `src/app` (Expo Router screens) → `src/context` (global state) → `src/services` (all Firebase access) → `src/config/firebase.ts`. Screens shouldn't call Firestore directly; they go through a service. Domain types live in `src/types`, and the path alias `@/*` maps to `src/*` (in both tsconfig and jest).

**Routing / auth gate:** `src/app/_layout.tsx` wraps the app in `SafeAreaProvider > AuthProvider > ToastProvider`. It redirects unauthenticated users to `/auth/login` and logged-in users away from `auth/*` to `/(tabs)`. New stack screens and their header options are registered here. Main navigation is `src/app/(tabs)/` (index, chats, publish, profile).

**Multi-school (tenants):** the marketplace is split by school. `/schools/{schoolId}` holds the name, and `/schoolDomains/{domain}` maps an email domain (e.g. `alumnos.itsur.edu.mx`) to `{ schoolId, role }`. Both are managed only with `scripts/schools.js` (Admin SDK: `add-school`, `migrate`, `set-role`), never from the app. Every `users`, `products`, `chats`, `transactions`, `reviews` and `reports` doc carries `schoolId`, and schools never see each other's data.
- **Every list query on `products`, `users`, `reviews` or `reports` must include `where('schoolId', '==', user.schoolId)`.** Otherwise the rules reject the whole query, not just the other schools' docs. Chats, transactions and notifications are queried by participant/owner, so they don't need it.
- New docs take `schoolId` from the current user, or from the product when the action is about a product.
- `AuthContext` exposes `school` (the `School` doc), so UI text uses `school?.shortName` instead of hardcoding "ITSUR".

**Auth & roles** (`services/authService.ts`, `services/schoolService.ts`, `types/role.ts`):
- Registration and login look up the email's domain in `/schoolDomains` (`lookupSchoolForEmail`); the school and role come from there. No domains are hardcoded in the app. `ensureProfile` creates the `/users` doc on first login (email or Google) and signs out if the domain isn't registered or the account is suspended.
- `Role` is an uppercase string enum: `STUDENT`, `TEACHER`, `EXTERNAL` (invited non-member), `SCHOOL_ADMIN` (moderates only their school), `ADMIN` (platform super admin). Use `isAdminRole()` / `isSuperAdmin()` instead of comparing to `Role.ADMIN`. Admin roles are assigned only with `node scripts/schools.js set-role`. `docs/Arquitectura_Base_de_Datos.md` shows lowercase values, but the code is authoritative.
- Admins log in via `/auth/admin-login` (`loginAdmin`, which doesn't require an institutional email). Admin views are scoped to the admin's own `schoolId`.
- Firebase Auth persistence differs by platform: `getAuth` on web, and `initializeAuth` with AsyncStorage on native (see `config/firebase.ts`).
- `AuthContext` subscribes via `subscribeToAuthChanges` and exposes the Firestore `User` profile (not the Firebase user) for any status; it is `null` only while the profile doesn't exist. It also exposes `access` (`getAccessState` in `utils/access.ts`: `active | pending | rejected | suspended | reported | expired`). `_layout.tsx` sends any non-`active` user to `/account-status`.

**External people** (`services/invitationService.ts`, `services/externalService.ts`, `constants/externals.ts`):
- A member (any role except `EXTERNAL`, see `canInvite()`) generates a single-use code in `/invitations/{code}`, valid 7 days. The person registers at `/auth/register-external` with the code and a photo of their ID; one batch creates `users/{uid}` (`role: EXTERNAL`, `status: pending`, school taken from the invitation), claims the invitation and writes `/verifications/{uid}` (base64 ID image, readable only by the owner and that school's admins).
- School admins review in `/admin/externals`: approving sets `status: active` + `expiresAt` (max 1 year) and deletes the verification; they can also reject, renew, suspend and reset reports.
- Supervision: an external loses access when `expiresAt` passes or `reportCount` reaches `EXTERNAL_MAX_REPORTS` (3). `reportCount` counts distinct reporters via `users/{uid}/reportMarkers/{reporterId}`, written in the same batch as the report (`reportService.createReport` with `targetUserId`). Both limits are enforced in the rules (`hasAccess`), not just the UI.

**Security rules (`firestore.rules`):** deny-by-default, versioned in the repo and tested in `firestore-tests/rules.test.ts`. Access requires being a "member": signed in, with a `/users/{uid}` doc whose `status` is `active` (missing counts as active) and, for `EXTERNAL`, not expired and under the report limit. That doc can only be created with a registered domain (its `schoolId` and `role` must match `/schoolDomains`) or, for externals, with a valid unused invitation. Cross-user writes (chat, sale, review, notification) require the other user to be from the same school. When a service starts writing a new field, collection, or cross-user update, update the rules and add a test for it, or the write fails with `permission-denied` in production.

**Service conventions:**
- Mutations usually return `{ ...; error?: string }` or `{ success, error? }` with Spanish error messages, rather than throwing.
- Real-time data uses `subscribeTo*` functions that wrap `onSnapshot` and return an unsubscribe function. Call them from a `useEffect` and return the unsubscribe as cleanup.
- Firestore `Timestamp`s are converted to ISO strings at the service boundary. Types use `string` dates.
- Log through `utils/logger.ts` rather than `console`.

**Data model specifics:**
- **Images are not stored in Firebase Storage.** `storageService.uploadImage` resizes and compresses the image to an 800px-wide JPEG and returns a `data:` base64 URI, which is stored inline in Firestore documents. `deleteImageByUrl` is a no-op. Keep image sizes small because of the Firestore document size limit.
- **Chats:** there is one chat per user pair, with ID `buildChatId(a, b)` (the sorted UIDs joined by `_`), regardless of product. The current product's info is overwritten on the chat doc. Messages live in the `messages` subcollection. Sending a message also creates a notification via `notificationService`, which the push function turns into a push.
- **Catalog pagination:** `subscribeToProducts(schoolId, maxItems, cb)` orders by `createdAt` desc with the composite index in `firestore.indexes.json`; the home screen raises `maxItems` by `PRODUCTS_PAGE_SIZE` (40) on scroll or "Cargar más". Search and filters run client-side over the loaded products only. If the index is missing it falls back to the old unordered 200-product query.
- Other collections are `products`, `transactions`, `reviews`, `reports`, `notifications`, `invitations`, `verifications`, and `users` (see `docs/Arquitectura_Base_de_Datos.md` for the intended schema). Transactions, reviews, and the stock reduction in `productService.reduceProductStock` are linked: a completed sale updates stock, and the buyer can review the seller.

**Cross-platform UI:**
- Use `utils/crossPlatformAlert.ts` (`showAlert`, `showConfirm`, `showImageSourcePicker`) instead of `Alert.alert` directly, because RN `Alert` doesn't work on web. Use `useToast()` from `ToastContext` for transient feedback.

**Design system** (brief: `docs/design/hybrid-ui.md`; implementation: `docs/design/design-system.md`). For UI work, also load the `frontend-design`, `design:*` and `ui-ux-behaves:*` skills, as the brief requires.
- Flat by default: surfaces separate with a 1px `colors.border`, not shadows. Glass (`components/ui/GlassSurface`) is only for layers floating over moving content (mobile tab bar, sticky action bars, sheets and dialogs).
- Tokens live in `src/theme/`: `colors` (+ `glass`), `typography`, `tokens.ts` (`spacing`, `radius` by hierarchy, `motion`, `elevation`, `focusRing`, `layout`). Avoid new hex literals. `accent` gold is a fill only (price tag, "Vender"), always with `primary` text on it.
- Font is Archivo, loaded in `_layout.tsx`. On native each weight is its own family, so every text style needs `fontFamily: fontFor(weight)` next to `fontWeight`, or a `typography.presets` spread.
- Use `AppButton` / `AppInput` (they handle hover, focus, pressed, disabled, loading and error states). Interactive elements need `accessibilityRole` and a label; icon-only buttons need `accessibilityLabel`.
- Copy is sentence case (no all-caps labels, no Title Case, no emojis in UI). Format money with `formatPrice` (never `toFixed`) and conditions with `constants/products.ts`.
- Navigation is one floating glass tab bar on every platform (`components/navigation/FloatingTabBar`, passed as `tabBar` in `(tabs)/_layout.tsx`); desktop web uses the sidebar. Tab screens pad the end of their scroll with `useTabBarSpace()`; stack screens with `useBottomSpace()`. Respect `useReducedMotion()` for decorative animation.
- Safe areas: always use the real insets from `react-native-safe-area-context` (works on web via `viewport-fit=cover`). Status bar is dark on white everywhere (iOS PWA uses `apple-mobile-web-app-status-bar-style: default`, `theme-color` is white), so screen headers are white.
- PWA: `public/` (manifest, icon) isn't copied by the Expo export, so `scripts/postbuild.js` copies it into `dist/` and injects manifest, apple-touch-icon, viewport, and safe-area CSS into `dist/index.html`. Keep that in sync with the `<Head>` block in `src/app/_layout.tsx` and with `src/app/+html.tsx`.

**Ignore:** `src_backup/`, `scripts_backup/` (except as reference), `.gitignore_backup`, and the `docs/` presentation and report files are legacy or academic material, not part of the build (`docs/design/` is current).
