let ctx: AudioContext | undefined,
  master: GainNode,
  beat = 0
export let muted = localStorage.bellwakeSound === 'off'
export function toggle() {
  muted = !muted
  localStorage.bellwakeSound = muted ? 'off' : 'on'
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.05)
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
    setInterval(() => {
      if (document.hidden || muted) return
      const bass = [146.83, 110, 130.81, 98][Math.floor(beat / 8) % 4]
      if (beat % 8 === 0) {
        tone(bass, 5, 0.077)
        tone(bass * 1.5, 4, 0.045)
      }
      const n = [2, 3, 0, 4, 4.5, 0, 3, 0, 2, 0, 0, 6, 4, 3, 0, 0][beat++ % 16]
      if (n) {
        tone(bass * n, 2, 0.047)
        tone(bass * n * 2, 1, 0.016)
      }
    }, 560)
  }
  if (ctx.state === 'suspended') void ctx.resume()
}
