// 集計とExcel（.xlsx）の作成。ブラウザでもnodeでも動く
const REPORT=(()=>{
const ym=d=>String(d||'').slice(0,7);
const isOut=e=>e.kind!=='in'&&e.kind!=='move',isIn=e=>e.kind==='in';
const yen=n=>'¥'+Math.round(n||0).toLocaleString('ja-JP');
// 月の始まり日（例：25日始まり）を考えた「その記録が属する月」
function periodOf(date,startDay){
  startDay=+startDay||1;if(startDay===1)return ym(date);
  const [y,m,d]=String(date).split('-').map(Number);if(!y)return '';
  let Y=y,M=m;if(d<startDay){M--;if(M<1){M=12;Y--}}
  return Y+'-'+String(M).padStart(2,'0');
}
function range(period,startDay){ // その月の最初と最後の日付
  startDay=+startDay||1;const [y,m]=period.split('-').map(Number);
  const f=(Y,M,D)=>{const dt=new Date(Y,M-1,D);return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0')};
  return startDay===1?[f(y,m,1),f(y,m+1,0)]:[f(y,m,startDay),f(y,m+1,startDay-1)];
}
function sum(a){return a.reduce((s,e)=>s+(+e.amount||0),0)}
function byCat(entries){const m=new Map();for(const e of entries){const k=e.cat||'未分類';m.set(k,(m.get(k)||0)+(+e.amount||0))}return [...m].sort((a,b)=>b[1]-a[1])}
function monthStats(all,period,startDay){
  const es=all.filter(e=>periodOf(e.date,startDay)===period);
  const out=es.filter(isOut),inc=es.filter(isIn);
  const [d0,d1]=range(period,startDay);
  const days=[];for(let d=new Date(d0+'T00:00');;d.setDate(d.getDate()+1)){const s=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');days.push(s);if(s>=d1||days.length>40)break}
  const daily=days.map(s=>sum(out.filter(e=>e.date===s)));
  let c=0;const cum=daily.map(v=>c+=v);
  return {period,from:d0,to:d1,entries:es,spent:sum(out),income:sum(inc),cats:byCat(out),days,daily,cum};
}
function yearStats(all,year,startDay){
  const months=[];for(let m=1;m<=12;m++)months.push(year+'-'+String(m).padStart(2,'0'));
  const ms=months.map(p=>monthStats(all,p,startDay));
  const out=ms.flatMap(s=>s.entries.filter(isOut));
  return {year,months,spent:ms.map(s=>s.spent),income:ms.map(s=>s.income),cats:byCat(out),total:sum(out),totalIn:ms.reduce((s,x)=>s+x.income,0),monthCats:ms.map(s=>new Map(s.cats))};
}
// XLSX: SheetJS の XLSX オブジェクトを渡す
function workbook(XLSX,entries,opt){
  opt=opt||{};const startDay=opt.startDay||1;
  const es=[...entries].sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.createdAt||0)-(b.createdAt||0));
  const wb=XLSX.utils.book_new();
  const money=(ws,cols,from)=>{const r=XLSX.utils.decode_range(ws['!ref']);for(let R=from;R<=r.e.r;R++)for(const C of cols){const a=XLSX.utils.encode_cell({r:R,c:C});if(ws[a]&&typeof ws[a].v==='number')ws[a].z='#,##0'}};
  // 1. 明細
  const rows=[['日付','月','区分','カテゴリ','店名・内容','金額','口座・財布','振替先','支払方法','メモ','品目数','固定','記録した人']];
  const D=s=>{const [y,m,d]=String(s||'').split('-').map(Number);return y?new Date(Date.UTC(y,m-1,d)):''};
  for(const e of es)rows.push([D(e.date),periodOf(e.date,startDay),isIn(e)?'収入':e.kind==='move'?'振替':'支出',e.kind==='move'?'':(e.cat||''),e.store||'',+e.amount||0,e.acct||'',e.kind==='move'?(e.acctTo||''):'',e.pay||'',e.memo||'',(e.items||[]).length||'',e.fixed?'固定':'',e.person||'']);
  let ws=XLSX.utils.aoa_to_sheet(rows,{cellDates:true});const dz=(w)=>{const r=XLSX.utils.decode_range(w['!ref']);for(let R=1;R<=r.e.r;R++){const a=XLSX.utils.encode_cell({r:R,c:0});if(w[a]&&w[a].t==='d')w[a].z='yyyy/mm/dd'}};dz(ws);ws['!cols']=[12,9,6,12,26,10,12,12,12,24,7,6,10].map(w=>({wch:w}));ws['!autofilter']={ref:ws['!ref']};money(ws,[5],1);
  XLSX.utils.book_append_sheet(wb,ws,'明細');
  // 2. 月別×カテゴリ
  const periods=[...new Set(es.map(e=>periodOf(e.date,startDay)).filter(Boolean))].sort();
  const cats=[...new Set([...(opt.cats||[]),...es.filter(e=>isOut(e)).map(e=>e.cat||'未分類')])];
  const used=cats.filter(c=>es.some(e=>isOut(e)&&(e.cat||'未分類')===c));
  const head=['カテゴリ',...periods.map(p=>p.replace('-','年')+'月'),'合計'];
  const mrows=[head];
  for(const c of used){const v=periods.map(p=>sum(es.filter(e=>isOut(e)&&(e.cat||'未分類')===c&&periodOf(e.date,startDay)===p)));mrows.push([c,...v,v.reduce((s,x)=>s+x,0)])}
  const outT=periods.map(p=>sum(es.filter(e=>isOut(e)&&periodOf(e.date,startDay)===p)));
  const inT=periods.map(p=>sum(es.filter(e=>isIn(e)&&periodOf(e.date,startDay)===p)));
  const T=a=>a.reduce((s,x)=>s+x,0);
  mrows.push(['支出の合計',...outT,T(outT)],['収入の合計',...inT,T(inT)],['収入－支出',...inT.map((v,i)=>v-outT[i]),T(inT)-T(outT)]);
  if(opt.budget){mrows.push(['お小遣いの予算',...periods.map(()=>+opt.budget),+opt.budget*periods.length],['予算－支出',...outT.map(v=>+opt.budget-v),+opt.budget*periods.length-T(outT)])}
  ws=XLSX.utils.aoa_to_sheet(mrows);ws['!cols']=[{wch:14},...periods.map(()=>({wch:11})),{wch:12}];money(ws,head.map((_,i)=>i).slice(1),1);
  XLSX.utils.book_append_sheet(wb,ws,'月別集計');
  // 3. カテゴリ別（期間全体）
  const ct=byCat(es.filter(e=>isOut(e))),tot=T(ct.map(x=>x[1]));
  const crows=[['カテゴリ','金額','割合']];for(const [c,v] of ct)crows.push([c,v,tot?v/tot:0]);crows.push(['合計',tot,tot?1:0]);
  ws=XLSX.utils.aoa_to_sheet(crows);ws['!cols']=[{wch:14},{wch:12},{wch:8}];money(ws,[1],1);
  for(let R=1;R<crows.length;R++){const a=XLSX.utils.encode_cell({r:R,c:2});if(ws[a])ws[a].z='0.0%'}
  XLSX.utils.book_append_sheet(wb,ws,'カテゴリ別');
  // 4. 品目（レシートから拾った明細）
  const irows=[['日付','店名','カテゴリ','品目','金額']];
  for(const e of es)for(const it of e.items||[])irows.push([D(e.date),e.store||'',e.cat||'',it.name||'',+it.price||0]);
  ws=XLSX.utils.aoa_to_sheet(irows,{cellDates:true});dz(ws);ws['!cols']=[{wch:12},{wch:22},{wch:12},{wch:28},{wch:10}];money(ws,[4],1);if(irows.length>1)ws['!autofilter']={ref:ws['!ref']};
  XLSX.utils.book_append_sheet(wb,ws,'品目');
  // 5. 口座・財布の残高（書き出した範囲の動き。残高は全期間で計算した値を渡す）
  if(opt.accounts&&opt.accounts.length){
    const arows=[['口座・財布','はじめの残高','収入','支出','振替で入った','振替で出た','いまの残高']];
    for(const a of opt.accounts){const b=balanceOf(opt.all||entries,a);arows.push([a.name,+a.init||0,b.inc,b.out,b.mvIn,b.mvOut,b.bal])}
    ws=XLSX.utils.aoa_to_sheet(arows);ws['!cols']=[{wch:14},{wch:12},{wch:11},{wch:11},{wch:12},{wch:12},{wch:12}];money(ws,[1,2,3,4,5,6],1);
    XLSX.utils.book_append_sheet(wb,ws,'口座残高');
  }
  // 6. 固定出費・固定収入の設定
  if(opt.fixed&&opt.fixed.length){
    const frows=[['名前','区分','金額','毎月の日','カテゴリ','口座・財布','使う']];
    for(const f of opt.fixed)frows.push([f.name,f.kind==='in'?'固定収入':'固定出費',+f.amount||0,(+f.day||1)+'日',f.cat||'',f.acct||'',f.on===false?'止めている':'使う']);
    ws=XLSX.utils.aoa_to_sheet(frows);ws['!cols']=[{wch:18},{wch:9},{wch:10},{wch:8},{wch:12},{wch:12},{wch:9}];money(ws,[2],1);
    XLSX.utils.book_append_sheet(wb,ws,'固定費');
  }
  return wb;
}
// 口座の残高：はじめの残高＋収入－支出＋振替で入った－振替で出た
function balanceOf(all,a){
  const r={inc:0,out:0,mvIn:0,mvOut:0};
  for(const e of all){const v=+e.amount||0;
    if(e.kind==='move'){if(e.acct===a.name)r.mvOut+=v;if(e.acctTo===a.name)r.mvIn+=v}
    else if(e.acct===a.name){if(isIn(e))r.inc+=v;else r.out+=v}}
  r.bal=(+a.init||0)+r.inc-r.out+r.mvIn-r.mvOut;return r;
}
return {balanceOf,isOut,isIn,periodOf,range,monthStats,yearStats,byCat,workbook,yen,sum};
})();
if(typeof module!=='undefined')module.exports=REPORT;
