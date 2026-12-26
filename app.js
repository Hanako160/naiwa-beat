import * as A from './audio.js'
import * as G from './game.js'
const $=q=>document.querySelector(q),box=$('#dialog'),music=$('#list'),query=$('#query');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ico={back:'M15 5L8 12L15 19',note:'M9 17V5L21 2V15M9 17A3 2.5 0 1 1 3 17A3 2.5 0 1 1 9 17M21 15A3 2.5 0 1 1 15 15A3 2.5 0 1 1 21 15',shirt:'M8 3Q12 10 16 3L23 7L20 12L17 10V22H7V10L4 12L1 7Z',records:'M5 20V13H7V20ZM11 20V5H13V20ZM17 20V9H19V20Z',home:'M3 11L12 3L21 11V21H15V14H9V21H3Z',plus:'M12 5v14M5 12h14',mail:'M2 5H22V19H2ZM2 5L12 14L22 5',search:'M16 16L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10',gear:'M3 6H9M13 6H21M3 18H13M17 18H21M3 12H5M9 12H21M13 6A2 2 0 1 1 9 6A2 2 0 1 1 13 6M9 12A2 2 0 1 1 5 12A2 2 0 1 1 9 12M17 18A2 2 0 1 1 13 18A2 2 0 1 1 17 18',full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',award:'M18 8A6 6 0 1 1 6 8A6 6 0 1 1 18 8M8 13L6 22L12 19L18 22L16 13',play:'M6 3L21 12L6 21Z',heart:'M12 21L3 12C-3 3 8 0 12 7C16 0 27 3 21 12Z',shuffle:'M3 6H6C11 6 13 18 18 18H21M3 18H6L10 14M14 10L18 6H21M18 3L21 6L18 9M18 15L21 18L18 21'};
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+ico[n]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const genres=['全部','神秘小曲','流行','DJ','电子','说唱','摇滚','纯音乐','其他','R&B','Phonk','日系'],levels=['简单','普通','困难'],topics=['想对作者说','歌曲点播','Bug反馈','功能建议'];
const btn=(k,v,cl='')=>'<button type="button" class="'+cl+'" data-do="'+esc(k)+'">'+v+'</button>';
const ava=n=>'<div class="ava" style="background-position:'+n%3*50+'% '+(n>2?100:0)+'%"></div>';
const frog=(style=p.opts.style)=>'<div class="frog '+['','shades','gold','dj'][style]+'"></div>';
const cover=(s,small=false)=>s.local?'media/icon.webp':'media/'+s.file+(small?'-s':'')+'.webp';
const image=(s,cl='',small=false)=>'<img alt="" decoding="async" class="'+cl+'" '+(small?'data-thumb':'src')+'="'+cover(s,small)+'">';
const thumbnails=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){e.target.src=e.target.dataset.thumb;thumbnails.unobserve(e.target)}
},{rootMargin:'36px 0px'}):null;
function observeCovers(){
 thumbnails?.disconnect();
 document.querySelectorAll('img[data-thumb]').forEach(i=>{
  if(!thumbnails)i.src=i.dataset.thumb;else thumbnails.observe(i)
 })
}
const duration=n=>Math.floor((n+500)/60000)+':'+String(Math.floor((n+500)%60000/1000)).padStart(2,'0');
const rec=(s,l=level)=>p.scores[s.id+'/'+l]||{};
const id=()=>crypto.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));
const onPages=location.hostname==='hanako160.github.io';
const apiRoot=onPages?'https://naiwa-beat.mellow-mite-3781.chatgpt.site/api/':'/api/';
let practice=false;
const storage=(()=>{try{localStorage.setItem('naiwaTest','1');localStorage.removeItem('naiwaTest');return localStorage}catch{return {temporary:true}}})();
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
let token=storage.naiwaDevice||randomKey();storage.naiwaDevice=token;
function loadProfile(){
 try{return JSON.parse(storage.naiwaProfile||'null')}catch{return null}
}
let p=loadProfile()||{id:id(),name:'奶蛙玩家',avatar:0,opts:{volume:68,hits:25,delay:0,speed:1100,style:0,brightness:60},scores:{},fav:[],recent:[],plays:{},time:0,dates:{},metrics:{},streak:0,mystery:[],sum:0};
let returning=false,cfg,songs=[],shown=[],song,level=1,genre='全部',source=0,order=0,loading=0,rev=Number(storage.naiwaRev||0),syncTimer,dirty=storage.naiwaDirty==='1',saving=false,syncState='仅此浏览器',lastBeat=Date.now(),timer,albumKey,blindQueue=[],lastBlind,petHits=[],letterDraft,mailPage=0;
function toast(s){const n=$('#toast');(box.open?box:document.body).append(n);n.textContent=s;n.className='show';clearTimeout(timer);timer=setTimeout(()=>n.className='',2200)}
function modal(title,html,lock=false){
 box.setAttribute('aria-label',title);
 if($('#toast'))document.body.append($('#toast'));
 box.innerHTML='<div class="line"><h2>'+esc(title)+'</h2>'+(lock?'':btn('close','返回'))+'</div><div class="stack">'+html+'</div>';
 box.oncancel=e=>{e.preventDefault();if(!lock)back()};if(!box.open)box.showModal();box.scrollTop=0
}
function close(){if($('#toast'))document.body.append($('#toast'));box.close()}
async function api(path,data){
 const r=await fetch(apiRoot+path,{method:data?'POST':'GET',signal:window.AbortSignal?.timeout?.(9000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)}).catch(()=>{throw Error('暂时无法连接邮局。请稍后重试，微信内可用外部浏览器打开。')});
 if(!r.ok)throw Error(({409:'记录有更新或内容重复，请稍后重试',429:'发送太频繁，请稍后再试',400:'请检查填写内容'})[r.status]||'未收到回执，请检查网络后重试');
 return r.json()
}
function save(){
 storage.naiwaProfile=JSON.stringify(p);dirty=true;storage.naiwaDirty='1';
 clearTimeout(syncTimer);syncTimer=setTimeout(sync,1700)
}
async function sync(){
 if(!dirty||saving||!navigator.onLine)return;
 saving=true;const snapshot=JSON.stringify(p);
 try{
  const data=await api('profile',{rev,profile:p});if(!data.rev)throw Error();
  rev=data.rev;storage.naiwaRev=rev;syncState='匿名存档已同步';
  if(snapshot===JSON.stringify(p)){dirty=false;storage.naiwaDirty='0'}
 }catch{syncState='本地已保存 · 等待同步'}finally{saving=false}
}
function tickTime(){
 const now=Date.now();
 if(lastBeat){p.time+=Math.max(0,Math.min(65,(now-lastBeat)/1000));save()}
 lastBeat=document.hidden?0:now
}
setInterval(tickTime,60000);window.addEventListener('pagehide',tickTime);
let backgroundSong;
document.addEventListener('visibilitychange',()=>{
 tickTime();
 if(document.hidden){
  backgroundSong=['loading','playing'].includes(A.status())?A.previewing():null;
  if(backgroundSong)A.pausePreview()
 }else if(backgroundSong&&backgroundSong===song?.id&&!G.current()){
  backgroundSong=null;listen(true)
 }
});
window.addEventListener('online',sync);
function award(values={}){
 const m=p.metrics,newNames=[];
 const stats=Object.entries(p.scores),fc=new Set(stats.filter(([,v])=>v.badge).map(([k])=>k.split('/')[0]));
 const all=cfg.tracks.filter(s=>p.finished?.includes(s.id)).length;
 Object.assign(values,{fc:fc.size,ten:fc.size,like:p.fav.length,likes:p.fav.length,collector:p.mystery.length,all});
 for(const g of cfg.awards.goals){
  const k=g.key;
  if(k==='all')g.goal=cfg.tracks.length;
  if(k in values)m[k]=['steady','all'].includes(k)?values[k]:Math.max(m[k]||0,values[k]);
  if(m[k]>=g.goal&&!p.dates[k]){
   p.dates[k]=new Date().toLocaleDateString('sv-SE');newNames.push(g.title)
  }
 }
 if(newNames.length&&!G.current())toast('获得徽章 · '+newNames[0]+(newNames.length>1?'  +'+(newNames.length-1):''));
 save()
}
function hot(){
 const picks=cfg.discovery.featured;
 const weight=s=>(p.fav.includes(s.id)?9:0)+4*(p.plays[s.id]||0)+(picks.includes(s.id)?picks.length-picks.indexOf(s.id):0);
 return songs.filter(weight).sort((a,b)=>weight(b)-weight(a)).slice(0,cfg.discovery.limit)
}
const newest=()=>[...songs].sort((a,b)=>b.added_at-a.added_at);
function paint(reset=false){
 if(!lobby.hidden){home();return}
 const term=query.value.toLowerCase().trim().split(/\s+/);
 const base=[songs,songs.filter(s=>!s.local),songs.filter(s=>s.local),songs.filter(s=>p.fav.includes(s.id)),p.recent.map(i=>songs.find(s=>s.id===i)).filter(Boolean),newest(),hot()][source];
 shown=base.filter(s=>(genre==='全部'||s.genres.includes(genre))&&term.every(w=>(s.title+' '+s.artist).toLowerCase().includes(w)));
 if(order)shown.sort((a,b)=>order===1?a.title.localeCompare(b.title):a.length-b.length);
 if(reset||!shown.includes(song))song=shown[0];
 $('#logo strong').textContent=practice?'自由练习':'选择歌曲';$('#start').childNodes[1].nodeValue=practice?'开始练习':'开始演奏';
 $('#profile').innerHTML=ava(p.avatar)+'<span>'+esc(p.name)+'</span>';
 $('#cards').innerHTML=['最近新增','热门推荐'].map((s,i)=>btn('quick'+i,'<div><b>'+s+'</b><small>'+(i?(p.fav.length||p.sum?'根据你的喜好':'精选歌单'):'NEW · '+cfg.tracks.filter(s=>s.new).length+' 首')+'</small></div><div class="sleeves">'+(i?hot():newest()).slice(0,3).map(s=>image(s,'',true)).join('')+'</div>'+ava(i),'banner '+(i?'hot ':'')+(source===5+i?'mark':''))).join('');
 $('#tabs').innerHTML=['全部歌曲','精选曲库','我的音乐','我的收藏','最近游玩'].map((t,i)=>btn('tab'+i,t,source===i?'selected':'')).join('');
 $('#genres').innerHTML=[...new Set([...genres,...songs.flatMap(s=>s.genres)])].filter(g=>g==='全部'||songs.some(s=>s.genres.includes(g))).map(g=>btn('genre:'+g,(g==='神秘小曲'?ava(2):'')+esc(g),g===genre?'selected':g==='神秘小曲'?'violet':'')).join('');
 $('#total').textContent=String(shown.length).padStart(2,'0');
 $('#sort').textContent=['默认排序','按名称','按时长'][order];
 $('#blind').hidden=genre!=='神秘小曲';
 $('#levels').innerHTML=levels.map((s,i)=>btn('lv'+i,s,i===level?'selected':'')).join('');
 music.innerHTML=shown.map((s,i)=>btn('song'+i,image(s,'',true)+'<div><span class="cut">'+esc(s.title)+'</span><small class="cut">'+esc(s.artist)+s.genres.map(g=>'<span class="genreTag">'+esc(g)+'</span>').join('')+'</small></div>'+(s.new&&!p.plays[s.id]?'<span class="tag">NEW</span>':'')+(p.fav.includes(s.id)?'♥':'')+'<small>'+duration(s.length)+'</small><em>'+(rec(s).grade||'—')+'</em>','row '+(song===s?'active':''))).join('')||'<div class="panel">没有匹配的歌曲。试试其他分类或关键词。</div>';
 observeCovers();
 if(reset)music.scrollTop=0;
 $('#start').disabled=!song;
 const mystery=genre==='神秘小曲';
 $('#app').classList.toggle('night',mystery);
 document.documentElement.style.setProperty('--accent',mystery?'#d2aeff':song?.color||'#87ffdb');
 $('#wash').style.setProperty('--backdrop','url('+(mystery?'media/mystery_stage.webp':song?cover(song):'media/stage.webp')+')');
 if(!song){$('#album').innerHTML=btn('reset','查看全部歌曲');$('#best').textContent='';albumKey=null;A.stop();return}
 document.documentElement.style.setProperty('--beat',song.beat+'ms');
 const b=rec(song);
 $('#best').innerHTML='个人最佳　<strong>'+(b.score??'—')+'</strong>　　准确率　<strong>'+(b.grade?b.accuracy.toFixed(2)+'% '+b.badge:'—')+'</strong><span>'+(song.local?'我的音乐':'精选曲库')+'</span>';
 $('#album').innerHTML='<div class="shelf"><div class="disc"></div><button type="button" id="coverPlay" data-do="preview">'+image(song,'cover')+'<span role="status"></span></button><button data-do="pet" id="pet" aria-label="奶蛙">'+frog()+'</button></div><div class="line"><h2 class="cut">'+esc(song.title)+'</h2>'+btn('fav',icon('heart'),'heart '+(p.fav.includes(song.id)?'on':''))+'</div><div class="tags"><small>'+esc(song.artist)+'</small>'+song.genres.map(g=>'<span class="tag">'+esc(g)+'</span>').join('')+'</div><div class="actions">'+'<button data-do="preview" aria-label="试听"><canvas class="meter" width="160" height="44"></canvas></button>'+btn('shuffle','随机选歌')+btn('prev','‹')+btn('next','›')+'</div>';
 const changed=albumKey!==song.id;albumKey=song.id;
 if(changed&&!box.open&&!G.current()&&!returning)listen();
 showPlayback()
}
function listen(force=false){
 if(!song||G.current())return;
 A.preview(song,p.opts.volume*.65,shown[(shown.indexOf(song)+1)%shown.length],force)
}
function showPlayback(){
 const button=$('#coverPlay');if(!button)return;
 const state=A.status();
 const label={playing:'Ⅱ  循环',paused:'▶  继续',loading:'加载中…',error:'↻  重试',blocked:'▶  播放',idle:'▶  播放'}[state];
 button.dataset.state=state;button.setAttribute('aria-label',state==='playing'?'暂停播放':label);
 button.querySelector('span').textContent=label
}
document.addEventListener('playerstate',showPlayback);
function returnToPicker(){
 if(lobby.hidden&&!G.current()&&!box.open&&returning){
  returning=false;listen(true)
 }
}
box.addEventListener('close',returnToPicker);
function select(s){
 if(!s)return;
 song=s;paint();if(['paused','blocked','error'].includes(A.status()))listen(true);
 const r=$('.row.active');if(r){const y=r.offsetTop-music.offsetTop;if(y<music.scrollTop||y+r.clientHeight>music.scrollTop+music.clientHeight)music.scrollTop=y-45}
}
function choose(step){select(shown[(shown.indexOf(song)+step+shown.length)%shown.length])}
function pet(){
 petUntil=performance.now()+650;
 const now=Date.now();petHits=petHits.filter(t=>now-t<2700);petHits.push(now);
 const n=!lobby.hidden?lobby.querySelector('.frog'):$('#album .frog');if(n){n.dataset.pose=petHits.length%3;n.style.backgroundPosition=(petHits.length%3*50)+'% 0'}
 if(petHits.length>=5){
  const dance=genre==='神秘小曲'&&lobby.hidden;
  if(dance||!lobby.hidden)award(dance?{dance:1}:{curious:1});
  n?.animate([{transform:'rotate(-15deg)'},{transform:'translateY(-18%) rotate(15deg)'},{transform:'rotate(-15deg)'}],{duration:420,iterations:6});petHits=[]
 }
}
function home(){
 $('#app').hidden=true;lobby.hidden=false;
 lobby.innerHTML='<div class="stack"><div class="who">'+btn('mail',icon('mail')+'给作者留言')+btn('profile',ava(p.avatar)+esc(p.name))+'</div><img src="media/logo.webp" alt="奶蛙律动">'+
  '<div class="menu">'+btn('normal',icon('play')+'开始游戏 <small>PLAY</small>','primary')+btn('practice',icon('note')+'自由练习 <small>PRACTICE</small>')+btn('wardrobe',icon('shirt')+'角色衣橱 <small>WARDROBE</small>')+btn('profile',icon('records')+'个人成绩 <small>RECORDS</small>')+'</div>'+
  '<button data-do="pet">'+frog()+'</button><div class="foot">'+btn('options','游戏设置')+btn('help','玩法说明')+btn('awards','成就收藏')+btn('full','全屏')+'</div>'+(song?btn('previewHome',image(song,'mini')+'<div><small>'+(A.status()==='playing'?'NOW PLAYING':'当前曲目')+'</small><b>'+esc(song.title)+'</b></div><canvas class="meter" width="160" height="44"></canvas>','now'):'')+'</div>'
}
function picker(mode){
 practice=mode==='practice';
 lobby.hidden=true;$('#app').hidden=false;
 paint();if(song&&!['playing','loading'].includes(A.status()))listen(true)
}
function profile(){
 tickTime();let who=p.avatar;
 const n=Object.values(p.plays).reduce((a,b)=>a+b,0);
 modal('个人主页','<div class="avatars">'+Array.from({length:6},(_,i)=>btn('face'+i,ava(i),p.avatar===i?'selected':'')).join('')+'</div><input id="name" maxlength="16" placeholder="奶蛙玩家" value="'+esc(p.name)+'"><small>玩家编号 '+p.id.slice(0,8)+' · '+syncState+'</small><div class="grid">'+[['演奏',n+' 次'],['前台时长',Math.floor(p.time/60)+' 分钟'],['最高连击',p.metrics.combo||0],['平均准确率',n?(p.sum/n).toFixed(2)+'%':'—'],['全连曲目',p.metrics.ten||0],['AP 曲目',new Set(Object.keys(p.scores).filter(k=>p.scores[k].badge==='AP').map(k=>k.split('/')[0])).size]].map(([k,v])=>'<div class="panel"><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div><small>本浏览器独立存档，清除网站数据会丢失匿名身份。个人音乐保存在本机。</small>'+btn('saveProfile','保存资料','primary')+btn('awards','成就收藏 · '+Object.keys(p.dates).length));
 $('.avatars').onclick=e=>{const b=e.target.closest('button');if(!b)return;who=+b.dataset.do.at(-1);$('.avatars .selected').classList.remove('selected');b.classList.add('selected')};
 $('[data-do=saveProfile]').onclick=()=>{p.avatar=who;p.name=$('#name').value.trim()||'奶蛙玩家';save();paint();back()}
}
function wardrobe(){
 const outfits=['原味耳机','午夜墨镜','金色项链','墨镜 DJ'];
 modal('角色衣橱','<div class="looks">'+outfits.map((name,i)=>{
  const worn=p.opts.style===i,locked=i===3&&!p.dates.master;
  return '<button class="look" data-do="outfit'+i+'" aria-pressed="'+worn+'" aria-disabled="'+locked+'">'+
   '<div class="mannequin">'+frog(i)+'</div><b>'+name+'</b><small>'+
   (locked?'神秘小曲全连解锁':worn?'✓ 穿戴中':'换上')+'</small></button>'
 }).join('')+'</div>')
}
function options(){
 modal('游戏设置',['音乐音量','打击音量','判定偏移 / 毫秒','下落时间 / 毫秒','舞台亮度'].map((title,i)=>{
  const [k,a,b,step]=[['volume',0,100,1],['hits',0,100,1],['delay',-250,250,5],['speed',550,1900,50],['brightness',10,100,5]][i];
  return '<label>'+title+'　<output>'+p.opts[k]+'</output><input type="range" min="'+a+'" max="'+b+'" step="'+step+'" data-opt="'+k+'" value="'+p.opts[k]+'"></label>'
 }).join('')+btn('full','切换全屏'));
 box.querySelectorAll('input').forEach(input=>input.oninput=()=>{p.opts[input.dataset.opt]=+input.value;input.previousElementSibling.value=input.value;A.volume(p.opts.volume*.65);save()})
}
function awards(i=0){
 const b=cfg.awards;
 modal('成就收藏 · '+Object.keys(p.dates).length+' / '+b.goals.length,'<div class="scroll">'+b.groups.map((v,n)=>btn('group'+n,v,n===i?'selected':'')).join('')+'</div>'+b.goals.filter(g=>g.group===i).map(g=>{
  const d=p.dates[g.key],hide=!d&&i===4;
  return '<div class="badge panel '+(d?'':'lock')+'" style="color:'+['#86ffe2','#c6b4ff','#ffdb80'][g.rarity]+'">'+icon('award')+'<div><b>'+(hide?'未揭晓':g.title)+' · '+b.qualities[g.rarity]+'</b><small>'+g.hint+'　'+(d||(hide?'?':Math.min(g.goal,p.metrics[g.key]||0)+' / '+g.goal))+'</small></div></div>'
 }).join('')+'<small>全连任意神秘小曲，解锁「墨镜 DJ 奶蛙」</small>')
}

function mail(topic=0){
 modal('奶蛙邮局','<p>有什么想说的，奶蛙帮你送到。</p>'+btn('inbox','我的留言')+
 '<form id="letter"><select id="topic">'+topics.map((s,i)=>'<option value="'+i+'" '+(i===topic?'selected':'')+'>'+s+'</option>').join('')+'</select><div class="grid" id="request" '+(topic===1?'':'hidden')+'><input id="title" maxlength="80" placeholder="歌名"><input id="artist" maxlength="80" placeholder="歌手（选填）"></div><textarea rows="5" id="body" maxlength="500" required placeholder="写下你的留言…"></textarea><div class="line"><label><input type="checkbox" id="anon"> 匿名署名</label><small id="left">还可输入 500 字</small></div><small>仅作者可阅读。匿名信不展示昵称，仍可凭本机身份查看回复。</small><button class="primary" id="send">发送留言</button><p id="status"></p></form>');
 $('#topic').onchange=()=>{$('#request').hidden=$('#topic').value!=='1'};
 $('#body').oninput=e=>$('#left').textContent='还可输入 '+(500-e.target.value.length)+' 字';
 $('#letter').onsubmit=async e=>{
  e.preventDefault();const t=+$('#topic').value,body=$('#body').value.trim(),status=$('#status'),send=$('#send');
  if(!body||t===1&&!$('#title').value.trim()){status.textContent='请填写正文和点播歌名';return}
  const data={topic:t,body,name:$('#anon').checked?null:p.name,song:t===1?$('#title').value.trim():null,artist:t===1?$('#artist').value.trim():null,version:'1.1.0-web'};
  if(letterDraft?.key!==JSON.stringify(data))letterDraft={key:JSON.stringify(data),id:id()};
  const uid=letterDraft.id;send.disabled=true;status.textContent='正在投递…';
  try{
   const res=await api('mail',{...data,id:uid});
   if(!res.accepted||res.id!==uid)throw Error('未收到正确回执');
   letterDraft=null;mailAward({topic:t});
   status.textContent='发送成功';send.textContent='已送达';send.animate([{transform:'translateY(0)'},{transform:'translateY(-14px)'},{transform:'translateY(0)'}],450)
  }catch(e){send.disabled=false;send.textContent='重试';status.textContent=e.message}
 }
}
function mailAward(m){
 const flags={letter:1};if(m.topic)flags[['','request','bug','idea'][m.topic]]=1;
 if(m.adopted)flags.adopt=1;if(m.reply)flags.reply=1;award(flags)
}
async function inbox(page=0){
 mailPage=page;modal('我的留言','<div id="messages">正在收信…</div>');
 const place=$('#messages');
 try{
  const {messages}=await api('mail?offset='+page*50);
  messages.forEach(mailAward);
  place.innerHTML=messages.map(m=>'<article class="panel"><small>'+topics[m.topic]+' · '+m.created.slice(0,10)+' · '+(m.adopted?'已采纳':({read:'已读',done:'已处理',new:'未读'})[m.status])+'</small><b>'+esc([m.song,m.artist].filter(Boolean).join(' · '))+'</b><p>'+esc(m.body)+'</p>'+(m.reply?'<b>作者回复</b><p>'+esc(m.reply)+'</p>':'')+'</article>').join('')||'还没有来信记录。';
  place.innerHTML+=(page?btn('earlier','上一页'):'')+(messages.length===50?btn('later','下一页'):'')
 }catch{place.textContent='暂时无法收信，请检查网络后重试'}
}
function blind(){
 const all=songs.filter(s=>s.genres.includes('神秘小曲'));
 if(!blindQueue.length)blindQueue=[...all];
 const pool=blindQueue.length>1?blindQueue.filter(s=>s!==lastBlind):blindQueue;
 lastBlind=pool[Math.floor(Math.random()*pool.length)];if(!lastBlind)return;
 blindQueue=blindQueue.filter(s=>s!==lastBlind);
 returning=true;A.stop();modal('神秘盲盒','<div style="font-size:80px;text-align:center;color:var(--gold)">?</div><p>演奏结束后揭晓曲目</p>'+levels.map((s,i)=>btn('box'+i,s,i===level?'primary':'')).join(''))
}
async function begin(s=song,secret=false){
 if(!s)return;returning=true;A.unlock();A.stop();close();const seq=++loading;
 box.onclose=null;modal('准备演奏','<progress></progress><p>'+(secret?'神秘盲盒':esc(s.title))+'</p>');
 try{
  const [buffer,chart]=await Promise.all([A.audio(s),A.charts(s,level)]);
  if(seq!==loading||!box.open||document.hidden){if(seq===loading)back();return}
  close();const lv=level;
  G.start({song:s,blind:secret,chart,level:lv,buffer,cfg,opts:p.opts,figure:frog(),onPause:()=>modal('暂停演奏',btn('resume','继续演奏','primary')+btn('restart','重新开始')+btn('leave','返回选曲'),true),
   onFinish:r=>finish(s,lv,r,secret)})
 }catch{if(seq===loading)modal('暂时无法播放','请检查网络或本地音频。'+btn('retryplay','重新加载'))}
}
function finish(s,l,r,secret){
 if(practice){paint();modal('练习完成',esc(s.title)+'　'+r.score+' 分　准确率 '+r.accuracy+'%'+btn('start','重新练习','primary')+btn('close','返回选曲'));return}
 const k=s.id+'/'+l,old=p.scores[k]||{},m=p.metrics,ok=r.score>0;
 p.scores[k]={...(old.score>r.score?old:r),best:Math.max(old.best||0,r.best),badge:old.badge==='AP'?'AP':r.badge||old.badge||''};
 p.recent=[s.id,...p.recent.filter(v=>v!==s.id)].slice(0,50);p.sum+=r.accuracy;p.plays[s.id]=(p.plays[s.id]||0)+1;
 p.streak=r.accuracy>=95?p.streak+1:0;
 const mystery=s.genres.includes('神秘小曲'),hour=new Date().getHours();
 if(ok&&mystery&&!p.mystery.includes(s.id))p.mystery.push(s.id);
 if(ok)p.finished=[...new Set([...(p.finished||[]),s.id])];
 award({complete:+ok,combo:r.best,combo100:r.best,precise:r.accuracy,exact:r.accuracy,ap:+(r.badge==='AP'),hard:+(l===2&&r.score>=cfg.grades.S),steady:p.streak,first:+(ok&&mystery),master:+!!(mystery&&r.badge),repeat:(m.repeat||0)+(ok&&mystery?1:0),night:+(ok&&(hour>=22||hour<6)),blind:(m.blind||0)+(ok&&secret?1:0)});
 paint();modal(secret?'盲盒揭晓':'演奏完成','<div class="line">'+image(s,'mini')+'<h3>'+esc(s.title)+'</h3><b>'+levels[l]+'</b></div><div class="panel" style="text-align:center"><h1 style="color:var(--gold)">'+r.grade+'　'+r.score+' '+r.badge+'</h1>准确率 '+r.accuracy+'%　最高连击 '+r.best+'</div><div class="grid">'+r.counts.map((n,i)=>'<div class="panel">'+['PERFECT','GREAT','GOOD','MISS'][i]+'　'+n+'</div>').join('')+'</div>'+btn(secret?'blind':'start',secret?'再抽一次':'再来一局','primary')+btn('close','返回选曲'));
 if($('#toast').classList.contains('show'))box.append($('#toast'))
}
// Each user-visible destination gets a history entry. Repainting a screen
// (changing outfits, paging mail, changing award groups) stays on that entry.
const lobby=$('#lobby'), trail=[], visit=id();
const pages=new Set(['normal','practice','previewHome','wardrobe','profile','options',
 'awards','help','mail','inbox','import','blind','start']);
let historyEnabled=true,goingBack=false;
function markPage(push){
 try{history[push?'pushState':'replaceState']({visit,depth:trail.length},'')}
 catch{historyEnabled=false}
}
markPage(false);
function openPage(action){
 const nested=box.open&&(action==='inbox'||action==='awards');
 if(pages.has(action)&&(!box.open||nested)){
  const entry={action};
  // Retain actual controls, handlers, draft text and scroll position.
  if(nested){
   document.body.append($('#toast'));
   entry.parent={nodes:Array.from(box.childNodes),scroll:box.scrollTop,title:box.getAttribute('aria-label')};
  }
  trail.push(entry);markPage(true)
 }
 pick(action)
}
function restore(){
 const entry=trail.pop();
 if(!entry)return;
 if(entry.parent){
  document.body.append($('#toast'));
  box.replaceChildren(...entry.parent.nodes);
  box.setAttribute('aria-label',entry.parent.title);
  box.scrollTop=entry.parent.scroll;
  return
 }
 ++loading;
 if(G.current()){G.quit();paint()}
 close();
 if(!trail.length)home();
 else returnToPicker()
}
function back(){
 if(goingBack||!trail.length)return;
 if(!historyEnabled){restore();return}
 goingBack=true;
 history.back()
}
window.addEventListener('popstate',e=>{
 goingBack=false;
 if(e.state?.visit!==visit)return;
 if($('#stage')&&box.open){markPage(true);return}
 while(trail.length>e.state.depth)restore();
 if(e.state.depth!==trail.length)markPage(false)
});
function pick(action){
 const num=+action.at(-1);
 if(action.startsWith('song'))return select(shown[+action.slice(4)]);
 if(action.startsWith('tab')||action.startsWith('quick')){
  if(action.startsWith('quick')){genre='全部';query.value='';source=5+num}else source=num;
  order=0;paint(true);return listen()
 }
 if(action.startsWith('genre:')){genre=action.slice(6);paint(true);return listen()}
 if(action.startsWith('lv')){level=num;return paint()}
 if(action.startsWith('group'))return awards(num);
 if(action.startsWith('box')){level=num;return begin(lastBlind,true)}
 if(action.startsWith('outfit')){if(num===3&&!p.dates.master)return toast('全连一首神秘小曲后解锁');p.opts.style=num;save();paint();return wardrobe()}
 switch(action){
 case 'home':case 'close':case 'leave':return back();
 case 'normal':case 'practice':case 'previewHome':return picker(action);
 case 'wardrobe':return wardrobe();
 case 'help':return modal('玩法说明','电脑使用 D F J K，手机直接触碰四条轨道。音符到达白线时按下，长条按到尾端。方向键左右切歌、上下切换难度。练习模式不计成绩。' );

 case 'options':return options();
 case 'awards':return awards();
 case 'mail':return mail();
 case 'inbox':return inbox();
 case 'earlier':return inbox(mailPage-1);
 case 'later':return inbox(mailPage+1);
 case 'profile':return profile();
 case 'blind':return blind();
 case 'pet':return pet();
 case 'reset':source=0;genre='全部';query.value='';return paint(true);
 case 'sort':order=(order+1)%3;return paint();
 case 'fav':p.fav=p.fav.includes(song.id)?p.fav.filter(i=>i!==song.id):[...p.fav,song.id];award();return paint();
 case 'preview':if(['playing','loading'].includes(A.status()))return A.pausePreview();return listen(true);
 case 'prev':return choose(-1);
 case 'next':return choose(1);
 case 'shuffle':return choose(1+Math.floor(Math.random()*Math.max(1,shown.length-1)));
 case 'start':case 'retryplay':return begin();
 case 'pause':return G.pause();
 case 'resume':close();return G.resume();

 case 'restart':{const r=G.current();G.quit();return begin(r.song,r.blind)}
 case 'full':{
   const el=document.documentElement;
   if(document.fullscreenElement)return document.exitFullscreen();
   if(!el.requestFullscreen)return toast('当前浏览器可通过添加到主屏幕使用全屏');
   return el.requestFullscreen().catch(()=>toast('当前浏览器不支持全屏'))
 }
 case 'import':return modal('导入音乐','<p>文件仅在此设备上解码和保存。请选择曲风。</p><select id="localGenre">'+genres.slice(1).map(g=>'<option '+(g==='其他'?'selected':'')+'>'+g+'</option>').join('')+'</select>'+btn('pick','选择本地音乐','primary')+'<small>可多选。支持格式取决于浏览器。</small>');
 case 'pick':return $('#file').click()
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return;
 if(goingBack)return;
 A.unlock();openPage(b.dataset.do);
 if(!G.current()&&!returning&&A.status()==='blocked'&&b.dataset.do!=='preview')listen(true)
});
function resumeOnGesture(){
 if(A.status()==='blocked'&&!returning&&!G.current())listen(true)
}
document.addEventListener('WeixinJSBridgeReady',resumeOnGesture);
document.addEventListener('click',e=>{if(!e.target.closest('[data-do]'))resumeOnGesture()});
query.oninput=()=>paint(true);
query.onkeydown=e=>{if(!e.isComposing&&['Enter','Escape'].includes(e.key)){e.stopPropagation();query.blur()}};
let wheelAt=0;
music.addEventListener('wheel',e=>{
 if(Math.abs(e.deltaY)<=Math.abs(e.deltaX)||e.ctrlKey)return;
 e.preventDefault();if(Date.now()-wheelAt<115)return;
 wheelAt=Date.now();choose(Math.sign(e.deltaY))
},{passive:false});
$('#genres').addEventListener('wheel',e=>{if(e.deltaY&&!e.ctrlKey){e.preventDefault();e.currentTarget.scrollLeft+=e.deltaY}},{passive:false});
$('#file').onchange=async e=>{
 const files=Array.from(e.target.files),tag=$('#localGenre').value;e.target.value='';
 if(!files.length)return;returning=true;A.stop();let added=0,err=[];
 modal('导入音乐','<progress></progress><p id="stage"></p>',true);
 const msg=$('#stage');
 for(const f of files)try{
  const s=await A.addFile(f,tag,v=>msg.textContent=v);songs.push(s);added++;award({imported:1})
 }catch(e){err.push(f.name+' · '+(e.message||'无法解码'))}
 if(added){source=2;genre='全部';query.value='';order=0;paint(true)}
 modal('导入完成','新增 '+added+' 首。'+esc(err.join(' / '))+btn('close',added?'返回我的音乐':'返回选曲','primary'))
};
window.addEventListener('keydown',e=>{
 if(G.current()||e.target===query||e.repeat||e.isComposing)return;
 if(box.open)return;
 if(!lobby.hidden){
  if(e.code==='Enter'&&!e.target.closest('button')){e.preventDefault();openPage('normal')}
  return
 }
 if(e.ctrlKey&&e.code==='KeyF'){e.preventDefault();query.focus();return}
 if(e.code==='Escape'){e.preventDefault();return back()}
 if(e.code.startsWith('Arrow'))e.preventDefault();
 if(e.code==='ArrowLeft'||e.code==='ArrowRight')choose(e.code==='ArrowLeft'?-1:1);
 if(e.code==='ArrowUp'||e.code==='ArrowDown'){level=(level+(e.code==='ArrowUp'?2:1))%3;paint()}
 if(e.code==='Enter'&&!e.target.closest('button:focus-visible')){e.preventDefault();openPage('start')}
});
async function boot(){
 $('#msg').textContent='正在读取曲库…';
 cfg=await (await fetch('game.json')).json();
 $('#progress').value=1;
 songs=[...cfg.tracks];
 song=songs[0];home();$('#loading').hidden=true;
 requestAnimationFrame(animateMenu);
 if('serviceWorker'in navigator){
  const sw=navigator.serviceWorker,previous=sw.controller;
  sw.addEventListener('controllerchange',()=>{
   if(previous&&previous!==sw.controller)toast('已下载更新，下次打开生效')
  });
  sw.register('sw.js',{updateViaCache:'none'}).catch(()=>{})
 }
 A.localSongs().then(extra=>{
  const existing=new Set(songs.map(s=>s.id));
  if(extra.length){songs.push(...extra.filter(s=>!existing.has(s.id)));if(!G.current()&&lobby.hidden)paint()}
 }).catch(()=>{});
 const first=!loadProfile();
 if(first){p.dates.hello=new Date().toLocaleDateString('sv-SE');p.metrics.hello=1;save()}
 if(storage.temporary)toast('浏览器未允许持久存储，本次记录仅当前页面有效');
 if(!first&&!dirty){
  try{
   const remote=await api('profile');
   if(remote.rev>rev&&!dirty&&!G.current()&&!box.open&&remote.profile?.id===p.id){
    p=remote.profile;rev=remote.rev;storage.naiwaRev=rev;storage.naiwaProfile=JSON.stringify(p);paint()
   }
   syncState='匿名存档已同步'
  }catch{}
 }else sync();
 if(!p.dates.hello)award({hello:1});

}
boot().catch(()=>{$('#msg').innerHTML='曲库加载失败，请检查网络 <button onclick="location.reload()">重试</button>'})

const danceSteps={wave:[1,1,0,2,1,1,2,0],swing:[0,1,0,2,0,1,1,0],bounce:[0,2,0,2,1,0,2,0],robot:[0,1,0,1,2,0,1,0]};
const bins=new Uint8Array(128);
let petUntil=0,lastFrame=0;
function animateMenu(now){
 requestAnimationFrame(animateMenu);
 if(document.hidden||G.current()||!song||now-lastFrame<32)return;
 lastFrame=now;
 if(box.open)return;
 const atHome=!lobby.hidden;
 const panel=atHome?lobby:$('#album'),actor=panel.querySelector('.frog');
 if(!actor)return;
 const pos=A.previewTime(song,bins),active=pos!==null;
 const beat=active?(pos-song.phase)/song.beat:now/720;
 const count=Math.floor(beat),step=(count%8+8)%8;
 const steps=danceSteps[song.dance]||danceSteps.swing;
 const pose=atHome?(step===6?1:0):active?steps[step]:[0,1,1,0,0,2,1,0][step];
 const swing=Math.sin(beat*Math.PI/2),lift=Math.sin(beat*Math.PI)**2;
 const dx=song.dance==='robot'&&active?Math.tanh(3*swing):swing;
 const jump=pose===2?11:song.dance==='bounce'?6:2.6;
 const frame=p.opts.style===3?3+step%3:pose;
 if(now>petUntil){
  if(actor.dataset.pose!=pose)actor.dataset.pose=pose;
  actor.style.backgroundPosition=frame%3*50+'% '+(frame>=3?'100%':'0%');
  actor.style.transform='translate('+(dx*(atHome?1.5:4))+'%,'+(-lift*jump)+'%) rotate('+(dx*(pose?6:3))+'deg) scaleX('+(step>=4&&pose&&!atHome?-1:1)+')';
 }
 const meter=panel.querySelector('.meter');
 if(!meter)return;
 const ctx=meter.getContext('2d');ctx.clearRect(0,0,160,44);
 ctx.fillStyle=atHome?'#87ffdb':song.color;
 for(let i=0;i<32;i++){
  const h=active?Math.max(3,41*(bins[1+Math.floor(i*i/12)]/255)**2):3;
  ctx.fillRect(i*5,44-h,3.5,h)
 }
 if(!atHome){
  const title=active?'暂停播放':'播放';
  if(meter.parentElement.title!==title){
   meter.parentElement.title=title;meter.parentElement.setAttribute('aria-label',title)
  }
 }
}

// Keyboard, rotation and embedded browser toolbars can change the visible
// area without changing layout viewport units.
let resizeFrame;
function fitViewport(){
 cancelAnimationFrame(resizeFrame);
 resizeFrame=requestAnimationFrame(()=>{
  const v=window.visualViewport;
  if(v&&v.scale!==1)return;
  const h=Math.round(v?.height||innerHeight),root=document.documentElement;
  root.style.setProperty('--view',h+'px');
  root.style.setProperty('--vtop',Math.round(v?.offsetTop||0)+'px');
  root.classList.toggle('compact',h<750);
  root.classList.toggle('short',h<620);
  root.classList.toggle('keyboard',h<550&&document.activeElement===query)
 })
}
for(const e of ['resize','orientationchange','focusin','focusout','pageshow'])window.addEventListener(e,fitViewport);
window.visualViewport?.addEventListener('resize',fitViewport);
window.visualViewport?.addEventListener('scroll',fitViewport);
fitViewport()
