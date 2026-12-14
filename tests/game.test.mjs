import test from "node:test";
import assert from "node:assert/strict";
import {
  build,
  stock,
  workSecond,
  start,
  advance,
  forecast,
  goal,
  events,
  seconds,
} from "../src/game.ts";
const running = () => ({ ...start(), phase: "running" });
test("idle crew, frozen before play and while paused", () => {
  const s = start();
  assert.deepEqual(s.jobs, [null, null, null, null]);
  assert.equal(advance(s), s);
  s.phase = "paused";
  assert.equal(advance(s), s);
});
test("forecast becomes a local event and clears the next day", () => {
  const s = advance(
    { ...running(), jobs: ["food", "raft", "food", "wood"] },
    () => 0,
  );
  assert.equal(s.tomorrow, events[0]);
  assert.equal(s.wood, 1);
  const storm = advance(s);
  assert.deepEqual(forecast(storm), { wood: 0, food: 7, raft: 2 });
  assert.equal(advance(storm).today, null);
});
test("no wood means no building", () => {
  assert.equal(
    forecast({ ...running(), jobs: ["raft", "raft", "raft", "raft"] }).raft,
    0,
  );
});
test("fourth missed harvest ends the run", () => {
  let s = running();
  for (let i = 0; i < 4; i++) s = advance(s);
  assert.equal(s.phase, "lost");
  assert.equal(advance(s), s);
});
test("a fed crew can escape through every event type", () => {
  for (let i = 0; i < events.length; i++) {
    let s = { ...running(), jobs: ["food", "raft", "food", "wood"] };
    for (let d = 0; d < 30; d++) s = advance(s, () => i / events.length);
    assert.equal(s.raft, goal);
    assert.equal(s.phase, "won");
  }
});

test("daily help increases output, respects wood and resets at dawn", () => {
  const s = {
    ...running(),
    jobs: ["food", "raft", "food", "wood"],
    extra: "raft",
  };
  assert.equal(forecast(s).raft, 4);
  assert.equal(advance(s).extra, null);
  assert.equal(forecast({ ...s, extra: "food" }).food, 10);
  assert.equal(forecast({ ...s, extra: "wood", today: events[0] }).wood, 0);
});

test("moving at midday preserves completed work and cannot duplicate it", () => {
  let s = { ...running(), jobs: ["food", null, null, null] };
  for (let t = 0; t < 10; t++) s = workSecond(s);
  assert.equal(forecast(s, 0).food, 1);
  s.jobs[0] = "wood";
  assert.deepEqual(forecast(s), { food: 1, wood: 1, raft: 0 });
  const end = advance(s);
  assert.equal(end.food, 9);
  assert.equal(end.wood, 1);
  assert.equal(end.elapsed, 0);
  assert.equal(forecast(end, 0).food, 0);
});
test("opportunities rotate and never override an island closure", () => {
  const s = advance(running(), () => 0);
  const next = advance(s, () => 0);
  assert.notEqual(s.opportunity, next.opportunity);
  assert.notEqual(next.opportunity.job, next.today.job);
  assert.equal(workSecond({ ...s, phase: "paused" }).elapsed, 0);
});

test("all favorable events double every worker, subject to available wood", () => {
  for (const today of events.filter((e) => e.multiplier === 2)) {
    const s = { ...running(), jobs: Array(4).fill(today.job), wood: 30 };
    assert.equal(
      forecast({ ...s, today })[today.job],
      forecast(s)[today.job] * 2,
    );
  }
  const drought = events.find((e) => e.job === "food" && e.multiplier === 0);
  assert.equal(
    forecast({ ...running(), today: drought, jobs: Array(4).fill("food") })
      .food,
    0,
  );
});
test("dinner uses fresh food once and reports shortages even on escape day", () => {
  const s = advance({
    ...running(),
    food: 0,
    jobs: ["food", null, null, null],
  });
  assert.deepEqual(s.dinner, { before: 4, eaten: 4 });
  assert.equal(s.food, 0);
  const last = advance({
    ...running(),
    food: 3,
    wood: 1,
    raft: 35,
    jobs: [null, "raft", null, null],
  });
  assert.equal(last.phase, "lost");
  assert.deepEqual(last.dinner, { before: 3, eaten: 3 });
  assert.equal(last.food, 0);
});

test("stockpiles carry surplus and cannot spend raft wood twice", () => {
  const farmers = { ...running(), jobs: ["food", "food", "food", null] };
  assert.equal(advance(farmers).food, 16);
  const s = {
    ...running(),
    wood: 6,
    points: { wood: seconds, food: 0, raft: 2 * seconds },
  };
  assert.equal(stock(s).wood, 5);
  assert.equal(build(s, "food"), s);
});
test("upgrades charge once, generate unattended supplies and reset", () => {
  let s = { ...running(), wood: 18 };
  for (const job of ["wood", "food", "raft"]) s = build(s, job);
  assert.deepEqual(stock(s), { wood: 0, food: 8, raft: 0 });
  assert.equal(build(s, "food"), s);
  assert.deepEqual(forecast(s), { wood: 1, food: 2, raft: 0 });
  assert.equal(
    forecast({ ...s, wood: 24, jobs: [null, "raft", null, null] }).raft,
    4,
  );
  assert.equal(start().built.wood, false);
});
