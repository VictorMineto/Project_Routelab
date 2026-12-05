import csv
from pathlib import Path
import numpy as np
from PIL import Image
from routelab.core import generate,run
from routelab.__main__ import save_demo
from routelab.visualize import route_progress


def test_export(tmp_path):
    p=generate(12,7)
    save_demo(p,tmp_path,max_passes=5,animate=True)
    assert "Nearest-neighbor baseline" in (tmp_path/"comparison.svg").read_text(encoding="utf-8")
    with (tmp_path/"schedule.csv").open() as f:
        assert len(list(csv.reader(f)))==37
    with Image.open(tmp_path/"delivery-replay.gif") as im:
        assert im.format=="GIF" and im.n_frames>1


def test_progress_endpoints():
    p=generate(12,7)
    r=run(p,3)
    xy=np.array([(c["x"],c["y"]) for c in [p["depot"],*p["customers"]]])
    route=r["initial"][0]
    s=r["metrics"]["baseline"]["routes"][0]
    path,km=route_progress(xy,route,s,0.)
    np.testing.assert_allclose(path[-1],xy[0])
    assert km==0.
    path,km=route_progress(xy,route,s,s["finish"])
    np.testing.assert_allclose(path[-1],xy[0])
    assert np.isclose(km,s["km"])
