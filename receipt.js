// レシートの読み取り結果（行の配列）から、店名・日付・合計・品目を拾い出す
// ブラウザでもnodeでも動く。lines: [{text,h}]  h=文字の高さ(px)
const RECEIPT=(()=>{
// 中国語の簡体字で読まれやすい字を日本の字に
const CJ={'值':'値','预':'預','单':'単','证':'証','预':'預','领':'領','收':'収','价':'価','课':'課','话':'話','电':'電','务':'務','业':'業','长':'長','发':'発','计':'計','设':'設','营':'営','东':'東','车':'車','门':'門','间':'間','关':'関','广':'広','经':'経','总':'総','员':'員','记':'記','机':'機','开':'開','动':'動','气':'気','铁':'鉄','县':'県','丰':'豊','场':'場','报':'報','图':'図','圆':'円','书':'書','卖':'売','实':'実','质':'質','资':'資','银':'銀','价':'価','优':'優','进':'進','连':'連','选':'選','岛':'島','泽':'沢','滨':'浜','桥':'橋','冈':'岡','汤':'湯','馆':'館','码':'碼','规':'規','纳':'納','园':'園','乐':'楽','药':'薬','齿':'歯','对':'対','应':'応','证':'証','样':'様','时':'時','产':'産','节':'節','红':'紅','绿':'緑','线':'線','备':'備','专':'専','惠':'恵','爱':'愛','农':'農','协':'協','们':'們','鸡':'鶏','鱼':'魚','肉':'肉','面':'麺','饭':'飯','汁':'汁','茶':'茶','酱':'醤','烧':'焼','饮':'飲','费':'費','积':'積','预':'預','钱':'銭','币':'円','个':'個','点':'点','数':'数','货':'貨','调':'調','剂':'剤','纸':'紙','袋':'袋','顺':'順','觉':'覚','让':'譲','阶':'階','号':'号','厅':'庁','头':'頭','风':'風','鲜':'鮮','虾':'海老','盐':'塩','绪':'緒','续':'続','约':'約','缴':'繳','册':'冊','这':'這','过':'過','还':'還','无':'無','马':'馬','鸟':'鳥','龙':'竜','门':'門'};
const Z=s=>String(s||'').normalize('NFKC');
function cj(s){
  s=String(s||'').replace(/[㐀-鿿]/g,c=>CJ[c]||c);
  // よくある読み違いを直す
  s=s.replace(/^(\s*)小\s?[叶计十汁什]/,'$1小計').replace(/^(\s*)合\s?[叶计十汁什]/,'$1合計').replace(/消\s?[费貴]\s?税/,'消費税')
   .replace(/(?<=[ァ-ヶ])[一—―－-](?=[ァ-ヶ]|\s|$|[*※])/g,'ー').replace(/(?<=[ァ-ヶー])口(?=[ァ-ヶー])/g,'ロ').replace(/(?<=[ァ-ヶー])力(?=[ァ-ヶー])/g,'カ').replace(/(?<=[ァ-ヶー])工(?=[ァ-ヶー])/g,'エ')
   .replace(/(牛|豚|親子|天|海鮮|カツ|かつ|中華|鉄火|ネギトロ|うな|ねぎとろ|ロースト?ビーフ|まぐろ|マグロ)井/g,'$1丼')
   .replace(/クレ.?ット/g,'クレジット');
  return s;
}
// 金額の文字列を数に。「¥1,412」「1412円」「1.412」（カンマの読み違い）など
function num(s){
  s=Z(s).replace(/[oO]/g,'0').replace(/[lI|]/g,'1').replace(/[sS](?=\d)/g,'5');
  const m=s.match(/[-−△▲]?\s*[¥\\￥]?\s*(\d{1,3}(?:[,.]\d{3})+|\d+)(?!\d)\s*円?/);
  if(!m)return null;
  const v=+m[1].replace(/[,.]/g,'');
  return /[-−△▲]/.test(m[0].trim()[0])?-v:v;
}
// 行の末尾にある金額（品目の値段の位置）
function tailPrice(t){
  const s=Z(t).replace(/[)）\]]\s*$/,'').replace(/[oO](?=[\d,]*\s*$)/g,'0');
  // 「.」は ¥ か 円 が付く時だけ桁区切り（カンマの読み違い）とみなす。「30.00L」などを金額にしない
  const m=s.match(/(\s*)([-−△▲]?)\s*([¥\\￥]?)\s*(\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+(?=\s*円)|(?<=[¥\\￥]\s*)\d{1,3}(?:\.\d{3})+|\d{1,7})\s*(円?)\s*(?:[*※軽外内非税]{0,3}|[A-Z]{0,1})\s*$/);
  if(!m)return null;
  const raw=m[4],v=+raw.replace(/[,.]/g,'');
  // 「1L」「6枚」「10個」のような商品名の一部の数字を値段と間違えない：¥・円・カンマ、または前に空白がある時だけ
  const before=s.slice(0,m.index);
  if(!m[1]&&!m[3]&&/[\d.]$/.test(before))return null;
  if(!m[3]&&!m[5]&&!/,/.test(raw)&&!m[1]&&!/\s$/.test(before))return null;
  if(/[:：]\s*$/.test(before)&&!m[2])return null;
  return {v:m[2]?-v:v,head:before.trim(),signed:!!m[2],yen:!!(m[3]||m[5])};
}
const TOTAL=/(合\s*計|お?買上計?|ご?請求額?|総合計|お支払(?:金額|合計)?|税込合計|領収金額|合計金額|total)/i;
const SUBTOTAL=/(小\s*計|税抜|subtotal|^小\s+[¥\\￥\d])/i;
const TAX=/(消費税|内税|外税|税額|\(\s*内?\s*消費税|税\s*等|8%|10%|対象)/;
const PAYLINE=/(お?預り?|預かり|お釣り?|釣銭|おつり|現金|クレジット|カード|クレカ|交通系|suica|pasmo|icoca|manaca|waon|nanaco|edy|id|quicpay|paypay|楽天ペイ|d払い|au\s?pay|メルペイ|電子マネー|支払|ポイント|値引|割引|クーポン|残高|釣|返金)/i;
const NOISE=/(tel|電話|〒|登録番号|レジ(?!袋)|責任?者?|担当|no\.|領収書|お買上げ?点数|点数|ありがとう|またのお越し|営業時間|http|www|カード番号|会員|伝票|取引|承認|端末|\d{2}:\d{2}|年.*月.*日|^\*+$|^[-=_]+$)/i;
function parseDate(lines,today){
  const now=today||new Date();
  for(const l of lines){
    const s=Z(l).replace(/\s+/g,'');
    let m=s.match(/(20\d{2}|令和\d{1,2}|R\d{1,2})[年\/.\-](\d{1,2})[月\/.\-](\d{1,2})日?/);
    if(m){let y=m[1];if(/^(令和|R)/.test(y))y=2018+(+y.replace(/\D/g,''));return fmt(+y,+m[2],+m[3])}
    m=s.match(/(?<!\d)(\d{2})[年\/.\-](\d{1,2})[月\/.\-](\d{1,2})日?(?!\d)/);
    if(m&&+m[2]<=12&&+m[3]<=31)return fmt(2000+(+m[1]),+m[2],+m[3]);
    m=s.match(/(?<!\d)(\d{1,2})月(\d{1,2})日/);
    if(m)return fmt(now.getFullYear(),+m[1],+m[2]);
  }
  return '';
  function fmt(y,mo,d){if(mo<1||mo>12||d<1||d>31)return '';return y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
}
function parse(lines,opt){
  opt=opt||{};
  const L=lines.map(l=>({t:cj(Z(typeof l==='string'?l:l.text)).replace(/\s+/g,' ').trim(),h:(l&&l.h)||0})).filter(l=>l.t);
  const out={store:'',date:'',total:null,subtotal:null,tax:null,items:[],pay:'',lines:L.map(l=>l.t)};
  out.date=parseDate(L.map(l=>l.t),opt.today);
  // 店名：最初の数行のうち、文字が大きく、住所・電話・日付ではない行
  const head=L.slice(0,Math.min(6,L.length));
  const cand=head.filter(l=>!/(tel|電話|〒|\d{2,4}[-‐]\d{2,4}[-‐]\d{3,4}|登録番号|^\d|[都道府県].*[市町村]|市.*[町\d]|領収|レシート|ようこそ|いらっしゃいませ|^[-=*\s]+$)/i.test(l.t)&&!/(レジ|責|no\.|担当|伝票|\d{2}:\d{2})/i.test(l.t)&&l.t.replace(/[\s\p{P}\p{S}\d]/gu,'').length>=2);
  if(cand.length){const mh=Math.max(...cand.map(l=>l.h));const big=cand.filter(l=>l.h>=mh*.8);out.store=(big[0]||cand[0]).t.replace(/\s*(様|御中)$/,'')}
  // 合計：「合計」の行（同じ行か次の行の金額）。なければ一番大きい金額
  let totIdx=-1;
  for(let i=0;i<L.length;i++){
    const t=L[i].t;
    if(TOTAL.test(t)&&!SUBTOTAL.test(t)&&!/点数|対象|税率|内訳/.test(t)){
      let p=tailPrice(t);if(!p||p.v<=0){const n=L[i+1]&&tailPrice(L[i+1].t);if(n&&!/[^\d¥\\￥,.\s円*]/.test(Z(L[i+1].t).replace(/[-−△▲]/,'')))p=n}
      if(p&&p.v>0){out.total=p.v;totIdx=i;break}
    }
  }
  for(let i=0;i<L.length;i++){const t=L[i].t;
    if(out.subtotal==null&&SUBTOTAL.test(t)){const p=tailPrice(t);if(p&&p.v>0)out.subtotal=p.v}
    if(out.tax==null&&/(消費税|税額|内税|外税)/.test(t)&&!/対象/.test(t)){const p=tailPrice(t.replace(/\d{1,2}\s*%/,''));if(p&&p.v>0&&p.v<100000)out.tax=p.v}
  }
  for(const l of L){const m=l.t.match(/(現金|クレジット|カード|交通系|Suica|PASMO|ICOCA|manaca|WAON|nanaco|楽天Edy|iD|QUICPay|PayPay|楽天ペイ|d払い|au ?PAY|メルペイ|電子マネー)/i);if(m){out.pay=m[1];break}}
  if(!out.pay&&L.some(l=>/(お?預り?|お釣り?|おつり)/.test(l.t)))out.pay='現金';
  // 品目：日付の後〜合計（小計）の前で、末尾に金額のある行
  let start=0;for(let i=0;i<L.length;i++){if(/(20\d{2}|令和|R\d)[年\/.\-]\d|\d{1,2}月\d{1,2}日|\d{2}:\d{2}/.test(L[i].t.replace(/\s/g,''))){start=i+1;break}}
  let end=totIdx>=0?totIdx:L.length;
  for(let i=start;i<end;i++)if(SUBTOTAL.test(L[i].t)){end=i;break}
  let pend=null;
  for(let i=start;i<end;i++){
    const t=L[i].t;
    if(NOISE.test(t)||/(消費税|税額|内税|外税|対象)/.test(t)||PAYLINE.test(t)&&!/値引|割引|クーポン/.test(t)){pend=null;continue}
    const p=tailPrice(t);
    if(p){
      let name=p.head.replace(/[*※]+$/,'').replace(/^[*※\s]+/,'').replace(/\s*[@＠]\s*\d+.*$/,'').replace(/\s+\d+\s*[点個コ]$/,'').trim();
      if(!name&&pend){name=pend;pend=null}
      if(/値引|割引|クーポン/.test(name)&&p.v>0)p.v=-p.v;
      if(!name&&p.signed&&out.items.length){name='値引'}
      if(!name)continue;
      if(Math.abs(p.v)>9999999)continue;
      out.items.push({name:name.replace(/\s+/g,' '),price:p.v});pend=null;
    }else if(/[ぁ-ヿ一-鿿A-Za-z]{2,}/.test(t)&&!TAX.test(t))pend=t.replace(/[*※]+$/,'');
  }
  const sum=out.items.reduce((s,x)=>s+x.price,0);
  if(out.total==null){
    // 合計の文字が読めなかった時：小計＋税、品目の合計、または一番大きい金額
    if(out.subtotal!=null&&out.tax!=null)out.total=out.subtotal+out.tax;
    else{let mx=0;for(const l of L){if(PAYLINE.test(l.t)&&/預|釣/.test(l.t))continue;const p=tailPrice(l.t);if(p&&p.yen&&p.v>mx)mx=p.v}out.total=mx||sum||null}
  }
  out.itemSum=sum;
  return out;
}
// 店名・品目からカテゴリを推定（学習した店名が最優先）
const RULES=[
 ['食費',/(セブン|ファミリーマート|ファミマ|ローソン|ミニストップ|デイリー|コンビニ|イオン|aeon|マックスバリュ|西友|イトーヨーカ|ライフ|業務スーパー|スーパー|ぎゅーとら|ヤマナカ|バロー|オークワ|ピアゴ|アピタ|生協|コープ|食品|精肉|鮮魚|青果|パン|ベーカリー)/i],
 ['外食',/(吉野家|すき家|松屋|なか卯|マクドナルド|マック|モスバーガー|ケンタッキー|スターバックス|スタバ|ドトール|コメダ|サイゼリヤ|ガスト|バーミヤン|ココス|丸亀|はなまる|スシロー|くら寿司|はま寿司|かっぱ寿司|ラーメン|らーめん|食堂|レストラン|カフェ|珈琲|居酒屋|焼肉|定食|弁当|ほっともっと|cafe|coffee|ピザ|うどん|そば|寿司)/i],
 ['医療・健康',/(病院|クリニック|医院|歯科|調剤|処方|整骨|接骨)/],
 ['日用品',/(マツモトキヨシ|マツキヨ|スギ薬局|ウエルシア|ツルハ|サンドラッグ|ココカラ|ドラッグ|薬局|ダイソー|セリア|キャンドゥ|100円|ニトリ|無印|カインズ|コメリ|コーナン|ホームセンター|DCM|ティッシュ|洗剤|シャンプー)/i],
 ['車・ガソリン',/(ENEOS|エネオス|出光|apollo|コスモ石油|シェル|ガソリン|給油|SS$|オートバックス|イエローハット|車検|洗車)/i],
 ['交通費',/(駐車|パーキング|タイムズ|JR|近鉄|名鉄|バス|タクシー|高速|NEXCO|電車)/i],
 ['趣味・娯楽',/(ゲーム|映画|シネマ|カラオケ|ブックオフ|TSUTAYA|ツタヤ|書店|本屋|紀伊國屋|アニメイト|ヨドバシ|ビックカメラ|ケーズ|エディオン|ヤマダ|釣具|ゴルフ|パチンコ|ボウリング|アミューズメント|ラウンドワン)/i],
 ['衣服',/(ユニクロ|GU|しまむら|ワークマン|ABCマート|洋服|靴)/],
 ['美容',/(美容|理容|カット|ヘア|散髪|化粧品)/],
 ['交際費',/(プレゼント|ギフト|祝|香典|花屋|フラワー)/],
 ['通信',/(ドコモ|docomo|au|ソフトバンク|softbank|楽天モバイル|ワイモバイル|携帯|スマホ)/i],
];
function guessCategory(store,items,learned){
  const s=Z(store);
  if(learned){for(const k of Object.keys(learned))if(k&&s.includes(k))return learned[k]}
  for(const [c,re] of RULES)if(re.test(s))return c;
  const all=(items||[]).map(x=>x.name).join(' ');
  for(const [c,re] of RULES)if(re.test(all))return c;
  return '';
}
return {parse,parseDate,num,tailPrice,guessCategory,cj};
})();
if(typeof module!=='undefined')module.exports=RECEIPT;
