"""Repeat the original five seeded experiments."""
import json
from pathlib import Path
from .core import compact, generate, run

SCENARIOS = [(24,7), (48,42), (48,19), (48,73), (72,101)]


def benchmark(max_passes=60):
    results = []
    for n, seed in SCENARIOS:
        r = run(generate(n,seed), max_passes)
        a,b = r["distance"],r["balanced"]
        results.append(dict(customers=n,seed=seed,vehicles=r["p"]["vehicles"],
                            baseline=compact(r["metrics"]["baseline"]),
                            distanceOnly=compact(r["metrics"]["distance"]),
                            optimized=compact(r["metrics"]["optimized"]),
                            search=dict(distancePasses=a["passes"],optimizedPasses=b["passes"],
                                        distanceConverged=a["converged"],optimizedConverged=b["converged"],
                                        optimizedEvaluated=b["evaluated"])))
    return results


def save_benchmark(out, max_passes=60):
    out = Path(out)
    out.mkdir(parents=True,exist_ok=True)
    results = benchmark(max_passes)
    (out/"benchmark.json").write_text(json.dumps(results,indent=2)+"\n",encoding="utf-8")
    return results
