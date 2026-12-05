"""Command-line entry point for experiments, plots and benchmark."""
import argparse
import json
from pathlib import Path
from .core import compact, generate, run
from .benchmark import save_benchmark


def save_demo(p,out,max_passes=60,animate=True):
    from .visualize import comparison_svg,schedule_csv,animation_gif
    out=Path(out)
    out.mkdir(parents=True,exist_ok=True)
    r=run(p,max_passes)
    metrics={k:compact(v) for k,v in r["metrics"].items()}
    solution=dict(baseline=r["initial"],distanceOnly=r["distance"],optimized=r["balanced"])
    for name,obj in [("instance",p),("metrics",metrics),("solution",solution)]:
        (out/f"{name}.json").write_text(json.dumps(obj,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    schedule_csv(r,out/"schedule.csv")
    comparison_svg(r,out/"comparison.svg")
    if animate:
        animation_gif(r,out/"delivery-replay.gif")
    return metrics


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="command",required=True)
    demo=sub.add_parser("demo",help="Optimize one day and export plots")
    demo.add_argument("--customers",type=int,default=48)
    demo.add_argument("--seed",type=int,default=42)
    demo.add_argument("--input",type=Path)
    demo.add_argument("--out",type=Path,default=Path("output"))
    demo.add_argument("--passes",type=int,default=60)
    demo.add_argument("--no-animation",action="store_true")
    bench=sub.add_parser("benchmark",help="Run five reference scenarios")
    bench.add_argument("--out",type=Path,default=Path("output"))
    bench.add_argument("--passes",type=int,default=60)
    args=parser.parse_args()
    try:
        if args.command=="demo":
            p=json.loads(args.input.read_text(encoding="utf-8")) if args.input else generate(args.customers,args.seed)
            result=save_demo(p,args.out,args.passes,not args.no_animation)
        else:
            result=save_benchmark(args.out,args.passes)
        print(json.dumps(result,indent=2))
    except (ValueError,OSError) as exc:
        parser.exit(1,f"Error: {exc}\n")


if __name__=="__main__":
    main()
