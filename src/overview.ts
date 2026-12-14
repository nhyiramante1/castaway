import {
  crew,
  forecast,
  finished,
  places,
  roles,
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
const price = (job: Job) =>
  upgrades[job].wood + " wood" + (upgrades[job].food ? " + 4 food" : "");
let current: Game;
function review(job: Job, resource?: string) {
  if (finished(current)) return;
  if (current.phase === "running") toggle();
  const u = upgrades[job],
    have = stock(current);
  el("planTitle").textContent = u.icon + " " + u.name;
  el("planDetails").textContent =
    places[job] + " · " + u.effect + ". Starts now and lasts for this voyage.";
  el("cost").textContent =
    "Cost: " +
    price(job) +
    " · Available: " +
    have.wood +
    " wood, " +
    have.food +
    " food.";
  const missing = [
    u.wood > have.wood ? u.wood - have.wood + " wood" : "",
    u.food > have.food ? u.food - have.food + " food" : "",
  ].filter(Boolean);
  build.disabled =
    current.built[job] ||
    missing.length > 0 ||
    !!(resource === "food" && !u.food);
  el("afford").textContent = current.built[job]
    ? "Already built."
    : resource === "food" && !u.food
      ? "This improvement needs wood. Drag food to Timber Isle for the logging station."
      : missing.length
        ? "Still needed: " + missing.join(" and ")
        : "After purchase: " +
          (have.wood - u.wood) +
          " wood and " +
          (have.food - u.food) +
          " food.";
  build.onclick = () => {
    purchase(job);
    panel.close();
  };
  panel.showModal();
}
plans.forEach((b) => (b.onclick = () => review(b.dataset.plan as Job)));
window.addEventListener("project", (e) => {
  const { job, resource } = (e as CustomEvent).detail;
  review(job, resource);
});
document
  .querySelectorAll<HTMLElement>(".supply")
  .forEach(
    (b) =>
      (b.onclick = () =>
        review(b.dataset.resource === "food" ? "wood" : "food")),
  );
export function overview(s: Game) {
  current = s;
  const work = forecast(s),
    live = forecast(s, 0),
    have = stock(s),
    end = stock(s, work);
  const left = end.food - crew.length;
  const done = finished(s);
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
  const gain = left - s.food;
  el("net").textContent = done
    ? "Voyage ended"
    : "Day " +
      s.day +
      " after dinner: " +
      summary +
      "\n" +
      (gain > 0
        ? "Surplus: +" + gain + " food"
        : gain === 0
          ? "Food supply steady"
          : "Using " + -gain + " stored food");

  el("net").classList.toggle("short", left < 0);
  el("summary").textContent = done
    ? "Voyage ended"
    : "Day " +
      s.day +
      " at dusk: " +
      summary +
      " · " +
      end.raft +
      " of 36 planks";
  for (const when of ["today", "tomorrow"] as const) {
    const event = s[when];
    el(when + "Icon").textContent = event
      ? {
          food: event.multiplier ? "🌦️" : "☀️",
          wood: event.multiplier ? "🍃" : "🐾",
          raft: event.multiplier ? "🌤️" : "⛈️",
        }[event.job]
      : "☀️";
    el(when).textContent = event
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
  plans.forEach((b) => {
    const j = b.dataset.plan as Job;
    b.querySelector("small")!.textContent = s.built[j]
      ? "✓ " + upgrades[j].effect
      : price(j);
    b.dataset.ready = String(
      have.wood >= upgrades[j].wood && have.food >= upgrades[j].food,
    );
    b.disabled = s.built[j] || done;
    el("structure-" + j).hidden = !s.built[j];
  });
}
export function compare(
  button: HTMLButtonElement,
  s: Game,
  i: number,
  job: Job,
  rate: number,
) {
  const previous = s.yesterday?.[i][roles.indexOf(job)] ?? crew[i][job];
  button.querySelector("b")!.textContent =
    previous === rate ? String(rate) : previous + "→" + rate;
  button.dataset.change =
    rate > previous ? "up" : rate < previous ? "down" : "same";
  button.style.order = String(-rate);
  button
    .querySelector<HTMLElement>(".rating")!
    .style.setProperty("--score", Math.min(100, rate * 12.5) + "%");
  button.disabled = finished(s);
}
