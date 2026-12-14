export type Job = "wood" | "food" | "raft";
export const places = {
  wood: "Timberland",
  food: "Harvest Isle",
  raft: "Port Gellhorn",
};
export const crew = [
  { name: "Ada", wood: 2, food: 4, raft: 1, home: "wood" },
  { name: "Og", wood: 2, food: 1, raft: 3, home: "wood" },
  { name: "Sol", wood: 1, food: 3, raft: 2, home: "food" },
  { name: "Jo", wood: 4, food: 2, raft: 1, home: "raft" },
] as const;
export const goal = 36;
export const seconds = 25;
export interface Weather {
  job: Job;
  title: string;
  effect: string;
  visual: string;
  icon: string;
  multiplier: number;
}
export const events: Weather[] = [
  {
    job: "wood",
    visual: "tracks",
    icon: "🐾",
    title: "Tiger tracks",
    effect: "Workers cannot gather wood",
    multiplier: 0,
  },
  {
    job: "food",
    visual: "rain",
    icon: "🌦️",
    title: "Warm showers",
    effect: "Each farmer grows twice as much food",
    multiplier: 2,
  },
  {
    job: "raft",
    visual: "storm",
    icon: "⛈️",
    title: "High surf",
    effect: "Builders cannot work on the raft",
    multiplier: 0,
  },
  {
    job: "wood",
    visual: "leaves",
    icon: "🍃",
    title: "Fallen trees",
    effect: "Each worker gathers twice as much wood",
    multiplier: 2,
  },
  {
    job: "food",
    visual: "heat",
    icon: "☀️",
    title: "Drought",
    effect: "Farmers cannot grow food",
    multiplier: 0,
  },
  {
    job: "raft",
    visual: "shine",
    icon: "🌤️",
    title: "Calm waters",
    effect: "Builders work twice as fast but still need one wood per plank",
    multiplier: 2,
  },
  {
    job: "wood",
    title: "Dense fog",
    visual: "fog",
    icon: "🌫️",
    effect: "Workers cannot safely gather wood",
    multiplier: 0,
  },
  {
    job: "food",
    title: "Bright sunshine",
    visual: "sunlight",
    icon: "🌞",
    effect: "Each farmer grows twice as much food",
    multiplier: 2,
  },
];
// A different crew member gets a chance to shine outside their usual role.
export const opportunities = [
  { person: 0, job: "wood", title: "Ada spots driftwood" },
  { person: 1, job: "food", title: "Og finds wild yams" },
  { person: 2, job: "raft", title: "Sol salvages sailcloth" },
  { person: 3, job: "raft", title: "Jo finds strong vines" },
] as const;
export const upgrades = {
  wood: {
    name: "Logging station",
    wood: 4,
    food: 4,
    effect: "1 wood per day without workers",
    icon: "🪚",
  },
  food: {
    name: "Irrigation",
    wood: 6,
    food: 0,
    effect: "2 food per day without workers",
    icon: "💧",
  },
  raft: {
    name: "Workbench",
    wood: 8,
    food: 0,
    effect: "+1 plank per builder per day",
    icon: "🛠️",
  },
};
export interface Game {
  built: Record<Job, boolean>;
  spent: { food: number; wood: number };
  // There is no previous day's production on the first morning.
  yesterday?: number[][];
  dinner: { before: number; eaten: number } | null;
  elapsed: number;
  points: Record<Job, number>;
  opportunity: (typeof opportunities)[number] | null;
  extra: Job | null;
  day: number;
  food: number;
  wood: number;
  raft: number;
  jobs: (Job | null)[];
  selected: number;
  phase: "ready" | "running" | "paused" | "won" | "lost";
  today: Weather | null;
  tomorrow: Weather | null;
}
export function start(): Game {
  return {
    built: { wood: false, food: false, raft: false },
    spent: { food: 0, wood: 0 },
    dinner: null,
    elapsed: 0,
    points: { wood: 0, food: 0, raft: 0 },
    opportunity: null,
    extra: null,
    day: 1,
    food: 12,
    wood: 0,
    raft: 0,
    jobs: crew.map(() => null),
    selected: 0,
    phase: "ready",
    today: null,
    tomorrow: null,
  };
}
export function finished(s: Game): boolean {
  return s.phase === "won" || s.phase === "lost";
}
export function output(s: Game, i: number, job: Job): number {
  const multiplier = s.today?.job === job ? s.today.multiplier : 1;
  const boost =
    s.opportunity?.person === i && s.opportunity.job === job ? 3 : 0;
  if (!multiplier) return 0;
  return (
    crew[i][job] * multiplier + boost + (job === "raft" && s.built.raft ? 1 : 0)
  );
}

// One second earns each worker's skill in points. A full day at skill 1 makes one unit.
function accumulate(s: Game, duration: number) {
  const points = { ...s.points };
  // Automatic production starts when built and continues during closures.
  if (s.built.food) points.food += 2 * duration;
  if (s.built.wood) points.wood += duration;
  s.jobs.forEach((job, i) => {
    if (job) points[job] += output(s, i, job) * duration;
  });
  return points;
}
export function workSecond(s: Game): Game {
  if (s.phase !== "running" || s.elapsed >= seconds) return s;
  return { ...s, points: accumulate(s, 1), elapsed: s.elapsed + 1 };
}
export function forecast(
  s: Game,
  remaining = seconds - s.elapsed,
): Record<Job, number> {
  const points = accumulate(s, remaining);
  const total = {
    wood: Math.floor(points.wood / seconds),
    food: Math.floor(points.food / seconds),
    raft: Math.floor(points.raft / seconds),
  };
  // Daily tasks are paid at dusk, if a productive worker is still there.
  if (
    s.extra &&
    remaining > 0 &&
    s.jobs.some((j, i) => j === s.extra && j && output(s, i, j) > 0)
  )
    total[s.extra] += s.extra === "raft" ? 2 : 3;
  // Builders can use wood harvested in the same day.
  total.raft = Math.min(
    total.raft,
    s.wood - s.spent.wood + total.wood,
    goal - s.raft,
  );
  return total;
}
export const roles: Job[] = ["wood", "food", "raft"];
export function stock(s: Game, work = forecast(s, 0)): Record<Job, number> {
  return {
    food: s.food + work.food - s.spent.food,
    wood: s.wood + work.wood - work.raft - s.spent.wood,
    raft: s.raft + work.raft,
  };
}
export function build(s: Game, job: Job): Game {
  const cost = upgrades[job];
  const have = stock(s);
  if (
    finished(s) ||
    s.built[job] ||
    cost.food > have.food ||
    cost.wood > have.wood
  )
    return s;
  return {
    ...s,
    built: { ...s.built, [job]: true },
    spent: { food: s.spent.food + cost.food, wood: s.spent.wood + cost.wood },
  };
}
export function advance(s: Game, random = Math.random): Game {
  if (s.phase !== "running") return s;
  const work = forecast(s);
  const totals = stock(s, work);
  const food = totals.food - crew.length;
  const raft = totals.raft;
  const result = {
    ...s,
    spent: { food: 0, wood: 0 },
    yesterday: crew.map((_, i) => roles.map((j) => output(s, i, j))),
    dinner: { before: totals.food, eaten: Math.min(crew.length, totals.food) },
    elapsed: 0,
    points: { wood: 0, food: 0, raft: 0 },
    food: Math.max(0, food),
    wood: totals.wood,
    raft,
  };
  if (food < 0) return { ...result, phase: "lost" };
  if (raft === goal) return { ...result, phase: "won" };
  // Quiet days between events give the crew a chance to recover.
  const tomorrow = s.tomorrow
    ? null
    : events[Math.floor(random() * events.length)];
  const choices = opportunities.filter(
    (o) => o !== s.opportunity && o.job !== s.tomorrow?.job,
  );
  return {
    ...result,
    opportunity: choices[Math.floor(random() * choices.length)],
    extra: null,
    day: s.day + 1,
    today: s.tomorrow,
    tomorrow,
  };
}

export function canHelp(s: Game, job: Job): boolean {
  if (finished(s) || s.extra || s.phase === "ready") return false;
  const amount = forecast(s)[job];
  return s.jobs.includes(job) && forecast({ ...s, extra: job })[job] > amount;
}
