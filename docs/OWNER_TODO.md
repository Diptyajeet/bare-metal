# To do for the owner

In order. The site works on your computer without any of this.

## 1. Choose a licence for this repository

There is no licence file, so nobody else may use the code. If you want to share it, add one.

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

## 3. Put it on GitHub

Create an empty repository, then add it as `origin` and push. The checks in `.github/workflows/ci.yml` start by themselves. **They have never run**, so the first run may need a fix. It also runs the database tests against a real Postgres server for the first time.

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

## 5. Go online

You need accounts for: a host for Next.js, a Postgres server, a mail service, and optionally Cloudflare. Check prices yourself; they change.

1. Create the database. Set `DATABASE_URL` and run `pnpm db:migrate`. The first visit fills it with the content of this repository.
2. Set the values from `.env.example` at your host. `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are required.
3. Set `OWNER_EMAIL` to your address. Sign up, open the link in the mail, switch on two-step sign-in, then open `/studio`.
4. Let a timer call `POST /api/outbox` every few minutes with the header `Authorization: Bearer <CRON_SECRET>`.
5. Check that your host sets `X-Forwarded-For` itself.
6. Search engines are kept out (`robots` in `apps/web/src/app/layout.tsx`). Change that when you are ready.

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
