// Optical renderer and gesture state machine from liquid-glass-scrollable-navigation.html.
// A classic script keeps cases usable directly from file:// as well as over HTTP.
window.mountLiquidNavigation = function (dock, onNavigate) {
'use strict';
const viewport=dock.querySelector('nav'),track=viewport.firstElementChild;
const anchors=Array.from(track.querySelectorAll('a,button'));
const canvas=dock.querySelector('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
const options={fade:true,fadeWidth:26,hold:300,inertia:true};
// A deferred case script can mount before the navigation theme is available.
// Empty fillStyle assignments silently leave the canvas brush black.
let accent,ink,panel,selection;
function readPalette(){
 const css=getComputedStyle(dock);
 const nav=!!dock.closest('.rz-nav');
 const color=(key,fallback)=>{
   const value=css.getPropertyValue('--glass-'+key).trim();
   return value && CSS.supports('color',value) ? value : fallback;
 };
 const nextAccent=color('accent',nav?'#166047':'#116641');
 const nextInk=color('ink',nav?'#293b36':'#284b39');
 const nextPanel=color('panel',nav?'rgba(243,244,245,.5)':'rgba(232,243,235,.42)');
 const nextSelection=color('selection',nav?'rgba(148,151,154,.27)':'');
 const changed=accent!==nextAccent||ink!==nextInk||panel!==nextPanel||selection!==nextSelection;
 accent=nextAccent;ink=nextInk;panel=nextPanel;selection=nextSelection;
 return changed;
}
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const unit=.55, opticalPad=72, verticalPad=42;
let W=0,H=0,S=1,CY=0,rail=58,viewWidth=0,offset=0,limit=0,geometry=[],labelFont='';
const filter=anchors[0].matches('button');
let darkMode=false,items=[],slot=Math.max(0,anchors.findIndex(a=>a.matches('[aria-current],[aria-pressed=true]'))),center=0,target=0,lift=0,grab=null,keyHold=false,stretch=0,bend=0,velocity=0,edgeX=0,edgeY=0,last=0,raf=0,cacheKey='',layers;
const count=()=>items.length;
const position=i=>geometry[i].mid;
function nearest(x){
 let lo=0,hi=count()-1;
 while(lo<hi){const m=(lo+hi)>>1;if(x>(geometry[m].end+geometry[m+1].start)/2)lo=m+1;else hi=m}
 return lo;
}
// Interpolate spans through neighbouring centres so crossing a label never snaps the lens width.
function spacing(){
 const i=nearest(center),j=clamp(i+(center<position(i)?-1:1),0,count()-1);
 if(i===j)return geometry[i].width;
 return mix(geometry[i].width,geometry[j].width,clamp((center-position(i))/(position(j)-position(i)),0,1));
}
const screenX=x=>(opticalPad-offset)/unit+x;
function capsule(c,x,y,w,h){c.beginPath();c.roundRect(x,y,w,h,h/2)}
function panelPath(c,width,height,phase){
 const r=height/2,flat=width/2-r,middle=W/2;
 if(phase===0){capsule(c,middle-width/2,CY-r,width,height);return}
 const vertices=[];
 function point(x,y){
   const u=Math.abs((x-screenX(center))/(spacing()*.55+Math.abs(stretch)*.18));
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
function releaseLayers(){
 if(!layers)return;
 for(const {el} of Object.values(layers))el.width=el.height=0;
 layers=null;
}
function surface(){
 const el=document.createElement('canvas');
 el.width=canvas.width;el.height=canvas.height;
 const g=el.getContext('2d',{willReadFrequently:true});
 g.scale(S,S);
 return {el,g};
}
function prepareLayers(){
 return {backdrop:surface(),normal:surface(),selected:surface(),scene:surface(),active:surface()};
}
function clear(layer){layer.g.clearRect(0,0,W,H)}
function paintBackdrop(){
 const c=layers.backdrop.g;c.fillStyle=darkMode?'#191c19':'#f4f5f1';c.fillRect(0,0,W,H);
}
function visibleItems(paint,rowZoom){
 // Invert the same row transform used for painting, including the optical overscan.
 const sourceX=x=>center+(x/unit-center)/rowZoom;
 const first=nearest(sourceX(offset-opticalPad)),end=sourceX(offset+viewWidth+opticalPad);
 for(let i=first;i<count()&&geometry[i].start<end;i++)paint(i);
}
function fadeStrength(hidden,width){const t=clamp(hidden/width,0,1);return t*t*(3-2*t)}
function drawItems(layer,active,phase){
 clear(layer);const p=layer.g,zoom=active?1+.15*phase:1;
 // Text is one continuous scene under the lens. Scale distances between labels
 // together with the glyphs.
 const rowZoom=zoom;
 visibleItems(i=>{
   const x=position(i)+(position(i)-center)*(rowZoom-1);

   p.save();p.translate(screenX(x),CY);p.scale(zoom,zoom);
   p.fillStyle=active?accent:ink;
   p.textAlign='center';p.font=labelFont;p.textBaseline='middle';
   p.fillText(items[i].label,0,1);
   p.restore();
 },rowZoom);
 if(!options.fade||limit<=.5)return;
 const width=Math.min(options.fadeWidth,viewWidth*.16),a=fadeStrength(offset,width),b=fadeStrength(limit-offset,width);
 if(!a&&!b)return;
 const start=opticalPad/unit,end=(opticalPad+viewWidth)/unit,stop=(width+4)/viewWidth;
 const mask=p.createLinearGradient(start,0,end,0);
 mask.addColorStop(0,'rgba(0,0,0,'+(1-a)+')');mask.addColorStop(4/viewWidth,'rgba(0,0,0,'+(1-a)+')');mask.addColorStop(stop,'#000');mask.addColorStop(1-stop,'#000');mask.addColorStop(1-4/viewWidth,'rgba(0,0,0,'+(1-b)+')');mask.addColorStop(1,'rgba(0,0,0,'+(1-b)+')');
 p.save();p.globalCompositeOperation='destination-in';p.fillStyle=mask;p.fillRect(0,0,W,H);p.restore();
}
const innerInset=3;
function drawLayers(phase,bw,bh){
 const c=layers.scene.g,active=layers.active.g;
 clear(layers.scene);
 panelPath(c,bw,bh,phase);
 c.fillStyle=darkMode?'#313631':panel;c.shadowColor=darkMode?'#0004':'#18283c16';c.shadowOffsetY=2*S;c.shadowBlur=4*S;c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
 c.save();c.clip();c.globalAlpha=darkMode?.16:.06;c.drawImage(layers.backdrop.el,0,0,W,H);c.restore();
 c.strokeStyle=darkMode?'#62695f':selection?'#d4d7d9':'#cedcd6';c.lineWidth=1.2;c.stroke();
 if(selection){
   clear(layers.active);
   active.globalAlpha=phase;
 }
 active.drawImage(layers.backdrop.el,0,0,W,H);
 active.globalAlpha=1;
 active.drawImage(layers.scene.el,0,0,W,H);
 // Tint the resting surface beneath the glyphs. Lift reveals the original scene.
 if(selection && phase<1){
   active.save();
   active.globalAlpha=1-phase;
   active.fillStyle=selection;
   active.fillRect(0,0,W,H);
   active.restore();
 }
 const zoomOrigin=phase?center:0;
 if(selectedPhase!==phase||selectedOrigin!==zoomOrigin){
   drawItems(layers.selected,true,phase);selectedPhase=phase;selectedOrigin=zoomOrigin;
 }
 for(const [g,img] of [[c,layers.normal.el],[active,layers.selected.el]]){
   g.save();panelPath(g,bw-innerInset,bh-innerInset,phase);g.clip();g.drawImage(img,0,0,W,H);g.restore();
 }
}
let selectedPhase=-1,selectedOrigin=0,backdropKey='';
let restingScene=false;
function wake(){if(geometry.length&&!raf){last=performance.now();raf=requestAnimationFrame(step)}}
function render(){
 const key=[offset,darkMode,options.fade,options.fadeWidth].join();
 const background=String(darkMode);
 if(background!==backdropKey){paintBackdrop();backdropKey=background}
 if(key!==cacheKey){drawItems(layers.normal,false,0);selectedPhase=-1;cacheKey=key}
 const panelWidth=(viewWidth-2)/unit,panelHeight=(rail-2)/unit+2*lift;
 // ScrollSpy moves an unlifted lens over a stationary scene. Rebuild the
 // two source layers only when their text, offset or contour actually changes.
 if(!restingScene || lift || selectedPhase!==0){
   drawLayers(lift,panelWidth,panelHeight);
   restingScene=lift===0;
 }
 ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(layers.scene.el,0,0);
 // Horizontal flex peaks during travel; the height peaks later as the lens lands.
 const radius=Math.min(40+15*lift-10*tapFlex,spacing()*.48+14*lift);
 const restHalf=spacing()*.49;
 const half=restHalf+14*lift+10*tapFlex+Math.abs(stretch)*.20;
 const straight=half-radius;
 const lensX=screenX(center);
 // field() can displace the contour by up to 0.78 of the current pull.
 // Include the full 26-unit shadow and antialiasing on either side of it.
 const margin=lift?28:2;
 const reachX=half+margin+.78*Math.abs(stretch);
 const reachY=radius+margin+.78*Math.abs(bend);
 const left=Math.max(0,Math.floor((lensX-reachX)*S)),right=Math.min(canvas.width,Math.ceil((lensX+reachX)*S));
 const top=Math.max(0,Math.floor((CY-reachY)*S)),bottom=Math.min(canvas.height,Math.ceil((CY+reachY)*S));
 if(right<=left||bottom<=top)return;
 const width=right-left,height=bottom-top,img=layers.scene.g.getImageData(left,top,width,height),out=img.data;
 // Read only the neighbourhood reached by the refracted rays.
 const pad=Math.ceil(lift?48*S:3*S+2);
 const srcX=Math.max(0,left-pad),srcY=Math.max(0,top-pad);
 const sw=Math.min(canvas.width,right+pad)-srcX,sh=Math.min(canvas.height,bottom+pad)-srcY;
 const src=layers.active.g.getImageData(srcX,srcY,sw,sh).data;
 // Inverse local deformation. Both the silhouette and its optical normals come from this same field.
 const undeformed=stretch===0 && bend===0;
 function field(x,y){
 if(undeformed){
   const dx=Math.max(0,Math.abs(x)-straight);
   return (dx?Math.sqrt(dx*dx+y*y):Math.abs(y))-radius;
 }
 const ex=(x-edgeX*.76*half)/(.8*half),ey=(y-edgeY*.70*radius)/(1.1*radius),weight=1/(1+ex*ex+ey*ey);
 const u=x-stretch*(weight-.22),v=y-bend*(weight-.22);return Math.hypot(Math.max(0,Math.abs(u)-straight),v)-radius}
 function sample(x,y,ch){x=clamp(x-srcX,0,sw-2);y=clamp(y-srcY,0,sh-2);const ix=x|0,iy=y|0,j=(iy*sw+ix)*4+ch;return mix(mix(src[j],src[j+4],x-ix),mix(src[j+sw*4],src[j+sw*4+4],x-ix),y-iy)}
 // putImageData bypasses Canvas clipping. Gate only the optical contribution,
 // leaving the base scene, its stroke and its antialiased shadow untouched.
 const clipRadius=(panelHeight-innerInset)/2,clipFlat=(panelWidth-innerInset)/2-clipRadius;
 const clipScaleY=clipRadius/(H/2);
 // Release the lens before its rim reaches the shell. A scrolled-away end
 // remains a viewport cut, even with text fading disabled.
 const release=fadeStrength(lift,.45);
 const leftCut=fadeStrength(offset,6),rightCut=fadeStrength(limit-offset,6);
 for(let j=0;j<height;j++){const y=(top+j+.5)/S-CY,clipY=y*clipScaleY;for(let i=0;i<width;i++){
 const x=(left+i+.5)/S-lensX,d=field(x,y),k=(j*width+i)*4;
 const lensCoverage=clamp(.5-d*S,0,1);
 if(!lensCoverage&&(!lift||d>=26))continue;
 const panelX=(left+i+.5)/S-W/2;
 const capX=Math.max(0,Math.abs(panelX)-clipFlat);
 const restDistance=capX?Math.hypot(capX,y):Math.abs(y);
 const restMask=clamp(.5+(clipRadius-restDistance)*S,0,1);
 const viewportMask=release&&capX?clamp(.5+(clipRadius-Math.hypot(capX,clipY))*S,0,1):1;
 const liftedMask=mix(1,viewportMask,panelX<0?leftCut:rightCut);
 const panelCoverage=mix(restMask,liftedMask,release);
 if(!panelCoverage)continue;
 if(lensCoverage<1&&lift>0){
   // Source-over black on the transparent gutter and the existing panel shadow.
   const shadow=panelCoverage*.12*lift*Math.exp(-Math.max(0,d)/7)*clamp(.65+y/radius,0,1.5);
   if(shadow>0){
     const baseAlpha=out[k+3]/255*(1-shadow),alpha=baseAlpha+shadow;
     for(let c=0;c<3;c++)out[k+c]*=baseAlpha/alpha;
     out[k+3]=255*alpha;
   }
 }
 if(!lensCoverage)continue;
 const nx=(field(x+.45,y)-d)/.45,ny=(field(x,y+.45)-d)/.45;
 // When lift is zero the grazing, rim and specular terms vanish.
 // Keep the same refraction and channel separation, including fractional sampling.
 if(!lift && selection){
   const edge=Math.exp(-Math.max(0,-d)/4.8);
   const sx=left+i,sy=top+j,coverage=panelCoverage*lensCoverage;
   const alpha=coverage+(1-coverage)*out[k+3]/255;
   for(let c=0;c<3;c++){
     const displacement=(2*edge+(1-c)*(.22*edge))*S;
     const v=sample(sx+nx*displacement,sy+ny*displacement,c);
     out[k+c]=mix(out[k+c],v,coverage/alpha);
   }
   const surfaceAlpha=src[((sy-srcY)*sw+sx-srcX)*4+3];
   out[k+3]=surfaceAlpha*coverage+(1-coverage)*out[k+3];
   continue;
 }
 const depth=Math.max(0,-d),edge=Math.exp(-depth/(4.8+3.6*lift)),warp=(2+19*lift)*edge-28*lift*Math.exp(-depth/2.5),split=(.22+4.6*lift)*edge;
 const sx=left+i,sy=top+j,coverage=panelCoverage*lensCoverage;
 const alpha=coverage+(1-coverage)*out[k+3]/255;
 const spec=(.22+.77*Math.max(0,-.52*nx-.85*ny))*Math.exp(-Math.abs(depth-1.6)/1.05)*lift;
 // A grazing ray through the curved lip also sees saturated foreground marks
 // farther inside the surface. Keep their colour continuous up to the silhouette.
 const inward=(20+6*Math.abs(ny))*edge*lift*S;
 const rayX=sx-nx*inward,rayY=sy-ny*inward;
 const ri=(clamp(Math.round(rayY)-srcY,0,sh-1)*sw+clamp(Math.round(rayX)-srcX,0,sw-1))*4;
 const chroma=Math.max(src[ri],src[ri+1],src[ri+2])-Math.min(src[ri],src[ri+1],src[ri+2]);
 const grazing=clamp((chroma-35)/110,0,1)*clamp(edge*2.7,0,1)*lift;
 for(let c=0;c<3;c++){const offset=(warp+(1-c)*split)*S;
 let v=sample(sx+nx*offset,sy+ny*offset,c);
 if(grazing>.001)v=mix(v,sample(rayX+nx*(c-1)*split*S,rayY+ny*(c-1)*split*S,c),grazing);
 const rest=selection?0:(1-lift)*(darkMode?.25:.095);v=mix(v,darkMode?0:35,rest);
 const rim=lift*(.29*Math.exp(-depth/1.1)+.09*edge*Math.max(0,-ny));v=mix(v,darkMode?5:95,rim);v=mix(v,255,spec*(darkMode?.62:.72));out[k+c]=mix(out[k+c],v,coverage/alpha)}
 // Preserve the resting material's alpha without changing the lens silhouette.
 if(selection && lift<1){
   const surfaceAlpha=src[((sy-srcY)*sw+sx-srcX)*4+3];
   out[k+3]=surfaceAlpha*coverage+(1-coverage)*out[k+3];
 }else out[k+3]=255*alpha;
 }}
 ctx.putImageData(img,left,top);
}
// Closed-form critically damped motion. Retargeting keeps the current velocity.
function spring(value,speed,goal,rate,dt){
 const distance=value-goal,decay=Math.exp(-rate*dt);
 const impulse=(speed+rate*distance)*dt;
 return [goal+(distance+impulse)*decay,(speed-rate*impulse)*decay];
}
let liftSpeed=0,stretchSpeed=0,bendSpeed=0,keepLiftUntil=0,contactX=0,contactY=0;
let tapDistance=0,tapStart=-Infinity,tapFlex=0,flexSpeed=0;
function startTravel(destination,time){
 tapDistance=Math.abs(destination-center)/spacing();
 tapStart=time;
}
function step(t){
 const dt=clamp((t-last)/1000,0,.064);last=t;
 const scrolling=advanceScroll(dt);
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
 if(reduced.matches){
    center=target;velocity=0;lift=grab?1:0;liftSpeed=0;stretch=bend=tapFlex=0;stretchSpeed=bendSpeed=flexSpeed=0;
    edgeX=contactX;edgeY=contactY;render();raf=scrolling?requestAnimationFrame(step):0;return;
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
 raf=moving||changing||tapInFlight||scrolling?requestAnimationFrame(step):0;
}
function tapPulse(time,distance){
 // A short tap can start and end between two refreshes; the accent still unfolds.
 keepLiftUntil=time+155+Math.min(68,distance*.23);
}
let pointer=null,mode='idle',holdTimer=0,momentum=0,autoGoal=null,lastManual=-Infinity,pendingReveal=null;
let layoutFrame=0,layoutSignature='',layoutDirty=true;
function resetMotion(){velocity=lift=liftSpeed=stretch=stretchSpeed=bend=bendSpeed=tapFlex=flexSpeed=edgeX=edgeY=contactX=contactY=keepLiftUntil=0;tapStart=-Infinity}
function measure(force=false){
 const box=dock.getBoundingClientRect(),width=box.width,height=box.height,dpr=Math.min(window.devicePixelRatio||1,2);
 const first=track.firstElementChild,style=getComputedStyle(first);
 const signature=[width,height,box.left,innerWidth,dpr,style.fontSize,track.scrollWidth].join();
 if(width<44||height<44)return;
 const colorsChanged=readPalette();
 if(!force&&!colorsChanged&&!layoutDirty&&signature===layoutSignature)return;
 const hadPointer=!!pointer;cancelPointer();stopHorizontal();layoutSignature=signature;layoutDirty=false;
 viewWidth=width;rail=height;S=dpr*unit;W=(width+opticalPad*2)/unit;H=(height+2*verticalPad)/unit;CY=H/2;
 canvas.width=Math.ceil(W*S);canvas.height=Math.ceil(H*S);
 W=canvas.width/S;H=canvas.height/S;CY=H/2;
 const gutterLeft=clamp(Math.floor(box.left),0,opticalPad);
 const gutterRight=clamp(Math.floor(document.documentElement.clientWidth-box.right),0,opticalPad);
 canvas.parentElement.style.inset=`-${verticalPad}px -${gutterRight}px -${verticalPad}px -${gutterLeft}px`;
 Object.assign(canvas.style,{width:canvas.width/dpr+'px',height:canvas.height/dpr+'px',left:(gutterLeft-opticalPad)+'px'});
 labelFont=style.fontWeight+' '+parseFloat(style.fontSize)/unit+'px '+style.fontFamily;
 const origin=track.getBoundingClientRect().left;
 geometry=anchors.map(a=>{const r=a.getBoundingClientRect(),start=(r.left-origin)/unit,w=r.width/unit;return {start,width:w,mid:start+w/2,end:start+w}});
 limit=Math.max(0,viewport.scrollWidth-viewport.clientWidth);offset=clamp(viewport.scrollLeft,0,limit);
 // Reuse the five backing stores across label and layout updates.
 if(layers && (layers.scene.el.width!==canvas.width || layers.scene.el.height!==canvas.height))releaseLayers();
 if(!layers)layers=prepareLayers();
 restingScene=false;backdropKey=cacheKey='';keyHold=false;center=target=position(slot);resetMotion();
 if(!hadPointer)reveal(slot,true);
 // Resizing clears the visible bitmap. Restore it before the browser presents this frame.
 render();
}
function scheduleLayout(){if(!layoutFrame)layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;measure()})}
function stopHorizontal(){autoGoal=null;momentum=0;pendingReveal=null;if(mode==='settling')mode='idle'}
function scrollToOffset(value){
 viewport.scrollLeft=clamp(value,0,limit);offset=clamp(viewport.scrollLeft,0,limit);
}
function reveal(i,immediate=false){
 if(pointer||momentum||performance.now()-lastManual<150){pendingReveal=i;wake();return}
 pendingReveal=null;const g=geometry[i],pad=limit?Math.min(viewWidth*.12,options.fadeWidth+4):0;
 const left=g.start*unit,right=g.end*unit;
 let goal=offset;
 if(right-left>viewWidth-2*pad)goal=(left+right-viewWidth)/2;
 else if(left<offset+pad)goal=left-pad;else if(right>offset+viewWidth-pad)goal=right-viewWidth+pad;
 // A rapid reversal can put the new target inside the current viewport
 // while the previous reveal is still travelling away from it.
 autoGoal=null;
 goal=clamp(goal,0,limit);
 if(immediate||reduced.matches){autoGoal=null;scrollToOffset(goal)}else if(Math.abs(goal-offset)>.5){autoGoal=goal;wake()}
}
function advanceScroll(dt){
 if(mode==='lens'&&pointer){
   const edge=Math.min(38,viewWidth*.15),x=pointer.x;
   const dir=clamp((x-viewWidth+edge)/edge,0,1)-clamp((edge-x)/edge,0,1);
   const next=clamp(offset+dir*350*dt,0,limit);
   if(Math.abs(offset-next)>.05){scrollToOffset(next);moveLens();return true}
 }
 if(momentum){
   const wanted=offset+momentum*dt;scrollToOffset(wanted);momentum*=Math.exp(-dt*7.5);
   if(Math.abs(momentum)<12||wanted<=0||wanted>=limit){momentum=0;mode='idle'}
 }
 if(pendingReveal!=null&&!pointer&&!momentum&&performance.now()-lastManual>=150){const i=pendingReveal;pendingReveal=null;reveal(i)}
 if(autoGoal!=null){const next=mix(offset,autoGoal,1-Math.exp(-dt*20));
   if(Math.abs(next-offset)<1||Math.abs(autoGoal-offset)<1){scrollToOffset(autoGoal);autoGoal=null}else scrollToOffset(next)}
 return !!momentum||autoGoal!=null||(pendingReveal!=null&&!pointer);
}
viewport.addEventListener('scroll',()=>{
 const next=clamp(viewport.scrollLeft,0,limit);
 if(next!==offset){offset=next;wake()}
},{passive:true});
viewport.addEventListener('wheel',e=>{
 if(e.ctrlKey)return;
 if(mode==='lens'){e.preventDefault();return}
 const delta=e.shiftKey?(e.deltaX||e.deltaY):e.deltaX;
 if(!delta||(!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(delta)))return;
 if(limit){e.preventDefault();stopHorizontal();lastManual=performance.now();scrollToOffset(offset+delta*(e.deltaMode===1?16:e.deltaMode===2?viewWidth:1));wake()}
},{passive:false});
function select(i,pulse=true){
 const dest=position(i),now=performance.now();
 if(!filter){
   anchors[slot].removeAttribute('aria-current');
   anchors[i].setAttribute('aria-current',dock.dataset.current || 'location');
 }
 slot=i;
 target=dest;startTravel(dest,now);if(pulse&&!reduced.matches)tapPulse(now,Math.abs(dest-center));reveal(i);wake();
}

function navigate(i, keyboard=false){
 if(keyboard)anchors[i].focus({preventScroll:true});
 else if(track.contains(document.activeElement))document.activeElement.blur();
 select(i);
 onNavigate(i);
}
function coords(e){const r=viewport.getBoundingClientRect();return {x:e.clientX-r.left,y:(e.clientY-r.top-r.height/2)/unit+CY}}
function moveLens(){
 const raw=grab.anchor+(pointer.x-pointer.x0+offset-pointer.offset)/unit,bound=clamp(raw,position(0),position(count()-1));
 grab.y=pointer.y;grab.overshoot=raw-bound;grab.dragged=Math.hypot(pointer.x-pointer.x0,(pointer.y-pointer.y0)*unit)>3;
 target=bound+27*Math.tanh(grab.overshoot/76);
}
function capture(id){if(viewport.hasPointerCapture(id))return;try{viewport.setPointerCapture(id)}catch{}}
let nativeTap=null;
function beginLens(){
 if(mode!=='pending'||!pointer)return;
 mode='lens';const x=(pointer.x+offset)/unit;contactX=clamp((x-center)/(spacing()*.45),-1,1);contactY=clamp((pointer.y-CY)/42,-1,1);
 grab={anchor:center,y0:pointer.y0,y:pointer.y,overshoot:0,dragged:false};target=center;keepLiftUntil=0;capture(pointer.id);wake();
}
function cancelPointer(){
 clearTimeout(holdTimer);if(!pointer)return;
 const id=pointer.id;pointer=null;grab=null;contactX=contactY=0;mode='idle';if(geometry.length)target=position(Math.min(slot,geometry.length-1));
 if(viewport.hasPointerCapture(id))viewport.releasePointerCapture(id);
 wake();
}
viewport.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||pointer)return;
 keyHold=false;stopHorizontal();const {x,y}=coords(e);pointer={id:e.pointerId,clientX:e.clientX,clientY:e.clientY,x0:x,y0:y,x,y,offset,speed:0,start:performance.now(),time:performance.now(),item:anchors.indexOf(e.target.closest('a,button'))};
 // Keep implicit touch capture on the link so a tap produces a native
 // anchor click, just like the same link in the project menu.
 nativeTap=null;
 pointer.nativeLink=e.pointerType==='touch'&&dock.hasAttribute('data-global')&&
   dock.closest('.rz-shell.compact')&&anchors[pointer.item];
 mode='pending';
 if(!pointer.nativeLink)capture(e.pointerId);
 const onLens=Math.abs((x+offset)/unit-center)<=spacing()*.49&&Math.abs(y-CY)<=42;
 if(onLens)holdTimer=setTimeout(beginLens,options.hold);
});
viewport.addEventListener('pointermove',e=>{
 if(!pointer||e.pointerId!==pointer.id)return;
 const {x,y}=coords(e),dx=x-pointer.x0,dy=(y-pointer.y0)*unit,now=performance.now();
 if(mode==='pending'&&Math.hypot(dx,dy)>8){clearTimeout(holdTimer);
   if(Math.abs(dy)>Math.abs(dx)){cancelPointer();return}
   mode='scrolling';capture(e.pointerId);lastManual=now;
 }
 if(mode==='scrolling'){
   const speed=(pointer.x-x)/Math.max(8,now-pointer.time)*1000;
   pointer.speed=Math.sign(speed)!==Math.sign(pointer.speed)?speed:mix(pointer.speed,speed,.65);
   scrollToOffset(pointer.offset-dx);lastManual=now;
 }
 pointer.x=x;pointer.y=y;pointer.time=now;
 if(mode==='lens')moveLens();wake();
});
// pan-y gives vertical browsing to the UA. Only a recognised hold reserves subsequent touch moves.
viewport.addEventListener('touchmove',e=>{if(mode==='lens'&&e.cancelable&&e.touches.length===1)e.preventDefault()},{passive:false});
document.addEventListener('touchstart',e=>{if(e.touches.length>1)cancelPointer()},{passive:true,capture:true});
viewport.addEventListener('contextmenu',e=>{if(pointer)e.preventDefault()});
viewport.addEventListener('dragstart',e=>e.preventDefault());
viewport.addEventListener('mousedown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&e.button===0)e.preventDefault()});
function finish(e){
 if(!pointer||pointer.id!==e.pointerId)return;
 if(pointer.nativeLink&&mode==='pending'){
   const p=pointer;
   clearTimeout(holdTimer);
   pointer=null;mode='idle';
   // No synthetic activation or layout read. A cancelled gesture never
   // authorises the compatibility click, even if it ends over a link.
   if(Math.hypot(e.clientX-p.clientX,e.clientY-p.clientY)<=8)nativeTap=p.nativeLink;
   return;
 }
 const {x,y}=coords(e),p=pointer,previous=mode,now=performance.now();
 const inside=x>=0&&x<=viewWidth&&Math.abs(y-CY)<=rail/(2*unit);
 // A stationary press on a different page link cannot enter lens mode.
 // Its release still follows the link, even after the active lens hold threshold.
 const tapped=previous==='pending'&&inside&&Math.hypot(x-p.x0,(y-p.y0)*unit)<=8&&p.item>=0&&
   (now-p.start<options.hold||(dock.hasAttribute('data-global')&&p.item!==slot&&anchors[p.item].pathname!==location.pathname));
 if(previous==='lens'){p.x=x;p.y=y;moveLens()}
 const released=previous==='lens'?nearest(target):p.item;
 cancelPointer();
 if(previous==='lens'||tapped){lastManual=-Infinity;navigate(released)}
 else if(previous==='scrolling'&&options.inertia&&!reduced.matches&&now-p.time<90&&Math.abs(p.speed)>35){
   momentum=clamp(p.speed,-2400,2400);mode='settling';wake();
 }
}
viewport.addEventListener('pointerup',finish);
for(const event of ['pointercancel','lostpointercapture'])viewport.addEventListener(event,e=>{if(e.type==='lostpointercapture'&&e.target!==viewport&&viewport.hasPointerCapture(e.pointerId))return;
 if(pointer?.id===e.pointerId)cancelPointer()});
window.addEventListener('blur',()=>{cancelPointer();stopHorizontal();});
track.addEventListener('click',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
 const i=anchors.indexOf(e.target.closest('a,button'));
 if(i<0)return;
 const tap=nativeTap===anchors[i];
 nativeTap=null;
 if(e.detail&&!tap){e.preventDefault();e.stopImmediatePropagation();return}
 if(tap)lastManual=-Infinity;
 if(filter||dock.hasAttribute('data-global')){
   if(tap||i!==slot)select(i);
   // A global page link navigates during this event. Give WebKit a paint
   // boundary to commit it before spending a frame on the outgoing page.
   // Keep the pulse scheduled if this document stays visible (e.g. slow load).
   if(!filter&&raf&&anchors[i].pathname!==location.pathname&&dock.closest('.rz-shell.compact')){
     cancelAnimationFrame(raf);
     raf=requestAnimationFrame(()=>{raf=requestAnimationFrame(step)});
   }
   return;
 }
 e.preventDefault();e.stopPropagation();navigate(i,true);
},true);
track.addEventListener('focusin',e=>{const i=anchors.indexOf(e.target);if(i>=0&&!pointer&&!nativeTap){stopHorizontal();lastManual=-Infinity;reveal(i)}});
track.addEventListener('keyup',e=>{if(e.key===' '){e.preventDefault();keyHold=false;wake()}});
track.addEventListener('focusout',()=>{if(keyHold){keyHold=false;wake()}});
window.addEventListener('keydown',e=>{if(e.key==='Escape'){cancelPointer();keyHold=false;stopHorizontal();wake()}});
track.addEventListener('keydown',e=>{
 if(!filter&&e.key===' '&&e.target===anchors[slot]&&!pointer){e.preventDefault();keyHold=true;wake();return}
 const i=anchors.indexOf(e.target),next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:count()-1}[e.key];if(next!=null){e.preventDefault();anchors[clamp(next,0,count()-1)].focus({preventScroll:true})}});

function refresh(){
 const labels=anchors.map(link=>link.textContent.trim());
 if(items.length===labels.length && labels.every((label,i)=>items[i].label===label))return;
 items=labels.map(label=>({label}));
 measure(true);
}
const sizes=new ResizeObserver(scheduleLayout);
sizes.observe(dock);
sizes.observe(track);
window.addEventListener('resize',scheduleLayout);
document.fonts.ready.then(scheduleLayout);
// A cached document can leave with a captured pointer or a queued animation frame.
canvas.addEventListener('contextlost',()=>dock.classList.add('rz-canvas-lost'));
canvas.addEventListener('contextrestored',()=>{
 releaseLayers();layoutDirty=true;measure();
 dock.classList.remove('rz-canvas-lost');
});
window.addEventListener('pagehide',event=>{
 cancelPointer();stopHorizontal();keyHold=false;resetMotion();
 cancelAnimationFrame(raf);cancelAnimationFrame(layoutFrame);raf=layoutFrame=0;
 if(geometry.length)center=target=position(slot);
 if(!event.persisted){
   sizes.disconnect();geometry=[];releaseLayers();canvas.width=canvas.height=0;
 }
});
window.addEventListener('pageshow',event=>{
 if(event.persisted)layoutDirty=true;
 scheduleLayout();
});
refresh();
return {refresh, activate(index){
  if(index!==slot&&!pointer){if(geometry.length)select(index,false);else slot=index}
}};
};
