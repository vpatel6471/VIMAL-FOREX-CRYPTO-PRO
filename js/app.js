const API='https://data-api.binance.vision/api/v3',FX_API='https://biquote.io/api',WS='wss://data-stream.binance.vision/ws/!miniTicker@arr';const $=id=>document.getElementById(id);const cryptoPairs=['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','TRXUSDT','LINKUSDT','AVAXUSDT','SUIUSDT','LTCUSDT'];const forexPairs=['EURUSD','GBPUSD','USDJPY','USDCHF','AUDUSD','USDCAD','NZDUSD','EURJPY','GBPJPY','EURGBP','AUDJPY','EURCHF'];const allowedPairs=new Set([...cryptoPairs,...forexPairs]);let market='crypto',symbols=new Set(),tickers=new Map(),sock,chosen='',timer=null;const signalHistory=JSON.parse(localStorage.getItem('vimal_signal_history')||'[]').filter(x=>allowedPairs.has(x.symbol)&&(x.signal==='BUY'||x.signal==='SELL'));localStorage.setItem('vimal_signal_history',JSON.stringify(signalHistory));let historyMode='today',chartInterval='5m';
async function fetchTimeout(url,ms=15000){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(url,{signal:controller.signal,cache:'no-store'});}finally{clearTimeout(timer)}}
function status(t,live=false){$('connection').textContent=t;$('data-state').textContent=live?'LIVE DATA':t.includes('ERROR')?'DATA ERROR':'NOT CONNECTED';document.querySelector('.live-dot').classList.toggle('on',live)}
function price(v){const n=Number(v);return !Number.isFinite(n)?'—':n>=1000?n.toLocaleString('en-US',{maximumFractionDigits:2}):n>=1?n.toFixed(4):n.toPrecision(5)}
function render(){if(market!=='crypto')return;const q=$('search').value.trim().toUpperCase(),f=$('filter').value;let a=[...tickers.values()].filter(x=>symbols.has(x.s)&&x.s.includes(q));if(f==='gainers')a=a.filter(x=>x.pct>0).sort((x,y)=>y.pct-x.pct);else if(f==='losers')a=a.filter(x=>x.pct<0).sort((x,y)=>x.pct-y.pct);else a.sort((x,y)=>y.q-x.q);$('pairs').innerHTML=a.slice(0,12).map(x=>'<tr><td><button class="pair" data-pair="'+x.s+'">'+x.s+'</button></td><td>'+price(x.c)+'</td><td class="'+(x.pct>=0?'pos':'neg')+'">'+(x.pct>0?'+':'')+x.pct.toFixed(2)+'%</td><td class="pos">LIVE</td></tr>').join('')||'<tr><td colspan="4">No matching pair found.</td></tr>';$('pair-select').innerHTML='<option value="">Select Crypto Pair</option>'+a.map(x=>'<option value="'+x.s+'">'+x.s+'</option>').join('');$('pair-picker-list').innerHTML=a.map(x=>pairRow(x.s,pairIcon(x.s),price(x.c),(x.change>0?'+':x.change<0?'−':'')+price(Math.abs(x.change)),(x.pct>0?'+':x.pct<0?'−':'')+Math.abs(x.pct).toFixed(2)+'%',x.pct>=0?'pos':'neg')).join('');if(chosen&&symbols.has(chosen)){$('pair-select').value=chosen;$('pair-picker-toggle').innerHTML='<span>'+chosen+'</span><span class="pair-price '+((tickers.get(chosen)?.pct||0)>=0?'pos':'neg')+'">'+price(tickers.get(chosen)?.c)+'</span>'}else $('pair-picker-toggle').textContent='Select Pair  ▾';updateOverview();updateTicker()}
function pairIcon(s){if(s.startsWith('BTC'))return '₿';if(s.startsWith('ETH'))return '◆';if(s.startsWith('BNB'))return '◆';if(s.startsWith('XRP'))return '✕';if(s.startsWith('SOL'))return '◎';if(s.startsWith('ADA'))return '₳';if(s.startsWith('DOGE'))return 'Ð';if(s.startsWith('XAU'))return 'Au';if(s.startsWith('XAG'))return 'Ag';return s.slice(0,1)}
function pairRow(symbol,icon,priceText,changeText,pctText,dir){return '<button type="button" class="pair-option" data-picker-pair="'+symbol+'"><span class="pair-star">☆</span><span class="pair-coin">'+icon+'</span><span class="pair-symbol">'+symbol+'</span><span class="pair-values '+dir+'"><span>'+priceText+'</span><span>'+changeText+'</span><span>'+pctText+'</span></span></button>'}
function updateOverview(){$('overview-market').textContent=market.toUpperCase();$('overview-count').textContent=market==='crypto'?symbols.size.toLocaleString()+' pairs':forexPairs.length+' pairs';$('overview-pair').textContent=chosen||'—';$('overview-source').textContent=market==='crypto'?'Binance public':'Provider pending'}
function updateTicker(){if(market!=='crypto')return;const preferred=['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT'];const items=preferred.map(s=>tickers.get(s)).filter(Boolean);$('ticker').innerHTML=items.length?items.map(x=>'<span>'+x.s+' &nbsp; '+price(x.c)+' &nbsp; <b class="'+(x.pct>=0?'pos':'neg')+'">'+(x.pct>0?'+':'')+x.pct.toFixed(2)+'%</b></span>').join(''):'<span>Waiting for live market prices…</span>'}
function renderHistory(){const eligible=signalHistory.filter(x=>(x.signal==='BUY'||x.signal==='SELL')&&(market==='crypto'?cryptoPairs.includes(x.symbol):forexPairs.includes(x.symbol)));const today=new Date();const rows=historyMode==='today'?eligible.filter(x=>x.stamp&&new Date(x.stamp).toDateString()===today.toDateString()):eligible;$('list-heading').textContent=historyMode==='today'?"TODAY'S BUY / SELL SIGNALS":"SAVED SIGNAL HISTORY";$('signal-count').textContent=rows.length+' SIGNALS';$('history-rows').innerHTML=rows.length?rows.map(x=>'<tr><td>'+x.time+'</td><td>'+x.symbol+'</td><td class="'+(x.signal==='BUY'?'pos':'neg')+'">'+x.signal+'</td><td>'+price(x.entry)+'</td><td>'+price(x.t1)+'</td><td>'+price(x.t2)+'</td><td>'+price(x.sl)+'</td><td class="'+(x.result==='SL HIT'?'neg':x.result&&x.result.startsWith('TP')?'pos':'')+'">'+(x.result||'ACTIVE')+'</td></tr>').join(''):'<tr><td colspan="8">'+(historyMode==='today'?'આજે હજી કોઈ BUY / SELL signal બન્યો નથી.':'જૂના BUY / SELL signal હજુ સાચવાયેલા નથી.')+'</td></tr>'}
function saveSignals(){localStorage.setItem('vimal_signal_history',JSON.stringify(signalHistory))}
const REMOTE_SIGNAL_API='/api/signals';
function signalId(x){return x.id||[x.symbol,x.candleTime,x.signal].join('_')}
async function syncRemoteSignals(){
 try{for(const x of signalHistory.filter(x=>(x.result==='ACTIVE'||x.result==='TP1 HIT · ACTIVE')&&Date.now()-Number(x.stamp||0)<90*60000))await sendSignalToServer(x);const r=await fetchTimeout(REMOTE_SIGNAL_API,10000);if(!r.ok)throw Error('Remote history HTTP '+r.status);const d=await r.json();if(!Array.isArray(d.signals))return;
  const map=new Map(signalHistory.map(x=>[signalId(x),x]));
  for(const x of d.signals){const id=signalId(x),old=map.get(id);if(!old||Number(x.updatedAt||0)>=Number(old.updatedAt||0))map.set(id,x)}
  signalHistory.splice(0,signalHistory.length,...[...map.values()].sort((a,b)=>(b.stamp||0)-(a.stamp||0)).slice(0,500));saveSignals();renderHistory();
 }catch(e){console.warn('Background signal sync unavailable:',e.message)}
}
async function sendSignalToServer(x){
 try{const r=await fetch(REMOTE_SIGNAL_API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(x)});if(!r.ok)throw Error('Signal sync HTTP '+r.status)}catch(e){console.warn('Signal not synced to server:',e.message)}
}
function addHistory(symbol,signal,x,candleTime){if(signal!=='BUY'&&signal!=='SELL')return;if(signalHistory.some(z=>z.symbol===symbol&&z.candleTime===candleTime&&z.signal===signal))return;const entry=x.last,dist=x.risk,sl=x.stop;if(!Number.isFinite(dist)||dist<=0||!Number.isFinite(sl))return;const rec={id:[symbol,candleTime,signal].join('_'),time:new Date().toLocaleString('en-IN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'short'}),stamp:Date.now(),candleTime,symbol,signal,entry,t1:x.t1,t2:x.t2,sl,atr:Number(x.atr)||0,risk:dist,result:'ACTIVE',updatedAt:Date.now()};signalHistory.unshift(rec);signalHistory.splice(500);saveSignals();renderHistory();sendSignalToServer(rec)}
function updateOpenSignals(){let changed=false;for(const x of signalHistory){if(['TP2 HIT','SL HIT','BREAKEVEN','TRAILING SL HIT'].includes(x.result))continue;const q=tickers.get(x.symbol);if(!q)continue;const p=Number(q.c);if(!Number.isFinite(p))continue;if(x.signal==='BUY'){if(p<=x.sl){x.result=x.trailing?(x.sl>x.entry?'TRAILING SL HIT':'BREAKEVEN'):'SL HIT';x.closedAt=Date.now();changed=true}else if(p>=x.t2){x.result='TP2 HIT';x.closedAt=Date.now();changed=true}else{if(p>=x.t1&&x.result==='ACTIVE'){x.result='TP1 HIT · ACTIVE';x.sl=x.entry;x.trailing=true;changed=true}if(x.trailing&&x.atr>0){const next=Math.max(x.sl,p-x.atr*1.5);if(next>x.sl){x.sl=next;changed=true}}}}else{if(p>=x.sl){x.result=x.trailing?(x.sl<x.entry?'TRAILING SL HIT':'BREAKEVEN'):'SL HIT';x.closedAt=Date.now();changed=true}else if(p<=x.t2){x.result='TP2 HIT';x.closedAt=Date.now();changed=true}else{if(p<=x.t1&&x.result==='ACTIVE'){x.result='TP1 HIT · ACTIVE';x.sl=x.entry;x.trailing=true;changed=true}if(x.trailing&&x.atr>0){const next=Math.min(x.sl,p+x.atr*1.5);if(next<x.sl){x.sl=next;changed=true}}}}}if(changed){saveSignals();renderHistory()}}
function ema(a,n){const k=2/(n+1),o=Array(a.length);let seed=a.slice(0,n).reduce((s,v)=>s+v,0)/n;o[n-1]=seed;for(let i=n;i<a.length;i++)o[i]=a[i]*k+o[i-1]*(1-k);return o}
function atr(c,n){const tr=c.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-c[i-1].c),Math.abs(x.l-c[i-1].c)):x.h-x.l),o=Array(c.length).fill(null);o[n-1]=tr.slice(0,n).reduce((a,b)=>a+b,0)/n;for(let i=n;i<c.length;i++)o[i]=(o[i-1]*(n-1)+tr[i])/n;return o}
function supertrend(c){const a=atr(c,21),upper=[],lower=[],dir=[];for(let i=0;i<c.length;i++){if(a[i]===null){dir[i]=0;continue}const mid=(c[i].h+c[i].l)/2,bu=mid+a[i],bl=mid-a[i];upper[i]=i===20||upper[i-1]===undefined||bu<upper[i-1]||c[i-1].c>upper[i-1]?bu:upper[i-1];lower[i]=i===20||lower[i-1]===undefined||bl>lower[i-1]||c[i-1].c<lower[i-1]?bl:lower[i-1];if(i===20)dir[i]=c[i].c>=mid?1:-1;else dir[i]=dir[i-1]===1?(c[i].c<lower[i]?-1:1):(c[i].c>upper[i]?1:-1)}return dir}
function candle(c){
 if(c.length<25)return [0,'Not enough price history'];
 const n=c.length,last=c[n-1],p=c[n-2],a=c[n-3],bdy=Math.abs(p.c-p.o),rng=p.h-p.l,up=p.h-Math.max(p.o,p.c),dn=Math.min(p.o,p.c)-p.l;
 const bullEng=p.c>p.o&&a.c<a.o&&p.c>=a.o&&p.o<=a.c;
 const bearEng=p.c<p.o&&a.c>a.o&&p.c<=a.o&&p.o>=a.c;
 const hammer=rng>0&&dn>=Math.max(bdy*2,rng*.45)&&up<=rng*.25&&p.c>=p.o;
 const star=rng>0&&up>=Math.max(bdy*2,rng*.45)&&dn<=rng*.25&&p.c<=p.o;
 const maru=rng>0&&bdy/rng>=.82;
 const x=c[n-4],y=c[n-3],z=c[n-2];
 const morning=x.c<x.o&&Math.abs(y.c-y.o)<Math.abs(x.c-x.o)*.55&&z.c>z.o&&z.c>(x.o+x.c)/2;
 const evening=x.c>x.o&&Math.abs(y.c-y.o)<Math.abs(x.c-x.o)*.55&&z.c<z.o&&z.c<(x.o+x.c)/2;
 if(bullEng&&last.c>p.h)return [1,'Bullish Engulfing · confirmed'];
 if(bearEng&&last.c<p.l)return [-1,'Bearish Engulfing · confirmed'];
 if(hammer&&last.c>p.h)return [1,'Hammer · high breakout confirmed'];
 if(star&&last.c<p.l)return [-1,'Shooting Star · low breakdown confirmed'];
 if(morning&&last.c>z.h)return [1,'Morning Star · confirmed'];
 if(evening&&last.c<z.l)return [-1,'Evening Star · confirmed'];
 if(maru&&p.c>p.o&&last.c>p.h)return [1,'Bullish Marubozu · confirmed'];
 if(maru&&p.c<p.o&&last.c<p.l)return [-1,'Bearish Marubozu · confirmed'];
 const look=c.slice(n-21,n-1),res=Math.max(...look.map(k=>k.h)),sup=Math.min(...look.map(k=>k.l));
 if(last.c>res)return [1,'20-bar resistance breakout'];
 if(last.c<sup)return [-1,'20-bar support breakdown'];
 if(rng&&bdy/rng<.1)return [0,'Doji · wait for confirmation'];
 return [0,'No confirmed candle / chart breakout'];
}
function aTRValue(c){const a=atr(c,21);return a[a.length-1]||0}
function priceStructure(c){
 const n=c.length,window=c.slice(-20),cl=window.map(x=>x.c),atrNow=aTRValue(c);
 if(window.length<20||!atrNow)return {sideways:true,trend:0,efficiency:0,roomUp:0,roomDown:0};
 let travel=0;for(let i=1;i<cl.length;i++)travel+=Math.abs(cl[i]-cl[i-1]);
 const efficiency=travel?Math.abs(cl[cl.length-1]-cl[0])/travel:0;
 const meanX=9.5,meanY=cl.reduce((a,b)=>a+b,0)/cl.length;
 let num=0,den=0;for(let i=0;i<cl.length;i++){num+=(i-meanX)*(cl[i]-meanY);den+=(i-meanX)*(i-meanX)}
 const slope=den?num/den:0,trend=slope*19>atrNow*.25?1:slope*19< -atrNow*.25?-1:0;
 const levels=c.slice(Math.max(2,n-82),n-2),highs=[],lows=[];
 for(let i=1;i<levels.length-1;i++){
  if(levels[i].h>=levels[i-1].h&&levels[i].h>levels[i+1].h)highs.push(levels[i].h);
  if(levels[i].l<=levels[i-1].l&&levels[i].l<levels[i+1].l)lows.push(levels[i].l);
 }
 const entry=c[n-1].c,above=highs.filter(levelValue=>levelValue>entry).sort((a,b)=>a-b),below=lows.filter(levelValue=>levelValue<entry).sort((a,b)=>b-a);
 return {sideways:efficiency<.12,trend,efficiency,roomUp:above.length?above[0]-entry:Infinity,roomDown:below.length?entry-below[0]:Infinity};
}
function calculate(c,patternOverride=null){
 if(!Array.isArray(c)||c.length<30)throw Error('Not enough valid candles for indicator calculation');
 const closes=c.map(bar=>Number(bar.c));
 if(closes.some(value=>!Number.isFinite(value)))throw Error('Invalid candle close price');
 const fastEma=ema(closes,12),slowEma=ema(closes,26);
 const macdLine=closes.map((_,index)=>fastEma[index]!==undefined&&slowEma[index]!==undefined?fastEma[index]-slowEma[index]:null);
 const validMacd=macdLine.filter(value=>value!==null),signalValues=ema(validMacd,9),signalLine=Array(macdLine.length).fill(null);
 let signalIndex=0;for(let index=0;index<macdLine.length;index++){if(macdLine[index]!==null)signalLine[index]=signalValues[signalIndex++];}
 const lastIndex=c.length-1,pattern=patternOverride||candle(c),trend=supertrend(c)[lastIndex];
 const macdDirection=macdLine[lastIndex]===null||signalLine[lastIndex]===null?0:macdLine[lastIndex]>signalLine[lastIndex]?1:macdLine[lastIndex]<signalLine[lastIndex]?-1:0;
 const swingBars=c.slice(-7),swingLow=Math.min(...swingBars.map(bar=>Number(bar.l))),swingHigh=Math.max(...swingBars.map(bar=>Number(bar.h)));
 const entryPrice=closes[lastIndex],atrNow=aTRValue(c),stopPrice=pattern[0]===1?Math.min(swingLow,entryPrice-atrNow*1.5):pattern[0]===-1?Math.max(swingHigh,entryPrice+atrNow*1.5):null;
 const riskValue=stopPrice===null?0:Math.abs(entryPrice-stopPrice),structure=priceStructure(c);
 const availableRoom=pattern[0]===1?structure.roomUp:pattern[0]===-1?structure.roomDown:0;
 const rewardRiskClear=riskValue>0&&(availableRoom===Infinity||availableRoom>=1.5*riskValue);
 return {p:pattern,st:trend,md:macdDirection,m:macdLine[lastIndex],sig:signalLine[lastIndex],last:entryPrice,stop:stopPrice,risk:riskValue,t1:entryPrice+(pattern[0]===1?1:-1)*riskValue,t2:entryPrice+(pattern[0]===1?2:-2)*riskValue,atr:aTRValue(c),structure,rrClear:rewardRiskClear};
}


function emaTrend(c){
 if(!Array.isArray(c)||c.length<205)return 0;
 const closes=c.map(x=>Number(x.c)),e50=ema(closes,50),e200=ema(closes,200),i=closes.length-1,p=closes[i];
 return p>e50[i]&&e50[i]>e200[i]?1:p<e50[i]&&e50[i]<e200[i]?-1:0;
}
function breakoutRetest(c){
 if(c.length<35)return [0,'No breakout retest'];
 const last=c[c.length-1],a=aTRValue(c),base=c.slice(-26,-6);
 if(!a||base.length<20)return [0,'No breakout retest'];
 const resistance=Math.max(...base.map(x=>x.h)),support=Math.min(...base.map(x=>x.l)),recent=c.slice(-6,-1);
 const up=recent.some(x=>x.c>resistance),down=recent.some(x=>x.c<support);
 if(up&&last.l<=resistance+a*.25&&last.c>resistance)return [1,'Resistance breakout + retest'];
 if(down&&last.h>=support-a*.25&&last.c<support)return [-1,'Support breakdown + retest'];
 return [0,'No breakout retest'];
}

function rsiValue(c,n=14){if(!Array.isArray(c)||c.length<n+1)return 50;let gain=0,loss=0;for(let i=1;i<=n;i++){const d=c[i].c-c[i-1].c;if(d>0)gain+=d;else loss-=d;}let ag=gain/n,al=loss/n;for(let i=n+1;i<c.length;i++){const d=c[i].c-c[i-1].c;ag=(ag*(n-1)+Math.max(d,0))/n;al=(al*(n-1)+Math.max(-d,0))/n;}return al===0?100:100-100/(1+ag/al);}
function adxValue(c,n=14){if(!Array.isArray(c)||c.length<n*2+2)return {adx:0,plusDI:0,minusDI:0};const tr=[],pdm=[],mdm=[];for(let i=1;i<c.length;i++){const up=c[i].h-c[i-1].h,down=c[i-1].l-c[i].l;tr.push(Math.max(c[i].h-c[i].l,Math.abs(c[i].h-c[i-1].c),Math.abs(c[i].l-c[i-1].c)));pdm.push(up>down&&up>0?up:0);mdm.push(down>up&&down>0?down:0);}let st=tr.slice(0,n).reduce((a,b)=>a+b,0),sp=pdm.slice(0,n).reduce((a,b)=>a+b,0),sm=mdm.slice(0,n).reduce((a,b)=>a+b,0);const dx=[];for(let i=n;i<tr.length;i++){if(i>n){st=st-st/n+tr[i];sp=sp-sp/n+pdm[i];sm=sm-sm/n+mdm[i];}const plus=st?100*sp/st:0,minus=st?100*sm/st:0,den=plus+minus;dx.push(den?100*Math.abs(plus-minus)/den:0);}if(dx.length<n)return {adx:0,plusDI:0,minusDI:0};let adx=dx.slice(0,n).reduce((a,b)=>a+b,0)/n;for(let i=n;i<dx.length;i++)adx=(adx*(n-1)+dx[i])/n;return {adx,plusDI:st?100*sp/st:0,minusDI:st?100*sm/st:0};}
function volumeConfirmed(c){
 if(c.length<22)return false;
 const avg=c.slice(-21,-1).reduce((sum,x)=>sum+Number(x.v||0),0)/20;
 return avg>0&&Number(c[c.length-1].v||0)>=avg;
}
async function fetchSignalBars(symbol,interval,limit=300){
 const isCrypto=cryptoPairs.includes(symbol);
 if(isCrypto){
  const r=await fetchTimeout(API+'/klines?symbol='+encodeURIComponent(symbol)+'&interval='+interval+'&limit='+limit);
  if(!r.ok)throw Error('Binance '+interval+' HTTP '+r.status);
  const raw=await r.json();if(!Array.isArray(raw)||raw.length<205)throw Error('Insufficient '+interval+' candle history');
  return raw.slice(0,-1).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));
 }
 const r=await fetchTimeout(FX_API+'/'+encodeURIComponent(symbol)+'/ohlc?interval='+interval+'&limit='+limit);
 if(!r.ok)throw Error('Forex '+interval+' feed HTTP '+r.status);
 const d=await r.json();if(!Array.isArray(d.bars))throw Error('Forex '+interval+' bars unavailable');
 const bars=d.bars.filter(k=>!k.isOpen).map(k=>({t:Date.parse(k.openTime),o:+k.open,h:+k.high,l:+k.low,c:+k.close,v:+(k.tickVolume||0)})).sort((a,b)=>a.t-b.t);
 if(bars.length<205)throw Error('Insufficient Forex '+interval+' history');
 return bars;
}
async function evaluateSignal(symbol,c){
 const [m15,h1]=await Promise.all([fetchSignalBars(symbol,'15m',300),fetchSignalBars(symbol,'1h',300)]);
 let pattern=candle(c);
 if(!pattern[0]){const retest=breakoutRetest(c);if(retest[0])pattern=retest;}
 const x=calculate(c,pattern);
 const trend15=emaTrend(m15),trend1h=emaTrend(h1),trend5=emaTrend(c);
 const volumeOk=!cryptoPairs.includes(symbol)||volumeConfirmed(c);
 const rsi=rsiValue(c,14),adx=adxValue(c,14);
 const rsiOk=pattern[0]===1?rsi>=50&&rsi<72:pattern[0]===-1?rsi<=50&&rsi>28:false;
 const adxOk=adx.adx>=15&&(pattern[0]===1?adx.plusDI>adx.minusDI:pattern[0]===-1?adx.minusDI>adx.plusDI:false);
 const checks=[pattern[0],x.st,x.md];
 const sameDirection=pattern[0]!==0&&x.st===pattern[0]&&x.md===pattern[0];
 const htfOk=trend15!==0&&trend15===trend1h&&trend15===pattern[0]&&trend5===pattern[0];
 const reasons=[];
 if(!pattern[0]){
  reasons.push('No candle/retest pattern');
 }else{
  if(x.st!==pattern[0]||x.md!==pattern[0])reasons.push('Supertrend/MACD mismatch');
  if(!htfOk)reasons.push('EMA 5m/15m/1h not aligned');
  if(!volumeOk)reasons.push('Crypto volume below threshold');
  if(!rsiOk)reasons.push('RSI momentum not confirmed');
  if(!adxOk)reasons.push('ADX trend strength/direction weak');
  if(x.structure.sideways)reasons.push('Sideways filter');
  
  if(!x.rrClear)reasons.push('1:2 room filter');
  if(!(x.risk>0))reasons.push('Invalid stop/risk');
 }
 const filtersPass=reasons.length===0;
 return {...x,p:pattern,trend5,trend15,trend1h,volumeOk,htfOk,rsi,rsiOk,adx,adxOk,filtersPass,checks,reasons};
}

let priceChart=null,candleSeries=null,tradeSock=null,liveChartBar=null,liveChartSymbol='';
function initPriceChart(){
 const host=$('price-chart');
 if(!host||!window.LightweightCharts)return;
 if(priceChart){priceChart.applyOptions({width:host.clientWidth,height:host.clientHeight||380});return;}
 priceChart=LightweightCharts.createChart(host,{width:host.clientWidth,height:host.clientHeight||380,layout:{background:{color:'#0b1422'},textColor:'#9fb1c9'},grid:{vertLines:{color:'#1d2b3d'},horzLines:{color:'#1d2b3d'}},rightPriceScale:{borderColor:'#2a3b52'},timeScale:{borderColor:'#2a3b52',timeVisible:true,secondsVisible:false},crosshair:{mode:LightweightCharts.CrosshairMode.Normal}});
 candleSeries=priceChart.addCandlestickSeries({upColor:'#18c995',downColor:'#ff5d75',borderUpColor:'#18c995',borderDownColor:'#ff5d75',wickUpColor:'#18c995',wickDownColor:'#ff5d75'});
}
function connectSelectedTradeStream(symbol){
 if(tradeSock){try{tradeSock.close()}catch{}tradeSock=null;}
 if(market!=='crypto'){liveChartBar=null;liveChartSymbol=symbol;return;}
 try{
  tradeSock=new WebSocket('wss://stream.binance.com:9443/ws/'+symbol.toLowerCase()+'@aggTrade');
  tradeSock.onmessage=event=>{
   if(chosen!==symbol||market!=='crypto')return;
   let trade;try{trade=JSON.parse(event.data)}catch{return;}
   const p=Number(trade.p),time=Number(trade.T);
   if(!Number.isFinite(p)||!Number.isFinite(time)||!candleSeries)return;
   const intervalSeconds=chartInterval==='1h'?3600:chartInterval==='15m'?900:300;const bucket=Math.floor(time/(intervalSeconds*1000))*intervalSeconds;
   if(!liveChartBar||liveChartSymbol!==symbol||liveChartBar.time!==bucket){
    const previous=liveChartBar;
    const open=previous&&previous.time<bucket?previous.close:p;
    liveChartBar={time:bucket,open,high:p,low:p,close:p};
   }else{liveChartBar.high=Math.max(liveChartBar.high,p);liveChartBar.low=Math.min(liveChartBar.low,p);liveChartBar.close=p;}
   candleSeries.update({...liveChartBar});
   $('chart-price').textContent=price(p);
   if($('chart-status'))$('chart-status').textContent='LIVE TICK · Binance aggTrade';
  };
  tradeSock.onerror=()=>{if($('chart-status'))$('chart-status').textContent='Live chart stream reconnecting…';};
  tradeSock.onclose=()=>{if(chosen===symbol&&market==='crypto'&&$('chart-status'))$('chart-status').textContent='Live chart stream disconnected';};
 }catch(error){if($('chart-status'))$('chart-status').textContent='Live chart stream unavailable';}
}
async function loadChartTimeframe(symbol){
 const interval=chartInterval;
 $('chart-status').textContent='Loading '+interval+' chart…';
 try{
  let bars=[],forming=null;
  if(market==='crypto'){
   const r=await fetchTimeout(API+'/klines?symbol='+encodeURIComponent(symbol)+'&interval='+interval+'&limit=500');
   if(!r.ok)throw Error('Binance chart HTTP '+r.status);
   const raw=await r.json();
   if(!Array.isArray(raw)||!raw.length)throw Error('No chart candles returned');
   bars=raw.slice(0,-1).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));
   const k=raw[raw.length-1];forming={t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]};
  }else{
   const r=await fetchTimeout(FX_API+'/'+encodeURIComponent(symbol)+'/ohlc?interval='+interval+'&limit=500');
   if(!r.ok)throw Error('Forex chart feed HTTP '+r.status);
   const data=await r.json();if(!Array.isArray(data.bars))throw Error('Forex chart candles unavailable');
   bars=data.bars.filter(k=>!k.isOpen).map(k=>({t:Date.parse(k.openTime),o:+k.open,h:+k.high,l:+k.low,c:+k.close,v:+(k.tickVolume||0)})).sort((x,y)=>x.t-y.t);
  }
  if(chartInterval!==interval||chosen!==symbol)return;
  updatePriceChart(bars,symbol,market==='crypto'?forming:null);
  if($('chart-status'))$('chart-status').textContent=interval+' chart loaded'+(market==='crypto'?' · live ticks':' · provider OHLC');
 }catch(error){if(chartInterval===interval&&chosen===symbol&&$('chart-status'))$('chart-status') .textContent='Chart unavailable: '+error.message;}
}
function updatePriceChart(c,symbol,formingBar=null){
 initPriceChart();
 const chartHost=$('price-chart');const placeholder=chartHost&&chartHost.querySelector('.chart-placeholder');if(placeholder)placeholder.remove();
 $('chart-title').textContent=symbol;
 $('chart-price').textContent=c.length?price(c[c.length-1].c):'—';if($('chart-status'))$('chart-status').textContent=c.length?chartInterval+' candles loaded':'Waiting for candle data';
 if(!candleSeries)return;
 const data=c.filter(bar=>Number.isFinite(Number(bar.t))&&Number.isFinite(Number(bar.o))&&Number.isFinite(Number(bar.h))&&Number.isFinite(Number(bar.l))&&Number.isFinite(Number(bar.c))).map(bar=>({time:Math.floor(Number(bar.t)/1000),open:Number(bar.o),high:Number(bar.h),low:Number(bar.l),close:Number(bar.c)}));
 if(formingBar){const live={time:Math.floor(Number(formingBar.t)/1000),open:Number(formingBar.o),high:Number(formingBar.h),low:Number(formingBar.l),close:Number(formingBar.c)};if(Number.isFinite(live.time)&&live.time>0)data.push(live);liveChartBar={...live};liveChartSymbol=symbol;}else{liveChartBar=null;liveChartSymbol=symbol;}
 candleSeries.setData(data);
 priceChart.timeScale().fitContent();
}
window.addEventListener('resize',()=>{if(priceChart){const host=$('price-chart');priceChart.applyOptions({width:host.clientWidth,height:host.clientHeight||380});}});

function put(id,value,note,dir){$(id).textContent=value;$(id+'-note').textContent=note;$(id).className=dir>0?'bull':dir<0?'bear':'neutral'}
function resetAnalysis(message){$('selected').textContent=message;$('entry').textContent='—';$('target-one').textContent='—';$('target-two').textContent='—';$('stoploss').textContent='—';$('strength-value').textContent='0 / 3';$('strength-bar').style.width='0%';$('agreement').textContent='Waiting';$('agreement-note').textContent='Select a pair to calculate the three indicators.';$('agreement-bar').style.width='0%';$('signal').textContent='NO TRADE';$('signal').className='signal no-trade';['candle','st','macd','ema5','ema15','ema1h','volume-check','rsi','adx'].forEach(id=>{if($(id))put(id,'—','Waiting for supported data',0)});$('refresh').disabled=true;$('updated').textContent='No analysis available'}
async function analyzePair(symbol){
 chosen=symbol;updateOverview();$('asset-title').textContent=symbol;$('selected').textContent=symbol+' · Loading 5m + 15m + 1h confirmation…';$('signal').textContent='NO TRADE';$('signal').className='signal';$('refresh').disabled=true;
 try{
  const c=await fetchSignalBars(symbol,'5m',500);
  if(chartInterval==='5m')updatePriceChart(c,symbol,null);else await loadChartTimeframe(symbol);
  if(market==='crypto')connectSelectedTradeStream(symbol);
  const x=await evaluateSignal(symbol,c);
  put('candle',x.p[1],x.p[0]?'Pattern / breakout confirmation':'Waiting for candle or retest',x.p[0]);
  put('st',x.st>0?'BULLISH':x.st<0?'BEARISH':'WAITING','Supertrend 21,1',x.st);
  put('macd',x.md>0?'BULLISH':x.md<0?'BEARISH':'NEUTRAL',x.m===null?'MACD warming up':'MACD 12,26,9',x.md);
  put('ema5',x.trend5>0?'BULLISH':x.trend5<0?'BEARISH':'MIXED','EMA 50 / 200 · 5m',x.trend5);
  put('ema15',x.trend15>0?'BULLISH':x.trend15<0?'BEARISH':'MIXED','EMA 50 / 200 · 15m',x.trend15);
  put('ema1h',x.trend1h>0?'BULLISH':x.trend1h<0?'BEARISH':'MIXED','EMA 50 / 200 · 1h',x.trend1h);
  put('volume-check',cryptoPairs.includes(symbol)?(x.volumeOk?'CONFIRMED':'LOW'):'N/A · FX',cryptoPairs.includes(symbol)?'Last closed volume vs 20-bar average':'Tick volume not used as spread data is unavailable',x.volumeOk?1:0);
  put('rsi',x.rsi.toFixed(1),'RSI 14 · '+(x.rsiOk?'Momentum confirmed':'Waiting for direction'),x.rsiOk?x.p[0]:0);
  put('adx',x.adx.adx.toFixed(1),'ADX 14 · +DI '+x.adx.plusDI.toFixed(1)+' / −DI '+x.adx.minusDI.toFixed(1),x.adxOk?x.p[0]:0);
  const isCrypto=cryptoPairs.includes(symbol),scoreParts=[x.p[0]!==0,x.st!==0,x.md!==0,x.trend5===x.p[0]&&x.p[0]!==0,x.trend15===x.p[0]&&x.p[0]!==0,x.trend1h===x.p[0]&&x.p[0]!==0];if(isCrypto)scoreParts.push(x.volumeOk);const score=scoreParts.filter(Boolean).length,scoreTotal=scoreParts.length,agree=score,buy=x.filtersPass&&x.p[0]===1,sell=x.filtersPass&&x.p[0]===-1,signalText=buy?'BUY':sell?'SELL':'NO TRADE';
  $('signal').textContent=signalText;$('signal').className='signal '+(buy?'buy':sell?'sell':'no-trade');
  const reason= !x.p[0]?'No candle/retest pattern':!x.htfOk?'15m / 1h EMA trend not aligned':!x.volumeOk?'Crypto volume confirmation failed':!x.rsiOk?'RSI momentum not confirmed':!x.adxOk?'ADX trend strength/direction weak':x.structure.sideways?'Sideways market':!x.rrClear?'Insufficient 1:2 room':!x.st||!x.md?'Indicator confirmation incomplete':'Trend / momentum mismatch';
  $('selected').textContent=signalText+' · '+(buy||sell?'All filters confirmed.':reason)+' · 5m entry';$('diagnostic').textContent=buy||sell?'All signal filters passed.':('Blocked by: '+x.reasons.join(' · '));
  $('entry').textContent=buy||sell?price(x.last):'—';$('target-one').textContent=buy||sell?price(x.t1):'—';$('target-two').textContent=buy||sell?price(x.t2):'—';$('stoploss').textContent=buy||sell?price(x.stop):'—';
  $('strength-value').textContent=agree+' / '+scoreTotal;$('strength-bar').style.width=(agree/scoreTotal*100)+'%';
  $('agreement').textContent=buy?'BULLISH':sell?'BEARISH':'MIXED';
  $('agreement-note').textContent='EMA 5m/15m/1h · Supertrend · MACD · '+(x.volumeOk?'Volume OK':'Volume low');
  $('agreement-bar').style.width=((buy||sell?7:agree)/7*100)+'%';
  if(buy||sell)addHistory(symbol,signalText,x,c[c.length-1].t);
  $('updated').textContent='Updated '+new Date().toLocaleTimeString();$('refresh').disabled=false;
 }catch(e){console.error('VIMAL analysis error',e);resetAnalysis(symbol+' · Analysis unavailable: '+(e&&e.message?e.message:String(e)));$('updated').textContent='Check data feed / timeframe history';$('asset-title').textContent=symbol;updateOverview()}
}

let scanToken=0,scanBusy=false,scanTimer=null;
async function scanAllCrypto(){
 if(!symbols.size||scanBusy)return;
 const run=++scanToken;scanBusy=true;
 const list=[...symbols];let next=0,checked=0,signals=0,failed=0;const blockers={},errors={};
 $('market-hint').textContent='Auto-scanning all '+list.length+' Crypto USDT pairs for strict 5-minute BUY / SELL signals…';
 async function worker(){
  while(run===scanToken){
   const idx=next++;if(idx>=list.length)return;
   const symbol=list[idx];
   try{
    const r=await fetchTimeout(API+'/klines?symbol='+encodeURIComponent(symbol)+'&interval=5m&limit=500');
    if(!r.ok)throw Error('HTTP '+r.status);
    const raw=await r.json();
    if(!Array.isArray(raw)||raw.length<120)throw Error('Insufficient candles');
    const c=raw.slice(0,-1).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));
    if(c.length<100)throw Error('Insufficient closed candles');
    const x=await evaluateSignal(symbol,c);
    const buy=x.filtersPass&&x.p[0]===1,sell=x.filtersPass&&x.p[0]===-1;
    if(buy||sell){const before=signalHistory.length;addHistory(symbol,buy?'BUY':'SELL',x,c[c.length-1].t);if(signalHistory.length>before)signals++}else{x.reasons.forEach(reason=>blockers[reason]=(blockers[reason]||0)+1)}
   }catch(e){failed++;const msg=String(e&&e.message||e).slice(0,65);errors[msg]=(errors[msg]||0)+1}
   checked++;
   if(checked%20===0||checked===list.length){
    if(market==='crypto')$('market-hint').textContent='Scanning Crypto pairs: '+checked+'/'+list.length+' · New BUY/SELL signals: '+signals;
   }
  }
 }
 try{await Promise.all(Array.from({length:5},()=>worker()))}
 finally{
  scanBusy=false;
  if(run===scanToken){
   if(market==='crypto')$('market-hint').textContent='Crypto scan '+checked+'/'+list.length+' · New signals '+signals+' · Blockers: '+Object.entries(blockers).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>k+' '+v).join(' | ')+(failed?' · Data errors '+failed+' ('+Object.entries(errors).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k,v])=>k+' '+v).join('; ')+')':'')+'. Next scan 5m.';
  }
 }
}

let forexScanBusy=false;
async function scanAllForex(){
 if(forexScanBusy)return;forexScanBusy=true;
 const list=forexPairs;let next=0,checked=0,signals=0,failed=0;const blockers={},errors={};
 $('market-hint').textContent='Auto-scanning Forex 5-minute candles: 0/12…';
 async function worker(){while(true){const i=next++;if(i>=list.length)return;const symbol=list[i];try{
  const r=await fetchTimeout(FX_API+'/'+encodeURIComponent(symbol)+'/ohlc?interval=5m&limit=288');if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(!Array.isArray(d.bars))throw Error('No candle bars');
  const c=d.bars.filter(k=>!k.isOpen).map(k=>({t:Date.parse(k.openTime),o:+k.open,h:+k.high,l:+k.low,c:+k.close,v:+(k.tickVolume||0)})).sort((a,b)=>a.t-b.t);
  if(c.length<100)throw Error('Insufficient closed bars');const last=c[c.length-1],prev=c[Math.max(0,c.length-2)],pct=prev.c?(last.c-prev.c)/prev.c*100:0;
  tickers.set(symbol,{s:symbol,c:last.c,q:0,change:last.c-prev.c,pct});
  const x=await evaluateSignal(symbol,c);
  const buy=x.filtersPass&&x.p[0]===1,sell=x.filtersPass&&x.p[0]===-1;
  if(buy||sell){const before=signalHistory.length;addHistory(symbol,buy?'BUY':'SELL',x,last.t);if(signalHistory.length>before)signals++}else{x.reasons.forEach(reason=>blockers[reason]=(blockers[reason]||0)+1)}
 }catch(e){failed++;const msg=String(e&&e.message||e).slice(0,65);errors[msg]=(errors[msg]||0)+1}checked++;if(market==='forex')$('market-hint').textContent='Forex scan '+checked+'/12 · New BUY/SELL: '+signals+(failed?' · Data errors: '+failed:'');}}
 try{await Promise.all(Array.from({length:4},()=>worker()));}finally{forexScanBusy=false;}
 if(market==='forex'){$('market-hint').textContent='Forex scan '+checked+'/12 · New signals '+signals+' · Blockers: '+Object.entries(blockers).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>k+' '+v).join(' | ')+(failed?' · Data errors '+failed+' ('+Object.entries(errors).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k,v])=>k+' '+v).join('; ')+')':'')+'. Next scan 1m.';status(failed===12?'FOREX DATA ERROR':failed?'FOREX DATA: PARTIAL':'FOREX DATA: LIVE',failed===0);$('overview-source').textContent=failed?'Biquote MT5/CFD feed · '+(12-failed)+'/12 available':'Biquote MT5/CFD feed · 12/12 available';$('ticker').innerHTML=list.map(sym=>{const q=tickers.get(sym);return q?'<span>'+sym+' &nbsp; '+price(q.c)+' &nbsp; <b class="'+(q.pct>=0?'pos':'neg')+'">'+(q.pct>0?'+':'')+q.pct.toFixed(2)+'%</b></span>':''}).join('')||'<span>Forex quotes unavailable</span>';
 $('pairs').innerHTML=list.map(sym=>{const q=tickers.get(sym);return '<tr><td><button class="pair" data-forex="'+sym+'">'+sym+'</button></td><td>'+(q?price(q.c):'—')+'</td><td class="'+(q&&q.pct>=0?'pos':'neg')+'">'+(q?(q.pct>0?'+':'')+q.pct.toFixed(2)+'%':'—')+'</td><td class="'+(q?'pos':'neg')+'">'+(q?'LIVE':'DATA NEEDED')+'</td></tr>'}).join('');$('pair-picker-list').innerHTML=list.map(sym=>{const q=tickers.get(sym);return pairRow(sym,pairIcon(sym),q?price(q.c):'—',q?price(Math.abs(q.change)):'—',q?Math.abs(q.pct).toFixed(2)+'%':'—',q?(q.pct>=0?'pos':'neg'):'neutral')}).join('');updateOpenSignals();}
}
async function runBacktest(){
 if(!chosen){$('backtest-result').textContent='પહેલા pair પસંદ કરો.';return;}
 $('backtest-result').textContent='Backtest ચાલી રહ્યું છે…';$('backtest-run').disabled=true;
 try{
  let c;if(market==='crypto'){const r=await fetchTimeout(API+'/klines?symbol='+encodeURIComponent(chosen)+'&interval=5m&limit=500');if(!r.ok)throw Error('Candle API error');const raw=await r.json();c=raw.slice(0,-1).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));}
  else{const r=await fetchTimeout(FX_API+'/'+encodeURIComponent(chosen)+'/ohlc?interval=5m&limit=288');if(!r.ok)throw Error('Forex API error');const d=await r.json();c=d.bars.filter(k=>!k.isOpen).map(k=>({t:Date.parse(k.openTime),o:+k.open,h:+k.high,l:+k.low,c:+k.close,v:+(k.tickVolume||0)})).sort((a,b)=>a.t-b.t);}
  let trades=0,wins=0,losses=0,tp1=0,ambiguous=0;
  for(let i=100;i<c.length-3;i++){
   const hist=c.slice(0,i+1),x=calculate(hist),checks=[x.p[0],x.st,x.md],pass=!x.structure.sideways&&x.structure.trend===x.p[0]&&x.rrClear;
   const side=pass&&checks.every(v=>v===1)?1:pass&&checks.every(v=>v===-1)?-1:0;if(!side||!x.risk)continue;
   trades++;let outcome='OPEN';
   for(let j=i+1;j<c.length;j++){const bar=c[j],sl=side===1?bar.l<=x.stop:bar.h>=x.stop,t1=side===1?bar.h>=x.t1:bar.l<=x.t1,t2=side===1?bar.h>=x.t2:bar.l<=x.t2;
    if(sl){outcome='LOSS';break;}if(t2){outcome='WIN';break;}if(t1){tp1++;outcome='TP1';break;}}
   if(outcome==='WIN')wins++;else if(outcome==='LOSS')losses++;else if(outcome==='TP1')wins++;
  }
  const resolved=wins+losses,rate=resolved?((wins/resolved)*100).toFixed(1):'0.0';
  $('backtest-result').textContent=chosen+' · '+trades+' signals · TP2/TP1 winners '+wins+' · SL '+losses+' · TP1 touched '+tp1+' · Win rate '+rate+'% (ambiguous same-bar SL prioritised). Historical sample only; not a guarantee.';
 }catch(e){$('backtest-result').textContent='Backtest error: '+e.message;}finally{$('backtest-run').disabled=false;}
}
function selectPair(symbol){chosen=symbol;analyzePair(symbol);clearInterval(timer);timer=setInterval(()=>{if(chosen===symbol)analyzePair(symbol)},60000)}
$('pairs').addEventListener('click',e=>{const b=e.target.closest('[data-pair]');if(b)selectPair(b.dataset.pair)});$('pair-picker-toggle').addEventListener('click',()=>{$('pair-picker-toggle').parentElement.classList.toggle('open')});$('pair-picker-list').addEventListener('click',e=>{const b=e.target.closest('[data-picker-pair]');if(!b)return;const pair=b.dataset.pickerPair;$('pair-picker-toggle').parentElement.classList.remove('open');$('pair-select').value=pair;selectPair(pair)});document.addEventListener('click',e=>{if(!e.target.closest('.pair-picker'))$('pair-picker-toggle').parentElement.classList.remove('open')});$('pair-select').addEventListener('change',e=>{if(e.target.value)selectPair(e.target.value)});$('search').addEventListener('input',render);$('filter').addEventListener('change',render);$('refresh').addEventListener('click',()=>{if(chosen)analyzePair(chosen)});
let forexPollTimer=null,cryptoRetryTimer=null,forexLastGood=0;
async function startForexIndependently(){
 await scanAllForex();
 if(forexPollTimer)clearInterval(forexPollTimer);
 forexPollTimer=setInterval(()=>scanAllForex(),60000);
}
async function startCryptoIndependently(){
 try{
  status('Loading Binance symbols…');
  const r=await fetchTimeout(API+'/exchangeInfo');if(!r.ok)throw Error('Exchange list HTTP '+r.status);
  const d=await r.json();symbols=new Set(d.symbols.filter(x=>x.status==='TRADING'&&x.quoteAsset==='USDT'&&x.isSpotTradingAllowed&&cryptoPairs.includes(x.symbol)).map(x=>x.symbol));
  if(symbols.size!==cryptoPairs.length)throw Error('Binance returned '+symbols.size+'/'+cryptoPairs.length+' approved pairs');
  await scanAllCrypto();
  if(scanTimer)clearInterval(scanTimer);scanTimer=setInterval(()=>scanAllCrypto(),300000);
  if(sock){try{sock.close()}catch{}}
  sock=new WebSocket(WS);
  sock.onopen=()=>{if(market==='crypto'){status('CRYPTO DATA: LIVE',true);$('chart-status').textContent='Connecting live trade ticks…';if(!chosen&&symbols.has('BTCUSDT'))selectPair('BTCUSDT')}};
  sock.onmessage=e=>{let a;try{a=JSON.parse(e.data)}catch{return}if(!Array.isArray(a))return;a.forEach(x=>{if(symbols.has(x.s)){const o=+x.o,c=+x.c;tickers.set(x.s,{s:x.s,c:x.c,q:+x.q,change:c-o,pct:o?(c-o)/o*100:0})}});updateOpenSignals();if(market==='crypto'){render();if(chosen&&tickers.has(chosen))$('chart-price').textContent=price(tickers.get(chosen).c)}};
  sock.onerror=()=>{if(market==='crypto')status('CRYPTO DATA ERROR')};
  sock.onclose=()=>{if(market==='crypto')status('CRYPTO RECONNECTING');if(cryptoRetryTimer)clearTimeout(cryptoRetryTimer);cryptoRetryTimer=setTimeout(startCryptoIndependently,5000)};
 }catch(e){if(market==='crypto')status('CRYPTO DATA ERROR: '+e.message);if(cryptoRetryTimer)clearTimeout(cryptoRetryTimer);cryptoRetryTimer=setTimeout(startCryptoIndependently,15000)}
}
async function start(){syncRemoteSignals();setInterval(syncRemoteSignals,60000);startForexIndependently();startCryptoIndependently();}
function setMarket(next){market=next;renderHistory();updateOverview();const table=$('pairs').closest('.table-wrap');if(table)table.scrollLeft=0;document.querySelectorAll('[data-market]').forEach(b=>b.classList.toggle('active',b.dataset.market===market));$('search').value='';$('filter').value='all';clearInterval(timer);chosen='';if(market==='crypto'){$('market-title').textContent='Crypto Market';$('market-desc').textContent='12 selected major Crypto USDT pairs · Select a pair to analyse.';$('market-hint').textContent='Crypto prices are public Binance spot data. No exchange API key is required.';render();status('CRYPTO DATA: LIVE',sock&&sock.readyState===1);resetAnalysis('કોઈ pair પસંદ કરેલ નથી · Select a crypto pair above.')}else{$('market-title').textContent='Forex Market';$('market-desc').textContent='12 selected major Forex currency pairs.';$('market-hint').textContent='Forex 5-minute OHLC feed · Biquote public MT5/CFD indicative prices · Checking pair availability…';$('pairs').innerHTML=forexPairs.map(x=>'<tr><td><button class="pair" data-forex="'+x+'">'+x+'</button></td><td>—</td><td>—</td><td class="neg">DATA NEEDED</td></tr>').join('');status('FOREX DATA: CONNECTING');scanAllForex();$('overview-count').textContent=forexPairs.length+' pairs';$('overview-source').textContent='Biquote MT5 feed';$('pair-select').innerHTML='<option value="">Select Forex Pair</option>'+forexPairs.map(x=>'<option value="'+x+'">'+x+'</option>').join('');$('pair-picker-list').innerHTML=forexPairs.map(x=>pairRow(x,pairIcon(x),'—','—','—','neutral')).join('');$('pair-picker-toggle').textContent='Select Forex Pair  ▾';$('ticker').innerHTML='<span>Loading Forex quotes…</span>';$('asset-title').textContent='Select a Forex pair';resetAnalysis('Forex live 5-minute feed is not connected yet.')}}
document.querySelectorAll('[data-chart-interval]').forEach(b=>b.addEventListener('click',()=>{const next=b.dataset.chartInterval;if(!['5m','15m','1h'].includes(next)||next===chartInterval)return;chartInterval=next;document.querySelectorAll('[data-chart-interval]').forEach(x=>x.classList.toggle('active',x===b));if(chosen)loadChartTimeframe(chosen)}));
document.querySelectorAll('[data-market]').forEach(b=>b.addEventListener('click',()=>setMarket(b.dataset.market)));$('side-refresh').addEventListener('click',()=>{if(chosen&&market==='crypto')analyzePair(chosen)});$('pairs').addEventListener('click',e=>{const b=e.target.closest('[data-forex]');if(b)selectPair(b.dataset.forex)});$('search').addEventListener('input',()=>{if(market==='forex')$('pairs').innerHTML=forexPairs.filter(x=>x.includes($('search').value.trim().toUpperCase())).map(x=>'<tr><td><button class="pair" data-forex="'+x+'">'+x+'</button></td><td>—</td><td>—</td><td class="neg">DATA NEEDED</td></tr>').join('')||'<tr><td colspan="4">No matching Forex pair.</td></tr>'});$('signal-list-tab').addEventListener('click',()=>{historyMode='today';$('signal-list-tab').classList.add('active');$('history-tab').classList.remove('active');renderHistory()});$('history-tab').addEventListener('click',()=>{historyMode='all';$('history-tab').classList.add('active');$('signal-list-tab').classList.remove('active');renderHistory()});$('backtest-run').addEventListener('click',runBacktest);renderHistory();start();

;/* ===== VIMAL FIXES: merged from fixes.js ===== */
const lastResult={};
const oldEvaluate=evaluateSignal;
evaluateSignal=async function(symbol,c){
 if(!(Date.now()-c[c.length-1].t<=15*60000))throw Error('Market closed / old data');
 return lastResult[symbol]=await oldEvaluate(symbol,c);
};
const oldAnalyze=analyzePair;let queue=Promise.resolve();
analyzePair=function(symbol){
 chosen=symbol;
 queue=queue.then(async()=>{
  if(chosen!==symbol)return;
  delete lastResult[symbol];
  await oldAnalyze(symbol);
  const x=lastResult[symbol];if(!x||chosen!==symbol)return;
  const d=x.p[0],parts=[d!==0,d!==0&&x.st===d,d!==0&&x.md===d,d!==0&&x.trend5===d,d!==0&&x.trend15===d,d!==0&&x.trend1h===d,x.rsiOk,x.adxOk];
  if(cryptoPairs.includes(symbol))parts.push(x.volumeOk);
  const score=parts.filter(Boolean).length,pct=score/parts.length*100+'%';
  $('strength-value').textContent=score+' / '+parts.length;
  $('strength-bar').style.width=pct;$('agreement-bar').style.width=pct;
  if(!x.filtersPass)$('selected').textContent='NO TRADE · '+x.reasons[0]+' · 5m entry';
 }).catch(console.error);
 return queue;
};
const oldChart=updatePriceChart;let chartKey='';
updatePriceChart=function(c,symbol,forming=null){
 const key=symbol+chartInterval,b=liveChartBar;
 if(!forming&&market==='crypto'&&b&&liveChartSymbol===symbol&&c.length&&b.time*1000>c[c.length-1].t)forming={t:b.time*1000,o:b.open,h:b.high,l:b.low,c:b.close};
 const range=key===chartKey&&priceChart?priceChart.timeScale().getVisibleLogicalRange():null;
 oldChart(c,symbol,forming);chartKey=key;
 if(range)priceChart.timeScale().setVisibleLogicalRange(range);
};
async function replayOpenSignals(){
 let changed=false;
 for(const s of signalHistory.filter(s=>!s.result||s.result.includes('ACTIVE'))){
  try{
   const bars=await fetchSignalBars(s.symbol,'5m',cryptoPairs.includes(s.symbol)?1000:500),side=s.signal==='BUY'?1:-1;
   if(bars[0].t>s.candleTime){s.result='UNKNOWN (old)';changed=true;continue}
   let sl=s.entry-side*s.risk,hit1=false;
   for(const b of bars){
    if(b.t<=s.candleTime)continue;
    if(side>0?b.l<=sl:b.h>=sl){s.result=hit1?'BREAKEVEN':'SL HIT';changed=true;break}
    if(side>0?b.h>=s.t2:b.l<=s.t2){s.result='TP2 HIT';changed=true;break}
    if(!hit1&&(side>0?b.h>=s.t1:b.l<=s.t1)){hit1=true;sl=s.entry;
     if(s.result==='ACTIVE'){s.result='TP1 HIT · ACTIVE';s.sl=s.entry;s.trailing=true;changed=true}}
   }
  }catch(e){console.warn(s.symbol,e.message)}
 }
 if(changed){saveSignals();renderHistory()}
}
const oldUpdateOpen=updateOpenSignals;
updateOpenSignals=function(){
 const closed=signalHistory.filter(s=>s.result==='UNKNOWN (old)').map(s=>[s,s.result]);
 oldUpdateOpen();closed.forEach(([s,r])=>s.result=r);
};
setTimeout(replayOpenSignals,3000);setInterval(replayOpenSignals,60000);
runBacktest=async function(){
 const out=$('backtest-result'),symbol=chosen;
 if(!symbol){out.textContent='પહેલા pair પસંદ કરો.';return}
 out.textContent='Backtest ચાલી રહ્યું છે…';$('backtest-run').disabled=true;
 try{
  const [c,m15,h1]=await Promise.all(['5m','15m','1h'].map(i=>fetchSignalBars(symbol,i,cryptoPairs.includes(symbol)?1000:500)));
  const crypto=cryptoPairs.includes(symbol),cost=crypto?0.002:0.00015;
  let n=0,win=0,loss=0,even=0,total=0;
  for(let i=210;i<c.length-1;i++){
   const hist=c.slice(0,i+1),end=c[i].t+300000;
   let p=candle(hist);if(!p[0]){const r=breakoutRetest(hist);if(r[0])p=r}
   const d=p[0];if(!d)continue;
   const x=calculate(hist,p);
   const rv=rsiValue(hist,14),av=adxValue(hist,14),rsiPass=d===1?rv>=50&&rv<72:rv<=50&&rv>28,adxPass=av.adx>=15&&(d===1?av.plusDI>av.minusDI:av.minusDI>av.plusDI);
   if(x.st!==d||x.md!==d||x.structure.sideways||!x.rrClear||!(x.risk>0)||!rsiPass||!adxPass)continue;
   if(crypto&&!volumeConfirmed(hist))continue;
   if(emaTrend(hist)!==d||emaTrend(m15.filter(b=>b.t+900000<=end))!==d||emaTrend(h1.filter(b=>b.t+3600000<=end))!==d)continue;
   let sl=x.stop,hit1=false,R=null,j=i+1;
   for(;j<c.length;j++){const b=c[j];
    if(d>0?b.l<=sl:b.h>=sl){R=hit1?0:-1;break}
    if(d>0?b.h>=x.t2:b.l<=x.t2){R=2;break}
    if(!hit1&&(d>0?b.h>=x.t1:b.l<=x.t1)){hit1=true;sl=x.last}
   }
   if(R===null)break;
   n++;if(R>0)win++;else if(R<0)loss++;else even++;
   total+=R-cost*x.last/x.risk;i=j;
  }
  out.textContent=symbol+' · Trades '+n+' · TP2 '+win+' · SL '+loss+' · Breakeven '+even+' · Net '+total.toFixed(2)+'R (estimated cost included). Past sample only.';
 }catch(e){out.textContent='Backtest error: '+e.message}
 finally{$('backtest-run').disabled=false}
};
document.addEventListener('click',e=>{if(e.target.closest('#backtest-run')){e.stopPropagation();runBacktest()}},true);
$('search').addEventListener('input',()=>{
 if(market!=='forex')return;
 const q=$('search').value.trim().toUpperCase();
 $('pairs').innerHTML=forexPairs.filter(s=>s.includes(q)).map(s=>{const t=tickers.get(s);return '<tr><td><button class="pair" data-forex="'+s+'">'+s+'</button></td><td>'+(t?price(t.c):'—')+'</td><td>'+(t?t.pct.toFixed(2)+'%':'—')+'</td><td>'+(t?'LIVE':'DATA NEEDED')+'</td></tr>'}).join('')||'<tr><td colspan="4">No matching Forex pair.</td></tr>';
});

;/* ===== 30-day backtest, 12 crypto pairs: aligned with live six-indicator strategy ===== */
(function(){
 const TF={'5m':300000,'15m':900000,'1h':3600000};
 async function history(symbol,interval,from){
  let all=[],end=Date.now();
  while(true){
   const r=await fetchTimeout(API+'/klines?symbol='+symbol+'&interval='+interval+'&limit=1000&endTime='+end);
   if(!r.ok)throw Error('HTTP '+r.status);
   const raw=await r.json();if(!Array.isArray(raw)||!raw.length)break;
   all=raw.map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]})).concat(all);
   if(raw[0][0]<=from||raw.length<1000)break;
   end=raw[0][0]-1;
  }
  return all.filter(b=>b.t>=from&&b.t+TF[interval]<=Date.now());
 }
 async function testPair(symbol,start){
  const [c,m15,h1]=await Promise.all(Object.keys(TF).map(i=>history(symbol,i,start-300*TF[i])));
  const out={n:0,win:0,loss:0,even:0,net:0};
  let a=0,b=0;
  for(let i=499;i<c.length-1;i++){
   if(i%300===0)await new Promise(r=>setTimeout(r,0));
   if(c[i].t<start||!volumeConfirmed(c.slice(i-21,i+1)))continue;
   const hist=c.slice(i-498,i+1),end=c[i].t+TF['5m'];
   let p=candle(hist);if(!p[0]){const r=breakoutRetest(hist);if(r[0])p=r}
   const d=p[0];if(!d)continue;
   const x=calculate(hist,p),rv=rsiValue(hist,14),av=adxValue(hist,14);
   const rsiPass=d===1?rv>=50&&rv<72:rv<=50&&rv>28;
   const adxPass=av.adx>=15&&(d===1?av.plusDI>av.minusDI:av.minusDI>av.plusDI);
   if(x.st!==d||x.md!==d||x.structure.sideways||!x.rrClear||!(x.risk>0)||emaTrend(hist)!==d||!rsiPass||!adxPass)continue;
   while(a<m15.length&&m15[a].t+TF['15m']<=end)a++;
   while(b<h1.length&&h1[b].t+TF['1h']<=end)b++;
   if(emaTrend(m15.slice(Math.max(0,a-299),a))!==d||emaTrend(h1.slice(Math.max(0,b-299),b))!==d)continue;
   let sl=x.stop,hit1=false,R=null,j=i+1;
   for(;j<c.length;j++){const k=c[j];
    if(d>0?k.l<=sl:k.h>=sl){R=hit1?0:-1;break}
    if(d>0?k.h>=x.t2:k.l<=x.t2){R=2;break}
    if(!hit1&&(d>0?k.h>=x.t1:k.l<=x.t1)){hit1=true;sl=x.last}
   }
   if(R===null)break;
   out.n++;if(R>0)out.win++;else if(R<0)out.loss++;else out.even++;
   out.net+=R-0.002*x.last/x.risk;i=j;
  }
  return out;
 }
 if(document.getElementById('backtest-30-run'))return;
 const btn=document.createElement('button');
 btn.id='backtest-30-run';btn.type='button';btn.textContent='30-Day Backtest (12 Crypto)';
 btn.className=$('backtest-run').className;
 $('backtest-run').after(btn);
 btn.addEventListener('click',async()=>{
  const out=$('backtest-result'),start=Date.now()-30*86400000,lines=[];
  const total={n:0,win:0,loss:0,even:0,net:0};let failed=0;
  btn.disabled=true;out.style.whiteSpace='pre-line';
  try{
   for(const [i,symbol] of cryptoPairs.entries()){
    out.textContent='Testing '+symbol+' ('+(i+1)+'/12)…\\n'+lines.join('\\n');
    try{const result=await testPair(symbol,start);for(const key in total)total[key]+=result[key];lines.push(symbol+': '+result.n+' trades · TP2 '+result.win+' · SL '+result.loss+' · BE '+result.even+' · '+result.net.toFixed(2)+'R');}
    catch(e){failed++;lines.push(symbol+': error '+e.message);}
   }
   out.textContent='30 DAYS TOTAL: '+total.n+' trades · TP2 '+total.win+' · SL '+total.loss+' · BE '+total.even+' · Net '+total.net.toFixed(2)+'R'+(failed?' · '+failed+' pairs failed':'')+'\\n'+lines.join('\\n');
  }finally{btn.disabled=false;}
 });
})();