let binderAnim=null;
const bpg=()=>S.bpg||(S.bpg={});
function binderHtml(key,cards,canDrag,title){
  const spread=innerWidth>=860,per=9,total=Math.max(1,Math.ceil(cards.length/per));
  let p=Math.min(bpg()[key]||0,total-1);if(spread)p-=p%2;bpg()[key]=p;
  const blank='<div class="slot"></div>';
  const page=(i,cls)=>{
    if(i>=total)return `<div class="bpage ${cls}">${blank.repeat(per)}</div>`;
    const ch=cards.slice(i*per,i*per+per);
    return `<div class="bpage ${cls}">${ch.map(c=>cardHtml(c,canDrag)).join('')}${blank.repeat(per-ch.length)}</div>`;
  };
  const step=spread?2:1;let opts='';
  for(let i=0;i<total;i+=step)opts+=`<option value="${i}" ${i===p?'selected':''}>${spread?`Páginas ${i+1}${i+2<=total?'–'+(i+2):''}`:`Página ${i+1}`} de ${total}</option>`;
  const an=binderAnim&&binderAnim.key===key?'turn-'+binderAnim.dir:'';
  const body=spread?page(p,'bl')+'<div class="rings"><i></i><i></i><i></i><i></i></div>'+page(p+1,'br'):page(p,'');
  return (title?`<h3 class="sech">${title} · ${cards.length}</h3>`:'')+`<div class="binder" data-bk="${key}" data-pages="${total}" data-spread="${spread?1:0}"><div class="spread ${spread?'two':''} ${an}">${body}</div><div class="bnav"><button data-bprev="${key}" ${p<=0?'disabled':''} aria-label="Página anterior">‹</button><select data-bgo="${key}" aria-label="Ir para a página">${opts}</select><button data-bnext="${key}" ${p+step>=total?'disabled':''} aria-label="Próxima página">›</button></div></div>`;
}
function layoutHtml(x,list,canDrag){
  if(S.layout==='grid')return gridHtml(list,canDrag);
  const ph=list.filter(c=>!isPocket(c)),po=list.filter(isPocket);
  return (ph.length?binderHtml(x.id+':p',ph,canDrag,po.length?'Cartas físicas (TCG)':''):'')+(po.length?binderHtml(x.id+':k',po,canDrag,'TCG Pocket (digital)'):'');
}
function gridHtml(list,canDrag){
  const ph=list.filter(c=>!isPocket(c)),po=list.filter(isPocket),h=c=>cardHtml(c,canDrag);
  if(!po.length)return ph.map(h).join('');
  return (ph.length?`<h3 class="sech">Cartas físicas (TCG) · ${ph.length}</h3>`+ph.map(h).join(''):'')+`<h3 class="sech">TCG Pocket (digital) · ${po.length}</h3>`+po.map(h).join('');
}
function setBoxHtml(x,canDrag){
  const st=stats(x.cards),open=!!x.open||!!Q(),list=open?visible(x):[];
  return `<section class="setbox" data-sid="${x.id}"><div class="sethead">
    <button class="tog" data-tog="${x.id}" aria-expanded="${open}"><span class="chev">${open?'▾':'▸'}</span>${esc(sName(x))}</button>
    <span class="sinfo">${st.own}/${st.tot} (${Math.round(st.pct)}%)${st.pt?` · Pocket ${st.po}/${st.pt}`:''}${st.spent?' · '+money(st.spent):''}</span>
    <div class="track"><div class="fill" style="width:${st.pct}%"></div></div>
    <button data-add="${x.id}">+ Cartas</button><button data-sedit="${x.id}" title="Editar nome e ícone" aria-label="Editar nome e ícone">✎</button><button data-mv="${x.id}" title="Mover para outra pasta" aria-label="Mover para outra pasta">📁 Mover</button><button data-dels="${x.id}" aria-label="Excluir set" title="Excluir set">×</button></div>
    <div class="grid" ${open?'':'hidden'}>${open?(list.length?layoutHtml(x,list,canDrag):`<div class="empty">${Q()?'Nenhuma carta encontrada com essa busca.':st.all?'Nenhuma carta neste filtro.':'Nenhuma carta ainda. Clique em “+ Cartas”.'}</div>`):''}</div></section>`;
}
function render(){
  buildDup();$('qAll').hidden=true;
  $('setMenu').innerHTML=setMenuHtml();
  $('setBtnTxt').textContent=S.view==='multi'?'Todos os sets':(cur()?sName(cur()):'Criar set');
  const nf=($('filter').value!=='all'?1:0)+($('sort').value!=='date'?1:0);$('fltBadge').textContent=nf?String(nf):'';
  $('searchRow').hidden=!(srchOpen||Q());
  const multi=S.view==='multi';syncSeg();$('crumb').textContent='';
  $('viewSel').value=multi?'multi':'one';
  $('setSel').hidden=multi;$('delSet').hidden=multi;$('mvCur').hidden=multi||!S.sets.length;$('edCur').hidden=multi||!S.sets.length;$('edCurF').hidden=multi||!(cur()&&S.folders.some(f=>f.id===cur().folder));$('expAll').hidden=!multi;$('colAll').hidden=!multi;
  $('setSel').innerHTML=setOptions(S.cur)||'<option>Nenhum set</option>';
  const g=$('grid'),m=$('multi');g.hidden=multi;m.hidden=!multi;
  const f=$('filter').value,canDrag=$('sort').value==='manual'&&f==='all'&&!Q();
  $('hint').textContent=$('sort').value==='manual'?(canDrag?'Arraste pelo botão ⠿ para reordenar.':'Para reordenar, use o filtro "Todas" e limpe a busca.'):'';
  if(!S.sets.length&&(!multi||!S.folders.length)){(multi?m:g).innerHTML='<div class="empty">Seu fichário está vazio.<br>Crie um master set, por exemplo com o nome de um ilustrador.<br><button class="p" data-newset>Criar master set</button></div>';$('progTxt').textContent='';$('fill').style.width='0';return}
  if(multi){
    const t=stats(S.sets.flatMap(x=>x.cards));
    $('progTxt').textContent=`${t.own} de ${t.tot} cartas em ${S.sets.length} sets (${Math.round(t.pct)}%)`+(t.pt?` · TCG Pocket: ${t.po} de ${t.pt}`:'')+(t.spent?` · Investido: ${money(t.spent)}`:'');
    $('fill').style.width=t.pct+'%';
    const fs=S.folders.map(f=>{
      const ss=S.sets.filter(x=>x.folder===f.id),st=stats(ss.flatMap(x=>x.cards)),open=f.open!==false||!!Q(),sv=Q()?ss.filter(x=>visible(x).length):ss;
      if(Q()&&!sv.length)return '';
      return `<section class="folderbox"><div class="sethead">
        <button class="tog" data-ftog="${f.id}" aria-expanded="${open}"><span class="chev">${open?'▾':'▸'}</span>${esc(fIcon(f))} ${esc(f.name)}</button>
        <span class="sinfo">${ss.length} sets · ${st.own}/${st.tot}${st.pt?` · Pocket ${st.po}/${st.pt}`:''}</span>
        <div class="track"><div class="fill" style="width:${st.pct}%"></div></div>
        <button data-fedit="${f.id}" title="Editar nome e ícone" aria-label="Editar nome e ícone">✎</button><button data-fadd="${f.id}">+ Set</button><button data-fexist="${f.id}">+ Existente</button></div>
        <div class="fbody" ${open?'':'hidden'}>${open?(sv.length?sv.map(x=>setBoxHtml(x,canDrag)).join(''):'<div class="empty">Pasta vazia. Clique em “+ Set”.</div>'):''}</div></section>`;
    }).join('');
    const rt=rootSets().filter(x=>!Q()||visible(x).length);
    const out=fs+(rt.length?(S.folders.length?'<h3 class="sech">Sem pasta</h3>':'')+rt.map(x=>setBoxHtml(x,canDrag)).join(''):'');
    m.innerHTML=out||(Q()?'<div class="empty">Nenhuma carta encontrada com essa busca.</div>':'');
    return;
  }
  const x=cur(),st=stats(x.cards),list=visible(x),fo=S.folders.find(y=>y.id===x.folder);
  const oth=Q()?S.sets.filter(y=>y!==x).reduce((n,y)=>n+visible(y).length,0):0;
  $('qAll').hidden=!oth;$('qAll').textContent=`${oth} em outros sets · Ver todos`;
  $('crumb').textContent=fo?`${fIcon(fo)} ${fo.name} › ${sName(x)}`:sName(x);
  $('progTxt').textContent=`${st.own} de ${st.tot} cartas (${Math.round(st.pct)}%)`+(st.pt?` · TCG Pocket: ${st.po} de ${st.pt}`:'')+(st.spent?` · Investido: ${money(st.spent)}`:'');
  $('fill').style.width=st.pct+'%';
  g.innerHTML=list.length?layoutHtml(x,list,canDrag):`<div class="empty">${Q()?'Nenhuma carta encontrada com essa busca.':st.all?'Nenhuma carta neste filtro.':'Nenhuma carta ainda. Clique em “Adicionar cartas”.'}</div>`;
}

$('area').addEventListener('click',e=>{
  if(e.target.closest('[data-h]'))return;
  if(lpFired){lpFired=false;return}
  const bpv=e.target.closest('[data-bprev]');if(bpv){turn(bpv.dataset.bprev,-1);return}
  const bnx=e.target.closest('[data-bnext]');if(bnx){turn(bnx.dataset.bnext,1);return}
  if(e.target.closest('[data-newset]')){$('newSet').click();return}
  const ft=e.target.closest('[data-ftog]');
  if(ft){const f=S.folders.find(y=>y.id===ft.dataset.ftog);f.open=!(f.open!==false);save();render();return}
  const fe2=e.target.closest('[data-fedit]');
  if(fe2){openEdit('folder',fe2.dataset.fedit);return}
  const se2=e.target.closest('[data-sedit]');
  if(se2){openEdit('set',se2.dataset.sedit);return}
  const mv=e.target.closest('[data-mv]');
  if(mv){openMove(mv.dataset.mv);return}
  const fe=e.target.closest('[data-fexist]');
  if(fe){openAddExisting(fe.dataset.fexist);return}
  const fa=e.target.closest('[data-fadd]');
  if(fa){openNewSet(fa.dataset.fadd);return}
  const tg=e.target.closest('[data-tog]');
  if(tg){const x=S.sets.find(y=>y.id===tg.dataset.tog);x.open=!x.open;S.cur=x.id;save();render();return}
  const ad=e.target.closest('[data-add]');
  if(ad){S.cur=ad.dataset.add;save();render();openAdd();return}
  const ds=e.target.closest('[data-dels]');
  if(ds){const x=S.sets.find(y=>y.id===ds.dataset.dels);if(confirm(`Excluir o set "${x.name}" e todas as suas cartas?`)){S.sets=S.sets.filter(y=>y!==x);if(S.cur===x.id)S.cur=S.sets[0]?S.sets[0].id:null;save();render()}return}
  const o=e.target.closest('[data-open]');if(o){openDet(o.dataset.open);return}
  const d=e.target.closest('[data-del]');
  if(d){const r=findCard(d.dataset.del);if(r&&confirm('Remover esta carta do set?')){r.s.cards=r.s.cards.filter(c=>c!==r.c);save();render()}return}
  const el=e.target.closest('.card');if(!el)return;
  const r=findCard(el.dataset.id);if(r){r.c.owned=!r.c.owned;propagate(r.c,false);save();render()}
});
$('area').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('card')){e.preventDefault();e.target.click()}});
$('viewSel').onchange=e=>{S.view=e.target.value;save();render()};
$('expAll').onclick=()=>{S.folders.forEach(f=>f.open=true);S.sets.forEach(x=>x.open=true);save();render()};
$('colAll').onclick=()=>{S.folders.forEach(f=>f.open=false);S.sets.forEach(x=>x.open=false);save();render()};
$('setSel').onchange=e=>{S.cur=e.target.value;save();render()};
$('filter').onchange=render;$('sort').onchange=render;
/* Arrastar e soltar (mouse e toque) */
let drag=null;
function moveGhost(e){drag.g.style.left=(e.clientX-drag.w/2)+'px';drag.g.style.top=(e.clientY-40)+'px';drag.y=e.clientY}
function clearMarks(){document.querySelectorAll('.dropA,.dropB').forEach(x=>x.classList.remove('dropA','dropB'))}
$('area').addEventListener('pointerdown',e=>{
  const h=e.target.closest('[data-h]');if(!h||drag)return;
  e.preventDefault();
  const card=h.closest('.card'),g=card.cloneNode(true);
  g.className=card.className+' ghost';g.style.width=card.offsetWidth+'px';
  document.body.appendChild(g);card.classList.add('drag');
  drag={id:card.dataset.id,g,card,t:null,after:false,y:e.clientY,w:card.offsetWidth};
  moveGhost(e);
  drag.timer=setInterval(()=>{if(drag.y<70)scrollBy(0,-14);else if(drag.y>innerHeight-70)scrollBy(0,14)},16);
});
window.addEventListener('pointermove',e=>{
  if(!drag)return;
  moveGhost(e);clearMarks();
  const el=document.elementFromPoint(e.clientX,e.clientY);
  const t=el&&el.closest('.card:not(.ghost)');
  if(t&&t!==drag.card&&t.closest('.setbox')===drag.card.closest('.setbox')){const r=t.getBoundingClientRect();drag.after=e.clientX>r.left+r.width/2;drag.t=t;t.classList.add(drag.after?'dropA':'dropB')}
  else drag.t=null;
});
function endDrag(ok){
  if(!drag)return;
  clearInterval(drag.timer);drag.g.remove();clearMarks();
  if(ok&&drag.t){
    const arr=findCard(drag.id).s.cards,i=arr.findIndex(c=>c.id===drag.id),m=arr.splice(i,1)[0];
    let j=arr.findIndex(c=>c.id===drag.t.dataset.id);if(drag.after)j++;
    arr.splice(j,0,m);save();
  }
  drag=null;render();
}
window.addEventListener('pointerup',()=>endDrag(true));
window.addEventListener('pointercancel',()=>endDrag(false));

/* Fichário: virar páginas */
function turn(bk,delta,abs){
  const b=document.querySelector(`.binder[data-bk="${CSS.escape(bk)}"]`);if(!b)return;
  const total=+b.dataset.pages,sp=b.dataset.spread==='1',cur0=bpg()[bk]||0;
  let p=abs!=null?abs:cur0+delta*(sp?2:1);
  p=Math.max(0,Math.min(total-1,p));if(sp)p-=p%2;
  if(p===cur0)return;
  bpg()[bk]=p;save();
  binderAnim={key:bk,dir:p>cur0?'n':'p'};render();binderAnim=null;
}
$('area').addEventListener('change',e=>{const g=e.target.closest('[data-bgo]');if(g)turn(g.dataset.bgo,0,parseInt(g.value,10))});
$('layoutSeg').onclick=e=>{const b=e.target.closest('button');if(b){S.layout=b.dataset.l;save();render()}};
let tch=null,activeBk=null;
$('area').addEventListener('touchstart',e=>{
  const b=e.target.closest('.binder');if(!b||e.target.closest('button,select,input'))return;
  tch={x:e.touches[0].clientX,y:e.touches[0].clientY,k:b.dataset.bk};
},{passive:true});
$('area').addEventListener('touchend',e=>{
  if(!tch)return;const t=e.changedTouches[0],dx=t.clientX-tch.x,dy=t.clientY-tch.y,k=tch.k;tch=null;
  if(Math.abs(dx)>60&&Math.abs(dy)<45)turn(k,dx<0?1:-1);
},{passive:true});
$('area').addEventListener('pointerover',e=>{const b=e.target.closest('.binder');if(b)activeBk=b.dataset.bk});
document.addEventListener('keydown',e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  if(!$('lb').hidden||document.querySelector('dialog[open]'))return;
  const t=document.activeElement;if(t&&/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))return;
  const b=(activeBk&&document.querySelector(`.binder[data-bk="${CSS.escape(activeBk)}"]`))||document.querySelector('.binder');
  if(b)turn(b.dataset.bk,e.key==='ArrowRight'?1:-1);
});
let wasSpread=innerWidth>=860,rsT=null;
window.addEventListener('resize',()=>{clearTimeout(rsT);rsT=setTimeout(()=>{const n=innerWidth>=860;if(n!==wasSpread){wasSpread=n;render()}},150)});

/* Busca nas cartas já adicionadas */
function Q(){const e=$('cardQ');return e?e.value.trim():''}
function matchCard(c,s){
  const qs=norm(Q()).split(' ').filter(Boolean);if(!qs.length)return true;
  const fo=S.folders.find(f=>f.id===s.folder);
  const words=norm([c.name,c.set,c.num,c.cond,versLabel(c),s.name,fo&&fo.name].join(' ')).split(' ');
  return qs.every(t=>/^\d+$/.test(t)?words.some(w=>w===t||(/^\d+$/.test(w)&&parseInt(w,10)===parseInt(t,10))):words.some(w=>w.startsWith(t)));
}
let qT=null;
$('cardQ').addEventListener('input',()=>{clearTimeout(qT);qT=setTimeout(render,120)});
$('cardQ').addEventListener('keydown',e=>{if(e.key==='Escape'){$('cardQ').value='';render()}});
$('qAll').onclick=()=>{S.view='multi';save();render()};

