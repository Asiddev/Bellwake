let ctx: AudioContext | undefined,
  master: GainNode
export let muted = localStorage.bellwakeSound === 'off'
export function toggle() {
  muted = !muted
  localStorage.bellwakeSound = muted ? 'off' : 'on'
  if(ctx)master.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.05)
}
export function tone(f: number, d = 0.22, g = 0.26, to = f, delay = 0, type: OscillatorType = 'sine') {
  if (!ctx || muted) return
  const t = ctx.currentTime + delay,
    osc = ctx.createOscillator(),
    amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + d)
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.exponentialRampToValueAtTime(g, t + 0.016)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + d)
  osc.connect(amp).connect(master)
  osc.start(t)
  osc.stop(t + d + 0.01)
}
export function sound(kind:'hoof'|'mount'|'dismount'|'loot'|'level'|'equip'){
 if(kind==='loot'||kind==='level'){
   const notes=kind==='level'?[440,554,659,880,1108]:[1050,1575,2100]
   notes.forEach((n,i)=>tone(n,.45,.18,n*1.004,i*.086))
 }else if(kind==='hoof'||kind==='equip'){
   tone(kind==='hoof'?136:630,.105,.185,57,0,'triangle')
   tone(235,.08,.1,74,.044,'triangle')
 }else if(kind==='dismount'){
   tone(420,.17,.19,90,0,'triangle');tone(135,.16,.24,48,.1)
 }else{
   for(let i=0;i<8;i++){
    const pitch=690+Math.sin(i*1.4)*90-i*36
    tone(pitch,.21,.09,pitch*.86,i*.072,'triangle')
    tone(pitch*1.5,.15,.032,pitch*1.25,i*.072)
   }
 }
}
export function wake() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.32
    master.connect(ctx.destination)
    window.speechSynthesis?.getVoices()
    score('hope')
  }
  if (ctx.state === 'suspended') void ctx.resume()
}
const samples=new Map<string,Promise<AudioBuffer>>()
let track='',current:AudioBufferSourceNode|undefined,channel:GainNode|undefined
export let musicOn=localStorage.bellwakeMusic!=='off'
let requested='hope'
export function toggleMusic(){
 musicOn=!musicOn
 localStorage.bellwakeMusic=musicOn?'on':'off'
 score(requested)
}
function loadSample(name:string){
 if(!samples.has(name))samples.set(name,fetch('/audio/'+name+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx!.decodeAudioData(b)))
 return samples.get(name)!
}
export async function score(name:string){
 requested=name
 if(!ctx||track===(musicOn?name:''))return
 track=musicOn?name:''
 if(current&&channel){
   channel.gain.setTargetAtTime(0,ctx.currentTime,.39);current.stop(ctx.currentTime+2)
   current=undefined
 }
 if(!musicOn)return
 try{
  const pcm=await loadSample(name)
  if(track!==name||current)return
  const src=ctx.createBufferSource(),amp=ctx.createGain()
  src.buffer=pcm;src.loop=true
  src.connect(amp).connect(master)
  amp.gain.value=0;amp.gain.setTargetAtTime(.69,ctx.currentTime,.65)
  src.start();current=src;channel=amp
 }catch{track=''}
}
export async function sample(name:string,level=.74,speed=1){
 if(!ctx||muted)return
 try{
   const pcm=await loadSample(name)
   const src=ctx.createBufferSource(),amp=ctx.createGain()
   src.buffer=pcm;src.playbackRate.value=speed
   amp.gain.value=level;src.connect(amp).connect(master);src.start()
 }catch{}
}
let spokenAt=-5000
export function speak(reason:'target'|'range'|'busy'|'move'|'mana'|'rage',skin:number){
 const synth=window.speechSynthesis
 if(!synth||muted||performance.now()-spokenAt<2800||synth.speaking)return
 const voice=synth.getVoices().find(v=>v.localService&&v.lang.startsWith('en')&&(skin===1?/Zira|Samantha|Hazel/i:/David|Mark|Daniel/i).test(v.name))||synth.getVoices().find(v=>v.localService&&v.lang.startsWith('en'))
 if(!voice)return
 const line=new SpeechSynthesisUtterance({target:'I need a target.',range:"I'm out of range.",busy:"I can't do that yet.",move:'I have to stand still.',mana:'I need more mana.',rage:'I need more rage.'}[reason])
 line.voice=voice;line.volume=.46;line.rate=1.06;line.pitch=skin===1?.96:.8
 synth.speak(line);spokenAt=performance.now()
}
export function skillSound(job:number,a:string){
 const special:Record<string,string>={nova:'magic1',blink:'magic2',divine:'magic4',barrier:'magic3',charge:'battle-sword-unsheathe2',regrowth:'magic4',consecrate:'battle-spell',whirlwind:'battle-swing3',execute:'battle-sword-unsheathe2'}
 const key=special[a]||(a==='strike'?'battle-swing':job===0?(a==='fire'?'battle-magic1':'magic3'):job===1?'battle-swing3':job===3?'battle-swing':job===2?'magic2':'battle-spell')
 void sample(key,.77,a==='pyro'?.66:a==='nova'?.83:job===3?1.36:.94+Math.random()*.1)
}
