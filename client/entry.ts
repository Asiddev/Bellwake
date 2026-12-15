import {teams} from '../shared/arena'
import {classes} from '../shared/guild'
export type Character={name:string,side:number,race:number,job:number,skin:number}
const el=(id:string)=>document.getElementById(id)!
const field=(id:string)=>el(id) as HTMLInputElement
const hex=(a:ArrayBuffer)=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('')
const bytes=(s:string)=>new TextEncoder().encode(s)
async function proof(password:string,salt:string){
 const material=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),hash:'SHA-256',iterations:300000},material,256))
}
// Demo profiles live only in this browser. Never send the form or password to a realm.
export function enter(preview:(c:Character)=>void){
 const start:Character={name:'Rowan',side:0,race:0,job:1,skin:0}
 let key='',record:{salt:string,hash:string,character?:Character}|undefined
 let pending=false
 const entry=el('entry')
 entry.hidden=false
 function refresh(){
  for(const b of entry.querySelectorAll<HTMLButtonElement>('[data-choice]')){
    const k=b.dataset.choice as 'skin'|'job'
    b.classList.toggle('selected',start[k]===Number(b.dataset.v))
  }
  el('startPlace').textContent=teams[start.side]+' · '+(start.side?'Emberwatch':'Bellhaven')
  const bios=[
   'Mage · Frostbolt, Fireball, Frost Nova, Pyroblast, Blink & Ice Barrier.',
   'Warrior · 5.8 m melee cleave, Sunder, Charge, Whirlwind & Execute.',
   'Druid · Wrath, Moonfire, Regrowth — shapeshift into 3D Cat & Bear forms!',
   'Hunter · 46 m Sniper Shot, jump-cast Arcane Shot, Disengage & Tame Pets!',
   'Paladin · Crusader Strike, Judgement, Hammer stun, Consecration & Divine Shield.'
  ]
  el('profession').textContent=['Mage','Warrior','Druid','Hunter','Paladin'][start.job]
  el('weaponType').textContent=['Frost & flame  ·  Crystal staff','Heavy melee  ·  Two-handed sword','Shapeshifting  ·  Grove staff','Ranged  ·  Longbow and wolf','Holy defender  ·  Warhammer'][start.job]
  el('entry').dataset.job=String(start.job)
  el('bio').textContent=bios[start.job]||bios[0]
  preview(start)
 }
 function create(){
   if(record?.character)Object.assign(start,record.character)
   start.side=start.race=0
   el('loginForm').hidden=true;el('makeHero').hidden=false;field('heroName').value=start.name
   el('showcase').hidden=false
   refresh()
 }
 el('loginForm').onsubmit=async e=>{
   e.preventDefault()
   if(pending)return
   pending=true
   try{
    const email=field('accountEmail').value.trim().toLowerCase(),password=field('accountPass').value
    if(!email||!password)throw Error('Enter a demo email and password.')
    key='bellwake.account.'+hex(await crypto.subtle.digest('SHA-256',bytes(email)))
    const raw=localStorage.getItem(key),signup=(e as SubmitEvent).submitter?.id==='createAccount'
    if(raw&&signup)throw Error('A profile already exists. Choose Sign in.')
    if(!raw&&!signup)throw Error('No profile on this browser. Choose Create account.')
    const saved=raw?JSON.parse(raw):null
    const salt=saved?.salt||hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
    const hash=await proof(password,salt)
    if(saved&&hash!==saved.hash)throw Error('The demo password does not match.')
    record=saved||{salt,hash}
    localStorage.setItem(key,JSON.stringify(record))
    field('accountPass').value=''
    create()
   }catch(e){el('authMessage').textContent=e instanceof Error?e.message:'Use a local or HTTPS browser.'}
   finally{pending=false}
 }
 el('guest').onclick=()=>{key='';record=undefined;create()}
 el('backLogin').onclick=()=>{el('showcase').hidden=true;el('makeHero').hidden=true;el('loginForm').hidden=false}
 el('makeHero').onclick=e=>{
   const b=(e.target as HTMLElement).closest<HTMLElement>('[data-choice]')
   if(b){
    const key=b.dataset.choice as 'skin'|'job'
    start[key]=Number(b.dataset.v)
    refresh()
   }
 }
 return new Promise<Character>(done=>{
   el('makeHero').onsubmit=e=>{
     e.preventDefault()
     start.name=field('heroName').value.trim()
     if(!start.name)return
     if(record&&key){record.character=start;localStorage.setItem(key,JSON.stringify(record))}
     entry.hidden=true;done(start)
   }
 })
}
