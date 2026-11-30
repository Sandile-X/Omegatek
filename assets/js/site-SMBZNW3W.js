import{a as S}from"./chunks/chunk-T3RBZMJD.js";import"./chunks/chunk-FJ2NMFLN.js";import{a as C,b as I,e as L,h as A}from"./chunks/chunk-HRKU3IUG.js";import"./chunks/chunk-Y6SLVHK3.js";(function(){let t="omegatek-theme",n=document.documentElement;function o(a){a==="dark"?n.setAttribute("data-theme","dark"):n.removeAttribute("data-theme")}function i(){let a=localStorage.getItem(t);return a||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}function d(){let c=(n.getAttribute("data-theme")==="dark"?"dark":"light")==="dark"?"light":"dark";o(c),localStorage.setItem(t,c)}o(i()),document.addEventListener("DOMContentLoaded",function(){let a=document.getElementById("theme-toggle");a&&a.addEventListener("click",d),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(r){localStorage.getItem(t)||o(r.matches?"dark":"light")});let c=document.getElementById("scrollProgressBar");if(c){let r=!1;window.addEventListener("scroll",function(){r||(r=!0,requestAnimationFrame(function(){let m=document.documentElement.scrollTop||document.body.scrollTop,g=document.documentElement.scrollHeight-document.documentElement.clientHeight,h=g>0?m/g*100:0;c.style.width=h+"%",r=!1}))},{passive:!0})}})})();(function(){"use strict";let t="omegatek_cookie_consent",o={necessary:{required:!0,name:"Necessary",description:"Essential cookies for website functionality",cookies:["session_id","csrf_token","omegatek_cookie_consent"]},analytics:{required:!1,name:"Analytics",description:"Help us understand how visitors use our website",cookies:["_ga","_gid","_gat"]},marketing:{required:!1,name:"Marketing",description:"Used to track visitors across websites for marketing",cookies:["_fbp","fr"]}};function i(){let e=a(t);return e?JSON.parse(e):null}function d(e,s,p){let u=new Date;u.setTime(u.getTime()+p*24*60*60*1e3);let l="expires="+u.toUTCString();document.cookie=e+"="+s+";"+l+";path=/;SameSite=Lax"}function a(e){let s=e+"=",p=document.cookie.split(";");for(let u=0;u<p.length;u++){let l=p[u];for(;l.charAt(0)===" ";)l=l.substring(1,l.length);if(l.indexOf(s)===0)return l.substring(s.length,l.length)}return null}function c(e){document.cookie=e+"=;expires=Thu, 01 Jan 1970 00:00:01 GMT;path=/"}function r(e){let s={necessary:!0,analytics:e.analytics||!1,marketing:e.marketing||!1,timestamp:new Date().toISOString()};return d(t,JSON.stringify(s),365),m(s),s}function m(e){e.analytics||(c("_ga"),c("_gid"),c("_gat")),e.marketing||(c("_fbp"),c("fr")),window.dispatchEvent(new CustomEvent("cookieConsentUpdated",{detail:e}))}function g(){let e=document.createElement("div");e.id="cookie-consent-banner",e.className="cookie-consent-banner",e.innerHTML=`
            <div class="cookie-consent-container">
                <div class="cookie-consent-content">
                    <div class="cookie-icon">
                        <i class="fas fa-cookie-bite"></i>
                    </div>
                    <div class="cookie-text">
                        <h3>We value your privacy</h3>
                        <p>We use cookies to enhance your browsing experience, serve personalized content, and analyze our traffic. By clicking "Accept All", you consent to our use of cookies. You can manage your preferences or learn more in our <a href="privacy-policy.html" target="_blank">Privacy Policy</a>.</p>
                    </div>
                </div>
                <div class="cookie-consent-actions">
                    <button class="cookie-btn cookie-btn-settings" id="cookie-settings-btn">
                        <i class="fas fa-cog"></i> Manage Preferences
                    </button>
                    <button class="cookie-btn cookie-btn-reject" id="cookie-reject-btn">
                        Reject All
                    </button>
                    <button class="cookie-btn cookie-btn-accept" id="cookie-accept-btn">
                        Accept All
                    </button>
                </div>
            </div>
        `,document.body.appendChild(e),document.getElementById("cookie-accept-btn").addEventListener("click",B),document.getElementById("cookie-reject-btn").addEventListener("click",M),document.getElementById("cookie-settings-btn").addEventListener("click",b),setTimeout(()=>e.classList.add("show"),100)}function h(){let e=document.createElement("div");e.id="cookie-settings-modal",e.className="cookie-settings-modal",e.innerHTML=`
            <div class="cookie-modal-backdrop"></div>
            <div class="cookie-modal-content">
                <div class="cookie-modal-header">
                    <h2><i class="fas fa-cookie-bite"></i> Cookie Preferences</h2>
                    <button class="cookie-modal-close" id="cookie-modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="cookie-modal-body">
                    <p class="cookie-modal-intro">We use different types of cookies to optimize your experience on our website. You can choose which categories you want to allow.</p>
                    
                    <div class="cookie-category">
                        <div class="cookie-category-header">
                            <div class="cookie-category-info">
                                <h3><i class="fas fa-check-circle"></i> Necessary Cookies</h3>
                                <p>These cookies are essential for the website to function properly. They cannot be disabled.</p>
                            </div>
                            <label class="cookie-toggle">
                                <input type="checkbox" checked disabled>
                                <span class="cookie-toggle-slider"></span>
                            </label>
                        </div>
                    </div>
                    
                    <div class="cookie-category">
                        <div class="cookie-category-header">
                            <div class="cookie-category-info">
                                <h3><i class="fas fa-chart-line"></i> Analytics Cookies</h3>
                                <p>Help us understand how visitors interact with our website by collecting and reporting information anonymously.</p>
                            </div>
                            <label class="cookie-toggle">
                                <input type="checkbox" id="analytics-toggle">
                                <span class="cookie-toggle-slider"></span>
                            </label>
                        </div>
                    </div>
                    
                    <div class="cookie-category">
                        <div class="cookie-category-header">
                            <div class="cookie-category-info">
                                <h3><i class="fas fa-bullhorn"></i> Marketing Cookies</h3>
                                <p>Used to track visitors across websites to display relevant advertisements and measure campaign effectiveness.</p>
                            </div>
                            <label class="cookie-toggle">
                                <input type="checkbox" id="marketing-toggle">
                                <span class="cookie-toggle-slider"></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div class="cookie-modal-footer">
                    <button class="cookie-btn cookie-btn-secondary" id="cookie-save-settings">
                        Save Preferences
                    </button>
                    <button class="cookie-btn cookie-btn-accept" id="cookie-accept-all-modal">
                        Accept All
                    </button>
                </div>
            </div>
        `,document.body.appendChild(e),document.getElementById("cookie-modal-close").addEventListener("click",f),document.querySelector(".cookie-modal-backdrop").addEventListener("click",f),document.getElementById("cookie-save-settings").addEventListener("click",O),document.getElementById("cookie-accept-all-modal").addEventListener("click",x),setTimeout(()=>e.classList.add("show"),100)}function B(){r({analytics:!0,marketing:!0}),k()}function M(){r({analytics:!1,marketing:!1}),k()}function b(){let e=document.getElementById("cookie-settings-modal");e&&e.remove(),h();let s=i();s&&(document.getElementById("analytics-toggle").checked=s.analytics,document.getElementById("marketing-toggle").checked=s.marketing)}function f(){let e=document.getElementById("cookie-settings-modal");e&&(e.classList.remove("show"),setTimeout(()=>e.remove(),300))}function O(){let e={analytics:document.getElementById("analytics-toggle").checked,marketing:document.getElementById("marketing-toggle").checked};r(e),f(),k()}function x(){r({analytics:!0,marketing:!0}),f(),k()}function k(){let e=document.getElementById("cookie-consent-banner");e&&(e.classList.remove("show"),setTimeout(()=>e.remove(),300))}function E(){let e=i();e?m(e):g()}window.OmegatekCookieConsent={getConsent:i,showSettings:b,resetConsent:function(){c(t),location.reload()}},document.readyState==="loading"?document.addEventListener("DOMContentLoaded",E):E()})();var y=window.__OMEGATEK__||{};function v(t){let n=!1;return(...o)=>{n||(n=!0,t(...o))}}function w(t,n={}){let o=document.createElement("script");return o.src=t,o.async=!0,Object.entries(n).forEach(([i,d])=>o.setAttribute(i,d)),document.head.appendChild(o),o}function D(t,n){let o=v(t);["scroll","pointermove","pointerdown","keydown","touchstart"].forEach(d=>window.addEventListener(d,o,{once:!0,passive:!0})),window.setTimeout(o,n)}function j(){y.chatwayId&&D(()=>{w(`https://cdn.chatway.app/widget.js?id=${encodeURIComponent(y.chatwayId)}`,{id:"chatway"})},8e3)}function P(){if(document.body.dataset.page==="404")return;let t=v(async()=>{let{openWelcomePopup:o}=await import("./chunks/welcome-popup-QULRJ7EL.js");o()});window.matchMedia("(pointer: fine)").matches&&document.addEventListener("mouseout",o=>{!o.relatedTarget&&o.clientY<=0&&t()}),window.setTimeout(t,6e4)}function q(t){window.dataLayer=window.dataLayer||[],window.gtag=function(){window.dataLayer.push(arguments)},window.gtag("js",new Date),window.gtag("config",t,{anonymize_ip:!0}),w(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(t)}`)}function N(){let{ga4:t,cloudflareToken:n}=y.analytics||{};if(n&&w("https://static.cloudflareinsights.com/beacon.min.js",{defer:"","data-cf-beacon":JSON.stringify({token:n})}),t){let o=v(()=>q(t));window.OmegatekCookieConsent?.getConsent?.()?.analytics&&o(),window.addEventListener("cookieConsentUpdated",d=>{d.detail?.analytics&&o()})}}function T(){j(),P(),N()}function R(){let t=navigator.connection||{};return t.saveData||/(^|-)2g$|^3g$/.test(t.effectiveType||"")||window.matchMedia("(prefers-reduced-motion: reduce)").matches?!1:window.matchMedia("(min-width: 768px)").matches}function _(){let t=document.querySelectorAll("video[data-lazy-video]");if(!t.length||!R())return;let n=()=>t.forEach(o=>{o.querySelectorAll("source[data-src]").forEach(i=>{i.src=i.dataset.src,i.removeAttribute("data-src")}),o.load(),o.play().catch(()=>{})});"requestIdleCallback"in window?window.requestIdleCallback(n,{timeout:3e3}):window.setTimeout(n,1500)}I(()=>{L(),C(),A(),S(),document.querySelectorAll(".js-cookie-settings").forEach(t=>{t.addEventListener("click",n=>{n.preventDefault(),window.OmegatekCookieConsent?.showSettings()})}),_(),T()});
