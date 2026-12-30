function finiteNonNegative(value, label) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${label} must be a finite non-negative number.`);
}

export function scoreInitiatives(initiatives, weights) {
  if (!Array.isArray(initiatives) || initiatives.length === 0) throw new RangeError("Provide at least one initiative.");
  const criteria = ["fit", "value", "readiness"];
  for (const criterion of criteria) {
    if (!Number.isFinite(weights?.[criterion]) || weights[criterion] < 0 || weights[criterion] > 100) {
      throw new RangeError(`Weight ${criterion} must be between 0 and 100.`);
    }
  }
  const weightTotal = criteria.reduce((sum, criterion) => sum + weights[criterion], 0);
  if (Math.abs(weightTotal - 100) > 1e-9) {
    throw new RangeError("Scoring weights must total 100%.");
  }
  return initiatives.map((initiative) => {
    if (!initiative.name) throw new RangeError("Each initiative needs a name.");
    for (const criterion of criteria) {
      if (!Number.isFinite(initiative[criterion]) || initiative[criterion] < 1 || initiative[criterion] > 5) {
        throw new RangeError(`Score ${criterion} for ${initiative.name} must be between 1 and 5.`);
      }
    }
    return {
      name: initiative.name,
      score: criteria.reduce((total, criterion) => total + initiative[criterion] * weights[criterion], 0) / 100
    };
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export function paretoAnalysis(items, threshold = 0.8) {
  if (!Array.isArray(items) || items.length === 0 || !Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    throw new RangeError("Provide categories and a threshold greater than 0 and no greater than 1.");
  }
  for (const item of items) {
    if (!item.name) throw new RangeError("Each category needs a name.");
    finiteNonNegative(item.value, `Value for ${item.name}`);
  }
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) throw new RangeError("The total category value must be greater than zero.");
  let cumulative = 0;
  return [...items].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).map((item) => {
    const previousCumulative = cumulative;
    const share = item.value / total;
    cumulative += share;
    return { ...item, share, cumulative: Math.min(cumulative, 1), inVitalFew: previousCumulative < threshold };
  });
}

export function discountedNetValue(initialCost, annualBenefit, years, annualRate) {
  finiteNonNegative(initialCost, "Initial cost");
  finiteNonNegative(annualBenefit, "Annual benefit");
  finiteNonNegative(annualRate, "Annual rate");
  if (!Number.isInteger(years) || years < 1 || years > 100) throw new RangeError("Years must be a whole number from 1 to 100.");
  let value = -initialCost;
  for (let year = 1; year <= years; year += 1) value += annualBenefit / (1 + annualRate) ** year;
  return value;
}

function validateTriangular(distribution, label) {
  if (!distribution || !Number.isFinite(distribution.low) || !Number.isFinite(distribution.mode) || !Number.isFinite(distribution.high)
    || distribution.low < 0 || distribution.low > distribution.mode || distribution.mode > distribution.high) {
    throw new RangeError(`${label} must satisfy 0 ≤ low ≤ mode ≤ high.`);
  }
}

export function triangularSample(distribution, random) {
  validateTriangular(distribution, "Triangular distribution");
  if (typeof random !== "function") throw new TypeError("A random-number generator is required.");
  const { low, mode, high } = distribution;
  if (low === high) return low;
  const split = (mode - low) / (high - low);
  const draw = random();
  if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new RangeError("Random draws must be in [0, 1).");
  if (draw < split) return low + Math.sqrt(draw * (high - low) * (mode - low));
  return high - Math.sqrt((1 - draw) * (high - low) * (high - mode));
}

export function createSeededRandom(seed) {
  if (!Number.isInteger(seed)) throw new RangeError("Seed must be an integer.");
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulateNetValue({ cost, benefit, years, rate, runs = 10000, seed = 0xC0FFEE }) {
  validateTriangular(cost, "Cost distribution");
  validateTriangular(benefit, "Benefit distribution");
  if (!Number.isInteger(runs) || runs < 1000 || runs > 50000) throw new RangeError("Runs must be from 1,000 to 50,000.");
  const random = createSeededRandom(seed);
  const values = Array.from({ length: runs }, () => discountedNetValue(
    triangularSample(cost, random), triangularSample(benefit, random), years, rate
  )).sort((a, b) => a - b);
  const percentile = (fraction) => values[Math.floor((values.length - 1) * fraction)];
  return {
    p10: percentile(0.1),
    median: percentile(0.5),
    p90: percentile(0.9),
    positiveProbability: values.filter((value) => value > 0).length / runs,
    runs
  };
}

export function calculateCriticalPath(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0 || tasks.length > 100) throw new RangeError("Provide between 1 and 100 tasks.");
  const byId = new Map();
  for (const task of tasks) {
    if (!task.id || !task.name || byId.has(task.id) || !Number.isFinite(task.duration) || task.duration < 0 || !Array.isArray(task.predecessors)) {
      throw new RangeError("Each task needs a unique ID, name, non-negative duration, and predecessor list.");
    }
    if (new Set(task.predecessors).size !== task.predecessors.length || task.predecessors.includes(task.id)) {
      throw new RangeError("Predecessors must be unique and cannot include the task itself.");
    }
    byId.set(task.id, task);
  }

  const successors = new Map(tasks.map((task) => [task.id, []]));
  const indegree = new Map(tasks.map((task) => [task.id, 0]));
  for (const task of tasks) {
    for (const predecessor of task.predecessors) {
      if (!byId.has(predecessor)) throw new RangeError(`Task ${task.id} references unknown predecessor ${predecessor}.`);
      successors.get(predecessor).push(task.id);
      indegree.set(task.id, indegree.get(task.id) + 1);
    }
  }

  const queue = tasks.filter((task) => indegree.get(task.id) === 0).map((task) => task.id);
  const order = [];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const id = queue[cursor];
    order.push(id);
    for (const successor of successors.get(id)) {
      indegree.set(successor, indegree.get(successor) - 1);
      if (indegree.get(successor) === 0) queue.push(successor);
    }
  }
  if (order.length !== tasks.length) throw new RangeError("The dependency graph contains a cycle.");

  const schedule = new Map();
  for (const id of order) {
    const task = byId.get(id);
    const earliestStart = task.predecessors.reduce((start, predecessor) => Math.max(start, schedule.get(predecessor).earliestFinish), 0);
    schedule.set(id, { ...task, earliestStart, earliestFinish: earliestStart + task.duration });
  }
  const projectDuration = Math.max(...[...schedule.values()].map((task) => task.earliestFinish));
  for (const id of [...order].reverse()) {
    const task = schedule.get(id);
    const nextTasks = successors.get(id);
    const latestFinish = nextTasks.length
      ? Math.min(...nextTasks.map((successor) => schedule.get(successor).latestStart))
      : projectDuration;
    task.latestFinish = latestFinish;
    task.latestStart = latestFinish - task.duration;
    task.slack = task.latestStart - task.earliestStart;
    task.critical = Math.abs(task.slack) < 1e-9;
  }
  return { duration: projectDuration, tasks: order.map((id) => schedule.get(id)) };
}

export function optimizePortfolio(items, budget) {
  finiteNonNegative(budget, "Budget");
  if (!Array.isArray(items) || items.length > 20) throw new RangeError("Provide up to 20 workstreams for exact search.");
  for (const item of items) {
    if (!item.name) throw new RangeError("Each workstream needs a name.");
    finiteNonNegative(item.cost, `Cost for ${item.name}`);
    finiteNonNegative(item.value, `Value for ${item.name}`);
  }
  let best = { items: [], totalCost: 0, totalValue: 0 };
  for (let mask = 0; mask < 2 ** items.length; mask += 1) {
    const selected = [];
    let totalCost = 0;
    let totalValue = 0;
    items.forEach((item, index) => {
      if (mask & (1 << index)) {
        selected.push(item.name);
        totalCost += item.cost;
        totalValue += item.value;
      }
    });
    if (totalCost <= budget + 1e-9 && (totalValue > best.totalValue + 1e-9 || (Math.abs(totalValue - best.totalValue) <= 1e-9 && totalCost < best.totalCost))) {
      best = { items: selected, totalCost, totalValue };
    }
  }
  return best;
}
