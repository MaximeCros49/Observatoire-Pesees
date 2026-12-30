import {comparable,thirds,delta,profile,rangeStatistics,heatmapPlan} from './profiles.mjs';
import {filterFolderFiles} from './folder-import.mjs';
import {parsePages,stats as rawStats} from './parser.mjs';
import {PRODUCTS,makeThreshold,classifyWeight} from './products.mjs';
const $=id=>document.getElementById(id), fmt=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}):'—', g=(v,d=1)=>fmt(v,d)+' g', sign=v=>Number.isFinite(v)?(v>0?'+':'')+g(v,2):'—';
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let product='CDD',threshold=makeThreshold(334.5,8),TARGET=334.5,LOW=326.5,HIGH=342.5;
const sessions=new Map(),settings=new Map(Object.entries(PRODUCTS).map(([id,p])=>[id,{target:p.target??null,tolerance:p.tolerance??null,theoretical:!!p.theoretical}]));
const classify=v=>classifyWeight(v,threshold);
const stats=v=>{if(!v.length)return null;const result=rawStats(v);const count={low:null,ok:null,high:null};if(threshold){count.low=count.ok=count.high=0;for(const p of v)count[classify(p.weight)]++;}return {...result,count}};

const palettes={
 light:{axis:'#647c77',grid:'#e4ece8',band:'#e6f4eb',reference:'#639c8e',line:'#267b73',individual:'#bfd0cd99',bars:'#63a998',low:'#387bb4',ok:'#267b73',high:'#bd5b59',neutral:'#8da9a3',mask:'rgba(255,255,255,.72)',edge:'#267b73',sdOk:'#69b69c',sdHigh:'#d79083'},
 dark:{axis:'#a2b7b8',grid:'#344950',band:'#28483e',reference:'#80b9ab',line:'#70d1bb',individual:'#6c8c8a9e',bars:'#64bbab',low:'#82bafb',ok:'#70d1bb',high:'#ef9d96',neutral:'#92aaa9',mask:'rgba(27,41,46,.76)',edge:'#70d1bb',sdOk:'#70d1bb',sdHigh:'#ef9d96'}
};
let theme='dark',color=palettes.dark;
function setTheme(next,save=true){
 theme=next==='light'?'light':'dark';color=palettes[theme];
 document.documentElement.dataset.theme=theme;
 $('themeToggle').setAttribute('aria-checked',String(theme==='dark'));
 $('themeToggle').setAttribute('title',theme==='dark'?'Activer le mode clair':'Activer le mode sombre');
 if(save)try{localStorage.setItem('mdr-weigh-theme',theme)}catch{}
 requestAnimationFrame(drawAll);
}
$('themeToggle').onclick=()=>setTheme(theme==='dark'?'light':'dark');
let rangeStart=0,rangeEnd=100,profileData=profile([]),rangeFrame=0;
function resetRange(){rangeStart=0;rangeEnd=100;}
function refreshRange(){
 const active=profileData.eligible.length>0;
 $('rangeStart').disabled=$('rangeEnd').disabled=$('rangeReset').disabled=!active;
 $('rangeStart').value=rangeStart;$('rangeEnd').value=rangeEnd;
 $('rangeStart').setAttribute('aria-valuetext',rangeStart+' %');$('rangeEnd').setAttribute('aria-valuetext',rangeEnd+' %');
 $('rangeFill').style.left=rangeStart+'%';$('rangeFill').style.right=(100-rangeEnd)+'%';
 $('rangeCurrent').textContent=rangeStart+' % – '+rangeEnd+' %';
 const st=rangeStatistics(profileData.eligible,rangeStart,rangeEnd);
 $('rangeAvg').textContent=st.n?g(st.avg,2):'—';
 $('rangeSD').textContent=st.sd!==null?g(st.sd,2):'—';
 $('rangeN').textContent=st.n.toLocaleString('fr-FR');
 $('rangeTarget').textContent=st.n?vsTarget(st.avg):'Aucune pesée dans cette plage';
 $('rangeTickets').textContent=st.tickets+' / '+profileData.eligible.length+' ticket(s)';
}
function rangeChange(which,value){
 if(!profileData.eligible.length)return;
 if(which==='start')rangeStart=Math.max(0,Math.min(rangeEnd-1,Math.round(value)));
 else rangeEnd=Math.min(100,Math.max(rangeStart+1,Math.round(value)));
 refreshRange();
 if(!rangeFrame)rangeFrame=requestAnimationFrame(()=>{rangeFrame=0;drawProfile()});
}
$('rangeStart').oninput=e=>rangeChange('start',Number(e.target.value));
$('rangeEnd').oninput=e=>rangeChange('end',Number(e.target.value));
$('rangeReset').onclick=()=>{resetRange();refreshRange();drawProfile()};
$('rangeTrack').addEventListener('pointerdown',e=>{
 if(e.target!==$('rangeTrack')||!profileData.eligible.length)return;
 const r=e.currentTarget.getBoundingClientRect(),value=Math.max(0,Math.min(100,Math.round(100*(e.clientX-r.left)/r.width)));
 const which=Math.abs(value-rangeStart)<Math.abs(value-rangeEnd)?'start':'end';rangeChange(which,value);
});

let reports=[],filtered=[],demo=false,busy=false,detail=null,pdfjs=null,notices=[];
const dateKey=s=>{let m=s.match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2}:\d{2})/);return m?m[3]+'-'+m[2]+'-'+m[1]+'T'+m[4]:''};
const short=r=>r.date? r.date.slice(0,5)+' '+r.date.slice(-5):'Sans date';
const label=r=>short(r)+' · L'+(r.lot||'?');
const pct=s=>threshold&&s?100*s.count.ok/s.n:null;
const pctText=s=>threshold&&s?fmt(pct(s),1)+' %':'—';
const vsTarget=v=>threshold&&Number.isFinite(v)?sign(v-TARGET)+' vs cible':'Cible non définie';
const makeReport=(p,name,full)=>{let quant=full.match(/QUANTI[ÈE]ME\s*(\d+)/i)?.[1]||'', ts=dateKey(p.date);return {...p,quant,ts,name,s:stats(p.values),key:[p.product,quant,p.lot,ts,p.values.map(x=>x.weight).join(',')].join('|')}};
function notice(t,bad=false){notices.push({t,bad});$('messages').innerHTML=notices.map(x=>'<p class="'+(x.bad?'warn':'')+'">'+esc(x.t)+'</p>').join('');}
function resetNotices(){notices=[];$('messages').replaceChildren()}
async function readFile(file){
 if(!pdfjs){pdfjs=await import('./vendor/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',import.meta.url).href;}
 let task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,disableFontFace:true});
 try{const pdf=await task.promise,pages=[];for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),t=await page.getTextContent();pages.push(t.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join(''));page.cleanup();}
 const p=parsePages(pages);if(p.productKey!==product)throw Error(p.productKey?'Produit du PDF différent du produit sélectionné ('+PRODUCTS[p.productKey].label+').':'Produit non reconnu dans l’en-tête du PDF.');if(!dateKey(p.date)||!p.lot)throw Error('Date ou numéro de lot non reconnu.');return makeReport(p,file.name,pages.join('\n'));
 }finally{await task.destroy()}
}
async function load(files,{folder=false}={}){
 if(busy||!files.length)return;
 resetNotices();
 let sourceCount=files.length;
 if(folder){
   const {selected,counts}=filterFolderFiles(files,product);
   const excluded=counts.total-selected.length;
   notice(counts.total+' fichier(s) repéré(s) · '+selected.length+' PDF '+PRODUCTS[product].label+' dans AN · '+excluded+' ignoré(s).');
   if(excluded)notice('Ignorés : '+counts.outsideAN+' hors AN ou dans AS · '+counts.otherProduct+' autres produits PDF dans AN · '+counts.nonPDF+' autres formats dans AN.');
   files=selected;
   if(!files.length){notice('Aucun PDF '+PRODUCTS[product].label+' trouvé dans un dossier AN. Sélectionne la semaine, l’année, ou directement le dossier AN.',true);return;}
 }
 busy=true;
 for(const id of ['choose','chooseFolder','clear','demo','product','applyThreshold','targetInput','toleranceInput'])$(id).disabled=true;
 $('importProgress').hidden=false;
 $('progressBar').max=files.length;$('progressBar').value=0;
 const known=new Set((demo?[]:reports).map(r=>r.key));
 let added=0,dupes=0,failed=0,issues=[];
 for(let i=0;i<files.length;i++){
   let f=files[i];
   $('uploadText').textContent='Lecture '+(i+1)+' / '+files.length+' · '+f.name;
   $('progressText').textContent=(i+1)+' / '+files.length+' · '+added+' ajouté(s) · '+dupes+' doublon(s) · '+failed+' erreur(s)';
   // Donne au navigateur une occasion de dessiner l'avancement.
   await new Promise(resolve=>setTimeout(resolve,0));
   try{
     const r=await readFile(f);
     if(known.has(r.key)){dupes++}
     else{
       if(demo){reports=[];demo=false;clearFilters();}
       reports.push(r);known.add(r.key);added++;
     }
   }catch(e){failed++;issues.push({t:(folder?f.webkitRelativePath:f.name)+' : '+(e.message||'Lecture impossible'),bad:true});}
   $('progressBar').value=i+1;
 }
 busy=false;for(const id of ['choose','chooseFolder','demo','product','applyThreshold','targetInput','toleranceInput'])$(id).disabled=false;
 $('importProgress').hidden=true;$('files').value='';$('folder').value='';
 if(folder)notice('Tri terminé : '+sourceCount+' fichier(s) parcouru(s), '+files.length+' PDF '+PRODUCTS[product].label+' sélectionné(s).');
 notice(added+' ticket(s) ajouté(s) · '+dupes+' doublon(s) · '+failed+' erreur(s)',failed>0);
 for(const issue of issues)notices.push(issue);
 $('messages').innerHTML=notices.map(x=>'<p class="'+(x.bad?'warn':'')+'">'+esc(x.t)+'</p>').join('');
 refresh();
}
function clearFilters(){$('from').value='';$('to').value='';$('lot').value='';}
$('choose').onclick=()=>$('files').click();$('files').onchange=()=>load([...$('files').files]);
$('chooseFolder').onclick=()=>{
 if(!('webkitdirectory' in $('folder'))){resetNotices();notice('Import de dossier indisponible sur ce navigateur. Utilise Chrome ou Edge, ou importe les PDF manuellement.',true);return;}
 $('folder').click();
};
$('folder').onchange=()=>{const files=Array.from($('folder').files);$('folder').value='';load(files,{folder:true});};$('clear').onclick=()=>{if(!confirm('Effacer tous les tickets '+PRODUCTS[product].label+' importés ?'))return;reports=[];demo=false;resetRange();clearFilters();resetNotices();refresh()};$('filterReset').onclick=()=>{clearFilters();render()};for(const id of ['from','to','lot'])$(id).onchange=render;
for(const e of ['dragenter','dragover'])$('drop').addEventListener(e,event=>{event.preventDefault();$('drop').classList.add('drag')});for(const e of ['dragleave','drop'])$('drop').addEventListener(e,event=>{event.preventDefault();$('drop').classList.remove('drag')});$('drop').ondrop=e=>load([...e.dataTransfer.files]);
$('demo').onclick=()=>{if(product!=='CDD')return;demo=true;reports=Array.from({length:8},(_,j)=>{const day=String(10+Math.floor(j/2)).padStart(2,'0'),h=j%2?'07:20':'04:50',date=day+'/12/2026 - '+h;let values=Array.from({length:75},(_,i)=>({id:i+1,weight:Math.round((331+j%3*1.1+i*.072+7.5*Math.sin(i*2.35+j*1.8)+3*Math.cos(i*.72-j))*2)/2}));return makeReport({values,date,lot:String(j%2+1),product:'CDD 300',productKey:'CDD'},'Exemple fictif '+(j+1),'QUANTIEME '+(344+Math.floor(j/2)))});resetNotices();notice('Exemple fictif — ces chiffres ne proviennent pas de tes rapports.');clearFilters();refresh()};
function syncThreshold(){
 const cfg=settings.get(product);
 threshold=makeThreshold(cfg.target,cfg.tolerance);
 TARGET=threshold?.target??null;LOW=threshold?.low??null;HIGH=threshold?.high??null;
 $('targetInput').value=cfg.target??'';$('toleranceInput').value=cfg.tolerance??'';
 $('targetValue').textContent=threshold?g(TARGET):'Non définie';
 $('targetRange').textContent=threshold?fmt(LOW)+' – '+g(HIGH):'Pas de seuil appliqué';
 $('thresholdNote').textContent=threshold?(cfg.theoretical?'Cible théorique provisoire à vérifier.':'Seuils internes appliqués uniquement à ce produit.'):'Moyennes et écarts-types disponibles. Renseigne cible et tolérance pour activer les couleurs et la conformité.';
 $('bandLegend').hidden=!threshold;
 $('distNote').textContent=threshold?'Selon les limites internes':'Distribution des poids sans seuil interne';
 $('heatNote').textContent=threshold?'Chaque case = moyenne de 3 pesées consécutives (dernière case : 1 ou 2 si nécessaire). Bleu : léger · Vert : conforme · Rouge : lourd.':'Chaque case = moyenne de 3 pesées consécutives (dernière case : 1 ou 2 si nécessaire), sans classification.';
 $('sdNote').textContent=PRODUCTS[product].sd?'Écart-type de chaque ticket · objectif ≤ '+PRODUCTS[product].sd+' g':'Écart-type de chaque ticket · aucun objectif défini';
 for(const r of reports)r.s=stats(r.values);
}
$('product').onchange=()=>{
 if(busy)return;
 sessions.set(product,{reports,demo});
 product=$('product').value;resetRange();
 const session=sessions.get(product);
 reports=session?.reports??[];demo=session?.demo??false;
 clearFilters();resetNotices();$('brandProduct').textContent=PRODUCTS[product].label;
 $('folderHint').textContent='Import dossier : AN uniquement · PDF '+PRODUCTS[product].label+' · autres fichiers ignorés.';
 $('demo').hidden=product!=='CDD';
 $('empty').querySelector('p').textContent=product==='CDD'?'Importe tes rapports Mettler Toledo ou découvre le tableau de bord avec des données fictives.':'Importe les rapports Mettler Toledo du produit sélectionné.';
 syncThreshold();refresh();
};
$('applyThreshold').onclick=()=>{
 if(busy)return;
 const t=$('targetInput').value.trim(),d=$('toleranceInput').value.trim();
 if((t||d)&&(!t||!d||!makeThreshold(Number(t),Number(d)))){resetNotices();notice('Renseigne à la fois une cible positive et une tolérance supérieure ou égale à zéro, inférieure à la cible. Pour retirer les seuils, vide les deux champs.',true);return;}
 settings.set(product,{target:t?Number(t):null,tolerance:d?Number(d):null,theoretical:false});
 resetNotices();syncThreshold();refresh();
};
function nominalNotice(){
 const nominals=[...new Set(reports.map(r=>r.nominal).filter(Number.isFinite))].sort((a,b)=>a-b);
 const cfg=settings.get(product);
 const base=threshold?(cfg.theoretical?'Cible théorique provisoire à vérifier.':'Seuils internes appliqués uniquement à ce produit.'):'Moyennes et écarts-types disponibles. Renseigne cible et tolérance pour activer les couleurs et la conformité.';
 let text=base;
 if(nominals.length)text+=' Nominal indiqué sur les PDF : '+nominals.map(n=>g(n)).join(' / ')+'.';
 if(threshold&&nominals.some(n=>n<LOW||n>HIGH))text+=' Attention : l’écart entre le nominal du PDF et la cible interne dépasse la tolérance. Vérifie la cible avant d’interpréter la conformité.';
 $('thresholdNote').textContent=text;
 $('thresholdNote').classList.toggle('threshold-warning',!!threshold&&nominals.some(n=>n<LOW||n>HIGH));
}
function refresh(){nominalNotice();reports.sort((a,b)=>a.ts.localeCompare(b.ts)||a.lot.localeCompare(b.lot));const sel=$('lot').value;$('lot').innerHTML='<option value="">Tous</option>'+[...new Set(reports.map(r=>r.lot))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(l=>'<option>'+esc(l)+'</option>').join('');$('lot').value=[...$('lot').options].some(o=>o.value===sel)?sel:'';$('uploadText').textContent=reports.length?(demo?'Données fictives · ':'')+reports.length+' ticket(s) en mémoire · ajoute d’autres PDF si besoin.':'Sélectionne un dossier semaine/année ou des tickets PDF.';$('clear').disabled=!reports.length;$('empty').hidden=reports.length>0;$('results').hidden=!reports.length;render()}
const metric=(title,val,sub,cls='')=>'<div class="metric"><span>'+title+'</span><strong class="'+cls+'">'+val+'</strong><small>'+sub+'</small></div>';
function render(){filtered=reports.filter(r=>(!$('from').value||r.ts.slice(0,10)>=$('from').value)&&(!$('to').value||r.ts.slice(0,10)<=$('to').value)&&(!$('lot').value||r.lot===$('lot').value));$('selection').textContent=filtered.length+' / '+reports.length+' tickets'+(demo?' · FICTIF':'');$('export').disabled=!filtered.length;const values=filtered.flatMap(r=>r.values),s=stats(values),prof=profile(filtered),eligible=prof.eligible,avgSD=mean(filtered.map(r=>r.s.sd).filter(Number.isFinite));
 $('metrics').innerHTML=metric('Tickets analysés',filtered.length,values.length+' fromages pesés')+metric('Poids moyen global',s?g(s.avg,2):'—',s?vsTarget(s.avg):'',s?classify(s.avg):'')+metric('Écart-type global',s?g(s.sd,2):'—','É.-T. moyen par ticket : '+g(avgSD,2))+metric('Dans la tolérance',pctText(s),s&&threshold?s.count.ok+' / '+s.n+' pesées':'Seuils non définis','ok')+metric('Hors tolérance',s&&threshold?fmt(100-pct(s),1)+' %':'—',s&&threshold?s.count.low+' légers · '+s.count.high+' lourds':'Seuils non définis','high');
 $('distribution').innerHTML=s&&threshold?'<div class="dist">'+['low','ok','high'].map((k,i)=>'<div><b class="'+k+'">'+fmt(s.count[k]/s.n*100,1)+' %</b><span>'+['Trop légers','Conformes','Trop lourds'][i]+' · '+s.count[k]+'</span></div>').join('')+'</div><div class="bar">'+['low','ok','high'].map(k=>'<i class="'+k+'" style="width:'+s.count[k]/s.n*100+'%"></i>').join('')+'</div>':s?'<p>Définis les seuils du produit pour connaître les proportions conformes et hors tolérance.</p>':'<p>Aucune donnée pour cette sélection.</p>';
 $('trendFoot').textContent=filtered.length?label(filtered[0])+' → '+label(filtered.at(-1)):'Aucun ticket sélectionné';
 profileData=prof;refreshRange();
 const {k,classic}=prof;
 $('profileSub').textContent=classic?'25 groupes de 3 pesées successives':k?k+' tranches comparables selon l’avancement relatif du démoulage':'Profil calculé à partir de tickets d’au moins 3 pesées';
 $('profileFoot').textContent=eligible.length+' ticket(s) inclus · '+(filtered.length-eligible.length)+' exclu(s) (moins de 3 pesées) · '+(classic?'3 mesures consécutives par groupe.':'Tranches contiguës proportionnelles à la longueur de chaque ticket.')+' Chaque ticket a le même poids dans la moyenne. L’ordre ne garantit pas une position physique.';
 const t=eligible.length?[0,1,2].map(i=>mean(eligible.map(r=>thirds(r)[i]))):[null,null,null];
 const thirdLabels=classic?['Début · n° 1–25','Milieu · n° 26–50','Fin · n° 51–75']:['Début · premier tiers','Milieu · deuxième tiers','Fin · dernier tiers'];
 $('thirds').innerHTML=t.map((v,i)=>'<div class="third"><span>'+thirdLabels[i]+'</span><b>'+g(v,2)+'</b><span>'+ (v===null?'Aucune donnée':vsTarget(v))+'</span></div>').join('');
 const d=mean(eligible.map(delta)),up=eligible.filter(r=>delta(r)>0).length,down=eligible.filter(r=>delta(r)<0).length;
 $('insight').textContent=eligible.length?'Fin − début : '+sign(d)+' en moyenne. '+up+' ticket(s) en hausse, '+down+' en baisse et '+(eligible.length-up-down)+' stable(s). Cette tendance est descriptive et ne prouve pas une cause liée à l’égouttage.':'Aucun ticket d’au moins 3 pesées dans cette sélection.';
 const heat=heatmapPlan(filtered);
 $('heatmap').innerHTML=heat.columns?'<div class="heat" style="--groups:'+heat.columns+';min-width:'+Math.max(300,160+heat.columns*32)+'px"><div class="heatrow"><span class="heat-ticket">Ticket / groupe</span>'+Array.from({length:heat.columns},(_,i)=>'<span class="heatlabel" style="text-align:center" title="Pesées '+(i*3+1)+'–'+(i*3+3)+'">'+(i+1)+'</span>').join('')+'</div>'+heat.rows.map(({report:r,groups})=>'<div class="heatrow"><span class="heat-ticket heatlabel" title="'+esc(r.name)+'">'+esc(label(r))+'<small>'+r.values.length+' pesées · '+groups.length+' groupes</small></span>'+Array.from({length:heat.columns},(_,i)=>{const gr=groups[i];if(!gr)return '<span class="cell heat-missing" title="Aucune pesée pour ce groupe">—</span>';return '<span class="cell '+classify(gr.avg)+(gr.n<3?' heat-partial':'')+'" title="Groupe '+(i+1)+' · pesées '+(gr.start+1)+'–'+gr.end+' ('+gr.n+' mesure(s)) · '+g(gr.avg,2)+'">'+fmt(gr.avg,0)+'</span>'}).join('')+'</div>').join('')+'</div>':'<p>Aucun ticket sélectionné.</p>';
 const lots=[...new Set(filtered.map(r=>r.lot))];$('lots').innerHTML=lots.map(l=>{let rs=filtered.filter(r=>r.lot===l),a=stats(rs.flatMap(r=>r.values));return '<tr><td>Lot '+esc(l)+'</td><td>'+rs.length+'</td><td>'+a.n+'</td><td>'+g(a.avg,2)+'</td><td>'+g(a.sd,2)+'</td><td>'+pctText(a)+'</td><td>'+sign(mean(rs.filter(comparable).map(delta)))+'</td></tr>'}).join('');
 $('reports').innerHTML=filtered.map((r,i)=>'<tr class="clickable" data-i="'+i+'"><td title="'+esc(r.name)+'">'+esc(r.date)+'</td><td>'+esc(r.quant||'—')+' / '+esc(r.lot)+'</td><td>'+r.s.n+'</td><td class="'+classify(r.s.avg)+'"><b>'+g(r.s.avg,2)+'</b></td><td>'+g(r.s.sd,2)+'</td><td>'+fmt(r.s.min)+' / '+fmt(r.s.max)+' g</td><td>'+pctText(r.s)+'</td><td>'+sign(delta(r))+'</td><td><button data-i="'+i+'">Détail</button> <button data-remove="'+i+'" title="Retirer ce ticket">×</button></td></tr>').join('');
 requestAnimationFrame(drawAll);
}
$('reports').onclick=e=>{if(busy)return;const del=e.target.closest('[data-remove]');if(del){let r=filtered[+del.dataset.remove];reports=reports.filter(x=>x!==r);refresh();return}let tr=e.target.closest('[data-i]');if(tr)openDetail(filtered[+tr.dataset.i])};
function openDetail(r){detail=r;$('detailTitle').textContent='Ticket · '+label(r);$('detailMeta').textContent='Quantième '+(r.quant||'—')+' · '+r.s.n+' pesées · '+g(r.s.avg,2)+' en moyenne · écart-type '+g(r.s.sd,2);$('detailWeights').innerHTML=r.values.map(p=>'<div class="weight '+classify(p.weight)+'"><small>n° '+p.id+'</small>'+g(p.weight)+'</div>').join('');$('detail').showModal();requestAnimationFrame(drawAll)}$('close').onclick=()=>$('detail').close();
$('export').onclick=()=>{let rows=[['Produit','Cible interne g','Tolérance ± g','Date ticket','Quantième','Lot','Pesées','Moyenne g','Écart-type g','Minimum g','Maximum g','Légers','Conformes','Lourds','Début g','Milieu g','Fin g','Fin - début g','Source'],...filtered.map(r=>[PRODUCTS[product].label,TARGET,threshold?HIGH-TARGET:null,r.date,r.quant,r.lot,r.s.n,r.s.avg,r.s.sd,r.s.min,r.s.max,r.s.count.low,r.s.count.ok,r.s.count.high,...(comparable(r)?[...thirds(r),delta(r)]:['','','','']),r.name])];let csv='\ufeff'+rows.map(row=>row.map(x=>'"'+String(typeof x==='number'?x.toFixed(2).replace('.',','):x??'').replaceAll('"','""')+'"').join(';')).join('\r\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=(demo?'EXEMPLE-':'')+'Synthese-pesees-'+product+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
function chart(id,series,labels,opt={}){const c=$(id),r=c.getBoundingClientRect();if(!r.width||!r.height)return;const dpr=devicePixelRatio||1,W=r.width,H=r.height;c.width=W*dpr;c.height=H*dpr;const ctx=c.getContext('2d');ctx.scale(dpr,dpr);const L=48,R=W-15,T=17,B=H-41;const all=series.flatMap(s=>s.values).filter(Number.isFinite);ctx.font='11px Segoe UI, sans-serif';if(!all.length){c.onmousemove=null;c.title='';ctx.fillStyle=color.axis;ctx.textAlign='center';ctx.fillText('Aucune donnée sélectionnée',W/2,H/2);return}
 let anchors=opt.band?[LOW,HIGH]:opt.reference!=null?[opt.reference]:[],lo=opt.zero?0:all.reduce((m,v)=>Math.min(m,v),anchors.reduce((m,v)=>Math.min(m,v),Infinity)),hi=all.reduce((m,v)=>Math.max(m,v),anchors.reduce((m,v)=>Math.max(m,v),-Infinity)),step=opt.step||Math.max(1,Math.ceil((hi-lo)/5));lo=opt.zero?0:Math.floor((lo-step*.15)/step)*step;hi=Math.ceil((hi+step*.15)/step)*step;if(hi<=lo)hi=lo+step;const n=labels.length,x=i=>n===1?(L+R)/2:L+(R-L)*((opt.bars||opt.profile)?(i+.5)/n:i/(n-1)),y=v=>B-(v-lo)/(hi-lo)*(B-T);
 if(opt.band){ctx.fillStyle=color.band;ctx.fillRect(L,y(HIGH),R-L,y(LOW)-y(HIGH))}
 ctx.textAlign='right';ctx.textBaseline='middle';for(let v=lo;v<=hi+1e-6;v+=step){ctx.fillStyle=color.axis;ctx.fillText(fmt(v,0),L-8,y(v));ctx.strokeStyle=color.grid;ctx.beginPath();ctx.moveTo(L,y(v));ctx.lineTo(R,y(v));ctx.stroke()}
 if(opt.reference!=null||opt.band){let v=opt.band?TARGET:opt.reference;ctx.strokeStyle=color.reference;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(L,y(v));ctx.lineTo(R,y(v));ctx.stroke();ctx.setLineDash([])}
 for(const s of series){ctx.strokeStyle=s.color||color.line;ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=s.width||2.5;if(opt.bars){s.values.forEach((v,i)=>{if(!Number.isFinite(v))return;let bw=Math.min(34,(R-L)/n*.72);ctx.fillStyle=opt.barColors?.[i]||s.color||color.bars;ctx.fillRect(x(i)-bw/2,y(v),bw,B-y(v))})}else{ctx.beginPath();let started=false;s.values.forEach((v,i)=>{if(!Number.isFinite(v)){started=false;return}started?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v));started=true});ctx.stroke();if(s.dots)s.values.forEach((v,i)=>{if(!Number.isFinite(v))return;ctx.beginPath();ctx.arc(x(i),y(v),3.7,0,Math.PI*2);ctx.fill()})}}
 if(opt.profile){
   const a=L+(R-L)*rangeStart/100,b=L+(R-L)*rangeEnd/100;
   ctx.fillStyle=color.mask;
   if(rangeStart>0)ctx.fillRect(L,T,a-L,B-T);
   if(rangeEnd<100)ctx.fillRect(b,T,R-b,B-T);
   ctx.strokeStyle=color.edge;ctx.lineWidth=1.5;ctx.setLineDash([4,3]);
   for(const xx of [rangeStart>0?a:null,rangeEnd<100?b:null])if(xx!==null){ctx.beginPath();ctx.moveTo(xx,T);ctx.lineTo(xx,B);ctx.stroke()}
   ctx.setLineDash([]);
 }
 ctx.textAlign='center';ctx.fillStyle=color.axis;let stride=Math.max(1,Math.ceil(n/Math.max(2,Math.floor((R-L)/(opt.short?33:81)))));for(let i=0;i<n;i++){if(i%stride!==0&&i!==n-1)continue;if(i!==n-1&&n-1-i<stride*.6)continue;let parts=String(labels[i]).split('\n');ctx.fillText(parts[0],x(i),B+15);if(parts[1])ctx.fillText(parts[1],x(i),B+28)}
 c.onmousemove=e=>{let i=Math.max(0,Math.min(n-1,Math.round((e.clientX-r.left-L)/(R-L)*((opt.bars||opt.profile)?n:n-1)-((opt.bars||opt.profile)?.5:0))));c.title=labels[i].replace('\n',' ')+' : '+series.filter(s=>s.dots||opt.bars).map(s=>fmt(s.values[i],2)+(opt.count?'':' g')).join(' / ')};
}
function drawProfile(){
 if($('results').hidden)return;
 const p=profileData;
 chart('profile',[...p.curves.map(v=>({values:v,color:color.individual,width:1})),{values:p.average,dots:true}],Array.from({length:p.k},(_,i)=>p.classic?String(i+1):fmt((i+.5)*100/p.k,0)+' %'),{band:!!threshold,step:5,short:true,profile:true});
}
function drawAll(){if(!$('results').hidden){let labels=filtered.map(r=>short(r).replace(' ','\n')+' L'+r.lot);chart('trend',[{values:filtered.map(r=>r.s.avg),dots:true}],labels,{band:!!threshold,step:5});chart('sd',[{values:filtered.map(r=>r.s.sd)}],labels,{bars:true,zero:true,reference:PRODUCTS[product].sd??null,barColors:filtered.map(r=>PRODUCTS[product].sd?(r.s.sd<=PRODUCTS[product].sd?color.sdOk:color.sdHigh):color.neutral)});
 let a=filtered.flatMap(r=>r.values.map(p=>p.weight));if(a.length){let min=a.reduce((m,v)=>Math.min(m,v),Infinity),max=a.reduce((m,v)=>Math.max(m,v),-Infinity),width=Math.max(5,Math.ceil((max-min)/40/5)*5),mn=Math.floor(min/width)*width,mx=Math.floor(max/width)*width,bins=Array.from({length:(mx-mn)/width+1},(_,i)=>mn+i*width),counts=Array(bins.length).fill(0);for(const v of a)counts[Math.floor((v-mn)/width)]++;chart('hist',[{values:counts}],bins.map(b=>b+'–'+(b+width)),{bars:true,zero:true,count:true,short:true,barColors:bins.map(b=>color[classify(b+width/2)])})}else chart('hist',[],[]);
 drawProfile();}
 if($('detail').open&&detail)chart('detailChart',[{values:detail.values.map(p=>p.weight),dots:true}],detail.values.map(p=>String(p.id)),{band:!!threshold,short:true,step:10});
}
window.addEventListener('resize',()=>requestAnimationFrame(drawAll));let storedTheme;try{storedTheme=localStorage.getItem('mdr-weigh-theme')}catch{}setTheme(storedTheme||'dark',false);syncThreshold();refresh();
