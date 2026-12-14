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

## How it is built

Astro turns `src/pages/index.astro` into plain HTML once, at build time. The header, stockpile, crew cards and dialogs are all static markup in that page. Only two kinds of things send JavaScript to the browser: the three islands, and the page's own script (`<script src="../page.ts">`).

| Piece | File | Framework | Job |
| --- | --- | --- | --- |
| Timberland | `src/islands/Forest.tsx` | React | Wood |
| Harvest Isle | `src/islands/Farm.vue` | Vue | Food |
| Port Gellhorn | `src/islands/Harbor.svelte` | Svelte | Raft planks, and the raft that grows on the pier |
| Container | `src/pages/index.astro` with `src/page.ts` | Astro and plain TypeScript | Header stats, clock, Play, Pause and Restart, dialogs |
| Store | `src/store.ts` | none | Holds the one current game and tells every subscriber when it changes |
| Rules | `src/game.ts` | none | Pure game rules: production, weather, dinner, upgrades, win and loss |

A component becomes an island when the page gives it a `client:*` directive. Without one, Astro would render it to HTML and send none of its JavaScript. All three use `client:load`. Every island is visible on the map from the first second, and any of them can be the first place a player drags a survivor. With `client:visible`, an island further down the page on a phone would not hydrate until it was scrolled into view, so it would not respond to a drop before then. `client:idle` could also leave the first click unanswered. The cost is that the browser downloads three framework runtimes (React, Vue and Svelte) when the page loads.

## The store and the rules

The store holds the one current `Game` object. When something happens, it calls the rule functions in `game.ts` to work out the next state, then tells every subscriber. `game.ts` never imports the store and does not know it exists, so the rules can be tested without a browser (`npm test`).

The store is the subject-observer pattern in about 15 lines:

- `subscribe(fn)` adds `fn` to a set of listeners, calls it right away with the current state, and returns a function that unsubscribes it.
- `publish(next)` replaces the state and calls every listener with it.
- Actions such as `assign`, `toggle`, `tick`, `reset` and `purchase` build the next state and publish it.

Each framework subscribes in its own way, but all three end up calling the same `island(state, job)` helper to decide what to show:

| Island | How it subscribes |
| --- | --- |
| React | `useEffect(() => subscribe(set), [])`. The function `subscribe` returns becomes the effect's cleanup |
| Vue | `onUnmounted(subscribe(...))` subscribes during setup and hands the unsubscribe function to Vue to call later |
| Svelte | `const game = { subscribe }` meets Svelte's store contract, so `$game` reads the current state and stays updated |

## How the pieces talk

- **Island to island.** Dropping a survivor on an island makes that island call `assign()` in the store itself. The store publishes, and the other two islands update their crew and output. For example, moving a builder to Timberland raises wood and lowers what Port Gellhorn can build.
- **Island to container.** Clicking an island sends a `visit` event (a `CustomEvent` on `window`). The page script catches it, pauses the game and opens that island's dialog. The page script also subscribes to the store and writes Day, Food, Wood and the raft progress into the page's own header markup, live, every second.
- **Container to island.** The page owns the Play, Pause and Restart buttons and the only timer. Play calls `toggle()`, and every second the timer calls `tick()`. If they were removed, nothing would move: the islands would never light up as working and their output would never grow.

There is only one timer, on the page. If each island started its own, the game would run three times as fast.

## Where state lives

| State | Where | Kind |
| --- | --- | --- |
| The game: day, food, wood, planks, jobs, weather, upgrades, phase | `store.ts` | Shared app state |
| Which dialog is open, drag in progress, the five-second camp countdown | `page.ts` and `drag.ts` | Local UI state |
| Whether the player has seen the intro tips | `localStorage` | Persistent across sessions |
| URL or server state | none | The site is static and a reload starts a new voyage, so there is nothing to share or save on a server |

Randomness comes in only at dusk, when `advance` picks tomorrow's weather and the day's bonus. It takes `random` as a parameter, so the tests can pass a fixed value and get the same game every time.

## Reading a day

- **Plan ahead.** Check tomorrow’s forecast before spending supplies. Dense fog stops workers on Timberland, while bright sunshine doubles farmers’ base output on Harvest Isle. A clear day separates events. From day two, a rotating gold bonus adds three to one crew member’s rate in a different role.
- **Compare output.** An island shows what the crew has finished and what it expects by dusk. Every second, each worker adds their current rate in points. Each 25 points produces one unit. For example, Ada at a rate of four earns 40 points in ten seconds, enough for one food with 15 points left. Reassigning her leaves those points on the farm until dusk.
- **Help once a day.** Visit a working island to gather three extra food, salvage three wood or finish up to two extra planks. Keep a productive worker there through dusk. Every plank still costs one wood.
- **Feed the crew.** At dusk, partial points expire and each survivor eats one food. Camp shows the meals one by one. A food shortage ends the voyage even if the last plank was built that day.

## Map and controls

The raft meter tracks completed planks. Construction starts on the pier and moves onto the water at 20 planks. Finish all 36 and feed everyone that night to sail away.

Select a survivor and an island to preview the change. The Crew drawer pauses play on small screens. Built improvements appear on the map and change the workers’ routes. CSS handles movement independently of the game timer, so reduced motion leaves production unchanged.

A ten-day escape takes about five minutes without pauses. Reloading starts a new voyage. Only the dismissal of the introductory tips is saved locally.

## What I learned

### Subject-observer pattern and communication between frameworks

One of the things I learned from building Castaway was how to get components built with different frameworks to share information even though each framework has its own way of handling reactivity. I was able to achieve this through a shared TypeScript store that each island subscribes to. When the state changes, all three frameworks are able to update what they are showing on the screen based on what is in the store.

For example, when a survivor moves from the farm to the forest, the store updates the game state and all the subscribers get notified. Each framework is then able to update its interface accordingly. This helped me better understand the subject-observer pattern, where the store is the subject and the islands and the page are the observers.

I learned that my application state does not necessarily have to belong to one UI framework and that I can separate state management from rendering. The store itself does not even need to know which frameworks are subscribing to it.

### Shared state and custom events

I also learned about the different ways components can communicate with each other. In Castaway, when I click an island, a custom event called `visit` is dispatched. The Astro page's client-side script listens for this event and opens the appropriate dialog. Dragging a survivor onto an island works the other way around: the drag code sends a `crew-drop` event to that island, and the island itself calls `assign()` in the store.

The distinction I learned here is that the shared store communicates changes in state, while custom events communicate that something has happened or that an action has been requested. These two different communication mechanisms can work together without requiring the components to use the same framework.

### Separation of concerns and testing

In Castaway, my game rules live in `game.ts` independently of React, Vue, Svelte and the DOM. My store manages the state, and the UI components display it.

This allows me to test whether a survivor produces enough food, whether an upgrade deducts the correct resources, or whether the player wins or loses without having to render anything in a browser. Having the game rules separated from the UI makes testing the actual game mechanics much easier.

Another interesting thing I learned was how to test randomized game behavior. Instead of hardcoding a call to `Math.random()`, the `advance` function accepts a random function as a parameter, defaulting to `Math.random`. This means that when testing, I can pass in a function that returns predictable values and control which events occur.

This is an application of dependency injection, and it allows me to have randomized behavior in the actual game while still being able to test it in a predictable and reproducible way.

### Responsive design and interaction

Throughout the development of Castaway, I was constantly balancing the mobile and desktop experiences. I had my agents make sure that on screens 1024 px and wider, the page is a three-column CSS grid, with the resources and forecast panel on the left, the map in the middle and the crew panel on the right. On smaller screens, the crew panel becomes a drawer to make better use of the available space.

I was able to apply what I learned about CSS Grid, Flexbox and responsive design to adapt the layout of a more complex application to the available screen space.

I also learned that making a game responsive is not just about making it fit on a phone, but also making sure that the player can actually interact with it. The drag-and-drop functionality in Castaway uses pointer events, which support mouse, touch and pen inputs. This allows different input devices to use the same drag-and-drop implementation.

I was therefore able to adapt both the appearance and the interaction of the application for mobile and desktop.

### Astro islands and hydration

I learned that Astro allows me to decide when individual components become interactive through its hydration directives. Astro renders every component to HTML at build time, and only the components with a `client:*` directive load their framework JavaScript in the browser.

In Castaway, I prioritized immediate interactivity by using `client:load` on all three islands. This means I am accepting the cost of loading all three framework runtimes upfront, but all three islands can become interactive as soon as possible.

Using something like `client:visible` would delay hydration until an island becomes visible, which is not ideal for this particular game because the player should be able to interact with any of the islands from the beginning.

This helped me understand that choosing a hydration directive involves a trade-off between loading performance and when the user needs to interact with a component.

### Choosing where state lives

Another thing I learned is that not everything needs to be stored in a shared store. Food, wood, raft progress and survivor assignments are stored in the shared store because multiple components depend on them.

However, something like whether a dialog is open can remain local to the page because it is temporary UI state. I also use `localStorage` to remember whether the player has dismissed the introduction so that it does not have to be shown again every time the player refreshes the page.

Some values do not need to be stored separately at all. For example, the information displayed by each island can be derived from the current game state.

The lesson for me was that instead of putting all the state inside a shared store, I should be intentional about choosing where each piece of state lives based on which components depend on it, whether it can be derived from existing state, and how long it needs to persist.

## Credits

AI-assisted implementation and original generated map, character, equipment and raft artwork. Fraunces and DM Sans are bundled locally via Fontsource.
