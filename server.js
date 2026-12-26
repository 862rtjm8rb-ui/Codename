const express=require('express'),http=require('http'),{Server}=require('socket.io'),crypto=require('crypto');
const app=express(),server=http.createServer(app),io=new Server(server);
app.use(express.static(__dirname));
const rooms=new Map();
const words='GEMİ KALEM ELMA BALIK OKUL KÖPEK DALGA SAAT KAPI BULUT MASA KRAL ADA GÖZ TAŞ AY KİTAP AĞAÇ KUM ARABA YILDIZ KEDİ YOL BANKA ATEŞ UÇAK SU GÜNEŞ ORMAN AT KÖPRÜ KULE BAHÇE KARTAL YÜZÜK TREN DAĞ ÇİÇEK AYAK TOP PENCERE FARE KOL KUTU KILIÇ BUZ'.split(' ');
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function reset(r){r.turn='red';r.clue=null;r.left=0;r.winner=null;r.started=false;r.message='Her takımda bir şef ve bir tahminci olunca oyun başlar.';r.cards=shuffle([...words]).slice(0,25).map((word,i)=>({word,color:i<9?'red':i<17?'blue':i===24?'black':'neutral',open:false}))}
function ready(r){return ['red','blue'].every(t=>r.players.some(p=>p.team===t&&p.role==='chief')&&r.players.some(p=>p.team===t&&p.role==='guess'))}
function broadcast(code){const r=rooms.get(code);if(!r)return;for(const p of r.players){io.to(p.id).emit('state',{...r,cards:r.cards.map(c=>({word:c.word,open:c.open,color:c.open||p.role==='chief'||r.winner?c.color:null}))})}}
function fail(cb,error){cb({ok:false,error})}
function advance(r){r.turn=r.turn==='red'?'blue':'red';r.clue=null;r.left=0}
io.on('connection',s=>{
s.on('create',(d,cb)=>{let code;do{code=String(crypto.randomInt(100000,1000000))}while(rooms.has(code));let r={players:[]};reset(r);rooms.set(code,r);s.data.room=code;const name=String(d.name||'Oyuncu').slice(0,24);r.players.push({id:s.id,name,team:'red',role:'chief'});s.join(code);cb({ok:true,room:code});broadcast(code)});
s.on('join',(d,cb)=>{let code=String(d.room||'').toUpperCase(),r=rooms.get(code);if(!r)return fail(cb,'Oda bulunamadı.');if(r.started)return fail(cb,'Oyun başlamış. Yeni oyun için bekleyin.');if(r.players.length>=8)return fail(cb,'Oda dolu.');let slots=[['red','guess'],['blue','chief'],['blue','guess']];let slot=slots.find(([team,role])=>!r.players.some(p=>p.team===team&&p.role===role))||[['red','guess'],['blue','guess']].sort((a,b)=>r.players.filter(p=>p.team===a[0]).length-r.players.filter(p=>p.team===b[0]).length)[0];r.players.push({id:s.id,name:String(d.name||'Oyuncu').slice(0,24),team:slot[0],role:slot[1]});s.data.room=code;s.join(code);if(ready(r)){r.started=true;r.message='Oyun başladı! Kırmızı şef ipucu versin.'}cb({ok:true,room:code});broadcast(code)});
s.on('act',(d,cb)=>{let code=s.data.room,r=rooms.get(code),p=r?.players.find(p=>p.id===s.id);if(!r||!p)return fail(cb,'Odaya katılın.');let a=d.action;
if(a==='leave'){s.disconnect();cb({ok:true});return}
if(a==='new'){if(p.role!=='chief')return fail(cb,'Yeni oyunu bir şef başlatabilir.');reset(r);if(ready(r)){r.started=true;r.message='Yeni oyun başladı!'} }
else {if(!r.started||r.winner)return fail(cb,'Aktif oyun yok.');
if(a==='clue'){let w=String(d.word||'').trim().toLocaleUpperCase('tr-TR'),n=d.number;if(p.team!==r.turn||p.role!=='chief'||r.clue||!/^[A-ZÇĞİÖŞÜ]+$/.test(w)||!Number.isInteger(n)||n<1||n>9||r.cards.some(c=>c.word===w))return fail(cb,'Geçerli bir ipucu girin.');r.clue={word:w,number:n};r.left=n+1;r.message='Tahminciler kart seçebilir.'}
else if(a==='pick'){let c=r.cards[d.index];if(p.team!==r.turn||p.role!=='guess'||!r.clue||!Number.isInteger(d.index)||!c||c.open)return fail(cb,'Şu anda bu kartı seçemezsiniz.');c.open=true;if(c.color==='black'){r.winner=r.turn==='red'?'blue':'red';r.message='Yasaklı kart! '+(r.winner==='red'?'🔴 Kırmızı':'🔵 Mavi')+' kazandı!'}else if((c.color==='red'||c.color==='blue')&&!r.cards.some(x=>x.color===c.color&&!x.open)){r.winner=c.color;r.message=(c.color==='red'?'🔴 Kırmızı':'🔵 Mavi')+' kazandı!'}else if(c.color!==r.turn){advance(r);r.message='Yanlış kart! Sıra diğer takımda.'}else if(--r.left===0){advance(r);r.message='Tahmin hakkı bitti.'}else r.message='Doğru! Kalan tahmin: '+r.left}
else if(a==='end'){if(p.team!==r.turn||p.role!=='guess'||!r.clue)return fail(cb,'Sırayı yalnızca aktif tahminci bitirebilir.');advance(r);r.message='Sıra diğer takımda.'}
else return fail(cb,'Bilinmeyen işlem.')}
cb({ok:true});broadcast(code)});
s.on('disconnect',()=>{let code=s.data.room,r=rooms.get(code);if(!r)return;r.players=r.players.filter(p=>p.id!==s.id);if(!r.players.length){rooms.delete(code);return}if(r.started&&!r.winner){r.started=false;r.message='Bir oyuncu ayrıldı. Oyun durdu.'}broadcast(code)});
});
server.listen(process.env.PORT||3000,()=>console.log('Gizli Kodlar hazır'));
