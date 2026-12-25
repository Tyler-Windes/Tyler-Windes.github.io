/* The exhibit runs from disk or from a static web server. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className=cls; return n; };
  const fallback = $("search-fallback");
  const search = $("search-interface");
  const reportUnavailable = () => {
    $("search-fallback-status").textContent =
      "Interactive search is unavailable. Use the transcript and original records below.";
  };
  if (!Array.isArray(window.RECORDS?.pages) || typeof window.SearchIndex?.create !== "function") {
    reportUnavailable();
    return;
  }
  try {
    startSearch();
    search.hidden = false;
    fallback.hidden = true;
  } catch (error) {
    reportUnavailable();
    console.error("Search initialization failed", error);
  }

  function startSearch() {
    const pages = window.RECORDS.pages;
    const byId = new Map(pages.map(p=>[p.id,p]));
    const index = window.SearchIndex.create(pages);
    const formatter = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
    const pretty = iso => formatter.format(new Date(iso + "T12:00:00Z"));
    const byDate = (a,b) => a.date.localeCompare(b.date) || a.docId.localeCompare(b.docId) || a.page-b.page;
    const label = p => p.pageTitle || p.title;
    const shortRef = p => p.docId + " · p. " + p.page + " · " + pretty(p.date);
    const assets = new Map();
    function sourceUrl(p) {
      if (!window.EMBEDDED_PDFS) return p.pdf + "#page=" + p.page;
      if (!assets.has(p.pdf)) {
        const raw = atob(window.EMBEDDED_PDFS[p.pdf]);
        const bytes = Uint8Array.from(raw, c=>c.charCodeAt(0));
        assets.set(p.pdf, URL.createObjectURL(new Blob([bytes], {type:"application/pdf"})));
      }
      return assets.get(p.pdf) + "#page=" + p.page;
    }
    function imgUrl(p) { return window.EMBEDDED_IMAGES?.[p.image] || p.image; }
    const quantities = /\b\d[\d,]*(?:\.\d+)?\s+(?:cartons?|cases?|units?|rolls?|pallets?)\b/i;
    function evidence(p,hit) {
      const n = p.lines.length;
      const ranked = (hit?.lineIndexes || []).filter(i => i>=0 && i<n);
      let start = ranked.find(i => quantities.test(p.lines[i].text));
      if (start === undefined && ranked.length) {
        const idx = ranked.find(i=>p.lines[i].text.length>=26 && !/public demonstration record/i.test(p.lines[i].text));
        start = idx ?? ranked[0];
      }
      if (start === undefined) { start=p.lines.findIndex(l=>quantities.test(l.text)); if (start<0) start=Math.min(3,n-1); }
      if (start < 0) return [];
      if (quantities.test(p.lines[start].text)) {
        let first=start, last=start;
        while(first>0 && start-first<2 && quantities.test(p.lines[first-1].text)) first--;
        while(last+1<n && last-first<2 && quantities.test(p.lines[last+1].text)) last++;
        return Array.from({length:last-first+1},(_,i)=>first+i);
      }
      return [start];
    }
    let hits=[], sel=null, comparison=null, orderMode=false;
    const examples={
      short:{query:"PO-0427 short shipment of amber bottles", date:"2026-04-17", trace:false},
      order:{query:"PO-0427",date:"",trace:true},
      replacement:{query:"replacement receipt",date:"",trace:false}
    };
    function hitFor(p){return hits.find(h=>h.id===p.id);}
    function proofLink(p, text){const a=el("a",text,"link");a.href=sourceUrl(p);a.target="_blank";a.rel="noopener";return a;}
    function quoteTexts(p,h) { return evidence(p,h).map(i=>p.lines[i].text); }
    function renderHits(){
      const holder=$("list"); holder.replaceChildren(); $("results-title").textContent=orderMode?"Order history":"Matching pages";
      $("result-count").textContent=hits.length+" "+(hits.length===1?"page":"pages");
      if (!hits.length) {
        const empty=el("div",null,"empty");empty.append(el("strong","No matching pages"),el("p","Try fewer words, adjust the date, or browse the records."));const reset=el("button","Clear search and filters","flat");reset.type="button";reset.addEventListener("click",browse);const guide=el('button','Run guided April 17 search for PO-0427','flat');guide.type='button';guide.addEventListener('click',()=>document.querySelector('[data-example="short"]').click());
        const direct=el('a','Open the signed count on page 2');direct.href='records/GR-0417.pdf#page=2';
        empty.append(guide,el('br'),direct,el('br'),reset);holder.append(empty);return;
      }
      for(const h of hits){
        const p=byId.get(h.id), b=el("button",null,"hit");b.type="button";b.dataset.page=p.id;b.setAttribute("aria-current",String(sel?.id===p.id));
        b.append(el("span",shortRef(p),"page-info"),el("strong",label(p)),el("span",quoteTexts(p,h).join(" ")||p.kind,"snippet"));
        b.addEventListener("click",()=>select(p,true));holder.append(b);
      }
    }
    function putQuote(node, texts) { node.replaceChildren();for(const t of texts) node.append(el("span",t,"quote-line")); }
    function renderComparison(){
      const picker=$("other-page"), box=$("comparison");
      if (!sel) return;
      const cutoff=[$("as-of").value,window.SearchIndex.parseDate($("query").value).date].filter(Boolean).sort()[0];
      const peers=pages.filter(p=>p.order===sel.order && p.id!==sel.id && (!cutoff || p.date<=cutoff)).sort(byDate);
      picker.replaceChildren(new Option("Choose a page from this order",""));
      for(const p of peers) picker.add(new Option(label(p)+" · "+shortRef(p),p.id));
      if(comparison && !peers.some(p=>p.id===comparison.id)) comparison=null;
      picker.value=comparison?.id||"";box.replaceChildren();
      if(!comparison){box.hidden=true;return;}box.hidden=false;
      for(const p of [sel,comparison]){
        const c=el("div",null,"compare-part");c.append(el("span",shortRef(p),"page-info"),el("strong",label(p)));
        const t=el("p");const qty=p.lines.map((l,i)=>quantities.test(l.text)?i:-1).filter(i=>i>=0);
        const indexes=qty.length?qty.slice(0,3):evidence(p,hitFor(p));
        putQuote(t,indexes.map(i=>p.lines[i].text));c.append(t,proofLink(p,"Open source PDF ↗"));box.append(c);
      }
    }
    function select(p, scroll){
      if(sel?.id!==p.id) { $("text-details").open=false; }
      sel=p;const h=hitFor(p);$("source-content").hidden=false;$("blank").hidden=true;$("copy").hidden=false;$("copy-status").textContent="";
      for (const b of $("list").querySelectorAll(".hit")) b.setAttribute("aria-current",String(b.dataset.page===p.id));
      $("source-meta").textContent=p.docId+"  /  "+p.kind+"  /  "+pretty(p.date);
      $("doc-title").textContent=label(p);$("original").href=sourceUrl(p);$("view-order").hidden=!p.order;
      const e=evidence(p,h);putQuote($("quote"),e.map(i=>p.lines[i].text));
      $("method").textContent=p.method==="OCR"?"Image-only PDF · OCR text":"Original PDF · selectable text";
      $("page-num").textContent="Page "+p.page+" of "+p.total;$("prev").disabled=p.page===1;$("next").disabled=p.page===p.total;
      $("page-img").alt=label(p)+", "+p.docId+", page "+p.page+" of "+p.total+". Transcription follows."; $("page-img").src=imgUrl(p);
      const layer=$("overlay");layer.replaceChildren();
      for(const i of e){const v=p.lines[i].box;if(!v||v.length!==4)continue;const m=el("span",null,"mark");m.style.left=v[0]*100+"%";m.style.top=v[1]*100+"%";m.style.width=(v[2]-v[0])*100+"%";m.style.height=(v[3]-v[1])*100+"%";layer.append(m);}
      $("transcript").replaceChildren(...p.lines.map(x=>el("p",x.text)));
      const paper=$('print-page');
      const balance=p.docId==='GR-0417' && p.page===2 ? '108 signed on April 17. Keep 12 open against 120 ordered.'
        : p.docId==='GR-0421' ? '12 replacement cartons signed on April 21. Together with 108 signed on April 17 this covers the order of 120.'
        : 'Use the signed receiving page for stock decisions. An order, packing slip or promise alone cannot confirm receipt.';
      const sourceText=p.docId+' · page '+p.page+' of '+p.total+' · '+pretty(p.date);
      paper.replaceChildren(el('h1',(p.order||'Receiving record')+' · '+label(p)),
        el('p',sourceText),el('p',balance),el('h2','Page transcript'),...p.lines.map(line=>el('p',line.text)),
        proofLink(p,'Original file · '+p.docId+'.pdf · page '+p.page));
      renderComparison();
      if(scroll&&window.matchMedia("(max-width:780px)").matches){$("source").setAttribute("tabindex","-1");$("source").focus({preventScroll:true});$("source").scrollIntoView({block:"start"});}
    }
    function run({trace=false,preferred=null}={}){
      orderMode=trace;comparison=null;$("compare-controls").open=false;
      const q=$("query").value.trim();
      const parsed=window.SearchIndex.parseDate(q);
      $('date-note').textContent=parsed.multiple?'Search one date at a time.':parsed.date?'Looking for records dated '+parsed.date+'. Dates without a year use 2026. The through date still applies.':'The through date excludes later records. A number outside a date must match the page exactly.';
      hits=index.search(q,{asOf:$("as-of").value,kind:$("kind").value,order:trace?q:""});
      if(trace) hits.sort((a,b)=>byDate(byId.get(a.id),byId.get(b.id)));
      sel=null;renderHits();
      if(hits.length) select(byId.get((hits.find(h=>h.id===preferred)||hits[0]).id),false);
      else {$('print-page').textContent='No page selected. Choose a matching record before printing.';$("source-content").hidden=true;$("copy").hidden=true;$("blank").hidden=false;$("copy-status").textContent="";}
      $("live").textContent=hits.length+" matching pages"+(q?" for "+q:"")+".";
    }
    function browse(){$("query").value="";$("as-of").value="";$("kind").value="";run();$("query").focus();}
    function jump(delta){const p=pages.find(x=>x.docId===sel.docId && x.page===sel.page+delta);if(p)select(p,false);}
    for(const k of [...new Set(pages.map(p=>p.kind))].sort())$("kind").add(new Option(k,k));
    $("index-size").textContent=new Set(pages.map(p=>p.docId)).size+" documents · "+pages.length+" indexed pages";
    $("search-form").addEventListener("submit",e=>{e.preventDefault();run();});
    $("as-of").addEventListener("change",()=>run({trace:orderMode}));
    $("kind").addEventListener("change",()=>run({trace:orderMode}));
    $("browse").addEventListener("click",browse);
    for(const b of document.querySelectorAll("[data-example]"))b.addEventListener("click",()=>{const x=examples[b.dataset.example];$("query").value=x.query;$("as-of").value=x.date;$("kind").value="";run({trace:x.trace});});
    $("view-order").addEventListener("click",()=>{const p=sel;$("query").value=p.order;$("as-of").value="";$("kind").value="";run({trace:true,preferred:p.id});});
    $("other-page").addEventListener("change",e=>{comparison=byId.get(e.target.value)||null;renderComparison();});
    $("prev").addEventListener("click",()=>jump(-1));$("next").addEventListener("click",()=>jump(1));
    $("copy").addEventListener("click",async()=>{
      if(!sel)return;const cite=sel.docId+" · "+label(sel)+" · "+pretty(sel.date)+" · p. "+sel.page+" of "+sel.total+" — "+quoteTexts(sel,hitFor(sel)).join(" ");
      try{await navigator.clipboard.writeText(cite);$("copy-status").textContent="Citation copied.";}
      catch{const input=el("textarea");input.value=cite;input.setAttribute("aria-label","Citation to copy");$("copy-status").replaceChildren("Select and copy this citation. ",input);input.focus();input.select();}
    });
    run();
  }
})();