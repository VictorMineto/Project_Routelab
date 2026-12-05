# RouteLab — Last-mile delivery optimization

**Operations research · Vehicle routing · Time windows · Reproducible experiments**

How can a dispatcher serve the same customers with the same fleet, while reducing unnecessary travel and improving delivery punctuality? RouteLab compares an operationally plausible nearest-neighbor dispatcher with a constraint-aware local-search optimizer.

![Baseline and optimized routes, same synthetic city](docs/comparison.svg)

[Interactive synchronized maps](docs/index.html) (download and open in a browser) · [Benchmark data](results/benchmark.json) · [Delivery-level schedule](results/schedule.csv) · [Technical notes](docs/methodology.md)

## Results — reference day

48 customers, 5 identical vehicles, capacity 35 units per vehicle, an eight-hour shift and a constant travel speed of 30 km/h. The same seeded synthetic instance is used for all methods.

| Method | Distance (km) | On time | Late stops | Late minutes | Vehicles used |
|---|---:|---:|---:|---:|---:|
| Baseline | 180.66 | 45.8% | 26 | 2097.6 | 5 |
| Distance-only search | 105.44 | 43.8% | 27 | 1879.4 | 5 |
| Time-aware search | 136.30 | 100.0% | 0 | 0.0 | 5 |

Time-aware search reduces model distance by **24.6%** and improves on-time service by **54.2 percentage points** versus the baseline. These are computed results on synthetic data, not a claim about a real carrier. The distance-only ablation uses the same search operators but removes lateness penalties.

## Model

This is a capacitated vehicle routing problem with **soft latest-service time windows** (CVRPTW variant). Each stop is assigned exactly once; each route starts and ends at the depot; vehicle capacity and return before shift end are hard constraints. Early arrivals wait until the window opens. Late service is permitted but penalized.

The objective minimizes:

`total_distance_km + 0.6 × total_late_minutes + 5 × number_of_late_stops`

Weights are illustrative cost equivalents, not calibrated financial costs. The distance is Euclidean in a synthetic planar city. A road-network travel-time matrix would be needed for deployment.

## Engineering approach

1. Generate a seeded instance with spatial clusters, heterogeneous demands, service durations and time windows.
2. Build a capacity- and shift-feasible baseline by round-robin nearest-neighbor dispatch.
3. Improve the plan with deterministic best-improvement local search: intra-route 2-opt and relocation, inter-route relocation and swap.
4. Independently validate coverage, capacity, time propagation and depot return; export service-level schedules.
5. Compare against both baseline and distance-only search, and generate static and interactive visuals.

## Multi-scenario benchmark

All results below use the same search budget (60 accepted moves maximum). No tuning or instance selection is performed inside the benchmark.

| Stops / seed | Baseline km | Distance-only km | Time-aware km | Baseline on time | Distance-only on time | Time-aware on time |
|---|---:|---:|---:|---:|---:|---:|
| 24 / 7 | 120.98 | 74.66 | 111.44 | 54.2% | 62.5% | 100.0% |
| 48 / 42 | 180.66 | 105.44 | 136.30 | 45.8% | 43.8% | 100.0% |
| 48 / 19 | 132.40 | 107.52 | 116.09 | 41.7% | 45.8% | 100.0% |
| 48 / 73 | 163.67 | 94.51 | 126.98 | 58.3% | 62.5% | 100.0% |
| 72 / 101 | 259.87 | 139.39 | 194.64 | 56.9% | 45.8% | 100.0% |

See [benchmark.json](results/benchmark.json) for late minutes, fleet use, search convergence and evaluated move counts. The heuristic is not an exact solver; local convergence does not prove global optimality.

## Run locally

Requires Node.js 20+ (no third-party dependencies). From the repository root:

```bash
npm test
npm run demo
npm run benchmark
node src/cli.mjs --customers 72 --seed 101 --out output
node src/cli.mjs --input data/reference.json --out output
```

Open `output/index.html` in a browser. Both maps pan and zoom together; hover stops to inspect the vehicle, visit order, service time and lateness. GitHub displays the static SVG above; its README cannot run JavaScript.

## Repository

```text
src/core.mjs         instance validation, dispatch, search and metrics
src/visualize.mjs    SVG, synchronized HTML demo, schedule CSV
src/cli.mjs          command-line interface
src/benchmark.mjs    multi-instance comparison
test/core.test.mjs   unit and invariant tests
data/reference.json  exact reference-day input
results/             reference results and multi-scenario benchmark
docs/                visuals, interactive demo and mathematical notes
```

## Limitations and next steps

The model is deliberately transparent: no traffic, road network, stochastic travel times, vehicle-specific costs, pickup precedence or dynamic orders. The baseline constructor can fail on a feasible but tightly constrained instance; a failure is reported rather than silently dropping customers. A production extension would use a road travel-time matrix, real operational cost calibration and a stronger solver with a time budget and lower bounds.

All figures and schedules are generated from the same implementation. No external API or credentials are required.
