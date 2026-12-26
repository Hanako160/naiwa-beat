import {clock,play,stop,sound,unlock} from './audio.js'
const field=document.querySelector('#battle'),cv=field.querySelector('canvas'),ctx=cv.getContext('2d'),pet=document.querySelector('#dancer');
const keys=['KeyD','KeyF','KeyJ','KeyK'],ranks=['PERFECT','GREAT','GOOD','MISS'],colors=['#ffe485','#85ffe0','#c4acff','#ff95bb'];
let round,frame,width,height,left,lane,line;
const pointer=new Map(),held=new Set();
export const current=()=>round;
function size(){
 const dpr=Math.min(2,devicePixelRatio||1);
 width=cv.clientWidth;height=cv.clientHeight;cv.width=width*dpr;cv.height=height*dpr;
 ctx.setTransform(dpr,0,0,dpr,0,0);lane=width<=760?width/4:Math.min(width*.10,height*.222);left=width/2-lane*2;line=width<=760?height-Math.min(124,Math.max(78,height*.15)):height*591/720
}
window.addEventListener('resize',()=>{if(round)size()});
if('ResizeObserver' in window)new ResizeObserver(()=>{if(round)size()}).observe(cv);
function time(){return (clock()-round.origin)*1000-round.opts.delay}
export function start(game){
 quit();document.activeElement?.blur();document.documentElement.classList.add('performing');field.hidden=false;document.querySelector('#app').hidden=true;size();unlock();
 const {song,chart,level,buffer,opts,blind}=game;
 const notes=chart.charts[level].map(([at,l,end])=>({at,l,end}));
 const sleeve=new Image();if(!blind)sleeve.src=song.local?'media/icon.webp':'media/'+song.file+'-s.webp';
 const bg=new Image();bg.src='media/'+(song.genres.includes('神秘小曲')?'mystery_stage':'stage')+'.webp';
 round={...game,bg,sleeve,notes,counts:[0,0,0,0],combo:0,max:0,points:0,judge:null,hits:[null,null,null,null],queues:keys.map((_,l)=>notes.filter(n=>n.l===l)),holds:[null,null,null,null],origin:play(buffer,opts.volume,2.4)};
 pet.innerHTML=game.figure;pet.style.setProperty('--beat',song.beat+'ms');
 loop()
}
export function quit(){
 cancelAnimationFrame(frame);stop();held.clear();pointer.clear();round=null;field.hidden=true;document.documentElement.classList.remove('performing');document.querySelector('#app').hidden=false
}
export function pause(){
 const r=round;if(!r||r.paused)return;
 r.offset=clock()-r.origin;r.paused=true;stop();cancelAnimationFrame(frame);held.clear();pointer.clear();r.onPause()
}
export function resume(){
 const r=round;if(!r?.paused)return;
 unlock();r.origin=play(r.buffer,r.opts.volume,Math.max(0,-r.offset),Math.max(0,r.offset));
 r.grace=time()+180;r.paused=false;loop()
}
function mark(n,rank,t){
 const r=round;if(n.done)return;
 n.done=true;r.counts[rank]++;r.points+=r.cfg.weights[rank];
 r.combo=rank===3?0:r.combo+1;r.max=Math.max(r.max,r.combo);
 r.judge={rank,t};r.hits[n.l]=r.judge;
 if(rank!==3)sound(n.end?'0_tail':['0_perfect','0_great','0_good'][rank],r.opts.hits)
}
function tick(t){
 const r=round;
 for(let l=0;l<4;l++){
  const q=r.queues[l],n=r.holds[l];
  if(n&&(t>=n.end||(!held.has(l)&&t>r.grace))){
   mark(n,held.has(l)||t<=r.grace?n.rank:3,t);r.holds[l]=null
  }
  while(q.length&&q[0].at<t-r.cfg.windows[2])mark(q.shift(),3,t)
 }
}
function hit(l,down){
 const r=round;if(!r||r.paused||l<0||l>3)return;
 const t=time();tick(t);
 if(!down){
  held.delete(l);const n=r.holds[l];
  if(n){mark(n,n.end-t>r.cfg.windows[1]?3:n.rank,t);r.holds[l]=null}
  return
 }
 if(held.has(l))return;held.add(l);
 if(r.holds[l])return;
 const n=r.queues[l][0],rank=n?r.cfg.windows.findIndex(w=>Math.abs(t-n.at)<=w):-1;
 if(rank<0){sound('0_tap',r.opts.hits);return}
 r.queues[l].shift();
 if(n.end){r.holds[l]=n;n.rank=rank;sound('0_perfect',r.opts.hits);r.hits[l]={rank,t}}
 else mark(n,rank,t)
}
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
 if(!round||round.paused)return;
 if(e.code==='Escape')return pause();
 const i=keys.indexOf(e.code);if(i<0)return;
 e.preventDefault();if(!e.repeat)hit(i,type==='keydown')
});
cv.onpointerdown=e=>{
 if(!round||round.paused)return;
 e.preventDefault();const i=Math.floor((e.clientX-cv.getBoundingClientRect().x-left)/lane);
 cv.setPointerCapture(e.pointerId);pointer.set(e.pointerId,i);hit(i,true)
};
cv.onpointercancel=cv.onlostpointercapture=cv.onpointerup=e=>{
 if(!pointer.has(e.pointerId))return;
 const l=pointer.get(e.pointerId);pointer.delete(e.pointerId);
 if(![...pointer.values()].includes(l))hit(l,false)
};
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function box(x,y,w,h,c,r=0){
 ctx.fillStyle=c;ctx.beginPath();if(r&&ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);ctx.fill()
}
function txt(s,x,y,n,c='#fff'){
 ctx.fillStyle=c;ctx.textAlign='center';ctx.font='bold '+n+'px system-ui,sans-serif';ctx.fillText(s,x,y)
}
function loop(){
 const r=round;if(!r||r.paused)return;
 const t=time(),{song,opts}=r;tick(t);
 const score=Math.round(r.points*1e6/r.notes.length),mid=width/2;
 if(t>Math.max(r.buffer.duration*1000-opts.delay,r.notes.at(-1).at+160)){
  const result={score,accuracy:Math.round(score/100)/100,best:r.max,badge:r.counts[3]?'':r.counts[0]===r.notes.length?'AP':'FC',
   grade:Object.keys(r.cfg.grades).find(k=>score>=r.cfg.grades[k]),counts:r.counts};
  quit();if(result.badge)sound('fc',opts.hits*.35);r.onFinish(result);return
 }
 const beat=(t-song.phase)/song.beat,pulse=1-(beat%1+1)%1;
 const energy=Number(r.chart.energy?.[Math.floor(t/1000)])||.35;
 const accent=r.blind?'#d7b6ff':song.color;
 if(r.bg.naturalWidth)ctx.drawImage(r.bg,0,0,width,height);
 box(0,0,width,height,'rgba(11,9,36,'+Math.max(.18,.92-opts.brightness/130-pulse*.11)+')');
 const hue=ctx.createRadialGradient(mid,height*.55,0,mid,height*.55,width*.64);hue.addColorStop(0,accent);hue.addColorStop(1,'transparent');
 ctx.globalAlpha=.15+pulse*Math.min(.5,energy);box(0,0,width,height,hue);ctx.globalAlpha=1;
 box(left,0,lane*4,height,'#100f26e9');
 for(let l=0;l<4;l++){
  const x=left+l*lane,c=l===1||l===2?'#b5b1ff':'#82ffdd';
  box(x,0,1,height,'#ffffff29');
  if(held.has(l)){let a=ctx.createLinearGradient(0,line,0,line-height*.45);a.addColorStop(0,c+'85');a.addColorStop(1,'transparent');box(x,line-height*.45,lane,height*.45,a)}
  box(x+5,line+(height-line)*.15,lane-10,(height-line)*.63,held.has(l)?c:'#292747',12);
  txt(keys[l][3],x+lane/2,line+(height-line)*.53,21,held.has(l)?'#15122c':c);
  let h=r.hits[l];if(h&&t-h.t<260&&h.rank<3){
   const u=(t-h.t)/260;ctx.globalAlpha=1-u;ctx.strokeStyle=colors[h.rank];ctx.lineWidth=3;
   ctx.beginPath();ctx.arc(x+lane/2,line,u*lane*.61,0,Math.PI*2);ctx.stroke();
   for(let j=0;j<10;j++)box(x+lane/2+u*lane*.5*Math.sin(j*7),line-u*lane*(.5+Math.cos(j)*.48),5,5,colors[h.rank],2);
   ctx.globalAlpha=1
  }
 }
 ctx.shadowColor=accent;ctx.shadowBlur=15;box(left,line-2,lane*4,4,'#fff');ctx.shadowBlur=0;
 const top=width<=760?Math.min(98,height*.20):0;
 ctx.save();ctx.beginPath();ctx.rect(left,top,lane*4,line-top+10);ctx.clip();
 for(const n of r.notes){
  if(n.at>t+opts.speed+120)break;if(n.done)continue;
  const x=left+n.l*lane+6,w=lane-12,y=Math.min(line,line-(n.at-t)*(line-top)/opts.speed);
  const c=n.l===1||n.l===2?'#c4b5ff':'#85ffdd';
  if(n.end){
   const tail=line-(n.end-t)*(line-top)/opts.speed;
   box(x+4,tail,w-8,Math.max(0,y-tail),c+'77',10);
   box(x,tail,w,9,c,5)
  }
  box(x,y-9,w,18,c,8);box(x+6,y-7,w-12,4,'#ffffffc9',2)
 }
 ctx.restore();
 const pose=pet.firstChild;
 if(pose){
  const miss=r.judge?.rank===3&&t-r.judge.t<350;
  pose.style.backgroundPosition=miss?'0 100%':(r.combo>=30||opts.style===3?((Math.floor(beat)%3+3)%3)*50:0)+'% '+(opts.style===3?'100%':'0%');
  pose.classList.toggle('shades',opts.style===1||r.combo>=50)
 }
 if(t<0)txt(Math.ceil(-t/800),mid,height*.42,68,'#ffe389');
 else if(r.judge&&t-r.judge.t<530){
  const j=r.judge,amp=Math.max(0,1-(t-j.t)/160);
  txt(ranks[j.rank],mid,line-85,24+amp*6,colors[j.rank]);
  if(r.combo)txt(r.combo,mid,line-120,32+amp*10)
 }
 box(0,0,width* Math.max(0,t/song.length),4,accent);
 const digits=String(score).padStart(7,'0');
 if(width>760){
  ctx.save();ctx.scale(width/1280,height/720);
  const panel='#191638df';
  box(24,31,336,110,panel,20);box(24,162,336,188,panel,20);
  if(r.sleeve.naturalWidth)ctx.drawImage(r.sleeve,42,51,70,70);else txt('?',77,98,36,accent);
  ctx.textAlign='left';ctx.font='bold 22px system-ui';ctx.fillStyle='#fff';
  ctx.fillText(r.blind?'神秘盲盒':song.title,128,79,213);
  ctx.font='bold 16px system-ui';ctx.fillStyle='#ffe387';ctx.fillText(['简单','普通','困难'][r.level]+(r.blind?'':'  /  '+song.genres[0]),128,113,212);
  txt('S C O R E',88,199,17,'#85ffdd');txt(digits,147,262,46);
  txt('准确率',78,317,18,'#bdbce5');const judged=r.counts.reduce((x,y)=>x+y,0);
  txt((judged?100*r.points/judged:100).toFixed(2)+'%',275,317,21,'#ffe387');
  box(978,140,220,137,panel,18);txt(r.combo,1088,212,56,'#ffe387');txt('C O M B O',1088,251,17);
  box(52,607,282,6,'#66658c',3);box(52,607,282*Math.max(0,t/song.length),6,accent,3);
  ctx.restore()
 }else txt(digits,65,Math.min(47,height*.105),22);
 frame=requestAnimationFrame(loop)
}