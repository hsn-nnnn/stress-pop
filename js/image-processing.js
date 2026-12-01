// 纯像素处理，不上传图片，也不依赖外部模型。
const ImageProcessing = {
  background(data, width, height) {
    const bins = new Map(); let samples = 0;
    const sample = (x,y) => {
      const i=(y*width+x)*4;if(data[i+3]<32)return;
      const key=(data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4);
      const b=bins.get(key)||[0,0,0,0];b[0]++;b[1]+=data[i];b[2]+=data[i+1];b[3]+=data[i+2];bins.set(key,b);samples++;
    };
    const step=Math.max(1,Math.floor((width+height)/600));
    for(let x=0;x<width;x+=step){sample(x,0);sample(x,height-1);}
    for(let y=0;y<height;y+=step){sample(0,y);sample(width-1,y);}
    const best=[...bins.values()].sort((a,b)=>b[0]-a[0])[0];
    return best?{color:best.slice(1).map(v=>Math.round(v/best[0])),confidence:best[0]/samples}:{color:[255,255,255],confidence:0};
  },
  remove(data,width,height,color,tolerance=28,feather=12,connected=true,seed=null) {
    const out=new Uint8ClampedArray(data),count=width*height;
    const seen=new Uint8Array(count),queue=new Int32Array(count);
    const dist=i=>Math.hypot(data[i*4]-color[0],data[i*4+1]-color[1],data[i*4+2]-color[2])/Math.sqrt(3);
    const limit=tolerance+feather;let tail=0,removed=0;
    const add=i=>{if(i<0||i>=count||seen[i])return;seen[i]=1;if(data[i*4+3]<8||dist(i)<=limit)queue[tail++]=i;};
    if(connected){
      for(let x=0;x<width;x++){add(x);add((height-1)*width+x);}
      for(let y=0;y<height;y++){add(y*width);add(y*width+width-1);}
      if(seed)add(Math.min(height-1,Math.max(0,seed.y|0))*width+Math.min(width-1,Math.max(0,seed.x|0)));
    }else for(let i=0;i<count;i++)add(i);
    for(let head=0;head<tail;head++){
      const p=queue[head],i=p*4,d=dist(p),alpha=feather?Math.max(0,Math.min(1,(d-tolerance)/feather)):(d<=tolerance?0:1);
      if(data[i+3]>=8&&alpha<1){
        out[i+3]=Math.round(data[i+3]*alpha);removed++;
        // 仅对原本不透明的软边去除背景染色，减少白色轮廓。
        if(alpha>.03&&data[i+3]>250)for(let k=0;k<3;k++)out[i+k]=Math.max(0,Math.min(255,(data[i+k]-color[k]*(1-alpha))/alpha));
      }
      if(connected){const x=p%width;if(x)add(p-1);if(x<width-1)add(p+1);add(p-width);add(p+width);}
    }
    return {data:out,removed};
  }
};
