# Decisions

Each entry: what was chosen, and why. Newest last.

1. **Scope: milestones 1 to 4.** One complete car, accounts and the content studio. Quizzes, a second car, shared tours, a timeline and an assistant are not built.
2. **All shapes are original and made by scripts.** Free models with clear rights and separate inner parts were not found. Scripts are repeatable, and published sizes go in as numbers.
3. **Merged meshes with a style texture, not one mesh per part.** See GRAPHICS.md. It keeps draw calls below 100 and makes "take apart" one texture write.
4. **No shadow map.** A soft calculated shadow under the car looks better on a dark floor and costs almost nothing.
5. **The engine runs 60 times slower.** At real speed the valves are a blur. The page says so.
6. **Rod length, valve timing and valve lift are stand-ins.** They are not published. Tests check that pistons and valves never touch with them.
7. **Planet gears turn with their carrier.** Their own spin is not shown. Speeds of ring, sun and carrier follow the real equation.
8. **Default paint is ochre.** Dark paint vanished in the dark room; red and black were ruled out by the brief.
9. **PGlite locally, Postgres in production.** Same SQL, same migrations. PGlite has one connection, so races between many connections are only tested in GitHub Actions.
10. **Search uses words, spelling and synonyms.** An interface for comparing meaning exists (`Embedder`), without an implementation, because it needs a paid or large model. The pgvector column was therefore left out.
11. **A draft never blocks a release.** Publishing uses the last approved version of a part and lists what it left out.
12. **`OWNER_EMAIL` makes the first owner.** It works only for a confirmed address, so nobody can claim it by typing it.
13. **Port 3210.** Other tools, such as Docker, often use 3000.
14. **Playwright's small headless browser.** The full Chromium did not start on the build computer. Safari and Firefox were not tested.
15. **Uploaded models are checked, not published automatically.** A bought model needs a map of names, which a person writes. `tools/assets/src/import.mjs` does the rest.
16. **Page texts outside the car view are in the page files.** The words of the car view are in `src/i18n/en.ts`. Move the others there when a second language is really planned.
17. **ESLint 9.** The Next.js rules did not support version 10 when this was set up.
18. **All shaders are built before the 3D picture replaces the still one.** The first click on a new look had to wait for its shader, in some runs for 344 ms. Preparing them later, while the page was idle, did not work reliably. The price: the still picture stays about a second longer.
19. **Heavy view changes wait until the pressed button has been drawn.** The button answers at once; the 3D change follows one frame later.
20. **The build never opens the database.** Several build workers opened the empty local one at the same time, and a fresh clone could not be built.
21. **On GitHub, browser tests run one at a time on three machines.** Without a graphics card the 3D view reaches about 3 pictures a second, and two tests at once starve each other.
22. **The address is not written while another page is loading.** Next.js drops a page change when the address is replaced in the meantime. On a computer without a graphics card, "Put it back together" got stuck in 3 of 9 tries before this, and in none of 6 after.
23. **Accounts stay closed on a real server without a mail service.** Nobody could confirm an address, so sign-up would be a dead end. `accountsOpen` in `server/mail.ts` decides, and accounts open by themselves once the mail settings exist.
24. **The host updates the database during the build, but only for the public site.** A preview of a branch must not change what visitors use. `scripts/host-build.mjs`
