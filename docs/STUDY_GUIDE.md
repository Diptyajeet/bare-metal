# Study guide

## Reading order

1. `packages/shared/src/index.ts`: the shapes of all data
2. `packages/viewer/src/state.ts`: one object describes the whole view
3. `packages/engine-sim/src/index.ts`: an engine as pure functions
4. `packages/viewer/src/layout.ts`: where every part is and how visible, for any view
5. `packages/viewer/src/stage.ts`, then `materials.ts`: drawing it
6. `apps/web/src/components/workbench.tsx`: React, address and 3D together
7. `apps/web/src/server/db/schema.ts`, then `content.ts`: working tables and releases
8. `apps/web/src/server/actions/run.ts`, then `auth.ts`: who may do what
9. `apps/web/src/server/outbox.ts`, then `apps/edge/src/index.ts`: work outside the request
10. The tests next to these files. They say what must always be true

## 25 questions

**1. Why is the view one plain object?** Links, back button, tours and tests all need the same thing: to save and restore a view. With one object there is one place to get it right. `state.ts`

**2. How do you know a link restores the same view?** A property test makes random views, writes and reads them, and compares. Both directions use the same rounding. `normalise` in `state.ts`, `viewer.test.ts`

**3. Why does React not render during movement?** Sixty renders a second would cost time for nothing. React sets a goal, and `Stage.frame` moves towards it. `stage.ts`

**4. How can every movement be interrupted?** Movement has no start and end times. Each frame closes part of the gap between now and the goal, so a new goal simply changes direction. `ease` in `stage.ts`

**5. How do 270 objects need under 100 draw calls?** They are merged per kind of surface, and each vertex knows its object. A texture holds the state of each object. `model.ts`, `materials.ts`

**6. What is the price of merging?** The graphics card also processes vertices of hidden objects, and one object cannot be left out alone. Whole packages can: they are skipped when nothing in them shows. `stage.ts`

**7. Why fade with a noise pattern?** Real transparency needs sorting, and merged meshes cannot be sorted. A pattern keeps depth correct. `materials.ts`

**8. How does a hollow shell look solid when cut?** Where the camera sees a back face behind the cut, that spot is inside material. The shader paints a hatch there. `materials.ts`

**9. How is a small part found under a finger?** Object numbers are drawn into a tiny image around the finger. The nearest ones win. No ray has to test millions of triangles. `pickAt` in `stage.ts`

**10. How does the engine keep the right order?** Every position is a function of the crank angle. Each cylinder has an offset from the firing order. Nothing is saved between frames, so nothing can drift. `engine-sim`

**11. How do you test "pistons never hit valves"?** The test goes through the whole cycle in small steps and checks the gap for each cylinder. `engine-sim/src/index.test.ts`

**12. How does the page choose a quality level?** It measures nine complete frames on the visitor's own device. Names of graphics cards say little. `measure` in `Viewer.tsx`

**13. What was wrong with the first version of that measurement?** three.js draws its passes once per screen refresh. Several frames within one refresh measured nothing, so slow devices looked fast. The benchmark showed "1 draw call", which gave it away. `Viewer.tsx`, `tools/bench.mjs`

**14. Why are releases full copies and not version numbers on each row?** Reading is one row, a mixture is impossible, and going back changes one flag. Storage is cheap here. `content.ts`

**15. What stops two active releases?** A unique index that only covers active rows, and a lock during publishing. The index holds even if the code is wrong. `schema.ts`

**16. What happens when someone publishes with drafts open?** The last approved version is used for them, and the result lists what was left out. `publishable` in `content.ts`

**17. What does the outbox solve?** Saving data and sending a message are two steps, and a crash can happen in between. The message is saved with the data and sent later. `outbox.ts`

**18. Why can a message arrive twice, and why is that fine?** A crash can come after sending and before noting it. The receiver writes the same file again. `apps/edge/src/index.ts`

**19. Why "not found" and not "forbidden"?** "Forbidden" confirms that the item exists. `garage.ts`

**20. Why does each action check permission when the page did already?** An action is an address of its own. Anyone can call it without opening the page. `run.ts`

**21. How is an upload trusted?** It is not. The address is signed and short-lived, the size is counted while reading, and the type comes from the bytes. `api/uploads`, `glb.ts`

**22. How does the rate limit survive 30 requests at once?** Reading and adding are one database statement. A test sends 30 together and exactly 10 pass. On a real Postgres server this test found a crash that the local database could not show: two unique columns had the same value, and "on conflict" covers only one. `limit.ts`

**23. How does search join two rankings with different scores?** It ignores the scores and adds `1 / (60 + position)` from each list. `fuse` in `search.ts`

**24. How does someone use this without 3D?** Every part, tour and fact is a normal page. The parts list and search reach all of them. Pictures replace the 3D view in "Still pictures". `app/m4`, `e2e/a11y.spec.ts`

**25. What would you do next?** Measure on a normal laptop, find more sources, and remove the two places that still name one car. `OWNER_TODO.md`, `ARCHITECTURE.md`
