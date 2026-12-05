"""Static route comparison and synchronized replay from evaluated schedules."""
import csv
import math
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
import numpy as np
from PIL import Image

COLORS = ("#2563eb","#db2777","#059669","#d97706","#7c3aed","#0891b2","#b91c1c","#4d7c0f")
INK, PENDING, LATE = "#17283c","#bec9d7","#a52222"
plt.rcParams.update({"font.family":"DejaVu Sans","font.size":10,
                     "axes.spines.top":False,"axes.spines.right":False,
                     "axes.grid":True,"grid.alpha":.18,"svg.fonttype":"none"})


def schedule_csv(result, path):
    with Path(path).open("w",newline="",encoding="utf-8") as f:
        writer=csv.writer(f)
        writer.writerow(("method","vehicle","sequence","customer","arrival_min","service_start_min",
                         "departure_min","late_min","cumulative_load"))
        for name,stats in result["metrics"].items():
            for i,r in enumerate(stats["routes"],1):
                for j,s in enumerate(r["stops"],1):
                    writer.writerow([name,i,j,s["id"],*[f"{s[k]:.3f}" for k in
                        ("arrival","start","departure","late")],f"{s['load']:g}"])


def _plans(result):
    return ((result["initial"],result["metrics"]["baseline"],"Nearest-neighbor baseline"),
            (result["balanced"]["routes"],result["metrics"]["optimized"],"Time-aware local search"))


def _setup(result):
    p=result["p"]
    nodes=[p["depot"],*p["customers"]]
    xy=np.array([(c["x"],c["y"]) for c in nodes])
    lo,hi=float(xy.min())-1,float(xy.max())+1
    return p,xy,lo,hi


def _map(ax,lo,hi,title):
    ax.set(title=title,xlim=(lo,hi),ylim=(lo,hi),aspect="equal",
           xlabel="x (km)",ylabel="y (km)")
    ax.set_facecolor("#f3f6fa")
    ax.set_axisbelow(True)


def comparison_svg(result,path):
    p,xy,lo,hi=_setup(result)
    fig,axes=plt.subplots(1,2,figsize=(11,6.6),layout="constrained")
    fig.suptitle(f"Last-mile delivery | {len(p['customers'])} stops, {p['vehicles']} vehicles",
                 fontweight="bold",fontsize=17,color=INK)
    for ax,(routes,stats,title) in zip(axes,_plans(result)):
        _map(ax,lo,hi,title)
        for i,(r,rs) in enumerate(zip(routes,stats["routes"])):
            color=COLORS[i%len(COLORS)]
            if not r:
                continue
            pts=xy[[0,*r,0]]
            ax.plot(*pts.T,color=color,alpha=.8,lw=1.6)
            for s in rs["stops"]:
                late=s["late"]>1e-8
                ax.scatter(*xy[s["id"]],s=38,c=color,edgecolor=INK if late else "white",
                           linewidth=1.7 if late else .8,zorder=3)
        ax.scatter(*xy[0],marker="s",s=65,c=INK,edgecolor="white",zorder=5)
        ax.set_title(f"{title}\n{stats['km']:.1f} km | {100*stats['onTime']:.1f}% on time")
    a,b=result["metrics"]["baseline"],result["metrics"]["optimized"]
    fig.supxlabel(f"Distance reduction: {100*(a['km']-b['km'])/a['km']:.1f}%   |   "
                  f"On-time improvement: {100*(b['onTime']-a['onTime']):.1f} pp\n"
                  "Black-ringed stops = late; square = depot; colors = vehicles. Planar geometry, not a road map.",
                  fontsize=10)
    fig.savefig(path,format="svg",metadata={"Date":None})
    plt.close(fig)


def route_progress(xy,route,stats,t):
    """Return vehicle position, traveled polyline and distance at clock t.

    Vehicle waits at each stop until departure; the depot return is included.
    """
    ids=[0,*route,0]
    starts=[0.,*[s["departure"] for s in stats["stops"]]]
    ends=[*[s["arrival"] for s in stats["stops"]],stats["finish"]]
    path=[xy[0].copy()]
    km=0.
    for a,b,start,end in zip(ids,ids[1:],starts,ends):
        if t < start:
            break
        frac=1. if end<=start else float(np.clip((t-start)/(end-start),0,1))
        pt=xy[a]+frac*(xy[b]-xy[a])
        path.append(pt)
        km+=float(np.linalg.norm(xy[b]-xy[a]))*frac
        if frac<1:
            break
    return np.asarray(path),km


def animation_gif(result,path,step=10.,dpi=90):
    if not math.isfinite(step) or step<=0:
        raise ValueError("Replay step must be positive")
    p,xy,lo,hi=_setup(result)
    plans=_plans(result)
    finish=max(s["maxFinish"] for _,s,_ in plans)
    times=[min(i*step,finish) for i in range(math.ceil(finish/step)+1)]
    fig,axes=plt.subplots(1,2,figsize=(10,5.9),dpi=dpi)
    fig.subplots_adjust(left=.07,right=.97,bottom=.15,top=.81,wspace=.22)
    clock=fig.suptitle("",fontsize=16,fontweight="bold",color=INK)
    handles=[Line2D([],[],marker="o",ls="",color=c,label=l)
             for c,l in [(PENDING,"Pending"),("#059669","On time"),(LATE,"Late"),(INK,"Vehicle / depot")]]
    fig.legend(handles=handles,loc="lower center",ncol=4,frameon=False,bbox_to_anchor=(.5,.015))
    frames=[]
    try:
        for t in times:
            clock.set_text(f"RouteLab | Delivery replay\nT + {t:.0f} min")
            for ax,(routes,stats,title) in zip(axes,plans):
                ax.clear()
                _map(ax,lo,hi,title)
                served=late=0
                km=0.
                for i,(r,rs) in enumerate(zip(routes,stats["routes"])):
                    c=COLORS[i%len(COLORS)]
                    if not r:
                        continue
                    ax.plot(*xy[[0,*r,0]].T,c=PENDING,lw=1,alpha=.7)
                    traveled,distance=route_progress(xy,r,rs,t)
                    km+=distance
                    ax.plot(*traveled.T,c=c,lw=1.9)
                    for s in rs["stops"]:
                        done=t>=s["start"]
                        is_late=s["late"]>1e-8
                        served+=done
                        late+=done and is_late
                        color=(LATE if is_late else "#059669") if done else PENDING
                        ax.scatter(*xy[s["id"]],c=color,s=28,edgecolor="white",linewidth=.65,zorder=3)
                    ax.scatter(*traveled[-1],c=c,s=62,edgecolor=INK,linewidth=1,zorder=5)
                ax.scatter(*xy[0],marker="s",s=48,c=INK,zorder=4)
                rate=f"{100*(served-late)/served:.0f}%" if served else "--"
                ax.set_title(f"{title}\n{km:.1f} km | {served}/{len(p['customers'])} started\n{late} late | {rate} on time")
            fig.canvas.draw()
            frames.append(Image.fromarray(np.asarray(fig.canvas.buffer_rgba()).copy()).convert("RGB"))
        durations=[170]*len(frames)
        durations[0]=900
        durations[-1]=2600
        frames[0].save(path,save_all=True,append_images=frames[1:],duration=durations,loop=0,optimize=True)
    finally:
        plt.close(fig)
        for f in frames:
            f.close()
