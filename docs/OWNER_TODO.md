# To do for the owner

In order. The site works on your computer without any of this.

## 1. Choose a licence for this repository

Done: MIT, in `LICENSE`.

## 2. Test on your laptop

The brief asks for 60 pictures a second on a Core Ultra 5 125H with integrated graphics. That laptop was not available, so this target is **open**. Plug in the charger, close other programs, then:

```powershell
pnpm install
```
```powershell
pnpm --filter @bm/web build
```
```powershell
pnpm bench
```

Look at "Medium" in `docs/BENCHMARKS.md`. Under 16.7 ms is 60 pictures a second. Under 22 ms is the lowest limit of 45. If it is slower, lower the values for `medium` in `TIERS` (`packages/viewer/src/stage.ts`).

Also try these by hand. A script cannot judge them:

- A real phone: touch, two-finger zoom, the sheet, heat after five minutes
- Safari and Firefox
- A screen reader, such as NVDA or VoiceOver, on one part page
- The sound

## 3. GitHub

Done: https://github.com/Diptyajeet/bare-metal. The checks run on every push.

## 4. Buy a licensed M4 model (optional)

The car on the site is an original design without BMW marks. A bought model can replace the outer body.

What to look for:

- BMW M4 G82, the 2021 version, made by hand by the seller
- Separate objects for doors, bonnet, boot lid, four wheels, glass, lights and cabin
- glTF/GLB, FBX or Blender format. FBX must be exported to GLB from Blender first
- Fewer than 400,000 triangles, or be ready to reduce it in Blender
- A licence that allows changes **and** interactive display on a public website. Many licences allow pictures only. Ask the seller in writing: every visitor's browser downloads the model
- A receipt

**Never use models taken from games**, also if a shop sells them. The import tool rejects names that point to games, but it cannot recognise every case.

Write a map file, for example `my-car.map.json`. Left side is our name, right side is the name in the bought file. `/.../` searches by pattern:

```json
{
  "rights": { "seller": "", "title": "", "url": "", "licence": "", "bought": "2027-01-15", "allowsWebDisplay": true },
  "wheels": { "fl": "Wheel_FL", "fr": "Wheel_FR", "rl": "Wheel_RL", "rr": "Wheel_RR" },
  "objects": {
    "bonnet": "Hood",
    "door_l": ["Door_L", "/^DoorL_/"],
    "door_glass_l": { "from": "Glass_Door_L", "material": "glass" }
  }
}
```

All names on our side are in `packages/content/src/generated/manifest.json`. The four wheels give scale, direction and position.

```powershell
node tools/assets/src/import.mjs my-car.glb my-car.map.json
```

This needs the raw files that `pnpm assets` makes with Blender. The result is in folders that git ignores. **Never commit it.** To see it:

```powershell
$env:BM_MODELS = "private"; pnpm dev
```

The BMW badge and other marks must not be on the model without permission from BMW. Remove them in Blender first.

## 5. Online

Done: https://bare-metal-ten.vercel.app, on the free plans of Vercel and Neon. Every push to `main` updates it, including the database. Vercel's free plan is for personal, non-commercial use.

To open accounts there:

1. Get a domain and a mail service with a simple JSON interface, such as Resend. Check prices yourself; they change.
2. In the project settings at Vercel, under "Environment Variables", set `MAIL_URL`, `MAIL_KEY`, `MAIL_FROM`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (the address of the site) and `OWNER_EMAIL` (yours). `.env.example` explains each one. Then deploy again.
3. Sign up, open the link in the mail, switch on two-step sign-in, then open `/studio`.
4. Set `CRON_SECRET` and let a timer call `POST /api/outbox` every few minutes with the header `Authorization: Bearer <CRON_SECRET>`.
5. Uploading models in the studio also needs Cloudflare, below, because files on the host do not last.

Search engines are kept out (`robots` in `apps/web/src/app/layout.tsx`). Change that when you are ready.

On another host: set `DATABASE_URL`, run `pnpm db:migrate` before each new version, and check that the host sets `X-Forwarded-For` itself.

Cloudflare, optional:

```powershell
pnpm --filter @bm/edge exec wrangler login
```
```powershell
pnpm --filter @bm/edge exec wrangler r2 bucket create bare-metal-models
```
```powershell
pnpm --filter @bm/edge exec wrangler r2 bucket create bare-metal-private
```
```powershell
pnpm --filter @bm/edge exec wrangler queues create bare-metal-events
```
```powershell
pnpm --filter @bm/edge exec wrangler queues create bare-metal-failed
```
```powershell
pnpm --filter @bm/edge exec wrangler secret put EDGE_SECRET
```

Set `WEB_ORIGIN` in `apps/edge/wrangler.jsonc`, upload the files from `apps/web/public/packages` to the first bucket, and run `wrangler deploy`. Then set `EDGE_URL`, the same `EDGE_SECRET`, and `NEXT_PUBLIC_ASSET_BASE` (the Worker's address followed by `/packages`) for the web app and build it again.

## 6. Before real visitors

- Read the `/privacy` page and add your name and contact address. Your country may require an imprint.
- Ask a lawyer about the use of the names BMW and M4, above all before anything commercial.
- Let someone check the engineering texts. Facts have sources, but the explanations are our own words.
- Set up backups for the database and try to restore one.

## 7. Content that is still thin

- Three publications support all facts. Look for more official sources, then fill the gaps shown under "Coverage" in the studio.
- Materials are confirmed for few parts. The structure view shows the others as unknown.
