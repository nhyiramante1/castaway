import {
  advance,
  output,
  build,
  workSecond,
  seconds,
  canHelp,
  crew,
  finished,
  forecast,
  start,
  type Game,
  type Job,
} from "./game.ts";

let state = start();
type Observer = (s: Game) => void;
const listeners = new Set<Observer>();
export function subscribe(fn: Observer): () => void {
  listeners.add(fn);
  fn(state);
  return () => {
    listeners.delete(fn);
  };
}
function publish(next: Game) {
  state = next;
  listeners.forEach((fn) => fn(state));
}
export function select(i: number): void {
  if (!finished(state)) publish({ ...state, selected: i });
}
export function assign(job: Job, index = state.selected): void {
  if (finished(state)) return;
  const jobs = [...state.jobs];
  jobs[index] = job;
  const idle = jobs.indexOf(null);
  publish({ ...state, jobs, selected: idle < 0 ? index : idle });
}
export function toggle(): void {
  if (!finished(state))
    publish({
      ...state,
      phase: state.phase === "running" ? "paused" : "running",
    });
}
export function reset(): void {
  publish(start());
}
export function tick(): void {
  if (state.phase === "running")
    publish(state.elapsed === seconds - 1 ? advance(state) : workSecond(state));
}

export function purchase(job: Job): void {
  publish(build(state, job));
}
export function help(job: Job): void {
  if (canHelp(state, job)) publish({ ...state, extra: job });
}
export function visit(job: Job): void {
  window.dispatchEvent(new CustomEvent("visit", { detail: job }));
}
function units(job: Job, n: number) {
  return n + " " + (job === "raft" ? (n === 1 ? "plank" : "planks") : job);
}
export function rateLabel(s: Game, index: number, job: Job): string {
  const verb = { wood: "gather", food: "grow", raft: "build" }[job];
  return (
    crew[index].name +
    " can " +
    verb +
    " " +
    units(job, output(s, index, job)) +
    " per full day" +
    (job === "raft" ? " with enough wood." : ".")
  );
}
export interface IslandInfo {
  built: number;
  roster: string;
  active: boolean;
  disabled: boolean;
  condition: string;
  production: string;
}

export function island(s: Game, job: Job): IslandInfo {
  const amount = forecast(s)[job];
  const live = forecast(s, 0)[job];
  const people = crew.filter((p, i) => (s.jobs[i] ?? p.home) === job);
  return {
    built: s.raft + forecast(s, 0).raft,
    roster: people.map((p) => p.name).join(", "),
    active: s.phase === "running" && amount > 0,
    disabled: finished(s),
    condition:
      s.today?.job === job
        ? s.today.multiplier === 0
          ? " · Closed"
          : " · 2×"
        : "",
    production:
      units(job, live) +
      " " +
      { wood: "collected", food: "harvested", raft: "built" }[job] +
      " · " +
      amount +
      " expected by dusk",
  };
}
