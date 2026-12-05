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

function scheduleCsv(result){
  const rows=["method,vehicle,sequence,customer,arrival_min,service_start_min,departure_min,late_min,cumulative_load"];
  for(const [name,stats] of Object.entries(result.metrics))stats.routes.forEach((r,i)=>r.stops.forEach((s,j)=>rows.push([name,i+1,j+1,s.id,s.arrival.toFixed(3),s.start.toFixed(3),s.departure.toFixed(3),s.late.toFixed(3),s.load].join(","))));
  return rows.join("\n")+"\n";
}

export {comparisonSvg,scheduleCsv};
