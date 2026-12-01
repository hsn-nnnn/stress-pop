// 可取消的图片编辑器，只有“应用处理结果”才会通知自定义工坊。
window.ImageTools = (() => {
  const $=id=>document.getElementById(id);
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  function makeSource(image,max=1024){
    const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height,k=Math.min(1,max/Math.max(w,h));
    const out=canvas(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));out.getContext('2d').drawImage(image,0,0,out.width,out.height);return out;
  }
  function encodeSource(image){
    const d=image.getContext('2d').getImageData(0,0,image.width,image.height).data;
    let transparent=false;for(let i=3;i<d.length;i+=4)if(d[i]<255){transparent=true;break;}
    return transparent?image.toDataURL('image/png'):image.toDataURL('image/jpeg',.87);
  }
  function alphaMask(image){
    const out=canvas(96,96),c=out.getContext('2d');c.drawImage(image,0,0,96,96);
    const d=c.getImageData(0,0,96,96).data,alpha=new Uint8Array(96*96);for(let i=0;i<alpha.length;i++)alpha[i]=d[i*4+3];return {size:96,alpha};
  }
  let root=null,source=null,pixels=null,result=null,mode='manual',points=[],closed=false,dragging=false,dragStart=null,moved=false,color=[255,255,255],seed=null,onApply=null,returnFocus=null,timer=0,parentId='customScreen';
  function message(text,error=false){$('imageEditorMessage').textContent=text;$('imageEditorMessage').classList.toggle('warn',error);}
  function path(c){c.beginPath();if(!points.length)return;c.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))c.lineTo(p.x,p.y);if(closed)c.closePath();}
  function draw(){
    const c=$('imageSource').getContext('2d');c.clearRect(0,0,source.width,source.height);c.drawImage(source,0,0);
    if(mode==='manual'&&points.length){
      c.save();
      if(closed){c.beginPath();c.rect(0,0,source.width,source.height);c.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))c.lineTo(p.x,p.y);c.closePath();c.fillStyle='#38203f88';c.fill('evenodd');}
      path(c);c.strokeStyle='#fff';c.lineWidth=Math.max(3,source.width/130);c.lineJoin=c.lineCap='round';c.stroke();
      c.strokeStyle='#b264ce';c.lineWidth=Math.max(1.5,source.width/260);c.stroke();
      if(!closed){c.fillStyle='#e698bd';c.beginPath();c.arc(points[0].x,points[0].y,Math.max(4,source.width/100),0,Math.PI*2);c.fill();}c.restore();
    }
  }
  function clearPreview(){result=null;const c=$('imageResult');c.getContext('2d').clearRect(0,0,c.width,c.height);$('imageApply').disabled=true;}
  function fitResult(raw){
    const c=raw.getContext('2d'),d=c.getImageData(0,0,raw.width,raw.height).data;
    let x0=raw.width,y0=raw.height,x1=-1,y1=-1,count=0;
    for(let y=0;y<raw.height;y++)for(let x=0;x<raw.width;x++)if(d[(y*raw.width+x)*4+3]>12){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++;}
    if(count<25)throw Error('没有留下足够的图片内容，请重新描边或减小容差。');
    const w=x1-x0+1,h=y1-y0+1,k=480/Math.max(w,h),out=canvas(512,512);
    out.getContext('2d').drawImage(raw,x0,y0,w,h,(512-w*k)/2,(512-h*k)/2,w*k,h*k);return out;
  }
  function preview(raw,text){
    try{result=fitResult(raw);const c=$('imageResult').getContext('2d');c.clearRect(0,0,512,512);c.drawImage(result,0,0);$('imageApply').disabled=false;message(text);}
    catch(error){clearPreview();message(error.message,true);}
  }
  function finish(){
    if(points.length<3){message('请至少描出三个点，围住你想保留的主体。',true);return;}
    let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}
    if(Math.abs(area)<40){message('描边区域太小，请围住图片主体后再完成。',true);return;}
    closed=true;draw();const raw=canvas(source.width,source.height),c=raw.getContext('2d');path(c);c.clip();c.drawImage(source,0,0);
    preview(raw,'已保留描边内的图片，外部变为透明。可以重新描边，或应用结果。');
  }
  function auto(){
    clearTimeout(timer);timer=0;if(!source||mode!=='auto')return;
    const tolerance=+$('imageTolerance').value,feather=+$('imageFeather').value;
    $('imageToleranceValue').textContent=tolerance;$('imageFeatherValue').textContent=feather;
    const processed=ImageProcessing.remove(pixels.data,source.width,source.height,color,tolerance,feather,$('imageConnected').checked,seed);
    const raw=canvas(source.width,source.height);raw.getContext('2d').putImageData(new ImageData(processed.data,source.width,source.height),0,0);
    if(!processed.removed){clearPreview();message('没有找到可去除的背景，请点击左图背景取色，或增大容差。',true);return;}
    preview(raw,'已去除匹配的背景。棋盘格代表透明区域；主体缺失时请减小容差。');
  }
  function queueAuto(){
    $('imageToleranceValue').textContent=$('imageTolerance').value;$('imageFeatherValue').textContent=$('imageFeather').value;
    clearPreview();clearTimeout(timer);timer=setTimeout(auto,70);
  }
  function setMode(next){
    clearTimeout(timer);mode=next;dragging=false;points=[];closed=false;clearPreview();
    $('imageManualSettings').hidden=mode!=='manual';$('imageAutoSettings').hidden=mode!=='auto';
    for(const b of root.querySelectorAll('[data-image-mode]'))b.setAttribute('aria-selected',String(b.dataset.imageMode===mode));
    $('imageSource').setAttribute('aria-label',mode==='manual'?'沿图片主体描边，或逐点圈选':'点击图片背景选择要去除的颜色');draw();
    if(mode==='auto')auto();else message('按住鼠标沿主体描一圈，松开自动闭合；也可逐点点击后按“完成描边”。');
  }
  function location(e){
    const r=$('imageSource').getBoundingClientRect(),k=Math.min(r.width/source.width,r.height/source.height);
    const x=(e.clientX-r.left-(r.width-source.width*k)/2)/k,y=(e.clientY-r.top-(r.height-source.height*k)/2)/k;
    return {x:Math.max(0,Math.min(source.width-1,x)),y:Math.max(0,Math.min(source.height-1,y)),inside:x>=0&&y>=0&&x<source.width&&y<source.height};
  }
  function close(){
    clearTimeout(timer);dragging=false;root.classList.remove('show');root.inert=true;
    if(root.contains(document.activeElement))document.activeElement.blur();root.setAttribute('aria-hidden','true');
    const parent=$(parentId);parent.inert=false;parent.setAttribute('aria-hidden','false');returnFocus?.focus({preventScroll:true});
    source=null;pixels=null;result=null;onApply=null;
  }
  function build(){
    root=$('imageEditor');if(root.dataset.built)return;root.dataset.built='true';
    root.querySelectorAll('[data-image-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.imageMode)));
    $('imageEditorClose').addEventListener('click',close);$('imageCancel').addEventListener('click',close);
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
    $('imageFinish').addEventListener('click',finish);
    $('imageRedraw').addEventListener('click',()=>{points=[];closed=false;clearPreview();draw();message('可以重新描边；松开鼠标后自动闭合。');});
    $('imageUndo').addEventListener('click',()=>{closed=false;points.pop();clearPreview();draw();message('已撤销最后一个描边点，可继续描边。');});
    $('imageDetect').addEventListener('click',()=>{const detected=ImageProcessing.background(pixels.data,source.width,source.height);color=detected.color;seed=null;$('imageColor').value='#'+color.map(v=>v.toString(16).padStart(2,'0')).join('');auto();if(detected.confidence<.3)message('边缘颜色不够统一，可以点击左图背景取色后再调整。');});
    $('imageColor').addEventListener('input',()=>{color=$('imageColor').value.match(/\w\w/g).map(v=>parseInt(v,16));seed=null;queueAuto();});
    $('imageTolerance').addEventListener('input',queueAuto);$('imageFeather').addEventListener('input',queueAuto);$('imageConnected').addEventListener('change',auto);
    $('imageApply').addEventListener('click',()=>{if(!result)return;const callback=onApply,output=result,outline=$('imageKeepOutline').checked;close();callback(output,outline);});
    const input=$('imageSource');
    input.addEventListener('pointerdown',e=>{
      if(e.button!==0||!source)return;const p=location(e);if(!p.inside)return;e.preventDefault();
      if(mode==='auto'){
        const i=((p.y|0)*source.width+(p.x|0))*4;if(pixels.data[i+3]<16){message('这里已经透明，请点击有颜色的背景区域。');return;}
        color=[pixels.data[i],pixels.data[i+1],pixels.data[i+2]];seed=p;$('imageColor').value='#'+color.map(v=>v.toString(16).padStart(2,'0')).join('');auto();return;
      }
      if(closed){points=[];closed=false;}clearPreview();dragging=true;dragStart=p;moved=false;points.push(p);input.setPointerCapture(e.pointerId);draw();
    });
    input.addEventListener('pointermove',e=>{
      if(!dragging||mode!=='manual')return;const p=location(e),last=points[points.length-1];
      if(Math.hypot(p.x-dragStart.x,p.y-dragStart.y)>4)moved=true;
      if(Math.hypot(p.x-last.x,p.y-last.y)>Math.max(1.5,source.width/600)&&points.length<3000){points.push(p);draw();}
    });
    input.addEventListener('pointerup',e=>{if(!dragging)return;dragging=false;if(input.hasPointerCapture(e.pointerId))input.releasePointerCapture(e.pointerId);if(moved&&points.length>=3)finish();else message('继续点击轮廓上的点，最后按“完成描边”。');});
    input.addEventListener('pointercancel',()=>{dragging=false;message('描边中断，可以继续点击或重新描边。');});
    input.addEventListener('dblclick',()=>{if(mode==='manual')finish();});
  }
  function open(image,initialMode,callback,parent='customScreen'){
    parentId=parent;
    build();returnFocus=document.activeElement;source=makeSource(image);pixels=source.getContext('2d').getImageData(0,0,source.width,source.height);onApply=callback;
    const c=$('imageSource');c.width=source.width;c.height=source.height;
    const detected=ImageProcessing.background(pixels.data,source.width,source.height);color=detected.color;seed=null;
    $('imageColor').value='#'+color.map(v=>v.toString(16).padStart(2,'0')).join('');$('imageTolerance').value=28;$('imageFeather').value=12;$('imageConnected').checked=true;$('imageKeepOutline').checked=true;
    root.inert=false;root.setAttribute('aria-hidden','false');root.classList.add('show');root.querySelector('[data-image-mode="'+initialMode+'"]').focus({preventScroll:true});
    $(parentId).inert=true;$(parentId).setAttribute('aria-hidden','true');setMode(initialMode);
  }
  return {open,close,makeSource,encodeSource,alphaMask};
})();
