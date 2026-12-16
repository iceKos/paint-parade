// One render clock for models, shadows, labels and effects. Never predict beyond
// the server's last position. Incoming snapshots stay untouched for scoring and input.
export class Motion{
  constructor(hz){
    this.period=1000/hz
    this.samples=[]
  }
  accept(state,now,reset=false){
    const previous=this.state
    const snap=reset||!previous||state.tick<=0||state.tick<=previous.tick||
      state.tick-previous.tick>3||now-this.time>4*this.period
    // Keep only the latest target. When several packets arrive together,
    // spread their combined movement across the observed delivery interval.
    const gap=now-this.time
    const early=!snap&&gap<this.blend
    const origin=early?this.frame(now):previous
    if(snap)this.blend=this.period
    else if(gap>this.period*1.5)this.blend=Math.min(gap,this.period*2.7)
    else if(gap>=this.period*.35)this.blend=this.period
    this.time=now
    this.state=state
    this.view={...state,cars:state.cars.map((p,i)=>{
      const old=origin?.cars[i]
      this.samples[i]=snap||old?.id!==p.id?p:old
      return {...p}
    })}
  }
  frame(now){
    const alpha=Math.max(0,Math.min(1,(now-this.time)/this.blend))
    if(alpha===1)return this.state
    for(let i=0;i<this.view.cars.length;i++){
      const a=this.samples[i],b=this.state.cars[i],out=this.view.cars[i]
      out.x=a.x+(b.x-a.x)*alpha
      out.y=a.y+(b.y-a.y)*alpha
    }
    return this.view
  }
}
