import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCriticalPath,
  discountedNetValue,
  optimizePortfolio,
  paretoAnalysis,
  scoreInitiatives,
  simulateNetValue
} from "../src/index.js";

test("weighted scoring ranks initiatives and rejects weights that do not total 100", () => {
  const ranked = scoreInitiatives([
    { name: "Platform", fit: 4, value: 3, readiness: 5 },
    { name: "AI pilot", fit: 5, value: 4, readiness: 3 }
  ], { fit: 40, value: 35, readiness: 25 });
  assert.equal(ranked[0].name, "AI pilot");
  assert.ok(Math.abs(ranked[0].score - 4.15) < 1e-12);
  assert.doesNotThrow(() => scoreInitiatives([
    { name: "Rounded weights", fit: 4, value: 3, readiness: 5 }
  ], { fit: 33.3333333333, value: 33.3333333333, readiness: 33.3333333333 }));
  assert.throws(() => scoreInitiatives([
    { name: "Initiative", fit: 1, value: 1, readiness: 1 }
  ], { fit: 50, value: 25, readiness: 20 }), /total 100/);
});

test("Pareto analysis returns ranked share and vital-few membership", () => {
  const result = paretoAnalysis([{ name: "A", value: 50 }, { name: "B", value: 30 }, { name: "C", value: 20 }]);
  assert.deepEqual(result.filter((item) => item.inVitalFew).map((item) => item.name), ["A", "B"]);
  assert.equal(result[1].cumulative, 0.8);
  assert.throws(() => paretoAnalysis([{ name: "A", value: 0 }]), /greater than zero/);
});

test("discounted net value discounts annual benefits and validates period", () => {
  assert.ok(Math.abs(discountedNetValue(100, 40, 3, 0) - 20) < 1e-12);
  assert.throws(() => discountedNetValue(10, 3, 0, 0.1), /Years/);
});

test("Monte Carlo simulation is reproducible and reports ordered percentiles", () => {
  const input = {
    cost: { low: 90, mode: 100, high: 120 },
    benefit: { low: 40, mode: 50, high: 70 },
    years: 3,
    rate: 0.1,
    runs: 1000,
    seed: 123
  };
  const first = simulateNetValue(input);
  assert.deepEqual(first, simulateNetValue(input));
  assert.ok(first.p10 <= first.median && first.median <= first.p90);
  assert.ok(first.positiveProbability >= 0 && first.positiveProbability <= 1);
});

test("critical-path method calculates duration and identifies zero-float tasks", () => {
  const result = calculateCriticalPath([
    { id: "A", name: "Scope", duration: 2, predecessors: [] },
    { id: "B", name: "Data", duration: 4, predecessors: ["A"] },
    { id: "C", name: "Model", duration: 3, predecessors: ["A"] },
    { id: "D", name: "Build", duration: 5, predecessors: ["B", "C"] },
    { id: "E", name: "Validate", duration: 3, predecessors: ["D"] },
    { id: "F", name: "Pilot", duration: 2, predecessors: ["C"] },
    { id: "G", name: "Review", duration: 1, predecessors: ["E", "F"] }
  ]);
  assert.equal(result.duration, 15);
  assert.deepEqual(result.tasks.filter((task) => task.critical).map((task) => task.id), ["A", "B", "D", "E", "G"]);
  assert.throws(() => calculateCriticalPath([
    { id: "A", name: "A", duration: 1, predecessors: ["B"] },
    { id: "B", name: "B", duration: 1, predecessors: ["A"] }
  ]), /cycle/);
});

test("exact knapsack selects the highest value within the budget", () => {
  const result = optimizePortfolio([
    { name: "A", cost: 6, value: 9 },
    { name: "B", cost: 4, value: 6 },
    { name: "C", cost: 3, value: 4 }
  ], 7);
  assert.deepEqual(result.items, ["B", "C"]);
  assert.equal(result.totalValue, 10);
  assert.throws(() => optimizePortfolio([{ name: "Too many", cost: 1, value: 1 }], -1), /Budget/);
});
