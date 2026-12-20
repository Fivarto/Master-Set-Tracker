function closeMenu(){$('menu').hidden=true;$('setMenu').hidden=true;$('menuBtn').setAttribute('aria-expanded','false');$('setBtn').setAttribute('aria-expanded','false')}
$('menuBtn').onclick=()=>{const o=$('menu').hidden;$('setMenu').hidden=true;$('menu').hidden=!o;$('menuBtn').setAttribute('aria-expanded',String(o))};
document.addEventListener('click',e=>{if(!e.target.closest('.menuwrap'))closeMenu()});
$('menu').addEventListener('click',e=>{if(e.target.closest('button'))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});

function openNewSet(fid){
  $('nsFolder').innerHTML='<option value="">Sem pasta</option>'+S.folders.map(f=>`<option value="${f.id}">${esc(fIcon(f))} ${esc(f.name)}</option>`).join('');
  $('nsFolderRow').hidden=!S.folders.length;
  $('nsFolder').value=fid||(cur()&&cur().folder)||'';
  $('nsName').value='';$('nsDlg').showModal();$('nsName').focus();
}
function createSet(){
  const n=$('nsName').value.trim();if(!n){$('nsName').focus();return}
  const fid=$('nsFolder').value,x={id:uid(),name:n,cards:[]};
  if(fid){x.folder=fid;const f=S.folders.find(y=>y.id===fid);if(f)f.open=true}
  S.sets.push(x);S.cur=x.id;save();render();$('nsDlg').close();
  if($('orgDlg').open)orgRender();
}
function newFolder(){
  const n=prompt('Nome da pasta (ex.: Master Set Artistas):');if(!n||!n.trim())return;
  S.folders.push({id:uid(),name:n.trim(),open:true});save();render();
  if($('orgDlg').open)orgRender();
}
$('newSet').onclick=()=>openNewSet();$('newFolder').onclick=newFolder;
$('nsOk').onclick=createSet;$('nsClose').onclick=()=>$('nsDlg').close();
$('nsName').onkeydown=e=>{if(e.key==='Enter')createSet()};

$('syBtn').onclick=()=>{$('syOn').checked=S.sync!==false;$('syInfo').textContent=`${syncGroups().length} carta(s) aparecem em mais de um set.`;$('syDlg').showModal()};
$('syOn').onchange=e=>{S.sync=e.target.checked;save()};
$('syNow').onclick=()=>{const n=syncAll();save();render();$('syInfo').textContent=`${n} carta(s) atualizada(s). ${syncGroups().length} carta(s) aparecem em mais de um set.`};
$('syClose').onclick=()=>$('syDlg').close();

let ed=null;
const edItem=()=>ed&&(ed.kind==='folder'?S.folders.find(f=>f.id===ed.id):S.sets.find(x=>x.id===ed.id));
function markIcon(){const v=$('edIcon').value.trim();document.querySelectorAll('#edIcons .ico').forEach(b=>b.classList.toggle('on',b.dataset.ic===v))}
function openEdit(kind,id){
  ed={kind,id};const x=edItem();if(!x)return;
  $('edTitle').textContent=kind==='folder'?'Editar pasta':'Editar master set';
  $('edName').value=x.name;$('edIcon').value=x.icon||'';
  $('edNoIcon').textContent=kind==='folder'?'Padrão (📁)':'Sem ícone';
  $('edIcons').innerHTML=ICONS.map(i=>`<button type="button" class="ico" data-ic="${i}">${i}</button>`).join('');
  markIcon();$('edDlg').showModal();$('edName').focus();
}
function saveEdit(){
  const x=edItem(),n=$('edName').value.trim();if(!x)return;
  if(!n){$('edName').focus();return}
  x.name=n;const ic=Array.from($('edIcon').value.trim()).slice(0,12).join('');
  if(ic)x.icon=ic;else delete x.icon;
  save();render();$('edDlg').close();if($('orgDlg').open)orgRender();
}
$('edIcons').onclick=e=>{const b=e.target.closest('.ico');if(b){$('edIcon').value=b.dataset.ic;markIcon()}};
$('edIcon').oninput=markIcon;
$('edNoIcon').onclick=()=>{$('edIcon').value='';markIcon()};
$('edOk').onclick=saveEdit;$('edClose').onclick=()=>$('edDlg').close();
$('edName').onkeydown=e=>{if(e.key==='Enter')saveEdit()};
$('edCur').onclick=()=>{if(cur())openEdit('set',cur().id)};
$('edCurF').onclick=()=>{const c=cur();if(c&&c.folder)openEdit('folder',c.folder)};

let mvId=null,adF=null;
function openMove(id){
  const x=S.sets.find(y=>y.id===id);if(!x)return;mvId=id;
  const hasF=S.folders.some(f=>f.id===x.folder);
  $('mvTitle').textContent=`Mover “${x.name}” para…`;
  $('mvList').innerHTML=`<button class="mvopt" data-mf="" ${!hasF?'disabled':''}>Sem pasta${!hasF?' (atual)':''}</button>`
    +S.folders.map(f=>`<button class="mvopt" data-mf="${f.id}" ${f.id===x.folder?'disabled':''}>${esc(fIcon(f))} ${esc(f.name)}${f.id===x.folder?' (atual)':''}</button>`).join('')
    +'<button class="mvopt" data-mnew>+ Nova pasta…</button>';
  $('mvDlg').showModal();
}
$('mvList').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const x=S.sets.find(y=>y.id===mvId);if(!x)return;
  if('mnew' in b.dataset){const n=prompt('Nome da nova pasta:');if(!n||!n.trim())return;const f={id:uid(),name:n.trim(),open:true};S.folders.push(f);x.folder=f.id}
  else if(b.dataset.mf){x.folder=b.dataset.mf;const f=S.folders.find(y=>y.id===x.folder);if(f)f.open=true}
  else delete x.folder;
  save();render();$('mvDlg').close();if($('orgDlg').open)orgRender();
});
$('mvClose').onclick=()=>$('mvDlg').close();
$('mvCur').onclick=()=>{if(cur())openMove(cur().id)};

function openAddExisting(fid){
  const f=S.folders.find(y=>y.id===fid);if(!f)return;adF=fid;
  $('adTitle').textContent=`Adicionar sets à pasta “${f.name}”`;
  const c=S.sets.filter(x=>x.folder!==fid);
  $('adList').innerHTML=c.length?c.map(x=>{const fo=S.folders.find(y=>y.id===x.folder);return `<label class="orow"><input type="checkbox" data-adx="${x.id}"><span>${esc(sName(x))} <small class="msg">${x.cards.length} cartas · ${fo?'em '+esc(fIcon(fo))+' '+esc(fo.name):'sem pasta'}</small></span></label>`}).join(''):'<div class="empty">Não há outros sets para adicionar. Crie um novo com “+ Set”.</div>';
  $('adOk').disabled=true;$('adOk').textContent='Adicionar';$('adDlg').showModal();
}
$('adList').addEventListener('change',()=>{const n=$('adList').querySelectorAll('input:checked').length;$('adOk').disabled=!n;$('adOk').textContent=n?`Adicionar (${n})`:'Adicionar'});
$('adOk').onclick=()=>{
  [...$('adList').querySelectorAll('input:checked')].forEach(i=>{const x=S.sets.find(y=>y.id===i.dataset.adx);if(x)x.folder=adF});
  const f=S.folders.find(y=>y.id===adF);if(f)f.open=true;
  save();render();$('adDlg').close();if($('orgDlg').open)orgRender();
};
$('adClose').onclick=()=>$('adDlg').close();

const fOpts=sel=>'<option value="">Sem pasta</option>'+S.folders.map(f=>`<option value="${f.id}" ${f.id===sel?'selected':''}>${esc(fIcon(f))} ${esc(f.name)}</option>`).join('');
const srow=x=>`<div class="orow srow"><span>${esc(sName(x))} <small class="msg">${x.cards.length} cartas</small></span><span class="sp"></span><select data-omv="${x.id}" aria-label="Mover para pasta">${fOpts(x.folder)}</select><button data-osren="${x.id}">Editar</button><button data-osdel="${x.id}">Excluir</button></div>`;
function orgRender(){
  let h='';
  S.folders.forEach(f=>{
    const ss=S.sets.filter(x=>x.folder===f.id);
    h+=`<div class="orow frow"><b>${esc(fIcon(f))} ${esc(f.name)}</b><small class="msg">${ss.length} sets</small><span class="sp"></span><button data-ofadd="${f.id}">+ Set</button><button data-ofexist="${f.id}">+ Existente</button><button data-ofren="${f.id}">Editar</button><button data-ofdel="${f.id}">Excluir pasta</button></div>`+(ss.map(srow).join('')||'<div class="msg" style="padding:6px 22px">Pasta vazia</div>');
  });
  const r=rootSets();
  if(r.length)h+=(S.folders.length?'<div class="orow frow"><b>Sem pasta</b></div>':'')+r.map(srow).join('');
  $('orgTree').innerHTML=h||'<div class="empty">Nada aqui ainda. Crie uma pasta ou um set.</div>';
}
$('orgBtn').onclick=()=>{orgRender();$('orgDlg').showModal()};
$('orgClose').onclick=()=>$('orgDlg').close();
$('orgNewF').onclick=newFolder;$('orgNewS').onclick=()=>openNewSet();
$('orgTree').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset,done=()=>{save();render();orgRender()};
  if(d.ofadd){openNewSet(d.ofadd);return}
  if(d.ofexist){openAddExisting(d.ofexist);return}
  if(d.ofren){openEdit('folder',d.ofren);return}
  if(d.ofdel){const f=S.folders.find(y=>y.id===d.ofdel);if(confirm(`Excluir a pasta "${f.name}"? Os sets dentro dela não serão apagados: ficam sem pasta.`)){S.sets.forEach(x=>{if(x.folder===f.id)delete x.folder});S.folders=S.folders.filter(y=>y!==f);done()}return}
  if(d.osren){openEdit('set',d.osren);return}
  if(d.osdel){const x=S.sets.find(y=>y.id===d.osdel);if(confirm(`Excluir o set "${x.name}" e todas as suas cartas?`)){deleteSetCardImages(x);S.sets=S.sets.filter(y=>y!==x);if(S.cur===x.id)S.cur=S.sets[0]?S.sets[0].id:null;done()}return}
});
$('orgTree').addEventListener('change',e=>{
  const id=e.target.dataset.omv;if(!id)return;
  const x=S.sets.find(y=>y.id===id);if(e.target.value)x.folder=e.target.value;else delete x.folder;
  save();render();orgRender();
});
$('delSet').onclick=()=>{const s=cur();if(s&&confirm(`Excluir o set "${s.name}" e todas as suas cartas?`)){deleteSetCardImages(s);S.sets=S.sets.filter(x=>x!==s);S.cur=S.sets[0]?S.sets[0].id:null;save();render()}};

const CARD_IMG_DB='master-sets-card-images';
let cardImgDbPromise=null,imageCamStream=null;
let cardImageLoadError='';
function cardImgDb(){
  if(!window.indexedDB)return Promise.reject(new Error('armazenamento de imagens indisponível neste navegador'));
  return cardImgDbPromise||(cardImgDbPromise=new Promise((resolve,reject)=>{
    const request=indexedDB.open(CARD_IMG_DB,1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('images'))request.result.createObjectStore('images',{keyPath:'key'})};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>{cardImgDbPromise=null;reject(request.error||new Error('falha ao abrir armazenamento de imagens'))};
  }));
}
const cardImgRequest=request=>new Promise((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error('falha ao acessar imagem salva'));
});
const cardImgTransaction=transaction=>new Promise((resolve,reject)=>{
  transaction.oncomplete=resolve;
  transaction.onerror=()=>reject(transaction.error||new Error('falha ao salvar imagem'));
  transaction.onabort=()=>reject(transaction.error||new Error('salvamento de imagem cancelado'));
});
async function loadCardImages(){
  const db=await cardImgDb(),transaction=db.transaction('images','readonly');
  const images=await cardImgRequest(transaction.objectStore('images').getAll());
  const used=new Set(S.sets.flatMap(s=>s.cards.map(c=>c.localImageKey).filter(Boolean)));
  const found=new Set(images.map(image=>image.key));
  images.forEach(image=>{
    if(used.has(image.key))localCardImageUrls.set(image.key,URL.createObjectURL(image.blob));
  });
  S.sets.forEach(s=>s.cards.forEach(c=>{if(c.localImageKey&&!found.has(c.localImageKey))delete c.localImageKey}));
  const unused=images.filter(image=>!used.has(image.key));
  if(unused.length){
    const cleanup=db.transaction('images','readwrite'),store=cleanup.objectStore('images');
    unused.forEach(image=>store.delete(image.key));
    await cardImgTransaction(cleanup);
  }
  cardImageLoadError='';
  save();
  render();
}
async function saveCardImage(key,blob){
  const db=await cardImgDb(),transaction=db.transaction('images','readwrite');
  transaction.objectStore('images').put({key,blob,type:blob.type,updated:Date.now()});
  await cardImgTransaction(transaction);
  const previous=localCardImageUrls.get(key);
  if(previous)URL.revokeObjectURL(previous);
  localCardImageUrls.set(key,URL.createObjectURL(blob));
}
async function deleteCardImage(key){
  if(!key)return;
  const db=await cardImgDb(),transaction=db.transaction('images','readwrite');
  transaction.objectStore('images').delete(key);
  await cardImgTransaction(transaction);
  const previous=localCardImageUrls.get(key);
  if(previous)URL.revokeObjectURL(previous);
  localCardImageUrls.delete(key);
}
function deleteSetCardImages(set){
  set.cards.filter(card=>card.localImageKey).forEach(card=>
    deleteCardImage(card.localImageKey).catch(error=>console.error('Não foi possível apagar a imagem local da carta.',error))
  );
}
async function replaceCardImages(images){
  const records=Object.entries(images).map(([key,dataUrl])=>{
    if(typeof dataUrl!=='string'||dataUrl.length>12*1024*1024)throw new Error('backup contém uma imagem inválida ou muito grande');
    const parts=dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
    if(!parts)throw new Error('backup contém uma imagem local inválida');
    const binary=atob(parts[2]),bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    const blob=new Blob([bytes],{type:parts[1]});
    return {key,blob,type:blob.type,updated:Date.now()};
  });
  const db=await cardImgDb(),transaction=db.transaction('images','readwrite'),store=transaction.objectStore('images');
  store.clear();records.forEach(record=>store.put(record));
  await cardImgTransaction(transaction);
  localCardImageUrls.forEach(url=>URL.revokeObjectURL(url));
  localCardImageUrls.clear();
  records.forEach(record=>localCardImageUrls.set(record.key,URL.createObjectURL(record.blob)));
}
function blobDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error||new Error('não foi possível preparar a imagem para o backup'));
    reader.readAsDataURL(blob);
  });
}
async function exportBackup(){
  const keys=new Set(S.sets.flatMap(s=>s.cards.map(c=>c.localImageKey).filter(Boolean)));
  const localImages={};
  if(keys.size){
    const db=await cardImgDb(),transaction=db.transaction('images','readonly');
    const images=await cardImgRequest(transaction.objectStore('images').getAll());
    for(const image of images)if(keys.has(image.key))localImages[image.key]=await blobDataUrl(image.blob);
  }
  const backup={...S,localImages};
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,1)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='master-sets-backup.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('impBtn').onclick=()=>$('impFile').click();
$('expBtn').onclick=()=>exportBackup().catch(error=>alert(`Não foi possível exportar o backup (${error.message}).`));
$('impFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    const backup=JSON.parse(await file.text());
    if(!backup||!Array.isArray(backup.sets))throw new Error('formato de backup inválido');
    if(!confirm('Isso substitui os dados atuais. Continuar?'))return;
    const images=backup.localImages&&typeof backup.localImages==='object'?backup.localImages:{};
    delete backup.localImages;
    await replaceCardImages(images);
    S=backup;S.folders=S.folders||[];if(!S.layout)S.layout='binder';
    S.sets.forEach(s=>s.cards.forEach(c=>{if(c.localImageKey&&!images[c.localImageKey])delete c.localImageKey}));
    if(!cur())S.cur=S.sets[0]?S.sets[0].id:null;
    resetPages();save();render();
  }catch(error){alert(`Não foi possível importar o backup (${error.message}).`)}
  finally{e.target.value=''}
};

const VMAP={normal:'Normal',unlimited:'Normal',holofoil:'Holo',unlimitedHolofoil:'Holo',reverseHolofoil:'Reverse Holo','1stEditionHolofoil':'Primeira edição','1stEditionNormal':'Primeira edição'};
function availPtcg(t){
  if(!t||!t.prices)return undefined;
  const a=new Set(Object.keys(t.prices).map(k=>VMAP[k]).filter(Boolean));
  return a.size?VERS.filter(n=>a.has(n)):undefined;
}
function availDex(v){
  if(!v)return undefined;
  const a=[];
  if(v.normal)a.push('Normal');if(v.holo)a.push('Holo');if(v.reverse)a.push('Reverse Holo');if(v.firstEdition)a.push('Primeira edição');if(v.wPromo)a.push('Promo');
  return a;
}
let dShowAll=false,dId=null,lbBack=false,lbList=[],lbI=0;
const dCard=()=>{const r=findCard(dId);return r&&r.c};
function versNames(c,v){
  const all=[...VERS,...Object.keys(v).filter(k=>!VERS.includes(k))];
  return (!c||!c.avail||dShowAll)?all:all.filter(n=>c.avail.includes(n)||n in v||n==='Outra');
}
function updVMsg(){
  const c=dCard();if(!c)return;
  $('dVMsg').textContent=!c.avail?'Versões existentes desta carta desconhecidas: mostrando todas.':dShowAll?'Mostrando todas as versões.':`Mostrando só as versões que existem para esta carta (fonte: ${c.availSrc||'base de dados'}).`;
  $('dAll').textContent=dShowAll?'Mostrar só as existentes':'Mostrar todas';$('dAll').hidden=!c.avail;
}
function updVTot(){const n=Object.values(readVers()).reduce((a,b)=>a+b,0);$('dVTot').textContent=n?`Total: ${n} carta${n>1?'s':''}`:''}
function renderVers(v){
  const names=versNames(dCard(),v);
  $('dVers').innerHTML=names.map(n=>{const on=n in v;return `<div class="vrow"><label><input type="checkbox" data-vn="${esc(n)}" ${on?'checked':''}> ${esc(n)}</label><input type="number" min="1" step="1" inputmode="numeric" data-vq="${esc(n)}" value="${v[n]||1}" aria-label="Quantidade de ${esc(n)}" ${on?'':'hidden'}></div>`}).join('')+'<div class="msg" id="dVTot"></div>';
  updVTot();updVMsg();
}
function readVers(){
  const vs={};
  $('dVers').querySelectorAll('input[data-vn]:checked').forEach(i=>{
    const q=$('dVers').querySelector(`input[data-vq="${CSS.escape(i.dataset.vn)}"]`);
    vs[i.dataset.vn]=Math.max(1,parseInt(q.value,10)||1);
  });
  return vs;
}
$('dAll').onclick=()=>{dShowAll=!dShowAll;renderVers(readVers())};
$('dRef').onclick=async()=>{
  const c=dCard();if(!c)return;const m=$('dVMsg');m.textContent='Consultando a internet…';
  try{
    let av,src;const k=c.key||'';
    if(k.startsWith('dex:')){const d=await dexJson(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(k.slice(4))}`);av=availDex(d.variants);src='TCGdex'}
    else if(k.includes('-')){const j=await dexJson(`https://api.pokemontcg.io/v2/cards/${encodeURIComponent(k)}?select=tcgplayer`);av=availPtcg(j.data&&j.data.tcgplayer);src='Pokémon TCG API'}
    else{m.textContent='Esta carta foi cadastrada manualmente, então não há como consultar as versões.';return}
    if(!av){m.textContent='A base de dados não informa as versões desta carta. Mostrando todas.';return}
    c.avail=av;c.availSrc=src;save();renderVers(readVers());
  }catch(e){m.textContent='Não consegui consultar agora ('+e.message+').'}
};
$('dCond').innerHTML=CONDS.map(v=>`<option value="${v}">${v||'Não informada'}</option>`).join('');
const big=c=>(c.localImageKey&&localCardImageUrls.get(c.localImageKey))||c.big||(c.img&&/images\.pokemontcg\.io/.test(c.img)?c.img.replace(/\.png$/,'_hires.png'):c.img);
async function makeCardImageBlob(source){
  if(source instanceof Blob&&source.size>20*1024*1024)throw new Error('a imagem deve ter no máximo 20 MB');
  let image=source,objectUrl='';
  if(source instanceof Blob){
    if(typeof createImageBitmap==='function')image=await createImageBitmap(source);
    else{
      objectUrl=URL.createObjectURL(source);
      image=new Image();image.src=objectUrl;await image.decode();
    }
  }
  try{
    const width=image.naturalWidth||image.videoWidth||image.width;
    const height=image.naturalHeight||image.videoHeight||image.height;
    if(!width||!height)throw new Error('não foi possível ler a imagem');
    const scale=Math.min(1,1800/width,2400/height);
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
    const context=canvas.getContext('2d');
    if(!context)throw new Error('não foi possível processar a imagem');
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(
      result=>result?resolve(result):reject(new Error('não foi possível compactar a imagem')),
      'image/jpeg',.84
    ));
    if(blob.size>8*1024*1024)throw new Error('a imagem compactada excedeu o limite de 8 MB');
    return blob;
  }finally{
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    if(image!==source&&typeof image.close==='function')image.close();
  }
}
async function useCardImage(source){
  const c=dCard();if(!c)return;
  $('dImgMsg').textContent='Preparando e salvando imagem…';
  try{
    const blob=await makeCardImageBlob(source);
    await saveCardImage(c.id,blob);
    c.localImageKey=c.id;c.img='';c.big='';
    $('dUrl').value='';$('dImg').src=cardImageUrl(c);
    $('dImgMsg').textContent='Imagem salva neste aparelho.';
    propagate(c,true);save();render();
  }catch(error){
    $('dImgMsg').textContent=`Não foi possível salvar a imagem (${error.message}).`;
  }
}
function stopImageCamera(){
  if(imageCamStream){imageCamStream.getTracks().forEach(track=>track.stop());imageCamStream=null}
  $('imageCamVideo').srcObject=null;
}
async function openImageCamera(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    $('dImgMsg').textContent='Câmera indisponível. Use “Escolher imagem” para selecionar uma foto.';
    return;
  }
  try{
    imageCamStream=await navigator.mediaDevices.getUserMedia({
      video:{facingMode:{ideal:'environment'}},audio:false
    });
    const video=$('imageCamVideo');video.srcObject=imageCamStream;
    $('imageCam').showModal();await video.play();
  }catch(error){
    if($('imageCam').open)$('imageCam').close();
    stopImageCamera();
    $('dImgMsg').textContent=`Não foi possível abrir a câmera (${error.name||error.message}). Verifique a permissão ou escolha uma imagem.`;
  }
}
async function updateCardImageUrl(){
  const c=dCard();if(!c)return;
  const url=$('dUrl').value.trim();
  if(url===(c.img||'')&&!c.localImageKey)return;
  $('dImgMsg').textContent='Atualizando imagem…';
  try{
    await deleteCardImage(c.localImageKey||c.id);
    delete c.localImageKey;c.img=url;c.big='';
    if(url)$('dImg').src=url;else $('dImg').removeAttribute('src');
    $('dImgMsg').textContent=url?'Imagem por URL atualizada.':'Imagem removida.';
    save();render();
  }catch(error){
    $('dImgMsg').textContent=`Não foi possível atualizar a imagem (${error.message}).`;
  }
}

function openDet(id){
  dId=id;const c=dCard();$('dPhys').hidden=isPocket(c);
  $('dName').textContent=c.name;$('dSub').textContent=`${c.set||''} ${c.num?'#'+c.num:''}`;
  const image=cardImageUrl(c);if(image)$('dImg').src=image;else $('dImg').removeAttribute('src');
  $('dImgMsg').textContent=cardImageLoadError&&c.localImageKey
    ?`Não foi possível carregar a foto local (${cardImageLoadError}).`
    :'Fotos são compactadas, armazenadas neste aparelho e incluídas nos backups.';
  $('dImgFile').value='';$('dCamFile').value='';$('dOwn').checked=!!c.owned;
  $('dCond').value=c.cond||'';dShowAll=false;renderVers(versOf(c));
  $('dPrice').value=c.price>0?c.price:'';$('dUrl').value=c.img||'';
  $('det').showModal();
}
function upd(){
  const c=dCard();if(!c)return;
  c.owned=$('dOwn').checked;c.cond=$('dCond').value;c.vers=readVers();delete c.ver;
  c.price=$('dPrice').value===''?'':parseFloat($('dPrice').value);
  propagate(c,true);save();render();
}
['dOwn','dCond','dPrice'].forEach(i=>$(i).addEventListener('change',upd));
$('dUrl').addEventListener('change',updateCardImageUrl);
function handleCardImageFile(e){
  const file=e.target.files[0];e.target.value='';
  if(file&&file.type.startsWith('image/'))useCardImage(file);
  else if(file)$('dImgMsg').textContent='Escolha um arquivo de imagem válido.';
}
$('dImgFile').onchange=handleCardImageFile;
$('dCamFile').onchange=handleCardImageFile;
$('dWebCam').onclick=openImageCamera;
$('imageCam').addEventListener('close',stopImageCamera);
$('imageCamClose').onclick=$('imageCamCancel').onclick=()=>$('imageCam').close();
$('imageCamShot').onclick=async()=>{
  const video=$('imageCamVideo');
  if(!video.videoWidth||!video.videoHeight){
    $('dImgMsg').textContent='A câmera ainda não está pronta. Aguarde e tente novamente.';
    return;
  }
  try{
    const blob=await makeCardImageBlob(video);
    $('imageCam').close();await useCardImage(blob);
  }catch(error){
    $('dImgMsg').textContent=`Não foi possível capturar a foto (${error.message}).`;
  }
};
$('dVers').addEventListener('change',e=>{
  const n=e.target.dataset.vn;
  if(n){const q=$('dVers').querySelector(`input[data-vq="${CSS.escape(n)}"]`);q.hidden=!e.target.checked;if(e.target.checked){$('dOwn').checked=true;if(!(parseInt(q.value,10)>0))q.value=1}}
  updVTot();upd();
});
$('dClose').onclick=()=>$('det').close();

function showLb(){
  const c=lbList[lbI],im=$('lbImg');
  im.onerror=()=>{im.onerror=null;im.src=cardImageUrl(c)};
  im.src=big(c);
  $('lbCap').textContent=`${c.name} · ${c.set||''} ${c.num?'#'+c.num:''} · ${c.owned?'Na coleção':'Faltando'} (${lbI+1}/${lbList.length})`;
}
function openLb(id,fromDet){
  const r=findCard(id);lbList=r?visible(r.s):[];lbI=Math.max(0,lbList.findIndex(c=>c.id===id));
  lbBack=!!fromDet;if(fromDet)$('det').close();
  $('lb').hidden=false;showLb();
  if($('lb').requestFullscreen)$('lb').requestFullscreen().catch(()=>{});
}
function closeLb(){
  $('lb').hidden=true;
  if(document.fullscreenElement)document.exitFullscreen();
  if(lbBack){lbBack=false;$('det').showModal()}
}
function stepLb(d){if(!lbList.length)return;lbI=(lbI+d+lbList.length)%lbList.length;showLb()}
$('dFull').onclick=()=>openLb(dId,true);
$('dImg').onclick=()=>openLb(dId,true);
$('lbX').onclick=closeLb;$('lbPrev').onclick=()=>stepLb(-1);$('lbNext').onclick=()=>stepLb(1);
$('lb').addEventListener('click',e=>{if(e.target.id==='lb')closeLb()});
document.addEventListener('keydown',e=>{
  if($('lb').hidden)return;
  if(e.key==='Escape')closeLb();
  if(e.key==='ArrowLeft')stepLb(-1);
  if(e.key==='ArrowRight')stepLb(1);
});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&!$('lb').hidden)closeLb()});

/* ---- Modelo A: seletor de sets, busca, filtros, toque e segure ---- */
let srchOpen=false,lpT=null,lpFired=false,lpPos=null;
function setMenuHtml(){
  const row=x=>{const st=stats(x.cards);return `<button data-sm="${x.id}" class="${S.view!=='multi'&&S.cur===x.id?'on':''}"><span>${esc(sName(x))}</span><small class="msg">${st.own}/${st.tot}</small></button>`};
  let h=`<button data-sm="*" class="${S.view==='multi'?'on':''}">Todos os sets</button>`;
  S.folders.forEach(f=>{const ss=S.sets.filter(x=>x.folder===f.id);if(ss.length)h+=`<div class="mh">${esc(fIcon(f))} ${esc(f.name)}</div>`+ss.map(row).join('')});
  const r=rootSets();
  if(r.length)h+=(S.folders.length?'<div class="mh">Sem pasta</div>':'')+r.map(row).join('');
  return h+'<button data-sm="+new">+ Novo master set</button>';
}
$('setBtn').onclick=()=>{const o=$('setMenu').hidden;$('menu').hidden=true;$('setMenu').hidden=!o;$('setBtn').setAttribute('aria-expanded',String(o))};
$('setMenu').addEventListener('click',e=>{
  const b=e.target.closest('[data-sm]');if(!b)return;const v=b.dataset.sm;closeMenu();
  if(v==='+new'){openNewSet();return}
  if(v==='*')S.view='multi';else{S.cur=v;S.view='one'}
  resetPages();save();render();
});
$('srchBtn').onclick=()=>{if(!$('searchRow').hidden&&!Q()){srchOpen=false;render();return}srchOpen=true;render();$('cardQ').focus()};
$('bottomNav').addEventListener('click',e=>{
  const b=e.target.closest('[data-nav]');if(!b)return;
  e.stopPropagation();
  const actions={sets:'setBtn',search:'srchBtn',add:'addBtn',more:'menuBtn'};
  const target=$(actions[b.dataset.nav]);if(target)target.click();
});
$('cardQ').addEventListener('keydown',e=>{if(e.key==='Escape'){srchOpen=false;render()}});
$('fltBtn').onclick=()=>$('fltDlg').showModal();
$('fltClose').onclick=$('fltOk').onclick=()=>$('fltDlg').close();
$('fltReset').onclick=()=>{$('filter').value='all';$('sort').value='date';$('cardQ').value='';srchOpen=false;resetPages();render()};
$('dDel').onclick=()=>{const r=findCard(dId);if(!r)return;if(confirm('Remover esta carta do set?')){r.s.cards=r.s.cards.filter(c=>c!==r.c);deleteCardImage(r.c.localImageKey||r.c.id).catch(error=>console.error('Não foi possível apagar a imagem local da carta.',error));save();$('det').close();render()}};
$('area').addEventListener('pointerdown',e=>{
  lpFired=false;if(e.pointerType==='mouse')return;
  const c=e.target.closest('.card');if(!c||e.target.closest('button'))return;
  lpPos={x:e.clientX,y:e.clientY};clearTimeout(lpT);
  lpT=setTimeout(()=>{lpFired=true;openDet(c.dataset.id)},500);
});
$('area').addEventListener('pointermove',e=>{if(lpT&&lpPos&&Math.hypot(e.clientX-lpPos.x,e.clientY-lpPos.y)>10){clearTimeout(lpT);lpT=null}});
['pointerup','pointercancel'].forEach(t=>$('area').addEventListener(t,()=>{clearTimeout(lpT);lpT=null}));
$('area').addEventListener('contextmenu',e=>{const c=e.target.closest('.card');if(!c)return;e.preventDefault();if(!$('det').open)openDet(c.dataset.id)});
if(S.sets.some(s=>s.cards.some(c=>c.localImageKey))){
  loadCardImages().catch(error=>{
    cardImageLoadError=error.message||String(error);
    console.error('Não foi possível carregar as imagens locais das cartas.',error);
  });
}
