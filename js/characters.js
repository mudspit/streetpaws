'use strict';
// The two coats share frame indices. Each cell is 224×200, feet at y=197.
const cast = (() => {
  const sheets = {}, walks = {};
  const rows = {pup:['',0,4], gus:['-friends',0,5], pepper:['-friends',1,5],
                biscuit:['-yard',0,5], brutus:['-yard',1,5]};
  const coats = ['rough','well'];
  const recovery = {meal:false,water:false,rest:0,care:false};
  let portraitKey = '';
  function load() {
    const names = ['sam-poses', ...coats.flatMap(c=>[c,c+'-actions',c+'-friends',c+'-yard'])];
    return Promise.all(names.map(name=>new Promise(resolve=>{
      const img=new Image();
      img.onload=()=>{ sheets[name]=img; resolve(); };
      img.onerror=()=>resolve(); // Original PNGs remain available offline or on old browsers.
      img.src='img/'+name+'.webp';
    })));
  }
  function prepare() {
    // Reuse the articulated walking rig with the new neutral drawings.
    for(const [id,[suffix,row]] of Object.entries(rows)) {
      for(const coat of coats) {
        const sheet=sheets[coat+suffix], base=IMG[id];
        if(!sheet || !base.width) continue;
        const key=coat+'-'+id, c=document.createElement('canvas');
        c.width=base.width; c.height=base.height;
        c.getContext('2d').drawImage(sheet,0,row*200,224,200,0,0,c.width,c.height);
        IMG[key]=c;
        const src=RIGS[id];
        RIGS[key]={legs:src.legs.map(l=>({...l})),tail:{...src.tail}};
        walks[key]=true;
      }
    }
    buildRigs();
  }
  function bond(e) {
    e.fed=true;
    e.delighted=3;
  }
  function update(dt,elapsed,safe) {
    if (G.sleeping && safe && G.warmth>30) recovery.rest+=elapsed;
    const nourished=G.hp>=55 && G.hunger>=35 && G.thirst>=35 && G.warmth>=35 && G.sick<=0;
    const cared=recovery.meal && recovery.water && (recovery.rest>=15 || recovery.care);
    const struggling=G.sick>0 || Math.min(G.hp,G.hunger,G.thirst,G.warmth)<18;
    P.condition=clamp((P.condition||0)+(struggling ? -elapsed/65 :
      nourished && cared ? elapsed/32 : nourished && (recovery.meal||recovery.water) && !(P.condition>=0.5) ? elapsed/48 : 0),0,1);
    if(!P.well && P.condition>=1) {
      P.well=true; P.joy=3;
      toast('🐾 Back on your paws','Food, clean water and care have brought your coat back to life.','good');
    } else if(P.well && P.condition<0.45) {
      P.well=false; recovery.meal=recovery.water=recovery.care=false; recovery.rest=0;
    }
    for(const e of FRIENDS) {
      e.delighted=Math.max(0,(e.delighted||0)-dt);
      if(e.fed && (e.friend || e.truce>0 || e.id==='gus')) {
        e.condition=Math.min(1,(e.condition||0)+elapsed/45);
        e.well=e.condition>=1;
      }
    }
    for(const k of ['pain','joy','relief']) P[k]=Math.max(0,(P[k]||0)-dt);
    SAM.offering=Math.max(0,(SAM.offering||0)-dt);
  }
  function pupFrame(){
    const a=P.action||{}, phase=Math.min(.999,(a.t||0)/(a.dur||1));
    if(G.sleeping) return 'sleep';
    if(P.pain>0 || G.over) return 10;
    if(P.bark>0) return 20+clamp(Math.floor((.45-P.bark)*4/.45),0,3);
    if(a.drink) return [12,13,15,13,14,15,13,15,14][Math.floor(phase*9)];
    if(a.eat) return [16,17,18,17,18,19][Math.floor(phase*6)];
    if(a.play) return phase%0.5<.24 ? 9 : 1;
    if(P.pose==='jump'||a.pounce) return P.vz>0?27:24;
    if(P.running && P.speed>270) return 24+Math.floor((P.gait||0)/TAU*4)%4;
    if(P.speed>25) return 'walk';
    if(a.beg) return 7;
    if(a.dig || P.sniff) return 5;
    if(G.caught || (CATCHER.active && CATCHER.state==='chase' && near(CATCHER)<600)) return 4;
    if(RIVAL.state==='chase' && near(RIVAL)<440) return P.crouch?4:3;
    if(G.sick>0 || G.hp<25) return 10;
    if(G.thirst<28 && G.thirst<=G.hunger) return 8;
    if(G.hunger<28) return 7;
    if(G.energy<22) return 6;
    if(G.warmth<30 || G.wet>.72 || G.hp<50) return 2;
    if(P.joy>0) return 1;
    if(P.relief>0) return 11;
    if(P.crouch) return 4;
    if(G.talking) return 5;
    if(G.carry?.def.toy) return 9;
    return 0;
  }
  function dogFrame(e){
    const b=UI.bubbles.find(b=>b.target===e);
    if(b && /woof/i.test(b.el.textContent) && b.t<.9) return b.t%.45<.3?4:0;
    if(e.delighted>0 || e.truce>0) return 1;
    if(e.state==='chase'||(b && b.el.className.includes('angry'))) return 3;
    if(e.fear>.3 || (G.sleeping && near(e)<180) || (G.weather.rain>.5 && !e.friend)) return 2;
    if(e.speed>25) return 'walk';
    if((e.friend && near(e)<170) || (b && e.id==='gus') || (e.id==='gus' && G.talking && near(e)<200)) return 1;
    return 0;
  }
  function portrait(coat,frame){
    const key=coat+frame;
    if(key===portraitKey) return;
    const img=$('who').querySelector('img'), sheet=sheets[coat];
    if(!img || !sheet) return;
    portraitKey=key;
    const c=document.createElement('canvas');c.width=112;c.height=100;
    c.getContext('2d').drawImage(sheet,frame%4*224,Math.floor(frame/4)*200,224,200,0,0,112,100);
    img.src=c.toDataURL();
  }
  function draw(e,frame,x,y,opts){
    const id=e===P?'pup':e.id, coat=e.well?'well':'rough';
    if(e===P) portrait(coat,typeof frame==='number' && frame<12?frame:0);
    if(frame==='sleep') return false;
    if(frame==='walk' || (frame===0 && opts.anim && !e.condition)){
      const key=coat+'-'+id;
      if(!walks[key]) return false;
      sprite(key,x,y,opts); return true;
    }
    let [suffix,row,cols]=rows[id];
    const action=id==='pup' && frame>=12;
    if(action){suffix='-actions';frame-=12;}
    const sheet=sheets[coat+suffix];
    if(!sheet) return false;
    const airborne=action && frame>=12, moving=e.speed>25;
    let bob=airborne?opts.bob||0:moving?Math.abs(Math.sin(e.gait||0))*4:0;
    if(e===P && P.action?.play) bob=opts.bob||0;
    const s=opts.s*(id==='brutus' ? .9 : .94);
    ctx.save();ctx.translate(x,y-bob);ctx.scale(opts.flip?-s:s,s);
    if(airborne && opts.rot)ctx.rotate(opts.rot);
    if(!moving && !action)ctx.scale(1,1+.009*Math.sin(G.clock*2.8));
    if(!e.well && e.condition>.35)ctx.filter='saturate(1.18) brightness(1.08)';
    ctx.drawImage(sheet,frame%cols*224,(row+Math.floor(frame/cols))*200,224,200,-112,-197,224,200);
    ctx.restore();
    return true;
  }
  function sam(){
    const img=sheets['sam-poses'], d=near(SAM);
    if(!img) return sprite('sam',SAM.x,SAM.y,{s:1.25,flip:P.x<SAM.x});
    const frame=SAM.offering>0 ? 2 : d<360 && (G.hp<40||G.sick>0||G.hunger<22) ? 3 :
      d<240 && P.joy>0 ? 4 : UI.dlg?.name==='Old Sam' || (d<440 && !F.metSam) ? 1 : 0;
    ctx.save();ctx.translate(SAM.x,SAM.y);ctx.scale(P.x<SAM.x?-1:1,1);
    ctx.drawImage(img,frame%3*224,Math.floor(frame/3)*200,224,200,-122,-215,244,218);
    ctx.restore();
  }
  return {load,prepare,update,draw,pupFrame,dogFrame,sam,bond,recovery};
})();
