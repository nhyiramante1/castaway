# Castaway

Four survivors, three islands and one raft. Drag a survivor or crew card onto an island, or use the tap and keyboard controls. Each day lasts 25 seconds, followed by five seconds at camp. Harvest food for four, cut timber and convert one wood into each of 36 planks. Escape by day 10 for a bonus challenge, or take as long as you can keep the crew fed.

## Stockpile and improvements

Surplus carries over. The header shows live supplies and the stockpile projects the end of the day after meals. The crew panel shows yesterday’s rate followed by today’s rate when it changes. Read Food, Raft and Wood in the same order for everyone. Stars mark today’s highest positive rate for each job, including ties. Select a skill to reassign immediately.

Drag wood to an island or use Improvements to review the cost. Food can also be dropped on Timberland. Build or cancel to return to your previous play state. A short confirmation appears by the new equipment.

| Island | Cost | Benefit |
| --- | --- | --- |
| Timberland | 4 wood and 4 food | Logging station adds 1 wood per day |
| Harvest Isle | 6 wood | Irrigation adds 2 food per day |
| Port Gellhorn | 8 wood | Workbench adds 1 plank per builder per day |

Passive production starts when built, even during closures. A partial day earns only the time spent working. The workbench needs a builder, wood and an open port. Each improvement lasts until restart. Supplies used for planks or earlier purchases cannot be spent twice.

## Local setup

Tested with Node 24.16.0. Run `npm ci` and `npm run dev`. Use `npm test` for game rules, `npm run check` for Astro diagnostics and `npm run build` for static output.

For the browser test, run `npm run preview -- --host 127.0.0.1 --port 4367` after building. In another terminal set `CHROMIUM_PATH` to your Chromium executable or run `npx playwright-core install chromium`. Run `node tests/browser.mjs`.

## How a move reaches the other islands

1. The Astro page selects a crew member. Timberland sends a visit event to the page to pause and zoom. Confirming an assignment calls `assign('wood')` in the shared TypeScript store.
2. The store replaces the job list and calls every subscribed function. The forest (React), farm (Vue) and port (Svelte) each display the new crew and recompute output. Moving a builder into logging changes both wood available and building capacity.
3. The page subscribes too. Its script updates the resource bar, crew portraits and forecast directly in the page HTML. It owns the only timer and sends play, pause and restart actions to the store.
4. Each island uses `client:load` because any island can be the first destination. The three runtimes add download cost. The game rules in `src/game.ts` have no UI dependencies.

## Reading a day

- **Plan ahead.** Check tomorrow’s forecast before spending supplies. Dense fog stops workers on Timberland, while bright sunshine doubles farmers’ base output on Harvest Isle. A clear day separates events. From day two, a rotating gold bonus adds three to one crew member’s rate in a different role.
- **Compare output.** An island shows what the crew has finished and what it expects by dusk. Every second, each worker adds their current rate in points. Each 25 points produces one unit. For example, Ada at a rate of four earns 40 points in ten seconds, enough for one food with 15 points left. Reassigning her leaves those points on the farm until dusk.
- **Help once a day.** Visit a working island to gather three extra food, salvage three wood or finish up to two extra planks. Keep a productive worker there through dusk. Every plank still costs one wood.
- **Feed the crew.** At dusk, partial points expire and each survivor eats one food. Camp shows the meals one by one. A food shortage ends the voyage even if the last plank was built that day.

## Map and controls

The raft meter tracks completed planks. Construction starts on the pier and moves onto the water at 20 planks. Finish all 36 and feed everyone that night to sail away.

Select a survivor and an island to preview the change. The Crew drawer pauses play on small screens. Built improvements appear on the map and change the workers’ routes. CSS handles movement independently of the game timer, so reduced motion leaves production unchanged.

A ten-day escape takes about five minutes without pauses. Reloading starts a new voyage. Only the dismissal of the introductory tips is saved locally.

## Credits

AI-assisted implementation and original generated map, character, equipment and raft artwork. Fraunces and DM Sans are bundled locally via Fontsource.
