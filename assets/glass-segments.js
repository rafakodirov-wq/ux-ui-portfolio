(() => {
function spring(value,speed,goal,rate,dt){
 const distance=value-goal,decay=Math.exp(-rate*dt);
 const impulse=(speed+rate*distance)*dt;
 return [goal+(distance+impulse)*decay,(speed-rate*impulse)*decay];
}
// Port of the supplied canvas prototype. Measurements below are in its
// coordinate system (80 units per resting button height).
for(const group of document.querySelectorAll('[data-glass-segments]')){
 const buttons=[...group.querySelectorAll(':scope > button, :scope > a[href]')],canvas=document.createElement('canvas');
 const isSelected=b=>b.matches('[aria-pressed="true"],[aria-current]:not([aria-current="false"])');
 canvas.className='prototype-glass';canvas.setAttribute('aria-hidden','true');group.append(canvas);
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t;
 let W,H,CY,S,unit,slots=[],layers,slot=0,center=0,target=0,velocity=0,lift=0,stretch=0,bend=0,edgeX=0,edgeY=0;
 let grab=null,keyHold=false,raf=0,last=0;
 const darkMode=false;
 let margin=18,layoutScale=1;
 const theme=getComputedStyle(group);
 let referenceOptics;
 let panelColor,transparentPanel,selectionColor,accent,restShade;
 const position=i=>slots[i].center;
 function nearest(x){return slots.reduce((best,s,i)=>!buttons[i].disabled&&Math.abs(x-s.center)<Math.abs(x-position(best))?i:best,buttons.findIndex(b=>!b.disabled))}
 function spacing(){
   const i=slots.findIndex(s=>s.center>=center);
   if(i<=0)return slots[i===0?0:slots.length-1].width;
   const a=slots[i-1],b=slots[i];
   return mix(a.width,b.width,(center-a.center)/(b.center-a.center));
 }
 function measure(){
   const r=group.getBoundingClientRect();
   if(!group.offsetWidth || !buttons[0].offsetHeight || !r.width)return;
   layoutScale=r.width/group.offsetWidth;
   referenceOptics=group.dataset.glassSegments==='refract' || theme.getPropertyValue('--glass-optics').trim()==='refract';
   panelColor=theme.getPropertyValue('--glass-panel').trim() || '#e5ebef';
   transparentPanel=panelColor==='transparent';
   selectionColor=theme.getPropertyValue('--glass-selection').trim() || panelColor;
   accent=theme.getPropertyValue('--glass-accent').trim() || '#0086fa';
   restShade=Number(theme.getPropertyValue('--glass-rest-shade').trim() || (darkMode ? .25 : .095));
   unit=buttons[0].offsetHeight/80;
   // Reserve enough room for both the raised rim and the spring at its travel limit.
   margin=transparentPanel ? Math.ceil(48*unit+6) : 18;
   canvas.style.left=canvas.style.top=-margin+'px';
   W=(group.offsetWidth+margin*2)/unit;H=(group.offsetHeight+margin*2)/unit;CY=H/2;
   canvas.style.width=W*unit+'px';canvas.style.height=H*unit+'px';
   S=unit*Math.min(referenceOptics && layoutScale>1.02 ? 1.5 : 2,devicePixelRatio);canvas.width=Math.ceil(W*S);canvas.height=Math.ceil(H*S);
   slots=buttons.map(b=>{const box=b.getBoundingClientRect();return {center:(margin+(box.left-r.left+box.width/2)/layoutScale)/unit,width:box.width/(unit*layoutScale)}});
   slot=Math.max(0,buttons.findIndex(isSelected));
   center=target=position(slot);velocity=0;layers={scene:surface(),active:surface()};
   wake();
 }
 function compositeLens(){return !referenceOptics && (transparentPanel || layoutScale>1.02 || (window.visualViewport?.scale || 1)>1.02)}
 function drawLayers(phase){
   for(const [name,layer] of Object.entries(layers)){
     const c=layer.g;c.clearRect(0,0,W,H);
     const foregroundOnly=name==='active' && compositeLens();
     if(name==='active' && !foregroundOnly){
       c.fillStyle=transparentPanel ? 'rgba(248,251,249,'+(.60*phase)+')' : getComputedStyle(document.body).backgroundColor;
       c.fillRect(0,0,W,H);
     }
     const fill=name==='active'?selectionColor:panelColor;
     if(!foregroundOnly && fill!=='transparent'){
       panelPath(c,W-2*margin/unit,H-2*margin/unit,phase);
       c.fillStyle=fill;c.fill();
     }
     slots.forEach((s,i)=>{
       const style=getComputedStyle(buttons[i]);c.save();c.translate(s.center,CY);
       const zoom=name==='active'?1+.15*phase:1;c.scale(zoom/unit,zoom/unit);
       c.font=style.font;c.fillStyle=name==='active'?accent:style.color;c.globalAlpha=buttons[i].disabled?.45:1;
       c.textAlign='center';c.textBaseline='middle';c.fillText(buttons[i].textContent,0,0);c.restore();
     });
   }
 }
function capsule(c,x,y,w,h){c.beginPath();c.roundRect(x,y,w,h,h/2)}
function panelPath(c,width,height,phase){
 const r=height/2,flat=width/2-r,middle=W/2;
 if(phase===0){capsule(c,middle-width/2,CY-r,width,height);return}
 const vertices=[];
 function point(x,y){
   const u=Math.abs((x-center)/(spacing()*.55+Math.abs(stretch)*.18));
   const trough=Math.exp(-Math.pow(u,4)*2.1);
   const shift=phase*(darkMode?5.5:4.7)*trough*Math.pow(Math.abs(y/r),2);
   vertices.push([x,CY+y-Math.sign(y)*shift]);
 }
 for(let i=0;i<=100;i++)point(middle-flat+2*flat*i/100,-r);
 for(let i=1;i<=40;i++){const a=-Math.PI/2+Math.PI*i/40;point(middle+flat+r*Math.cos(a),r*Math.sin(a))}
 for(let i=1;i<=100;i++)point(middle+flat-2*flat*i/100,r);
 for(let i=1;i<=40;i++){const a=Math.PI/2+Math.PI*i/40;point(middle-flat+r*Math.cos(a),r*Math.sin(a))}
 c.beginPath();c.moveTo(...vertices[0]);for(let i=1;i<vertices.length;i++)c.lineTo(...vertices[i]);c.closePath();
}
function surface(){
 const el=document.createElement('canvas');
 el.width=canvas.width;el.height=canvas.height;
 const g=el.getContext('2d',{willReadFrequently:true});
 g.scale(S,S);
 return {el,g};
}
function wake(){if(!raf){last=performance.now();raf=requestAnimationFrame(step)}}
function render(){
 drawLayers(lift);
 ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(layers.scene.el,0,0);
 // Horizontal flex peaks during travel; the height peaks later as the lens lands.
 const radius=40+15*lift-10*tapFlex;
 const restHalf=spacing()/2;
 const half=restHalf+14*lift+10*tapFlex+Math.abs(stretch)*.20;
 // Composite glass on the canvas directly when transparent or magnified.
 // The moving silhouette owns its material even outside the stationary track.
 if(compositeLens()){
   ctx.save();
   ctx.scale(S,S);
   const cx=center+stretch*.18, cy=CY+bend*.18;
   capsule(ctx,cx-half,cy-radius,half*2,radius*2);
   ctx.save();
   ctx.clip();
   ctx.clearRect(0,0,W,H);
   ctx.fillStyle=selectionColor;
   ctx.fillRect(0,0,W,H);
   if(lift>.001){
     const surfaceLight=ctx.createLinearGradient(0,cy-radius,0,cy+radius);
     surfaceLight.addColorStop(0,'rgba(255,255,255,'+.70*lift+')');
     surfaceLight.addColorStop(.24,'rgba(255,255,255,'+.19*lift+')');
     surfaceLight.addColorStop(1,'rgba(255,255,255,'+.38*lift+')');
     ctx.fillStyle=surfaceLight;
     ctx.fillRect(0,0,W,H);
   }
   ctx.drawImage(layers.active.el,0,0,W,H);
   ctx.restore();
   if(lift>.001){
     ctx.strokeStyle='rgba(82,104,97,'+.25*lift+')';
     ctx.lineWidth=1/unit;
     ctx.stroke();
   }
   ctx.restore();
   return;
 }
 const straight=half-radius;
 const lensX=center;
 const left=Math.max(0,Math.floor((lensX-half-36)*S)),right=Math.min(canvas.width,Math.ceil((lensX+half+36)*S));
 const top=Math.max(0,Math.floor((CY-radius-28)*S)),bottom=Math.min(canvas.height,Math.ceil((CY+radius+35)*S));
 const width=right-left,height=bottom-top,img=layers.scene.g.getImageData(left,top,width,height),out=img.data;
 // Read only the neighbourhood reached by the refracted rays.
 const pad=Math.ceil(34*S);
 const srcX=Math.max(0,left-pad),srcY=Math.max(0,top-pad);
 const sw=Math.min(canvas.width,right+pad)-srcX,sh=Math.min(canvas.height,bottom+pad)-srcY;
 const src=layers.active.g.getImageData(srcX,srcY,sw,sh).data;
 // Inverse local deformation. Both the silhouette and its optical normals come from this same field.
 function field(x,y){const ex=(x-edgeX*.76*half)/(.8*half),ey=(y-edgeY*.70*radius)/(1.1*radius),weight=1/(1+ex*ex+ey*ey);
 const u=x-stretch*(weight-.22),v=y-bend*(weight-.22);return Math.hypot(Math.max(0,Math.abs(u)-straight),v)-radius}
 function sample(x,y,ch){x=clamp(x-srcX,0,sw-2);y=clamp(y-srcY,0,sh-2);const ix=x|0,iy=y|0,j=(iy*sw+ix)*4+ch;return mix(mix(src[j],src[j+4],x-ix),mix(src[j+sw*4],src[j+sw*4+4],x-ix),y-iy)}
 for(let j=0;j<height;j++){const y=(top+j+.5)/S-CY;for(let i=0;i<width;i++){
 const x=(left+i+.5)/S-lensX,d=field(x,y),k=(j*width+i)*4;
 if(d>0.6){if(lift>.01&&d<26){const shadow=.12*lift*Math.exp(-d/7)*clamp(.65+y/radius,0,1.5);for(let c=0;c<3;c++)out[k+c]*=1-shadow}continue}
 const nx=(field(x+.45,y)-d)/.45,ny=(field(x,y+.45)-d)/.45;
 const depth=Math.max(0,-d),edge=Math.exp(-depth/(4.8+3.6*lift)),warp=(2+19*lift)*edge-28*lift*Math.exp(-depth/2.5),split=(.22+4.6*lift)*edge;
 const sx=left+i,sy=top+j,coverage=clamp(.5-d*S,0,1);
 const spec=(.22+.77*Math.max(0,-.52*nx-.85*ny))*Math.exp(-Math.abs(depth-1.6)/1.05)*lift;
 // A grazing ray through the curved lip also sees saturated foreground marks
 // farther inside the surface. Keep their colour continuous up to the silhouette.
 const inward=(20+6*Math.abs(ny))*edge*lift*S;
 const rayX=sx-nx*inward,rayY=sy-ny*inward;
 const ri=(clamp(Math.round(rayY)-srcY,0,sh-1)*sw+clamp(Math.round(rayX)-srcX,0,sw-1))*4;
 const chroma=Math.max(src[ri],src[ri+1],src[ri+2])-Math.min(src[ri],src[ri+1],src[ri+2]);
 const grazing=clamp((chroma-35)/110,0,1)*clamp(edge*2.7,0,1)*lift;
 // Carry the translucent material and the refracted lettering through the same rays.
 const lensAlpha=transparentPanel ? mix(sample(sx+nx*warp*S,sy+ny*warp*S,3),src[ri+3],grazing) : 255;
 const blendedAlpha=mix(out[k+3],lensAlpha,coverage);
 const colorWeight=blendedAlpha ? coverage*lensAlpha/blendedAlpha : 0;
 for(let c=0;c<3;c++){const offset=(warp+(1-c)*split)*S;
 let v=sample(sx+nx*offset,sy+ny*offset,c);
 if(grazing>.001)v=mix(v,sample(rayX+nx*(c-1)*split*S,rayY+ny*(c-1)*split*S,c),grazing);
 const rest=(1-lift)*restShade;v=mix(v,darkMode?0:35,rest);
 const rim=lift*(.29*Math.exp(-depth/1.1)+.09*edge*Math.max(0,-ny));v=mix(v,darkMode?5:95,rim);v=mix(v,255,spec*(darkMode?.62:.72));out[k+c]=mix(out[k+c],v,colorWeight)}
 out[k+3]=blendedAlpha;
 }}
 ctx.putImageData(img,left,top);
}
let liftSpeed=0,stretchSpeed=0,bendSpeed=0,keepLiftUntil=0,contactX=0,contactY=0;
let tapDistance=0,tapStart=-Infinity,tapFlex=0,flexSpeed=0;
function startTravel(destination,time){
 tapDistance=Math.abs(destination-center)/spacing();
 tapStart=time;
}
function step(t){
 const dt=clamp((t-last)/1000,0,.064);last=t;
 const dragging=!!grab?.dragged;
 const pressed=!!grab||keyHold;
 const tapInFlight=t<keepLiftUntil;
 const raised=pressed||tapInFlight;
 const age=Math.max(0,(t-tapStart)/1000);
 const longTrip=clamp(tapDistance-1,0,1);
 const acceleration=clamp((age-.035)/.06,0,1);
 const tapRate=24-longTrip*(9-6.5*acceleration*acceleration*(3-2*acceleration));
 [center,velocity]=spring(center,velocity,target,dragging?76:tapRate,dt);
 const speedFraction=Math.abs(velocity)/(spacing()*3.2);
 const flexGoal=!dragging&&age<.32?clamp(speedFraction,0,1)*lift:0;
 [tapFlex,flexSpeed]=spring(tapFlex,flexSpeed,flexGoal,39,dt);
 [lift,liftSpeed]=spring(lift,liftSpeed,raised?1:0,raised?26:24,dt);
 const weight=1-Math.exp(-dt*30);
 edgeX=mix(edgeX,contactX,weight);edgeY=mix(edgeY,contactY,weight);
 const force=grab?grab.overshoot*.26:0;
 const shapeGoal=dragging?clamp(velocity*.022+force,-29,29)*lift:0;
 const bendGoal=grab?clamp((grab.y-grab.y0)*.26,-25,25):0;
 [stretch,stretchSpeed]=spring(stretch,stretchSpeed,shapeGoal,32,dt);
 [bend,bendSpeed]=spring(bend,bendSpeed,bendGoal,34,dt);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
 center=target;velocity=0;tapFlex=flexSpeed=stretch=stretchSpeed=bend=bendSpeed=0;lift=Number(pressed);liftSpeed=0;render();raf=0;return;
 }
 const moving=Math.abs(center-target)>.025||Math.abs(velocity)>.45;
 const changing=Math.abs(tapFlex-flexGoal)>.001||Math.abs(flexSpeed)>.025||Math.abs(lift-Number(raised))>.001||Math.abs(liftSpeed)>.025||
    Math.abs(stretch-shapeGoal)>.025||Math.abs(stretchSpeed)>.2||
    Math.abs(bend-bendGoal)>.025||Math.abs(bendSpeed)>.2||
    Math.abs(edgeX-contactX)+Math.abs(edgeY-contactY)>.004;
 if(!moving&&!changing&&!tapInFlight){
    center=target;velocity=0;lift=Number(raised);liftSpeed=0;
    stretch=shapeGoal;stretchSpeed=0;bend=bendGoal;bendSpeed=0;
    edgeX=contactX;edgeY=contactY;tapFlex=flexGoal;flexSpeed=0;
 }
 render();
 raf=moving||changing||tapInFlight?requestAnimationFrame(step):0;
}
function tapPulse(time,distance){
 // A short tap can start and end between two refreshes; the accent still unfolds.
 keepLiftUntil=time+155+Math.min(68,distance*.23);
}

 const coords=e=>{const r=group.getBoundingClientRect();return {x:((e.clientX-r.left)/layoutScale+margin)/unit,y:((e.clientY-r.top)/layoutScale+margin)/unit}};
 let suppressClick=false;
 group.addEventListener('pointerdown',e=>{
   if(!slots.length||grab||!e.isPrimary||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.target.closest('button')?.disabled)return;
   // Leave touch panning to the browser when the case navigation has more links than fit.
   if(e.pointerType==='touch' && group.parentElement.hasAttribute('data-overflow') &&
      !e.target.closest('[data-mobile-anchor-rail] .rz-link.active'))return;
   const {x,y}=coords(e),onLens=Math.abs(x-center)<=spacing()/2+4;
   const anchor=onLens?center:position(nearest(x));
   contactX=clamp((x-anchor)/(spacing()*.45),-1,1);contactY=clamp((y-CY)/42,-1,1);
   startTravel(anchor,performance.now());keepLiftUntil=0;grab={id:e.pointerId,x0:x,y0:y,y,anchor,overshoot:0,dragged:false,start:performance.now()};target=anchor;group.setPointerCapture(e.pointerId);wake();
 });
 function move(e){if(grab?.id!==e.pointerId)return;const p=coords(e),raw=grab.anchor+p.x-grab.x0,bound=clamp(raw,position(0),position(slots.length-1));
   if(Math.hypot(p.x-grab.x0,p.y-grab.y0)>3)grab.dragged=true;
   grab.y=p.y;grab.overshoot=raw-bound;target=bound+27*Math.tanh(grab.overshoot/76);wake();
 }
 group.addEventListener('pointermove',move);
 group.addEventListener('dragstart',e=>{if(grab)e.preventDefault()});
 function finish(e){if(grab?.id!==e.pointerId)return;
   if(e.type==='pointerup'){move(e);slot=nearest(grab.dragged?target:coords(e).x);
     if(!grab.dragged&&performance.now()-grab.start<180)tapPulse(grab.start,Math.abs(position(slot)-center));
     buttons[slot].click();suppressClick=true;setTimeout(()=>suppressClick=false,0);
   }else slot=Math.max(0,buttons.findIndex(isSelected));
   grab=null;target=position(slot);wake();
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])group.addEventListener(type,finish);
 group.addEventListener('click',e=>{if(suppressClick&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true);
 function cancelInteraction(){
   keyHold=false;
   if(grab){
     const pointer=grab.id;
     finish({type:'pointercancel',pointerId:pointer});
     if(group.hasPointerCapture(pointer))group.releasePointerCapture(pointer);
   }
   if(lift)wake();
 }
 window.addEventListener('blur',cancelInteraction);
 window.addEventListener('pagehide',cancelInteraction);
 group.addEventListener('keydown',e=>{if([' ','Enter'].includes(e.key)){keyHold=true;wake()}});
 for(const type of ['keyup','focusout'])group.addEventListener(type,()=>{keyHold=false;wake()});
 new MutationObserver(()=>{const selected=buttons.findIndex(isSelected);
   if(selected<0||grab)return;
   if(slot!==selected){slot=selected;target=position(slot);startTravel(target,performance.now());tapPulse(performance.now(),Math.abs(target-center))}
   wake();
 }).observe(group,{attributes:true,subtree:true,attributeFilter:['aria-pressed','aria-current','disabled']});
 let measureFrame=0;
 function queueMeasure(){if(!measureFrame)measureFrame=requestAnimationFrame(()=>{measureFrame=0;measure()})}
 const sizes=new ResizeObserver(queueMeasure);
 for(const el of [group,...buttons])sizes.observe(el);
 new MutationObserver(queueMeasure).observe(group,{subtree:true,characterData:true,childList:true});
 document.fonts.ready.then(measure);measure();
}
})();
