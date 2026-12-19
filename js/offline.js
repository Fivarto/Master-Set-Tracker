/* Base de cartas offline: copia dos dados da Pokémon TCG API no aparelho (IndexedDB) */
const DBN='master-sets-offline',PGSZ=250;
let dbP=null,localCache=null,dbMeta=null,dlRun=false,dlCancel=false;
function idb(){
  return dbP||(dbP=new Promise((ok,no)=>{
    if(!window.indexedDB)return no(new Error('armazenamento indisponível neste navegador'));
    const r=indexedDB.open(DBN,1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('cards',{keyPath:'k'});d.createObjectStore('meta',{keyPath:'k'})};
    r.onsuccess=()=>ok(r.result);r.onerror=()=>{dbP=null;no(r.error)};
  }));
}
const reqP=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const txP=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});
async function dbGet(k){const d=await idb(),r=await reqP(d.transaction('meta').objectStore('meta').get(k));return r?r.v:undefined}
async function dbSet(k,v){const d=await idb(),t=d.transaction('meta','readwrite');t.objectStore('meta').put({k,v});return txP(t)}
async function dbPut(cards){const d=await idb(),t=d.transaction('cards','readwrite'),s=t.objectStore('cards');cards.forEach(c=>s.put(c));return txP(t)}
async function dbAll(){const d=await idb();return reqP(d.transaction('cards').objectStore('cards').getAll())}
async function dbPurge(keepV){
  const d=await idb(),t=d.transaction('cards','readwrite'),cur=t.objectStore('cards').openCursor();
  cur.onsuccess=()=>{const c=cur.result;if(c){if(c.value.v!==keepV)c.delete();c.continue()}};
  return txP(t);
}
async function dbWipe(){
  if(dbP){try{(await dbP).close()}catch(e){}}
  dbP=null;localCache=null;dbMeta=null;
  return new Promise(ok=>{const r=indexedDB.deleteDatabase(DBN);r.onsuccess=r.onerror=r.onblocked=()=>ok()});
}

/* ---- consulta local (mesma sintaxe de busca que o app já envia para a API) ---- */
function prepCard(c){c.tn=norm(c.n).split(' ');c.ta=norm(c.a).split(' ');c.ts=norm(c.sn).split(' ');c.nl=String(c.no).toLowerCase();return c}
async function localReady(){
  if(localCache)return true;
  try{
    const st=await dbGet('state');if(!st||!st.active)return false;
    localCache=(await dbAll()).filter(c=>c.v===st.active).map(prepCard);dbMeta=st;
    return localCache.length>0;
  }catch(e){return false}
}
function parseQ(q){const out=[],re=/([\w.]+):(?:"([^"]*)"|(\S+))/g;let m;while((m=re.exec(q)))out.push({f:m[1],v:m[2]!==undefined?m[2]:m[3],quoted:m[2]!==undefined});return out}
function textMatch(tokens,k){
  if(k.quoted){
    const p=norm(k.v).split(' ');if(!p[0])return false;
    for(let i=0;i+p.length<=tokens.length;i++){let ok=true;for(let j=0;j<p.length;j++)if(tokens[i+j]!==p[j]){ok=false;break}if(ok)return true}
    return false;
  }
  const star=k.v.endsWith('*'),w=norm(k.v.replace(/\*+$/,''));if(!w)return false;
  return tokens.some(t=>star?t.startsWith(w):t===w);
}
function evalCond(c,k){
  const v=String(k.v).toLowerCase();
  switch(k.f){
    case 'name':return textMatch(c.tn,k);
    case 'artist':return textMatch(c.ta,k);
    case 'set.name':return textMatch(c.ts,k);
    case 'number':return c.nl===v;
    case 'set.id':return String(c.s).toLowerCase()===v;
    case 'set.ptcgoCode':return String(c.pc||'').toLowerCase()===v;
    case 'set.printedTotal':return String(c.pt)===String(k.v);
  }
  return false;
}
const toApi=c=>({id:c.id,name:c.n,number:c.no,artist:c.a,images:{small:c.im,large:c.il},set:{name:c.sn,releaseDate:c.d}});
async function localQuery(q,pg){
  await localReady();
  const cs=parseQ(q),hit=localCache.filter(c=>cs.every(k=>evalCond(c,k)));
  hit.sort((a,b)=>(a.d||'').localeCompare(b.d||'')||String(a.no).localeCompare(String(b.no),undefined,{numeric:true}));
  return {data:hit.slice((pg-1)*100,pg*100).map(toApi),totalCount:hit.length};
}
const fmtDate=t=>new Date(t).toLocaleDateString('pt-BR');
function setDbNote(on){$('dbNote').textContent=on&&dbMeta?`Usando a base offline (baixada em ${fmtDate(dbMeta.date)}).`:''}
new MutationObserver(()=>{if($('dlg').open)localReady().then(ok=>setDbNote(ok&&S.offline!==false))}).observe($('dlg'),{attributes:true,attributeFilter:['open']});

/* ---- download ---- */
const dlUrl=(pg,ord)=>`https://api.pokemontcg.io/v2/cards?pageSize=${PGSZ}&page=${pg}${ord?'&orderBy=id':''}&select=id,name,number,artist,images,set`;
function dbMsg(t){$('dbStatus').textContent=t}
function dbProgress(st){
  const pct=st.total?Math.min(100,st.bcount/st.total*100):0;
  $('dbFill').style.width=pct+'%';
  dbMsg(`Baixando… ${st.bcount} de ${st.total||'?'} cartas (${Math.round(pct)}%). Mantenha o app aberto.`);
}
function setDlUi(run){$('dbGo').hidden=run;$('dbStop').hidden=!run;$('dbDelBtn').disabled=run}
async function dbRefresh(){
  $('dbUse').checked=S.offline!==false;
  let st={};try{st=(await dbGet('state'))||{}}catch(e){dbMsg('Não foi possível usar o armazenamento do navegador ('+e.message+').');return}
  const mb=b=>(b/1e6).toFixed(1).replace('.',',');
  if(st.building&&!dlRun){
    $('dbFill').style.width=(st.total?st.bcount/st.total*100:0)+'%';
    dbMsg(`Download interrompido: ${st.bcount} de ${st.total||'?'} cartas.`+(st.active?` A base anterior (${st.count} cartas) continua valendo.`:''));
    $('dbGo').textContent='Continuar download';
  }else if(st.active&&!dlRun){
    $('dbFill').style.width='100%';
    dbMsg(`Base baixada em ${fmtDate(st.date)}: ${st.count} cartas, cerca de ${mb(st.bytes)} MB.`);
    $('dbGo').textContent='Atualizar base';
  }else if(!dlRun){
    $('dbFill').style.width='0';dbMsg('Nenhuma base baixada ainda.');$('dbGo').textContent='Baixar agora';
  }
}
async function dbDownload(){
  if(dlRun)return;
  dlRun=true;dlCancel=false;netTok++;setDlUi(true);
  try{
    let st=(await dbGet('state'))||{};
    if(!st.building){st.building=Date.now();st.nextPage=1;st.total=0;st.bcount=0;st.bbytes=0}
    await dbSet('state',st);
    let ord=true;
    for(;;){
      if(dlCancel)throw new Error('cancelado');
      const pg=st.nextPage;let j;
      try{j=await getJson(dlUrl(pg,ord),{msg:(n,err,wait)=>dbMsg(`A API não respondeu (${err}). Nova tentativa em ${Math.ceil(wait/1000)}s…`)})}
      catch(e){if(ord&&e.fatal){ord=false;continue}throw e}
      const cards=j.data.map(c=>({k:st.building+':'+c.id,v:st.building,id:c.id,n:c.name,no:c.number,a:c.artist||'',s:c.set.id,sn:c.set.name,d:c.set.releaseDate,pt:c.set.printedTotal,pc:c.set.ptcgoCode||'',im:(c.images&&c.images.small)||'',il:(c.images&&c.images.large)||''}));
      await dbPut(cards);
      st.total=j.totalCount;st.bcount+=cards.length;st.bbytes+=JSON.stringify(cards).length;st.nextPage=pg+1;
      await dbSet('state',st);dbProgress(st);
      if(!cards.length||st.bcount>=st.total||pg>=Math.ceil(st.total/PGSZ))break;
    }
    st.active=st.building;st.count=st.bcount;st.bytes=st.bbytes;st.date=Date.now();
    delete st.building;delete st.nextPage;delete st.bcount;delete st.bbytes;
    await dbSet('state',st);await dbPurge(st.active);localCache=null;
    dbMsg('Download concluído.');
  }catch(e){
    if(e.message==='cancelado')dbMsg('Download pausado. Toque em “Continuar download” para retomar de onde parou.');
    else dbMsg('Falha no download ('+e.message+'). Toque em “Continuar download” para retomar.');
  }finally{dlRun=false;setDlUi(false);dbRefresh()}
}
$('dbBtn').onclick=()=>{dbRefresh();$('dbDlg').showModal()};
$('dbClose').onclick=()=>$('dbDlg').close();
$('dbGo').onclick=dbDownload;
$('dbStop').onclick=()=>{dlCancel=true;netTok++};
$('dbUse').onchange=e=>{S.offline=e.target.checked;save()};
$('dbDelBtn').onclick=async()=>{
  if(!confirm('Apagar a base de cartas baixada neste aparelho? Seus sets e cartas não são afetados.'))return;
  await dbWipe();dbRefresh();
};
