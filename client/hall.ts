import {classes,contracts,talents,points,hunts,type Board} from '../shared/guild'
import {town,items,colors,level,smith,mira,plots,caves} from '../shared/adventure'
import {dist,type Snap} from '../shared/vale'
import {track} from './journal'
const el=(id:string)=>document.getElementById(id)!
const val=(id:string)=>(el(id) as HTMLInputElement).value
const button=(op:string,id:number,name:string,disabled=false)=>'<button data-op="'+op+'" data-id="'+id+'" '+(disabled?'disabled':'')+'>'+name+'</button>'
export function initHall(send:(a:any[])=>void,command:(op:string,id:number)=>void,close:()=>void){
 let page=0,prev='',data:Board={self:0,peers:[],guilds:[],offers:[]}
 const hall=el('hall')
 hall.onclick=e=>{
  const b=(e.target as HTMLElement).closest<HTMLElement>('[data-op]')
  if(!b)return
  const op=b.dataset.op!,id=Number(b.dataset.id)
  if(op==='page'){page=id;prev='';return}
  if(op==='track'){track(id);close();return}
  if(op==='mount'){command(op,id);close();return}
  if(op==='create')send([op,val('guildText')])
  else if(op==='list')send([op,Number(val('itemChosen')),Number(val('price')),Number(val('recipient'))])
  else if(['class','learn','reset','daily'].includes(op))command(op,id)
  else send([op,id])
 }
 return {
  training:()=>{page=0;prev=''},
  open:()=>{prev='';send(['board'])},
  receive:(d:Board)=>{data=d;prev=''},
  render:(snap:Snap)=>{
   const s=snap.stats,local=dist(snap.body,town)<32,at=dist(snap.body,mira)<4
   const focused=document.activeElement
   if(focused&&hall.contains(focused)&&(focused instanceof HTMLInputElement||focused instanceof HTMLSelectElement))return
   const key=[page,s.guild,s.xp,s.gold,s.bag,s.talents,s.job,s.claims,s.counts,s.day,local,at,s.mounts].join('|')
   if(prev===key||hall.hidden)return
   prev=key
   let html='<h1>Adventurers’ hall</h1><div class="nav">'+['Training','Daily quests','Guilds','Market','Travel'].map((name,i)=>button('page',i,name,i===page)).join('')+'</div>'
   const cls=classes[s.job]
   if(page===0){
    html+='<div class="summary">Lv. '+level(s.xp)+' · '+cls.name+'<b>'+points(s)+' talent points</b></div><p>Gain a point every level. Switch class and refund talents in Bellhaven outside combat.</p>'
    html+='<div class="nav">'+classes.map((c,i)=>button('class',i,c.name,s.job===i||!local)).join('')+'</div><p>'+cls.role+' · 1 '+cls.skills[0]+' — '+cls.info[0]+'<br>2 '+cls.skills[1]+' — '+cls.info[1]+'</p>'
    html+=talents.map((t,i)=>'<div class="hr"><span><b>'+t.name+' · '+s.talents[i]+'/'+t.cap+'</b><small>'+t.info+'</small></span>'+button('learn',i,'+ Rank',points(s)<=0||s.talents[i]>=t.cap)+'</div>').join('')+button('reset',0,'Refund points',!local)
   }else if(page===1){
    html+='<p>Tracked automatically. Return to Mira at the market for rewards. Contracts reset at 00:00 UTC in this realm session.</p>'
    html+=contracts.map((task,i)=>'<div class="hr"><span><b>'+task.title+' · '+Math.min(task.target,s.counts[i])+'/'+task.target+'</b><small>'+task.task+' · '+task.gold+'g · '+task.xp+' XP</small></span>'+button('daily',i,(s.claims&(1<<i))?'Claimed':'Claim',!at||s.counts[i]<task.target||!!(s.claims&(1<<i)))+'</div>').join('')+button('track',-2,'Find Mira')
   }else if(page===2){
    html+='<p>Open guilds last while members are in this realm. Join a guild to find teammates, then right-click a member nearby to party up.</p>'
    if(!s.guild)html+='<label>Guild name<input id="guildText" maxlength="22" placeholder="Dawn Wardens"></label>'+button('create',0,'Found guild')
    html+=data.guilds.map(g=>'<div class="hr"><span><b>'+g.name+' · '+g.roster.length+'</b><small>'+g.roster.join(', ')+'</small></span>'+button('guild',s.guild?0:g.id,s.guild===g.id?'Leave':'Join',!!s.guild&&s.guild!==g.id)+'</div>').join('')
   }else if(page===3){
    html+='<p>Bellhaven exchange · '+s.gold+' gold. Buy and list in town. Choose a recipient for a private trade. Gear stays equipped until sold. Offers expire when either player leaves.</p>'
    if(s.bag.length&&local)html+='<div class="trade"><select id="itemChosen">'+s.bag.map(i=>'<option value="'+i+'">'+items[i].name+'</option>').join('')+'</select><input aria-label="Gold price" id="price" type="number" min="0" max="9999" value="10"><select id="recipient"><option value="0">Everyone</option>'+data.peers.filter(([id])=>id!==data.self).map(([i,n])=>'<option value="'+i+'">'+n+' #'+i+'</option>').join('')+'</select>'+button('list',0,'List')+'</div>'
    html+=data.offers.map(o=>'<div class="hr"><span><b style="color:'+colors[items[o.item].tier]+'">'+items[o.item].name+' · '+o.price+'g</b><small>'+o.name+' #'+o.seller+(o.to?' · Private trade':'')+'</small></span>'+(o.seller===data.self?button('cancel',o.id,'Cancel'):button('purchase',o.id,'Buy',!local||s.gold<o.price||s.bag.includes(o.item)))+'</div>').join('')||'<p>No listings yet. Collect gear from monsters or chests to start trading.</p>'
   }else{
    html+='<p>Stand still outdoors to summon a mount. Moving interrupts the 1.5s cast. Press V or U to dismount. Starstripe is available at Level 1 for 5g at Tomas’s forge or the Quartermaster. Choose a destination and press G to face it.</p><div class="nav">'+button('mount',1,'V · Bay horse +60%')+button('mount',2,'U · Starstripe +100% · 5g')+'</div><h3>Track a destination</h3><div class="nav">'+button('track',-1,'Main quest')+button('track',-3,'Farm')+button('track',-4,'Forge')+button('track',-5,'Moonstone')+button('track',-6,'Cinder Vault')+button('track',-7,'☠ Wilderness PvP')+'</div><h3>Elite hunts</h3>'
    html+=hunts.map((h,i)=>'<div class="hr"><span><b>'+h.name+'</b> · '+h.zone+'</span>'+button('track',i,'Track')+'</div>').join('')
   }
   hall.innerHTML=html
  }
 }
}
