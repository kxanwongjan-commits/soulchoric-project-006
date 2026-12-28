# Soulchoric Project 006 — Explorer System

Static Thai-language explorer portal. Authentication and persistent profiles, inventory, and activity history are backed by Supabase. Row-level security protects user data; admin-only inventory grants are checked inside a database function, not trusted from the browser.

## 1. Create Supabase project

1. Create a project at [supabase.com](https://supabase.com/).
2. In **SQL Editor**, run the full contents of [`supabase/schema.sql`](supabase/schema.sql).
3. In **Project Settings → API**, copy the Project URL and the publishable key (or legacy `anon` key). These are client-side values; **never use `service_role` or a secret key in this website**.
4. Put the URL and publishable/anon key in `config.js`.
5. In **Authentication → URL Configuration**, set the Site URL to the deployed Pages URL and add that URL to the Redirect URLs list.
6. Enable email/password sign-in. If email confirmation is on, new explorers must confirm their email before signing in.

New sign-ups get the `user` role. The following operators are authorized for admin access:

- `kxanwongjanloy@gmail.com`
- `manunchaya.ff@gmail.com`

Running `supabase/schema.sql` promotes existing profiles with those emails and makes future sign-ups with those emails create `admin` profiles automatically. To use another administrator, run this in the SQL Editor, replacing the email:

```sql
update public.profiles
set role = 'admin'
where lower(email) = lower('owner@example.com');
```

Do not make `role` editable in the client or expose the Supabase service key. User profiles and item history are protected by RLS; only an admin can call `admin_add_inventory_item`.

## Admin website customization

After running the schema above and setting the Supabase client config, sign in with an admin account and open **ปรับแต่งเว็บ**. Change the site title, header text, background, menu bar color, normal/active/hover menu text, active underline, menu height and spacing, paper/accent/text/muted/border colors, body/heading/monospace fonts, font scale, and corner radius. Add custom pages, rename them, add/delete/reorder content sections, and reorder custom pages before saving. Page and section text is rendered as plain text, never executable HTML. Core account/profile pages remain protected and cannot be deleted. Settings are stored in the shared `site_settings` table, readable by visitors and writable only through the admin-checked `admin_save_site_settings` database function. A static demo without Supabase saves its preview settings only in that browser.

Admins can also open **บัญชีสมาชิกทั้งหมด**, choose a member, and edit that member's profile, status, HP, sanity, balance, portrait, and inventory. The same form manages up to 20 custom titled text sections for that member's personnel file; sections can be added, removed, and reordered. User-specific sections are stored on the profile row, shown only in that member's own file (or to admins), and saved through the admin-checked `admin_update_explorer` RPC. Their body is rendered as plain text.

## 2. Publish on GitHub Pages

1. In this repository, open **Settings → Pages** and choose **GitHub Actions** as the build and deployment source.
2. Push/merge changes to `main`. The workflow in `.github/workflows/pages.yml` publishes the root site.
3. Wait for the **Deploy to GitHub Pages** workflow, then use the Pages URL shown in repository settings.
4. Add that URL to the Supabase Auth Site URL and Redirect URLs as described above.

The repository is private. GitHub Pages availability for a private repository depends on the account plan; if Pages is unavailable, use a public repository or a static host connected to this repository. The web app itself is intended to be reachable by its visitors once deployed.

## Local preview

Serve the repository root with any static HTTP server, then open its local URL. Opening `index.html` directly as a `file://` URL is not supported by Supabase Auth. Until `config.js` is configured, the login form stays disabled and explains what setup is missing.
