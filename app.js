const settings=[['Threshold',1,254,128],['Image size',40,160,100],['Detail',25,140,90],['Contrast',40,200,100],['Local contrast',0,100,55],['Horizontal',-45,45,0],['Vertical',-45,45,0]]
const sliders=settings.map(([title,min,max,value])=>{
 const label=document.createElement('label')
 label.innerHTML='<div class="row setting">'+title+'<output></output></div><input aria-label="'+title+'" type="range" min="'+min+'" max="'+max+'" value="'+value+'">'
 controls.append(label)
 return label.querySelector('input')
})
const src=document.createElement('canvas'),ctx=src.getContext('2d',{willReadFrequently:true})
src.width=src.height=700
const g=preview.getContext('2d')
const grain=g.createImageData(1400,1000)
for(let i=0;i<grain.data.length;i+=4){
 grain.data[i]=grain.data[i+1]=grain.data[i+2]=Math.random()*255
 grain.data[i+3]=16
}
const texture=document.createElement('canvas')
texture.width=1400;texture.height=1000
texture.getContext('2d').putImageData(grain,0,0)
// A paper cell can only block or pass light. Encode intermediate tones
// by varying the width of connected strips in panel coordinates.
const mode=document.createElement('select')
mode.setAttribute('aria-label','Image processing')
mode.style.cssText='width:100%;background:#292b2e;color:white;border:1px solid #555;border-radius:8px;padding:10px;font:inherit;margin-top:16px'
for(const [value,title] of Object.entries({auto:'Auto detect',comic:'Color illustration · outlines',photo:'Photo · shaded strips',ink:'Artwork · local contrast',manual:'Manual threshold'})){
 mode.add(new Option(title,value))
}
const hint=document.createElement('small')
hint.style.cssText='display:block;margin-top:8px'
const portrait=document.createElement('button')
portrait.textContent='Anime portrait preset'
portrait.style.cssText='width:100%;margin-top:10px'
portrait.onclick=()=>{
 mode.value='comic'
 invert.checked=false
 // Put the center of the source below the 1/7-width opaque base.
 ;[128,78,120,110,65,0,11].forEach((v,i)=>sliders[i].value=v)
 positionBox.open=true
 render()
}
controls.prepend(mode,hint,portrait)
const positionBox=document.createElement('details')
positionBox.style.marginTop='18px'
positionBox.innerHTML='<summary style="cursor:pointer">Image position</summary><small>Move important details away from the solid center square.</small>'
for(const slider of sliders.slice(5))positionBox.append(slider.parentElement)
controls.append(positionBox)
// Keep the square projection visible as the sidebar expands.
const stage=preview.parentElement
stage.style.background='#24150f'
new ResizeObserver(()=>{
 const ratio=stage.clientWidth/stage.clientHeight
 preview.style.objectFit=ratio<.9||ratio>1.58?'contain':'cover'
}).observe(stage)

function processImage(data,contrast,boost){
 const size=700, count=size*size
 const levels=new Float32Array(count),hist=new Uint32Array(256)
 let total=0,saturated=0,flatColor=0
 for(let i=0;i<count;i++){
  const p=i*4
  if(!data[p+3])continue
  const v=Math.round(.299*data[p]+.587*data[p+1]+.114*data[p+2])
  if(Math.max(data[p],data[p+1],data[p+2])-Math.min(data[p],data[p+1],data[p+2])>55){
   saturated++
   if(i%size>=4&&i>=4*size&&colorDistance(p,p-16)<14&&colorDistance(p,p-16*size)<14)flatColor++
  }
  levels[i]=v
  hist[v]++
  total++
 }
 function percentile(f){
  let left=total*f
  for(let i=0;i<256;i++)if((left-=hist[i])<=0)return i
  return 255
 }
 let lo=percentile(.01),hi=percentile(.99)
 if(hi-lo<12){lo=0;hi=255}
 let middle=0
 for(let i=0;i<256;i++)if(i>lo+.1*(hi-lo)&&i<hi-.1*(hi-lo))middle+=hist[i]
 function colorDistance(a,b){
  return Math.max(Math.abs(data[a]-data[b]),Math.abs(data[a+1]-data[b+1]),Math.abs(data[a+2]-data[b+2]))
 }
 const illustration=saturated>total*.14&&flatColor>saturated*.55
 const style=mode.value==='auto'?(illustration?'comic':middle>total*.18?'photo':'ink'):mode.value
 hint.textContent={comic:'Color illustration · Keeps ink and color boundaries. Use the portrait preset if the center hides the face.',photo:'Photo · Varying strip widths simulate shades. Lower detail for easier cutting.',ink:'Artwork · Local contrast brings out lines in light and dark areas.',manual:'Manual · One brightness cutoff for the whole image.'}[style]
 // Summed-area table for constant-time neighborhood averages.
 const sums=new Float64Array(701*701)
 function integrate(){
  for(let y=0;y<size;y++){
   let row=0
   for(let x=0;x<size;x++){
    row+=levels[y*size+x]
    sums[(y+1)*701+x+1]=sums[y*701+x+1]+row
   }
  }
 }
 function mean(x,y,r){
  const a=Math.max(0,x-r),b=Math.min(size,x+r+1)
  const c=Math.max(0,y-r),d=Math.min(size,y+r+1)
  return (sums[d*701+b]-sums[c*701+b]-sums[d*701+a]+sums[c*701+a])/((b-a)*(d-c))
 }
 for(let i=0;i<count;i++){
  const alpha=data[4*i+3]/255
  let v=levels[i]
  if(style!=='manual')v=Math.max(0,Math.min(255,(v-lo)*255/(hi-lo)))
  levels[i]=alpha*(invert.checked?255-v:v)+(1-alpha)*255
 }
 integrate()
 if(style!=='manual'){
  for(let i=0;i<count;i++){
   const v=levels[i],avg=mean(i%700,Math.floor(i/700),20)
   if(style==='comic'){
    // Trace the darker side of a color transition, including hues of similar luminance.
    const p=i*4,x=i%size
    let edge=0
    if(data[p+3]>200&&x>=2&&x<size-2&&i>=2*size&&i<count-2*size){
     for(const q of [p-8,p+8,p-8*size,p+8*size]){
      const delta=(data[q]-data[p])*.299+(data[q+1]-data[p+1])*.587+(data[q+2]-data[p+2])*.114
      if(data[q+3]&&delta*(invert.checked?-1:1)>=0)edge=Math.max(edge,colorDistance(p,q)-24)
     }
    }
    const darken=Math.max(edge*1.55,(avg-v)*2.6,0)*boost/65
    levels[i]=Math.max(0,Math.min(255,128+(v-128)*contrast/100-darken))
    continue
   }
   const local=(v-avg)*boost/100*(style==='ink'?2.6:2.1)
   levels[i]=Math.min(255,Math.max(0,128+(v-128)*contrast/100+local))
  }
  integrate()
 }
 return {style,mean,levels}
}

// Find paths to the base minimizing the number of white gaps to bridge.
// Moving through existing paper costs zero, adding a paper cell costs one.
function attach(cells,n){
 const len=cells.length,dist=new Int32Array(len).fill(len+1)
 const parent=new Int32Array(len).fill(-1)
 const q=new Int32Array(4*len)
 let head=2*len,tail=head
 function visit(a,from,cost){
  const next=cost+1-cells[a]
  if(next>=dist[a])return
  dist[a]=next;parent[a]=from
  if(cells[a])q[--head]=a
  else q[tail++]=a
 }
 for(let a=0;a<n;a++)visit(a,-1,0)
 while(head<tail){
  const a=q[head++],cost=dist[a]
  if(a+n<len)visit(a+n,a,cost)
  if(a>=n)visit(a-n,a,cost)
  if(a%n)visit(a-1,a,cost)
  if(a%n<n-1)visit(a+1,a,cost)
 }
 const done=new Uint8Array(len)
 for(let i=len-1;i>=0;i--)if(cells[i]){
  for(let a=i;a>=0&&!done[a];a=parent[a])done[a]=cells[a]=1
 }
}
function render(){
 const [threshold,zoom,n,contrast,boost,panX,panY]=sliders.map((s,i)=>{
 s.previousElementSibling.querySelector('output').value=s.value+(i===1||i>=5?'%':'')
 return +s.value
 })
 if(!thumb.naturalWidth)return
 ctx.clearRect(0,0,700,700)
 const scale=7*zoom/Math.max(thumb.naturalWidth,thumb.naturalHeight)
 const w=thumb.naturalWidth*scale,h=thumb.naturalHeight*scale
 ctx.drawImage(thumb,(700-w)/2+7*panX,(700-h)/2+7*panY,w,h)
 const pixels=ctx.getImageData(0,0,700,700).data
 const {style,mean,levels}=processImage(pixels,contrast,boost)
 for(const slider of sliders.slice(3,5))slider.parentElement.hidden=style==='manual'
 const glow=g.createRadialGradient(700,500,0,700,500,730)
 ;['#ffe6a1','#ffbe55','#cb6920','#59280f','#24150f'].forEach((color,i)=>glow.addColorStop(i/4,color))
 g.fillStyle=glow;g.fillRect(0,0,1400,1000)
 g.save();g.translate(700,500);g.scale(2.52,2.52)
 g.fillStyle='#30180e';g.fillRect(-25,-25,50,50)
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" font-family="Arial,sans-serif" fill="#222"><text x="20" y="20" font-size="6" font-weight="bold">Umbra / Paper shadow lamp</text><text x="20" y="28" font-size="3.6">A4   /   Print at actual size   /   50 × 50 × 60 mm assembled</text>'
 const rows=Math.round(n*1.2),dx=50/n,dy=60/rows
 let dark=0
 for(let side=0;side<4;side++){
  // Project from the on-axis LED at 70 mm through each panel cell.
  const cells=new Uint8Array(n*rows)
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
   const k=70/(70-(j+.5)*dy)
   let x=((i+.5)*dx-25)*k,y=-25*k
   for(let r=0;r<side;r++) [x,y]=[-y,x]
   // Average across the expanding footprint near the open rim.
   const radius=Math.min(14,Math.floor(dx*k*.75))
   const px=Math.floor(350+2*x),py=Math.floor(350+2*y)
   let value=mean(px,py,radius)
   if(style==='comic'){
    // Sample thin ink across the projected cell instead of only at its center.
    const r=Math.min(10,Math.max(1,Math.round(dx*k*.85)))
    let darkest=value
    for(let yy=Math.max(0,py-r);yy<=Math.min(699,py+r);yy++)
     for(let xx=Math.max(0,px-r);xx<=Math.min(699,px+r);xx++)
      darkest=Math.min(darkest,levels[yy*700+xx])
    value=.42*value+.58*darkest
   }
   if(style==='photo'){
    const density=Math.min(1,Math.max(0,.5+(threshold-value)/205))
    const stripe=Math.abs((i%3)-1)
    cells[j*n+i]=density>(stripe===0 ? .16 : i%3===0 ? .50 : .84)
   }else cells[j*n+i]=value<threshold
  }
  attach(cells,n)
  let cuts='',fill=''
  const line=(x,y,u,v)=>'M'+x+' '+y+'L'+u+' '+v
  g.beginPath()
  for(let j=0;j<rows;j++){
   const y=-25-j*dy,v=y-dy,k=70/(70-j*dy),l=70/(70-(j+1)*dy)
   for(let i=0;i<n;i++){
    const a=j*n+i,x=i*dx-25,u=x+dx
    if(cells[a]){
     dark++
     g.moveTo(x*k,-25*k);g.lineTo(u*k,-25*k);g.lineTo(u*l,-25*l);g.lineTo(x*l,-25*l);g.closePath()
    }else{
     if(!i||cells[a-1]){
      let end=i+1
      while(end<n&&!cells[j*n+end])end++
      const width=(end-i)*dx
      fill+='M'+x+' '+y+'h'+width+'v-'+dy+'h-'+width+'Z'
     }
     if(!j||cells[a-n])cuts+=line(x,y,u,y)
     if(cells[a+n])cuts+=line(x,v,u,v)
     if(i&&cells[a-1])cuts+=line(x,y,x,v)
     if(i<n-1&&cells[a+1])cuts+=line(u,y,u,v)
    }
   }
  }
  g.fill();g.rotate(Math.PI/2)
  svg+='<g transform="translate(105 125) rotate('+side*90+')"><path stroke="#aaa" stroke-width=".03" fill="#aaa" d="'+fill+'"/><path stroke="#111" stroke-width=".17" fill="none" d="'+cuts+'M-25 -25V-85H25V-25"/><path stroke="#444" stroke-width=".2" stroke-dasharray="1 1" d="M-25 -25H25"/></g>'
 }
 g.restore()
 g.filter='blur(2px)';g.drawImage(preview,0,0);g.filter='none'
 g.drawImage(texture,0,0)
 svg+='<g text-anchor="middle" font-size="4"><text x="105" y="121">↑ UP</text><text x="105" y="130">WALL BASE</text></g><g font-size="4"><text x="20" y="226">1   Remove gray areas. Cut solid outlines. Keep white paper.</text><text x="20" y="235">2   Fold remaining panels toward you on dashed lines, 90°.</text><text x="20" y="244">3   Tape adjacent edges. Mount the base on the wall, arrow up.</text><text x="20" y="253">4   Center a cool point LED 10 mm outside the rim, facing the wall.</text><text x="20" y="262">     Use a dark room. Never use a flame or hot bulb.</text><path stroke="#111" stroke-width=".3" d="M20 275v4m0 -2h50m0 -2v4"/><text x="75" y="278">50 mm</text></g></svg>'
 paper.innerHTML=net.innerHTML=svg.replace(/-?\d+\.\d{4,}(?:e-\d+)?/g,m=>+Number(m).toFixed(3))
 caption.textContent=!dark?'No silhouette. Adjust threshold.':dark===4*n*rows?'No openings. Adjust threshold.':net.hidden?'Simulated projection':'Gray = remove · Dashed = fold'
}
let pending
function refresh(){cancelAnimationFrame(pending);pending=requestAnimationFrame(render)}
sliders.forEach(s=>s.oninput=refresh)
mode.onchange=invert.onchange=refresh
reset.onclick=()=>{sliders.forEach(s=>s.value=s.defaultValue);invert.checked=false;mode.value='auto';render()}
shadow.onclick=sheet.onclick=e=>{
 net.hidden=e.currentTarget===shadow
 preview.hidden=!net.hidden
 sheet.classList.toggle('active',!net.hidden)
 shadow.classList.toggle('active',net.hidden)
 render()
}
download.onclick=()=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([paper.innerHTML],{type:'image/svg+xml'}))
 link.download='umbra-a4.svg';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
file.onchange=async()=>{
 const f=file.files[0];if(!f)return
 const img=new Image()
 img.src=URL.createObjectURL(f)
 try{await img.decode()}catch{URL.revokeObjectURL(img.src);alert('Please choose a valid image.');return}
 URL.revokeObjectURL(thumb.src)
 thumb.src=img.src;filename.textContent=f.name;meta.textContent=img.naturalWidth+' × '+img.naturalHeight+' px'
 file.value=''
}
thumb.onload=render
thumb.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzYwIiBoZWlnaHQ9IjM2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB2aWV3Qm94PSItMTgwIC0xODAgMzYwIDM2MCI+CjxnIGlkPSJ3aW5nIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPgo8cGF0aCBkPSJNMyA0UTE1IC02MyAxMDcgLTEwNEMxNjUgLTEzMSAxNjYgLTEwOCAxNTEgLTY3QzE0NiAtNTUgMTU0IC00OCAxNDAgLTM3UTE0MSAtMjAgMTE3IC0xMlExMTUgMSA3OSA5UTEyNCAxMiAxMTMgMzhRMTIwIDUxIDk5IDYyUTEwNiA3OSA4NSA4MVE3MiAxMDQgNjUgOTFMNzMgMTI2UTcwIDEzOSA2MiAxMjRMNDggOTVRMTYgMTAwIDQgMjhaCk0xNSAtMThRMzcgLTY4IDExMSAtOTVRNjcgLTYzIDE1IC0xOFogTTI0IC0xNVE5NCAtODQgMTA0IC02OVExMTAgLTU1IDI0IC0xNVogTTI0IC05UTExMCAtNTEgOTggLTMxUTk0IC0yMCAyNCAtOVogTTI4IC00UTEwNiAtMjIgODUgLThRNzAgMSAyOCAtNFoKTTIxIDEzUTk3IDkgODggMjNRNzggMzQgMjEgMTNaIE0xOCAxOFE4OSAzNiA3MyA0OVE2MiA1OCAxOCAxOFogTTE2IDIzUTcwIDYxIDUyIDcwUTM4IDc0IDE2IDIzWiBNMTMgMzFRNDAgNzQgMzAgNzNRMjEgNzIgMTMgMzFaIi8+CjxwYXRoIGQ9Ik0zIC0xNlEyMCAtNjEgMzYgLTY1IiBmaWxsPSJub25lIiBzdHJva2U9ImJsYWNrIiBzdHJva2Utd2lkdGg9IjMiLz48Y2lyY2xlIGN4PSIzNiIgY3k9Ii02NSIgcj0iNCIvPgo8ZyBmaWxsPSJ3aGl0ZSI+PGVsbGlwc2UgY3g9IjEzMyIgY3k9Ii04NyIgcng9IjciIHJ5PSIxMSIvPjxjaXJjbGUgY3g9IjEyMiIgY3k9Ii02MCIgcj0iOCIvPjxjaXJjbGUgY3g9IjExNiIgY3k9Ii0zOSIgcj0iNiIvPjxjaXJjbGUgY3g9IjEwMyIgY3k9Ii0yMCIgcj0iNCIvPjxjaXJjbGUgY3g9Ijk2IiBjeT0iNDEiIHI9IjYiLz48Y2lyY2xlIGN4PSI4MSIgY3k9IjYyIiByPSI3Ii8+PGNpcmNsZSBjeD0iNjAiIGN5PSI3OCIgcj0iNSIvPjwvZz48L2c+Cjx1c2UgaHJlZj0iI3dpbmciIHRyYW5zZm9ybT0ic2NhbGUoLTEgMSkiLz48ZWxsaXBzZSByeD0iOSIgcnk9IjUzIiBjeT0iMTciLz48Y2lyY2xlIGN5PSItMjIiIHI9IjkiLz48L3N2Zz4K'
