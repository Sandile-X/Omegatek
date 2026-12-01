import{a as u,b as g,c as p,d as v}from"./chunks/chunk-GRAROPJQ.js";import{b as c,c as d,e as m}from"./chunks/chunk-HRKU3IUG.js";import"./chunks/chunk-Y6SLVHK3.js";async function h(){let t=document.getElementById("rvList"),e=document.getElementById("rvSummary");if(!t)return;let n=await p();e&&(e.innerHTML=v(n)),t.innerHTML=n.reviews.length?`<div class="rv-grid">${n.reviews.map(g).join("")}</div>`:`<p class="rv-empty">${n.error?"Reviews could not be loaded right now.":"No reviews yet. If we have helped you, you could be the first."}</p>`}function w(t,e){return`<div class="rv-thanks">
        <h2>Thank you!</h2>
        <p>Your review has been received and will appear here once we've checked it, usually within a day.</p>
        ${e?`
        <div class="rv-google-box">
            <strong style="font-size:1.6rem">Help others find us: post it on Google too?</strong>
            <ol>
                <li>Tap <em>Copy my review</em> below.</li>
                <li>Tap <em>Open Google</em>, choose <em>Write a review</em>, pick your stars and paste.</li>
            </ol>
            <div style="display:flex;gap:1rem;flex-wrap:wrap">
                <button type="button" class="rv-btn ghost" id="rvCopy"><i class="fas fa-copy" aria-hidden="true"></i> Copy my review</button>
                <a class="rv-btn" href="${u(e)}" target="_blank" rel="noopener"><i class="fab fa-google" aria-hidden="true"></i> Open Google</a>
            </div>
            <p class="rv-hint" id="rvCopyStatus" role="status" style="font-size:1.3rem;margin:0"></p>
        </div>`:""}
    </div>`}function f(){let t=document.getElementById("rvForm");if(!t)return;let e=document.getElementById("rvStatus"),n=t.dataset.google||"";t.addEventListener("submit",async y=>{y.preventDefault();let o=new FormData(t),a={name:o.get("name"),location:o.get("location"),email:o.get("email"),rating:Number(o.get("rating")||0),service:o.get("service"),text:o.get("text"),consent:o.get("consent")==="on",website:o.get("website")};if(!a.rating){e.textContent="Please choose a star rating.",e.className="rv-status err";return}let s=t.querySelector('button[type="submit"]');s.disabled=!0,e.textContent="Sending\u2026",e.className="rv-status";try{let r=await fetch("/api/reviews.php",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a)}),i=await r.json().catch(()=>({}));if(!r.ok||!i.success)throw new Error(i.message||"Something went wrong. Please try again.");t.innerHTML=w(a.text,n),t.scrollIntoView({behavior:"smooth",block:"center"}),document.getElementById("rvCopy")?.addEventListener("click",async()=>{let l=document.getElementById("rvCopyStatus");try{await navigator.clipboard.writeText(a.text),l.textContent="Copied. Now open Google and paste it in."}catch{l.textContent="Could not copy automatically. Select your text above and copy it."}})}catch(r){e.textContent=r.message,e.className="rv-status err",s.disabled=!1}})}c(()=>{m(),d(),h(),f()});
