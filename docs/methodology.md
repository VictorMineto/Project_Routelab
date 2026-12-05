# Technical notes

## Variables and constraints

Let customers be indexed 1,…,n and the depot 0. Each vehicle route is an ordered list of customer IDs, with implicit depot endpoints. The route representation enforces a single connected tour per vehicle. Across all routes, the customer IDs must form a permutation of 1,…,n.

For a leg i→j, d(i,j)=sqrt((x_i−x_j)^2+(y_i−y_j)^2) km and travel time is 60d(i,j)/v minutes. Arrival A_j is the previous departure plus travel; service starts S_j=max(A_j,e_j), where e_j is the earliest allowed start. Departure D_j=S_j+s_j. Tardiness is max(0,S_j−l_j), where l_j is the latest service-start time. On-time service means S_j≤l_j (numerical tolerance 1e-8 min). Empty routes have zero cost and duration.

Hard constraints: each customer exactly once; sum of demand on each route ≤ vehicle capacity; last departure plus travel to the depot ≤ shift length. Each vehicle starts at minute 0. Demand is delivered in one visit. A soft latest-service window allows a realistic comparison with a dispatcher that sometimes misses deadlines.

## Optimization

The baseline cycles through vehicles and chooses the nearest still-unassigned feasible customer, using the same evaluator for hard constraints as the optimizer. It does not explicitly prioritize deadlines. If no vehicle can append any remaining customer it reports construction failure.

At each search pass, enumerate all intra-route reversal and relocation moves and all inter-route relocations and pairwise swaps. Evaluate the changed routes only, cache route costs within a pass, reject infeasible moves, and accept the most negative objective delta (strict improvement). Deterministic enumeration breaks ties. Stop at local convergence or the maximum accepted-move count. Each pass enumerates O(n²) candidate moves; route scoring is linear in affected route lengths, giving a conservative O(n³) time bound per pass. Cache memory depends on the number and length of distinct candidate routes. No global optimum guarantee.

## Experimental protocol

Compare the same starting solution, instances and move budget with weights (0,0) and (0.6,5) on (late minutes, late stops). The latter are arbitrary km-equivalent proxy weights. Metrics are computed from full routes, including return travel, not the optimization delta. Five deterministic scenarios cover 24–72 customers. These are illustrative synthetic experiments, not statistical evidence on a real population. Seed 42 and 48 customers define the README reference instance. Data generation uses clustered planar positions, uniformly sampled demand 1–4, service times 4–8 minutes and staggered ready times; no confidential or third-party data.

## Input format

See data/reference.json. Customer IDs must be consecutive integers starting at 1, depot ID 0, coordinates in km, demand and capacity in consistent units, shift and windows in minutes, speed in km/h. Use the CLI with --input to load a different instance. Capacity and shift constraints are validated separately from deadline penalties.

## Operational interpretation

Distance-only search isolates how optimizing kilometers can sacrifice punctuality. The time-aware objective explicitly prices late service and late stops. In a real deployment the weights should be estimated from contractual penalties, service-level commitments and marginal transport costs; compare multiple weights on unseen operating days and use road-network travel times.
