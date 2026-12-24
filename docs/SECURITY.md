# Security

| Risk | What protects against it | Where |
|---|---|---|
| Reading or changing someone else's items | The user's id is part of every query. A foreign item looks like a missing one | `server/garage.ts` |
| Calling a studio action without permission | Every action asks for role and two-step sign-in itself. Pages do too | `server/actions/run.ts`, `components/gate.tsx` |
| Approving one's own change | Someone else must approve, except for the owner | `setReviewState` |
| Stolen password | Two-step sign-in, passkeys, limits on tries, all sessions end after a reset | `server/auth.ts` |
| Finding out who has an account | The reset form gives the same answer for every address | `auth-forms.tsx` |
| Foreign scripts | A strict content policy with a new number for each page. No outside scripts | `proxy.ts` |
| Requests from another site | Same-site cookies, and the origin is checked for actions and sign-in | Next.js, Better Auth |
| Dangerous uploads | Signed address for one file and ten minutes, size limit while reading, random name, type read from the bytes, never served to visitors | `server/storage.ts`, `server/glb.ts` |
| Too many requests | Counted in the database in one step, so parallel requests cannot slip through | `server/limit.ts` |
| Being sent to another site after sign-in | Only addresses on this site are accepted | `server/safe-next.ts` |
| Drafts becoming public | Visitors read frozen releases only. Previews need a signed link that ends after 24 hours | `server/release.ts` |
| Secrets in the repository | `.env*` and `.data` are ignored. The app refuses to start its accounts with a short or missing secret when a real database is set | `server/tokens.ts` |

Tests for these are in `server.test.ts`, `edge.test.ts`, `e2e/account.spec.ts` and `e2e/studio.spec.ts`.

## Known limits

- The general limit for sign-in uses the address in `X-Forwarded-For`. Your host must set this header itself and remove what visitors send.
- Preview links work for anyone who has them until they end. A single link cannot be taken back. Changing `BETTER_AUTH_SECRET` ends all of them, and all sessions.
- Someone with a passkey signs in without a second code. The passkey already needs the device and its owner.
- Nobody outside has tested this yet. Do that before real visitors store anything important.
