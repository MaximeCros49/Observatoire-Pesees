import {filterFolderFiles} from './folder-import.mjs';
import {parsePages,stats as rawStats,TARGET,LOW,HIGH,classify} from './parser.mjs';
const $=id=>document.getElementById(id), fmt=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}):'—', g=(v,d=1)=>fmt(v,d)+' g', sign=v=>Number.isFinite(v)?(v>0?'+':'')+g(v,2):'—';
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const stats=v=>v.length?rawStats(v):null;
const color={low:'#387bb4',ok:'#267b73',high:'#bd5b59'};
let reports=[],filtered=[],demo=false,busy=false,detail=null,pdfjs=null,notices=[];
const dateKey=s=>{let m=s.match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2}:\d{2})/);return m?m[3]+'-'+m[2]+'-'+m[1]+'T'+m[4]:''};
const short=r=>r.date? r.date.slice(0,5)+' '+r.date.slice(-5):'Sans date';
const label=r=>short(r)+' · L'+(r.lot||'?');
const thirds=r=>Array.from({length:3},(_,i)=>mean(r.values.slice(i*25,(i+1)*25).map(x=>x.weight)));
const groups=r=>Array.from({length:25},(_,i)=>mean(r.values.slice(i*3,i*3+3).map(x=>x.weight)));
const delta=r=>r.values.length===75?thirds(r)[2]-thirds(r)[0]:null;
const pct=s=>100*s.count.ok/s.n;
const makeReport=(p,name,full)=>{let quant=full.match(/QUANTI[ÈE]ME\s*(\d+)/i)?.[1]||'', ts=dateKey(p.date);return {...p,quant,ts,name,s:stats(p.values),key:[p.product,quant,p.lot,ts,p.values.map(x=>x.weight).join(',')].join('|')}};
function notice(t,bad=false){notices.push({t,bad});$('messages').innerHTML=notices.map(x=>'<p class="'+(x.bad?'warn':'')+'">'+esc(x.t)+'</p>').join('');}
function resetNotices(){notices=[];$('messages').replaceChildren()}
async function readFile(file){
 if(!pdfjs){pdfjs=await import('./vendor/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',import.meta.url).href;}
 let task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,disableFontFace:true});
 try{const pdf=await task.promise,pages=[];for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),t=await page.getTextContent();pages.push(t.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join(''));page.cleanup();}
 const p=parsePages(pages);if(!/^CDD\s*300$/i.test(p.product))throw Error('Produit non reconnu : cette version est réservée au CDD 300.');if(!dateKey(p.date)||!p.lot)throw Error('Date ou numéro de lot non reconnu.');return makeReport(p,file.name,pages.join('\n'));
 }finally{await task.destroy()}
}
async function load(files,{folder=false}={}){
 if(busy||!files.length)return;
 resetNotices();
 let sourceCount=files.length;
 if(folder){
   const {selected,counts}=filterFolderFiles(files);
   const excluded=counts.total-selected.length;
   notice(counts.total+' fichier(s) repéré(s) · '+selected.length+' PDF CDD dans AN · '+excluded+' ignoré(s).');
   if(excluded)notice('Ignorés : '+counts.outsideAN+' hors AN ou dans AS · '+counts.otherProduct+' autres produits PDF dans AN · '+counts.nonPDF+' autres formats dans AN.');
   files=selected;
   if(!files.length){notice('Aucun PDF dont le nom commence par CDD trouvé dans un dossier AN. Sélectionne la semaine, l’année, ou directement le dossier AN.',true);return;}
 }
 busy=true;
 for(const id of ['choose','chooseFolder','clear','demo'])$(id).disabled=true;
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
 busy=false;for(const id of ['choose','chooseFolder','demo'])$(id).disabled=false;
 $('importProgress').hidden=true;$('files').value='';$('folder').value='';
 if(folder)notice('Tri terminé : '+sourceCount+' fichier(s) parcouru(s), '+files.length+' PDF CDD sélectionné(s).');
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
$('folder').onchange=()=>{const files=Array.from($('folder').files);$('folder').value='';load(files,{folder:true});};$('clear').onclick=()=>{if(!confirm('Effacer tous les tickets importés ?'))return;reports=[];demo=false;clearFilters();resetNotices();refresh()};$('filterReset').onclick=()=>{clearFilters();render()};for(const id of ['from','to','lot'])$(id).onchange=render;
for(const e of ['dragenter','dragover'])$('drop').addEventListener(e,event=>{event.preventDefault();$('drop').classList.add('drag')});for(const e of ['dragleave','drop'])$('drop').addEventListener(e,event=>{event.preventDefault();$('drop').classList.remove('drag')});$('drop').ondrop=e=>load([...e.dataTransfer.files]);
$('demo').onclick=()=>{demo=true;reports=Array.from({length:8},(_,j)=>{const day=String(10+Math.floor(j/2)).padStart(2,'0'),h=j%2?'07:20':'04:50',date=day+'/12/2026 - '+h;let values=Array.from({length:75},(_,i)=>({id:i+1,weight:Math.round((331+j%3*1.1+i*.072+7.5*Math.sin(i*2.35+j*1.8)+3*Math.cos(i*.72-j))*2)/2}));return makeReport({values,date,lot:String(j%2+1),product:'CDD 300'},'Exemple fictif '+(j+1),'QUANTIEME '+(344+Math.floor(j/2)))});resetNotices();notice('Exemple fictif — ces chiffres ne proviennent pas de tes rapports.');clearFilters();refresh()};
function refresh(){reports.sort((a,b)=>a.ts.localeCompare(b.ts)||a.lot.localeCompare(b.lot));const sel=$('lot').value;$('lot').innerHTML='<option value="">Tous</option>'+[...new Set(reports.map(r=>r.lot))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(l=>'<option>'+esc(l)+'</option>').join('');$('lot').value=[...$('lot').options].some(o=>o.value===sel)?sel:'';$('uploadText').textContent=reports.length?(demo?'Données fictives · ':'')+reports.length+' ticket(s) en mémoire · ajoute d’autres PDF si besoin.':'Sélectionne un dossier semaine/année ou des tickets PDF.';$('clear').disabled=!reports.length;$('empty').hidden=reports.length>0;$('results').hidden=!reports.length;render()}
const metric=(title,val,sub,cls='')=>'<div class="metric"><span>'+title+'</span><strong class="'+cls+'">'+val+'</strong><small>'+sub+'</small></div>';
function render(){filtered=reports.filter(r=>(!$('from').value||r.ts.slice(0,10)>=$('from').value)&&(!$('to').value||r.ts.slice(0,10)<=$('to').value)&&(!$('lot').value||r.lot===$('lot').value));$('selection').textContent=filtered.length+' / '+reports.length+' tickets'+(demo?' · FICTIF':'');$('export').disabled=!filtered.length;const values=filtered.flatMap(r=>r.values),s=stats(values),p75=filtered.filter(r=>r.values.length===75),avgSD=mean(filtered.map(r=>r.s.sd).filter(Number.isFinite));
 $('metrics').innerHTML=metric('Tickets analysés',filtered.length,values.length+' fromages pesés')+metric('Poids moyen global',s?g(s.avg,2):'—',s?sign(s.avg-TARGET)+' vs cible':'',s?classify(s.avg):'')+metric('Écart-type global',s?g(s.sd,2):'—','É.-T. moyen par ticket : '+g(avgSD,2))+metric('Dans la tolérance',s?fmt(pct(s),1)+' %':'—',s?s.count.ok+' / '+s.n+' pesées':'','ok')+metric('Hors tolérance',s?fmt(100-pct(s),1)+' %':'—',s?s.count.low+' légers · '+s.count.high+' lourds':'','high');
 $('distribution').innerHTML=s?'<div class="dist">'+['low','ok','high'].map((k,i)=>'<div><b class="'+k+'">'+fmt(s.count[k]/s.n*100,1)+' %</b><span>'+['Trop légers','Conformes','Trop lourds'][i]+' · '+s.count[k]+'</span></div>').join('')+'</div><div class="bar">'+['low','ok','high'].map(k=>'<i class="'+k+'" style="width:'+s.count[k]/s.n*100+'%"></i>').join('')+'</div>':'<p>Aucune donnée pour cette sélection.</p>';
 $('trendFoot').textContent=filtered.length?label(filtered[0])+' → '+label(filtered.at(-1)):'Aucun ticket sélectionné';
 $('profileFoot').textContent=p75.length+' ticket(s) de 75 pesées inclus · '+(filtered.length-p75.length)+' exclu(s) du profil · un groupe correspond à 3 mesures consécutives, pas à une position confirmée.';
 const t=p75.length?[0,1,2].map(i=>mean(p75.map(r=>thirds(r)[i]))):[null,null,null];
 $('thirds').innerHTML=t.map((v,i)=>'<div class="third"><span>'+['Début · n° 1–25','Milieu · n° 26–50','Fin · n° 51–75'][i]+'</span><b>'+g(v,2)+'</b><span>'+ (v===null?'Aucune donnée':sign(v-TARGET)+' vs cible')+'</span></div>').join('');
 const d=mean(p75.map(delta)), up=p75.filter(r=>delta(r)>0).length,down=p75.filter(r=>delta(r)<0).length;
 $('insight').textContent=p75.length?'Fin − début : '+sign(d)+' en moyenne. '+up+' ticket(s) en hausse, '+down+' en baisse et '+(p75.length-up-down)+' stable(s). Cette tendance est descriptive et ne prouve pas une cause liée à l’égouttage.':'Aucun ticket de 75 pesées dans cette sélection.';
 $('heatmap').innerHTML=p75.length?'<div class="heat"><div class="heatrow"><span>Ticket / groupe</span>'+Array.from({length:25},(_,i)=>'<span class="heatlabel" style="text-align:center">'+(i+1)+'</span>').join('')+'</div>'+p75.map(r=>'<div class="heatrow"><span class="heatlabel">'+esc(label(r))+'</span>'+groups(r).map((w,i)=>'<span class="cell '+classify(w)+'" title="Groupe '+(i+1)+' · '+g(w,2)+'">'+fmt(w,0)+'</span>').join('')+'</div>').join('')+'</div>':'<p>Aucun ticket comparable.</p>';
 const lots=[...new Set(filtered.map(r=>r.lot))];$('lots').innerHTML=lots.map(l=>{let rs=filtered.filter(r=>r.lot===l),a=stats(rs.flatMap(r=>r.values));return '<tr><td>Lot '+esc(l)+'</td><td>'+rs.length+'</td><td>'+a.n+'</td><td>'+g(a.avg,2)+'</td><td>'+g(a.sd,2)+'</td><td>'+fmt(pct(a),1)+' %</td><td>'+sign(mean(rs.filter(r=>r.values.length===75).map(delta)))+'</td></tr>'}).join('');
 $('reports').innerHTML=filtered.map((r,i)=>'<tr class="clickable" data-i="'+i+'"><td title="'+esc(r.name)+'">'+esc(r.date)+'</td><td>'+esc(r.quant||'—')+' / '+esc(r.lot)+'</td><td>'+r.s.n+'</td><td class="'+classify(r.s.avg)+'"><b>'+g(r.s.avg,2)+'</b></td><td>'+g(r.s.sd,2)+'</td><td>'+fmt(r.s.min)+' / '+fmt(r.s.max)+' g</td><td>'+fmt(pct(r.s),1)+' %</td><td>'+sign(delta(r))+'</td><td><button data-i="'+i+'">Détail</button> <button data-remove="'+i+'" title="Retirer ce ticket">×</button></td></tr>').join('');
 requestAnimationFrame(drawAll);
}
$('reports').onclick=e=>{if(busy)return;const del=e.target.closest('[data-remove]');if(del){let r=filtered[+del.dataset.remove];reports=reports.filter(x=>x!==r);refresh();return}let tr=e.target.closest('[data-i]');if(tr)openDetail(filtered[+tr.dataset.i])};
function openDetail(r){detail=r;$('detailTitle').textContent='Ticket · '+label(r);$('detailMeta').textContent='Quantième '+(r.quant||'—')+' · '+r.s.n+' pesées · '+g(r.s.avg,2)+' en moyenne · écart-type '+g(r.s.sd,2);$('detailWeights').innerHTML=r.values.map(p=>'<div class="weight '+classify(p.weight)+'"><small>n° '+p.id+'</small>'+g(p.weight)+'</div>').join('');$('detail').showModal();requestAnimationFrame(drawAll)}$('close').onclick=()=>$('detail').close();
$('export').onclick=()=>{let rows=[['Date ticket','Quantième','Lot','Pesées','Moyenne g','Écart-type g','Minimum g','Maximum g','Légers','Conformes','Lourds','Début g','Milieu g','Fin g','Fin - début g','Source'],...filtered.map(r=>[r.date,r.quant,r.lot,r.s.n,r.s.avg,r.s.sd,r.s.min,r.s.max,r.s.count.low,r.s.count.ok,r.s.count.high,...(r.values.length===75?[...thirds(r),delta(r)]:['','','','']),r.name])];let csv='\ufeff'+rows.map(row=>row.map(x=>'"'+String(typeof x==='number'?x.toFixed(2).replace('.',','):x??'').replaceAll('"','""')+'"').join(';')).join('\r\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=(demo?'EXEMPLE-':'')+'Synthese-pesees-CDD.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
function chart(id,series,labels,opt={}){const c=$(id),r=c.getBoundingClientRect();if(!r.width||!r.height)return;const dpr=devicePixelRatio||1,W=r.width,H=r.height;c.width=W*dpr;c.height=H*dpr;const ctx=c.getContext('2d');ctx.scale(dpr,dpr);const L=48,R=W-15,T=17,B=H-41;const all=series.flatMap(s=>s.values).filter(Number.isFinite);ctx.font='11px Segoe UI, sans-serif';if(!all.length){ctx.fillStyle='#80918e';ctx.textAlign='center';ctx.fillText('Aucune donnée sélectionnée',W/2,H/2);return}
 let anchors=opt.band?[LOW,HIGH]:opt.reference!=null?[opt.reference]:[],lo=opt.zero?0:all.reduce((m,v)=>Math.min(m,v),anchors.reduce((m,v)=>Math.min(m,v),Infinity)),hi=all.reduce((m,v)=>Math.max(m,v),anchors.reduce((m,v)=>Math.max(m,v),-Infinity)),step=opt.step||Math.max(1,Math.ceil((hi-lo)/5));lo=opt.zero?0:Math.floor((lo-step*.15)/step)*step;hi=Math.ceil((hi+step*.15)/step)*step;if(hi<=lo)hi=lo+step;const n=labels.length,x=i=>n===1?(L+R)/2:L+(R-L)*(opt.bars?(i+.5)/n:i/(n-1)),y=v=>B-(v-lo)/(hi-lo)*(B-T);
 if(opt.band){ctx.fillStyle='#e6f4eb';ctx.fillRect(L,y(HIGH),R-L,y(LOW)-y(HIGH))}
 ctx.textAlign='right';ctx.textBaseline='middle';for(let v=lo;v<=hi+1e-6;v+=step){ctx.fillStyle='#708581';ctx.fillText(fmt(v,0),L-8,y(v));ctx.strokeStyle='#e4ece8';ctx.beginPath();ctx.moveTo(L,y(v));ctx.lineTo(R,y(v));ctx.stroke()}
 if(opt.reference!=null||opt.band){let v=opt.band?TARGET:opt.reference;ctx.strokeStyle='#639c8e';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(L,y(v));ctx.lineTo(R,y(v));ctx.stroke();ctx.setLineDash([])}
 for(const s of series){ctx.strokeStyle=s.color||'#267b73';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=s.width||2.5;if(opt.bars){s.values.forEach((v,i)=>{if(!Number.isFinite(v))return;let bw=Math.min(34,(R-L)/n*.72);ctx.fillStyle=opt.barColors?.[i]||s.color||'#63a998';ctx.fillRect(x(i)-bw/2,y(v),bw,B-y(v))})}else{ctx.beginPath();let started=false;s.values.forEach((v,i)=>{if(!Number.isFinite(v)){started=false;return}started?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v));started=true});ctx.stroke();if(s.dots)s.values.forEach((v,i)=>{if(!Number.isFinite(v))return;ctx.beginPath();ctx.arc(x(i),y(v),3.7,0,Math.PI*2);ctx.fill()})}}
 ctx.textAlign='center';ctx.fillStyle='#708581';let stride=Math.max(1,Math.ceil(n/Math.max(2,Math.floor((R-L)/(opt.short?33:81)))));for(let i=0;i<n;i++){if(i%stride!==0&&i!==n-1)continue;if(i!==n-1&&n-1-i<stride*.6)continue;let parts=String(labels[i]).split('\n');ctx.fillText(parts[0],x(i),B+15);if(parts[1])ctx.fillText(parts[1],x(i),B+28)}
 c.onmousemove=e=>{let i=Math.max(0,Math.min(n-1,Math.round((e.clientX-r.left-L)/(R-L)*(opt.bars?n:n-1)-(opt.bars?.5:0))));c.title=labels[i].replace('\n',' ')+' : '+series.filter(s=>s.dots||opt.bars).map(s=>fmt(s.values[i],2)+(opt.count?'':' g')).join(' / ')};
}
function drawAll(){if(!$('results').hidden){let labels=filtered.map(r=>short(r).replace(' ','\n')+' L'+r.lot);chart('trend',[{values:filtered.map(r=>r.s.avg),dots:true}],labels,{band:true,step:5});chart('sd',[{values:filtered.map(r=>r.s.sd)}],labels,{bars:true,zero:true,reference:10,step:5,barColors:filtered.map(r=>r.s.sd<=10?'#69b69c':'#d79083')});
 let a=filtered.flatMap(r=>r.values.map(p=>p.weight));if(a.length){let mn=Math.floor(a.reduce((m,v)=>Math.min(m,v),Infinity)/5)*5,mx=Math.floor(a.reduce((m,v)=>Math.max(m,v),-Infinity)/5)*5,bins=Array.from({length:(mx-mn)/5+1},(_,i)=>mn+i*5),counts=Array(bins.length).fill(0);for(const v of a)counts[Math.floor((v-mn)/5)]++;chart('hist',[{values:counts}],bins.map(b=>b+'–'+(b+5)),{bars:true,zero:true,count:true,short:true,barColors:bins.map(b=>color[classify(b+2.5)])})}else chart('hist',[],[]);
 let ps=filtered.filter(r=>r.values.length===75).map(groups);chart('profile',[...ps.map(v=>({values:v,color:'#bfd0cd99',width:1})),{values:ps.length?Array.from({length:25},(_,i)=>mean(ps.map(v=>v[i]))):[],dots:true}],Array.from({length:25},(_,i)=>String(i+1)),{band:true,step:5,short:true});}
 if($('detail').open&&detail)chart('detailChart',[{values:detail.values.map(p=>p.weight),dots:true}],detail.values.map(p=>String(p.id)),{band:true,short:true,step:10});
}
window.addEventListener('resize',()=>requestAnimationFrame(drawAll));refresh();
