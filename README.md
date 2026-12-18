# AniTier

AniTier is a personal anime watchlist built with React and Vite. The goal is to turn your watchlist into a tier list by rating and ranking what you watch.

## Current features

- Create an account with email, password, and a unique username. Log in from the site header.
- Recover a forgotten password by email, change your password with the current password, and confirm email changes through both inboxes.
- Search the anime and manga catalog by title or alternative title.
- Add titles, set a rating and status, and remove entries from your private watchlist.
- Browse your personal ranking and tier list. Your account data is saved in Supabase.
- Browse Community's global ranking and tier list, search by title or alias, and filter by category. The ranking can be viewed without signing in. Signed-in users can filter by titles in their own list.
- View member profiles, including avatars, statistics and top ten titles. Send and accept friend requests and browse friends' rated rankings and tier lists.
- Request missing catalog titles and track their request status.
- Export your watchlist as JSON and import a backup from My List. Imports add or update titles that match the catalog and keep your other entries.

## Run locally

For a new Supabase project, run these SQL files in order in SQL Editor.

1. [db/schema.sql](db/schema.sql) creates the tables, constraints, and access policies.
2. [db/functions.sql](db/functions.sql) creates the functions and trigger used by the app.
3. [db/social.sql](db/social.sql) adds profiles, avatars, friendships, requests, source links and the community ranking function.
4. [db/catalog_admin.sql](db/catalog_admin.sql) creates the catalog administration functions and duplicate-prevention index.

For an existing project created before profiles and friends, run `db/social.sql` followed by `db/catalog_admin.sql`. Both can be reapplied. Keep its stored catalog and user data in Supabase. Set these variables in `.env.local` using the values from the project's Connect dialog.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

With Node.js and npm installed, run these commands from the project folder.

```bash
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. If you're using PowerShell on Windows, you can use `npm.cmd` in place of `npm`.

## Email registration

In Supabase Authentication, enable new user signup and email confirmation. Keep Secure email change enabled, require the current password when updating it, and set the minimum password length to eight characters. Set the Site URL to your deployed AniTier URL and allow its recovery URL with `?recovery=1`. For development, use `http://127.0.0.1:5173/` and `http://127.0.0.1:5173/?recovery=1`. Include any path prefix if you deploy under a subdirectory. [Supabase redirect settings](https://supabase.com/docs/guides/auth/redirect-urls)

Set up custom SMTP so people outside the Supabase project team receive confirmation emails. Accounts waiting for confirmation can request another email from the log-in dialog. For local testing against a hosted project, you can also create an auto-confirmed test account under Authentication → Users. Usernames are stored in `public.profiles` and are unique regardless of letter case. [Supabase SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)

For a dedicated Gmail account, use `smtp.gmail.com` on port `587`, sender name `AniTier`, the Gmail address as sender and username, and a Google app password as SMTP password. Enter the app password exclusively in the Supabase dashboard. [Google app passwords](https://support.google.com/accounts/answer/185833)

In Authentication → Rate Limits, AniTier uses 15 emails per hour across the project, 10 sign-up and sign-in requests per five minutes per IP (the Auth token bucket permits short bursts), and a 60-second minimum interval between emails to the same user. [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)

Once SMTP is configured, set the Confirm sign up email subject to `Welcome to AniTier — confirm your email` and use [db/email/confirm-sign-up.html](db/email/confirm-sign-up.html) as its body. Set Change email address to `Confirm your AniTier email change` with [db/email/change-email.html](db/email/change-email.html), and Reset password to `Reset your AniTier password` with [db/email/reset-password.html](db/email/reset-password.html).

## Catalog covers

Set `media.img` to the direct HTTPS URL of an approved cover in the Supabase Table Editor. Leave it empty while a cover is unavailable. The app loads the image from its host when displaying the title.

## Catalog administration

Run catalog operations as the database administrator in SQL Editor. The `catalog_admin` schema is private to the database administrator.

| Function | Parameters | Purpose |
| --- | --- | --- |
| `catalog_admin.insert_media` | title, category, year (optional), img (optional), alternative titles (optional), source URL (optional) | Creates a title or returns a matching entry's ID. |
| `catalog_admin.update_media` | media ID, JSON object of changes | Updates only the supplied fields. |
| `catalog_admin.add_media_alias` | media ID, alternative title | Adds an alias without repeating names. |
| `catalog_admin.delete_media` | media ID | Deletes an unused title. The foreign key protects titles in users' lists. |
| `catalog_admin.import_media` | JSON array | Imports new titles and reports each result. |

For JSON imports, each object needs a `title` and a `category` (`anime` or `manga`). Optional fields are `year`, `img`, `alternative_titles` (an array of strings), and `source_url` (a direct HTTPS MyAnimeList or AniList title link). Paste the array into a call to `catalog_admin.import_media('...'::jsonb)`.

The import returns the input title, media ID, and a result of `inserted`, `existing`, or `ambiguous`. Matching ignores capitalization and leading/trailing spaces and checks titles and aliases in the same category and compatible year. Different known years are allowed for distinct adaptations. Multiple possible matches are skipped for manual review. Existing records are preserved. Invalid entries abort the import so a corrected batch can be retried.

## Community rankings

[db/social.sql](db/social.sql) defines a read-only RPC function that returns the global average, number of rated votes, number of finished votes, and rank for each qualifying title. Each account can contribute one rating per title. The function ignores unrated entries and uses the nonnegative minimum vote count from `community_settings.minimum_votes` (0 by default). With that threshold, one rating is enough to rank a title. The administrator can change this value in the Table Editor.

Personal lists remain subject to their existing row-level security policies. Community displays aggregate scores and vote counts. The ranking is cached in browser memory while AniTier is open. While Community is visible, the app checks the small ranking revision counter every 30 seconds and fetches the ranking again only when it changes. Database triggers increment the revision when ratings, catalog data or the minimum vote setting change. Reset filters only changes the displayed filters. Guest and signed-in users share the two public ranking views; the personal list filter is available when signed in. The header remembers the last view visited in My Library and Community while the app is open.

Member profiles expose username, avatar, aggregate statistics and the top ten rated titles to signed-in members. Full rated rankings require an accepted friendship. Personal watchlists and email addresses remain private. Users can crop and zoom their avatars before saving a 256 × 256 JPEG in the avatars bucket. Storage only permits uploads and replacements at the authenticated user's `user-id/avatar.jpg` path, with a 512 KB file size limit and object versioning disabled. Existing avatars migrate on the next change, at which point the previous file is removed. The profile's avatar version updates the image URL to refresh the browser cache. Profile settings also allow signing out or permanently deleting the signed-in account. Deletion requires typing DELETE, removes avatar files through Storage, and calls the authenticated SQL function that deletes only the caller's account and cascades its associated rows.

## Catalog requests

Administrators can review requests and their submitters in SQL Editor:

```sql
select r.id, p.username, r.source_url, r.message, r.status, r.created_at
from public.catalog_requests r
join public.profiles p on p.user_id = r.user_id
order by r.created_at desc;
```

After reviewing a request, update its status to `approved` or `declined` in Table Editor. Requests have a daily limit and pending duplicates are rejected.
