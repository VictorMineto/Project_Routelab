function rng(seed) {
  let s=seed>>>0;
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
}

function generate(n=48,seed=42) {
  if(!Number.isInteger(n)||n<4||n>150||!Number.isInteger(seed)) throw Error("Expected 4–150 customers and an integer seed");
  const random=rng(seed), round=x=>Math.round(x*100)/100;
  const centers=[[3,3],[3,12],[12,3],[12,12],[8,8]];
  const customers=Array.from({length:n},(_,i)=>{
    const [cx,cy]=centers[Math.floor(random()*centers.length)];
    const x=round(cx+(random()-.5)*5), y=round(cy+(random()-.5)*5);
    const ready=Math.floor(random()*5)*45;
    return {id:i+1,x,y,demand:1+Math.floor(random()*4),ready,due:ready+55+Math.floor(random()*55),service:4+Math.floor(random()*5)};
  });
  return {name:`Synthetic urban day — ${n} stops / seed ${seed}`,depot:{id:0,x:7.5,y:7.5},customers,
    vehicles:Math.ceil(n/10),capacity:35,shift:480,speed:30};
}

function validate(p) {
  if(!p||!Array.isArray(p.customers)||!p.customers.length||!p.depot) throw Error("Invalid instance");
  for(const k of ["vehicles","capacity","shift","speed"]) if(!Number.isFinite(p[k])||p[k]<=0) throw Error("Invalid "+k);
  if(!Number.isInteger(p.vehicles)||p.depot.id!==0) throw Error("Invalid fleet or depot id");
  if(!Number.isFinite(p.depot.x)||!Number.isFinite(p.depot.y)) throw Error("Invalid depot coordinates");
  p.customers.forEach((c,i)=>{
    if(c.id!==i+1||!["x","y","demand","ready","due","service"].every(k=>Number.isFinite(c[k]))||
      c.demand<=0||c.demand>p.capacity||c.ready<0||c.due<c.ready||c.due>p.shift||c.service<0) throw Error("Invalid customer "+(i+1));
  });
  if(p.customers.reduce((s,c)=>s+c.demand,0)>p.vehicles*p.capacity) throw Error("Insufficient fleet capacity");
}

function model(p) {
  validate(p);
  const nodes=[p.depot,...p.customers];
  const d=nodes.map(a=>nodes.map(b=>Math.hypot(a.x-b.x,a.y-b.y)));
  return {p,nodes,d};
}

function routeStats(m,route,details=false) {
  const {p,nodes,d}=m;
  let km=0,clock=0,load=0,late=0,lateStops=0,wait=0,prev=0;
  const stops=[];
  for(const id of route){
    const c=nodes[id], leg=d[prev][id];
    km+=leg; const arrival=clock+60*leg/p.speed;
    const start=Math.max(arrival,c.ready), delay=Math.max(0,start-c.due);
    load+=c.demand; wait+=start-arrival; late+=delay; lateStops+=Number(delay>1e-8);
    clock=start+c.service;
    if(details) stops.push({id,arrival,start,departure:clock,late:delay,load});
    prev=id;
  }
  km+=d[prev][0]; clock+=60*d[prev][0]/p.speed;
  return {km,finish:clock,load,late,lateStops,wait,feasible:load<=p.capacity+1e-8&&clock<=p.shift+1e-8,stops};
}

function summarize(m,routes) {
  if(routes.length!==m.p.vehicles) throw Error("Incorrect fleet size");
  const ids=routes.flat().sort((a,b)=>a-b);
  if(ids.length!==m.p.customers.length||ids.some((id,i)=>id!==i+1)) throw Error("Missing or duplicate customers");
  const stats=routes.map(r=>routeStats(m,r,true));
  if(stats.some(s=>!s.feasible)) throw Error("Capacity or shift violation");
  const total=k=>stats.reduce((v,s)=>v+s[k],0);
  return {km:total("km"),lateMinutes:total("late"),lateStops:total("lateStops"),onTime:1-total("lateStops")/ids.length,
    waiting:total("wait"),vehiclesUsed:routes.filter(r=>r.length).length,maxFinish:Math.max(...stats.map(s=>s.finish)),routes:stats};
}

function score(s,w) {return s.feasible?s.km+w.minutes*s.late+w.stops*s.lateStops:Infinity;}

function baseline(m) {
  const routes=Array.from({length:m.p.vehicles},()=>[]);
  const remaining=new Set(m.p.customers.map(c=>c.id));
  while(remaining.size){
    let progress=false;
    for(const r of routes){
      const last=r.length?r[r.length-1]:0;
      const candidates=[...remaining].sort((a,b)=>m.d[last][a]-m.d[last][b]||a-b);
      const next=candidates.find(id=>routeStats(m,[...r,id]).feasible);
      if(next!==undefined){r.push(next);remaining.delete(next);progress=true;}
    }
    if(!progress) throw Error("Baseline could not construct a feasible plan; increase capacity/shift or use another constructor");
  }
  summarize(m,routes);return routes;
}

function optimize(m,initial,w={minutes:.6,stops:5},maxPasses=60) {
  if(!Number.isFinite(w.minutes)||!Number.isFinite(w.stops)||w.minutes<0||w.stops<0||!Number.isInteger(maxPasses)||maxPasses<0) throw Error("Invalid search options");
  summarize(m,initial);
  let routes=initial.map(r=>r.slice()), passes=0, evaluated=0, converged=false;
  const history=[];
  for(;passes<maxPasses;passes++){
    const cache=new Map();
    const cost=r=>{const key=r.join(",");if(!cache.has(key))cache.set(key,score(routeStats(m,r),w));return cache.get(key);};
    const old=routes.map(cost); let best=null,delta=-1e-8;
    const consider=(a,ra,b=-1,rb=null)=>{
      evaluated++;const change=cost(ra)-old[a]+(b<0?0:cost(rb)-old[b]);
      if(change<delta){delta=change;best={a,ra,b,rb};}
    };
    for(let a=0;a<routes.length;a++){
      const r=routes[a];
      for(let i=0;i<r.length;i++){
        for(let j=i+1;j<r.length;j++){
          consider(a,[...r.slice(0,i),...r.slice(i,j+1).reverse(),...r.slice(j+1)]);
        }
        const rest=r.filter((_,k)=>k!==i);
        for(let j=0;j<=rest.length;j++) if(j!==i) consider(a,[...rest.slice(0,j),r[i],...rest.slice(j)]);
        for(let b=0;b<routes.length;b++) if(b!==a){
          const q=routes[b];
          for(let j=0;j<=q.length;j++) consider(a,rest,b,[...q.slice(0,j),r[i],...q.slice(j)]);
          if(b>a) for(let j=0;j<q.length;j++){
            const ra=r.slice(),rb=q.slice();ra[i]=q[j];rb[j]=r[i];consider(a,ra,b,rb);
          }
        }
      }
    }
    if(!best){converged=true;break;}
    routes[best.a]=best.ra;if(best.b>=0)routes[best.b]=best.rb;
    history.push(routes.reduce((s,r)=>s+cost(r),0));
  }
  summarize(m,routes);return {routes,passes,evaluated,converged,history};
}

function run(p,maxPasses=60) {
  const m=model(p), initial=baseline(m);
  const distance=optimize(m,initial,{minutes:0,stops:0},maxPasses);
  const balanced=optimize(m,initial,{minutes:.6,stops:5},maxPasses);
  return {p,initial,distance,balanced,metrics:{baseline:summarize(m,initial),distance:summarize(m,distance.routes),optimized:summarize(m,balanced.routes)}};
}

function compact(s){return {km:+s.km.toFixed(2),onTimePct:+(100*s.onTime).toFixed(2),lateMinutes:+s.lateMinutes.toFixed(2),lateStops:s.lateStops,waiting:+s.waiting.toFixed(2),vehiclesUsed:s.vehiclesUsed,maxFinish:+s.maxFinish.toFixed(2)};}

export {generate,validate,model,routeStats,summarize,score,baseline,optimize,run,compact};
