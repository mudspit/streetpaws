'use strict';
/* Street Paws visual layer — additive, deterministic, no new asset downloads.
   Loaded after game.js; wraps drawing functions without changing game state. */
(() => {
  const TAU2 = Math.PI * 2;
  const wave = (n) => (Math.sin(n * 127.7 + 14.3) * 43758.5453 % 1 + 1) % 1;
  const night = () => Math.max(0, Math.min(1, (skyAt(G.t).dark - .08) / .55));
  const ellipse = (x,y,rx,ry,color) => {ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU2);ctx.fill();};
  const line = (x,y,x2,y2,color,w=1) => {ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();};

  // Layer 1: drifting translucent clouds, fine stars, distant atmospheric haze.
  const oldSky = drawSky;
  drawSky = function(cam,vw,top,t,dark) {
    oldSky(cam,vw,top,t,dark);
    ctx.save();
    const dusk = Math.max(0,1-Math.abs(t-18.6)/2.3);
    const horizon = ctx.createLinearGradient(0,230,0,500);
    horizon.addColorStop(0,'rgba(255,200,137,0)');
    horizon.addColorStop(1,`rgba(254,165,126,${.11+dusk*.23})`);
    ctx.fillStyle=horizon;ctx.fillRect(0,230,vw,270);
    for(let i=0;i<16;i++){
      const spread=260, scroll=(cam*.085+G.clock*(2+i%3))%spread;
      const x=((i*spread+wave(i+16)*125-scroll)%(vw+spread)+vw+spread)%(vw+spread)-130;
      const y=45+wave(i+91)*180;
      const alpha=(1-night()*.75)*(.065+.045*wave(i+4));
      const col=`rgba(255,246,233,${alpha})`;
      ellipse(x,y,74,13,col);ellipse(x-43,y+3,38,10,col);ellipse(x+45,y+2,49,12,col);
    }
    if(dark>.2){
      for(let i=0;i<35;i++){
        const x=wave(i+560)*vw,y=top+wave(i+801)*260;
        const a=(.25+.45*wave(i+77))*Math.max(0,dark-.2)*2;
        ellipse(x,y,1.1+wave(i+200)*1.2,1.1,`rgba(255,242,207,${a})`);
      }
    }
    ctx.restore();
  };

  // Layer 2: storefront personality — hanging lights, wood accents, menus, stickers.
  const oldShop = drawShop;
  drawShop = function(s,lit){
    oldShop(s,lit);
    ctx.save();
    const w=s.x1-s.x0, glow=night();
    // Architectural vertical depth and a warm shop-light strip.
    ctx.fillStyle='rgba(38,29,53,.16)';ctx.fillRect(s.x0,139,15,361);ctx.fillRect(s.x1-15,139,15,361);
    ctx.fillStyle='rgba(255,246,211,.26)';ctx.fillRect(s.x0+17,142,4,355);
    line(s.x0+15,309,s.x1-15,309,'rgba(255,240,194,.4)',5);
    line(s.x0+18,485,s.x1-18,485,'rgba(46,29,48,.32)',6);
    for(let i=0;i<Math.floor(w/95);i++){
      const x=s.x0+46+i*95;
      // Light garland with tiny lamps.
      line(x,148,x+95,151,'rgba(47,37,63,.65)',2);
      ellipse(x,152,5,7,glow>.15?'#ffe29b':'#f7e8c3');
      if(glow>.1){const g=ctx.createRadialGradient(x,156,1,x,156,26);g.addColorStop(0,`rgba(255,219,129,${.18*glow})`);g.addColorStop(1,'rgba(255,219,129,0)');ctx.fillStyle=g;ctx.fillRect(x-26,130,52,52)}
    }
    // Printed board by the door, away from interaction areas.
    const boardX=s.door-185;
    if(boardX>s.x0+39 && !WORLD.taps.some(t=>Math.abs(t.x-boardX)<75)){
      ctx.fillStyle='#352c44';ctx.fillRect(boardX-39,339,78,105);
      ctx.fillStyle='#f4deab';ctx.fillRect(boardX-34,344,68,95);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 10px Fredoka,system-ui,sans-serif';ctx.fillStyle='#8c4d40';ctx.fillText(s.bakery?'FRESH DAILY':'TODAY’S SPECIAL',boardX,365,59);
      for(let j=0;j<3;j++){line(boardX-24,383+j*17,boardX+21,383+j*17,'#bca789',2);ellipse(boardX+24,383+j*17,2.5,2.5,'#d87962')}
    }
    // Compact door lantern.
    const lx=s.door-78;
    ctx.fillStyle='#302740';ctx.fillRect(lx-4,322,8,12);
    ctx.fillStyle=lit?'#ffe9a3':'#d0dce6';ctx.fillRect(lx-7,331,14,24);
    ctx.strokeStyle='#302740';ctx.lineWidth=3;ctx.strokeRect(lx-7,331,14,24);
    if(lit){const g=ctx.createRadialGradient(lx,345,0,lx,345,63);g.addColorStop(0,`rgba(255,208,120,${.2+.12*glow})`);g.addColorStop(1,'rgba(255,208,120,0)');ctx.fillStyle=g;ctx.fillRect(lx-63,282,126,126)}
    ctx.restore();
  };

  // Layer 3: texture on the ground; stable seeds mean no flickering.
  const oldBackdrop = drawBackdrop;
  drawBackdrop = function(cam,vw){
    oldBackdrop(cam,vw);
    ctx.save();
    const step=46,first=Math.floor(cam/step)-1,last=Math.ceil((cam+vw)/step)+1;
    for(let i=first;i<=last;i++){
      const x=i*step+wave(i+31)*21,y=521+wave(i+193)*173;
      if(x>WORLD.road.x0-70&&x<WORLD.road.x1+70)continue;
      ellipse(x,y,1.2+wave(i+88)*2.1,.7,'rgba(37,31,61,.24)');
      if(i%7===0){line(x-6,y+4,x+7,y+2,'rgba(232,216,189,.25)',1.8)}
      if(i%19===0){
        ctx.save();ctx.translate(x,y);ctx.rotate(wave(i+6)*2-1);
        ctx.fillStyle=i%2?'#e6cc9e':'#c7dfca';ctx.fillRect(-7,-4,14,8);
        line(-5,0,5,0,'rgba(81,68,74,.3)',.8);ctx.restore();
      }
    }
    // Drain grates punctuate the sidewalk with subtle readable scale.
    for(let x=Math.floor(cam/770)*770+390;x<cam+vw+120;x+=770){
      if(x+59>WORLD.road.x0-90&&x<WORLD.road.x1+90)continue;
      ctx.fillStyle='#55546b';ctx.fillRect(x,669,59,13);
      ctx.strokeStyle='#302b40';ctx.lineWidth=2;ctx.strokeRect(x,669,59,13);
      for(let j=0;j<5;j++)line(x+9+j*10,671,x+9+j*10,680,'#9394a2',2);
    }
    // Puddles receive environment-reflection bands, without distorting gameplay.
    WORLD.puddles.forEach(p=>{
      if(p.x<cam-130||p.x>cam+vw+130||p.size<.08)return;
      ctx.save();ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*p.size,p.r*.24*p.size,0,0,TAU2);ctx.clip();
      ctx.fillStyle=`rgba(255,229,176,${.09+night()*.12})`;
      ctx.fillRect(p.x-p.r,p.y-4,p.r*2,3);
      line(p.x-19*p.size,p.y+4,p.x+23*p.size,p.y+4,'rgba(219,245,255,.65)',1.8);
      ctx.restore();
    });
    ctx.restore();
  };

  // Layer 4: subtle readable player marker and motion dust, behind the pup.
  const oldPup = drawPup;
  drawPup = function(){
    ctx.save();
    const run=P.running&&P.speed>100;
    const ringAlpha=.13+Math.max(0,Math.sin(G.clock*2))*.04;
    ellipse(P.x,P.y+2,49,7,`rgba(255,215,125,${ringAlpha})`);
    if(run&&P.onGround&&!G.weather.rain){
      for(let i=0;i<3;i++){
        const phase=(G.clock*3+i/3)%1;
        const x=P.x-P.face*(35+phase*65),y=P.y-9-phase*14;
        ellipse(x,y,6*(1-phase)+2,3*(1-phase)+1,`rgba(233,217,189,${.27*(1-phase)})`);
      }
    }
    ctx.restore();oldPup();
    if(P.sniff){
      ctx.save();const a=.22+.09*Math.sin(G.clock*6);ctx.strokeStyle=`rgba(136,221,233,${a})`;ctx.lineWidth=2.5;
      for(let i=0;i<2;i++){const r=68+((G.clock*80+i*70)%140);ctx.beginPath();ctx.ellipse(P.x,P.y-48-P.z,r,r*.22,0,0,TAU2);ctx.stroke()}
      ctx.restore();
    }
  };

  // Layer 5: restrained cinematic post-lighting. Preserve all HUD readability.
  const oldRender = render;
  render = function(){
    oldRender();
    const c=ctx.canvas,w=c.width,h=c.height;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    const g=ctx.createRadialGradient(w*.48,h*.37,h*.10,w*.5,h*.46,Math.max(w,h)*.75);
    g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.68,'rgba(17,9,29,.015)');g.addColorStop(1,'rgba(17,9,29,.29)');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    if(G.weather.rain>.15){const gg=ctx.createLinearGradient(0,0,0,h);gg.addColorStop(0,'rgba(113,169,203,.045)');gg.addColorStop(1,'rgba(57,101,142,.11)');ctx.fillStyle=gg;ctx.fillRect(0,0,w,h)}
    ctx.restore();
  };
})();
