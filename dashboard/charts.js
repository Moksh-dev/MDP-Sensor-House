/* Build paths once per input, room or width change. Playback moves just the cursor. */
window.MDPCharts = (() => {
  'use strict';
  const charts = [];
  const time = i => String(Math.floor(i/12)).padStart(2,'0')+':'+String(i%12*5).padStart(2,'0');
  function setup(id,seek) {
    const svg=document.getElementById(id+'Chart');
    const legend=document.getElementById(id+'Legend');
    const small=id==='overview', unit=id==='ach'?'h⁻¹':'°C';
    const tip=document.createElement('div');
    tip.className='chart-tip';
    tip.hidden=true;
    svg.after(tip);
    svg.setAttribute('role','slider');
    svg.setAttribute('aria-valuemin',0);
    svg.setAttribute('tabindex',0);
    let series=[],max=0,at=0,hover=null,x,y,marker,dots;
    const describe=i=>[time(i),...series.map(s=>s.label+'   '+s.data[i].toFixed(2)+' '+unit)].join('\n');
    function move() {
      if (!marker) return;
      const i=hover??at;
      const xx=x(i);
      marker.setAttribute('transform','translate('+xx+' 0)');
      dots.forEach((dot,n)=>dot.setAttribute('cy',y(series[n].data[i])));
      svg.setAttribute('aria-valuenow',i);
      svg.setAttribute('aria-valuetext',describe(i));
      tip.hidden=hover===null;
      if (!tip.hidden) {
        tip.textContent=describe(i);
        tip.style.left=Math.max(0,Math.min(svg.clientWidth-tip.offsetWidth,xx>svg.clientWidth/2?xx-tip.offsetWidth-8:xx+8))+'px';
      }
    }
    function draw() {
      const w=svg.clientWidth,h=svg.clientHeight;
      if (!series.length || !w || !h) return;
      const vals=series.flatMap(s=>s.data);
      const min=id==='ach'?0:Math.floor(Math.min(...vals)-.2);
      const count=small?2:4;
      const interval=Math.max(.1,Math.ceil((Math.max(...vals)-min)*10/count)/10);
      const left=small?28:39, right=w-10, top=10, bottom=h-24;
      x=i=>left+i/max*(right-left);
      y=v=>bottom-(v-min)/(count*interval)*(bottom-top);
      let markup='';
      for(let i=0;i<=count;i++){
        const val=min+interval*i, yy=y(val);
        markup+='<path d="M'+left+' '+yy+'H'+right+'" stroke="#dad6c7" stroke-dasharray="'+(i?'3 3':'none')+'"/>'+
          '<text x="'+(left-6)+'" y="'+(yy+3)+'" text-anchor="end">'+Number(val.toFixed(1))+'</text>';
      }
      const ticks=w>425?6:4;
      for(let i=0;i<=ticks;i++){
        const xx=x(i*max/ticks);
        markup+='<text x="'+xx+'" y="'+(h-5)+'" text-anchor="'+(i===ticks?'end':i?'middle':'start')+'">'+(i*max/(ticks*12))+' h</text>';
      }
      for (const s of series) {
        const d=s.data.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join('');
        markup+='<path fill="none" stroke="'+s.color+'" stroke-width="'+(s.dash?1.6:2)+'" stroke-dasharray="'+(s.dash?'5 4':'none')+'" d="'+d+'"/>';
      }
      svg.innerHTML=markup+'<g><path d="M0 '+top+'V'+bottom+'" stroke="#6d705c"/>'+
        series.map(s=>'<circle r="3.6" stroke="#fff" stroke-width="1.5" fill="'+s.color+'"/>').join('')+'</g>';
      marker=svg.lastElementChild;
      dots=marker.querySelectorAll('circle');
      move();
    }
    const sample=e=>Math.max(0,Math.min(max,Math.round((e.clientX-svg.getBoundingClientRect().left-x(0))/(x(max)-x(0))*max)));
    svg.addEventListener('pointermove',e=>{hover=sample(e);move()});
    svg.addEventListener('click',e=>{hover=sample(e);seek(hover);move()});
    svg.addEventListener('focus',()=>{hover=at;move()});
    for (const event of ['blur','pointerleave']) svg.addEventListener(event,()=>{hover=null;move()});
    svg.addEventListener('keydown',e=>{
      const i=hover??at;
      const targets={ArrowRight:i+1,ArrowUp:i+1,ArrowLeft:i-1,ArrowDown:i-1,Home:0,End:max,PageUp:i+12,PageDown:i-12};
      if(e.key==='Enter')seek(i);
      else if(e.key==='Escape')hover=null;
      else if(Object.hasOwn(targets,e.key))hover=Math.min(max,Math.max(0,targets[e.key]));
      else return;
      e.preventDefault();move();
    });
    new ResizeObserver(draw).observe(svg);
    const chart={
      set(values,index){
        series=values;at=index;hover=null;
        svg.parentElement.hidden=!series.length;
        tip.hidden=true;
        if(!series.length) {
          marker=null;
          legend.replaceChildren();
          svg.replaceChildren();
          return;
        }
        max=series[0].data.length-1;
        svg.setAttribute('aria-valuemax',max);
        legend.replaceChildren(...series.map(s=>{
          const label=document.createElement('span'),key=document.createElement('i');
          key.style.borderColor=s.color;
          if(s.dash)key.style.borderStyle='dashed none none';
          label.append(key,s.label);return label;
        }));
        draw();
      },
      update(index){at=index;move()}
    };
    charts.push(chart);
    return chart;
  }
  return {setup,move:index=>charts.forEach(chart=>chart.update(index))};
})();
