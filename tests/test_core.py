import copy
import json
from pathlib import Path

import pytest

from routelab.core import generate,model,route_stats,summarize,baseline,optimize,run,compact
from routelab.benchmark import benchmark

ROOT=Path(__file__).resolve().parents[1]
TINY={"name":"unit","depot":{"id":0,"x":0,"y":0},"customers":[
    {"id":1,"x":3,"y":4,"demand":2,"ready":20,"due":25,"service":5},
    {"id":2,"x":6,"y":8,"demand":2,"ready":0,"due":30,"service":5}],
    "vehicles":1,"capacity":4,"shift":100,"speed":60}


def test_route_timing():
    s=route_stats(model(TINY),[1,2],True)
    assert (s["km"],s["finish"],s["wait"],s["late"],s["load"])==(20,45,15,0,4)
    assert s["stops"][0]["start"]==20


def test_late_capacity_shift():
    p=copy.deepcopy(TINY)
    p["customers"][1]["due"]=25
    assert route_stats(model(p),[1,2])["late"]==5
    p.update(capacity=3,vehicles=2)
    assert not route_stats(model(p),[1,2])["feasible"]
    p.update(capacity=4,shift=40)
    assert not route_stats(model(p),[1,2])["feasible"]


@pytest.mark.parametrize("routes",[[[1,1]],[[1]],[[1,2],[]],[[0,2]],[[1,3]]])
def test_coverage(routes):
    with pytest.raises(ValueError):
        summarize(model(TINY),routes)


def test_generator():
    assert generate()==json.loads((ROOT/"data/reference.json").read_text(encoding="utf-8"))
    assert generate()!=generate(seed=43)
    with pytest.raises(ValueError):
        generate(0)
    with pytest.raises(ValueError):
        model(dict(TINY,speed=0))


@pytest.mark.parametrize("seed",[7,42,19])
def test_search_invariants(seed):
    m=model(generate(24,seed))
    r=baseline(m)
    a=summarize(m,r)
    opt=optimize(m,r)
    b=summarize(m,opt["routes"])
    assert b["km"]+.6*b["lateMinutes"]+5*b["lateStops"]<=a["km"]+.6*a["lateMinutes"]+5*a["lateStops"]+1e-7
    assert all(v<u+1e-7 for u,v in zip(opt["history"],opt["history"][1:]))
    assert r==baseline(m)
    dist=optimize(m,r,0,0)
    assert summarize(m,dist["routes"])["km"]<=a["km"]+1e-7


def test_empty_and_zero_budget():
    m=model(dict(TINY,vehicles=3))
    routes=[[1,2],[],[]]
    assert summarize(m,routes)["vehiclesUsed"]==1
    assert optimize(m,routes,0,0,0)["routes"]==routes


def test_reference_regression():
    p=json.loads((ROOT/"data/reference.json").read_text(encoding="utf-8"))
    result=run(p)
    expected=json.loads((ROOT/"results/metrics.json").read_text())
    assert {k:compact(v) for k,v in result["metrics"].items()}==expected
    old=json.loads((ROOT/"results/solution.json").read_text())
    assert result["initial"]==old["baseline"]
    assert result["distance"]["routes"]==old["distanceOnly"]["routes"]
    assert result["balanced"]["routes"]==old["optimized"]["routes"]


def test_benchmark_regression():
    expected=json.loads((ROOT/"results/benchmark.json").read_text())
    assert benchmark()==expected
