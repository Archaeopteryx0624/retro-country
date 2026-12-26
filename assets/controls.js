/* Edit Controls screen: move and resize each touch button on its own. Exposes window.ControlsEditor.open(options) */
(function(){
'use strict';
const css=`#ctl{position:fixed;inset:0;z-index:90;background:#10131a;color:#e8e4d8;font:9px "Press Start 2P",monospace;touch-action:none;user-select:none;-webkit-user-select:none}
#ctlbar{position:absolute;left:0;right:0;top:0;padding:calc(8px + env(safe-area-inset-top)) 8px 8px;background:#161a26;border-bottom:3px solid #ffd24a;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center}
#ctlbar button{font:inherit;color:inherit;background:#1c202c;border:3px solid #2a2f3a;border-radius:8px;min-width:40px;height:36px;padding:0 8px}
#ctlbar button.on{background:#ffd24a;color:#1a1d26}
#ctlbar button:disabled{opacity:.35}
.ctlb{position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;background:#1c202c;border:3px solid #2a2f3a;outline:2px solid #000;border-radius:12px;box-sizing:border-box}
.ctlb.sel{border-color:#ffd24a;outline:2px dashed #ffd24a;z-index:1}`;
function open(o){                  // o = {scale, mode, layouts:{foot:[...],car:[...]}, onSave(mode,positions), onReset(mode), onClose()}
  const root=document.createElement('div');root.id='ctl';
  root.innerHTML='<style>'+css+'</style><div id="ctlarea"></div><div id="ctlbar">'+
    '<button data-a="foot">ON FOOT</button><button data-a="car">VEHICLE</button>'+
    '<button data-a="minus">&minus;</button><span id="ctlsize"></span><button data-a="plus">+</button>'+
    '<button data-a="reset">RESET</button><button data-a="done">DONE</button></div>';
  document.body.appendChild(root);
  const area=root.querySelector('#ctlarea'),bar=root.querySelector('#ctlbar');
  let mode=o.mode,sel=null,held=null;
  function draw(el,b){
    const z=o.scale*b.s;
    Object.assign(el.style,{left:b.x*innerWidth+'px',top:b.y*innerHeight+'px',width:b.w*z+'px',height:b.h*z+'px',fontSize:b.font*z+'px',borderRadius:b.round?'50%':''});
  }
  function refresh(){
    for(const t of bar.querySelectorAll('[data-a]'))t.classList.toggle('on',t.dataset.a===mode);
    for(const a of['minus','plus'])bar.querySelector('[data-a="'+a+'"]').disabled=!sel;
    root.querySelector('#ctlsize').textContent=sel?sel.b.label+' '+Math.round(sel.b.s*100)+'%':'TAP A BUTTON';
  }
  function build(){
    area.textContent='';sel=null;
    for(const b of o.layouts[mode]){
      const el=document.createElement('div');el.className='ctlb';el.textContent=b.label;el._b=b;draw(el,b);area.appendChild(el);
    }
    refresh();
  }
  const save=()=>o.onSave(mode,Object.fromEntries(o.layouts[mode].map(b=>[b.id,{x:b.x,y:b.y,s:b.s}])));
  function close(){removeEventListener('resize',build);removeEventListener('keydown',key);root.remove();o.onClose()}
  const key=e=>{if(e.key==='Escape')close()};
  root.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();
    const a=e.target.dataset.a;
    if(a){
      if(e.target.disabled)return;
      if(a==='done')return close();
      if(a==='foot'||a==='car'){mode=a;return build()}
      if(a==='reset'){o.layouts[mode]=o.onReset(mode);return build()}
      sel.b.s=Math.round(Math.max(.6,Math.min(2,sel.b.s+(a==='plus'?.1:-.1)))*10)/10;
      draw(sel.el,sel.b);save();return refresh();
    }
    const el=e.target.closest('.ctlb');if(!el)return;
    if(sel)sel.el.classList.remove('sel');
    sel={el,b:el._b};el.classList.add('sel');refresh();
    held={id:e.pointerId,dx:e.clientX-el._b.x*innerWidth,dy:e.clientY-el._b.y*innerHeight};
    try{root.setPointerCapture(e.pointerId)}catch(_){}
  });
  root.addEventListener('pointermove',e=>{
    if(!held||e.pointerId!==held.id)return;
    const b=sel.b,z=o.scale*b.s,hw=b.w*z/2,hh=b.h*z/2;
    b.x=Math.max(hw,Math.min(innerWidth-hw,e.clientX-held.dx))/innerWidth;
    b.y=Math.max(bar.offsetHeight+hh,Math.min(innerHeight-hh,e.clientY-held.dy))/innerHeight;
    draw(sel.el,b);
  });
  for(const t of['pointerup','pointercancel'])root.addEventListener(t,e=>{e.stopPropagation();if(held){held=null;save()}});
  addEventListener('resize',build);addEventListener('keydown',key);
  build();
}
window.ControlsEditor={open};
})();
