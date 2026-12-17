const KEY='pokemon-master-sets-v1';
let S;
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!S||!S.sets)S={sets:[],cur:null};
S.folders=S.folders||[];
const $=id=>document.getElementById(id);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){alert('Não foi possível salvar no navegador.')}};
const cur=()=>S.sets.find(s=>s.id===S.cur);
const uid=()=>Math.random().toString(36).slice(2,10);
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

let dupIdx=new Map();
const idOf=c=>{const n=parseInt(c.num,10);return c.set?`${norm(c.set)}|${isNaN(n)?norm(c.num):n}|${norm(c.name)}`:'k:'+(c.key||c.id)};
function buildDup(){
  const m=new Map();dupIdx=new Map();
  S.sets.forEach(x=>x.cards.forEach(c=>{const k=idOf(c),a=m.get(k)||[];a.push(x.name);m.set(k,a)}));
  m.forEach((a,k)=>{const u=[...new Set(a)];if(u.length>1)dupIdx.set(k,u)});
}
function twins(c){
  const id=idOf(c),out=[];
  S.sets.forEach(x=>x.cards.forEach(y=>{if(y!==c&&((y.key&&y.key===c.key)||idOf(y)===id))out.push(y)}));
  return out;
}
function propagate(c,all){
  if(S.sync===false)return;
  twins(c).forEach(y=>{y.owned=c.owned;if(all){y.cond=c.cond;y.vers={...versOf(c)};delete y.ver;y.price=c.price}});
}
function adopt(c){
  if(S.sync===false)return;
  const t=twins(c).find(y=>y.owned);if(!t)return;
  c.owned=true;c.cond=t.cond;c.vers={...versOf(t)};delete c.ver;c.price=t.price;
}
function syncGroups(){
  const g=new Map();
  S.sets.forEach(x=>x.cards.forEach(c=>{const k=idOf(c);if(!g.has(k))g.set(k,[]);g.get(k).push({c,s:x.id})}));
  return [...g.values()].filter(l=>new Set(l.map(e=>e.s)).size>1).map(l=>l.map(e=>e.c));
}
function syncAll(){
  let n=0;
  syncGroups().forEach(l=>{
    const has=c=>Object.keys(versOf(c)).length||c.price>0||c.cond;
    const src=l.find(c=>c.owned&&has(c))||l.find(c=>c.owned);if(!src)return;
    l.forEach(c=>{
      if(c===src)return;let ch=false;
      if(!c.owned){c.owned=true;ch=true}
      if(!c.cond&&src.cond){c.cond=src.cond;ch=true}
      if(!Object.keys(versOf(c)).length&&Object.keys(versOf(src)).length){c.vers={...versOf(src)};delete c.ver;ch=true}
      if(!(c.price>0)&&src.price>0){c.price=src.price;ch=true}
      if(ch)n++;
    });
  });
  return n;
}
function cardHtml(c,canDrag){
  return `<div class="card ${c.owned?'own':''}" title="${esc(c.name)} · ${esc(c.set||'')} #${esc(c.num||'')}" tabindex="0" role="button" aria-pressed="${!!c.owned}" data-id="${c.id}">
    ${canDrag?`<button class="x h" data-h aria-label="Arrastar para reordenar" title="Arraste para reordenar">⠿</button>`:''}<button class="x v" data-open="${c.id}" aria-label="Detalhes e tela cheia" title="Detalhes">⤢</button><button class="x" data-del="${c.id}" aria-label="Remover carta" title="Remover">×</button>
    <div class="im">${c.img?`<img loading="lazy" src="${esc(c.img)}" alt="${esc(c.name)}" onerror="this.parentNode.textContent='Sem imagem'">`:'Sem imagem'}${dupIdx.get(idOf(c))?`<span class="lnk" title="Presente nos sets: ${esc(dupIdx.get(idOf(c)).join(', '))}">🔗</span>`:''}</div>
    <b>${esc(c.name)}</b><small>${esc(c.set||'')} ${c.num?'#'+esc(c.num):''}</small>${c.owned?`<small class="meta">${esc([c.cond&&c.cond.replace(/.*\((.*)\)/,'$1'),versLabel(c),c.price>0&&money(c.price)].filter(Boolean).join(' · '))}</small>`:''}</div>`;
}
const isPocket=c=>!!c.pocket||/^dex:((P-)?[AB]\d+[a-z]?-|P-[AB]-)/i.test(c.key||'');
function stats(cards){
  const ph=cards.filter(c=>!isPocket(c)),po=cards.filter(isPocket),own=ph.filter(c=>c.owned).length;
  return {own,tot:ph.length,all:cards.length,po:po.filter(c=>c.owned).length,pt:po.length,pct:ph.length?own/ph.length*100:0,spent:cards.reduce((a,c)=>a+(c.owned&&c.price>0?c.price:0),0)};
}
function findCard(id){for(const s of S.sets){const c=s.cards.find(x=>x.id===id);if(c)return {s,c}}return null}
const fIcon=f=>f.icon||'📁';
const sName=x=>(x.icon?x.icon+' ':'')+x.name;
const rootSets=()=>S.sets.filter(x=>!S.folders.some(f=>f.id===x.folder));
function setOptions(sel){
  const o=x=>`<option value="${x.id}" ${x.id===sel?'selected':''}>${esc(sName(x))}</option>`;
  return S.folders.map(f=>{const ss=S.sets.filter(x=>x.folder===f.id);return ss.length?`<optgroup label="${esc(fIcon(f))} ${esc(f.name)}">${ss.map(o).join('')}</optgroup>`:''}).join('')+rootSets().map(o).join('');
}
