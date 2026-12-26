'use strict';
const $=s=>document.querySelector(s), el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
let token='',cards=[],removed=[],kind='question',busy=false,timer;
const form=$('form'),main=$('main'),tiles=$('#tiles'),toast=$('aside'),undo=$('#undo');
async function api(body){
  const res=await fetch('/api/review',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||$('input[type=password]').value.trim())},body:JSON.stringify(body)});
  if(res.status===429)throw Error('Too many attempts. Try again in 15 minutes.');
  if(res.status===403)throw Error(token?'Session expired. Reload and enter your PIN.':'Check your PIN or owner key.');
  if(!res.ok)throw Error('Refresh to check what saved.');
  return res.json();
}
function tell(text,revert){
  clearTimeout(timer);toast.hidden=false;$('aside span').textContent=text;
  undo.hidden=!revert;undo.onclick=revert||null;
  timer=setTimeout(()=>{toast.hidden=true;undo.onclick=null},revert?8000:4000);
}
function matches(c){
  const filter=$('#filter').value,pack=$('#pack').value;
  return c.kind===kind&&(!pack||c.packs.includes(pack))&&(filter==='all'||c.kept===(filter==='kept'))&&
    (c.text+' '+(c.example||'')).toLowerCase().includes($('#search').value.trim().toLowerCase());
}
function totals(){
  const pack=$('#pack').value;
  const chosen=cards.filter(c=>c.kind===kind&&(!pack||c.packs.includes(pack)));
  const kept=chosen.filter(c=>c.kept).length;
  $('#summary').textContent=tiles.childElementCount+' shown · '+(chosen.length-kept)+' left · '+kept+' kept · '+removed.length+' cut overall';
  $('#empty').hidden=!!tiles.childElementCount;
  $('progress').value=chosen.length?kept/chosen.length:1;
}
async function decide(c,action,node){
  if(busy){tell('Saving the last swipe. Try again.');return}
  if(action==='keep'&&c.kept)return;
  busy=true;
  try{
    await api({action,id:c.id,previous:c.kept?'keep':'new'});
    if(action==='keep'){
      c.kept=true;
      if(node.isConnected) matches(c)?node.replaceWith(tile(c)):node.remove();
      tell('Kept');
    }else{
      removed.push(c.id);cards=cards.filter(x=>x!==c);node.remove();
      tell('Removed from play',async()=>{
        if(busy)return;
        busy=true;
        try{await api({action:'undo',id:c.id});cards.push(c);removed=removed.filter(x=>x!==c.id);cards.sort((a,b)=>a.index-b.index);render();tell('Restored')}
        catch(e){tell(e.message)}finally{busy=false}
      });
    }
    if(!node.isConnected && tiles.querySelector('[data-id="'+c.id+'"]') && action==='remove')render();
    totals();
  }catch(e){tell(e.message)}finally{busy=false}
}
function tile(c){
  const wrap=el('article',''),box=el('section',''),foot=el('footer','');
  wrap.dataset.id=c.id;
  if(c.kept)box.className='kept';
  box.append(el('small',c.packs.join(' + ')+' · '+c.label.toLowerCase()+(c.bored?' · '+c.bored+' bored':'')));
  if(c.example)box.append(el('p',c.example));
  box.append(el('h2',c.text));
  for(const act of ['keep','remove']){
    const b=el('button',act==='keep'?(c.kept?'✓ Kept':'← Keep'):'Remove →');
    b.onclick=()=>decide(c,act,wrap);foot.append(b);
  }
  box.append(foot);wrap.append(box);
  let start,dx=0;
  box.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
    dx=0;start=[e.clientX,e.clientY];box.setPointerCapture(e.pointerId);
  };
  box.onpointermove=e=>{
    if(!start||!e.isPrimary)return;
    dx=e.clientX-start[0];
    if(Math.abs(e.clientY-start[1])>Math.abs(dx)+8){reset();return}
    box.style.transform='translateX('+Math.max(-125,Math.min(125,dx))+'px)';
  };
  function reset(){start=null;dx=0;box.style.transform=''}
  box.onpointercancel=box.onlostpointercapture=reset;
  box.onpointerup=e=>{
    if(!start||!e.isPrimary)return;
    const x=e.clientX-start[0],y=e.clientY-start[1];reset();
    if(Math.abs(x)>Math.max(72,Math.abs(y)*1.6))decide(c,x<0?'keep':'remove',wrap);
  };
  return wrap;
}
function render(){
  for(const id of ['question','answer'])$('#'+id).setAttribute('aria-pressed',String(kind===id));
  tiles.replaceChildren(...cards.filter(matches).map(tile));totals();
}
form.onsubmit=async e=>{
  e.preventDefault();form.querySelector('button').disabled=true;
  try{
    let data=await api({action:'list'});if(data.token){token=data.token;form.reset();data=await api({action:'list'})}cards=data.cards;removed=data.removed;
    cards.sort((a,b)=>b.bored-a.bored).forEach((c,i)=>c.index=i);
    form.hidden=true;main.hidden=false;render();
  }catch(err){$('#error').textContent=err.message}
  finally{form.querySelector('button').disabled=false}
};
for(const id of ['question','answer'])$('#'+id).onclick=()=>{kind=id;$('#search').value='';render();window.scrollTo(0,0)};
$('#pack').onchange=$('#filter').onchange=$('#search').oninput=render;
$('#export').onclick=()=>{
  const a=el('a','');a.href=URL.createObjectURL(new Blob([JSON.stringify(removed)],{type:'application/json'}));
  a.download='fun-vs-fam-cuts.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
function lock(){token='';form.reset();form.hidden=false;main.hidden=true;cards=[];removed=[];tiles.replaceChildren();toast.hidden=true;undo.onclick=null;$('#search').value=''}
$('#lock').onclick=()=>location.reload();
addEventListener('pagehide',lock);
