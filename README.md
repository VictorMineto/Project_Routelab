# RouteLab - Last-mile delivery optimization

**Operations research - Vehicle routing - Time windows**

How can a dispatcher serve the same customers with the same fleet, while reducing unnecessary travel and improving delivery punctuality? RouteLab compares an operationally plausible nearest-neighbor dispatcher with a constraint-aware local-search optimizer.

![Synchronized replay of baseline and optimized deliveries](docs/delivery-replay.gif)

**Delivery replay.** Both plans start at the same simulated time. Vehicle markers move along the computed routes; stops change from pending to on-time or late at service start. The clock advances in 10-minute steps (with a final partial step), and the animation pauses on the final comparison. Distances use the model's planar geometry.

[Static full-route comparison](docs/comparison.svg)

[Technical notes](docs/methodology.md)

## Results : reference day

48 customers, 5 identical vehicles, capacity 35 units per vehicle, an eight-hour shift and a constant travel speed of 30 km/h. The same seeded synthetic instance is used for all methods.

| Method | Distance (km) | On time | Late stops | Late minutes | Vehicles used |
|---|---:|---:|---:|---:|---:|
| Baseline | 180.66 | 45.8% | 26 | 2097.6 | 5 |
| Distance-only search | 105.44 | 43.8% | 27 | 1879.4 | 5 |
| Time-aware search | 136.30 | 100.0% | 0 | 0.0 | 5 |

Time-aware search reduces model distance by 24.6% and improves on-time service by 54.2 percentage points versus the baseline. These are computed results on synthetic data, not a claim about a real carrier. The distance-only ablation uses the same search operators but removes lateness penalties.

## Model

This is a capacitated vehicle routing problem with soft latest-service time windows (CVRPTW variant). Each stop is assigned exactly once. each route starts and ends at the depot. vehicle capacity and return before shift end are hard constraints. Early arrivals wait until the window opens. Late service is permitted but penalized.

The objective minimizes:

total_distance_km + 0.6 * total_late_minutes + 5 * number_of_late_stops

Weights are illustrative cost equivalents, not calibrated financial costs. The distance is Euclidean in a synthetic planar city. A road-network travel-time matrix would be needed for deployment.

## Engineering approach

1. Generate a seeded instance with spatial clusters, heterogeneous demands, service durations and time windows.
2. Build a capacity- and shift-feasible baseline by round-robin nearest-neighbor dispatch.
3. Improve the plan with deterministic best-improvement local search: intra-route 2-opt and relocation, inter-route relocation and swap.
4. Independently validate coverage, capacity and time propagation
5. Compare against both baseline and distance-only search

## Multi-scenario benchmark

All results below use the same search budget (60 accepted moves maximum). No tuning or instance selection is performed inside the benchmark.

| Stops / seed | Baseline km | Distance-only km | Time-aware km | Baseline on time | Distance-only on time | Time-aware on time |
|---|---:|---:|---:|---:|---:|---:|
| 24 / 7 | 120.98 | 74.66 | 111.44 | 54.2% | 62.5% | 100.0% |
| 48 / 42 | 180.66 | 105.44 | 136.30 | 45.8% | 43.8% | 100.0% |
| 48 / 19 | 132.40 | 107.52 | 116.09 | 41.7% | 45.8% | 100.0% |
| 48 / 73 | 163.67 | 94.51 | 126.98 | 58.3% | 62.5% | 100.0% |
| 72 / 101 | 259.87 | 139.39 | 194.64 | 56.9% | 45.8% | 100.0% |

See [benchmark.json](results/benchmark.json) for late minutes, fleet use, search convergence and evaluated move counts. The heuristic is not an exact solver. Local convergence does not prove global optimality.

## Reproduce in Python

Python 3.10+; no Node.js, external API or credentials required.

```bash
python -m venv .venv
# Activate: .venv\Scripts\Activate.ps1 (Windows PowerShell)
# or source .venv/bin/activate (Linux/macOS)
python -m pip install -e ".[dev]"
python -m pytest -q
python -m routelab demo --input data/reference.json --out output
python -m routelab benchmark --out output
```

The demo exports the exact instance, solution, metrics, stop-by-stop schedule, comparison SVG and animated GIF. Use `--customers`, `--seed`, `--passes`, `--input` or `--no-animation` to configure the experiment.

## Repository

```text
src/routelab/core.py       instance validation, dispatch, search and metrics
src/routelab/visualize.py  Matplotlib maps, Pillow GIF and schedule CSV
src/routelab/benchmark.py  five-scenario evaluation
src/routelab/__main__.py   command-line interface
tests/                     invariants, regression and output tests
data/reference.json        exact reference-day input
results/                   committed reference metrics and solutions
docs/                      reference visuals and technical notes
```

The committed reference figures and results are retained from the original implementation. The Python port uses the same deterministic generator and search order. Regression tests compare the computed metrics and routes against the committed reference data; the CLI independently regenerates the visualizations using Matplotlib and Pillow. GitHub Actions runs tests and exports a new Python replay without committing files automatically.

## Limitations and next steps

The model is deliberately transparent: no traffic, road network, stochastic travel times, vehicle-specific costs, pickup precedence or dynamic orders. The baseline constructor can fail on a feasible but tightly constrained instance. A failure is reported rather than silently dropping customers. A production extension would use a road travel-time matrix, real operational cost calibration and a stronger solver with a time budget and lower bounds.

All Python-generated figures and schedules use the same evaluated routes. No external API or credentials are required.
