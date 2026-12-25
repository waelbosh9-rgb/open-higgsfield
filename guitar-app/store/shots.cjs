// Makes the store pictures: node store/shots.cjs <folder from build.mjs> <picture folder>
const {chromium}=require('playwright'),path=require('path');const [,,site,out]=process.argv,D=path.resolve(out)+'/';require('fs').mkdirSync(D,{recursive:true});// Google Play, iPhone 6.9 inch and iPad 13 inch, as the stores ask for them.
const SIZES={phone:[360,640,3],iphone:[440,956,3],ipad:[1032,1376,2]};
const one=async(lang,kind)=>{const [width,height,scale]=SIZES[kind];const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),U='file://'+path.resolve(site)+'/index.html';
const c=await b.newContext({viewport:{width,height},deviceScaleFactor:scale,reducedMotion:'reduce'}),p=await c.newPage();const go=async(h,o)=>{await p.goto(U);await p.evaluate(x=>localStorage.setItem('fretwise-v1',JSON.stringify(x)),{lang,chosen:true,inst:'guitar',look:'tab',...o});await p.goto('about:blank');await p.goto(U+h);await p.waitForTimeout(700)},sh=n=>p.screenshot({path:`${D}${kind}-${lang}-${n}.png`}),at=(q,y=0)=>p.evaluate(([q,y])=>{const e=document.querySelector(q);window.scrollBy(0,e.getBoundingClientRect().top-112-y)},[q,y]);
await go('#start',{});await sh('1-start');
await go('#jazz',{rank:{guitar:4},jz:{room:'lick',at:{lick:12},st:1,key:'C',form:'ii',seed:1}});await at('#lc .looks');await sh('2-lick');
await go('#jazz',{look:'box',rank:{guitar:4},jz:{room:'track',at:{},st:0,key:'C',form:'jblues',tab:'band',seed:1}});await p.evaluate(()=>document.querySelector('#lc .deck .play').click());await p.waitForTimeout(4500);await at('#tw .looks');await p.waitForTimeout(300);await sh('3-backing-track');
await go('#lib',{inst:'oud',rank:{oud:4}});await sh('4-oud');
await go('#jazz',{inst:'piano',rank:{piano:4},jz:{room:'lick',at:{lick:12},st:1,key:'C',form:'ii',seed:1}});await at('#lc .score');await sh('5-piano');
await go('#jazz',{rank:{guitar:4}});await sh('6-jazz-studio');
if(lang=='en'&&kind=='phone'){const q=await(await b.newContext({viewport:{width:1024,height:500}})).newPage();await q.goto(U);const img='img/hero.webp';await q.evaluate(img=>{document.body.innerHTML=`<div style="position:fixed;inset:0;background:linear-gradient(90deg,#0f2833 30%,#0f283300 75%),url(${img}) right center/cover;display:flex;flex-direction:column;justify-content:center;padding:0 60px"><div style="font:400 84px Limelight;color:#f3b34f;line-height:1.1">${document.title}</div><div style="font:600 30px/1.35 Archivo;color:#f7eddb;margin-top:18px;max-width:440px">Guitar, bass, piano and oud, one small step at a time</div></div>`},img);await q.waitForTimeout(700);await q.screenshot({path:D+'feature-1024x500.png'})}
await b.close()};
(async()=>{for(const kind in SIZES)await Promise.all(['en','fr','ar'].map(l=>one(l,kind)))})().catch(e=>{console.error(e.message);process.exit(1)});
