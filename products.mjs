export const PRODUCTS={
 CDD:{label:'CDD 300',filename:/^CDD[\s_-]*300(?=$|[\s_.-])/i,header:/\bCDD[\s_-]*300(?=$|[\s_.-])/i,target:334.5,tolerance:8,sd:10},
 FIZ:{label:'FIZ',filename:/^FIZ(?=$|[\s_.-])/i,header:/\bFIZ(?=$|[\s_.-])/i,target:210,tolerance:8,theoretical:true},
 POP200:{label:'POP 200',filename:/^POP[\s_-]*200(?=$|[\s_.-])/i,header:/\bPOP[\s_-]*200(?=$|[\s_.-])/i,target:220,tolerance:8,theoretical:true},
 SA300:{label:'SA 300',filename:/^SA[\s_-]*300(?=$|[\s_.-])/i,header:/\bSA[\s_-]*300(?=$|[\s_.-])/i,target:300,tolerance:8},
 BIG:{label:'BIG',filename:/^BIG(?=$|[\s_.-])/i,header:/\bBIG(?=$|[\s_.-])/i,target:367.9,tolerance:8}
};
export function productFromHeader(text){
 // The product is printed in the header, not in the statistics or filename.
 const head=String(text).split(/Rapport\s+[ée]chantillon|QUANTI[ÈE]ME|Nominal|Valeurs\s+individuelles/i)[0].slice(0,400);
 const matches=Object.entries(PRODUCTS).filter(([,p])=>p.header.test(head));
 return matches.length===1?matches[0][0]:'';
}
export function makeThreshold(target,tolerance){
 if(target===null||tolerance===null||!Number.isFinite(target)||target<=0||!Number.isFinite(tolerance)||tolerance<0||tolerance>=target)return null;
 return {target,low:target-tolerance,high:target+tolerance};
}
export function classifyWeight(weight,threshold){
 return threshold?weight<threshold.low?'low':weight>threshold.high?'high':'ok':'neutral';
}
