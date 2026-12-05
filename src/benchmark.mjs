import {generate,run,compact} from "./core.mjs";
import {mkdirSync,writeFileSync} from "node:fs";
const scenarios=[[24,7],[48,42],[48,19],[48,73],[72,101]];
const results=scenarios.map(([n,s])=>{const r=run(generate(n,s));return {customers:n,seed:s,vehicles:r.p.vehicles,baseline:compact(r.metrics.baseline),distanceOnly:compact(r.metrics.distance),optimized:compact(r.metrics.optimized),search:{distancePasses:r.distance.passes,optimizedPasses:r.balanced.passes,distanceConverged:r.distance.converged,optimizedConverged:r.balanced.converged,optimizedEvaluated:r.balanced.evaluated}};});
mkdirSync("output",{recursive:true});
writeFileSync("output/benchmark.json",JSON.stringify(results,null,2)+"\n");
console.table(results.map(r=>({customers:r.customers,seed:r.seed,baselineKm:r.baseline.km,distanceKm:r.distanceOnly.km,optimizedKm:r.optimized.km,baselineOnTime:r.baseline.onTimePct,optimizedOnTime:r.optimized.onTimePct})));
