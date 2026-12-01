// 沿真实轮廓生成软胶浮雕法线。只在贴图烘焙时计算，动画继续复用原贴图。
Blob.prototype.sculpt = function(canvas, radius) {
  const size = canvas.width, res = Math.min(224, size), scale = res / size;
  const mask = document.createElement('canvas'); mask.width = mask.height = res;
  const m = mask.getContext('2d', {willReadFrequently:true});
  m.translate(res/2,res/2);
  m.scale(scale,scale);
  const r = radius;
  m.fillStyle = '#fff';
  if (this.style === 'crispy') m.fill(this.crispyPath(r));
  else if (this.photo && this.photoCutout) {
    m.save(); m.setTransform(1,0,0,1,0,0); m.drawImage(canvas,0,0,res,res);
    m.globalCompositeOperation='source-in'; m.fillRect(0,0,res,res); m.restore();
  }
  else if (this.photo) { Blob.tracePhotoShape(m,r,this.photoShape); m.fill(); }
  else {
    m.beginPath(); m.arc(0,0,r,0,TAU);
    for(const n of this.nubs){m.moveTo((n.x+n.r)*r,n.y*r);m.arc(n.x*r,n.y*r,n.r*r,0,TAU);}
    m.fill();
  }
  const alpha = m.getImageData(0,0,res,res).data;
  const distance = new Float32Array(res*res);
  for(let i=0;i<distance.length;i++) distance[i]=alpha[i*4+3]>127?1e6:0;
  // 精确欧氏距离变换，避免近似八方向距离造成放射状高光分区。
  const f=new Float32Array(res),out=new Float32Array(res),v=new Int32Array(res),z=new Float64Array(res+1);
  function edt(){
    let k=0;v[0]=0;z[0]=-Infinity;z[1]=Infinity;
    for(let q=1;q<res;q++){
      let s;
      do{s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*(q-v[k]));if(s<=z[k])k--;else break;}while(k>=0);
      k++;v[k]=q;z[k]=s;z[k+1]=Infinity;
    }
    k=0;for(let q=0;q<res;q++){while(z[k+1]<q)k++;out[q]=(q-v[k])**2+f[v[k]];}
  }
  for(let y=0;y<res;y++){for(let x=0;x<res;x++)f[x]=distance[y*res+x];edt();for(let x=0;x<res;x++)distance[y*res+x]=out[x];}
  let maximum=1;
  for(let x=0;x<res;x++){for(let y=0;y<res;y++)f[y]=distance[y*res+x];edt();for(let y=0;y<res;y++){const d=Math.sqrt(out[y]);distance[y*res+x]=d;maximum=Math.max(maximum,d);}}
  const height = new Float32Array(distance.length);
  for(let i=0;i<height.length;i++){const q=Math.min(1,distance[i]/(maximum*1.08));height[i]=Math.sqrt(q*(2-q));}
  // 平滑距离变换的网格方向，避免高光显出放射条纹或阶梯纹。
  const temp=new Float32Array(height.length),weights=[1,6,15,20,15,6,1];
  for(let pass=0;pass<2;pass++){
    for(let y=0;y<res;y++)for(let x=0;x<res;x++){
      let sum=0;for(let k=-3;k<=3;k++)sum+=height[y*res+Math.max(0,Math.min(res-1,x+k))]*weights[k+3];temp[y*res+x]=sum/64;
    }
    for(let y=0;y<res;y++)for(let x=0;x<res;x++){
      let sum=0;for(let k=-3;k<=3;k++)sum+=temp[Math.max(0,Math.min(res-1,y+k))*res+x]*weights[k+3];height[y*res+x]=sum/64;
    }
  }
  const context=canvas.getContext('2d'), frame=context.getImageData(0,0,size,size), pixels=frame.data;
  const matte=this.style==='slime', photo=!!this.photo;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const mx=Math.min(res-2,Math.max(1,Math.floor(x*scale))),my=Math.min(res-2,Math.max(1,Math.floor(y*scale))),i=my*res+mx,p=(y*size+x)*4;
    if(!alpha[i*4+3]||!pixels[p+3])continue;
    let nx=(height[i-1]-height[i+1])*maximum*.65,ny=(height[i-res]-height[i+res])*maximum*.65,nz=1;
    // 圆球以连续球面法线为主，避免凸起交界产生不自然的折痕。
    if(this.style==='balloon'||this.style==='slime'){
      nx=(x-size/2)/radius*.84;ny=(y-size/2)/radius*.84;
      nz=Math.sqrt(Math.max(.035,1-nx*nx-ny*ny));
    }
    const length=Math.hypot(nx,ny,nz);nx/=length;ny/=length;nz/=length;
    const diffuse=Math.max(0,-.42*nx-.56*ny+.714*nz);
    const spec=Math.pow(Math.max(0,-.23*nx-.31*ny+.922*nz),matte?18:32)*(matte?.08:photo?.14:.18);
    const rim=Math.pow(1-nz,3)*Math.max(0,nx*.5+ny*.65)*.25;
    const light=.84+diffuse*.26;
    for(let k=0;k<3;k++)pixels[p+k]=Math.min(255,pixels[p+k]*light+(spec+rim)*245);
  }
  context.putImageData(frame,0,0);
  // 同一轮廓向下延伸成薄厚边，照片不再像一张平面贴纸。
  const side=document.createElement('canvas');side.width=side.height=res;
  const sc=side.getContext('2d');sc.drawImage(mask,0,0);sc.globalCompositeOperation='source-in';sc.fillStyle=U.shade(this.color,-.22);sc.fillRect(0,0,res,res);
  context.save();context.setTransform(1,0,0,1,0,0);context.globalCompositeOperation='destination-over';
  const depth=Math.max(2,Math.round(radius*(matte?.035:.065)));
  for(let d=1;d<=depth;d++)context.drawImage(side,d*.35,d,size,size);
  context.restore();
};
