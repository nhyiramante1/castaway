import {
  crew,
  stock,
  upgrades,
  canHelp,
  finished,
  forecast,
  output,
  places,
  seconds,
  type Game,
  type Job,
} from "./game.ts";
import {
  help,
  rateLabel,
  island,
  assign,
  select,
  subscribe,
  reset,
  toggle,
  tick,
} from "./store.ts";
import { enableDrag } from "./drag.ts";
import { overview, compare, forecastText } from "./overview.ts";
const byId = (id: string) => document.getElementById(id)!;
const cards = document.querySelectorAll<HTMLButtonElement>(".person");
cards.forEach(
  (button, crewIndex) => (button.onclick = () => select(crewIndex)),
);
const picks = document.querySelectorAll<HTMLButtonElement>(".crewPick");
picks.forEach((badge, crewIndex) => (badge.onclick = () => select(crewIndex)));
const play = byId("play") as HTMLButtonElement;
play.onclick = toggle;
const map = document.querySelector<HTMLElement>(".map")!;
function clock() {
  const elapsed = night > 0 ? -night : current.elapsed;
  map.classList.toggle("night", elapsed < 0);
  byId("dinner").hidden = elapsed >= 0;
  if (night && current.dinner) {
    const served = 5 - night;
    actors.forEach((actor, crewIndex) =>
      actor.classList.toggle("fed", crewIndex < served),
    );
    const before = current.dinner.before;
    document
      .querySelectorAll("#dinner span")
      .forEach((name, crewIndex) =>
        name.classList.toggle("fed", crewIndex < served),
      );
    byId("servings").textContent =
      "Food: " + before + " − " + served + " = " + (before - served) + " left";
    byId("food").textContent = byId("total-food").textContent = String(
      before - served - current.spent.food,
    );
    byId("usage-food").textContent =
      "Dinner: " +
      served +
      "/4 served · " +
      (current.food - current.spent.food) +
      " available at dawn";
  }
  if (elapsed < 0) {
    map.dataset.light = "4";
    byId("sun").textContent = "☾";
    byId("period").textContent = "Night";
    byId("time").textContent = -elapsed + "s to dawn";
    return;
  }
  if (elapsed === 0) overview(current);
  const fraction = elapsed / seconds;
  const phase =
    fraction < 0.28 ? 0 : fraction < 0.62 ? 1 : fraction < 0.84 ? 2 : 3;
  byId("period").textContent = ["Morning", "Midday", "Afternoon", "Sunset"][
    phase
  ];
  byId("sun").textContent = "☀";
  byId("time").textContent = seconds - elapsed + "s to dusk";
  map.dataset.light = String(phase);
}
// Camp only replays the meal already deducted by advance(). The page pauses
// production for five seconds while it shows each serving.
let night = 0;
let running = false;
function restart() {
  night = 0;
  reset();
  clock();
  play.focus();
}
byId("restart").onclick = byId("again").onclick = restart;
function showPanel(id: string) {
  if (running) toggle();
  document.querySelector<HTMLDialogElement>("#" + id)!.showModal();
}
byId("help").onclick = () => showPanel("guide");
byId("manage").onclick = () => showPanel("crewPanel");
const wide = matchMedia("(min-width: 1024px)");
const panel = document.querySelector<HTMLDialogElement>("#crewPanel")!;
function dock() {
  if (panel.open) panel.close();
  if (wide.matches) panel.setAttribute("open", "");
}
wide.onchange = dock;
dock();
const intro = document.querySelector<HTMLDialogElement>("#intro")!;
try {
  if (!localStorage.getItem("castaway:guide2")) intro.showModal();
  intro.onclose = intro.onsubmit = () => {
    try {
      localStorage.setItem("castaway:guide2", "seen");
    } catch {}
  };
} catch {
  intro.showModal();
}
const jobs = document.querySelectorAll<HTMLButtonElement>("[data-job]");
jobs.forEach(
  (button) =>
    (button.onclick = () =>
      assign(button.dataset.job as Job, Number(button.dataset.index))),
);
const task = {
  wood: "Cutting wood",
  food: "Growing food",
  raft: "Building raft",
};
const rows = document.querySelectorAll(".worker small");

const actors = document.querySelectorAll<HTMLElement>(".actor");
const visit = document.querySelector<HTMLDialogElement>("#visit")!;
const send = byId("send") as HTMLButtonElement;
const extra = byId("extra") as HTMLButtonElement;
let current: Game;
let resume = false;
const chores = {
  food: "Collect extra food",
  wood: "Collect extra wood",
  raft: "Build extra planks",
};
// Modal dialogs use viewport coordinates. Keep this one inside the visible map.
function positionVisit() {
  if (!visit.open) return;
  const area = map.getBoundingClientRect();
  const [x, y] = { wood: [0.32, 0.45], food: [0.72, 0.33], raft: [0.68, 0.72] }[
    visit.dataset.site as Job
  ];
  const top = Math.max(0, area.top) + 8;
  const bottom = Math.min(innerHeight, area.bottom) - 8;
  visit.style.maxHeight = Math.max(100, bottom - top) + "px";
  const left = area.left + x * area.width - visit.offsetWidth / 2;
  const center = area.top + y * area.height - visit.offsetHeight / 2;
  visit.style.left =
    Math.max(
      area.left + 8,
      Math.min(left, area.right - visit.offsetWidth - 8),
    ) + "px";
  visit.style.top =
    Math.max(top, Math.min(center, bottom - visit.offsetHeight)) + "px";
}
new ResizeObserver(positionVisit).observe(map);
window.addEventListener("resize", positionVisit);
window.addEventListener("scroll", positionVisit);
window.addEventListener("visit", (event) => {
  const job = (event as CustomEvent<Job>).detail;
  resume = running;
  if (running) toggle();

  const game = current;
  const crewIndex = game.selected;
  map.dataset.zoom = job;
  visit.dataset.site = job;
  byId("islandTitle").textContent = places[job];
  const names = crew
    .filter((_, workerIndex) => game.jobs[workerIndex] === job)
    .map((person) => person.name);
  byId("locals").textContent =
    (names.join(", ") || "No workers") + "\n" + island(game, job).production;
  byId("personalRate").textContent = rateLabel(game, crewIndex, job);
  send.disabled = game.jobs[crewIndex] === job;
  send.textContent = send.disabled
    ? crew[crewIndex].name + " is working here"
    : "Assign " + crew[crewIndex].name + " to " + places[job];
  const jobs = [...game.jobs];
  jobs[crewIndex] = job;
  const before = forecast(game);
  const after = forecast({ ...game, jobs });
  const changes = duties
    .map((duty) => {
      const diff = after[duty] - before[duty];
      return diff ? icons[duty] + " " + (diff > 0 ? "+" : "") + diff : "";
    })
    .filter(Boolean);
  byId("preview").textContent = send.disabled
    ? "Already assigned"
    : changes.length
      ? "Change by dusk: " + changes.join("  ")
      : "No change by dusk";

  send.onclick = () => {
    assign(job);
    visit.close();
  };
  extra.disabled = !canHelp(game, job);
  const gain = forecast({ ...game, extra: job })[job] - forecast(game)[job];
  extra.textContent =
    chores[job] + (extra.disabled ? "" : " +" + gain + " at dusk");
  extra.onclick = () => {
    help(job);
    visit.close();
  };
  byId("tip").textContent = game.extra
    ? chores[game.extra] +
      " at dusk. Keep a worker at " +
      places[game.extra] +
      "."
    : game.phase === "ready"
      ? "Press Play to unlock daily tasks."
      : extra.disabled
        ? "This task needs active production and room for more output."
        : "One extra task per day. Keep this island staffed until dusk.";
  const improve = byId("improve") as HTMLButtonElement;
  improve.textContent =
    upgrades[job].name + (game.built[job] ? " ✓" : " · View cost");
  improve.disabled = game.built[job];
  improve.onclick = () => {
    const wasRunning = resume;
    resume = false;
    visit.close();
    window.dispatchEvent(
      new CustomEvent("project", { detail: { job, resume: wasRunning } }),
    );
  };
  if (
    map.getBoundingClientRect().bottom < 320 ||
    map.getBoundingClientRect().top > innerHeight - 320
  )
    map.scrollIntoView({ block: "center" });
  visit.showModal();
  positionVisit();
});
visit.onclick = (e) => {
  const r = visit.getBoundingClientRect();
  if (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
    visit.close();
};
visit.onclose = () => {
  delete map.dataset.zoom;
  if (resume) toggle();
};

const duties = ["food", "wood", "raft"] as const;
const icons = { food: "🌽", wood: "🪵", raft: "⚓" };
const items = { ...icons, raft: "🔨" };
// This animation never changes inventory. It just follows a completed unit.
function deliver(game: Game, job: Job, pile: HTMLElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const workers = Array.from(actors).filter(
    (_, crewIndex) =>
      game.jobs[crewIndex] === job && output(game, crewIndex, job) > 0,
  );
  if (!workers.length) return;
  const from =
    workers[
      (forecast(game, 0)[job] - 1) % workers.length
    ].getBoundingClientRect();
  const to = pile.getBoundingClientRect();
  const item = document.createElement("span");
  item.textContent = items[job];
  item.className = "delivery";
  pile.append(item);
  const dx = from.left + from.width / 2 - to.left,
    dy = from.top + from.height / 2 - to.top;
  const flight = item.animate(
    [
      { transform: "translate(" + dx + "px," + dy + "px)" },
      { transform: "translate(" + dx / 2 + "px," + (dy / 2 - 40) + "px)" },
      { transform: "translate(0,0) scale(.6)" },
    ],
    650,
  );
  flight.onfinish = () => item.remove();
  pile.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], {
    duration: 350,
    delay: 500,
  });
}

function renderWeather(game: Game): void {
  const weather = byId("localWeather");
  const site = game.today?.job;
  weather.dataset.site = site ?? "";
  weather.dataset.effect = game.today?.visual ?? "";
}
function renderPiles(game: Game, previous: Record<Job, number>): void {
  const live = forecast(game, 0);
  for (const job of duties) {
    const pile = byId("pile-" + job);
    const amount = live[job];
    pile.hidden = !amount;
    pile.querySelector("b")!.textContent = String(amount);
    pile.querySelector("i")!.textContent = items[job].repeat(
      Math.min(3, amount),
    );
    if (amount > previous[job]) deliver(game, job, pile);
  }
}
function renderActors(game: Game): void {
  const work = forecast(game);
  const locations = crew.map(
    (person, crewIndex) => game.jobs[crewIndex] ?? person.home,
  );
  const climber = game.jobs.lastIndexOf("food");
  actors.forEach((actor, crewIndex) => {
    const location = locations[crewIndex];
    const group = locations.filter((duty) => duty === location).length;
    const index = locations
      .slice(0, crewIndex)
      .filter((duty) => duty === location).length;
    actor.style.setProperty("--slot", String(index - (group - 1) / 2));
    actor.style.setProperty("--camp", String(crewIndex - 1.5));
    actor.style.setProperty(
      "--travel",
      group >= 3 ? "0.32" : group === 2 ? "0.55" : "1",
    );
    actor.dataset.site = location;
    actor.dataset.route = crewIndex === climber ? "terrace" : "ground";
    actor.style.setProperty("--delay", -crewIndex * 1.37 + "s");
    actor.style.setProperty("--pace", crewIndex * 0.35 + "s");
    actor.dataset.working = String(
      !!game.jobs[crewIndex] &&
        output(game, crewIndex, location) > 0 &&
        work[location] > 0,
    );
    actor.querySelector("span")!.textContent = crew[crewIndex].name;
    actor.dataset.selected = String(game.selected === crewIndex);
  });
}
function renderHeader(game: Game): void {
  const done = finished(game);
  const day = byId("day");
  if (day.textContent !== String(game.day)) {
    day.textContent = String(game.day);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      day.parentElement!.animate(
        [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }],
        550,
      );
  }
  const have = stock(game);
  byId("wood").textContent = String(have.wood);
  if (!night) byId("food").textContent = String(have.food);
  else clock();
  byId("raft").textContent = String(have.raft);
  (byId("raftProgress") as HTMLProgressElement).value = have.raft;
  map.dataset.ending = done ? game.phase : "";
  play.textContent = running
    ? "Pause"
    : game.phase === "paused"
      ? "Resume"
      : "Play";
  play.disabled = done;
}
function renderCrew(game: Game): void {
  const done = finished(game);
  cards.forEach((button, crewIndex) => {
    const job = game.jobs[crewIndex];
    picks[crewIndex].disabled = done;
    picks[crewIndex].setAttribute(
      "aria-pressed",
      String(game.selected === crewIndex),
    );
    button.disabled = done;
    button.setAttribute("aria-pressed", String(crewIndex === game.selected));
    button.querySelector("small")!.textContent = job ? task[job] : "Idle";
    button.querySelectorAll<HTMLElement>("[data-rate]").forEach((badge) => {
      const role = badge.dataset.rate as Job;
      const rate = output(game, crewIndex, role);
      badge.textContent = icons[role] + rate;
      badge.title = rateLabel(game, crewIndex, role);
      badge.classList.toggle("boost", rate > crew[crewIndex][role]);
      badge.classList.toggle("penalty", rate < crew[crewIndex][role]);
      badge.classList.toggle("chosen", role === job);
    });
    rows[crewIndex].textContent = job ? places[job] : "Idle";
  });
  jobs.forEach((button) => {
    const duty = button.dataset.job as Job;
    const workerIndex = Number(button.dataset.index);
    const count = output(game, workerIndex, duty);
    button.setAttribute(
      "aria-pressed",
      String(game.jobs[workerIndex] === duty),
    );
    compare(button, game, workerIndex, duty, count);
    const best =
      button.dataset.best === "true" ? " Best for this job today." : "";
    button.title = rateLabel(game, workerIndex, duty) + best;
    button.setAttribute(
      "aria-label",
      crew[workerIndex].name +
        ": " +
        task[duty] +
        ", base skill " +
        crew[workerIndex][duty] +
        " of 4, output " +
        count +
        best,
    );
  });

  (byId("manage") as HTMLButtonElement).disabled = done;
}
function renderNews(game: Game): void {
  const crewIndex = game.selected;
  const chance = game.opportunity;
  byId("skills").textContent = chance
    ? chance.title +
      " · +3 " +
      (chance.job === "raft" ? "planks" : chance.job) +
      " today"
    : "Per person, per full day · 🪵 Wood   🌽 Food   ⚓ Planks";

  byId("news").textContent = game.today
    ? forecastText(game, "today")
    : game.jobs.some((duty) => !duty)
      ? "Shipwrecked! Choose an island for " + crew[crewIndex].name + "."
      : game.extra
        ? "Daily task: " + chores[game.extra]
        : running
          ? "Visit an island • One extra task available"
          : "Clear skies • Build 36 planks to escape";
  byId("weather").textContent = game.tomorrow
    ? forecastText(game, "tomorrow")
    : game.phase === "ready"
      ? "Challenge: Escape by day 10"
      : "Tomorrow: Clear skies";
}
function renderOutcome(game: Game): void {
  const done = finished(game);
  document.querySelector<HTMLElement>(".outcome")!.hidden = !done;
  if (done) {
    const won = game.phase === "won";
    const headline = won
      ? game.day <= 10
        ? "Swift escape!"
        : "All four escaped!"
      : "Out of food";
    byId("reason").textContent = won
      ? "Your crew sailed home on day " + game.day + "."
      : "The crew needed four meals on day " + game.day + ".";
    byId("result").textContent = headline;
    byId("news").textContent = headline;
    byId("weather").textContent = "";
    byId("skills").textContent = "";
    if (game.dinner)
      byId("finalMeal").textContent =
        "Dinner: " +
        game.dinner.eaten +
        " of 4 fed · " +
        game.dinner.before +
        " food → " +
        game.food +
        " left";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      byId("again").focus();
  }
}
function render(game: Game): void {
  const previous = forecast(current ?? game, 0);
  current = game;
  running = game.phase === "running";
  map.classList.toggle("running", running);
  overview(game);
  renderWeather(game);
  renderPiles(game, previous);
  renderActors(game);
  renderHeader(game);
  renderCrew(game);
  renderNews(game);
  renderOutcome(game);
}
document
  .querySelector(".outcome")!
  .addEventListener("animationend", () => byId("again").focus());
subscribe(render);
enableDrag(() => current);
setInterval(() => {
  if (!running || map.classList.contains("dragging")) return;
  if (night > 0) night--;
  else {
    const previous = current.day;
    tick();
    if (previous !== current.day) night = 5;
  }
  clock();
}, 1000);
