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
```

- Copy `.env.template` to `.env` and fill in the `EXPO_PUBLIC_FIREBASE_*` values. `src/config/firebase.ts` reads them.
- Jest only picks up `**/__tests__/**/*.test.ts`. Tests cover the pure utils in `src/utils/` (validators, text, productFilters). Code that imports Firebase or React Native isn't unit-tested.
- Vercel deploys with `npm run build:web` and serves from `dist`, with SPA rewrites and a strict CSP in `vercel.json`. If a new external origin is added (APIs, images, scripts), the CSP must be updated or the web build will block it.

## Architecture

**Layers:** `src/app` (Expo Router screens) → `src/context` (global state) → `src/services` (all Firebase access) → `src/config/firebase.ts`. Screens shouldn't call Firestore directly; they go through a service. Domain types live in `src/types`, and the path alias `@/*` maps to `src/*` (in both tsconfig and jest).

**Routing / auth gate:** `src/app/_layout.tsx` wraps the app in `SafeAreaProvider > AuthProvider > ToastProvider`. It redirects unauthenticated users to `/auth/login` and logged-in users away from `auth/*` to `/(tabs)`. New stack screens and their header options are registered here. Main navigation is `src/app/(tabs)/` (index, chats, publish, profile).

**Auth & roles** (`services/authService.ts`, `utils/validators.ts`, `constants/validation.ts`):
- Registration and normal login require an institutional email. `@alumnos.itsur.edu.mx` maps to `Role.STUDENT` and `@itsur.edu.mx` maps to `Role.TEACHER`. The student domain also ends with the teacher domain, so domain checks must exclude students explicitly.
- `Role` is an uppercase string enum (`STUDENT | TEACHER | ADMIN`). `docs/Arquitectura_Base_de_Datos.md` shows lowercase values, but the code is authoritative.
- Admins log in via `/auth/admin-login` (`loginAdmin`, which bypasses the domain check and requires `role === ADMIN` in the user's Firestore doc). Admin screens guard themselves client-side with `user.role !== Role.ADMIN`. `scripts_backup/CREATE_ADMIN.md` documents how admins are created.
- Firebase Auth persistence differs by platform: `getAuth` on web, and `initializeAuth` with AsyncStorage on native (see `config/firebase.ts`).
- `AuthContext` subscribes via `subscribeToAuthChanges` and exposes the Firestore `User` profile, not the Firebase user.

**Security rules (`firestore.rules`):** deny-by-default, versioned in the repo and tested in `firestore-tests/rules.test.ts`. Access requires being a "member": signed in, with a `/users/{uid}` doc whose `status` is `active` (missing counts as active). That doc can only be created with an institutional email and a matching role, and `ADMIN` can't be self-assigned. When a service starts writing a new field, collection, or cross-user update, update the rules and add a test for it, or the write fails with `permission-denied` in production.

**Service conventions:**
- Mutations usually return `{ ...; error?: string }` or `{ success, error? }` with Spanish error messages, rather than throwing.
- Real-time data uses `subscribeTo*` functions that wrap `onSnapshot` and return an unsubscribe function. Call them from a `useEffect` and return the unsubscribe as cleanup.
- Firestore `Timestamp`s are converted to ISO strings at the service boundary. Types use `string` dates.
- Log through `utils/logger.ts` rather than `console`.

**Data model specifics:**
- **Images are not stored in Firebase Storage.** `storageService.uploadImage` resizes and compresses the image to an 800px-wide JPEG and returns a `data:` base64 URI, which is stored inline in Firestore documents. `deleteImageByUrl` is a no-op. Keep image sizes small because of the Firestore document size limit.
- **Chats:** there is one chat per user pair, with ID `buildChatId(a, b)` (the sorted UIDs joined by `_`), regardless of product. The current product's info is overwritten on the chat doc. Messages live in the `messages` subcollection. Sending a message also creates a notification via `notificationService`.
- Other collections are `products`, `transactions`, `reviews`, `reports`, `notifications`, and `users` (see `docs/Arquitectura_Base_de_Datos.md` for the intended schema). Transactions, reviews, and the stock reduction in `productService.reduceProductStock` are linked: a completed sale updates stock, and the buyer can review the seller.

**Cross-platform UI:**
- Use `utils/crossPlatformAlert.ts` (`showAlert`, `showConfirm`, `showImageSourcePicker`) instead of `Alert.alert` directly, because RN `Alert` doesn't work on web. Use `useToast()` from `ToastContext` for transient feedback.
- Colors and typography come from `src/theme/`. The primary color is `#003366`.
- PWA: `public/` (manifest, icon) isn't copied by the Expo export, so `scripts/postbuild.js` copies it into `dist/` and injects manifest, apple-touch-icon, viewport, and safe-area CSS into `dist/index.html`. Keep that in sync with the `<Head>` block in `src/app/_layout.tsx` and with `src/app/+html.tsx`.

**Ignore:** `src_backup/`, `scripts_backup/` (except as reference), `.gitignore_backup`, and the `docs/` presentation and report files are legacy or academic material, not part of the build.
