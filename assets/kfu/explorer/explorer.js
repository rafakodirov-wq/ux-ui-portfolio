(() => {
  const root = document.querySelector('.redesign');
  const frame = root.querySelector('.re-frame');
  const images = [...frame.querySelectorAll('img')];
  const slider = frame.querySelector('input');
  let page = 'Home', device = matchMedia('(max-width:640px)').matches ? 'mobile' : 'desktop';
  let split = device === 'mobile' ? 0 : 50, revision = 0;
  const labels = {
    Home:['Единая образовательная витрина предоставляет прямой доступ к каталогу курсов ДПО с главной страницы сайта Института. Интерфейс адаптируется под разные размеры экрана.','The Institute’s homepage provides direct access to the continuing education catalogue. The interface adapts to different screen sizes.'],
    Catalog:['Вместо плотной таблицы — карточки с сопоставимыми характеристиками. Программы можно искать, фильтровать и сортировать.','Consistent cards replace dense tables. Users can search, filter and sort courses.'],
    Course:['В старом каталоге часть образовательных программ не имела отдельных веб-страниц и была представлена документами в формате Word. На изображении представлены новый паспорт курса, содержание программы и переход к официальной записи на обучение.','Some programmes in the original catalogue were provided as Word documents without dedicated web pages. The image shows the redesigned course summary, syllabus and link to official enrolment.']
  };
  let shown = split, animation = 0, previousTime = 0;
  function paint(value) {
    shown = value;
    frame.style.setProperty('--split', value+'%');
    frame.classList.toggle('endpoint', value===0 || value===100);
    frame.dispatchEvent(new CustomEvent('splitpaint',{detail:value}));
  }
  function advance(time) {
    const elapsed = Math.min(64, time-previousTime);
    previousTime = time;
    const next = split+(shown-split)*Math.exp(-elapsed/36);
    if (Math.abs(next-split)<.025) { animation=0; paint(split); }
    else { paint(next); animation=requestAnimationFrame(advance); }
  }
  function requestSplit() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || page==='Course' || shown===split) {
      cancelAnimationFrame(animation); animation=0; paint(split); return;
    }
    if (!animation) { previousTime=performance.now(); animation=requestAnimationFrame(advance); }
  }

  function controls(){
    const en=document.documentElement.lang==='en', single=page==='Course';
    const mode=split===0?'after':split===100?'before':'compare';
    root.querySelectorAll('[data-choice]').forEach(b=>{
      const key=b.dataset.choice;
      const pressed=String([page,device,mode].includes(key));
      if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
      const disabled=single&&['before','compare'].includes(key);
      if(b.disabled!==disabled)b.disabled=disabled;
    });
    requestSplit();
    slider.value=split;
    slider.disabled=single;
    slider.setAttribute('aria-label',en?'Share of original interface':'Доля исходного интерфейса');
    slider.setAttribute('aria-valuetext',split+'% '+(en?'original':'исходного интерфейса'));

    const note=root.querySelector('.re-note'), text=labels[page][Number(en)];
    if(note.textContent!==text)note.textContent=text;
  }
  async function render(){
    const current=++revision,single=page==='Course';
    const sources=['new','old'].slice(0,single?1:2).map(prefix=>'assets/kfu/explorer/'+prefix+page+'-'+device+'.jpg');
    try{await Promise.all(sources.map(src=>{const img=new Image();img.src=src;return img.decode()}));}catch{if(current===revision)root.querySelector('.re-note').textContent=document.documentElement.lang==='en'?'Image unavailable':'Изображение недоступно';return}
    if(current!==revision)return;
    frame.dataset.device=device;
    images[1].hidden=single;
    sources.forEach((s,i)=>images[i].src=s);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)frame.animate([{opacity:.78},{opacity:1}],{duration:160});
    controls();
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-choice]');if(!b)return;
    const k=b.dataset.choice;
    if(k in labels){page=k;split=page==='Course'||device==='mobile'?0:50;render()}
    else if(k==='desktop'||k==='mobile'){device=k;split=page==='Course'||k==='mobile'?0:50;render()}
    else{split={before:100,compare:50,after:0}[k];controls()}
  });
  slider.addEventListener('input',()=>{split=Number(slider.value);controls()});
  new MutationObserver(controls).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
})();
