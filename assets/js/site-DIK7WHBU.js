import{a as I}from"./chunks/chunk-CFW7TUA6.js";import{a as T}from"./chunks/chunk-T3RBZMJD.js";import"./chunks/chunk-FJ2NMFLN.js";import{a as C,b as L,e as A,h as S}from"./chunks/chunk-HRKU3IUG.js";import"./chunks/chunk-Y6SLVHK3.js";(function(){let o="omegatek-theme",n=document.documentElement;function t(a){a==="dark"?n.setAttribute("data-theme","dark"):n.removeAttribute("data-theme")}function i(){let a=localStorage.getItem(o);return a||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}function c(){let s=(n.getAttribute("data-theme")==="dark"?"dark":"light")==="dark"?"light":"dark";t(s),localStorage.setItem(o,s)}t(i()),document.addEventListener("DOMContentLoaded",function(){let a=document.getElementById("theme-toggle");a&&a.addEventListener("click",c),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(d){localStorage.getItem(o)||t(d.matches?"dark":"light")});let s=document.getElementById("scrollProgressBar");if(s){let d=!1;window.addEventListener("scroll",function(){d||(d=!0,requestAnimationFrame(function(){let m=document.documentElement.scrollTop||document.body.scrollTop,g=document.documentElement.scrollHeight-document.documentElement.clientHeight,h=g>0?m/g*100:0;s.style.width=h+"%",d=!1}))},{passive:!0})}})})();(function(){"use strict";let o="omegatek_cookie_consent",t={necessary:{required:!0,name:"Necessary",description:"Essential cookies for website functionality",cookies:["session_id","csrf_token","omegatek_cookie_consent"]},analytics:{required:!1,name:"Analytics",description:"Help us understand how visitors use our website",cookies:["_ga","_gid","_gat"]},marketing:{required:!1,name:"Marketing",description:"Used to track visitors across websites for marketing",cookies:["_fbp","fr"]}};function i(){let e=a(o);return e?JSON.parse(e):null}function c(e,r,p){let u=new Date;u.setTime(u.getTime()+p*24*60*60*1e3);let l="expires="+u.toUTCString();document.cookie=e+"="+r+";"+l+";path=/;SameSite=Lax"}function a(e){let r=e+"=",p=document.cookie.split(";");for(let u=0;u<p.length;u++){let l=p[u];for(;l.charAt(0)===" ";)l=l.substring(1,l.length);if(l.indexOf(r)===0)return l.substring(r.length,l.length)}return null}function s(e){document.cookie=e+"=;expires=Thu, 01 Jan 1970 00:00:01 GMT;path=/"}function d(e){let r={necessary:!0,analytics:e.analytics||!1,marketing:e.marketing||!1,timestamp:new Date().toISOString()};return c(o,JSON.stringify(r),365),m(r),r}function m(e){e.analytics||(s("_ga"),s("_gid"),s("_gat")),e.marketing||(s("_fbp"),s("fr")),window.dispatchEvent(new CustomEvent("cookieConsentUpdated",{detail:e}))}function g(){let e=document.createElement("div");e.id="cookie-consent-banner",e.className="cookie-consent-banner",e.innerHTML=`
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
        `,document.body.appendChild(e),document.getElementById("cookie-accept-btn").addEventListener("click",M),document.getElementById("cookie-reject-btn").addEventListener("click",O),document.getElementById("cookie-settings-btn").addEventListener("click",b),setTimeout(()=>e.classList.add("show"),100)}function h(){let e=document.createElement("div");e.id="cookie-settings-modal",e.className="cookie-settings-modal",e.innerHTML=`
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
        `,document.body.appendChild(e),document.getElementById("cookie-modal-close").addEventListener("click",f),document.querySelector(".cookie-modal-backdrop").addEventListener("click",f),document.getElementById("cookie-save-settings").addEventListener("click",D),document.getElementById("cookie-accept-all-modal").addEventListener("click",q),setTimeout(()=>e.classList.add("show"),100)}function M(){d({analytics:!0,marketing:!0}),k()}function O(){d({analytics:!1,marketing:!1}),k()}function b(){let e=document.getElementById("cookie-settings-modal");e&&e.remove(),h();let r=i();r&&(document.getElementById("analytics-toggle").checked=r.analytics,document.getElementById("marketing-toggle").checked=r.marketing)}function f(){let e=document.getElementById("cookie-settings-modal");e&&(e.classList.remove("show"),setTimeout(()=>e.remove(),300))}function D(){let e={analytics:document.getElementById("analytics-toggle").checked,marketing:document.getElementById("marketing-toggle").checked};d(e),f(),k()}function q(){d({analytics:!0,marketing:!0}),f(),k()}function k(){let e=document.getElementById("cookie-consent-banner");e&&(e.classList.remove("show"),setTimeout(()=>e.remove(),300))}function E(){let e=i();e?m(e):g()}window.OmegatekCookieConsent={getConsent:i,showSettings:b,resetConsent:function(){s(o),location.reload()}},document.readyState==="loading"?document.addEventListener("DOMContentLoaded",E):E()})();var y=window.__OMEGATEK__||{};function v(o){let n=!1;return(...t)=>{n||(n=!0,o(...t))}}function w(o,n={}){let t=document.createElement("script");return t.src=o,t.async=!0,Object.entries(n).forEach(([i,c])=>t.setAttribute(i,c)),document.head.appendChild(t),t}function P(o,n){let t=v(o);["scroll","pointermove","pointerdown","keydown","touchstart"].forEach(c=>window.addEventListener(c,t,{once:!0,passive:!0})),window.setTimeout(t,n)}function j(){y.chatwayId&&P(()=>{w(`https://cdn.chatway.app/widget.js?id=${encodeURIComponent(y.chatwayId)}`,{id:"chatway"})},8e3)}function N(){if(document.body.dataset.page==="404")return;let o=v(async()=>{let{openWelcomePopup:t}=await import("./chunks/welcome-popup-QULRJ7EL.js");t()});window.matchMedia("(pointer: fine)").matches&&document.addEventListener("mouseout",t=>{!t.relatedTarget&&t.clientY<=0&&o()}),window.setTimeout(o,6e4)}function R(o){window.dataLayer=window.dataLayer||[],window.gtag=function(){window.dataLayer.push(arguments)},window.gtag("js",new Date),window.gtag("config",o,{anonymize_ip:!0}),w(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(o)}`)}function Y(){let{ga4:o,cloudflareToken:n}=y.analytics||{};if(n&&w("https://static.cloudflareinsights.com/beacon.min.js",{defer:"","data-cf-beacon":JSON.stringify({token:n})}),o){let t=v(()=>R(o));window.OmegatekCookieConsent?.getConsent?.()?.analytics&&t(),window.addEventListener("cookieConsentUpdated",c=>{c.detail?.analytics&&t()})}}function _(){j(),N(),Y()}function z(){let o=navigator.connection||{};return o.saveData||/(^|-)2g$|^3g$/.test(o.effectiveType||"")||window.matchMedia("(prefers-reduced-motion: reduce)").matches?!1:window.matchMedia("(min-width: 768px)").matches}function B(){let o=document.querySelectorAll("video[data-lazy-video]");if(!o.length||!z())return;let n=()=>o.forEach(t=>{t.querySelectorAll("source[data-src]").forEach(i=>{i.src=i.dataset.src,i.removeAttribute("data-src")}),t.load(),t.play().catch(()=>{})});"requestIdleCallback"in window?window.requestIdleCallback(n,{timeout:3e3}):window.setTimeout(n,1500)}function x(){let o=Array.from(document.querySelectorAll(".nav-dd"));if(!o.length)return;let n=t=>{t.classList.remove("open"),t.querySelector(".nav-dd-toggle")?.setAttribute("aria-expanded","false")};o.forEach(t=>{let i=t.querySelector(".nav-dd-toggle");i?.addEventListener("click",c=>{c.stopPropagation();let a=!t.classList.contains("open");o.forEach(n),t.classList.toggle("open",a),i.setAttribute("aria-expanded",String(a))}),t.addEventListener("keydown",c=>{c.key==="Escape"&&(n(t),t.querySelector("a")?.focus())})}),document.addEventListener("click",t=>{o.forEach(i=>{i.contains(t.target)||n(i)})})}L(()=>{A(),x(),C(),S(),T(),document.querySelectorAll(".js-cookie-settings").forEach(o=>{o.addEventListener("click",n=>{n.preventDefault(),window.OmegatekCookieConsent?.showSettings()})}),I(),B(),_()});
