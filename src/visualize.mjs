function escapeXml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}

function svgPanel(p,routes,stats,title) {
  const colors=["#2563eb","#db2777","#059669","#d97706","#7c3aed","#0891b2","#b91c1c","#4d7c0f"];
  const W=530,H=500, left=45,top=55,side=420;
  const all=[p.depot,...p.customers], lo=Math.min(...all.flatMap(c=>[c.x,c.y]))-1, hi=Math.max(...all.flatMap(c=>[c.x,c.y]))+1;
  const x=v=>left+(v-lo)/(hi-lo)*side,y=v=>top+side-(v-lo)/(hi-lo)*side;
  const f=v=>v.toFixed(1), pt=c=>`${f(x(c.x))},${f(y(c.y))}`;
  let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(title)}"><rect width="${W}" height="${H}" rx="15" fill="#ffffff"/><text x="24" y="29" font-family="system-ui,sans-serif" font-size="19" font-weight="700" fill="#17283c">${escapeXml(title)}</text><rect x="${left}" y="${top}" width="${side}" height="${side}" fill="#f3f6fa" stroke="#d8e0ea" rx="8"/>`;
  for(let i=Math.ceil(lo);i<=hi;i+=2){
    out+=`<path d="M${f(x(i))} ${top}V${top+side} M${left} ${f(y(i))}H${left+side}" stroke="#dce4ef" stroke-width="1"/><text x="${f(x(i))}" y="490" text-anchor="middle" font-family="system-ui" font-size="10" fill="#64748b">${i}</text><text x="38" y="${f(y(i)+3)}" text-anchor="end" font-family="system-ui" font-size="10" fill="#64748b">${i}</text>`;
  }
  const nodes=[p.depot,...p.customers];
  routes.forEach((r,i)=>{
    if(!r.length)return;const color=colors[i%colors.length];
    out+=`<polyline points="${[0,...r,0].map(id=>pt(nodes[id])).join(" ")}" fill="none" stroke="${color}" stroke-width="2.4" stroke-opacity=".8" stroke-linejoin="round"><title>Vehicle ${i+1} · ${r.length} stops · ${stats.routes[i].km.toFixed(1)} km</title></polyline>`;
  });
  routes.forEach((r,i)=>r.forEach((id,j)=>{
    const c=nodes[id],s=stats.routes[i].stops[j],late=s.late>1e-8;
    out+=`<circle cx="${f(x(c.x))}" cy="${f(y(c.y))}" r="5.4" fill="${colors[i%colors.length]}" stroke="${late?"#111827":"#ffffff"}" stroke-width="${late?2.7:1.5}"><title>Stop ${id} · vehicle ${i+1} · order ${j+1} · service ${s.start.toFixed(1)} min · lateness ${s.late.toFixed(1)} min</title></circle>`;
  }));
  out+=`<rect x="${f(x(p.depot.x)-6)}" y="${f(y(p.depot.y)-6)}" width="12" height="12" fill="#111827" stroke="white" stroke-width="2"><title>Depot</title></rect></svg>`;
  return out;
}

function comparisonSvg(result){
  const {p,initial,balanced,metrics}=result,a=metrics.baseline,b=metrics.optimized;
  const left=svgPanel(p,initial,a,"01  Nearest-neighbor baseline").replace(/^<svg /,'<svg x="20" y="87" ');
  const right=svgPanel(p,balanced.routes,b,"02  Time-aware local search").replace(/^<svg /,'<svg x="570" y="87" ');
  const reduction=100*(a.km-b.km)/a.km, improvement=100*(b.onTime-a.onTime);
  const kpi=(x,s)=>`<text x="${x}" y="621" font-size="28" font-weight="700" fill="#17283c">${s.km.toFixed(1)} km</text><text x="${x+230}" y="621" font-size="28" font-weight="700" fill="#17283c">${(100*s.onTime).toFixed(1)}%</text><text x="${x}" y="643" font-size="13" fill="#64748b">Total model distance</text><text x="${x+230}" y="643" font-size="13" fill="#64748b">On-time service starts</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="735" viewBox="0 0 1120 735" role="img" aria-label="Comparison of baseline and optimized vehicle routing"><rect width="1120" height="735" rx="20" fill="#eaf0f7"/><g font-family="system-ui,sans-serif"><text x="28" y="35" font-size="26" font-weight="750" fill="#17283c">Last-mile delivery | route optimization</text><text x="28" y="61" font-size="14" fill="#475569">${p.customers.length} stops · ${p.vehicles} vehicles · identical coordinates and time windows · synthetic city</text>${left}${right}${kpi(45,a)}${kpi(595,b)}<rect x="25" y="667" width="1070" height="49" rx="9" fill="#142b44"/><text x="43" y="688" font-size="15" font-weight="650" fill="white">Distance reduction: ${reduction.toFixed(1)}%  |  On-time improvement: ${improvement.toFixed(1)} pp</text><text x="43" y="706" font-size="12" fill="#dbeafe">Black-ringed stops = late · black square = depot · colored lines = vehicles · axes in km · not a road map</text></g></svg>`;
}

function htmlDemo(result){
  const {p,initial,balanced,metrics}=result;
  const panels=[["Baseline",initial,metrics.baseline],["Optimized",balanced.routes,metrics.optimized]].map(([label,r,s])=>`<section><h2>${label}</h2><div class="map">${svgPanel(p,r,s,label)}</div><div class="kpis"><strong>${s.km.toFixed(1)} km</strong><strong>${(100*s.onTime).toFixed(1)}% on time</strong><span>${s.lateStops} late stops · ${s.lateMinutes.toFixed(1)} late minutes</span></div></section>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>RouteLab — synchronized comparison</title><style>*{box-sizing:border-box}body{margin:0;background:#eaf0f7;color:#17283c;font:16px system-ui,sans-serif}main{max-width:1180px;margin:auto;padding:28px}h1{margin-bottom:5px}p{color:#475569}header{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:20px 0}button{padding:9px 15px;border:1px solid #bdc9d8;background:white;border-radius:8px;color:#17283c;font:inherit;cursor:pointer}button:focus-visible{outline:3px solid #2563eb}article{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}section{background:white;border-radius:15px;padding:14px;min-width:0}section h2{margin:0 12px}.map svg{width:100%;height:auto;display:block;touch-action:none;cursor:grab}.kpis{display:flex;flex-wrap:wrap;justify-content:space-around;gap:12px;padding:12px}.kpis strong{font-size:23px}.kpis span{width:100%;text-align:center;color:#475569}@media(max-width:720px){article{grid-template-columns:1fr}main{padding:12px}}</style></head><body><main><h1>RouteLab | same day, better dispatch</h1><p>${p.customers.length} synthetic stops, ${p.vehicles} vehicles, ${p.capacity} units per vehicle. Drag either map to pan both; use the buttons to zoom. Hover stops for service times. Distances are planar, not road distances.</p><header><button id="plus">Zoom in</button><button id="minus">Zoom out</button><button id="reset">Reset view</button><span id="zoom" aria-live="polite">100%</span></header><article>${panels}</article><p>Black outlines indicate late service; black square marks the depot. Time windows are soft at the latest service-start time; capacity and return to depot are hard constraints.</p></main><script>const maps=[...document.querySelectorAll('.map svg')];let box=[0,0,530,500],drag=null;function render(){maps.forEach(m=>m.setAttribute('viewBox',box.join(' ')));document.getElementById('zoom').textContent=Math.round(530/box[2]*100)+'%'}function zoom(f){const w=Math.max(132.5,Math.min(795,box[2]*f)),h=w*500/530;box=[box[0]+(box[2]-w)/2,box[1]+(box[3]-h)/2,w,h];render()}document.getElementById('plus').onclick=()=>zoom(.8);document.getElementById('minus').onclick=()=>zoom(1.25);document.getElementById('reset').onclick=()=>{box=[0,0,530,500];render()};maps.forEach(m=>{m.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};m.setPointerCapture(e.pointerId)});m.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const r=m.getBoundingClientRect();box[0]-=(e.clientX-drag.x)*box[2]/r.width;box[1]-=(e.clientY-drag.y)*box[3]/r.height;drag.x=e.clientX;drag.y=e.clientY;render()});['pointerup','pointercancel','lostpointercapture'].forEach(t=>m.addEventListener(t,()=>drag=null))});</script></body></html>`;
}

function scheduleCsv(result){
  const rows=["method,vehicle,sequence,customer,arrival_min,service_start_min,departure_min,late_min,cumulative_load"];
  for(const [name,stats] of Object.entries(result.metrics))stats.routes.forEach((r,i)=>r.stops.forEach((s,j)=>rows.push([name,i+1,j+1,s.id,s.arrival.toFixed(3),s.start.toFixed(3),s.departure.toFixed(3),s.late.toFixed(3),s.load].join(","))));
  return rows.join("\n")+"\n";
}

export {comparisonSvg,htmlDemo,scheduleCsv};
