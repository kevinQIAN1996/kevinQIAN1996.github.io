'use strict';
// Static content remains usable if the catalog request fails or scripting is off.
// Revalidate counts against the course registry without sending visitor data.
(()=>{
 const updateCounts=async()=>{
  try{
   const response=await fetch('/portal-assets/home-courses.json',{credentials:'omit',signal:AbortSignal.timeout(7000)});
   if(!response.ok)return;
   const {counts,featured}=await response.json();
   if(!counts||!Array.isArray(featured))return;
   for(const [key,value] of Object.entries(counts))if(value>0)document.querySelectorAll('[data-content="'+key+'"]').forEach(el=>{el.textContent=String(value)});
   // Keep featured lesson covers and links on the same latest edition as BioCourse.
   for(const card of document.querySelectorAll('.lesson-card')){
    const version=featured.find(entry=>card.classList.contains('lesson-'+entry.id));
    if(!version?.route||!version.preview)continue;
    for(const link of card.querySelectorAll('a[href^="/BioCourse-Bixiu1/courses/"]'))link.href='/BioCourse-Bixiu1/'+version.route;
    const image=card.querySelector('img');
    if(image){
     image.src='/BioCourse-Bixiu1/'+version.preview.thumbnail;
     image.srcset='/BioCourse-Bixiu1/'+version.preview.thumbnail+' 640w, /BioCourse-Bixiu1/'+version.preview.image+' 1280w';
     image.alt=version.preview.alt;
    }
    const label=card.querySelector('.cover-label');
    if(label)label.textContent='推荐方案 · '+version.edition+' v'+version.label;
   }
  }catch{/* The built-in counts are the last verified public catalog snapshot. */}
 };
 if(document.readyState==='complete')updateCounts();else addEventListener('load',updateCounts,{once:true});
})();
