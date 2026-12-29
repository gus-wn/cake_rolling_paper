const fs=require('fs');const R=f=>fs.readFileSync(f,'utf8').replace(/<\/script/gi,'<\\/script').replace(/\n?\/\/# sourceMappingURL=.*/g,'');
let h=fs.readFileSync('template.html','utf8');
const put=(k,v)=>{if(!h.includes(k))throw k;h=h.split(k).join(v)};
put('/*FONT*/',fs.readFileSync('sub.woff2').toString('base64'));
put('/*XLSX*/',R('node_modules/xlsx/dist/xlsx.full.min.js'));put('/*JSZIP*/',R('node_modules/jszip/dist/jszip.min.js'));put('/*DOCX*/',R('node_modules/docx/build/index.umd.js'));put('/*CORE*/',R('core.js'));put('/*APP*/',R('app.js'));
fs.writeFileSync('../index.html',h);console.log(h.length);
