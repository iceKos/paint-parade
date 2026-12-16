// World coordinates use the original one-unit floor tiles.
export const subdivision=4, area=subdivision**2
export const width=19*subdivision,height=16*subdivision,size=width*height
export const cells=Array.from({length:size},(_,i)=>{
  const col=i%width,row=Math.floor(i/width)
  return {i,x:(col+.5)/subdivision-9.5,y:(row+.5)/subdivision-8,
    tile:Math.floor(row/subdivision)*19+Math.floor(col/subdivision)}
})

// Each positive integer holds run length minus one, a 13-bit start and 3-bit owner.
// Zero is a valid value (clear cell 0). Only advance the baseline on queued frames.
export function changes(board,baseline,advance=true){
  const runs=[]
  for(let i=0;i<size;){
    const owner=board[i]
    if(baseline[i]===owner){i++;continue}
    const start=i
    do{i++}while(i<size&&board[i]===owner&&baseline[i]!==owner)
    if(advance)baseline.fill(owner,start,i)
    runs.push(((i-start-1)<<16)|(start<<3)|owner)
  }
  return runs
}

export function applyPaint(board,runs){
  for(const code of runs){
    const start=(code>>>3)&8191
    board.fill(code&7,start,start+1+(code>>>16))
  }
}

// Walk the exposed sides of each cell clockwise, with paint on the right.
// A hole winds the opposite way. At diagonal contacts keep the two islands separate.
const stride=width+1
const steps=[1,stride,-1,-stride]
const offsets=[0,1,stride+1,stride]
const adjacent=[-width,1,width,-1]
function neighbor(i,d){
  if((d===1&&i%width===width-1)||(d===3&&i%width===0))return -1
  return i+adjacent[d]
}
const edges=new Uint8Array(size)
// With a pool the callback consumes points synchronously, before the next loop.
export function tracePaint(board,drawLoop,pool){
  for(let i=0;i<size;i++){
    const owner=board[i]
    if(!owner){edges[i]=0;continue}
    const x=i%width,y=Math.floor(i/width)
    let mask=0
    if(!y||board[i-width]!==owner)mask|=1
    if(x===width-1||board[i+1]!==owner)mask|=2
    if(y===height-1||board[i+width]!==owner)mask|=4
    if(!x||board[i-1]!==owner)mask|=8
    edges[i]=mask
  }
  for(let start=0;start<size;start++)while(edges[start]){
    const owner=board[start],first=31-Math.clz32(edges[start])
    let i=start,d=first,v=i+Math.floor(i/width)+offsets[d]
    const points=[]
    do{
      const x=v%stride,y=Math.floor(v/stride)
      // Keep junctions fixed so different owners trace the same border in reverse.
      let pin=x===0||y===0||x===width||y===height
      if(!pin){
        const k=y*width+x
        const a=board[k-width-1],b=board[k-width],c=board[k],e=board[k-1]
        pin=(a!==b)+(b!==c)+(c!==e)+(e!==a)>2
      }
      const point=pool?.[points.length]
      if(point){
        point.x=point.ox=x
        point.y=point.oy=y
        point.pin=pin
        point.i=i
        point.d=d
        points.push(point)
      }else{
        const created={x,y,ox:x,oy:y,pin,i,d}
        pool?.push(created)
        points.push(created)
      }
      edges[i]&=~(1<<d)
      v+=steps[d]
      const right=(d+1)%4
      const side=neighbor(i,right)
      if(board[side]!==owner)d=right
      else{
        const diagonal=neighbor(side,d)
        if(board[diagonal]===owner){
          i=diagonal
          d=(d+3)%4
        }else i=side
      }
    }while(i!==start||d!==first)
    smoothLoop(points)
    drawLoop(owner,points)
  }
}

function smoothLoop(points){
  const n=points.length
  for(let pass=0;pass<6;pass++){
    let prevX=points[n-1].x,prevY=points[n-1].y
    const firstX=points[0].x,firstY=points[0].y
    for(let j=0;j<n;j++){
      const p=points[j],next=points[j+1]
      const x=p.x,y=p.y
      if(!p.pin){
        p.x=(prevX+2*x+(next?.x??firstX))*.25
        p.y=(prevY+2*y+(next?.y??firstY))*.25
        // Preserve isolated dots and narrow strips.
        const dx=p.x-p.ox,dy=p.y-p.oy
        const dist2=dx*dx+dy*dy
        if(dist2>.45**2){
          const scale=.45/Math.sqrt(dist2)
          p.x=p.ox+dx*scale
          p.y=p.oy+dy*scale
        }
      }
      prevX=x;prevY=y
    }
  }
}
