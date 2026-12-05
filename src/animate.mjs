function animationGif(p, baseline, optimized) {
  // GIF89a, indexed pixels, fixed-width LZW with periodic dictionary resets.
  const W=720,H=410, palette=["#eaf0f7","#ffffff","#17283c","#64748b","#d8e0ea","#2563eb","#db2777","#059669","#d97706","#7c3aed","#0891b2","#b91c1c","#4d7c0f","#f0f4f8","#bec9d7","#a52222"];
  const colors=[5,6,7,8,9,10,11,12], bytes=[], word=n=>bytes.push(n&255,n>>8&255), ascii=s=>{for(const c of s)bytes.push(c.charCodeAt(0))};
  const font={A:"01110/10001/10001/11111/10001/10001/10001",B:"11110/10001/10001/11110/10001/10001/11110",C:"01111/10000/10000/10000/10000/10000/01111",D:"11110/10001/10001/10001/10001/10001/11110",E:"11111/10000/10000/11110/10000/10000/11111",F:"11111/10000/10000/11110/10000/10000/10000",G:"01111/10000/10000/10111/10001/10001/01111",H:"10001/10001/10001/11111/10001/10001/10001",I:"111/010/010/010/010/010/111",J:"00111/00010/00010/00010/10010/10010/01100",K:"10001/10010/10100/11000/10100/10010/10001",L:"10000/10000/10000/10000/10000/10000/11111",M:"10001/11011/10101/10101/10001/10001/10001",N:"10001/11001/10101/10011/10001/10001/10001",O:"01110/10001/10001/10001/10001/10001/01110",P:"11110/10001/10001/11110/10000/10000/10000",Q:"01110/10001/10001/10001/10101/10010/01101",R:"11110/10001/10001/11110/10100/10010/10001",S:"01111/10000/10000/01110/00001/00001/11110",T:"11111/00100/00100/00100/00100/00100/00100",U:"10001/10001/10001/10001/10001/10001/01110",V:"10001/10001/10001/10001/10001/01010/00100",W:"10001/10001/10001/10101/10101/11011/10001",X:"10001/10001/01010/00100/01010/10001/10001",Y:"10001/10001/01010/00100/00100/00100/00100",Z:"11111/00001/00010/00100/01000/10000/11111",0:"01110/10001/10011/10101/11001/10001/01110",1:"010/110/010/010/010/010/111",2:"01110/10001/00001/00010/00100/01000/11111",3:"11110/00001/00001/01110/00001/00001/11110",4:"00010/00110/01010/10010/11111/00010/00010",5:"11111/10000/10000/11110/00001/00001/11110",6:"01110/10000/10000/11110/10001/10001/01110",7:"11111/00001/00010/00100/01000/01000/01000",8:"01110/10001/10001/01110/10001/10001/01110",9:"01110/10001/10001/01111/00001/00001/01110",".":"0/0/0/0/0/1/1",":":"0/1/1/0/1/1/0","/":"00001/00001/00010/00100/01000/10000/10000","-":"000/000/000/111/000/000/000","%":"11001/11010/00100/01000/10110/00110/00000"};
  const glyph=Object.fromEntries(Object.entries(font).map(([k,v])=>[k,v.split("/")]));
  const nodes=[p.depot,...p.customers], lo=Math.min(...nodes.flatMap(n=>[n.x,n.y]))-.8, hi=Math.max(...nodes.flatMap(n=>[n.x,n.y]))+.8;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const plan=routes=>routes.map((r,i)=>{
    let prev=p.depot, t=0, km=0, legs=[], stops=[];
    for(const id of r){const dest=nodes[id], d=dist(prev,dest), arrival=t+d*60/p.speed,start=Math.max(arrival,dest.ready),departure=start+dest.service;legs.push({a:prev,b:dest,from:t,to:arrival});stops.push({dest,start,departure,late:start>dest.due+1e-8});km+=d;prev=dest;t=departure;}
    const d=dist(prev,p.depot);legs.push({a:prev,b:p.depot,from:t,to:t+d*60/p.speed});return {legs,stops,km:km+d,finish:t+d*60/p.speed,color:colors[i%colors.length]};
  });
  const plans=[plan(baseline),plan(optimized)], finish=Math.max(...plans.flatMap(a=>a.map(r=>r.finish))), total=p.customers.length;
  const times=Array.from({length:Math.ceil(finish/10)+1},(_,i)=>Math.min(i*10,finish));
  ascii("GIF89a");word(W);word(H);bytes.push(0xf6,0,0);
  for(let i=0;i<128;i++){const c=palette[i]||"#000000";bytes.push(parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16))}
  bytes.push(0x21,0xff,11);ascii("NETSCAPE2.0");bytes.push(3,1,0,0,0);
  const pixels=new Uint8Array(W*H);
  const dot=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<W&&y>=0&&y<H)pixels[y*W+x]=c};
  const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dot(i,j,c)};
  const circle=(x,y,r,c)=>{for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r)dot(x+i,y+j,c)};
  const line=(a,b,c,width=1)=>{const n=Math.max(1,Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))));for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;if(width===1)dot(x,y,c);else circle(x,y,width-1,c)}};
  const label=(s,x,y,c=2,scale=1)=>{for(const ch of String(s).toUpperCase()){const g=glyph[ch];if(!g){x+=4*scale;continue}g.forEach((row,j)=>[...row].forEach((v,i)=>{if(v==="1")rect(x+i*scale,y+j*scale,scale,scale,c)}));x+=(g[0].length+1)*scale}};
  function draw(t) {
    pixels.fill(0);label("ROUTELAB / DELIVERY REPLAY",18,13,2,2);
    label(`${total} STOPS / ${p.vehicles} VEHICLES / SAME SYNTHETIC DAY`,18,35,3,1);
    label(`T + ${Math.round(t)} MIN`,577,15,2,2);
    rect(18,49,684,4,4);rect(18,49,Math.round(684*t/Math.max(finish,1)),4,5);
    plans.forEach((routes,k)=>{
      const ox=18+k*350, left=ox+44,top=90,side=252;
      rect(ox,61,334,315,1);label(k?"TIME-AWARE OPTIMIZER":"NEAREST NEIGHBOR",ox+12,72,2,2);
      const xy=n=>[left+(n.x-lo)/(hi-lo)*side,top+side-(n.y-lo)/(hi-lo)*side];
      rect(left,top,side+1,side+1,13);
      for(let i=0;i<=side;i+=42){line([left+i,top],[left+i,top+side],4);line([left,top+i],[left+side,top+i],4)}
      let served=0,late=0,km=0;
      for(const r of routes)for(const l of r.legs)line(xy(l.a),xy(l.b),14);
      for(const r of routes){let position=xy(p.depot);
        for(const l of r.legs){const a=xy(l.a),b=xy(l.b),f=t>=l.to?1:t<=l.from?0:(t-l.from)/(l.to-l.from);
          if(f>0){const end=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];line(a,end,r.color,2);position=end;km+=dist(l.a,l.b)*f;}
          if(t<l.to)break;
        }
        for(const s of r.stops){const [x,y]=xy(s.dest);circle(x,y,4,1);circle(x,y,3,t>=s.start?(s.late?15:r.color):14);if(t>=s.start){served++;late+=Number(s.late)}}
        const [x,y]=position;circle(x,y,5,1);circle(x,y,4,r.color);circle(x,y,1,2);
      }
      const [dx,dy]=xy(p.depot);rect(Math.round(dx)-4,Math.round(dy)-4,9,9,2);
      label(`${km.toFixed(1)} KM`,ox+12,350,2,2);
      label(`${served}/${total} STARTED`,ox+132,350,2,1);label(`${late} LATE`,ox+132,364,late?15:7,1);
      const ontime=served?Math.round((served-late)*100/served):0;
      label(served?`${ontime}% ON TIME`:"-- ON TIME",ox+235,350,2,1);
    });
    circle(23,389,4,14);label("PENDING",31,386,3);circle(103,389,4,7);label("ON TIME",111,386,3);circle(188,389,4,15);label("LATE",196,386,3);circle(251,389,5,5);circle(251,389,1,2);label("VEHICLE",260,386,3);rect(333,385,8,8,2);label("DEPOT",346,386,3);label("PLANAR DISTANCES / NOT A ROAD MAP",460,386,3);
  }
  function frame(delay){
    bytes.push(0x21,0xf9,4,4);word(delay);bytes.push(0,0,0x2c);word(0);word(0);word(W);word(H);bytes.push(0,7);
    // 7-bit literal alphabet -> 8-bit codes. Clear before the dictionary can reach 256.
    const encoded=[128];let dict=new Map(),next=130,prefix=pixels[0];
    for(let i=1;i<pixels.length;i++){const c=pixels[i],key=prefix*128+c,match=dict.get(key);if(match!==undefined){prefix=match;continue}
      encoded.push(prefix);if(next>=250){encoded.push(128);dict=new Map();next=130}else dict.set(key,next++);prefix=c;}
    encoded.push(prefix,129);for(let i=0;i<encoded.length;i+=255){const chunk=encoded.slice(i,i+255);bytes.push(chunk.length,...chunk)}bytes.push(0);
  }
  for(let i=0;i<times.length;i++){draw(times[i]);frame(i===times.length-1?260:i===0?90:17)}
  bytes.push(0x3b);
  return Uint8Array.from(bytes);
}

export { animationGif };
