'use strict';
// Packaged on the app's own origin. The PDF and its object URL stay on the device.
let routinePdfEngine;
function loadRoutinePdfEngine(){
 const script=src=>new Promise((resolve,reject)=>{
  const el=document.createElement('script'); el.src=src;
  el.onload=resolve; el.onerror=()=>{el.remove();reject(new Error('No se pudo cargar el PDF'))};
  document.head.appendChild(el);
 });
 return routinePdfEngine??=(async()=>{
  if(!window.pdfMake)await script('vendor/pdfmake-0.2.23.min.js');
  await script('vendor/pdfmake-0.2.23-fonts.js');
  return window.pdfMake;
 })().catch(err=>{routinePdfEngine=null;throw err});
}

function routinePdfDefinition(view,logo){
 const ink='#161616',gold='#88672e';
 const pages=view.querySelectorAll('.pvp');
 const nodes=box=>[...box.children].flatMap(el=>{
  const text=el.textContent;
  if(el.matches('.pvtop'))return [{columns:[...(logo?[{image:logo,width:74,margin:[0,0,10,0]}]:[]),{text:el.querySelector('h1').textContent,fontSize:22,bold:true,alignment:'right'}],margin:[0,3,0,17]}];
  if(el.matches('h3'))return [{text,style:'day'}];
  if(el.matches('h4'))return [{text,style:'section'}];
  if(el.matches('p'))return [{text,margin:[0,0,0,8]}];
  if(el.matches('ul'))return [{ul:[...el.children].map(item=>({text:[...item.childNodes].map(n=>({text:n.textContent,...(n.nodeName==='U'?{decoration:'underline'}:{})})),margin:[0,0,0,8]}))}];
  if(el.matches('.pvt,.pvr-scroll'))return nodes(el);
  if(!el.matches('table'))return [];
  const progress=el.matches('.pvr');
  const headers=[...el.tHead.rows[0].cells];
  const widths=progress?[55,'*',48,48,48,48]:headers.length===2?['*',115]:['*',39,45,73,77];
  const body=[[...headers].map((td,i)=>({text:td.textContent,bold:true,color:'#fff',alignment:progress?(i===1?'left':'center'):(i===0?'left':'center'),fontSize:9})),
   ...[...el.tBodies[0].rows].map(row=>[...row.cells].map(td=>{
    const align=td.classList.contains('l')?'left':'center';
    const note=td.querySelector('.nt');
    if(!note)return {text:td.textContent,alignment:align};
    const name=[...td.childNodes].filter(n=>n!==note).map(n=>n.textContent).join('');
    return {stack:[{text:name},{text:note.textContent,fontSize:9,color:'#555',margin:[0,2,0,0]}],alignment:align};
   }))];
  return [{table:{headerRows:1,dontBreakRows:true,keepWithHeaderRows:1,widths,body,...(progress?{heights:i=>i===0?12:20}:{})},
   layout:{fillColor:i=>i===0?ink:i%2?'#f6f3ec':null,hLineColor:()=> '#666',vLineColor:()=> '#666',hLineWidth:()=>0.5,vLineWidth:()=>0.5,paddingTop:()=>5,paddingBottom:()=>5,paddingLeft:()=>5,paddingRight:()=>5},margin:[0,0,0,14]}];
 });
 const content=[{stack:nodes(pages[0])}];
 const exercises=nodes(pages[1]);
 if(exercises.length)content.push({stack:exercises,pageBreak:'before'});
 content.push({stack:nodes(pages[2]),pageBreak:'before'});
 return {pageSize:'A4',pageMargins:[40,48,40,42],defaultStyle:{fontSize:10.5,lineHeight:1.12,color:ink},
  info:{title:'Plan de entrenamiento | RRG FIT',author:'RRG FIT'},
  header:{text:view.querySelector('.pvhead').textContent,alignment:'right',margin:[40,19,40,0],color:gold,bold:true,fontSize:9},
  footer:{text:view.querySelector('.pvfoot').textContent,alignment:'center',margin:[40,13,40,0],color:gold,fontSize:8},
  styles:{section:{bold:true,color:gold,fontSize:11,margin:[0,11,0,5]},day:{bold:true,color:gold,fontSize:14,alignment:'center',margin:[0,13,0,9]}},
  pageBreakBefore:(node,after)=>node.style?.includes('day')&&!after.length,
  content};
}

async function prepareRoutineDownload(view,name){
 const button=view.querySelector('[data-pv-download]');
 const share=view.querySelector('[data-pv-share]');
 const status=view.querySelector('.pvstatus');
 button.disabled=true;button.textContent='Preparando PDF…';status.textContent='';
 try{
  const img=view.querySelector('.pvtop img');
  const logo=await img.decode().then(()=>{
   const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   canvas.getContext('2d').drawImage(img,0,0);return canvas.toDataURL('image/png');
  }).catch(()=>null);
  const pdf=await loadRoutinePdfEngine();
  if(!view.isConnected)return;
  const data=pdf.createPdf(routinePdfDefinition(view,logo));
  const blob=await new Promise((resolve,reject)=>{
   const doc=data.getStream(); const chunks=[];
   doc.on('data',chunk=>chunks.push(chunk));
   doc.on('error',reject);
   doc.on('end',()=>resolve(new Blob(chunks,{type:'application/pdf'})));
   doc.end();
  });
  if(!view.isConnected)return;
  const url=URL.createObjectURL(blob);view._pvUrl=url;
  const link=document.createElement('a');link.className='btn';link.textContent='Descargar PDF';link.href=url;link.download=name;
  button.replaceWith(link);
  if(typeof File==='function'&&typeof navigator.canShare==='function'&&typeof navigator.share==='function'){
   const files=[new File([blob],name,{type:'application/pdf'})];
   if(navigator.canShare({files})){
    share.hidden=false;
    share.onclick=()=>navigator.share({files}).catch(err=>{
     if(err.name!=='AbortError')status.textContent='No se pudo compartir. Puedes usar Descargar PDF.';
    });
   }
  }
 }catch(err){
  if(!view.isConnected)return;
  button.disabled=false;button.textContent='Reintentar descarga';button.onclick=()=>prepareRoutineDownload(view,name);
  status.textContent='No se pudo preparar el PDF. Vuelve a intentarlo.';
 }
}
