import type {Live} from "./liveMatch";

/** Original offline procedural effects. No recordings, network requests or samples. */
export class MatchAudio {
 private context?:AudioContext;
 private crowd?:AudioBufferSourceNode;
 private channel?:GainNode;
 private ambience?:GainNode;
 private lastGoal=-1;
 private lastMinute=-1;
 private active=false;

 async start(volume:number){
  const ctx=this.context??=new AudioContext();
  await ctx.resume();
  this.active=true;
  if(!this.channel){
    const channel=this.channel=ctx.createGain();channel.connect(ctx.destination);
    const ambience=this.ambience=ctx.createGain();
    const filter=ctx.createBiquadFilter();filter.type="bandpass";filter.frequency.value=630;filter.Q.value=.55;
    const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
    let sample=0;
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++){
      sample=(sample+(Math.random()*2-1)*.085)/1.085;
      data[i]=sample*(.5+.25*Math.sin(i/ctx.sampleRate*9)+.16*Math.sin(i/ctx.sampleRate*18));
    }
    const crowd=this.crowd=ctx.createBufferSource();crowd.buffer=buffer;crowd.loop=true;
    crowd.connect(filter).connect(ambience).connect(channel);crowd.start();
    ambience.gain.value=.0001;
  }
  this.volume(volume);
 }
 volume(value:number){
  if(this.channel&&this.context)this.channel.gain.setTargetAtTime(this.active?Math.max(0,value)/100*.6:0,this.context.currentTime,.04);
 }
 pause(paused:boolean,volume:number){this.active=!paused;this.volume(volume);}
 reset(){this.lastGoal=-1;this.lastMinute=-1;}
 private tone(frequency:number,gain:number,duration:number,kind:OscillatorType="sine"){
  const ctx=this.context;
  if(!ctx||!this.channel||!this.active)return;
  const osc=ctx.createOscillator(),env=ctx.createGain(),now=ctx.currentTime;
  osc.type=kind;osc.frequency.value=frequency;
  osc.frequency.exponentialRampToValueAtTime(frequency*.7,now+duration);
  env.gain.setValueAtTime(gain,now);env.gain.exponentialRampToValueAtTime(.0001,now+duration);
  osc.connect(env).connect(this.channel);osc.start();osc.stop(now+duration);
 }
 whistle(){this.tone(2580,.16,.26);}
 frame(live:Live,occupancy:number,derby:boolean){
  const ctx=this.context;
  if(!ctx||!this.active||!this.ambience||live.minute===this.lastMinute)return;
  this.lastMinute=live.minute;
  const latest=live.timeline[live.timeline.length-1];
  const goal=latest?.minute===live.minute&&(latest.kind==="goal"||latest.kind==="penalty");
  if(goal)this.lastGoal=live.minute;
  const base=.12+Math.min(1,occupancy)*.26+(derby?.14:0);
  const surge=this.lastGoal>=0&&live.minute-this.lastGoal<5?.75:0;
  this.ambience.gain.setTargetAtTime(base+surge,ctx.currentTime,.14);
  if(live.minute===0||live.minute===(live.halfEnd??45)||live.minute===(live.endMinute??90)||
    latest?.minute===live.minute&&["offside","freeKick","yellow","red"].includes(latest.kind))this.whistle();
  else if(live.pitch?.action)this.tone(live.pitch.action==="Şut"||goal?147:98,.20,.11,"triangle");
 }
 dispose(){this.crowd?.stop();void this.context?.close();}
}
