(function(){'use strict';
const $=id=>document.getElementById(id);let posts=[],asc=true,book=null,at=0,pdf=null,busy=false;
const ev=p=>{try{window.goatcounter&&goatcounter.count&&goatcounter.count({path:'paperback-'+p,title:'Paperback '+p,event:true})}catch(e){}};
const show=(id,t)=>{$(id).textContent=t||'';$(id).hidden=!t};
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function stale(){book=null;pdf=null;$('s4').hidden=true}
async function open(buf,sample){show('e1');try{const r=await N2P.readExport(buf);posts=r.posts.map(p=>({...p,on:p.published&&p.words>25&&!/thread/.test(p.type)}));asc=true;$('flip').textContent='Newest first';sort();stale();
 $('skip').hidden=!r.skipped.length;$('skip').textContent=r.skipped.length?r.skipped.length+(r.skipped.length===1?' post has':' posts have')+' no text in the export and can’t be included.':'';
 if(sample){$('title').value='The Slow Kitchen';$('subt').value='A year of cooking without a clock';$('author').value='Mara Ellison';$('news').value='The Slow Kitchen'}else if($('author').value==='Mara Ellison'){['title','subt','author','news'].forEach(k=>$(k).value='')}
 $('s2').hidden=$('s3').hidden=false;draw();if(!sample)$('s2').scrollIntoView({block:'start'});ev(sample?'sample':'open');return true}catch(e){show('e1',e.message||'That file could not be read.');return false}}
const sort=()=>posts.sort((a,b)=>((a.date||8e15)-(b.date||8e15))*(asc?1:-1));
function draw(){$('list').innerHTML=posts.map((p,i)=>`<li class="${p.on?'':'off'}"><input type="checkbox" id="p${i}" data-i="${i}" ${p.on?'checked':''}><label for="p${i}">${esc(p.title)}<small>${p.date?p.date.toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}):'No date'} · ${p.words.toLocaleString('en-US')} words${p.published?'':' · draft'}${p.paid?' · paid':''}${p.type==='podcast'?' · podcast':''}</small></label><span><button class="s" data-m="-1" data-i="${i}" aria-label="Move up: ${esc(p.title)}" ${i?'':'disabled'}>↑</button> <button class="s" data-m="1" data-i="${i}" aria-label="Move down: ${esc(p.title)}" ${i<posts.length-1?'':'disabled'}>↓</button></span></li>`).join('');count()}
function count(){const s=posts.filter(p=>p.on),w=s.reduce((a,p)=>a+p.words,0);$('cnt').textContent=s.length+' of '+posts.length+' posts, '+w.toLocaleString('en-US')+' words';$('make').disabled=!s.length||busy}
$('list').addEventListener('change',e=>{const i=e.target.dataset.i;if(i===undefined)return;posts[i].on=e.target.checked;e.target.closest('li').className=e.target.checked?'':'off';count();stale()});
$('list').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b)return;const i=+b.dataset.i,j=i+ +b.dataset.m;if(j<0||j>=posts.length)return;[posts[i],posts[j]]=[posts[j],posts[i]];const t=$('list').scrollTop;draw();$('list').scrollTop=t;const n=$('list').querySelector(`button[data-i="${j}"][data-m="${b.dataset.m}"]`);n&&!n.disabled&&n.focus();stale()});
$('all').onclick=()=>{posts.forEach(p=>p.on=true);draw();stale()};$('none').onclick=()=>{posts.forEach(p=>p.on=false);draw();stale()};
$('flip').onclick=()=>{asc=!asc;sort();$('flip').textContent=asc?'Newest first':'Oldest first';draw();stale()};
$('s3').addEventListener('input',stale);
$('go').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];if(f)await open(await f.arrayBuffer());e.target.value=''};
const D=$('drop');['dragenter','dragover'].forEach(k=>D.addEventListener(k,e=>{e.preventDefault();D.classList.add('on')}));['dragleave','drop'].forEach(k=>D.addEventListener(k,e=>{e.preventDefault();D.classList.remove('on')}));
D.addEventListener('drop',async e=>{const f=e.dataTransfer.files[0];if(f)open(await f.arrayBuffer())});['dragover','drop'].forEach(k=>addEventListener(k,e=>e.preventDefault()));
$('try').onclick=async()=>{$('try').disabled=true;try{if(await open(await sampleZip(),true))await make()}finally{$('try').disabled=false}};
const prog=(t,f)=>{$('pw').hidden=false;$('pt').textContent=t+'…';$('pi').style.width=Math.min(100,Math.round(f*100))+'%'};
async function make(){if(busy)return;show('e2');const title=$('title').value.trim(),author=$('author').value.trim();if(!title||!author){show('e2','Add a book title and an author name first.');(title?$('author'):$('title')).focus();return}
 busy=true;count();stale();const sel=posts.filter(p=>p.on),g=k=>$(k).checked;
 try{const b=await N2P.makeBook(sel,{title,author,subtitle:$('subt').value.trim(),newsletter:$('news').value.trim(),year:new Date().getFullYear(),trim:$('trim').value,size:+$('size').value,links:$('links').value,dates:g('dates'),images:g('images'),grey:g('grey'),recto:g('recto'),hyph:g('hyph'),base:''},prog);
  book=b;at=0;$('s4').hidden=false;const k=Math.max(0,b.pages.findIndex(p=>p.open));at=k-k%2+(k%2?1:0);checks();spread();$('s4').scrollIntoView({block:'start'});$('rh').focus({preventScroll:true});ev('made')}
 catch(e){console.error(e);show('e2','The book could not be made: '+(e.message||'unknown problem')+'. Try leaving out the last few posts, or tell us using the link at the bottom.')}
 finally{busy=false;$('pw').hidden=true;count()}}
$('make').onclick=make;
function spread(){const s=Math.min(2,(devicePixelRatio||1)*1.1),l=at-1,r=at;[['cl',l],['cr',r]].forEach(([c,i])=>{const ok=i>=0&&i<book.pages.length;$(c).className=ok?'':'none';N2P.drawPage(book,ok?i:0,$(c),s)});
 const f=i=>i<0||i>=book.count?null:i+1;const a=[f(l),f(r)].filter(Boolean);$('pn').textContent='Sheet '+a.join('–')+' of '+book.count;$('pv').disabled=at<=0;$('nx').disabled=at+1>=book.count}
$('pv').onclick=()=>{at=Math.max(0,at-2);spread()};$('nx').onclick=()=>{at=Math.min(book.count,at+2);spread()};
function checks(){const b=book,r=b.report,L=[],n=(x,a,c)=>x.toLocaleString('en-US')+' '+(x===1?a:c),ok=t=>L.push([0,t]),wa=t=>L.push([1,t]);
 const c=b.count;if(c<24)wa(`${c} pages. Amazon KDP needs at least 24, so add more posts.`);else if(c>828)wa(`${c} pages. That is more than KDP prints in one paperback. Split it into two volumes.`);else ok(`${c} pages at ${b.trim[0]} × ${b.trim[1]} in`);
 ok(`Inside margin ${b.gutter.used.toFixed(2)} in. KDP’s minimum for this length is ${b.gutter.min} in.`);
 if(r.linkNotes)ok(n(r.linkNotes,'web link','web links')+' printed as '+(r.linkNotes===1?'a footnote':'footnotes'));if(r.pageRefs)ok(n(r.pageRefs,'link','links')+' to your own posts turned into page numbers');if(r.footnotes)ok(n(r.footnotes,'footnote of yours','footnotes of yours')+' moved to the page it belongs on'.replace('it belongs',r.footnotes===1?'it belongs':'they belong'));if(r.qr)ok(n(r.qr,'video or audio embed','video or audio embeds')+' turned into '+(r.qr===1?'a QR code':'QR codes'));
 const m=r.removed,t=m.subscribe+m.buttons+m.polls;if(t)ok(n(t,'web-only box or button','web-only boxes and buttons')+' removed');if(r.images)ok(n(r.images,'picture','pictures')+' placed');
 if(!b.settled)wa('Some page numbers in cross-references may be one page out. Check them before you publish.');if(r.linksDropped)wa(n(r.linksDropped,'web address','web addresses')+' left out, as you chose');
 if(r.imgFail.length)wa(n(r.imgFail.length,'picture','pictures')+' could not be downloaded and '+(r.imgFail.length===1?'is':'are')+' missing. Check your connection and make the book again.');if(r.lowRes)wa(n(r.lowRes,'picture is','pictures are')+' below 200 dots per inch and may look soft. KDP recommends 300.');
 if(m.media)wa(n(m.media,'uploaded file, video or embed','uploaded files, videos or embeds')+' had no public address and '+(m.media===1?'was':'were')+' left out');if(r.tables)wa(n(r.tables,'table','tables')+' simplified to plain rows');if(r.math)wa(n(r.math,'formula','formulas')+' printed as raw LaTeX code');
 const mk=Object.keys(r.missing);if(mk.length){const sum=Object.values(r.missing).reduce((a,x)=>a+x,0);wa(n(sum,'character','characters')+' this font can’t print, shown as “?”: '+mk.slice(0,12).join(' '))}
 ok(`Cover size with bleed: ${b.cover.cream.w.toFixed(3)} × ${b.cover.cream.h} in on cream paper (spine ${b.cover.cream.spine.toFixed(3)} in), or ${b.cover.white.w.toFixed(3)} × ${b.cover.white.h} in on white (spine ${b.cover.white.spine.toFixed(3)} in)`);
 $('ck').innerHTML=L.sort((a,b)=>b[0]-a[0]).map(x=>`<li class="${x[0]?'w1':''}">${esc(x[1])}</li>`).join('')}
$('dl').onclick=async()=>{if(!book||busy)return;const B=$('dl');B.disabled=true;B.textContent='Writing the PDF…';try{pdf=pdf||await N2P.toPDF(book);const u=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'})),a=document.createElement('a');a.href=u;a.download=(book.opt.title.replace(/[^\p{L}\p{N} _-]+/gu,'').trim().slice(0,60)||'book')+' interior.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);ev('download')}catch(e){console.error(e);show('e2','The PDF could not be written: '+e.message)}finally{B.disabled=false;B.textContent='Download the PDF'}};
})();
