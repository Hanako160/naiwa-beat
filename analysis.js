// Local onset analysis. Detect transients in bass and treble, no random timing.
onmessage=({data:{data,rate}})=>{
 const hop=Math.round(rate*.01),flux=[],energy=[],peaks=[];
 let low=0,prev=0,bass=0,high=0,max=0;
 for(let i=0;i+hop<data.length;i+=hop){
  let a=0,b=0;
  for(let j=i;j<i+hop;j++){
   low+=(data[j]-low)*Math.min(.2,1000/rate);
   a+=low*low;b+=(data[j]-prev)**2;prev=data[j]
  }
  a=Math.sqrt(a/hop);b=Math.sqrt(b/hop);
  flux.push(Math.max(0,a-bass)+1.7*Math.max(0,b-high));
  energy.push(a+b);max=Math.max(max,a+b);
  bass=.35*bass+.65*a;high=.35*high+.65*b
 }
 for(let i=3;i<flux.length-12;i++){
  const area=flux.slice(Math.max(0,i-21),i+22);
  const mean=area.reduce((a,b)=>a+b,0)/area.length;
  if(energy[i]>.028*max&&flux[i]>1.45*mean&&flux[i]===Math.max(...flux.slice(i-3,i+4)))
   peaks.push({t:Math.round(i*hop*1000/rate),f:flux[i]/(mean+.003)})
 }
 if(peaks.length<4)return postMessage({error:'未检测到足够的节奏，请换一首音乐'});
 let beat=500,top=0;
 for(let d=32;d<=87;d++){
  let c=0;for(let i=d;i<flux.length;i++)c+=flux[i]*flux[i-d];
  if(c>top){beat=d*hop*1000/rate;top=c}
 }
 const charts=[0,1,2].map(k=>{
  const notes=[],until=[-500,-500,-500,-500],order=[0,2,1,3,1,2,0,3];
  const gap=[Math.max(300,beat*.72),Math.max(175,beat*.38),116][k];
  let step=0;
  const picked=[];
  for(const p of peaks){
   const last=picked.at(-1);
   if(!last||p.t-last.t>=gap)picked.push(p);
   else if(p.f>last.f*1.15)picked[picked.length-1]=p
  }
  for(let j=0;j<picked.length;j++){
   const {t,f}=picked[j],lanes=[0,1,2,3].filter(l=>until[l]+155<=t);
   if(until.some(u=>u>=t)&&until.filter(u=>u>=t).length>=2)continue;
   const next=picked[j+1]?.t;
   const hold=k&&next-t>=340&&f>2.8&&energy[Math.floor((t+140)/10)]>.07*max?next:0;
   const count=k&&f>(k===2?3.2:4.2)&&!hold&&!until.some(u=>u>=t)?2:1;
   for(let n=0;n<count&&lanes.length;n++){
    const desired=order[step++%8],l=lanes.includes(desired)?desired:lanes.sort((a,b)=>until[a]-until[b])[0];
    lanes.splice(lanes.indexOf(l),1);notes.push([t,l,hold]);until[l]=hold||t
   }
  }
  return notes
 });
 postMessage({beat,charts,energy:energy.filter((_,i)=>i%100===0).map(n=>n/max)})
}