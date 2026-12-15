import {cost,hunts} from '../shared/guild'
import {contested,inWilderness,wildLevel} from '../shared/arena'
import {quartermasters,kits,outpost,items,level,slots,tiers,colors,mira,smith,plots,caves,stage,tracks,bonuses,region,dens,beasts,exit,wares,recipes,townRank} from '../shared/adventure'
import {chests,ground,sites,dist,type Point,type Snap} from '../shared/vale'
import {v} from './land'
import type {Camera} from 'three'
const el=(id:string)=>document.getElementById(id)!
let waypoint=-1
export function track(id:number){waypoint=id}
function destination(){
 return waypoint>=0?hunts[waypoint]:[mira,plots[0],smith,caves[0],caves[1],{x:0,z:-120}][-waypoint-2]
}
export function route(s:Snap){
 const st=s.stats,j=stage(st,st.kills),p=s.body,c=region(p)
 if(waypoint!==-1){
   if(c)return exit(c-1)
   if(waypoint===-3&&p.x<17&&p.x> -6){
     if(p.x<7&&(p.z>73||p.z<69))return {x:0,z:71.5}
     return {x:18,z:71.5}
   }
   return destination()
 }
 if(c){
  if(j===(c===1?2:5)){
   const boss=s.mobs.find(m=>dens[m[0]][2]===c+2)
   return {x:boss?.[1]??caves[c-1].base,z:boss?.[2]??-9}
  }
  return exit(c-1)
 }
 if((j===1||j===2)&&p.x> -19){
  if(p.x> -7&&(p.z>73||p.z<69))return {x:0,z:71.5}
  return {x:-20,z:71.5}
 }
 if(j===1){
  const nearest=s.mobs.filter(m=>dens[m[0]][2]<3).sort((a,b)=>Math.hypot(a[1]-p.x,a[2]-p.z)-Math.hypot(b[1]-p.x,b[2]-p.z))[0]
  return nearest?{x:nearest[1],z:nearest[2]}:{x:-32,z:76}
 }
 if(j===7)return chests.find((_,i)=>!(st.mask&(1<<i))&&region(chests[i])===0)??smith
 return [mira,mira,caves[0],sites[0],sites[1],caves[1],mira][j]
}
function supplies(s:Snap){
 const d=s.village
 return '<div class="supplies"><strong>Bellhaven • Rank '+townRank(d)+'</strong><span>'+d.grain+' wheat &nbsp; '+d.ore+' ore &nbsp; '+d.core+' cores</span></div>'
}
const ico=['◉','♛','♦','✧','⚔']
function item(id:number,slot:number,action='',hint=''){
 const it=items[id]
 return '<button class="item" '+action+' style="--t:'+colors[it?.tier??0]+'"><i>'+ico[slot]+'</i><span><b>'+(it?.name||['Brass loop','Bare head','Linen tunic','Empty charm','Worn blade'][slot])+'</b><small>'+(it?tiers[it.tier]+' · +'+it.power+' power · +'+it.life*50+' HP':slots[slot]+' · Starter')+'</small></span><strong>'+hint+'</strong></button>'
}
let partyKey=""
let prior=''
export function panels(s:Snap){
 const st=s.stats,j=stage(st,st.kills),stats=bonuses(st),zone=region(s.body)
 const key=[st.bag,st.gear,st.gold,st.xp,s.village.grain,s.village.ore,s.village.core,s.village.repute,j,st.wild,st.kills,st.seals,st.condition,st.mounts,st.job,st.talents,dist(s.body,mira)<4,st.flasks].join('-')
 if(prior===key)return
 prior=key
 const bag=st.bag.filter(id=>!st.gear.includes(id))
 el('bag').innerHTML='<h1>Backpack & Stats</h1><div class="summary">Lv '+level(st.xp)+' &nbsp; · &nbsp; +'+stats.power+' power &nbsp; · &nbsp; '+stats.life*50+' HP &nbsp; · &nbsp; '+st.gold+' gold</div><div class="summary">Strength '+stats.strength+' · Agility '+stats.agility+' · Intellect '+stats.intellect+' · Stamina '+stats.stamina+'<br>Attack Power '+stats.attackPower+' · Spell Power '+stats.spellPower+' · Crit '+Math.round(stats.critChance*100)+'% · Haste '+Math.round(stats.haste*100)+'%<br>Armor '+stats.armor+' ('+Math.round(stats.armorReduction*100)+'% phys) · Resist '+stats.magicResist+' ('+Math.round(stats.spellReduction*100)+'% spell) · Dodge '+Math.round(stats.dodgeChance*100)+'%<br>Melee Reach '+stats.meleeRange.toFixed(1)+' m · Resilience '+stats.resilience+' · Mana '+(stats.maxMana*50)+'</div><h3>Equipped · '+st.condition+'% durability</h3><div class="items">'+st.gear.map((id,i)=>item(id,i,id>=0?'data-cmd="remove" data-id="'+i+'"':'',id>=0?'Remove':'')).join('')+'</div><h3>Backpack · Click to equip</h3><div class="cells">'+Array.from({length:Math.max(15,bag.length)},(_,n)=>{
   const id=bag[n],it=items[id]
   if(!it)return '<div class="slot empty"></div>'
   const old=items[st.gear[it.slot]]
   const label=tiers[it.tier]+' · '+slots[it.slot]+' · '+(it.power-(old?.power||0))+' power · '+50*(it.life-(old?.life||0))+' HP change'
   return '<button class="slot" title="'+label+'" style="color:'+colors[it.tier]+'" data-cmd="equip" data-id="'+id+'"><strong>'+ico[it.slot]+'</strong>'+it.name+'</button>'
 }).join('')+'</div>'+(bag.length?'':'<p>New gear fills empty slots. Extra pieces appear here. Duplicates turn into gold.</p>')+supplies(s)
 const stable='<h3>Stable</h3>'+['Bay horse · Free at level 1','Starstripe tiger · Lv 1 · 5 gold'].map((label,i)=>'<button class="item" data-cmd="stable" data-id="'+(i+1)+'" '+(st.mounts&(i+1)?'disabled':'')+'>'+label+'<strong>'+(st.mounts&(i+1)?i?'Learned · U':'Learned · V':'Learn')+'</strong></button>').join('')
 el('vendor').innerHTML='<h1>Faction quartermaster</h1><p>Pick up a free combat set. Open your backpack with B to compare and equip each piece. Quartermaster gear cannot be traded.</p>'+['Vanguard · Starter set','Arena champion · Epic set'].map((name,i)=>'<button class="item" data-cmd="kit" data-id="'+i+'" '+(kits[i].every(id=>st.bag.includes(id))?'disabled':'')+'>'+name+'<strong>'+(kits[i].every(id=>st.bag.includes(id))?'Owned':'Claim')+'</strong></button>').join('')+stable+'<h3>Skyreach Crossing</h3><p>Press Enter outside this menu to join or leave. Capture three flags to win. Team up against the Iron Legion in level 5–9 or 10–19 matches.</p>'
 el('forge').innerHTML='<h1>Tomas’s forge</h1><button data-cmd="repair" class="textButton" '+(st.condition===100?'disabled':'')+'>Repair gear · '+st.condition+'% durability · '+cost(st.condition)+'g</button>'+supplies(s)+'<p>Grow sunwheat in the eastern fields. Monsters supply ore and bosses supply cores. Everyone in this realm uses the same stores.</p><h3>Craft with village supplies</h3>'+recipes.map((r,i)=>{
  const have=st.bag.includes(r.id)
  const can=!have&&s.village.grain>=r.grain&&s.village.ore>=r.ore&&s.village.core>=r.core
  return '<button class="item" style="--t:'+colors[items[r.id]?.tier??1]+'" data-cmd="craft" data-id="'+i+'" '+(can?'':'disabled')+'><i>'+(r.id===-1?'✚':'⚔')+'</i><span><b>'+r.label+'</b><small>'+r.grain+' wheat'+(r.ore?' · '+r.ore+' ore':'')+(r.core?' · '+r.core+' cores':'')+'</small></span><strong>'+(have?'Owned':'Craft')+'</strong></button>'
 }).join('')+'<h3>Merchant &nbsp; · &nbsp; '+st.gold+' gold</h3><div class="items">'+wares.map((w,i)=>item(w.id,items[w.id].slot,'data-cmd="buy" data-id="'+i+'" '+(st.bag.includes(w.id)||w.cost>st.gold?'disabled':''),st.bag.includes(w.id)?'Owned':w.cost+'g')).join('')+'</div>'
 el('forge').innerHTML+=stable
 const can=dist(s.body,mira)<4&&(j===0||j===6)
 el('quest').innerHTML='<h1>'+tracks[j].name+'</h1><p>'+(j===0?'Mira · “The old bell went silent. Clear the beasts on the west road, then take back the two bellstones. Without their song, the titans will never rest.”':j===7?'The valley rings again. Farm upgrades for your village and hunt for legendary loot.':tracks[j].detail+'. Follow the arrow or press G to turn toward the objective.')+'</p>'+
 tracks.slice(1,7).map((t,i)=>'<div class="questrow '+(i+1===j?'active':'')+'">'+(i+1<j?'✓':i+1===j?'➤':'◇')+' &nbsp; '+t.detail+'</div>').join('')+
 '<p>Press K for daily quests and travel routes.</p><p class="prize">Reward · Heart of Dawn, 300 gold and 240 XP</p><button class="primary" data-cmd="'+(can?'quest':'close')+'">'+(can?j===0?'Accept quest':'Claim reward':j===7?'Return':'Track objective')+'</button>'
}
const markers=Array.from({length:12},()=>{
 const o=document.createElement('div');o.className='tag';el('tags').append(o);return o
})
export function adventureHud(s:Snap,yaw:number,cam:Camera){
 const p=s.body,st=s.stats,d=s.village,j=stage(st,st.kills),c=region(p),goal=route(s)
 el('level').textContent='Lv. '+level(st.xp)
 el('xp').textContent=level(st.xp)<19?st.xp%100+' / 100 XP':'Max'
 el('potions').textContent=String(st.flasks)
 el('fireCD').textContent=s.cds[0]?Math.ceil(s.cds[0]/30)+'':''
 el('frostCD').textContent=s.cds[1]?Math.ceil(s.cds[1]/30)+'':''
 el('location').textContent=c?caves[c-1].name:dist(p,{x:0,z:78})<31?'Bellhaven':inWilderness(p)?'☠ Wilderness · Lv '+wildLevel(p)+(st.skull?' · SKULLED':''):p.x>160?'Cinder Spine':p.z>170?'South Downs':p.x>50&&p.z<0?'Violet Hollow':p.x< -50?'Crownwood':'Verdant Reach'
 if(dist(p,outpost)<30)el('location').textContent='Ironwatch'
 else if(!inWilderness(p)&&p.x<1000&&p.z<-102)el('location').textContent+=' · ⚠ Wilderness Ditch Ahead'
 else if(!inWilderness(p)&&contested(p))el('location').textContent+=' · Wilds'
 el('location').style.color=inWilderness(p)?'#ff6a5c':''
 el('huntTitle').textContent=tracks[j].name
 const detail=c&&goal.z===29?'Leave the cave':j===1?'Roaming beasts  '+st.wild+' / 2':j===7?'Find more treasure':tracks[j].detail
 if(waypoint!==-1){
   el('huntTitle').textContent=waypoint>=0?hunts[waypoint].name:['Mira','Sunwheat farm','Tomas’s forge','Moonstone Grotto','Cinder Vault','☠ Wilderness Ditch'][-waypoint-2]
   el('task').textContent=c?'Exit the cave':'G to face · K for routes'
 }else el('task').textContent=detail
 const angle=Math.atan2(goal.x-p.x,p.z-goal.z)-yaw
 el('needle').style.transform='rotate('+(angle-Math.PI/2)+'rad)'
 el('range').textContent=Math.round(dist(p,goal))+' m'
 const at=(a:Point,range:number)=>dist(p,a)<range
 let hint=''
 const plot=plots.findIndex(t=>at(t,1.55))
 if(s.drops.some(([id,item,x,z])=>at({x,z},5)))hint='Loot gear'
 else if(c&&at(exit(c-1),4))hint='Exit to the valley'
 else if(!c&&caves.some(t=>at(t,3.8)))hint='Enter cave'
 else if(at(quartermasters[st.side],4))hint='Gear and mounts'
 else if(at(mira,4))hint='Speak with Mira'
 else if(at(smith,4))hint='Craft or trade'
 else if(plot>=0)hint=!d.fields[plot]?'Plant sunwheat':d.fields[plot]<0?'Harvest sunwheat':'Growing · '+Math.ceil(d.fields[plot]/30)+'s'
 else if(chests.some((t,i)=>at(t,3.5)&&!(st.mask&(1<<i))))hint='Open chest'
 el('prompt').hidden=!hint||!!st.down
 if(hint)el('prompt').innerHTML='<kbd>E</kbd> '+hint
 let shown=0
 function mark(pt:Point,y:number,title:string,primary=false){
  if(shown>=markers.length)return
  const q=v(pt.x,ground(pt.x,pt.z)+y,pt.z).project(cam)
  if(q.z>1||q.z< -1||Math.abs(q.x)>.89||Math.abs(q.y)>.77)return
  const tag=markers[shown++];tag.hidden=false;tag.textContent=title
  tag.classList.toggle('main',primary);tag.style.left=(q.x+1)*50+'%';tag.style.top=(1-q.y)*50+'%'
 }
 if(at(quartermasters[st.side],20))mark(quartermasters[st.side],3.1,'Quartermaster')
 if(at(mira,30))mark(mira,3.18,j===0||j===6?'!  Mira':'Mira',j===0||j===6)
 if(at(smith,24))mark(smith,3.22,'Tomas · Forge')
 if(at(plots[4],31))mark(plots[4],2.6,'Sunwheat farm')
 if(c)mark(exit(c-1),4,'Exit')
 else for(const cv of caves)if(at(cv,48))mark(cv,5.5,cv.name)
 for(const [,item,x,z] of s.drops)if(at({x,z},24))mark({x,z},1.7,'◆ '+items[item].name,true)
 for(const [n,x,z,hp,angle,warn] of s.mobs){
  const k=dens[n][2],pt={x,z}
  if(at(pt,k>2?42:18))mark(pt,k===4?6.1:k===3?5.9:k===2?3.4:2.65,(k>=3?'★ ':'')+beasts[k].name+'  '+hp*50+(warn>0?k===3||k===7?' · Jump':' · Dodge':''))
 }
 for(;shown<markers.length;shown++)markers[shown].hidden=true
 const roster=s.party.join('|')
 if(roster===partyKey)return
 partyKey=roster
 el('people').innerHTML=s.party.length?s.party.map(([id,name,hp,life])=>'<div>'+name+' <b>'+hp*50+'/'+life*50+'</b></div>').join('')+'<button id="leave">Leave party</button>':''
}
