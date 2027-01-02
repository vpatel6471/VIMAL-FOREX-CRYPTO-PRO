export async function onRequest(context) {
 const { request, env } = context;
 const headers={ 'content-type':'application/json; charset=utf-8', 'access-control-allow-origin':'*' };
 if (request.method==='OPTIONS') return new Response(null,{headers:{...headers,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'}});
 if (!env.DB) return Response.json({error:'D1 binding DB is not configured'},{status:503,headers});
 if (request.method==='GET') {
  const {results=[]}=await env.DB.prepare('SELECT id,time,stamp,candle_time AS candleTime,symbol,signal,entry,t1,t2,sl,atr,risk,result,trailing,closed_at AS closedAt,updated_at AS updatedAt FROM signals ORDER BY stamp DESC LIMIT 500').all();
  return Response.json({signals:results.map(x=>({...x,candleTime:Number(x.candleTime),stamp:Number(x.stamp),entry:Number(x.entry),t1:Number(x.t1),t2:Number(x.t2),sl:Number(x.sl),atr:Number(x.atr),risk:Number(x.risk),trailing:!!x.trailing,updatedAt:Number(x.updatedAt)}))},{headers});
 }
 if (request.method==='POST') {
  let x;try{x=await request.json()}catch{return Response.json({error:'Invalid JSON'},{status:400,headers})}
  if (!x || !/^[A-Z0-9]{6,12}$/.test(x.symbol||'') || !['BUY','SELL'].includes(x.signal) || ![x.entry,x.t1,x.t2,x.sl,x.candleTime].every(Number.isFinite)) return Response.json({error:'Invalid signal payload'},{status:400,headers});
  const crypto=['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','TRXUSDT','LINKUSDT','AVAXUSDT','SUIUSDT','LTCUSDT'].includes(x.symbol);
  const id=String(x.id||[x.symbol,x.candleTime,x.signal].join('_'));
  await env.DB.prepare("INSERT INTO signals (id,time,stamp,candle_time,symbol,market,signal,entry,t1,t2,sl,atr,risk,result,trailing,last_checked,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'ACTIVE',0,?,?) ON CONFLICT(id) DO NOTHING")
   .bind(id,String(x.time||''),Number(x.stamp)||Date.now(),Number(x.candleTime),x.symbol,crypto?'crypto':'forex',x.signal,Number(x.entry),Number(x.t1),Number(x.t2),Number(x.sl),Number(x.atr)||0,Number(x.risk)||0,Number(x.candleTime),Date.now()).run();
  return Response.json({ok:true,id},{headers});
 }
 return Response.json({error:'Method not allowed'},{status:405,headers});
}