# Executive Decision Toolkit

A small, dependency-free JavaScript toolkit for transparent portfolio and program decisions. It contains working implementations and tests—not client case studies or claims of production deployment.

## Methods

- **Weighted prioritization** — score initiatives against explicit criteria and weights.
- **Pareto analysis** — rank categories and calculate cumulative contribution to a chosen threshold.
- **Scenario valuation** — calculate NPV for level annual benefits and test a break-even amount.
- **Monte Carlo risk analysis** — sample triangular cost and benefit assumptions with a reproducible seed; report P10/P50/P90 and the share of positive NPVs.
- **Critical-path method** — calculate early/late dates, float, project duration, and critical tasks from a dependency graph.
- **0/1 knapsack optimization** — select the highest-value combination under a budget using exact enumeration for up to 20 items.

## Run

Requires Node.js 20 or newer. No third-party packages are used.

```sh
npm test
```

Import an algorithm directly from `src/index.js`:

```js
import { calculateCriticalPath } from "./src/index.js";

const plan = calculateCriticalPath([
  { id: "A", name: "Scope", duration: 2, predecessors: [] },
  { id: "B", name: "Deliver", duration: 4, predecessors: ["A"] }
]);

console.log(plan.duration, plan.tasks.filter((task) => task.critical));
```

## Decision-quality guardrails

These methods organize assumptions; they do not prove causality or select a business decision automatically. Validate source data, dependencies, constraints, distribution shapes, and ownership before use. Synthetic inputs in examples and tests are not business results. Do not pass confidential or personal data into demonstrations.

## Scope

The exact knapsack solver is intentionally limited to small portfolios; larger or constrained models need a suitable optimization solver. Monte Carlo output is only as credible as its input ranges and dependencies. Critical-path results assume deterministic durations and complete dependencies.
