"""Deterministic capacitated vehicle routing with soft time windows."""
from dataclasses import dataclass
from functools import lru_cache
import math

TOL = 1e-8


def generate(n=48, seed=42):
    """Preserve the original LCG and rounding for cross-language reproducibility."""
    if type(n) is not int or not 4 <= n <= 150 or type(seed) is not int:
        raise ValueError("Expected 4-150 customers and an integer seed")
    state = seed & 0xFFFFFFFF

    def random():
        nonlocal state
        state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
        return state / 4294967296

    centers = [(3, 3), (3, 12), (12, 3), (12, 12), (8, 8)]
    customers = []
    for i in range(n):
        cx, cy = centers[int(random() * len(centers))]
        x = math.floor((cx + (random() - .5) * 5) * 100 + .5) / 100
        y = math.floor((cy + (random() - .5) * 5) * 100 + .5) / 100
        ready = int(random() * 5) * 45
        customers.append(dict(id=i+1, x=x, y=y, demand=1+int(random()*4),
                              ready=ready, due=ready+55+int(random()*55),
                              service=4+int(random()*5)))
    return dict(name=f"Synthetic urban day \u2014 {n} stops / seed {seed}",
                depot=dict(id=0, x=7.5, y=7.5), customers=customers,
                vehicles=math.ceil(n/10), capacity=35, shift=480, speed=30)


def _finite(value):
    return type(value) in (float, int) and math.isfinite(value)


def validate(p):
    """Validate instance structure, IDs, numeric fields and aggregate capacity."""
    if not isinstance(p, dict) or not isinstance(p.get("customers"), list) or not p["customers"] or not isinstance(p.get("depot"), dict):
        raise ValueError("Invalid instance")
    for k in ("vehicles", "capacity", "shift", "speed"):
        if not _finite(p.get(k)) or p[k] <= 0:
            raise ValueError(f"Invalid {k}")
    depot = p["depot"]
    if type(p["vehicles"]) is not int or depot.get("id") != 0:
        raise ValueError("Invalid fleet or depot id")
    if not all(_finite(depot.get(k)) for k in ("x", "y")):
        raise ValueError("Invalid depot coordinates")
    for i, c in enumerate(p["customers"], 1):
        if not isinstance(c, dict) or type(c.get("id")) is not int or c["id"] != i or not all(
                _finite(c.get(k)) for k in ("x", "y", "demand", "ready", "due", "service")):
            raise ValueError(f"Invalid customer {i}")
        if not (0 < c["demand"] <= p["capacity"] and 0 <= c["ready"] <= c["due"] <= p["shift"] and c["service"] >= 0):
            raise ValueError(f"Invalid customer {i}")
    if sum(c["demand"] for c in p["customers"]) > p["vehicles"] * p["capacity"]:
        raise ValueError("Insufficient fleet capacity")


@dataclass(frozen=True)
class Model:
    p: dict
    nodes: tuple
    d: tuple


def model(p):
    validate(p)
    nodes = (p["depot"], *p["customers"])
    d = tuple(tuple(math.hypot(a["x"]-b["x"], a["y"]-b["y"])
                    for b in nodes) for a in nodes)
    return Model(p, nodes, d)


def route_stats(m, route, details=False):
    """Propagate travel, waiting, service, load and depot return."""
    p, nodes, d = m.p, m.nodes, m.d
    km = clock = load = late = wait = 0.
    late_stops = prev = 0
    stops = []
    for cid in route:
        c, leg = nodes[cid], d[prev][cid]
        km += leg
        arrival = clock + 60 * leg / p["speed"]
        start = max(arrival, c["ready"])
        delay = max(0., start-c["due"])
        load += c["demand"]
        wait += start-arrival
        late += delay
        late_stops += delay > TOL
        clock = start+c["service"]
        if details:
            stops.append(dict(id=cid, arrival=arrival, start=start,
                              departure=clock, late=delay, load=load))
        prev = cid
    km += d[prev][0]
    clock += 60*d[prev][0]/p["speed"]
    return dict(km=km, finish=clock, load=load, late=late, lateStops=late_stops,
                wait=wait, feasible=load <= p["capacity"]+TOL and clock <= p["shift"]+TOL,
                stops=stops)


def summarize(m, routes):
    if len(routes) != m.p["vehicles"]:
        raise ValueError("Incorrect fleet size")
    ids = [cid for route in routes for cid in route]
    if any(type(cid) is not int for cid in ids) or sorted(ids) != list(range(1, len(m.nodes))):
        raise ValueError("Missing or duplicate customers")
    stats = [route_stats(m, r, True) for r in routes]
    if not all(s["feasible"] for s in stats):
        raise ValueError("Capacity or shift violation")

    def total(k):
        return sum(s[k] for s in stats)

    return dict(km=total("km"), lateMinutes=total("late"), lateStops=total("lateStops"),
                onTime=1-total("lateStops")/len(ids), waiting=total("wait"),
                vehiclesUsed=sum(bool(r) for r in routes),
                maxFinish=max(s["finish"] for s in stats), routes=stats)


def score(s, minutes=.6, stops=5.):
    return s["km"] + minutes*s["late"] + stops*s["lateStops"] if s["feasible"] else math.inf


def baseline(m):
    """Round-robin nearest feasible neighbor; never silently drop stops."""
    routes = [[] for _ in range(m.p["vehicles"])]
    remaining = set(range(1, len(m.nodes)))
    while remaining:
        progress = False
        for r in routes:
            last = r[-1] if r else 0
            candidates = sorted(remaining, key=lambda cid: (m.d[last][cid], cid))
            for cid in candidates:
                if route_stats(m, r+[cid])["feasible"]:
                    r.append(cid)
                    remaining.remove(cid)
                    progress = True
                    break
        if not progress:
            raise ValueError("Baseline could not construct a feasible plan")
    summarize(m, routes)
    return routes


def optimize(m, initial, minutes=.6, stops=5., max_passes=60):
    """Best-improvement 2-opt, relocate and swap, preserving enumeration order."""
    if (not _finite(minutes) or not _finite(stops) or minutes < 0 or stops < 0
            or type(max_passes) is not int or max_passes < 0):
        raise ValueError("Invalid search options")
    summarize(m, initial)
    routes = [tuple(r) for r in initial]
    evaluated, passes, converged = 0, 0, False
    history = []
    for _ in range(max_passes):
        @lru_cache(maxsize=None)
        def cost(r):
            return score(route_stats(m, r), minutes, stops)

        old = [cost(r) for r in routes]
        best, delta = None, -TOL

        def consider(a, ra, b=-1, rb=None):
            nonlocal evaluated, best, delta
            evaluated += 1
            change = cost(ra)-old[a] + (0 if b < 0 else cost(rb)-old[b])
            if change < delta:
                best, delta = (a, ra, b, rb), change

        for a, r in enumerate(routes):
            for i, cid in enumerate(r):
                for j in range(i+1, len(r)):
                    consider(a, r[:i]+r[i:j+1][::-1]+r[j+1:])
                rest = r[:i]+r[i+1:]
                for j in range(len(rest)+1):
                    if j != i:
                        consider(a, rest[:j]+(cid,)+rest[j:])
                for b, q in enumerate(routes):
                    if b == a:
                        continue
                    for j in range(len(q)+1):
                        consider(a, rest, b, q[:j]+(cid,)+q[j:])
                    if b > a:
                        for j, other in enumerate(q):
                            consider(a, r[:i]+(other,)+r[i+1:],
                                     b, q[:j]+(cid,)+q[j+1:])
        if best is None:
            converged = True
            cost.cache_clear()
            break
        a, ra, b, rb = best
        routes[a] = ra
        if b >= 0:
            routes[b] = rb
        history.append(sum(cost(r) for r in routes))
        passes += 1
        cost.cache_clear()
    routes = [list(r) for r in routes]
    summarize(m, routes)
    return dict(routes=routes, passes=passes, evaluated=evaluated,
                converged=converged, history=history)


def run(p, max_passes=60):
    m = model(p)
    initial = baseline(m)
    distance = optimize(m, initial, 0., 0., max_passes)
    balanced = optimize(m, initial, .6, 5., max_passes)
    return dict(p=p, initial=initial, distance=distance, balanced=balanced,
                metrics=dict(baseline=summarize(m, initial),
                             distance=summarize(m, distance["routes"]),
                             optimized=summarize(m, balanced["routes"])))


def compact(s):
    """Retain the public JSON schema and rounding of the reference results."""
    return dict(km=round(s["km"],2), onTimePct=round(100*s["onTime"],2),
                lateMinutes=round(s["lateMinutes"],2), lateStops=s["lateStops"],
                waiting=round(s["waiting"],2), vehiclesUsed=s["vehiclesUsed"],
                maxFinish=round(s["maxFinish"],2))
