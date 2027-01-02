export default {
 async scheduled(controller, env, ctx) { ctx.waitUntil(checkSignals(env)); }
};

const FX_API = 'https://biquote.io/api';
async function checkSignals(env) {
 const { results = [] } = await env.DB.prepare("SELECT * FROM signals WHERE result IN ('ACTIVE','TP1 HIT · ACTIVE') ORDER BY updated_at ASC LIMIT 300").all();
 for (const s of results) {
  try {
   let bars;
   if (s.market === 'crypto') {
    const r = await fetch('https://api.binance.com/api/v3/klines?symbol='+encodeURIComponent(s.symbol)+'&interval=1m&limit=100');
    if (!r.ok) throw new Error('Binance HTTP '+r.status);
    const raw = await r.json();
    bars = raw.slice(0,-1).map(k=>({t:k[0],h:+k[2],l:+k[3]}));
   } else {
    const r = await fetch(FX_API+'/'+encodeURIComponent(s.symbol)+'/ohlc?interval=1m&limit=100');
    if (!r.ok) throw new Error('Forex HTTP '+r.status);
    const d = await r.json();
    if (!Array.isArray(d.bars)) throw new Error('No Forex bars');
    bars = d.bars.filter(k=>!k.isOpen).map(k=>({t:Date.parse(k.openTime),h:+k.high,l:+k.low})).sort((a,b)=>a.t-b.t);
   }
   const fresh = bars.filter(b=>b.t > Number(s.last_checked || s.candle_time));
   let result=s.result, sl=Number(s.sl), trailing=!!s.trailing, closedAt=s.closed_at||null, changed=false;
   for (const b of fresh) {
    const buy=s.signal==='BUY', stopHit=buy?b.l<=sl:b.h>=sl, target2=buy?b.h>=Number(s.t2):b.l<=Number(s.t2), target1=buy?b.h>=Number(s.t1):b.l<=Number(s.t1);
    if (stopHit) { result=trailing?(buy?(sl>Number(s.entry)?'TRAILING SL HIT':'BREAKEVEN'):(sl<Number(s.entry)?'TRAILING SL HIT':'BREAKEVEN')):'SL HIT'; closedAt=b.t; changed=true; break; }
    if (target2) { result='TP2 HIT'; closedAt=b.t; changed=true; break; }
    if (result==='ACTIVE' && target1) { result='TP1 HIT · ACTIVE'; sl=Number(s.entry); trailing=true; changed=true; }
    s.last_checked=b.t;
   }
   if (fresh.length) {
    await env.DB.prepare("UPDATE signals SET result=?, sl=?, trailing=?, closed_at=?, last_checked=?, updated_at=? WHERE id=?")
      .bind(result,sl,trailing?1:0,closedAt,Number(s.last_checked||fresh[fresh.length-1].t),Date.now(),s.id).run();
   }
  } catch (e) { console.log('Monitor error '+s.symbol+': '+e.message); }
 }
}