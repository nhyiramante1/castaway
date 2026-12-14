import {
  crew,
  forecast,
  finished,
  places,
  roles,
  output,
  stock,
  upgrades,
  type Game,
  type Job,
} from "./game.ts";
import { purchase, toggle } from "./store.ts";
const el = (id: string) => document.getElementById(id)!;
const plans = document.querySelectorAll<HTMLButtonElement>("[data-plan]");
const panel = document.querySelector<HTMLDialogElement>("#project")!;
const build = el("build") as HTMLButtonElement;
const price = (job: Job): string => {
  const { wood, food } = upgrades[job];
  return wood + " wood" + (food ? " + " + food + " food" : "");
};
let current: Game;
let noticeTimer: number;
function review(
  job: Job,
  resource?: string,
  resume = current.phase === "running",
) {
  if (finished(current)) return;
  if (current.phase === "running") toggle();
  const upgrade = upgrades[job],
    have = stock(current);
  el("planTitle").textContent = upgrade.icon + " " + upgrade.name;
  el("planDetails").textContent =
    places[job] +
    " · " +
    upgrade.effect +
    ". Starts now and lasts for this voyage.";
  el("cost").textContent =
    "Cost: " +
    price(job) +
    " · Available: " +
    have.wood +
    " wood, " +
    have.food +
    " food.";
  const missing = [
    upgrade.wood > have.wood ? upgrade.wood - have.wood + " wood" : "",
    upgrade.food > have.food ? upgrade.food - have.food + " food" : "",
  ].filter(Boolean);
  build.disabled =
    current.built[job] ||
    missing.length > 0 ||
    !!(resource === "food" && !upgrade.food);
  el("afford").textContent = current.built[job]
    ? "Already built."
    : resource === "food" && !upgrade.food
      ? "This improvement needs wood. Drag food to Timberland for the logging station."
      : missing.length
        ? "Still needed: " + missing.join(" and ")
        : "After purchase: " +
          (have.wood - upgrade.wood) +
          " wood and " +
          (have.food - upgrade.food) +
          " food.";
  function restorePlay() {
    if (resume && current.phase === "paused") toggle();
  }
  panel.onclose = restorePlay;
  build.onclick = () => {
    purchase(job);
    panel.onclose = null;
    panel.close();
    restorePlay();
    if (!current.built[job]) return;
    const notice = el("builtNotice");
    notice.dataset.site = job;
    notice.textContent = "✓ " + upgrade.name + " built";
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => (notice.hidden = true), 3500);
    el("structure-" + job).scrollIntoView({ block: "nearest" });
  };
  panel.showModal();
}
plans.forEach(
  (button) => (button.onclick = () => review(button.dataset.plan as Job)),
);
window.addEventListener("project", (e) => {
  const { job, resource, resume } = (e as CustomEvent).detail;
  review(job, resource, resume);
});
document
  .querySelectorAll<HTMLElement>(".supply")
  .forEach(
    (button) =>
      (button.onclick = () =>
        review(button.dataset.resource === "food" ? "wood" : "food")),
  );
export function forecastText(game: Game, when: "today" | "tomorrow"): string {
  const event = game[when];
  return event
    ? event.title +
        (event.job === "raft" ? " at " : " on ") +
        places[event.job] +
        ". " +
        event.effect +
        " " +
        when +
        "."
    : "Clear skies";
}

export function overview(game: Game): void {
  current = game;
  if (game.phase === "ready" || finished(game)) el("builtNotice").hidden = true;
  const work = forecast(game),
    live = forecast(game, 0),
    have = stock(game),
    end = stock(game, work);
  const left = end.food - crew.length;
  const done = finished(game);
  el("total-food").textContent = String(have.food);
  el("total-wood").textContent = String(have.wood);
  el("usage-food").textContent = done
    ? "After dinner"
    : "Grown today +" + live.food + " · Dinner −4";
  el("usage-wood").textContent = done
    ? "Remaining"
    : "Cut today +" + live.wood + " · Raft −" + live.raft;
  const summary =
    (left < 0 ? "Short by " + -left + " food" : left + " food left") +
    " · " +
    end.wood +
    " wood left";
  const gain = Math.max(0, left) - game.food;
  el("net").textContent = done
    ? "Voyage ended"
    : "Day " +
      game.day +
      " after dinner: " +
      summary +
      "\n" +
      (gain > 0
        ? "Surplus: +" + gain + " food"
        : gain === 0
          ? left < 0
            ? "No stored food left"
            : "Food supply steady"
          : "Using " + -gain + " stored food");

  el("net").classList.toggle("short", left < 0);
  const duskReport = done
    ? "Voyage ended"
    : "Day " +
      game.day +
      " at dusk: " +
      summary +
      " · " +
      end.raft +
      " of 36 planks";
  el("summary").textContent = duskReport;
  el("balance").textContent = done ? "" : duskReport;
  for (const when of ["today", "tomorrow"] as const) {
    const event = game[when];
    el(when + "Icon").textContent = event?.icon ?? "☀️";
    el(when).textContent = forecastText(game, when);
  }
  plans.forEach((button) => {
    const job = button.dataset.plan as Job;
    button.querySelector("small")!.textContent = game.built[job]
      ? "✓ Built · " + upgrades[job].effect
      : price(job);
    button.dataset.ready = String(
      have.wood >= upgrades[job].wood && have.food >= upgrades[job].food,
    );
    button.disabled = game.built[job] || done;
    el("structure-" + job).hidden = !game.built[job];
  });
}
export function compare(
  button: HTMLButtonElement,
  game: Game,
  crewIndex: number,
  job: Job,
  rate: number,
): void {
  const previous =
    game.yesterday?.[crewIndex][roles.indexOf(job)] ?? crew[crewIndex][job];
  button.querySelector("b")!.textContent =
    previous === rate ? String(rate) : previous + "→" + rate;
  button.dataset.change =
    rate > previous ? "up" : rate < previous ? "down" : "same";
  button.dataset.best = String(
    rate > 0 &&
      crew.every((_, otherIndex) => output(game, otherIndex, job) <= rate),
  );
  button
    .querySelector<HTMLElement>(".rating")!
    .style.setProperty("--score", Math.min(100, rate * 12.5) + "%");
  button.disabled = finished(game);
}
