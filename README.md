# your hirono

A private, multi-account HIRONO collection tracker for web and Android.

## Workspaces

Run npm commands from the repository root. Use Node 24 and `npm ci` on a fresh checkout.

- `apps/web` contains the Next.js website, authenticated API, and artwork.
- `apps/mobile` contains the Expo Android app. It calls the same API as the website.
- `packages/catalog` holds the catalog, artwork manifests, sorting, and changelog.
- `packages/ui` contains the collectible card used on both platforms. Metro selects native primitives and Next.js selects React Native Web.

## Publish catalog updates

Edit the releases and artwork manifests in `packages/catalog`, keeping existing release and collectible IDs stable so ownership and wishlist selections carry forward. Run `npm run catalog:publish` from the repository root. The command validates the catalog, uploads referenced local artwork to the private Supabase Storage bucket `catalog`, then replaces `v1.json` after the artwork is ready. Unchanged images are reused.

The publisher uses `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) from the shell or `apps/web/.env.local`. Use the intended project's matching URL and key. The web server renders from the published snapshot and exposes it to Android at `GET /api/catalog`. Signed-in sessions keep their catalog and friends directory in memory across navigation and backgrounding. Reload the website or pull down in Android Collection or Friends to fetch a new snapshot. Profile photos use private, versioned cache entries; changing a picture gives it a new URL. The original catalog is served until the first snapshot is published.

## Develop on an Android phone

1. Start the local database and web app using the setup below. Verify the website opens at `http://localhost:3000`. The phone uses the web server for both API requests and artwork.
2. Enable Developer options and USB debugging on the phone. Connect it with a data-capable USB cable, unlock it, and accept the debugging prompt.
3. In another terminal at the repo root, run `npm run android`. The script selects JDK 17 on macOS, finds the Android SDK at `$ANDROID_HOME` or `~/Library/Android/sdk`, forwards ports 3000 and 8081, compiles a development build locally, installs it, and starts Metro. If your web server uses a different local port, set `HIRONO_WEB_PORT` when running the Android commands. If multiple devices are attached, set `ANDROID_SERIAL` to the target shown by `adb devices -l`.
4. Keep the web server and Metro running. Changes to shared components refresh on both platforms. For later USB sessions with the same native dependencies, run `npm run dev:mobile` and open the installed app. Rerun `npm run android` after changing native dependencies or Expo plugins.

Android Studio, JDK 17 and the Android SDK are required for local APK builds. The generated Gradle project lives in `apps/mobile/android`. To compile without a phone, set `ANDROID_HOME` and `JAVA_HOME`, then run:

```sh
cd apps/mobile
npx expo prebuild --platform android --no-install
cd android
./gradlew assembleDebug
```

The debug APK is at `app/build/outputs/apk/debug/app-debug.apk` under the generated Android project and uses Metro for development. To point the app at another web server, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local` before starting Metro or bundling. Production bundles require an HTTPS web origin. Android stores its account credential using Expo SecureStore. Server secrets belong in the web workspace.

To build a standalone Android APK, set `EXPO_PUBLIC_API_URL=https://www.yourhirono.com` in `apps/mobile/.env.production.local` or export it in the build shell. Run `npm run apk` from the repository root. Expo embeds the public URL at build time, so rebuild after changing it. The APK uses the hosted API and artwork without Metro or USB. Keep credentials in the web environment.

The locally signed APK is at `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`. This local release build uses the Expo project's debug signing key for sideloading. For each Android release, increase `expo.version` and `expo.android.versionCode` in `apps/mobile/app.json` before building with the same signing key. Publish a stable GitHub Release tagged `vMAJOR.MINOR.PATCH` matching the app version, attach the APK as `your-hirono.apk`, and mark the release as latest. This updates the web drawer download and lets older apps with update checking prompt on launch or return to the foreground.

Run `npm test` for collection and artwork regression checks. With the migrated local Hirono Supabase stack running, `npm run test:integration` verifies a populated legacy upgrade in a disposable database and exercises the web API with two temporary local accounts.

Run `npm run build`, `npm run check:mobile`, `npm run validate:catalog`, and `npm run lint` from the repository root. To check Android bundling independently, run `npx expo export --platform android` from `apps/mobile`.


## Local setup with OrbStack

Requirements: Node.js 20+, OrbStack running, and the project dependencies installed.

1. Start the local Supabase stack:

   ```sh
   npm run db:start
   ```

2. Print the local API URL and keys:

   ```sh
   npm run db:status
   ```

3. Copy `apps/web/.env.example` to `apps/web/.env.local` and set:

   - `HIRONO_SESSION_SECRET` to at least 32 random characters. You can generate one with `openssl rand -base64 32`.
   - `SUPABASE_URL` to the local API URL, configured for this project as `http://127.0.0.1:56321`.
   - `SUPABASE_SECRET_KEY` to the local `SECRET_KEY` shown by `npm run db:status`.

4. Start Next.js:

   ```sh
   npm run dev
   ```

The initial migration is applied by `supabase start`. HIRONO uses a dedicated port range so it can coexist with your other local Supabase projects. Local Studio is available at [http://127.0.0.1:56323](http://127.0.0.1:56323).

## Hosted Supabase setup

The hosted database is `min-hirono` (`dmufmfwkdwkhbhimumpb`) in `eu-central-1`. Link this repository and apply future migrations with:

```sh
npx supabase login
npm run db:link
npm run db:push
```

Set the same three environment variables in the Next.js hosting provider. Use `https://dmufmfwkdwkhbhimumpb.supabase.co` for `SUPABASE_URL` and the project's server-only `sb_secret_…` key for `SUPABASE_SECRET_KEY`. Never expose the secret key with a `NEXT_PUBLIC_` prefix. The legacy `SUPABASE_SERVICE_ROLE_KEY` name remains supported for older projects.

The app stores each account's progress separately in `collection_items`. Database access stays on the server behind the account login, and every collection query is scoped to the username in the signed session. Successful authentication creates a signed, HTTP-only, SameSite cookie containing the username and expiring after 30 days. Changing `HIRONO_SESSION_SECRET` immediately invalidates existing sessions. Password changes require the current password and sign that account out on every device. Existing sessions remain valid until expiry or a password change. Failed logins share a database-backed limit of ten per 15 minutes per Vercel client IP. Local and other hosts use one shared bucket.

Apply `20261205000000_secure_account_sessions.sql` before deploying the updated web app and Android client. Deploy the password form and API together. Older clients must update to change a password. The browser offers an explicit import for pre-account local collections and shows the destination username before saving.

Each item thumbnail has an independent wishlist heart. Wishlists are stored per account in `wishlist_items`, including upcoming items, and do not affect collection ownership or completion counts. Reads and updates use authenticated `/api/wishlist` routes. Apply migration `20261020010000_create_wishlist_items.sql` before deploying the wishlist UI.

Migration `20261012000000_scope_collections_by_account.sql` assigns every collection row that existed before accounts were introduced to `min`. Account credentials live in the private `accounts` table and passwords are stored only as salted bcrypt hashes. The app verifies passwords through a service-role-only database function, so password hashes are never sent to the browser.

When upgrading a populated pre-account database, the accounts migration creates the legacy owner with a random password. Provision that owner’s private password in a trusted database session before signing in. Using psql, bind a private value to the `password` variable and run the following.

```sql
update public.accounts set password_hash = extensions.crypt(:'password', extensions.gen_salt('bf', 12))
where username = 'min';
```

Profile pictures use the private `avatars` bucket in the same Supabase project. Settings lets users select a JPEG, PNG, or WebP image up to 10 MB, then drag and zoom a square crop. Only the cropped image is uploaded; the server validates it and saves a 512 × 512 WebP. The `accounts.avatar_path` column identifies the current image, and a successful replacement deletes the previous object. Uploads and image reads use authenticated app routes with the existing server credentials. Profile pictures, usernames, and collected totals are discoverable by signed-in users through search; detailed collections require a friendship. Original photos are not stored. Apply migration `20261020000000_add_account_avatars.sql` before deploying the avatar UI; no additional environment variables are needed.

Profile-picture URLs include their unique storage path as a version and consistently identify the target username across pages. Versioned responses are cached privately as immutable for up to one year; replacing a photo changes its URL immediately. Authenticated ETag revalidation returns 304 without downloading the object again. Stale version URLs return an uncached 404. Product images use Next.js optimization with a one-day minimum cache lifetime; development mode deliberately disables its browser freshness cache.

The Friends action in the account tray opens `/friends`, listing only the current account’s friends, ordered by username. Mutual connections are stored once per pair in `friendships`, with the alphabetically earlier username in `username_a` and the other in `username_b`. New accounts have no friends by default. The list shows usernames, profile pictures, and collection progress, excluding the current account. Progress counts only items in the current released catalog, matching the main collection; upcoming releases and wishlist entries are excluded. Apply migration `20261020020000_create_friendships.sql` before deploying these access restrictions.

The sticky Friends heading includes user search with a 300 ms debounce. Case-insensitive searches require at least two characters and return only an exact username match, excluding the signed-in account. Search results show profile summaries and whether a person is a friend, has sent an invite, or has been invited. Incoming invitations appear above current friends, with accept and reject buttons. Invite actions update the session’s directory after the server confirms the change.

Apply migration `20261020030000_create_friend_invites.sql` before deploying invitations. Pending invitations live in the private `friend_invites` table with one invitation per account pair. Server-only functions serialize changes per pair; acceptance creates the mutual friendship and removes the invitation atomically. Only the recipient may accept or reject. Invites do not grant collection access; rejected invitations may be sent again. The `/api/friends`, `/api/friends/search`, and `/api/friends/invites` routes always derive the acting account from its signed session.

Click a friend to open `/friends/[username]`, a read-only collection with Owned and Wishlist views, search, and product-type/Mixed IP filters. Only that account’s saved catalog items are sent to the page. Wishlists may include upcoming releases, while overall progress still counts released items only. Item cards and wishlist hearts are display-only; the existing write routes remain scoped to the signed-in account. Your own friend URL redirects to your editable collection; unknown or unconnected accounts return 404. Profile-picture uploads always target the signed-in account.

To add an account in the Supabase SQL editor, run the following with a lowercase username and a private password. Its collection starts empty and remains isolated from every other account:

```sql
insert into public.accounts (username, password_hash)
values (
  'new_username',
  extensions.crypt('choose-a-private-password', extensions.gen_salt('bf', 12))
);
```

## Deploying with Vercel

Import the Git repository into Vercel as a Next.js project and set **Root Directory** to `apps/web`. Enable access to source files outside the root directory for shared workspace packages. The framework, build command and output settings can remain on Vercel's defaults.

In **Project → Settings → Environment Variables**, add these variables for the **Production** environment:

| Variable | Value |
| --- | --- |
| `HIRONO_SESSION_SECRET` | A stable random value of at least 32 characters. Generate one locally with `openssl rand -base64 48`. |
| `SUPABASE_URL` | `https://dmufmfwkdwkhbhimumpb.supabase.co` |
| `SUPABASE_SECRET_KEY` | The `sb_secret_…` key from **Supabase → min-hirono → Connect → App Frameworks/API Keys**. |

Apply the same three variables to **Preview** only if preview deployments should access the real account collections. Otherwise, do not share preview URLs and production secrets. Local development continues to use the ignored `apps/web/.env.local` file and the OrbStack-backed database.

Important:

- Do not prefix any of these names with `NEXT_PUBLIC_`.
- Do not use the publishable or anon key for `SUPABASE_SECRET_KEY`.
- Keep `HIRONO_SESSION_SECRET` stable between production deployments. Rotating it signs everyone out.
- After adding or changing variables, redeploy the latest Vercel deployment so the new values take effect.
- Vercel provides HTTPS, so the production session cookie is automatically sent with its required `Secure` flag.

The same variables can be added from the Vercel CLI if preferred:

```sh
vercel env add HIRONO_SESSION_SECRET production --sensitive
vercel env add SUPABASE_URL production
vercel env add SUPABASE_SECRET_KEY production --sensitive
```

Each command prompts for the value without adding it to Git.

## Maintaining the changelog

The tray’s changelog modal reads from `packages/catalog/changelog.ts`. Keep one entry per date, newest first, and group related changes into short feature summaries written for collectors. Add meaningful user-facing features and improvements; leave out account creation, maintenance, internal refactoring, and reverted experiments. The initial history was backfilled from Git author dates, which are not independent deployment records.

Add pending features to an entry with `status: "unreleased"`. When shipping, change it to `"released"` and use the actual release date, merging entries if that date already exists. Review the changelog alongside feature changes so the modal stays current. Historical commit references are kept in code comments for traceability, rather than displayed to users.

## Database commands

```sh
npm run db:start   # Start the local stack
npm run db:status  # Show local endpoints and keys
npm run db:reset   # Rebuild the local database from migrations
npm run db:stop    # Stop the local stack without deleting its data
npm run db:link    # Link to the hosted min-hirono project
npm run db:push    # Apply committed migrations to the linked hosted project
```
