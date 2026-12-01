var r=e=>String(e??"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);function s(e,t=!0){let n=Math.round(e),o="\u2605\u2605\u2605\u2605\u2605".split("").map((a,i)=>i<n?a:`<span class="off">${a}</span>`).join("");return`<span class="rv-stars"${t?` role="img" aria-label="${e} out of 5 stars"`:' aria-hidden="true"'}>${o}</span>`}function c(e){if(!e)return"";let t=new Date(`${e}T12:00:00`);return Number.isNaN(t.getTime())?"":t.toLocaleDateString("en-ZA",{month:"short",year:"numeric"})}function v(e){let t=[e.service,e.location,c(e.date)].filter(Boolean).map(r).join(" \xB7 ");return`<article class="rv-card">
        <header>
            <div><div class="rv-name">${r(e.name)}</div><div class="rv-meta">${t}</div></div>
            ${s(e.rating)}
        </header>
        <p class="rv-text">${r(e.text)}</p>
        ${e.reply?`<div class="rv-reply"><strong>Reply from Omegatek</strong>${r(e.reply)}</div>`:""}
    </article>`}async function u(){try{let e=await fetch("/api/reviews.php",{headers:{Accept:"application/json"}});if(!e.ok)throw new Error(String(e.status));let t=await e.json();return t.success?t:{count:0,average:0,reviews:[]}}catch{return{count:0,average:0,reviews:[],error:!0}}}function l(e){return e.count?`<div class="rv-avg">${e.average.toFixed(1)}</div>
        <div>${s(e.average)}<div class="rv-count">${e.count} review${e.count===1?"":"s"} from real customers</div></div>`:""}export{r as a,v as b,u as c,l as d};
