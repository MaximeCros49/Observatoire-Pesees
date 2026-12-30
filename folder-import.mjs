import {PRODUCTS} from './products.mjs';
// Ne lit aucun fichier : seul son chemin relatif et son nom sont inspectés.
export function filterFolderFiles(files,product='CDD') {
  const selected = [];
  const counts = {total:0, outsideAN:0, otherProduct:0, nonPDF:0};
  for (const file of files) {
    counts.total++;
    const path = String(file.webkitRelativePath || '').replace(/\\/g,'/');
    const dirs = path.split('/').slice(0,-1).map(s=>s.trim().toUpperCase());
    // Un dossier AN doit être un composant exact ; tout arbre AS est exclu.
    if (!dirs.includes('AN') || dirs.includes('AS')) {counts.outsideAN++;continue;}
    if (!/\.pdf$/i.test(file.name)) {counts.nonPDF++;continue;}
    if (!PRODUCTS[product]?.filename.test(file.name.trim())) {counts.otherProduct++;continue;}
    selected.push(file);
  }
  selected.sort((a,b)=>(a.webkitRelativePath||a.name).localeCompare(b.webkitRelativePath||b.name,'fr',{numeric:true}));
  return {selected,counts};
}
