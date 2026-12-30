const settings=[['Threshold',1,254,128],['Image size',40,160,100],['Detail',25,100,75]]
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
function render(){
 const [threshold,zoom,n]=sliders.map((s,i)=>{
 s.previousElementSibling.querySelector('output').value=s.value+(i===1?'%':'')
 return +s.value
 })
 if(!thumb.naturalWidth)return
 ctx.fillStyle='white';ctx.fillRect(0,0,700,700)
 const scale=7*zoom/Math.max(thumb.naturalWidth,thumb.naturalHeight)
 const w=thumb.naturalWidth*scale,h=thumb.naturalHeight*scale
 ctx.drawImage(thumb,(700-w)/2,(700-h)/2,w,h)
 const pixels=ctx.getImageData(0,0,700,700).data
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
   const p=4*(Math.floor(350+2*x)+700*Math.floor(350+2*y))
   cells[j*n+i]=((pixels[p]*.299+pixels[p+1]*.587+pixels[p+2]*.114)<threshold)!==invert.checked
  }
  // Flood from the base. Tie each floating island back to supported card.
  const reached=new Uint8Array(cells.length)
  function flood(start){
   const stack=[start]
   while(stack.length){
    const a=stack.pop()
    if(!cells[a]||reached[a])continue
    reached[a]=1
    stack.push(a-n,a+n)
    if(a%n)stack.push(a-1)
    if(a%n<n-1)stack.push(a+1)
   }
  }
  for(let i=0;i<n;i++)flood(i)
  for(let a=n;a<cells.length;a++)if(cells[a]&&!reached[a]){
   for(let b=a-n;b>=0&&!reached[b];b-=n)cells[b]=1
   flood(a)
  }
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
     fill+='M'+x+' '+y+'h'+dx+'v-'+dy+'h-'+dx+'Z'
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
invert.onchange=refresh
reset.onclick=()=>{sliders.forEach(s=>s.value=s.defaultValue);invert.checked=false;render()}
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
