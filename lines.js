// PaddleOCRの結果（文字のかたまり）を、レシートの1行ずつにまとめる
// 写真が傾いていても、長い行の傾きから全体の向きを求めて行をそろえる
const OCRLINES=(()=>{
function toLines(res){
  const it=res.filter(r=>r&&r.text&&r.text.trim()&&(r.confidence==null||r.confidence>=.3)).map(r=>{
    const b=r.box||{};const p=b.points&&b.points.length>=4?b.points:[{x:b.x,y:b.y},{x:b.x+b.width,y:b.y},{x:b.x+b.width,y:b.y+b.height},{x:b.x,y:b.y+b.height}];
    const [a,q,c,d]=p;return {t:r.text.trim(),ang:Math.atan2(q.y-a.y,q.x-a.x),h:Math.max(1,(Math.hypot(d.x-a.x,d.y-a.y)+Math.hypot(c.x-q.x,c.y-q.y))/2),
      cx:(a.x+q.x+c.x+d.x)/4,cy:(a.y+q.y+c.y+d.y)/4,len:Math.hypot(q.x-a.x,q.y-a.y),conf:r.confidence==null?1:r.confidence}});
  if(!it.length)return [];
  const angs=it.filter(x=>x.len>x.h*2.5).map(x=>x.ang).sort((a,b)=>a-b);
  const A=angs.length?angs[angs.length>>1]:0,cs=Math.cos(A),sn=Math.sin(A);
  for(const x of it){x.u=x.cx*cs+x.cy*sn;x.v=-x.cx*sn+x.cy*cs}
  it.sort((a,b)=>a.v-b.v);
  const rows=[];
  for(const x of it){
    let best=null,bd=1e9;
    for(const r of rows){const mh=Math.min(x.h,r.h),dv=Math.abs(x.v-r.v);
      if(dv<mh*.55&&Math.max(x.h,r.h)/mh<1.8&&dv<bd&&!r.items.some(y=>Math.abs(y.u-x.u)<(y.len+x.len)/2*.8)){best=r;bd=dv}}
    if(best){best.items.push(x);best.v=best.items.reduce((s,y)=>s+y.v,0)/best.items.length;best.h=Math.min(best.h,x.h)}else rows.push({v:x.v,h:x.h,items:[x]});
  }
  rows.sort((a,b)=>a.v-b.v);
  return rows.map(r=>{r.items.sort((a,b)=>a.u-b.u);
    return {text:r.items.map(y=>y.t).join(' '),h:Math.max(...r.items.map(y=>y.h)),conf:Math.min(...r.items.map(y=>y.conf))}});
}
return {toLines};
})();
if(typeof module!=='undefined')module.exports=OCRLINES;
