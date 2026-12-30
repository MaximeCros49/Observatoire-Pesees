// Compare les tickets selon l'avancement relatif de leurs séries de mesures.
// Chaque mesure est affectée à une seule tranche contiguë; on n'interpole rien.
export const comparable=r=>r.values.length>=3;
export const groupCount=reports=>reports.length?reports.reduce((n,r)=>Math.min(n,r.values.length),25):0;
export function bounds(n,k,i){
 return [Math.floor(i*n/k),Math.floor((i+1)*n/k)];
}
export function partitionMeans(report,k){
 if(!Number.isInteger(k)||k<1||k>report.values.length)return [];
 const values=report.values;
 return Array.from({length:k},(_,i)=>{
   const [start,end]=bounds(values.length,k,i);
   let sum=0;for(let j=start;j<end;j++)sum+=values[j].weight;
   return sum/(end-start);
 });
}
export const thirds=r=>comparable(r)?partitionMeans(r,3):[null,null,null];
export const delta=r=>{if(!comparable(r))return null;const t=thirds(r);return t[2]-t[0];};
export function profile(reports){
 const eligible=reports.filter(comparable),k=groupCount(eligible);
 const curves=eligible.map(r=>partitionMeans(r,k));
 const average=k?Array.from({length:k},(_,i)=>curves.reduce((sum,v)=>sum+v[i],0)/curves.length):[];
 return {eligible,k,curves,average,classic:eligible.length>0&&eligible.every(r=>r.values.length===75)};
}

// Les bornes sont les pourcentages de l'ordre des mesures de chaque ticket.
// Le calcul utilise les poids bruts, jamais les moyennes des tranches du graphique.
export function rangeStatistics(reports,start,end){
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>100||start>=end)return {n:0,tickets:0,avg:null,sd:null};
 let n=0,tickets=0,avg=0,m2=0;
 for(const r of reports){
   if(!comparable(r))continue;
   const length=r.values.length,a=Math.floor(length*start/100),b=Math.floor(length*end/100);
   if(b<=a)continue;
   tickets++;
   for(let i=a;i<b;i++){
     const v=r.values[i].weight;
     n++;const d=v-avg;avg+=d/n;m2+=d*(v-avg);
   }
 }
 return {n,tickets,avg:n?avg:null,sd:n>1?Math.sqrt(Math.max(0,m2)/(n-1)):null};
}

// Carte des variations : exactement trois mesures consécutives par case,
// sauf le dernier groupe qui conserve une ou deux mesures si nécessaire.
// Ne normalise pas le nombre de points entre les différents tickets.
export function tripletGroups(report){
 const values=report.values,groups=[];
 for(let start=0;start<values.length;start+=3){
   const end=Math.min(start+3,values.length);
   let sum=0;for(let i=start;i<end;i++)sum+=values[i].weight;
   groups.push({start,end,n:end-start,avg:sum/(end-start)});
 }
 return groups;
}
export function heatmapPlan(reports){
 const rows=reports.filter(r=>r.values.length>0).map(report=>({report,groups:tripletGroups(report)}));
 const columns=rows.reduce((max,row)=>Math.max(max,row.groups.length),0);
 return {rows,columns};
}
