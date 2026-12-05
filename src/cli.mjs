import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {generate,run,compact} from "./core.mjs";
import {comparisonSvg,scheduleCsv} from "./visualize.mjs";
import {animationGif} from "./animate.mjs";

const args=process.argv.slice(2);
const value=(flag,fallback)=>{const i=args.indexOf(flag);if(i<0)return fallback;if(i+1===args.length||args[i+1].startsWith("--"))throw Error("Missing value for "+flag);return args[i+1];};
const known=new Set(["--customers","--seed","--input","--out","--passes"]);
try {
  if(args.includes("--help")) {console.log("node src/cli.mjs [--customers 48] [--seed 42] [--input instance.json] [--out output] [--passes 60]");process.exit(0);}
  for(let i=0;i<args.length;i+=2)if(!known.has(args[i]))throw Error("Unknown option "+args[i]);
  const input=value("--input",null);
  const p=input?JSON.parse(readFileSync(input,"utf8")):generate(Number(value("--customers",48)),Number(value("--seed",42)));
  const out=value("--out","output"), result=run(p,Number(value("--passes",60)));
  mkdirSync(out,{recursive:true});
  const metrics=Object.fromEntries(Object.entries(result.metrics).map(([k,v])=>[k,compact(v)]));
  for(const [file,content] of Object.entries({"instance.json":JSON.stringify(p,null,2)+"\n","metrics.json":JSON.stringify(metrics,null,2)+"\n","solution.json":JSON.stringify({baseline:result.initial,distanceOnly:result.distance,optimized:result.balanced},null,2)+"\n","comparison.svg":comparisonSvg(result),"delivery-replay.gif":animationGif(p,result.initial,result.balanced.routes),"schedule.csv":scheduleCsv(result)}))writeFileSync(join(out,file),content);
  console.table(metrics);
} catch(error){console.error(error.message);process.exitCode=1;}
