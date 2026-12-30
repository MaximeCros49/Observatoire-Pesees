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
