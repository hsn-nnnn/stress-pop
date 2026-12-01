// 自定义捏捏的裁剪轮廓与五种实际动画。工坊预览、游戏共用同一实现。
Blob.EFFECTS = [
  {key:'burst',name:'破开',icon:'✦',life:.66,description:'破开：捏捏从中心嘭地炸开，原本的图片或文字碎片向四周飞散。'},
  {key:'squash',name:'捏扁',icon:'▰',life:.82,description:'捏扁：捏捏被从上往下压扁，向两侧摊成薄薄一片，再慢慢消失。'},
  {key:'crack',name:'碎裂',icon:'◇',life:.94,description:'碎裂：表面先出现裂缝，接着裂成带有原图案的小块，分开、翻转并落下。'},
  {key:'melt',name:'融化',icon:'◒',life:1.18,description:'融化：捏捏从顶部向下塌成糖浆，边缘流下小滴，最后摊成一小滩。'},
  {key:'crumple',name:'揉皱',icon:'✿',life:1.02,description:'揉皱：图案沿折痕皱起来，边缘向中心收拢，最后揉成一个小纸团。'}
];
Blob.PHOTO_SHAPES = [
  {key:'circle',name:'圆形',description:'经典圆形，主体自然居中，像一枚圆滚滚的软胶贴纸。'},
  {key:'cloud',name:'云朵',description:'几朵圆圆的小云瓣连成轮廓，像一团蓬松的棉花糖。'},
  {key:'flower',name:'花朵',description:'五瓣圆润的小花，为图片加上一圈柔软、起伏的花边。'},
  {key:'rounded',name:'圆角方形',description:'保留更多图片细节，四个角像软枕头一样圆润。'},
  {key:'oval',name:'椭圆',description:'横向舒展的圆润轮廓，适合主体较宽的照片或图案。'},
  {key:'pill',name:'软糖',description:'两端半圆的软糖轮廓，边界平滑，像一颗胖乎乎的小胶囊。'}
];
Blob.tracePhotoShape = function(ctx,r,key='circle') {
  ctx.beginPath();
  if (key==='cutout') ctx.rect(-r,-r,r*2,r*2);
  else if (key==='rounded') ctx.roundRect(-r*.87,-r*.87,r*1.74,r*1.74,r*.33);
  else if(key==='pill') ctx.roundRect(-r,-r*.62,r*2,r*1.24,r*.62);
  else if(key==='oval') ctx.ellipse(0,0,r,r*.74,0,0,TAU);
  else if(key==='cloud') {
    ctx.moveTo(-r*.72,r*.49);
    ctx.bezierCurveTo(-r*1.12,r*.45,-r*1.12,-r*.12,-r*.7,-r*.22);
    ctx.bezierCurveTo(-r*.75,-r*.69,-r*.22,-r*.88,r*.03,-r*.54);
    ctx.bezierCurveTo(r*.29,-r*.96,r*.9,-r*.65,r*.75,-r*.26);
    ctx.bezierCurveTo(r*1.12,-r*.14,r*1.08,r*.48,r*.7,r*.5);
    ctx.bezierCurveTo(r*.34,r*.57,-r*.38,r*.6,-r*.72,r*.49);
  } else if(key==='flower') {
    for(let i=0;i<=120;i++) {
      const a=i/120*TAU-Math.PI/2,rad=r*(.8+.15*Math.cos(5*(a+Math.PI/2)));
      const x=Math.cos(a)*rad,y=Math.sin(a)*rad;
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
  } else ctx.arc(0,0,r,0,TAU);
  ctx.closePath();
};

Blob.prototype.initCustomCrush = function(kind) {
  this.customFx=kind;
  this.crushLife=Blob.EFFECTS.find(e=>e.key===kind).life;
  this.effectPieces=[];
  if(kind==='burst') {
    for(let i=0;i<12;i++) {
      const a=i/12*TAU,b=(i+1)/12*TAU;
      this.effectPieces.push({points:[[0,0],[Math.cos(a)*1.8,Math.sin(a)*1.8],[Math.cos(b)*1.8,Math.sin(b)*1.8]],cx:Math.cos((a+b)/2)*.65,cy:Math.sin((a+b)/2)*.65,spin:U.rand(-2,2)});
    }
  }
  if(kind==='crack') {
    const grid=[];
    for(let y=0;y<4;y++)for(let x=0;x<4;x++)grid.push([-1.5+x+(x>0&&x<3?U.rand(-.2,.2):0),-1.5+y+(y>0&&y<3?U.rand(-.2,.2):0)]);
    for(let y=0;y<3;y++)for(let x=0;x<3;x++) {
      const points=[grid[y*4+x],grid[y*4+x+1],grid[(y+1)*4+x+1],grid[(y+1)*4+x]];
      this.effectPieces.push({points,cx:x-1,cy:y-1,spin:U.rand(-1.7,1.7)});
    }
    this.crackedSprite=document.createElement('canvas');
    this.crackedSprite.width=this.sprite.width;this.crackedSprite.height=this.sprite.height;
    const c=this.crackedSprite.getContext('2d'),D=this.sprite.width/2,unit=D/(this.pad||Blob.PAD);
    c.drawImage(this.sprite,0,0);c.globalCompositeOperation='source-atop';
    c.strokeStyle='rgba(255,245,255,.88)';c.lineWidth=Math.max(1.5,unit*.022);
    for(const piece of this.effectPieces){c.beginPath();piece.points.forEach(([x,y],i)=>i?c.lineTo(D+x*unit,D+y*unit):c.moveTo(D+x*unit,D+y*unit));c.closePath();c.stroke();}
  }
  if(kind==='crumple') {
    this.foldSprites=['rgba(64,26,81,.25)','rgba(255,249,255,.2)'].map(color=>{
      const cv=document.createElement('canvas');cv.width=this.sprite.width;cv.height=this.sprite.height;
      const c=cv.getContext('2d');c.drawImage(this.sprite,0,0);c.globalCompositeOperation='source-atop';c.fillStyle=color;c.fillRect(0,0,cv.width,cv.height);return cv;
    });
    this.foldGrid=[];
    for(let y=0;y<=4;y++)for(let x=0;x<=4;x++)this.foldGrid.push({x:x/4*2-1,y:y/4*2-1,jx:U.rand(-.065,.065),jy:U.rand(-.065,.065)});
  }
};

// 从原贴图取三角面，映射到折叠后的顶点，文字/照片也会随折痕变形。
Blob.warpTriangle = function(ctx,image,src,dst) {
  const [s0,s1,s2]=src,[d0,d1,d2]=dst;
  const x1=s1[0]-s0[0],y1=s1[1]-s0[1],x2=s2[0]-s0[0],y2=s2[1]-s0[1],det=x1*y2-x2*y1;
  if(Math.abs(det)<.001)return;
  const dx1=d1[0]-d0[0],dy1=d1[1]-d0[1],dx2=d2[0]-d0[0],dy2=d2[1]-d0[1];
  const a=(dx1*y2-dx2*y1)/det,b=(dy1*y2-dy2*y1)/det,c=(dx2*x1-dx1*x2)/det,d=(dy2*x1-dy1*x2)/det;
  ctx.save();ctx.beginPath();ctx.moveTo(...d0);ctx.lineTo(...d1);ctx.lineTo(...d2);ctx.closePath();ctx.clip();
  ctx.transform(a,b,c,d,d0[0]-a*s0[0]-c*s0[1],d0[1]-b*s0[0]-d*s0[1]);
  ctx.drawImage(image,0,0);
  ctx.restore();
};

Blob.prototype.drawCustomCrush = function(ctx) {
  const p=this.crushP,r=this.r*this.scale,D=r*(this.pad||Blob.PAD),image=this.sprite,kind=this.customFx;
  const ease=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
  ctx.save();ctx.translate(this.x,this.y);
  if(kind==='burst'||kind==='crack') {
    const q=kind==='burst'?ease(p):Math.max(0,(p-.16)/.84);
    ctx.globalAlpha=p<.65?1:Math.max(0,(1-p)/.35);
    for(const piece of this.effectPieces) {
      const dx=piece.cx*r*q*(kind==='burst'?2.2:.7);
      const dy=kind==='burst'?piece.cy*r*q*2.2:piece.cy*r*q*.35+r*q*q*2.1;
      ctx.save();ctx.translate(dx,dy);ctx.translate(piece.cx*r,piece.cy*r);ctx.rotate(piece.spin*q);ctx.translate(-piece.cx*r,-piece.cy*r);
      ctx.beginPath();piece.points.forEach(([x,y],i)=>i?ctx.lineTo(x*r,y*r):ctx.moveTo(x*r,y*r));ctx.closePath();ctx.clip();
      ctx.drawImage(kind==='crack'?this.crackedSprite:image,-D,-D,D*2,D*2);
      // 裂缝先出现、再分离；这里是原图本身的碎块，不再使用白色占位碎屑。
      ctx.restore();
    }
  } else if(kind==='squash') {
    const e=ease(p/.45),sx=1+.68*e,sy=1-.82*e;
    ctx.globalAlpha=p<.68?1:(1-p)/.32;
    ctx.translate(0,r*(1-sy));ctx.scale(sx,sy);ctx.drawImage(image,-D,-D,D*2,D*2);
  } else if(kind==='melt') {
    const e=Math.pow(p,1.2),sx=1+.4*e,sy=1-.9*e;
    ctx.globalAlpha=p<.78?1:(1-p)/.22;
    // 把图像从上向下压成一滩，底边保持不动。
    ctx.save();ctx.translate(0,r*(1-sy));ctx.scale(sx,sy);ctx.drawImage(image,-D,-D,D*2,D*2);ctx.restore();
    // 下缘拉出圆润的糖浆流与液滴，图案本体逐渐塌平。
    for(let i=0;i<9;i++) {
      const offset=(i-4)/5*r,drop=Math.sin(i*2.3)*.23+.46;
      const w=r*.14,top=r*(1-.5*sy)-r*.14,h=(r*.18+drop*r*e)*Math.sin(Math.min(1,p*3)*Math.PI/2);
      if(h<1)continue;
      ctx.save();ctx.beginPath();ctx.roundRect(offset-w/2,top,w,h,w/2);
      const syrup=ctx.createLinearGradient(offset-w/2,0,offset+w/2,0);
      syrup.addColorStop(0,U.shade(this.color,.18));syrup.addColorStop(1,this.color);
      ctx.fillStyle=syrup;ctx.fill();
      if(p>.2){ctx.beginPath();ctx.ellipse(offset,top+h,w*.55,w*.75,0,0,TAU);ctx.fill();}
      ctx.restore();
    }
  } else if(kind==='crumple') {
    const e=ease(p/.88),k=1-.53*e,size=image.width;
    ctx.globalAlpha=p<.8?1:(1-p)/.2;ctx.rotate(Math.sin(p*18)*.09*(1-p));
    const src=this.foldGrid.map(v=>[(v.x+1)*size/2,(v.y+1)*size/2]);
    const dst=this.foldGrid.map((v,i)=>[(v.x*k+v.jx*e+Math.sin(i*2.5)*.025*e)*D,(v.y*k+v.jy*e+Math.cos(i*1.9)*.025*e)*D]);
    for(let y=0;y<4;y++)for(let x=0;x<4;x++) {
      const a=y*5+x,b=a+1,c=a+5,d=c+1;
      const dark=p>.07?this.foldSprites[0]:image,light=p>.07?this.foldSprites[1]:image;
      Blob.warpTriangle(ctx,(x+y)%2?dark:light,[src[a],src[b],src[c]],[dst[a],dst[b],dst[c]]);
      Blob.warpTriangle(ctx,(x+y)%2?light:dark,[src[b],src[d],src[c]],[dst[b],dst[d],dst[c]]);
    }
  }
  ctx.restore();
};
Blob.photoContains = function(x,y,key){
  if(!Blob._shapeHitContext)Blob._shapeHitContext=document.createElement('canvas').getContext('2d');
  const c=Blob._shapeHitContext;Blob.tracePhotoShape(c,1,key);return c.isPointInPath(x,y);
};
Blob.triggerCustomEffect = function(blob,effects,key) {
  const kind=Blob.EFFECTS.some(effect=>effect.key===key)?key:'burst';
  const color=blob.photo?(Blob.CUSTOM.avg||blob.color):blob.color;
  blob.crush(kind);
  if(kind==='burst')effects.pop(blob.x,blob.y,blob.r*blob.scale,color);
  if(kind==='squash')effects.squash(blob.x,blob.y,blob.r*blob.scale,color);
};
