/* Supplied Inkveil relic activation artwork and animation routines. */

  const TAU = Math.PI * 2;
  const INK = '#211926', RED = '#8c1c38', WINE = '#4c1730';
  const PAPER = '#ffe4b6', GOLD = '#bf8c45', PLUM = '#5e475d';
  const PI = Math.PI;
  const durations = [1.15,1.15,1.35,1.30,1.25,1.35,1.05,1.20,1.40,1.30,1.35,1.05,1.55,1.65,1.65,1.45,1.65,1.45];
  const labels = [
    'Gotas al jugador','Corte de tinta carmesí','Eco del disparo','La copia sale de la grieta',
    'La tinta se extiende','El reloj se detiene','Marca sobre el objetivo','Sello al recoger',
    'Señuelo en el origen del dash','Hilos entre objetivos','El papel se pliega en escudo','Espinas al recibir daño',
    'Tres gotas regresan al jugador','Un doble repite el ataque','Congelación y estallido',
    'El objetivo se convierte en sellos','Los hilos tiran del grupo','El escudo se rompe en espinas'
  ];
  const bounded = n => Math.max(0,Math.min(1,n));
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = t => 1-(1-bounded(t))**3;
  const smooth = t => bounded(t)**2*(3-2*bounded(t));
  const windowAt = (s,start,end,attack=.10,release=.22) => bounded((s-start)/attack)*bounded((end-s)/release);
  const noise = i => {
    const x = Math.sin(i*78.233+1.28)*43264.123;
    return x-Math.floor(x);
  };
  const defaults = {player:[151,164],target:[280,125],origin:[110,175],links:[[280,125],[331,179],[248,207]],axis:-.35};

  function paint(ctx, art, id, seconds, points=defaults, power=1){
    const t=seconds;
    if(!Number.isFinite(t)||t<0||t>=durations[id])return;
    const p=points.player, q=points.target, o=points.origin, direction=points.axis;
    const amp=power;
    ctx.save();
    ctx.lineCap='round';
    ctx.lineJoin='round';

    function at(x,y,angle,alpha,fn){
      if(alpha<=0)return;
      ctx.save();
      ctx.globalAlpha*=bounded(alpha);
      ctx.translate(x,y);
      ctx.rotate(angle);
      fn();
      ctx.restore();
    }
    function stamp(key,x,y,w,h,angle=0,alpha=1){
      if(w<=0||h<=0||!art[key])return;
      at(x,y,angle,alpha,()=>ctx.drawImage(art[key],-w/2,-h/2,w,h));
    }
    function stroke(points, color, width){
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.strokeStyle=color;
      ctx.lineWidth=width;
      ctx.stroke();
    }
    function drop(x,y,r,angle,color,alpha=1){
      if(r<.2)return;
      at(x,y,angle,alpha,()=>{
        ctx.beginPath();
        ctx.moveTo(0,-2.5*r);
        ctx.bezierCurveTo(r*.25,-r,r,-r*.33,r,r*.42);
        ctx.bezierCurveTo(r,1.6*r,-r,1.5*r,-r,.42*r);
        ctx.bezierCurveTo(-r,-r*.4,-r*.26,-r,0,-2.5*r);
        ctx.fillStyle=color;
        ctx.fill();
        ctx.strokeStyle=INK;ctx.lineWidth=.75;ctx.stroke();
        if(r>2.3)stroke([[-.43*r,.47*r],[-.38*r,.87*r]],PAPER,.72);
      });
    }
    function dust(x,y,age,strength,count=16,color=INK){
      if(age<0||age>=.64)return;
      const f=bounded(age/.64);
      for(let k=0;k<count;k++){
        const a=k*2.399+.35*noise(k+id*9);
        const s=(.38+.62*noise(k*3+id))*strength*ease(f);
        const u=Math.cos(a),v=Math.sin(a);
        const xx=x+s*u,yy=y+s*v*.69+f*f*21;
        drop(xx,yy,(2+3*noise(k+44))*(1-.77*f),a-PI/2,k%5?color:PAPER,(1-f)**1.35);
      }
    }
    function shard(x,y,r,a,color,alpha){
      if(r<.2)return;
      at(x,y,a,alpha,()=>{
        ctx.beginPath();ctx.moveTo(-r*.7,-r*.23);ctx.lineTo(r,-r*.38);
        ctx.lineTo(r*.5,r*.5);ctx.lineTo(-r*.4,r*.27);ctx.closePath();
        ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1.1;ctx.strokeStyle=INK;ctx.stroke();
      });
    }
    function impact(key,x,y,since,size,ang=0,span=.52){
      if(since<0||since>=span)return;
      const v=since/span;
      const r=(.50+.50*ease(v))*size*amp;
      stamp(key,x,y,r,r*.70,ang,Math.min(1,(1-v)*3.5));
    }
    function halo(x,y,since,size,span,alpha=1){
      if(since<0||since>=span)return;
      const u=since/span;
      const r=(.14+.86*ease(u))*size*amp;
      stamp('aro',x,y,r,r*.58,u*.13,alpha*Math.min(1,(1-u)*4.6));
    }
    function seal(x,y,ref,since,w=74){
      if(since<0||since>=.54)return;
      const u=since/.54;
      stamp(ref,x,y-24*(1-ease(u)),w*(.67+ease(u)*.36),w*(.67+ease(u)*.36),-.12*(1-u),Math.min(1,(1-u)*3.8));
    }
    function emblem(key,x,y,size,begin,end,a=0){
      const fade=windowAt(t,begin,end,.13,.26);
      const scale=.81+.19*ease((t-begin)/.21);
      stamp(key,x,y,size*scale,size*scale,a,fade);
    }
    function silenceLines(x,y,r,since,duration){
      if(since<0||since>=duration)return;
      const u=ease(since/.25);
      const a=windowAt(since,0,duration,.1,.14);
      at(x,y,0,a,()=>{
        for(let i=0;i<12;i++){
          const angle=i*TAU/12;
          const dx=Math.cos(angle),dy=Math.sin(angle)*.66;
          stroke([[dx*(r-7)*u,dy*(r-7)*u],[dx*(r+7)*u,dy*(r+7)*u]],INK,4);
          stroke([[dx*(r-6)*u,dy*(r-6)*u],[dx*(r+4)*u,dy*(r+4)*u]],PAPER,1.3);
        }
      });
    }
    function tether(a,b,since,life,gauge=1,offset=0){
      if(since<0||since>=life)return;
      const u=ease(since/.26), alpha=windowAt(since,0,life,.12,.2);
      const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.max(1,Math.hypot(dx,dy));
      const points=[];
      for(let i=0;i<19;i++){
        const v=i/18*u;
        const bend=(Math.sin(v*TAU+since*8)*5+offset)*Math.sin(v*PI);
        points.push([a[0]+dx*v+dy/length*bend,a[1]+dy*v-dx/length*bend]);
      }
      at(0,0,0,alpha,()=>{
        stroke(points,INK,4.9*gauge);
        stroke(points,RED,2.7*gauge);
        const knot=points[Math.min(points.length-1,Math.floor((since*25)%points.length))];
        drop(knot[0],knot[1],4.6*gauge,1.3,RED,.9);
      });
    }
    function pullDrops(start,end,startAt,count,big){
      for(let k=0;k<count;k++){
        const u=(t-startAt-k*.054)/.50;
        if(u<0||u>=1)continue;
        const v=smooth(u),height=18+29*noise(k+19);
        const x=mix(start[0],end[0],v);
        const y=mix(start[1],end[1],v)-Math.sin(v*PI)*height+(noise(k+2)-.5)*19*(1-v);
        const a=Math.atan2(end[1]-start[1],end[0]-start[0])+PI/2;
        drop(x,y,(2.6+noise(k+22)*2.1)*(big?1.38:1),a,k%3?RED:WINE);
      }
    }
    function projectile(start,end,from,span,color,wide=false){
      const u=(t-from)/span;
      if(u<0||u>=1)return;
      const ax=mix(start[0],end[0],u),ay=mix(start[1],end[1],u)-Math.sin(u*PI)*10;
      const angle=Math.atan2(end[1]-start[1],end[0]-start[0]);
      const w=wide?120:84;
      stamp('rastro',ax-18*Math.cos(angle),ay-18*Math.sin(angle),w,wide?39:24,angle-.04,.92);
      drop(ax+8*Math.cos(angle),ay+8*Math.sin(angle),wide?5.2:3.7,angle+PI/2,color);
    }
    function copy(x,y,from,to,shadow=.84){
      const u=windowAt(t,from,to,.19,.25)*shadow;
      stamp('doble',x,y-32,88,88,0,u);
      stamp('rastro',x-15,y+6,74,26,.15,u*.72);
    }
    function plate(x,y,angle,size,f,color){
      const w=size;
      at(x,y,angle,f,()=>{
        ctx.beginPath();ctx.moveTo(-w*.39,-w*.40);ctx.lineTo(w*.29,-w*.43);ctx.lineTo(w*.44,-w*.20);
        ctx.lineTo(w*.35,w*.17);ctx.lineTo(.7,w*.47);ctx.lineTo(-w*.39,w*.17);ctx.closePath();
        ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=2.8;ctx.stroke();
        stroke([[-w*.34,-w*.31],[0,-w*.12],[w*.3,-w*.33]],'#b08466',1.2);
        stroke([[0,-w*.12],[0,w*.38]],RED,1.7);
      });
    }
    function scatter(x,y,since,count,range,style){
      if(since<0||since>=.72)return;
      const u=since/.72;
      for(let i=0;i<count;i++){
        const a=i*2.399;
        const l=range*(.42+noise(i+id*13)*.58)*ease(u);
        const dx=l*Math.cos(a),dy=l*.67*Math.sin(a)+u*u*22;
        if(style==='coin')stamp(7,x+dx,y+dy-18*Math.sin(u*PI),21-u*5,21-u*5,a+u*4,1-u);
        else shard(x+dx,y+dy,(5+3*noise(i))*(1-.5*u),a+u*4,i%4?PAPER:RED,1-u);
      }
    }

    switch(id){
      case 0:
        pullDrops(q,p,.07,6,false);
        impact('salpicadura',p[0],p[1]+2,t-.45,51);
        halo(p[0],p[1]+17,t-.48,92,.55,.58);
        for(let i=0;i<4;i++)drop(p[0]+(i-1.5)*10,p[1]-29-25*ease((t-.48)/.5),2.7,0,RED,windowAt(t,.48,1.13));
        break;
      case 1:
        emblem(1,q[0]-28,q[1]-39,45,0,.35,-.24);
        impact('corte',q[0],q[1]-4,t-.18,113,.20);
        impact('corte',q[0]+10,q[1]-7,t-.26,75,-.56,.44);
        dust(...q,t-.29,51,17,RED);
        break;
      case 2:
        emblem(2,p[0]-12,p[1]-42,52,0,.48);
        projectile(p,q,.20,.36,PAPER);
        projectile([p[0]-8,p[1]+9],[q[0],q[1]+8],.45,.36,RED);
        impact('fragmentos',q[0],q[1]+2,t-.80,87,-.18,.45);
        scatter(...q,t-.81,11,44,'paper');
        break;
      case 3:{
        const x=p[0]-38,y=p[1]-8;
        emblem(3,x,y-31,58,0,.55,-.09);
        impact('fragmentos',x,y-18,t-.26,76);
        scatter(x,y-18,t-.28,12,51,'paper');
        copy(x-11*ease((t-.26)/.5),y+24,.25,1.29);
        projectile([x,y],q,.59,.35,PAPER);
        dust(...q,t-.92,46,12,PLUM);
        break;
      }
      case 4:
        emblem(4,p[0]-27,p[1]-24,53,0,.64);
        halo(p[0],p[1]+10,t-.08,161,1.10);
        for(let i=0;i<9;i++){
          const a=i*TAU/9,r=67*ease((t-.11)/.51);
          const x=p[0]+Math.cos(a)*r,y=p[1]+13+Math.sin(a)*r*.54;
          drop(x,y-16*ease((t-.12)/.6),3+noise(i),a,INK,windowAt(t,.12,1.21,.28,.40));
        }
        break;
      case 5:
        emblem(5,p[0],p[1]-47,65,.01,.76,ease(t/.28)*PI);
        halo(p[0],p[1]+11,t-.31,188,.85);
        silenceLines(p[0],p[1]+9,66,t-.30,.93);
        for(const point of points.links.slice(0,2)){
          stamp('fragmentos',point[0],point[1]+8,58,38,0,windowAt(t,.30,1.21,.13,.26)*.76);
        }
        break;
      case 6:
        emblem(6,q[0],q[1]-40,59,.03,.71);
        halo(q[0],q[1]+9,t-.07,107,.85,.85);
        impact('corte',q[0],q[1]-4,t-.27,98,-.34);
        dust(...q,t-.38,54,13,RED);
        break;
      case 7:
        seal(q[0],q[1]-7,7,t-.08,56);
        halo(q[0],q[1]+6,t-.18,90,.64,.83);
        scatter(...q,t-.22,7,46,'coin');
        for(let i=0;i<3;i++){
          const u=(t-.33-i*.074)/.47;
          if(u<=0||u>=1)continue;
          const v=smooth(u);
          stamp(7,mix(q[0],p[0],v),mix(q[1],p[1],v)-26*Math.sin(u*PI),19,19,u*TAU,Math.min(1,(1-u)*4));
        }
        break;
      case 8:
        for(let i=0;i<3;i++){
          const f=ease((t-i*.057)/.28);
          stamp('rastro',mix(o[0],p[0],f)-i*11,mix(o[1],p[1],f),98,33,direction,windowAt(t,i*.057,.58+i*.05,.08,.27)*.66);
        }
        impact('salpicadura',o[0],o[1]+8,t-.15,69);
        copy(o[0],o[1]+18,.13,1.39,.78);
        emblem(8,o[0],o[1]-24,45,.21,1.23,-.12);
        break;
      case 9:
        emblem(9,p[0]-13,p[1]-36,50,0,.49);
        points.links.slice(1,3).forEach((b,i)=>{
          tether(q,b,t-.12,1.15,1.05,i===0?10:-11);
          halo(...b,t-.30,63,.73,.77);
          dust(...b,t-.37,27,8,RED);
        });
        impact('corte',q[0],q[1],t-.25,77,.29);
        break;
      case 10:
        for(let i=0;i<5;i++){
          const angle=i*TAU/5-PI/2+ease(t/.42)*.32,r=(66-27*ease(t/.38))*amp;
          plate(p[0]+r*Math.cos(angle),p[1]+r*Math.sin(angle),angle+PI/2,26,windowAt(t,.03,1.16,.31,.3),i%3?PAPER:'#c4a08c');
        }
        seal(p[0],p[1]-29,10,t-.28,59);
        halo(p[0],p[1]+16,t-.33,125,.82);
        break;
      case 11:
        impact('zarzas',p[0],p[1]+6,t-.07,137,-.08,.64);
        impact('corte',q[0],q[1],t-.26,96,direction,.54);
        dust(...q,t-.29,57,16,WINE);
        break;
      case 12:
        seal(q[0],q[1]-12,12,t-.08,76);
        impact('corte',q[0],q[1],t-.23,130,.20);
        dust(...q,t-.28,67,23,RED);
        pullDrops(q,p,.31,10,true);
        impact('salpicadura',p[0],p[1],t-.71,100,.34,.74);
        halo(p[0],p[1]+11,t-.69,170,.79);
        break;
      case 13:{
        const a=[p[0]-76,p[1]-14];
        emblem(13,a[0],a[1]-44,76,0,.54,-.11);
        impact('fragmentos',a[0],a[1],t-.28,119,-.19);
        copy(a[0]+17*ease((t-.29)/.75),a[1]+14,.25,1.64);
        projectile(p,q,.45,.37,PAPER,true);
        projectile(a,q,.75,.42,RED,true);
        impact('salpicadura',q[0],q[1],t-1.13,116,-.11);
        dust(...q,t-1.13,74,26,INK);
        break;
      }
      case 14:{
        const center=p;
        emblem(14,center[0],center[1]-55,80,.03,1.09);
        halo(...center,t-.23,223,.90);
        silenceLines(...center,86,t-.26,.92);
        [p,...points.links.slice(0,2)].forEach((pos,i)=>{
          const a=windowAt(t,.37+i*.034,1.06,.17,.20);
          stamp('fragmentos',pos[0],pos[1]+6,71,48,.17*i,a*.72);
        });
        impact('fragmentos',center[0],center[1],t-1.02,186,-.12,.61);
        impact('salpicadura',center[0],center[1],t-1.07,172,.15,.53);
        scatter(...center,t-1.05,18,96,'paper');
        break;
      }
      case 15:
        emblem(15,q[0],q[1]-53,85,.04,.80);
        halo(q[0],q[1]+8,t-.07,137,.91);
        impact('corte',q[0],q[1],t-.39,137,.15);
        impact('salpicadura',q[0],q[1],t-.48,113,-.22);
        scatter(...q,t-.50,12,79,'coin');
        dust(...q,t-.52,62,17,WINE);
        break;
      case 16:
        emblem(16,o[0],o[1]-51,77,0,.81);
        copy(o[0],o[1]+12,.14,1.64,.70);
        impact('zarzas',o[0],o[1]+5,t-.15,108,.08,.82);
        points.links.forEach((b,i)=>{
          tether([o[0],o[1]-25],b,t-.21-i*.045,1.38-i*.045,1.17,10*(i%2?1:-1));
          impact('corte',b[0],b[1],t-.69-i*.068,79,i*.55,.42);
          dust(...b,t-.74-i*.068,34,10,RED);
        });
        break;
      case 17:
        plate(p[0],p[1]+1,-.15,66,windowAt(t,.02,.46,.16,.085),PAPER);
        seal(p[0],p[1]-29,17,t-.04,80);
        impact('fragmentos',p[0],p[1]+8,t-.33,166,.13,.63);
        impact('zarzas',p[0],p[1]+9,t-.41,194,-.18,.81);
        scatter(p[0],p[1]+8,t-.39,18,102,'paper');
        dust(p[0],p[1]+8,t-.51,93,27,INK);
        break;
    }
    ctx.restore();
  }


export { paint };
