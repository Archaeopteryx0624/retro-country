'use strict';
/* RETRO COUNTRY: vehicles. Traffic, driving, collisions, damage, fuel, garage, car art, road rules.
   Load before the main game script. */
const statics=[];                                   // every stationary car: yours, and any you abandoned
const ptsCache={};
function carPts(t){                          // collision points around a vehicle of type t
  if(ptsCache[t])return ptsCache[t];
  const hl=VT[t].len/2-.5,hw=VT[t].wid/2-.5,n=Math.max(3,Math.ceil(hl*2/8)+1),out=[];
  for(let i=0;i<n;i++){const x=-hl+2*hl*i/(n-1);out.push([x,-hw],[x,hw])}
  out.push([-hl,0],[hl,0],[hl,-hw/2],[hl,hw/2],[-hl,-hw/2],[-hl,hw/2]);
  return ptsCache[t]=out;
}
const sinks=[];let sinkT=0,wade=0;
const WADE=64;                                // pixels of shallows a car can cross before it goes under
const splash=(x,y)=>{for(let i=0;i<16;i++)puff(x+(Math.random()-.5)*26,y+(Math.random()-.5)*18,(Math.random()-.5)*1.6,(Math.random()-.5)*1.6,.7,i%2?'#dff3ff':'#6fc3f0',3)};
function sinkPlayerCar(){
  insurancePayout();
  sinks.push({x:player.x,y:player.y,a:player.a,t:player.ct,col:player.cc,age:0});splash(player.x,player.y);
  mode='foot';player.v=0;player.down=0;player.vx=player.vy=0;player.swim=true;sinkT=12;
  const able=fitLv>=SWIM_FIT&&needs.energy>SWIM_ENERGY;
  if(Math.random()<(able?.1:.5)){damage(999);wastedLabel='DROWNED';flash('TRAPPED IN THE CAR')}
  else flash('YOUR CAR IS SINKING. SWIM!');
}
function sinkCop(c){
  const i=cops.indexOf(c);if(i<0)return;
  cops.splice(i,1);sinks.push({x:c.x,y:c.y,a:c.a,t:'sedan',col:'#1e3a8a',age:0});splash(c.x,c.y);addNews('POLICE CAR PLUNGES INTO THE WATER');
}
function sinkTick(dt){
  sinkT-=dt;
  for(let i=sinks.length-1;i>=0;i--){const q=sinks[i];q.age+=dt;if(Math.random()<dt*9)puff(q.x+(Math.random()-.5)*20,q.y+(Math.random()-.5)*12,0,-.2,.5,'#dff3ff',2);if(q.age>2.5)sinks.splice(i,1)}
  if(mode==='car'&&!player.air&&player.ct!=='train'&&VCLS[player.ct]!=='w'&&sunkTile(player.x,player.y)){
    wade+=Math.abs(player.v)*dt*60;player.v*=Math.pow(.97,dt*60);
    if(wade>WADE){wade=0;sinkPlayerCar()}
  }else wade=0;
}
function drawSinks(camX,camY){
  for(const q of sinks){const k=1-q.age/2.5;ctx.save();ctx.globalAlpha=k;ctx.translate(q.x-camX,q.y-camY);ctx.scale(.6+.4*k,.6+.4*k);drawVehicle(0,0,q.a,q.t,q.col,false,false,0);ctx.restore()}
}
function hitCar(x,y,a,t){                    // footprint rotates with the car; boats need water, planes can leave the ground
  if(a===undefined)a=player.a;
  const c=Math.cos(a),s=Math.sin(a),tt=t||player.ct,cls=VCLS[tt]||0;
  if(cls==='a'&&!t&&player.air)return false;
  for(const[lx,ly]of carPts(tt)){
    const px=x+lx*c-ly*s,py=y+lx*s+ly*c;
    if(cls==='w'){const tx=Math.floor(px/TILE),ty=Math.floor(py/TILE);if(!inW(tx,ty)||!isWater(tx,ty))return true}
    else if(solidAtPx(px,py)&&!(!t&&sunkTile(px,py)))return true;   // you can drive into water
  }
  return false;
}


/* ================= on foot ================= */
function parkedBlocks(x,y){                    // every stationary car is solid for people
  for(const c of statics){
    const dx=x-c.x,dy=y-c.y;
    if(dx>30||dx<-30||dy>30||dy<-30)continue;
    const co=Math.cos(c.a),si=Math.sin(c.a),d=VT[c.t];
    if(Math.abs(dx*co+dy*si)<d.len/2+PED_R&&Math.abs(-dx*si+dy*co)<d.wid/2+PED_R)return true;
  }
  return false;
}
function boxDist(x,y,c){                        // distance from a point to a car's edge
  const d=VT[c.t],dx=x-c.x,dy=y-c.y,co=Math.cos(c.a),si=Math.sin(c.a);
  const lx=Math.abs(dx*co+dy*si)-d.len/2,ly=Math.abs(-dx*si+dy*co)-d.wid/2;
  return Math.hypot(Math.max(lx,0),Math.max(ly,0));
}
function sideSpots(c){                          // where someone can stand beside a car: left, right, behind, front
  const d=VT[c.t],sa=Math.sin(c.a),ca=Math.cos(c.a),sd=d.wid/2+9,e=d.len/2+9;
  return[[c.x+sa*sd,c.y-ca*sd],[c.x-sa*sd,c.y+ca*sd],[c.x-ca*e,c.y-sa*e],[c.x+ca*e,c.y+sa*e]];
}
function capStatics(){while(statics.length>28){const i=statics.findIndex(c=>c!==parked);if(i<0)break;statics.splice(i,1)}}
function reachStatic(){                          // a stationary car you're standing next to (yours wins ties)
  let best=null,bd=14;
  for(const c of statics){if(c.wreck)continue;const d=boxDist(player.x,player.y,c)-(c===parked?4:0);if(d<bd){bd=d;best=c}}
  return best;
}
function enterStatic(c){
  statics.splice(statics.indexOf(c),1);
  if(c.fid!==undefined)parkTaken.set(c.fid,Date.now());
  player.x=c.x;player.y=c.y;player.a=c.a;player.v=0;player.ct=c.t;player.cc=c.col;player.cid=c.id;player.chp=c.hp===undefined?carMax(c.t):c.hp;player.fuel=c.fuel===undefined?50+Math.random()*50:c.fuel;player.hot=c.hot!==false;lowFuelWarn=false;
  if(c===parked)parked=null;
  mode='car';
}
function jackTarget(){                           // a moving or stopped civilian car, boat or train within reach
  let best=null,bd=14;
  for(const v of traffic){const d=boxDist(player.x,player.y,v);if(d<bd){bd=d;best=v}}
  for(const v of BOATS){const d=boxDist(player.x,player.y,v);if(d<bd){bd=d;best=v}}
  for(const v of TRAINS){const d=boxDist(player.x,player.y,v);if(d<bd){bd=d;best=v}}
  return best;
}
const jackLim=v=>v.kind==='train'?.6:v.kind==='boat'?1.6:.7;
function carjack(v){
  traffic.splice(traffic.indexOf(v),1);
  const id=++carSeq,spots=sideSpots(v),pos=spots.find(([x,y])=>pedOK(x,y))||spots[0];
  peds.push({x:pos[0],y:pos[1],a:Math.atan2(pos[1]-v.y,pos[0]-v.x),sp:.3+Math.random()*.3,ph:0,turn:1,down:0,vx:0,vy:0,fleeing:false,
    shirt:SHIRTS[(Math.random()*SHIRTS.length)|0],skin:SKINS[(Math.random()*SKINS.length)|0],hair:HAIRS[(Math.random()*HAIRS.length)|0],
    jack:{id,t:v.t,col:v.col,brave:Math.random()<.5,age:0}});     // brave ones come back for it, the rest run
  player.x=v.x;player.y=v.y;player.a=v.a;player.v=0;player.ct=v.t;player.cc=v.col;player.cid=id;player.chp=v.hp===undefined?carMax(v.t):Math.max(15,Math.round(carMax(v.t)*v.hp/5));player.fuel=30+Math.random()*60;player.hot=true;lowFuelWarn=false;
  parked=null;mode='car';                                         // your old car stays where it was, abandoned
  wanted=Math.max(wanted,1);wantedT=Math.max(wantedT,14);
  flash('CARJACKED!');
}
function exitVehicle(){
  if(player.air){flash('CANNOT EXIT IN THE AIR');return}
  if(Math.abs(player.v)>.8){flash('SLOW DOWN TO EXIT');return}
  const me={x:player.x,y:player.y,a:player.a,t:player.ct,col:player.cc,id:player.cid,hp:player.chp,fuel:player.fuel,hot:player.hot};
  for(const[x,y]of sideSpots(me)){
    if(footOK(x,y)){
      if(player.ct==='train')exitTrain();else{parked=me;statics.push(me);capStatics()}
      player.x=x;player.y=y;player.v=0;player.down=0;player.vx=player.vy=0;
      mode='foot';return;
    }
  }
  if(['boat','speedboat','ferry'].includes(player.ct))dive(me);else if(sunkTile(player.x,player.y))sinkPlayerCar();else flash('NO ROOM TO EXIT');
}
function findCar(id){                            // where is the car that belongs to this driver now?
  if(mode==='car'&&player.cid===id)return{x:player.x,y:player.y,a:player.a,t:player.ct,inUse:true};
  for(const c of statics)if(c.id===id)return{x:c.x,y:c.y,a:c.a,t:c.t,col:c.col,inUse:false,ref:c};
  return null;
}
function reclaimCar(p,car){                      // the victim takes the car back and drives off
  const J=p.jack;
  if(car.inUse){                                 // ...pulling you out of the seat
    const spots=sideSpots(car),pos=spots.find(([x,y])=>footOK(x,y))||spots[0];
    const dx=pos[0]-car.x,dy=pos[1]-car.y,d=Math.hypot(dx,dy)||1;
    player.x=pos[0];player.y=pos[1];player.v=0;player.vx=dx/d*2.2;player.vy=dy/d*2.2;player.down=1.4;
    mode='foot';flash('CAR TAKEN BACK!');
  }else{
    statics.splice(statics.indexOf(car.ref),1);
    if(car.ref===parked)parked=null;
  }
  traffic.push({x:car.x,y:car.y,d:cardinal(car.a),a:car.a,v:0,t:J.t,col:J.col,tile:'',decided:false,wait:0,free:0,braking:false,escape:2.5});
}
function carHitsPed(p){
  if(mode==='car'&&player.air)return false;                       // ped circle vs the car's rotated box
  const d=VT[player.ct],dx=p.x-player.x,dy=p.y-player.y,c=Math.cos(player.a),s=Math.sin(player.a);
  const lx=dx*c+dy*s,ly=-dx*s+dy*c;
  return Math.abs(lx)<d.len/2+PED_R&&Math.abs(ly)<d.wid/2+PED_R;
}

/* ================= traffic: different vehicle types ================= */
const VT={
  sedan: {len:20,wid:12,max:1.25,w:5},
  taxi:  {len:20,wid:12,max:2.40,w:4},     // fast, and they use nitro
  sports:{len:20,wid:11,max:1.90,w:2},
  van:   {len:25,wid:13,max:1.00,w:3},
  truck: {len:32,wid:13,max:0.90,w:2},
  bus:   {len:40,wid:14,max:0.80,w:1},
  moto:  {len:14,wid:6,max:1.80,w:2}, pickup:{len:26,wid:13,max:1.10,w:2}, jeep:{len:22,wid:13,max:1.35,w:2},
  limo:  {len:36,wid:12,max:1.10,w:1}, tractor:{len:22,wid:15,max:0.50,w:1},
  roadster:{len:21,wid:11,max:1.9,w:1}, muscle:{len:23,wid:12,max:1.8,w:1}, suv:{len:24,wid:13,max:1.3,w:2}, exodus:{len:25,wid:12,max:2.4,w:0},
  trailer:{len:52,wid:14,max:0.75,w:0}, caterpillar:{len:28,wid:18,max:0.40,w:0}, crane:{len:38,wid:16,max:0.45,w:0}
};
const VT_LIST=[];for(const k in VT)for(let i=0;i<VT[k].w;i++)VT_LIST.push(k);
VT.boat={len:26,wid:11,max:1.6,w:0};VT.speedboat={len:22,wid:9,max:2.8,w:0};VT.ferry={len:46,wid:16,max:1,w:0};VT.plane={len:34,wid:30,max:4,w:0};VT.heli={len:30,wid:22,max:3,w:0};VT.train={len:352,wid:42,max:2.4,w:0};
const VCLS={boat:'w',speedboat:'w',ferry:'w',plane:'a',heli:'a',train:'r'};
const BODY_COLS=['#2e7dd1','#3fa34d','#d9a21b','#8e44ad','#c0392b','#d8d8d8','#4b5563','#e67e22','#1abc9c'];
const DIR=[[1,0],[0,1],[-1,0],[0,-1]];                 // E S W N
const traffic=[], TRAF_MAX=9;
function tTileOK(x,y){const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);return isRoad(tx,ty)&&!inAir(tx,ty)}
function laneCurve(v,tx,ty){
  const horiz=v.d===0||v.d===2,is=(x,y)=>isRoad(x,y)&&!inAir(x,y);let a=0,b=0;
  if(horiz){while(a<5&&is(tx,ty-a-1))a++;while(b<5&&is(tx,ty+b+1))b++}
  else{while(a<5&&is(tx-a-1,ty))a++;while(b<5&&is(tx+b+1,ty))b++}
  const span=a+b+1;if(span>6)return{};
  const c=((horiz?ty:tx)-a+span/2)*TILE,o=Math.min(24,span*8-4);
  return horiz?(v.d===0?{y:c+o}:{y:c-o}):(v.d===1?{x:c-o}:{x:c+o});
}
function laneTarget(v){
  {const tx0=Math.floor(v.x/TILE),ty0=Math.floor(v.y/TILE);if(WC&&inW(tx0,ty0)&&WC[ty0*WTX+tx0])return laneCurve(v,tx0,ty0)}                                // keep right: avenues use lanes 24px off the centre line, 2-tile roads ROADCFG.narrowLane px
  const tx=Math.floor(v.x/TILE),ty=Math.floor(v.y/TILE);
  if(v.d===0||v.d===2){
    const by=Math.floor(ty/9);if(ty-by*9>2)return{};
    let c=0;for(let r=0;r<3;r++)c=Math.max(c,WH[(by*9+r)*WTX+tx]||0);
    if(!c)return{};
    const cy=(by*9+(c===3?1.5:1))*TILE,o=c===3?24:ROADCFG.narrowLane;
    return v.d===0?{y:cy+o}:{y:cy-o};
  }
  const bx=Math.floor(tx/9);if(tx-bx*9>2)return{};
  let c=0;for(let r=0;r<3;r++)c=Math.max(c,WV[ty*WTX+bx*9+r]||0);
  if(!c)return{};
  const cx=(bx*9+(c===3?1.5:1))*TILE,o=c===3?24:ROADCFG.narrowLane;
  return v.d===1?{x:cx-o}:{x:cx+o};
}
function tNear(x,y){                                   // on the road, or at most a tile off it (cars shift lane where road width changes)
  if(tTileOK(x,y))return true;
  const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(isRoad(tx+dx,ty+dy)&&!inAir(tx+dx,ty+dy))return true;
  return false;
}
function spawnTraffic(){
  for(let i=0;i<50;i++){
    const a=Math.random()*6.283,r=(9+Math.random()*7)*TILE;
    const x=player.x+Math.cos(a)*r,y=player.y+Math.sin(a)*r;
    if(!tTileOK(x,y))continue;
    const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE),cx=tx*TILE+16,cy=ty*TILE+16;
    const ds=[0,1,2,3].filter(d=>tTileOK(cx+DIR[d][0]*TILE,cy+DIR[d][1]*TILE));
    if(!ds.length)continue;
    const d=ds[(Math.random()*ds.length)|0];
    const v={x:cx,y:cy,d,a:d*Math.PI/2,v:0,t:VT_LIST[(Math.random()*VT_LIST.length)|0],
      col:BODY_COLS[(Math.random()*BODY_COLS.length)|0],tile:'',decided:false,wait:0,free:0,braking:false};
    const L=laneTarget(v);if(L.x!==undefined)v.x=L.x;if(L.y!==undefined)v.y=L.y;
    if(v.t==='taxi')v.col='#f2c230';if(v.t==='bus')v.col=['#e8b020','#2e7dd1','#c0392b'][(Math.random()*3)|0];
    let clash=false;
    for(const o of traffic)if(Math.hypot(o.x-v.x,o.y-v.y)<50)clash=true;
    for(const o of cops)if(Math.hypot(o.x-v.x,o.y-v.y)<40)clash=true;
    if(clash)continue;
    traffic.push(v);return;
  }
}
function circlesOf(x,y,a,len,wid){                      // a car = a row of circles
  const r=wid/2+1,half=len/2-r,n=Math.max(2,Math.ceil(len/(r*1.6))),out=[];
  const c=Math.cos(a),s=Math.sin(a);
  for(let i=0;i<n;i++){const o=-half+2*half*i/(n-1);out.push([x+c*o,y+s*o,r])}
  return out;
}
function deepestOverlap(A,B){                           // returns {nx,ny,pen} pushing A away from B
  let best=null;
  for(const[ax,ay,ar]of A)for(const[bx,by,br]of B){
    const dx=ax-bx,dy=ay-by,d=Math.hypot(dx,dy),pen=ar+br-d;
    if(pen>0&&(!best||pen>best.pen))best=d?{nx:dx/d,ny:dy/d,pen}:{nx:1,ny:0,pen};
  }
  return best;
}
function boxHitsPed(bx,by,ba,hl,hw,p){
  const dx=p.x-bx,dy=p.y-by,c=Math.cos(ba),s=Math.sin(ba);
  return Math.abs(dx*c+dy*s)<hl+PED_R&&Math.abs(-dx*s+dy*c)<hw+PED_R;
}
/* ---- civilian cars take several hard knocks; the driver gets out to have words ---- */
const TOUGH={roadster:10,muscle:14,suv:16,exodus:28,moto:4,sedan:12,taxi:12,sports:10,van:16,jeep:18,pickup:16,limo:16,truck:24,bus:30,tractor:28};
function hitNpcCar(v,closing){
  if(closing<=.8||gameMin<(v.cool||0))return false;
  v.cool=gameMin+1;v.dmg=(v.dmg||0)+closing*3;
  if(v.dmg>(TOUGH[v.t]||12))return true;
  if(!v.angry&&!v.transit){
    v.angry=true;v.hold=true;
    const at=sideSpots(v).find(([x,y])=>pedOK(x,y));
    if(at)peds.push({x:at[0],y:at[1],hx:at[0],hy:at[1],a:0,sp:.7,ph:0,turn:1,down:0,vx:0,vy:0,angry:{v,t:15,hit:1},shirt:SHIRTS[Math.random()*SHIRTS.length|0],skin:SKINS[0],hair:HAIRS[0]});
    else v.hold=false;
    flash('HEY! LOOK WHAT YOU DID!');
  }
  return false;
}
function updateAngry(p,dt){
  const a=p.angry;a.t-=dt;a.hit-=dt;
  const back=a.t<=0||wastedT>0||Math.hypot(player.x-p.x,player.y-p.y)>320;
  const T=back?a.v:player,dx=T.x-p.x,dy=T.y-p.y,d=Math.hypot(dx,dy)||1;
  p.a=Math.atan2(dy,dx);
  if(back&&d<26){a.v.hold=false;a.v.angry=false;const i=peds.indexOf(p);if(i>=0)peds.splice(i,1);return}
  if(d>(back?20:14)){const k=50*dt;if(pedMove(p,dx/d*k,dy/d*k))p.ph+=k*.5;else if(back)a.v.hold=false}
  else if(!back&&mode==='foot'&&a.hit<=0){a.hit=1.4;damage(5);flash('THE DRIVER SWINGS AT YOU')}
}
function updateTraffic(dt){
  const f=dt*60;
  for(let t=0;t<2&&traffic.length<TRAF_MAX;t++)spawnTraffic();
  for(let i=traffic.length-1;i>=0;i--){
    const v=traffic[i],sp=VT[v.t];
    if(Math.hypot(v.x-player.x,v.y-player.y)>22*TILE){traffic.splice(i,1);continue}
    if(v.hold){v.v=0;v.braking=false;continue}                       // waiting for its owner to come out of the house
    if(v.transit){updateTransit(v,dt);trafficRunOver(v,VT.bus);continue}   // public bus on its line
    const dx=DIR[v.d][0],dy=DIR[v.d][1];
    if(v.escape>0){                                    // owner just got his car back: floor it, ignore the road for a moment
      v.escape-=dt;v.v+=(sp.max-v.v)*.05*f;v.braking=false;
      const nx=v.x+dx*v.v*f,ny=v.y+dy*v.v*f;
      if(!solidAtPx(nx+dx*sp.len/2,ny+dy*sp.len/2)){v.x=nx;v.y=ny}else v.v=0;
      let da=v.d*Math.PI/2-v.a;while(da>Math.PI)da-=6.283;while(da<-Math.PI)da+=6.283;
      v.a+=da*.2*f;
      trafficRunOver(v,sp);continue;
    }
    if(!tNear(v.x,v.y)){traffic.splice(i,1);continue}        // ended up off the road: gone
    // brake for anything in the lane ahead (cars, cops, the player, people)
    let block=false,pkBlock=false;
    const reach=36+v.v*8;                                // fast cars look further down the road
    if(v.free>0)v.free-=dt;
    else{
      const look=(ox,oy,reach,lat)=>{
        const rx=(ox-v.x)*dx+(oy-v.y)*dy,ry=-(ox-v.x)*dy+(oy-v.y)*dx;
        return rx>0&&rx<sp.len/2+reach&&Math.abs(ry)<sp.wid/2+lat;
      };
      for(const o of traffic)if(o!==v&&look(o.x,o.y,reach,9)){block=true;break}
      if(!block)for(const o of cops)if(look(o.x,o.y,reach,9)){block=true;break}
      if(!block&&look(player.x,player.y,reach,9))block=true;
      if(!block)for(const o of statics)if(look(o.x,o.y,reach,9)){block=true;pkBlock=true;break}
      if(!block)for(const p of peds)if(!p.down&&look(p.x,p.y,reach-6,6)){block=true;break}
    }
    v.braking=block;
    if(v.t==='taxi'){                                  // taxis hit the nitro when the road ahead is clear
      if(v.nos>0)v.nos-=dt;
      else{
        v.nosCD=(v.nosCD===undefined?2+Math.random()*5:v.nosCD)-dt;
        if(v.nosCD<=0&&!block&&v.v>1.8){v.nos=1.4;v.nosCD=6+Math.random()*8}
      }
    }
    const boost=v.nos>0&&!block;
    const red=redAhead(v,dx,dy);
    v.v+=((block||red?0:sp.max*(boost?1.65:1))-v.v)*(block||red?.14:(boost?.08:.03))*f;
    if(boost&&Math.random()<.7){
      const c=Math.cos(v.a),sn=Math.sin(v.a),L=sp.len/2;
      puff(v.x-c*L,v.y-sn*L,-c*.8+(Math.random()-.5)*.3,-sn*.8+(Math.random()-.5)*.3,.3,Math.random()<.5?'#7ad7ff':'#ff9a1f',3);
    }
    if(block&&v.v<.05){v.wait+=dt;if(v.wait>3){if(pkBlock)v.d=(v.d+2)%4;else v.free=2;v.wait=0}}else v.wait=0;
    v.x+=dx*v.v*f;v.y+=dy*v.v*f;
    // ease into the lane
    const L=laneTarget(v);
    if(L.x!==undefined)v.x+=(L.x-v.x)*.15*f;
    if(L.y!==undefined)v.y+=(L.y-v.y)*.15*f;
    // at tile centres: turn at intersections, turn around at dead ends
    const tx=Math.floor(v.x/TILE),ty=Math.floor(v.y/TILE),key=tx+','+ty;
    if(key!==v.tile){v.tile=key;v.decided=false}
    const off=(v.x-(tx*TILE+16))*dx+(v.y-(ty*TILE+16))*dy;
    if(!v.decided&&off>=0){
      v.decided=true;
      {const ddx=DIR[v.d][0],ddy=DIR[v.d][1];v.hx=v.hx===undefined?ddx:v.hx*.85+ddx*.15;v.hy=v.hy===undefined?ddy:v.hy*.85+ddy*.15}
      const cx=tx*TILE+16,cy=ty*TILE+16,ok=d=>tTileOK(cx+DIR[d][0]*TILE,cy+DIR[d][1]*TILE);
      const aheadOK=ok(v.d),inter=mod(tx,9)<3&&mod(ty,9)<3;
      if(!aheadOK||(inter&&Math.random()<.14)){
        let opts=[0,1,2,3].filter(d=>d!==(v.d+2)%4&&ok(d));
        if(!opts.length)opts=[(v.d+2)%4];
        if(WC&&WC[ty*WTX+tx]&&opts.length>1){let best=-9,bo=[];for(const d of opts){const sc=DIR[d][0]*v.hx+DIR[d][1]*v.hy;if(sc>best+1e-6){best=sc;bo=[d]}else if(Math.abs(sc-best)<1e-6)bo.push(d)}opts=bo}
        v.d=opts[(Math.random()*opts.length)|0];
      }
    }
    let da=v.d*Math.PI/2-v.a;while(da>Math.PI)da-=6.283;while(da<-Math.PI)da+=6.283;
    v.a+=da*.2*f;
    trafficRunOver(v,sp);
  }
}
function trafficRunOver(v,sp){                          // run people over (no wanted level for civilians)
  if(v.v>.4)for(const p of peds){
    if(!p.down&&boxHitsPed(v.x,v.y,v.a,sp.len/2,sp.wid/2,p)){
      const nd=Math.atan2(p.y-v.y,p.x-v.x);
      if(v.v>1.5){killPed(p,nd,v.v,false);continue}                          // fast traffic kills
      p.down=2.4;p.vx=Math.cos(nd)*(1.2+v.v*1.2);p.vy=Math.sin(nd)*(1.2+v.v*1.2);p.a=nd;
    }
  }
}
function drawVehicle(x,y,a,t,col,braking,nos,alt){
  if(DRAWX[t])return DRAWX[t](x,y,a,t,col,braking,nos,alt||0);
  if(VOK&&vsVeh(x,y,a,t,col,braking,nos))return;
  const sp=VT[t],L=sp.len/2,W2=sp.wid/2;
  ctx.save();ctx.translate(Math.round(x*Z)/Z,Math.round(y*Z)/Z);ctx.rotate(a);
  ctx.fillStyle='rgba(0,0,0,0.45)';ctx.fillRect(-L,-W2+3,sp.len,sp.wid);
  ctx.fillStyle=col;ctx.fillRect(-L,-W2,sp.len,sp.wid);
  if(t==='sedan'||t==='taxi'){
    ctx.fillStyle='rgba(0,0,0,.3)';ctx.fillRect(-5,-W2+2,10,sp.wid-4);
    ctx.fillStyle='#20242c';ctx.fillRect(3,-W2+3,3,sp.wid-6);ctx.fillRect(-7,-W2+3,2,sp.wid-6);
    if(t==='taxi'){ctx.fillStyle='#fff';ctx.fillRect(-1,-2,3,4);               // roof light
      ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(L-9,-1,9,2);                   // racing stripe
      ctx.fillStyle='#5aa9ff';ctx.fillRect(-L+1,-2,2,4)}                          // nitro tank
  }else if(t==='sports'){
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(-L,-1,sp.len,2);
    ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(-3,-3,7,6);
    ctx.fillStyle='#20242c';ctx.fillRect(4,-3,2,6);
    ctx.fillStyle='#14161c';ctx.fillRect(-L,-W2,2,sp.wid);                    // spoiler
  }else if(t==='van'){
    ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(-L+2,-W2+2,sp.len-9,sp.wid-4);
    ctx.fillStyle='#20242c';ctx.fillRect(L-6,-W2+2,3,sp.wid-4);
  }else if(t==='truck'){
    ctx.fillStyle='#d8d4c8';ctx.fillRect(-L,-W2,sp.len-12,sp.wid);             // cargo box
    ctx.fillStyle='#a8a498';ctx.fillRect(-L,-W2,sp.len-12,1);ctx.fillRect(-L,W2-1,sp.len-12,1);
    ctx.fillStyle='#20242c';ctx.fillRect(L-6,-W2+2,3,sp.wid-4);
  }else if(t==='bus'){
    ctx.fillStyle='rgba(255,255,255,.28)';ctx.fillRect(-L+3,-W2+2,sp.len-10,sp.wid-4);
    ctx.fillStyle='#20242c';ctx.fillRect(L-4,-W2+2,3,sp.wid-4);
  }
  ctx.fillStyle='#0c0e12';                                                    // wheels
  const wx=[-L+4,L-7];if(sp.len>28)wx.push(-2);
  for(const w of wx){ctx.fillRect(w,-W2-1,4,2);ctx.fillRect(w,W2-1,4,2)}
  if(nos){                                                                    // nitro flames
    const fl=4+((Date.now()/45|0)%3)*2;
    for(const oy of[-W2+2,W2-4]){
      ctx.fillStyle='#ff9a1f';ctx.fillRect(-L-fl,oy,fl,2);
      ctx.fillStyle='#bfeaff';ctx.fillRect(-L-fl+3,oy,Math.max(1,fl-3),1);
    }
  }
  ctx.fillStyle='#ffe9a0';ctx.fillRect(L-1,-W2+1,1,2);ctx.fillRect(L-1,W2-3,1,2);   // headlights
  ctx.fillStyle=braking?'#ff5040':'#9a2018';
  ctx.fillRect(-L,-W2+1,1+(braking?1:0),2);ctx.fillRect(-L,W2-3,1+(braking?1:0),2);
  ctx.restore();
}
function drawCar(x,y,a,body,roof,light){
  if(VOK&&vSpr(light?'police':vNear(VPOOL.car,body),x,y,a,VT.sedan.len+2,false,false)){
    if(light){const f=(Date.now()/120|0)%2;ctx.save();ctx.translate(Math.round(x*Z)/Z,Math.round(y*Z)/Z);ctx.rotate(a);
      ctx.globalAlpha=.85;ctx.fillStyle=f?'#ff3b30':'#3b82f6';ctx.fillRect(-3,-4,3,3);ctx.fillStyle=f?'#3b82f6':'#ff3b30';ctx.fillRect(-3,1,3,3);ctx.restore()}
    return}
  ctx.save();ctx.translate(Math.round(x*Z)/Z,Math.round(y*Z)/Z);ctx.rotate(a);
  ctx.fillStyle='rgba(0,0,0,0.45)';ctx.fillRect(-10,-6+3,20,12);      // shadow
  ctx.fillStyle=body;ctx.fillRect(-10,-6,20,12);
  ctx.fillStyle=roof;ctx.fillRect(-5,-4,10,8);                        // cabin
  ctx.fillStyle='#20242c';ctx.fillRect(3,-3,3,6);                     // windshield
  ctx.fillStyle='#0c0e12';ctx.fillRect(-10,-7,4,2);ctx.fillRect(-10,5,4,2);
  ctx.fillRect(6,-7,4,2);ctx.fillRect(6,5,4,2);                       // wheels
  if(light){const f=(Date.now()/120|0)%2;                            // cop light bar
    ctx.fillStyle=f?'#ff3b30':'#3b82f6';ctx.fillRect(-2,-5,4,3);}
  ctx.restore();
}


function trafficCollisions(){
  const pc=(mode==='car'&&player.air)?[]:(mode==='car'?circlesOf(player.x,player.y,player.a,VT[player.ct].len,VT[player.ct].wid):[[player.x,player.y,4]]);
  const stc=statics.map(c=>({c,ci:circlesOf(c.x,c.y,c.a,VT[c.t].len,VT[c.t].wid)}));
  const cc=cops.map(c=>circlesOf(c.x,c.y,c.a,20,12));
  const wrecks=[];
  for(const v of traffic){
    const sp=VT[v.t],R=sp.len/2+24;
    const near=o=>Math.abs(v.x-o.x)<R&&Math.abs(v.y-o.y)<R;              // broad phase: skip far-apart pairs
    const nP=!ride&&near(player);let nK=false;for(const o of stc)if(near(o.c)){nK=true;break}
    let nC=false;for(const c of cops)if(near(c)){nC=true;break}
    if(!nP&&!nK&&!nC)continue;
    const vc=circlesOf(v.x,v.y,v.a,sp.len,sp.wid);
    if(nP){
      const hit=deepestOverlap(pc,vc);
      if(hit){
        const px=player.x+hit.nx*hit.pen*.7,py=player.y+hit.ny*hit.pen*.7;
        if(!playerBlocked(px,py)){player.x=px;player.y=py}
        const vx=v.x-hit.nx*hit.pen*.3,vy=v.y-hit.ny*hit.pen*.3;
        if(tTileOK(vx,vy)){v.x=vx;v.y=vy}
        else{const qx=player.x+hit.nx*hit.pen*.3,qy=player.y+hit.ny*hit.pen*.3;if(!playerBlocked(qx,qy)){player.x=qx;player.y=qy}}
        const mass=MASS[v.t]||1;                                              // how hard did they meet?
        const vvx=DIR[v.d][0]*v.v,vvy=DIR[v.d][1]*v.v;
        const pvx=mode==='car'?Math.cos(player.a)*player.v:0,pvy=mode==='car'?Math.sin(player.a)*player.v:0;
        const closing=(vvx-pvx)*hit.nx+(vvy-pvy)*hit.ny;
        if(mode==='car'){
          const into=-(Math.cos(player.a)*hit.nx+Math.sin(player.a)*hit.ny)*player.v;
          if(into>.3){player.v*=sp.len>28?.6:.75;v.v*=.4}                   // big vehicles hurt more
          if(closing>.8&&crashCool<=0){carDamage((closing-.8)*16*mass);crashCool=.3}
          if(hitNpcCar(v,closing))wrecks.push(v);                                // high-speed impact: write it off
        }else if(closing>.4&&player.down<=0){                                // run over on foot
          player.down=1.6;player.vx=hit.nx*(1.2+v.v*1.2);player.vy=hit.ny*(1.2+v.v*1.2);v.v*=.4;
          damage(18+closing*14);
        }
      }
    }
    if(nK)for(const o of stc){                                              // nobody drives through parked cars
      if(!near(o.c))continue;
      const h=deepestOverlap(vc,o.ci);
      if(h){const x=v.x+h.nx*h.pen,y=v.y+h.ny*h.pen;if(tTileOK(x,y)){v.x=x;v.y=y}if(v.v>1.1)hurtStatic(o.c,(v.v-1)*14*(MASS[v.t]||1));v.v*=.5}
    }
    if(nC)for(let i=0;i<cops.length;i++){                                   // cops don't phase through traffic
      const c=cops[i];if(!near(c))continue;
      const h=deepestOverlap(cc[i],vc);
      if(!h)continue;
      const cx=c.x+h.nx*h.pen*.5,cy=c.y+h.ny*h.pen*.5;
      if(copTileOK(cx,cy)){c.x=cx;c.y=cy}
      const tx=v.x-h.nx*h.pen*.5,ty=v.y-h.ny*h.pen*.5;
      if(tTileOK(tx,ty)){v.x=tx;v.y=ty}
    }
  }
  if(mode==='car'&&!VCLS[player.ct]&&!player.air&&!ride){                  // you can't drive through parked cars (or wrecks) either
    const pc2=circlesOf(player.x,player.y,player.a,VT[player.ct].len,VT[player.ct].wid);
    for(const o of stc){
      const lim=VT[player.ct].len/2+VT[o.c.t].len/2+6;
      if(Math.abs(o.c.x-player.x)>lim||Math.abs(o.c.y-player.y)>lim)continue;
      const hit=deepestOverlap(pc2,o.ci);if(!hit)continue;
      const px=player.x+hit.nx*hit.pen,py=player.y+hit.ny*hit.pen;
      if(!playerBlocked(px,py)){player.x=px;player.y=py}
      const into=-(Math.cos(player.a)*hit.nx+Math.sin(player.a)*hit.ny)*player.v;
      if(into>.3){
        if(into>.9&&crashCool<=0){
          carDamage((into-.9)*20);hurtStatic(o.c,(into-.9)*22);crashCool=.3;
          for(let i=0;i<4;i++)puff(player.x+Math.cos(player.a)*10,player.y+Math.sin(player.a)*10,(Math.random()-.5)*1.2,(Math.random()-.5)*1.2,.35,'#ffd24a',2);
        }
        player.v*=.6;
      }
    }
  }
  for(const v of wrecks)wreckVehicle(v);
  for(const o of stc)for(const c of cops){                                  // ...and neither do cops
    if(Math.abs(c.x-o.c.x)>44||Math.abs(c.y-o.c.y)>44)continue;
    const h=deepestOverlap(circlesOf(c.x,c.y,c.a,20,12),o.ci);
    if(h){const x=c.x+h.nx*h.pen,y=c.y+h.ny*h.pen;if(copTileOK(x,y)){c.x=x;c.y=y}}
  }
}
function carCollisions(){
  if(mode==='car'&&player.air)return;
  // player vs cops: push apart, lose speed on a head-on bump
  const deadCops=[];
  for(const c of cops){
    if(ride)continue;                                   // passengers aren't bumped by anyone
    const dx=player.x-c.x,dy=player.y-c.y,d=Math.hypot(dx,dy),min=mode==='car'?VT[player.ct].len/2+9:11;
    if(d>=min||d===0)continue;
    const nx=dx/d,ny=dy/d,o=min-d;
    const px=player.x+nx*o*.7,py=player.y+ny*o*.7;
    if(!playerBlocked(px,py)){player.x=px;player.y=py}
    const cx=c.x-nx*o*.3,cy=c.y-ny*o*.3;
    if(copTileOK(cx,cy)){c.x=cx;c.y=cy}
    else{const qx=player.x+nx*o*.3,qy=player.y+ny*o*.3;if(!playerBlocked(qx,qy)){player.x=qx;player.y=qy}}
    let into=0;
    if(mode==='car')into=-(Math.cos(player.a)*nx+Math.sin(player.a)*ny)*player.v;   // your speed into them
    const cvx=Math.cos(c.a)*(c.v||0),cvy=Math.sin(c.a)*(c.v||0);
    const pvx=mode==='car'?Math.cos(player.a)*player.v:0,pvy=mode==='car'?Math.sin(player.a)*player.v:0;
    const closing=(cvx-pvx)*nx+(cvy-pvy)*ny;
    if(mode==='car'){
      if(into>2.0)deadCops.push(c);                                              // you rammed them flat out: written off
      else if(into>.3||closing>.4){                                              // a hit from the law: your car is shoved to a crawl (no damage)
        player.v*=.5;c.v=(c.v||0)*.5;c.rammed=1.5;if(crashCool<=0){carDamage(4+Math.abs(closing)*3);crashCool=.3}
        for(let k=0;k<3;k++)puff(player.x+nx*-8,player.y+ny*-8,(Math.random()-.5)*1.2,(Math.random()-.5)*1.2,.3,'#ffd24a',2);
      }
    }
  }
  for(const c of deadCops){                                                 // rammed at speed: police car written off
    const i=cops.indexOf(c);if(i<0)continue;
    cops.splice(i,1);makeWreck(c.x,c.y,c.a,'sedan');
    if(c.ped){peds.push(newDeadPed(c.ped.x,c.ped.y,'#2a4fb8'));kills++}
    wanted=Math.max(wanted,1);wantedT=Math.max(wantedT,22);
  }
  // cops vs cops: don't overlap
  for(let i=0;i<cops.length;i++)for(let j=i+1;j<cops.length;j++){
    const a=cops[i],b=cops[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d>0&&d<17){const o=(17-d)/2/d;
      if(copTileOK(a.x-dx*o,a.y-dy*o)){a.x-=dx*o;a.y-=dy*o}
      if(copTileOK(b.x+dx*o,b.y+dy*o)){b.x+=dx*o;b.y+=dy*o}}
  }
}

/* ================= update ================= */
const MASS={roadster:.9,muscle:1,suv:1.2,exodus:1,trailer:2,caterpillar:2.2,crane:2.2,moto:.5,pickup:1.2,jeep:1.2,limo:1.3,tractor:1.7,bus:1.6,truck:1.4,van:1.15,taxi:1,sedan:1,sports:.9};   // heavier = hurts more, harder to wreck
const PMAX={roadster:4.1,muscle:4.3,suv:3.3,exodus:5.2,trailer:2.1,caterpillar:1,crane:1.2,moto:4,pickup:3,jeep:3.4,limo:2.8,tractor:1.4,sedan:3.3,taxi:3.9,sports:4.2,van:2.9,truck:2.5,bus:2.2,boat:2.2,speedboat:3.6,ferry:1.3,plane:4.6,heli:3.1,train:2.8};   // top speed per vehicle type
const TURN={sedan:1,taxi:1,sports:1.1,van:.85,truck:.7,bus:.55,boat:.9,speedboat:1.1,ferry:.5,plane:.55,heli:1.1,train:0,roadster:1.15,muscle:1,suv:.9,exodus:1.2,trailer:.5,caterpillar:.6,crane:.55,moto:1.3,pickup:.9,jeep:1,limo:.65,tractor:.8};        // steering sharpness
/* ---- your car's health: crashes and hits wear it down, at zero it is a wreck and you are on foot ---- */
const FUEL_BURN={sedan:1,taxi:1.1,sports:1.3,van:1.2,truck:1.5,bus:1.7,heli:1.6,plane:1.1,boat:.9,speedboat:1.4,ferry:1.5,
  roadster:1.2,muscle:1.5,suv:1.4,exodus:1.2,trailer:1.8,caterpillar:2,crane:2,moto:.6,pickup:1.3,jeep:1.4,limo:1.5,tractor:1.1};   // litres-hungriness per vehicle; trains don't use fuel
const FUEL_CAP={roadster:50,muscle:60,suv:75,exodus:90,trailer:200,caterpillar:120,crane:150,moto:20,pickup:75,jeep:65,limo:80,tractor:90,sedan:60,taxi:60,sports:50,van:80,truck:110,bus:130,heli:90,plane:120,boat:70,speedboat:60,ferry:120};     // tank size in litres
const FUEL_PRICE=.6,FBURN=.0058;let fuelMsgT=0,lowFuelWarn=false;
const CAR_VALUE={roadster:1400,muscle:1600,suv:1200,exodus:45000,trailer:1600,caterpillar:2000,crane:2600,moto:250,pickup:700,jeep:800,limo:1800,tractor:600,sedan:300,taxi:500,van:650,sports:900,truck:1000,bus:1100,heli:2500,plane:3500,boat:600,speedboat:900,ferry:1800};
function carSellPrice(c){const mx=carMax(c.t),hp=c.hp===undefined?mx:c.hp,q=Math.max(0,Math.min(1,hp/mx));
  return Math.max(10,Math.round((CAR_VALUE[c.t]||300)*.65*(.2+.8*q)*(c.hot?.5:1)))}
const CAR_HP={roadster:90,muscle:110,suv:125,exodus:220,trailer:200,caterpillar:260,crane:240,moto:60,pickup:120,jeep:130,limo:120,tractor:180,sedan:100,taxi:100,sports:90,van:115,truck:140,bus:160};
const isCarT=t=>CAR_HP[t]!==undefined;
const carMax=t=>CAR_HP[t]||100;
function carDamage(n){                           // the car soaks up most of a crash, the driver feels a little
  if(n<=0)return;
  if(mode!=='car'||!isCarT(player.ct)||player.air||ride){damage(n);return}   // boats, planes, trains: old rules
  if(invuln>0||wastedT>0||search)return;
  player.chp=Math.max(0,player.chp-n*.9);
  hurtFlash=Math.min(.6,hurtFlash+.12);
  damage(n*.15);
}
function wreckPlayerCar(){                       // car health hit zero: it burns out where it stands, you stumble out
  const me={x:player.x,y:player.y,a:player.a,t:player.ct};
  insurancePayout();
  makeWreck(me.x,me.y,me.a,me.t);
  for(let i=0;i<14;i++)puff(me.x+(Math.random()-.5)*18,me.y+(Math.random()-.5)*10,(Math.random()-.5)*1.4,(Math.random()-.5)*1.4-.2,.7,i%2?'#ff8a1f':'#ffd24a',4);
  const sp=sideSpots(me),pos=sp.find(([x,y])=>footOK(x,y))||sp[0];
  const dx=pos[0]-me.x,dy=pos[1]-me.y,d=Math.hypot(dx,dy)||1;
  player.x=pos[0];player.y=pos[1];player.v=0;player.nitroOn=false;
  player.vx=dx/d*2;player.vy=dy/d*2;player.down=1.4;
  mode='foot';parked=null;                       // no car, so no pointer to it any more
  damage(12);
  flash('YOUR CAR IS WRECKED!');
}
function hurtStatic(c,n){                        // a parked car takes a hit; yours can be written off too
  if(c.wreck||n<=0)return;
  c.hp=(c.hp===undefined?carMax(c.t):c.hp)-n;
  if(c.hp<=0){
    c.hp=0;c.wreck=true;c.col='#2a2d33';c.ttl=22;
    for(let i=0;i<8;i++)puff(c.x+(Math.random()-.5)*14,c.y+(Math.random()-.5)*8,(Math.random()-.5)*.8,(Math.random()-.5)*.8,.6,'#ff8a1f',4);
    if(c===parked){parked=null;flash('YOUR PARKED CAR WAS WRECKED!')}
  }
}
function makeWreck(x,y,a,t){                     // burnt-out shell that stays in the road for a while
  statics.push({x,y,a,t,col:'#2a2d33',id:++carSeq,wreck:true,ttl:22});
  capStatics();
  for(let i=0;i<8;i++)puff(x+(Math.random()-.5)*14,y+(Math.random()-.5)*8,(Math.random()-.5)*.8,(Math.random()-.5)*.8,.6,'#ff8a1f',4);
}
function wreckVehicle(v){                        // civilian car destroyed, driver killed
  const i=traffic.indexOf(v);if(i<0)return;
  traffic.splice(i,1);
  makeWreck(v.x,v.y,v.a,v.t);
  const spots=sideSpots(v),pos=spots.find(([x,y])=>pedOK(x,y))||spots[0];
  peds.push(newDeadPed(pos[0],pos[1]));kills++;
  wanted=Math.max(wanted,1);wantedT=Math.max(wantedT,22);
}
function driveCar(){
  let acc=0,steer=0;
  const PM=PMAX[player.ct]*wxCarCap(),K=PM/3.3,TR=TURN[player.ct];
  if(keys['arrowup']||keys['w'])acc=1;
  if(keys['arrowdown']||keys['s'])acc=-1;
  if(keys['arrowleft']||keys['a'])steer=-1;
  if(keys['arrowright']||keys['d'])steer=1;
  const FL=FUEL_BURN[player.ct];
  if(FL!==undefined&&player.fuel<=0){if(acc!==0&&Date.now()>fuelMsgT){fuelMsgT=Date.now()+2500;flash('OUT OF FUEL!')}acc=0}
  // taxi nitro: hold SHIFT while accelerating, gauge refills when you let go
  let nitro=false;
  if(player.ct==='taxi'){
    if(keys['shift']&&acc>0&&player.nos>4){nitro=true;player.nos=Math.max(0,player.nos-.7)}
    else if(!keys['shift']&&player.nos<100)player.nos=Math.min(100,player.nos+.25);
  }
  player.nitroOn=nitro;
  if(FL!==undefined&&player.fuel>0){const fsp=Math.min(1,Math.abs(player.v)/PM);
    player.fuel=Math.max(0,player.fuel-FBURN*FL*((acc!==0||player.air)?(.35+.65*fsp):(.03+.12*fsp))*(nitro?2:1));
    if(player.fuel<15&&!lowFuelWarn){lowFuelWarn=true;flash('LOW FUEL!')}else if(player.fuel>25)lowFuelWarn=false}
  if(copHold>0)player.v*=.93;                                        // cops hanging on to your car
  player.v+=acc*(acc>0?0.13:0.09)*K*(nitro?2.2:1);
  player.v*=keys[' ']?0.90:0.965;
  if(player.v>PM&&!nitro)player.v=Math.max(PM,player.v*.985);                  // bleed off the boost smoothly
  else player.v=Math.max(-1.5*Math.min(1,K),Math.min(nitro?PM*1.5:PM,player.v));
  if(Math.abs(player.v)<0.03&&acc===0)player.v=0;
  const na=player.a+steer*0.06*TR*(player.ct==='heli'?Math.max(.6,Math.min(1,Math.abs(player.v))):Math.min(1,Math.abs(player.v)))*Math.sign(player.v||1);
  if(!hitCar(player.x,player.y,na)||hitCar(player.x,player.y,player.a))player.a=na;   // can't spin into a building
  const nx=player.x+Math.cos(player.a)*player.v,ny=player.y+Math.sin(player.a)*player.v;
  const imp=Math.abs(player.v);
  const crash=lost=>{                                                           // lost = share of your motion the wall just cancelled
    const hit=imp*lost;
    if(hit>1.4&&crashCool<=0){
      carDamage((hit-1.4)*22);crashCool=.35;
      for(let i=0;i<5;i++)puff(player.x+Math.cos(player.a)*10,player.y+Math.sin(player.a)*10,(Math.random()-.5)*1.2,(Math.random()-.5)*1.2,.35,'#ffd24a',2);
    }
    player.v*=1-.4*lost;
  };
  if(!hitCar(nx,ny,player.a)){player.x=nx;player.y=ny}
  else if(!hitCar(nx,player.y,player.a)){player.x=nx;player.v*=0.86;crash(Math.abs(Math.sin(player.a)))}
  else if(!hitCar(player.x,ny,player.a)){player.y=ny;player.v*=0.86;crash(Math.abs(Math.cos(player.a)))}
  else{crash(1);player.v*=-0.3}                                                 // boxed in: bounce back
}
function nitroFlames(){
  if(mode==='car'&&player.nitroOn){                                            // nitro flames out the back
    const L=VT[player.ct].len/2,c=Math.cos(player.a),sn=Math.sin(player.a);
    for(const o of[-3.5,3.5]){
      const rx=player.x-c*L-sn*o,ry=player.y-sn*L+c*o;
      puff(rx,ry,-c*.8+(Math.random()-.5)*.3,-sn*.8+(Math.random()-.5)*.3,.3,Math.random()<.5?'#7ad7ff':'#ff9a1f',3);
    }
  }
}
function carSmoke(){
  if(mode==='car'&&isCarT(player.ct)&&!player.air){                           // a battered car smokes, then burns
    const f=player.chp/carMax(player.ct);
    if(f<.35&&Math.random()<(f<.15?.6:.25)){
      const L=VT[player.ct].len*.35,c=Math.cos(player.a),sn=Math.sin(player.a);
      puff(player.x+c*L,player.y+sn*L,(Math.random()-.5)*.3,-.35,f<.15?.8:1.1,(f<.15&&Math.random()<.5)?'#ff8a1f':'#4a4a4a',f<.15?4:5);
    }
  }
}
function updateStatics(dt){
  for(let i=statics.length-1;i>=0;i--){
    const c=statics[i];
    if(c.wreck){                                                                // wrecks smoulder, then get towed
      c.ttl-=dt;
      if(Math.random()<.3)puff(c.x+(Math.random()-.5)*12,c.y+(Math.random()-.5)*6,(Math.random()-.5)*.25,-.3,1.3,'#4a4a4a',5+Math.random()*4);
      if(Math.random()<.05)puff(c.x+(Math.random()-.5)*10,c.y+(Math.random()-.5)*5,0,-.2,.5,'#ff8a1f',3);
      if(c.ttl<=0){statics.splice(i,1);continue}
    }
    if(!c.wreck&&c.hp!==undefined&&c.hp<carMax(c.t)*.3&&Math.random()<.08)puff(c.x+VT[c.t].len*.3*Math.cos(c.a),c.y+VT[c.t].len*.3*Math.sin(c.a),(Math.random()-.5)*.2,-.3,1,'#4a4a4a',4);
    if(c!==parked&&Math.hypot(c.x-player.x,c.y-player.y)>30*TILE)statics.splice(i,1);
  }
}
/* ---- vehicle drawing ---- */
const DRAWX={
  boat(x,y,a,t,col){
    const sp=VT[t],L=sp.len/2,W2=sp.wid/2;
    ctx.save();ctx.translate(Math.round(x*Z)/Z,Math.round(y*Z)/Z);ctx.rotate(a);
    ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(-L-9,-W2+1,9,sp.wid-2);
    ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(-L+1,-W2+3,sp.len-4,sp.wid);
    ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(-L,-W2);ctx.lineTo(L-8,-W2);ctx.quadraticCurveTo(L+4,0,L-8,W2);ctx.lineTo(-L,W2);ctx.closePath();ctx.fill();
    ctx.fillStyle='#e8e0cc';ctx.fillRect(-L+3,-W2+2,sp.len-14,sp.wid-4);
    if(t==='ferry'){ctx.fillStyle='#f4f4f4';ctx.fillRect(-L+6,-W2+3,sp.len-22,sp.wid-6);ctx.fillStyle='#5aa9ff';for(let i=0;i<5;i++)ctx.fillRect(-L+8+i*7,-W2+4,4,2),ctx.fillRect(-L+8+i*7,W2-6,4,2);ctx.fillStyle='#c0392b';ctx.fillRect(-4,-3,6,6)}
    else{ctx.fillStyle='#c9ced6';ctx.fillRect(-3,-W2+3,8,sp.wid-6);ctx.fillStyle='#20242c';ctx.fillRect(3,-W2+4,2,sp.wid-8);if(t==='speedboat'){ctx.fillStyle='rgba(255,255,255,.7)';ctx.fillRect(-L+2,-1,sp.len-8,2)}}
    ctx.restore();
  },
  train(x,y,a,t,col){
    const sp=VT[t],L=sp.len/2,W2=sp.wid/2;
    ctx.save();ctx.translate(Math.round(x*Z)/Z,Math.round(y*Z)/Z);ctx.rotate(a);
    ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(-L+2,-W2+3,sp.len,sp.wid);
    for(let i=0;i<4;i++){const cx=-L+i*16;ctx.fillStyle=i===3?col:'#d8d4c8';ctx.fillRect(cx,-W2,15,sp.wid);
      ctx.fillStyle=i===3?'rgba(0,0,0,.25)':col;ctx.fillRect(cx,-W2,15,2);ctx.fillRect(cx,W2-2,15,2);
      ctx.fillStyle='#20242c';if(i<3){ctx.fillRect(cx+2,-3,3,6);ctx.fillRect(cx+8,-3,3,6)}else{ctx.fillRect(cx+10,-W2+2,3,sp.wid-4)}}
    ctx.fillStyle='#ffe9a0';ctx.fillRect(L-1,-W2+1,2,2);ctx.fillRect(L-1,W2-3,2,2);
    ctx.restore();
  },
  plane(x,y,a,t,col,br,nos,alt){
    ctx.save();ctx.translate(Math.round(x*Z)/Z,Math.round(y*Z)/Z);
    const s=1+alt*.35;
    ctx.save();ctx.translate(alt*14,alt*20);ctx.rotate(a);ctx.scale(s,s);ctx.fillStyle='rgba(0,0,0,'+(.4-alt*.15)+')';
    ctx.fillRect(-17,-3,34,6);ctx.fillRect(-4,-15,9,30);ctx.fillRect(-17,-7,6,14);ctx.restore();
    ctx.rotate(a);ctx.scale(s,s);
    ctx.fillStyle=col;ctx.fillRect(-4,-15,9,30);ctx.fillRect(-17,-7,6,14);                         // wings, tail wing
    ctx.fillStyle='rgba(255,255,255,.3)';ctx.fillRect(-4,-15,9,3);ctx.fillRect(-4,12,9,3);
    ctx.fillStyle='#f2f2f2';ctx.fillRect(-17,-3,34,6);ctx.fillStyle=col;ctx.fillRect(-17,-3,5,6);   // fuselage
    ctx.fillStyle='#20242c';ctx.fillRect(7,-2,5,4);ctx.fillStyle='#c9ced6';ctx.fillRect(15,-2,3,4);
    ctx.restore();
  }
};
DRAWX.speedboat=DRAWX.boat;DRAWX.ferry=DRAWX.boat;
for(const t of['roadster','muscle','suv','exodus'])DRAWX[t]=(x,y,a,_,col)=>{
  const L=VT[t].len/2,w=VT[t].wid/2,f=(c,px,py,pw,ph)=>{ctx.fillStyle=c;ctx.fillRect(px,py,pw,ph)};
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  for(const px of[-L+2,L-8]){f('#0b0b0b',px,-w-1,6,3);f('#0b0b0b',px,w-2,6,3)}
  ctx.fillStyle=t==='exodus'?'#101418':col;ctx.beginPath();ctx.moveTo(-L,-w);ctx.lineTo(L-6,-w);ctx.lineTo(L,-w+4);ctx.lineTo(L,w-4);ctx.lineTo(L-6,w);ctx.lineTo(-L,w);ctx.fill();
  f('#1b2a3a',-6,-w+2,11,w*2-4);f('#9cd6ff',3,-w+2,3,w*2-4);
  if(t==='roadster')f('#6b3f2a',-5,-w+3,7,w*2-6);
  if(t==='muscle'){f('#fff',-L,-3,L*2,2);f('#fff',-L,1,L*2,2)}
  if(t==='suv'){f('#222',-7,-w+1,11,1);f('#222',-7,w-2,11,1)}
  if(t==='exodus'){f('#22e3ff',-L,-w,L*2-6,1);f('#22e3ff',-L,w-1,L*2-6,1);f('#22e3ff',L-3,-3,2,6)}
  f('#ff3b30',-L,-w+1,2,3);f('#ff3b30',-L,w-4,2,3);
  ctx.restore();
};
for(const t of['trailer','caterpillar','crane'])DRAWX[t]=(x,y,a,_,col)=>{
  const L=VT[t].len/2,w=VT[t].wid/2,f=(c,px,py,pw,ph)=>{ctx.fillStyle=c;ctx.fillRect(px,py,pw,ph)};
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  if(t==='caterpillar'){f('#222',-L,-w,L*2-6,5);f('#222',-L,w-5,L*2-6,5);f(col,-10,-5,18,10);f('#9cd6ff',-6,-3,7,6);f('#555',L-4,-w,4,w*2)}
  else{
    for(const px of[-L+2,-L+10,L-9]){f('#111',px,-w-1,6,3);f('#111',px,w-2,6,3)}
    if(t==='trailer'){f('#b8bcc4',-L,-w,L*2-14,w*2);f('#777',L-14,-2,3,4);f('#c0392b',L-11,-w,11,w*2);f('#9cd6ff',L-4,-w+2,2,w*2-4)}
    else{f(col,-L,-w,L*2,w*2);f('#9cd6ff',L-7,-w+2,4,w*2-4);f('#555',-10,-6,12,12);f('#222',-6,-2,L+22,4);f('#e8b020',-5,-1,L+20,2);f('#222',L+15,-3,3,6)}
  }
  ctx.restore();
};
for(const t of['moto','pickup','jeep','limo','tractor'])DRAWX[t]=(x,y,a,_,col)=>{
  const L=VT[t].len/2,w=VT[t].wid/2,f=(c,px,py,pw,ph)=>{ctx.fillStyle=c;ctx.fillRect(px,py,pw,ph)};
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  if(t==='moto'&&vSpr(vNear(['bike_red','bike_blue'],col),0,0,0,VT.moto.len+2)){ctx.restore();return}
  if(t==='moto'){f('#111',-L,-1.5,5,3);f('#111',L-5,-1.5,5,3);f(col,-4,-2,9,4);f('#222',-3,-3,5,6);f('#ccc',L-4,-4,2,8)}
  else{
    for(const px of[-L+2,L-8]){f('#111',px,-w-2,6,3);f('#111',px,w-1,6,3)}
    f(t==='limo'?'#15151a':t==='tractor'?'#2f8f3a':col,-L,-w,L*2,w*2);
    if(t==='pickup'){f('#333',-L+2,-w+2,L,w*2-4);f('#9cd6ff',5,-w+2,3,w*2-4)}
    if(t==='jeep'){f('#3b3b2e',-L+3,-w+2,L+2,w*2-4);f('#9cd6ff',5,-w+2,3,w*2-4);f('#111',-L-3,-4,3,8)}
    if(t==='limo')for(let i=-L+6;i<L-7;i+=7)f('#9cd6ff',i,-w+2,5,w*2-4);
    if(t==='tractor'){f('#111',-L-2,-w-3,12,5);f('#111',-L-2,w-2,12,5);f('#9cd6ff',-6,-5,8,10);f('#e8c020',5,-3,6,6)}
    f('#fff6b0',L-2,-w+1,2,3);f('#fff6b0',L-2,w-4,2,3);
  }
  ctx.restore();
};
/* ================= vehicle sprites: atlas cut from the supplied sheet (every sprite faces east, like the game's angle 0) ================= */
const VM={"exodus7":[0,442,78,30,"#888888"],"exodusx":[163,442,87,33,"#888888"],"hatch":[252,442,60,23,"#888888"],"gt":[314,442,72,28,"#888888"],"offroad":[388,442,81,31,"#888888"],"lux":[471,442,87,33,"#888888"],"wagon":[560,442,84,49,"#888888"],"buggy":[646,442,66,49,"#888888"],"hearse":[714,442,102,51,"#888888"],"classic":[818,442,81,49,"#888888"],"cabrio":[901,442,69,38,"#888888"],"monster":[0,495,96,86,"#888888"],"minibus":[98,495,96,54,"#888888"],"racer0":[196,495,72,37,"#e02028"],"racer1":[270,495,72,37,"#1458e8"],"racer2":[344,495,72,36,"#f0c010"],"racer3":[418,495,72,36,"#e8e8e8"],"racer4":[492,495,72,36,"#202830"],"racer5":[566,495,72,36,"#30c818"],"racer6":[640,495,72,35,"#7818d8"],"racer7":[714,495,72,34,"#f88008"],"racer8":[788,495,72,36,"#f4f4f8"],"racer9":[862,495,72,36,"#484c50"],"racer10":[936,495,72,36,"#10c8d8"],"racer11":[0,583,72,36,"#1040c0"],"racer12":[74,583,72,36,"#70d010"],"racer13":[148,583,72,36,"#d01838"],"racer14":[222,583,72,35,"#183878"],"racer15":[296,583,72,34,"#e81880"],"pickup":[0,336,84,45,"#888888"],"jeep":[86,336,72,41,"#888888"],"limo":[160,336,114,46,"#888888"],"tractor":[276,336,72,50,"#888888"],"roadster":[350,336,69,36,"#888888"],"muscle":[421,336,75,40,"#888888"],"suv":[498,336,78,44,"#888888"],"exodus":[80,442,81,31,"#888888"],"trailer_bed":[661,336,108,37,"#888888"],"trailer":[771,336,162,45,"#888888"],"caterpillar":[0,388,90,38,"#888888"],"crane":[92,388,120,35,"#888888"],"fire_engine":[214,388,132,50,"#888888"],"ferry":[348,388,144,46,"#888888"],"car_red":[778,190,79,43,"#e71523"],"car_blue":[860,190,85,43,"#0a8cf9"],"car_green":[171,245,79,41,"#27cc3f"],"car_white":[253,245,78,41,"#d4d3d5"],"car_gray":[88,245,80,42,"#575758"],"sport_red":[334,245,81,41,"#ef1321"],"sport_blue":[418,245,77,41,"#067cf1"],"sport_green":[498,245,76,41,"#27c940"],"sport_white":[577,245,73,41,"#d4d3d5"],"sport_gray":[653,245,69,41,"#575758"],"car_tan":[725,245,80,41,"#b09874"],"car_dkgreen":[0,245,85,43,"#2c663c"],"car_purple":[808,245,80,41,"#8230c9"],"car_orange":[343,291,77,39,"#f88003"],"car_teal":[891,245,79,40,"#01aab7"],"sport_tan":[0,291,80,40,"#b39e7d"],"sport_dkgreen":[83,291,77,40,"#2b643b"],"sport_purple":[163,291,76,40,"#8330cd"],"sport_orange":[423,291,72,39,"#f98002"],"sport_teal":[498,291,69,38,"#01b6c2"],"taxi":[678,190,97,45,"#fbd40b"],"police":[575,190,100,46,"#7d6770"],"van_green":[577,124,107,53,"#26c441"],"van_brown":[906,124,108,52,"#a34933"],"van_blue":[687,124,105,53,"#1860b0"],"van_sky":[795,124,108,53,"#08a2fd"],"truck_green":[733,0,133,63,"#3fa34d"],"truck_brown":[316,124,137,60,"#c0392b"],"truck_blue":[397,0,135,64,"#2e7dd1"],"bus_yellow":[0,124,192,63,"#d39f08"],"bus_blue":[535,0,195,64,"#3774da"],"ambulance":[456,124,118,57,"#cfc6ca"],"bike_red":[570,291,63,31,"#c91221"],"bike_blue":[636,291,62,30,"#0668c3"],"boat_wood":[195,124,118,63,"#977f5b"],"boat_white":[242,291,98,40,"#babec4"],"plane_blue":[299,0,95,117,"#0788f9"],"plane_red":[0,0,98,121,"#f51622"],"plane_yellow":[101,0,96,120,"#fbca0b"],"plane_white":[200,0,96,119,"#e8e8e8"],"heli":[439,190,133,48,"#7d4249"],"tram_white":[0,190,436,52,"#d0d3d2"]};
const VATLAS=new Image();let VOK=false,VSIL=null;
VATLAS.onload=()=>{VSIL=document.createElement('canvas');VSIL.width=VATLAS.width;VSIL.height=VATLAS.height;
  const g=VSIL.getContext('2d');g.drawImage(VATLAS,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#000';g.fillRect(0,0,VSIL.width,VSIL.height);VOK=true};   // VSIL = black silhouettes for shadows
VATLAS.src="assets/vehicles.png";
const VPOOL={car:['car_red','car_blue','car_green','car_white','car_gray','car_tan','car_dkgreen','car_purple','car_orange','car_teal'],
  bus:['bus_blue','bus_yellow'],truck:['truck_blue','truck_brown','truck_green'],van:['van_blue','van_brown','van_green','van_sky'],
  sports:['sport_red','sport_blue','sport_green','sport_white','sport_gray','sport_tan','sport_dkgreen','sport_purple','sport_orange','sport_teal'],plane:['plane_white','plane_red','plane_blue','plane_yellow']};
const VCACHE={};
function vNear(pool,col){                                     // pick the sprite whose colour is closest to the colour the game asked for
  const k=pool[0]+col;if(VCACHE[k])return VCACHE[k];
  const m=/^#([0-9a-f]{6})$/i.exec(col||'');let best=pool[0];
  if(m){const c=parseInt(m[1],16),r=c>>16,g=c>>8&255,b=c&255;let bd=1e9;
    for(const n of pool){const h=parseInt(VM[n][4].slice(1),16),d=(r-(h>>16))**2+(g-(h>>8&255))**2+(b-(h&255))**2;if(d<bd){bd=d;best=n}}}
  return VCACHE[k]=best;
}
function vSpr(n,x,y,a,len,braking,nos){                       // len = sprite length in world px (hitboxes are untouched)
  const m=VM[n];if(!VOK||!m)return false;
  const dw=len,dh=len*m[3]/m[2],L=dw/2,W2=dh/2,px=Math.round(x*Z)/Z,py=Math.round(y*Z)/Z;
  ctx.save();ctx.translate(px+1.5,py+2.5);ctx.rotate(a);ctx.globalAlpha=.4;                // soft drop shadow, offset in world space
  ctx.drawImage(VSIL,m[0],m[1],m[2],m[3],-L,-W2,dw,dh);ctx.restore();
  ctx.save();ctx.translate(px,py);ctx.rotate(a);
  if(nos){const fl=4+((Date.now()/45|0)%3)*2;                                              // nitro flames, same as before
    for(const oy of[-W2+2,W2-4]){ctx.fillStyle='#ff9a1f';ctx.fillRect(-L-fl,oy,fl,2);ctx.fillStyle='#bfeaff';ctx.fillRect(-L-fl+3,oy,Math.max(1,fl-3),1)}}
  ctx.drawImage(VATLAS,m[0],m[1],m[2],m[3],-L,-W2,dw,dh);
  if(braking){ctx.fillStyle='#ff5040';ctx.fillRect(-L,-W2+2,2,2);ctx.fillRect(-L,W2-4,2,2)}  // brake lights
  ctx.restore();return true;
}
const VSZ={sedan:22,sports:22,taxi:22,van:27,truck:34,bus:42};      // sprite length in world px (hitbox + 2, same rule as the other vehicles)
function vsVeh(x,y,a,t,col,braking,nos){
  let n;
  if(t==='taxi')n='taxi';
  else if(t==='sedan')n=vNear(VPOOL.car,col);
  else if(t==='sports')n=vNear(VPOOL.sports,col);
  else if(t==='van')n=vNear(VPOOL.van,col);
  else if(t==='truck')n=vNear(VPOOL.truck,col);
  else if(t==='bus')n=vNear(VPOOL.bus,col);
  else return false;
  return vSpr(n,x,y,a,VT[t].len+2,braking,nos);
}
{const b0=DRAWX.boat,t0=DRAWX.train,p0=DRAWX.plane;
  DRAWX.boat=function(x,y,a,t,col){if(VOK&&t!=='ferry'&&vSpr(t==='speedboat'?'boat_white':'boat_wood',x,y,a,VT[t].len+2,false,false))return;b0(x,y,a,t,col)};
  DRAWX.speedboat=DRAWX.boat;DRAWX.ferry=DRAWX.boat;
  DRAWX.train=function(x,y,a,t,col){if(VOK&&vSpr('tram_white',x,y,a,VT.train.len+2,false,false))return;t0(x,y,a,t,col)};
  DRAWX.plane=function(x,y,a,t,col,br,nos,alt){
    if(!VOK)return p0(x,y,a,t,col,br,nos,alt);
    const m=VM[vNear(VPOOL.plane,col)],dw=VT.plane.len+4,dh=dw*m[3]/m[2],s=1+alt*.35,px=Math.round(x*Z)/Z,py=Math.round(y*Z)/Z;
    ctx.save();ctx.translate(px+1.5+alt*14,py+2.5+alt*20);ctx.rotate(a);ctx.scale(s,s);ctx.globalAlpha=.4-alt*.15;
    ctx.drawImage(VSIL,m[0],m[1],m[2],m[3],-dw/2,-dh/2,dw,dh);ctx.restore();
    ctx.save();ctx.translate(px,py);ctx.rotate(a);ctx.scale(s,s);ctx.drawImage(VATLAS,m[0],m[1],m[2],m[3],-dw/2,-dh/2,dw,dh);ctx.restore()};
}
/* sheet art for the vehicles that were drawn with shapes (shapes stay as the fallback) */
for(const t of['pickup','jeep','limo','tractor','roadster','muscle','suv','exodus','trailer','caterpillar','crane','ferry']){
  const old=DRAWX[t];
  DRAWX[t]=(x,y,a,t2,col,br,nos,alt)=>{if(!vSpr(t,x,y,a,VT[t].len+2,br,nos))old(x,y,a,t2,col,br,nos,alt)};
}
const HELI_ROT=0;                                   // turn the sheet's picture round; change when the new frames arrive
DRAWX.heli=function(x,y,a,t,col,br,nos,alt){
  const m=VM.heli,dw=VT.heli.len+8,dh=dw*m[3]/m[2],s=1+alt*.25,px=Math.round(x*Z)/Z,py=Math.round(y*Z)/Z;
  if(VOK){
    ctx.save();ctx.translate(px+1.5+alt*12,py+2.5+alt*18);ctx.rotate(a+HELI_ROT);ctx.scale(s,s);ctx.globalAlpha=.4-alt*.15;
    ctx.drawImage(VSIL,m[0],m[1],m[2],m[3],-dw/2,-dh/2,dw,dh);ctx.restore();
    ctx.save();ctx.translate(px,py);ctx.rotate(a+HELI_ROT);ctx.scale(s,s);ctx.drawImage(VATLAS,m[0],m[1],m[2],m[3],-dw/2,-dh/2,dw,dh);ctx.restore();
  }else{
    ctx.save();ctx.translate(px,py);ctx.rotate(a);ctx.scale(s,s);
    ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(-10,-5,30,12);
    ctx.fillStyle=col;ctx.fillRect(-14,-1,16,3);ctx.fillRect(-8,-6,18,12);
    ctx.fillStyle='#20242c';ctx.fillRect(4,-4,5,8);ctx.restore();
  }
  if(alt>.1){                                            // spinning rotor blur
    ctx.save();ctx.translate(px,py);ctx.scale(s,s);ctx.rotate(Date.now()/35%6.283);ctx.globalAlpha=.5*Math.min(1,alt*2);
    ctx.fillStyle='#d8dce4';ctx.fillRect(-18,-1,36,2);ctx.fillRect(-1,-18,2,36);ctx.restore();
  }
};
function fuelRows(n){                                               // every NPC point of interest sells gas, whatever else it does
  const R=[],note=name=>R.push({kind:'act',name,price:0,ok:false,fn:()=>{}});let tgt=null;
  R.push({kind:'act',name:'FUEL CAN TO CARRY ('+inv.fuel+'/'+CAN_MAX+')',price:CAN_PRICE,ok:inv.fuel<CAN_MAX,fn:()=>{money-=CAN_PRICE;inv.fuel++}});
  if(mode==='car'&&FUEL_CAP[player.ct]!==undefined)tgt={t:player.ct,get:()=>player.fuel,set:v=>{player.fuel=v}};
  else if(parked&&FUEL_CAP[parked.t]!==undefined){const bx=n.x!==undefined?n.x:player.x,by=n.y!==undefined?n.y:player.y;
    if(Math.hypot(parked.x-bx,parked.y-by)<14*TILE)tgt={t:parked.t,get:()=>parked.fuel===undefined?100:parked.fuel,set:v=>{parked.fuel=v}}}
  if(!tgt){note(parked?'GAS: PARK YOUR CAR CLOSER':'GAS FOR SALE (BRING A VEHICLE)');return R}
  const fu=tgt.get(),sd=hash2(Math.floor((n.x||0)/4),Math.floor((n.y||0)/4)),mult=(.75+(sd%76)/100)*(1+((hash2(sd,gameDay)%21)-10)/100),   // every seller has his own price, and it drifts a little each day
    fc=Math.max(1,Math.round((100-fu)/100*FUEL_CAP[tgt.t]*FUEL_PRICE*mult)),tag=mult<.95?'CHEAP':mult>1.2?'PRICEY':'FAIR';
  if(fu>=99)note('GAS: TANK IS FULL');else R.push({kind:'act',name:'GAS: FILL TANK ('+Math.round(fu)+'%) - '+tag,price:fc,fn:()=>{money-=fc;tgt.set(100);flash('TANK FILLED')}});
  return R;
}
/* car radio */
const STATIONS=[null,['ISLAND FM',[262,330,392,330],260],['NIGHT DRIVE',[196,233,294,349],420],['HIGHLIFE 9',[392,440,523,440,587,523],190]];
let station=0,beat=0,audio=null,note=0;
function radioKey(){if(mode!=='car')return;station=(station+1)%STATIONS.length;audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume();flash(station?'RADIO: '+STATIONS[station][0]:'RADIO OFF')}
function radioTick(dt){
  if(!station||mode!=='car')return;beat-=dt;if(beat>0)return;
  const[,tune,ms]=STATIONS[station],o=audio.createOscillator(),g=audio.createGain();beat=ms/1000;
  o.type='triangle';o.frequency.value=tune[note++%tune.length];g.gain.value=.04;g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+beat);
  o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+beat);
}
/* Exodus autopilot: follows the streets to your target pin */
let auto=null;
function roadKeyNear(tx,ty,R){for(let r=0;r<=R;r++)for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(isRoad(tx+x,ty+y))return(ty+y)*WTX+tx+x;return-1}
function roadPath(a,b){
  const from=new Int32Array(WTX*WTY).fill(-1),q=[a];from[a]=a;
  for(let i=0;i<q.length;i++){const k=q[i];if(k===b){const out=[];for(let c=b;c!==a;c=from[c])out.push(c);return out.reverse()}
    const x=k%WTX,y=(k/WTX)|0;for(const[u,v]of[[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){const n=v*WTX+u;if(isRoad(u,v)&&from[n]<0){from[n]=k;q.push(n)}}}
  return null;
}
function autoKey(){
  if(auto){auto=null;flash('AUTOPILOT OFF');return}
  if(mode!=='car'||!isExo(player.ct))return;
  const m=marks.find(m=>m.id===activeMark);if(!m){flash('DROP A PIN ON THE MAP FIRST');return}
  const a=roadKeyNear(Math.floor(player.x/TILE),Math.floor(player.y/TILE),6),b=roadKeyNear(m.tx,m.ty,20),path=a<0||b<0?null:roadPath(a,b);
  if(!path){flash('NO ROAD TO THAT PIN');return}
  auto={path,i:0};flash('AUTOPILOT ON. STEER TO TAKE OVER');
}
function autoTick(dt){
  show(document.getElementById('btnAuto'),mode==='car'&&isExo(player.ct));show(document.getElementById('btnRadio'),mode==='car');
  if(!auto)return;
  if(mode!=='car'||!isExo(player.ct)||stick.mag>.3||['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].some(k=>keys[k])||player.fuel<=0){auto=null;flash('AUTOPILOT OFF');return}
  let left=PMAX[player.ct]*.75*dt*60;player.v=0;
  player.fuel=Math.max(0,player.fuel-FBURN*FUEL_BURN[player.ct]*.8*dt*60);   // cruising burns fuel too
  while(left>0&&auto.i<auto.path.length){
    const k=auto.path[auto.i],x=(k%WTX+.5)*TILE,y=(((k/WTX)|0)+.5)*TILE,dx=x-player.x,dy=y-player.y,d=Math.hypot(dx,dy);
    if(d>1)player.a=Math.atan2(dy,dx);
    if(d<=left){player.x=x;player.y=y;left-=d;auto.i++}else{player.x+=dx/d*left;player.y+=dy/d*left;left=0}
  }
  if(auto.i>=auto.path.length){auto=null;flash('YOU HAVE ARRIVED')}
}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(e.repeat||paused)return;if(k==='o')autoKey();if(k==='n')radioKey()});
/* ---- traffic lights, speed limit, licence, insurance ---- */
const DRIVE={points:0,licence:true,insUntil:0},LIMIT=2.7,INS_PRICE=50,LIC_PRICE=200;
let fineCD=0,lastLight='';
const lightCache=new Map();
function hasLight(a,b){                       // a junction with three or more arms
  const k=a+','+b;let v=lightCache.get(k);
  if(v===undefined){const x=a*9,y=b*9;v=isRoad(x,y)&&[isRoad(x,y-2),isRoad(x,y+4),isRoad(x-2,y),isRoad(x+4,y)].filter(Boolean).length>=3;lightCache.set(k,v)}
  return v;
}
const ewGreen=(a,b)=>(Math.floor(gameMin/7)+a+b)%2===0;
function lightAt(x,y){const a=Math.round((x/TILE-1.2)/9),b=Math.round((y/TILE-1.2)/9);return hasLight(a,b)?{a,b,cx:(a*9+1.2)*TILE,cy:(b*9+1.2)*TILE}:null}
function redAhead(v,dx,dy){
  const L=lightAt(v.x+dx*2*TILE,v.y+dy*2*TILE);if(!L)return false;
  const along=(L.cx-v.x)*dx+(L.cy-v.y)*dy;
  return along>1.6*TILE&&along<2.6*TILE&&(Math.abs(dx)>Math.abs(dy))!==ewGreen(L.a,L.b);
}
function fine(sum,why,pts){
  if(LIFE.rep>=30&&Math.random()<.5){fineCD=20;flash('OFFICER LETS YOU OFF WITH A WARNING');return}
  fineCD=20;BANK.due+=sum;BANK.since=BANK.since||gameDay;DRIVE.points+=pts;
  notify('POLICE',why+'. FINE $'+sum+' ADDED TO YOUR BILLS');flash(why+': $'+sum);
  if(DRIVE.licence&&DRIVE.points>=12){DRIVE.licence=false;notify('POLICE','LICENCE REVOKED')}
}
function drivingTick(dt){
  fineCD-=dt;
  if(mode!=='car'||!isCarT(player.ct)||wanted>0){lastLight='';return}
  const sp=Math.abs(player.v),seen=cops.some(c=>Math.hypot(c.x-player.x,c.y-player.y)<300),L=lightAt(player.x,player.y);
  let ran=false;
  if(L&&Math.hypot(L.cx-player.x,L.cy-player.y)<TILE){
    const k=L.a+','+L.b;
    if(k!==lastLight){lastLight=k;ran=sp>.8&&(Math.abs(Math.cos(player.a))>.7)!==ewGreen(L.a,L.b)}
  }else lastLight='';
  if(fineCD>0||!seen)return;
  if(ran)fine(30,'RAN A RED LIGHT',3);
  else if(sp>(LIFE.law===1?2.2:LIMIT))fine(40,'SPEEDING',3);
  else if(!DRIVE.licence&&sp>.5)fine(100,'DRIVING WITHOUT A LICENCE',0);
}
function insurancePayout(){
  if(DRIVE.insUntil<gameDay||player.hot||!isCarT(player.ct))return;
  const pay=Math.round((CAR_VALUE[player.ct]||300)*.5);BANK.bal+=pay;DRIVE.insUntil=0;
  notify('INSURER','CLAIM PAID: $'+pay+' TO YOUR BANK');
}
function driveRows(row,info){
  info('LICENCE: '+(DRIVE.licence?'VALID, '+DRIVE.points+'/12 POINTS':'REVOKED'));
  if(!DRIVE.licence)row('NEW LICENCE',()=>{money-=LIC_PRICE;DRIVE.licence=true;DRIVE.points=0},true,LIC_PRICE);
  if(DRIVE.insUntil>=gameDay)info('CAR INSURED TO DAY '+DRIVE.insUntil);
  else row('INSURE CAR, 7 DAYS',()=>{money-=INS_PRICE;DRIVE.insUntil=gameDay+6},true,INS_PRICE);
}
/* ---- ambulances and fire engines ---- */
const EMS=[];
function sendEMS(kind,target){
  const tx=Math.floor(target.x/TILE),ty=Math.floor(target.y/TILE);
  for(let i=0;i<8;i++){
    const a=Math.random()*6.283,S=streetNear(Math.floor(tx+Math.cos(a)*13),Math.floor(ty+Math.sin(a)*13));if(!S)continue;
    const path=tilePath(Math.floor(S.x/TILE),Math.floor(S.y/TILE),tx,ty);
    if(path){EMS.push({kind,target,path,i:0,x:S.x,y:S.y,a:0,work:3});return}
  }
}
function emsTick(dt){
  const need=(kind,o)=>{if(o&&!o.ems&&!EMS.some(e=>e.kind===kind)){o.ems=true;sendEMS(kind,o)}};
  need('amb',peds.find(p=>p.dead&&p.deadT>1&&!p.ems));
  need('fire',statics.find(c=>c.wreck&&!c.ems));
  for(let i=EMS.length-1;i>=0;i--){
    const e=EMS[i],list=e.kind==='amb'?peds:e.target.blaze?fires:statics,near=Math.hypot(e.target.x-e.x,e.target.y-e.y)<44;
    if(!list.includes(e.target)){EMS.splice(i,1);continue}
    if(e.kind==='amb')e.target.deadT=Math.min(e.target.deadT,8);else e.target.ttl=Math.max(e.target.ttl,6);  // waits for help
    if(near||e.i>=e.path.length){
      e.work-=dt;
      if(e.kind==='fire')puff(e.target.x+(Math.random()-.5)*14,e.target.y+(Math.random()-.5)*8,0,-.3,.5,'#9fd8ff',4);
      if(e.work<=0){e.target.out=true;list.splice(list.indexOf(e.target),1);EMS.splice(i,1)}
      continue;
    }
    const[x,y]=e.path[e.i],dx=x-e.x,dy=y-e.y,l=Math.hypot(dx,dy),sp=3*dt*60;
    if(l<=sp){e.x=x;e.y=y;e.i++}else{e.x+=dx/l*sp;e.y+=dy/l*sp;e.a=Math.atan2(dy,dx)}
  }
}
function drawStreet(camX,camY){
  for(let a=Math.floor(camX/TILE/9)-1;a<=(camX+W)/TILE/9+1;a++)for(let b=Math.floor(camY/TILE/9)-1;b<=(camY+H)/TILE/9+1;b++){
    if(!hasLight(a,b))continue;
    const x=a*9*TILE-camX,y=b*9*TILE-camY,ew=ewGreen(a,b);
    const am=gameMin%7>=6;                                   // amber for the last minute of each green
    if(sart(ctx,ew?(am?'amber':'green'):'red',x-7,y+8)&&sart(ctx,ew?'red':(am?'amber':'green'),x+3,y+8))continue;   // left: east-west, right: north-south
    ctx.fillStyle='#111';ctx.fillRect(x-6,y-6,7,12);ctx.fillStyle=ew?'#22c55e':'#ef4444';ctx.fillRect(x-4,y-4,3,3);
    ctx.fillStyle=ew?'#ef4444':'#22c55e';ctx.fillRect(x-4,y+1,3,3);
  }
  for(const e of EMS){
    const x=e.x-camX,y=e.y-camY,fire=e.kind==='fire';
    if(!vSpr(fire?'fire_engine':'ambulance',x,y,e.a,(fire?44:32)*CAR_SCALE)){ctx.save();ctx.translate(x,y);ctx.rotate(e.a);ctx.fillStyle=fire?'#c81e1e':'#eee';ctx.fillRect(-21,-9,42,18);ctx.fillStyle='#ddd';ctx.fillRect(-16,-3,26,6);ctx.fillStyle='#8cc8ff';ctx.fillRect(13,-7,5,14);ctx.restore()}
    ctx.fillStyle=(Date.now()/150|0)%2?'#ef4444':'#3b82f6';ctx.fillRect(x-2,y-2,5,5);
  }
}
/* ---- car sheds: repair your parked car, or buy another ---- */
const CAR_SHOP=[['sedan','SEDAN',300],['taxi','TAXI',500],['van','VAN',650],['sports','SPORTS CAR',900],['truck','TRUCK',1000],['heli','HELICOPTER',2500],['moto','MOTORBIKE',250],['pickup','PICKUP',700],['jeep','JEEP',800],['limo','LIMO',1800],['tractor','TRACTOR',600],['roadster','ROADSTER',1400],['muscle','MUSCLE CAR',1600],['suv','SUV',1200],['exodus','SMART SUPERCAR',45000]];
const VNAME={sedan:'LOK M12',taxi:'LOK T4 CAB',sports:'VEYRA S9',van:'HAULO V6',truck:'BRONT K18',bus:'CIVIA B40',boat:'MARLO 22',speedboat:'MARLO JET R',ferry:'MARLO LINER',plane:'AERIS P7',heli:'AERIS H2',train:'CIVIA RAIL',moto:'ZIPP R3',pickup:'TARO X5',jeep:'RUGO 4X',limo:'MONARCH L8',tractor:'OKA F60',trailer:'BRONT HX90',caterpillar:'KODA D9',crane:'KODA LC50',roadster:'VEYRA ARIA',muscle:'LOK BRUTA V8',suv:'MONARCH G5',exodus:'EXODUS M9'};
const vname=t=>VNAME[t]||t.toUpperCase();
/* more cars: each borrows a base model's handling and art */
const isExo=t=>String(t).startsWith('exodus');
for(const[t,base,name,value,speed,len,w]of[
  ['hatch','roadster','TARO PIXO',600,3.4,18,2],['gt','sports','VEYRA GT',3200,4.6,22,1],['offroad','suv','RUGO RAPTOR',2400,3.7,25,1],
  ['lux','muscle','MONARCH S10',5200,3.9,27,1],['exodus7','exodus','EXODUS M7',28000,4.7,24,0],['exodusx','exodus','EXODUS MX',70000,5.6,27,0],
  ['wagon','suv','LOK ESTATE E5',1100,3.2,26,1],['buggy','jeep','RUGO DUNE',900,3.5,20,1],['hearse','limo','MONARCH SOLACE',1500,2.6,32,1],
  ['racer','sports','VEYRA RS-R',9000,5,22,1],['classic','muscle','LOK 1969',4200,3.6,25,1],['cabrio','roadster','TARO SUNDAY',1300,3.7,21,1],
  ['monster','pickup','BRONT CRUSHER',7500,3,30,0],['minibus','van','CIVIA SHUTTLE',1400,2.7,30,2]]){
  VT[t]={...VT[base],len,w};for(const T of[PMAX,FUEL_CAP,FUEL_BURN,CAR_VALUE,CAR_HP,MASS,TOUGH,TURN])T[t]=T[base];
  PMAX[t]=speed;CAR_VALUE[t]=value;VNAME[t]=name;DRAWX[t]=DRAWX[base];CAR_SHOP.push([t,isExo(t)?'SMART SUPERCAR':'CAR',value]);
  for(let i=0;i<w;i++)VT_LIST.push(t);
}
/* own art for the models that used to borrow; if the sheet is missing they fall back to the base model */
const RACERS=Array.from({length:16},(_,i)=>'racer'+i);
for(const[t,base]of[['hatch','roadster'],['gt','sports'],['offroad','suv'],['lux','muscle'],['exodus7','exodus'],['exodusx','exodus'],['wagon','suv'],['buggy','jeep'],['hearse','limo'],['racer','sports'],['classic','muscle'],['cabrio','roadster'],['monster','pickup'],['minibus','van']]){
  const old=DRAWX[base];
  DRAWX[t]=(x,y,a,t2,col,br,nos,alt)=>{if(vSpr(t==='racer'?vNear(RACERS,col):t,x,y,a,VT[t].len+2,br,nos))return;if(old)old(x,y,a,base,col,br,nos,alt);else drawVehicle(x,y,a,base,col,br,nos,alt)};
}
const CAR_SCALE=1.35;                              // one knob for road vehicles: picture and crash box grow together
for(const t in VT)if(!['boat','speedboat','ferry','plane','heli','train'].includes(t))VT[t]={...VT[t],len:Math.round(VT[t].len*CAR_SCALE),wid:Math.round(VT[t].wid*CAR_SCALE)};
for(const k in ptsCache)delete ptsCache[k];
function carSpotNear(x,y,t){                    // somewhere outside the shed a new car fits
  const C=[];for(let dy=10;dy<=150;dy+=8)for(let dx=-130;dx<=130;dx+=8)C.push([x+dx,y+dy]);
  C.sort((p,q)=>Math.hypot(p[0]-x,(p[1]-y)*.8)-Math.hypot(q[0]-x,(q[1]-y)*.8));
  for(const[px,py]of C)for(const a of[0,Math.PI]){
    if(hitCar(px,py,a,t))continue;
    const hl=VT[t].len/2;let onRail=false;                               // never park on the tracks
    for(const e of[-hl,0,hl])if(isRail(Math.floor((px+Math.cos(a)*e)/TILE),Math.floor((py+Math.sin(a)*e)/TILE)))onRail=true;
    if(onRail)continue;
    if(Math.hypot(px-player.x,py-player.y)<26)continue;
    let ok=true;
    for(const o of statics)if(Math.hypot(o.x-px,o.y-py)<30){ok=false;break}
    if(ok)for(const v of traffic)if(Math.hypot(v.x-px,v.y-py)<34){ok=false;break}
    if(ok)return{x:px,y:py,a};
  }
  return null;
}
function buyCar(t,pr,n){
  const spot=carSpotNear(n.x,n.y,t);
  if(!spot){flash('NO ROOM TO PARK IT HERE');return}
  money-=pr;
  const c={x:spot.x,y:spot.y,a:spot.a,t,col:t==='taxi'?'#f1c40f':BODY_COLS[(Math.random()*BODY_COLS.length)|0],id:++carSeq,hp:carMax(t),fuel:100,hot:false};
  statics.push(c);parked=c;capStatics();           // your new car is the one the pointer finds
  closeShop();flash('NEW '+vname(t)+' PARKED OUTSIDE');
}
function garageRows(n){
  const R=[],c=parked,near=c&&Math.hypot(c.x-n.x,c.y-n.y)<14*TILE;
  const mx=c?carMax(c.t):1,hp=c?(c.hp===undefined?mx:c.hp):0,miss=Math.max(0,mx-hp),cost=Math.max(10,Math.round(miss*.9));
  const note=name=>R.push({kind:'act',name,price:0,ok:false,fn:()=>{}});
  if(!c)note('NO CAR TO FIX');
  else if(!near)note('PARK YOUR CAR CLOSER');
  else if(miss<1)note('YOUR CAR IS IN SHAPE');
  else R.push({kind:'act',name:'FIX CAR ('+Math.round(hp/mx*100)+'%)',price:cost,fn:()=>{money-=cost;c.hp=mx;flash('CAR FIXED UP')}});
  if(c&&near){
    const cap=FUEL_CAP[c.t];
    if(cap){
      const fu=c.fuel===undefined?100:c.fuel,fc=Math.max(1,Math.round((100-fu)/100*cap*FUEL_PRICE));
      if(fu>=99)note('FUEL TANK IS FULL');
      else R.push({kind:'act',name:'FILL TANK ('+Math.round(fu)+'%)',price:fc,fn:()=>{money-=fc;c.fuel=100;flash('TANK FILLED')}});
    }
    const sp=carSellPrice(c);
    R.push({kind:'act',name:(isExo(c.t)&&c.hot?'(TRACKED) ':'')+'SELL '+vname(c.t)+' +$'+sp+' ('+Math.round(hp/mx*100)+'%'+(c.hot?', HOT':'')+')',price:0,fn:()=>{if(isExo(c.t)&&c.hot){flash('NOBODY WILL BUY A TRACKED EXODUS');return}
      money+=sp;const i=statics.indexOf(c);if(i>=0)statics.splice(i,1);if(parked===c)parked=null;flash('SOLD FOR $'+sp)}});
  }
  for(const[t,nm,pr]of CAR_SHOP)R.push({kind:'act',name:'BUY '+vname(t)+' ('+nm+')',price:pr,fn:()=>buyCar(t,pr,n)});
  return R;
}
function abandonVehicle(){                                            // you walk away from whatever you were driving
  if(mode!=='car')return;
  if(player.ct==='train')exitTrain();
  else if(!player.air){const me={x:player.x,y:player.y,a:player.a,t:player.ct,col:player.cc,id:player.cid,hp:player.chp,fuel:player.fuel,hot:player.hot};parked=me;statics.push(me);capStatics()}
  player.air=false;player.nitroOn=false;mode='foot';
}

/* ---- taxi fares: drive a taxi, pick up passengers, get paid ---- */
let fare=null,fareT=15;
function clearFareMark(){for(let i=marks.length-1;i>=0;i--)if(marks[i].fare)marks.splice(i,1);if(!marks.find(m=>m.id===activeMark))activeMark=marks.length?marks[marks.length-1].id:null}
function fareMark(x,y,label){clearFareMark();const m={id:++carSeq,tx:Math.floor(x/TILE),ty:Math.floor(y/TILE),col:'#facc15',n:0,auto:true,fare:label};marks.push(m);activeMark=m.id}
function roadPointAround(cx,cy,r0,r1){for(let k=0;k<40;k++){const a=Math.random()*6.283,d=r0+Math.random()*(r1-r0),x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d;if(tTileOK(x,y))return{x,y}}return null}
function updateFare(dt){
  const taxi=mode==='car'&&player.ct==='taxi'&&!player.air&&wastedT<=0;
  if(!taxi){if(fare){fare=null;clearFareMark();flash('FARE CANCELLED')}return}
  const slow=Math.abs(player.v)<.8;
  if(!fare){
    if(wanted>0)return;
    fareT-=dt;if(fareT>0)return;
    const p=roadPointAround(player.x,player.y,200,500);if(!p){fareT=5;return}
    const q=roadPointAround(p.x,p.y,700,2200);if(!q){fareT=5;return}
    const nm=FN[(Math.random()*FN.length)|0].toUpperCase(),d=Math.hypot(q.x-p.x,q.y-p.y);
    fare={stage:'pickup',px:p.x,py:p.y,dx:q.x,dy:q.y,name:nm,fee:Math.round(8+d/14),t:0};
    fareMark(p.x,p.y,'PICKUP');flash('FARE: '+nm+' NEEDS A TAXI');return;
  }
  fare.t+=dt;
  if(fare.stage==='pickup'){
    if(Math.hypot(player.x-fare.px,player.y-fare.py)<40&&slow){fare.stage='ride';fare.t=0;fareMark(fare.dx,fare.dy,'DROP-OFF');flash(fare.name+' ABOARD. $'+fare.fee+' FARE')}
    else if(fare.t>180){fare=null;clearFareMark();fareT=12;flash('THE PASSENGER GAVE UP')}
  }else if(Math.hypot(player.x-fare.dx,player.y-fare.dy)<44&&slow){
    const tip=(player.chp/carMax(player.ct)>.8)?Math.round(fare.fee*.2):0,pay=fare.fee+tip;
    money+=pay;gainXp(4);flash('FARE PAID $'+pay+(tip?' (TIP $'+tip+')':''));
    if(Math.random()<.2)addNews('PLAYER\'S TAXI DELIVERS A PASSENGER IN '+CITY[curCity]);
    fare=null;clearFareMark();fareT=8+Math.random()*10;
  }
}
function drawFuelRow(hy){
  if(mode!=='car'||FUEL_BURN[player.ct]===undefined)return hy;
  const f=Math.max(0,Math.min(1,player.fuel/100)),low=f<.15,blink=low&&(Date.now()/250|0)%2;
  hudPct('FUEL',f,hy+1,blink?'#ef4444':'#8f96a5',low?(blink?'#ef4444':'#b45309'):'#fbbf24');
  return hy+14;
}
