# Castaway

Four survivors, three islands and one raft. Drag a survivor or crew card onto an island, or use the tap and keyboard controls. Each day lasts 25 seconds, followed by five seconds at camp. Harvest food for four, cut timber and convert one wood into each of 36 planks. Escape by day 10 for a bonus challenge, or take as long as you can keep the crew fed.

## Stockpile and improvements

Surplus carries over. The header shows live supplies and the stockpile projects the end of the day after meals. The crew panel shows yesterday’s rate followed by today’s rate when it changes. Select a skill to reassign immediately.

Drag wood to an island or use Improvements to review the cost. Food can also be dropped on Timber Isle. Confirm with Build, then resume play.

| Island | Cost | Benefit |
| --- | --- | --- |
| Timber Isle | 4 wood and 4 food | Logging station adds 1 wood per day |
| Harvest Isle | 6 wood | Irrigation adds 2 food per day |
| Haven Port | 8 wood | Workbench adds 1 plank per builder per day |

Passive production starts when built, even during closures. A partial day earns only the time spent working. The workbench needs a builder, wood and an open port. Each improvement lasts until restart. Supplies used for planks or earlier purchases cannot be spent twice.

## Local setup

Tested with Node 24.16.0. Run `npm ci` and `npm run dev`. Use `npm test` for game rules, `npm run check` for Astro diagnostics and `npm run build` for static output.

For the browser test, run `npm run preview -- --host 127.0.0.1 --port 4367` after building. In another terminal set `CHROMIUM_PATH` to your Chromium executable or run `npx playwright-core install chromium`. Run `node tests/browser.mjs`.

## How a move reaches the other islands

1. The Astro page selects a crew member. Timber Isle sends a visit event to the page to pause and zoom. Confirming an assignment calls `assign('wood')` in the shared TypeScript store.
2. The store replaces the job list and calls every subscribed function. The forest (React), farm (Vue) and port (Svelte) each display the new crew and recompute output. Moving a builder into logging changes both wood available and building capacity.
3. The page subscribes too. Its script updates the resource bar, crew portraits and forecast directly in the page HTML. It owns the only timer and sends play, pause and restart actions to the store.
4. Each island uses `client:load` because any island can be the first destination. The three runtimes add download cost. The game rules in `src/game.ts` have no UI dependencies.

Once per day, visit one productive island to gather three extra food, salvage three wood or lash up to two additional planks. Keep the island working through dusk. The next local event is drawn one day ahead. Events double base production or close one island for a day. The personal bonus is added separately. Every second adds the worker’s current skill to the island’s points. Every 25 points make one unit. The first number on an island counts completed units. The second projects the total at dusk using the remaining seconds. Switching jobs preserves points already earned. At dusk the game deducts one food per survivor once and partial units expire. The camp scene replays that deduction one meal at a time. From day two, a rotating gold bonus adds three to one worker’s rate for a different role. Missing a meal takes precedence over sailing. The Crew drawer pauses play and shows the potential yield for each person and job. The map clock and lighting use the same elapsed time. Only the dismissal of the introductory tips is stored locally. Reloading starts a new voyage.

## Credits

AI-assisted implementation and original generated map, character and raft artwork. Fraunces and DM Sans are bundled locally via Fontsource.
