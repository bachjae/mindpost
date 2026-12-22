const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
gsap.registerPlugin(ScrollTrigger);ScrollTrigger.config({ignoreMobileResize:true});
// every "Start free" opens the app mock's onboarding in place
addEventListener('click',e=>{const a=e.target.closest('[data-start]');if(!a)return;e.preventDefault();let d=$('#onb');if(!d){d=document.createElement('dialog');d.id='onb';d.innerHTML='<button aria-label="Close"><svg viewBox="0 0 24 24" width="26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><iframe title="Mindpost onboarding"></iframe>';document.body.append(d);d.onclick=x=>{if(x.target==d||x.target.closest('button'))d.close()}}$('#onb iframe').src='app.html?on#on';d.showModal()});
const lazy=f=>new IntersectionObserver((x,o)=>{if(x[0].isIntersecting){f.src=f.dataset.src;o.disconnect()}},{rootMargin:'700px'}).observe(f);
document.fonts.ready.then(()=>ScrollTrigger.refresh());addEventListener('load',()=>ScrollTrigger.refresh());
