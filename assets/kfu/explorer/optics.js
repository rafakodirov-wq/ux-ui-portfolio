// The map stores the outward normal of a rounded rectangle in its R/G channels.
// SVG filters sample three nearby points on that normal for each output pixel.
(()=>{
const ns='http://www.w3.org/2000/svg';
function node(tag,attrs={},parent){
  const n=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  parent?.append(n);return n;
}
let serial=0;
const defaults={strength:12,edge:9,dispersion:1.6,thickness:1,highlight:.75,blur:.12,tint:.1};
function lens(host,paint){
  const id='optical-'+(++serial), svg=node('svg',{'aria-hidden':'true',focusable:'false'});
  svg.classList.add('optical-lens');host.append(svg);
  const defs=node('defs',{},svg), filter=node('filter',{id,filterUnits:'userSpaceOnUse',x:0,y:0,'color-interpolation-filters':'sRGB'},defs);
  // Encode the reference renderer's per-channel sampling offsets as SVG maps.
  // This also samples local file: screenshots without canvas pixel readback.
  const maps=[];
  const channels=['r','g','b'].map((key,i)=>{
    const map=node('feImage',{result:key+'-rays',preserveAspectRatio:'none'},filter);
    maps.push(map);
    const d=node('feDisplacementMap',{in:'SourceGraphic',in2:key+'-rays',xChannelSelector:'R',yChannelSelector:'G'},filter);
    const rows=[0,1,2].map(j=>[0,1,2,3,4].map(k=>Number(j===i&&k===i)).join(' '));
    node('feColorMatrix',{values:rows.join(' ')+' 0 0 0 1 0',result:key},filter);return d;
  });
  for(const [a,b,result] of [['r','g','rg'],['rg','b','rgb']])node('feComposite',{in:a,in2:b,operator:'arithmetic',k2:1,k3:1,result},filter);
  const blur=node('feGaussianBlur',{},filter);
  const surface=node('g',{filter:'url(#'+id+')'},svg);
  const coating=node('image',{preserveAspectRatio:'none'},svg);
  let signature='';
  return (x,y,w,h,settings=defaults)=>{
    if(!w||!h)return;
    const o={...defaults,...settings}, W=Math.max(2,Math.round(w)), H=Math.max(2,Math.round(h));
    const lift=o.lift??1, half=w/2, radius=Math.min(w,h)/2, straight=half-radius;
    const unit=radius/40, stretch=o.stretch||0, bend=o.bend||0, edgeX=o.edgeX||0, edgeY=o.edgeY||0;
    svg.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
    for(const n of [filter,...maps,coating]){n.setAttribute('width',w);n.setAttribute('height',h)}
    const key=[W,H,lift,stretch,bend,edgeX,edgeY,o.edge,o.thickness,o.strength,o.dispersion,o.tint,o.highlight].join('/');
    if(key!==signature){
      signature=key;
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
      const ctx=canvas.getContext('2d'),layers=Array.from({length:4},()=>ctx.createImageData(W,H));
      const scale=64*unit*Math.max(1,o.strength/12,o.dispersion/1.6);
      function field(x,y){const ex=(x-edgeX*.76*half)/(.8*half),ey=(y-edgeY*.70*radius)/(1.1*radius),weight=1/(1+ex*ex+ey*ey);
 const u=x-stretch*(weight-.22),v=y-bend*(weight-.22);return Math.hypot(Math.max(0,Math.abs(u)-straight),v)-radius}
      for(let j=0;j<H;j++)for(let i=0;i<W;i++){
        const x=i+.5-half,y=j+.5-h/2,d=field(x,y),k=4*(j*W+i);
        const nx=(field(x+.45,y)-d)/.45,ny=(field(x,y+.45)-d)/.45;
        const depth=Math.max(0,-d)/unit;
        const edge=Math.exp(-depth/((4.8+3.6*lift)*o.edge/9*o.thickness));
        const warp=(2+19*lift)*edge-28*lift*Math.exp(-depth/2.5);
        const split=(.22+4.6*lift)*edge;
        for(let c=0;c<3;c++){
          const offset=(warp*o.strength/12+(1-c)*split*o.dispersion/1.6)*unit;
          const data=layers[c].data;
          data[k]=255*(.5+nx*offset/scale);data[k+1]=255*(.5+ny*offset/scale);data[k+3]=255;
        }
        const spec=(.22+.77*Math.max(0,-.52*nx-.85*ny))*Math.exp(-Math.abs(depth-1.6)/1.05)*lift*.72*o.highlight/.75;
        const rim=lift*(.29*Math.exp(-depth/1.1)+.09*edge*Math.max(0,-ny));
        const rest=(1-lift)*o.tint;
        const alpha=1-(1-rest)*(1-rim)*(1-spec);
        const gray=(35*rest*(1-rim)*(1-spec)+95*rim*(1-spec)+255*spec)/Math.max(.001,alpha);
        layers[3].data.set([gray,gray,gray,alpha*255],k);
      }
      [...maps,coating].forEach((el,i)=>{ctx.putImageData(layers[i],0,0);el.setAttribute('href',canvas.toDataURL())});
      channels.forEach(d=>d.setAttribute('scale',scale));
    }
    blur.setAttribute('stdDeviation',settings.lift===undefined?o.blur:0);
    paint(surface,x,y,w,h);
  };
}
window.RZExplorerOptics={lens,node,defaults};
const root=document.querySelector('.redesign');if(!root)return;
const frame=root.querySelector('.re-frame'),handle=frame.querySelector('.re-handle'),range=frame.querySelector('input');
let samples=[], frameWidth=0, lensWidth=0;
function moveScene(event) {
  const value = event?.detail ?? parseFloat(frame.style.getPropertyValue('--split'));
  for (const image of samples) image.setAttribute('x',lensWidth/2-frameWidth*value/100);
}
const draw=lens(handle,(surface,x,y,w,h)=>{
  const box=frame.getBoundingClientRect();
  frameWidth=box.width; lensWidth=w;
  if (!samples.length) {
    for(let i=0;i<2;i++){
      const layer=node('svg',{overflow:'hidden'},surface);
      samples.push(node('image',{},layer));
    }
    node('rect',{x:w/2-1,y:0,width:2,height:h,fill:'#fff'},surface);
  }
  frame.querySelectorAll('img').forEach((img,i)=>{
    const sample=samples[i],layer=sample.parentNode;
    layer.setAttribute('width',i?w/2:w);layer.setAttribute('height',h);
    layer.style.display=img.hidden?'none':'';
    sample.setAttribute('href',img.src);sample.setAttribute('y',-(box.height-h)/2);
    sample.setAttribute('width',box.width);sample.setAttribute('height',box.height);
  });
  moveScene();
});

frame.addEventListener('splitpaint',moveScene);
let handleFrame=0;
function updateHandle(){
  if(handleFrame)return;
  handleFrame=requestAnimationFrame(()=>{
    handleFrame=0;
    if(!frame.classList.contains('endpoint'))draw(-22,(frame.clientHeight-40)/2,44,40,{lift:range.matches(':active')?1:.22});
  });
}
new ResizeObserver(updateHandle).observe(frame);
new MutationObserver(updateHandle).observe(frame,{subtree:true,attributes:true,attributeFilter:['src','hidden','data-device','class']});
for(const event of ['pointerdown','pointerup','pointercancel','lostpointercapture'])range.addEventListener(event,updateHandle);
})();
