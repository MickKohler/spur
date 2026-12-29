// WhatsApp-Export lesen. Alles passiert im Browser, der Chat wird nirgends hochgeladen.
{
const unzip=async file=>{const b=new Uint8Array(await file.arrayBuffer()),v=new DataView(b.buffer);let e=b.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error('zip');
 const out=[];let p=v.getUint32(e+16,true);for(let n=v.getUint16(e+10,true);n--;){const how=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),o=v.getUint32(p+42,true),name=new TextDecoder().decode(b.subarray(p+46,p+46+nl));
  out.push({name:name.split('/').pop(),bytes:async()=>{const s=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true),d=b.subarray(s,s+size);return how===0?d.slice():new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}});p+=46+nl+xl+cl}return out};
const LINE=/^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),? (?:um )?(\d{1,2}):(\d\d)(?::\d\d)?\s*([AaPp])?\.?\s?[Mm]?\.?(?:\]| -|:) (.*)$/;
const FILE=/(?:<(?:Anhang|attached): ([^>]+)>|([\w-]+\.(?:opus|m4a|ogg|jpe?g|webp|mp4|pdf)) \((?:Datei angehängt|file attached)\))/i;
const NOISE=/^<?(Medien (ausgeschlossen|weggelassen)|Media omitted|(Bild|Video|Audio|Sticker|GIF|Dokument|image|video|audio|sticker|document)[^.]{0,20}(weggelassen|omitted))>?$|Diese Nachricht wurde gelöscht|Du hast diese Nachricht gelöscht|You deleted this message|This message was deleted|^Verpasster|^Missed|^null$/i;
// toUtc(y,m,d,h,min): Exportzeiten stehen in der Zeitzone des Handys beim Export.
const parse=(txt,toUtc=(y,m,d,h,i)=>new Date(y,m-1,d,h,i).getTime())=>{const raw=[];for(const l of txt.replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g,'').replace(/[\u202f\u00a0]/g,' ').split(/\r?\n/)){const m=LINE.exec(l);if(m)raw.push(m);else if(raw.length)raw.at(-1)[7]+='\n'+l}
 const us=!raw.some(m=>+m[1]>12)&&raw.some(m=>+m[2]>12),out=[];
 for(const m of raw){let[,a,b,c,h,i,ap,rest]=m;const k=rest.indexOf(': ');if(k<1||k>60)continue;let y,mo,d;if(a.length===4)[y,mo,d]=[a,b,c];else[y,mo,d]=us?[c,a,b]:[c,b,a];y=+y<100?2000+ +y:+y;h=+h;if(ap){h%=12;if(/p/i.test(ap))h+=12}
  let text=rest.slice(k+2).trim();const f=FILE.exec(text),g=/(?:maps\.google\.com\/\?q=|google\.com\/maps[^ ]*?[?@=]|maps\.apple\.com[^ ]*?ll=)(-?\d+\.\d+),(-?\d+\.\d+)/.exec(text);
  out.push({u:toUtc(y,+mo,+d,h,+i),who:rest.slice(0,k),text:f||g||NOISE.test(text)?'':text.replace(/ ?<Diese Nachricht wurde bearbeitet\.?>| ?<This message was edited>/g,''),file:f?(f[1]||f[2]).trim():null,at:g?[+g[1],+g[2]]:null})}
 return out};
// Wie erzählenswert ist eine Nachricht? Einfache, nachvollziehbare Regeln statt KI.
const score=(t,place='')=>{if(!t||t.length<14||/https?:|www\.|@\d{6}|\b\d{6,}\b|IBAN/i.test(t))return -9;let s=Math.min(4,t.length/32)-(t.length>320?3:0);
 if(/\b(ich|ick|mir|mich|wir|uns|hab|bin)\b/i.test(t))s+=1.2;if(/!{1,}|\b[A-ZÄÖÜ]{3,}\b/.test(t))s+=.9;if(/\p{Extended_Pictographic}/u.test(t))s+=.6;
 if(/\b(grad|gerade|heute|endlich|hier|plötzlich|nie|noch nie|krass|unfassbar|verpasst|verlaufen|geschafft|angekommen|schön|gegessen|gesehen|regnet|sonne|kilometer|km)\b/i.test(t))s+=1.5;if(place&&t.toLowerCase().includes(place.toLowerCase()))s+=1.5;
 if(/\?\s*$/.test(t))s-=1.8;if(/^(mach|schick|bring|komm|meld|ruf)e? (ich|gleich|mich|dich|später)/i.test(t)&&t.length<60)s-=3;if(t.length<24)s-=.6;if(/^(ok|okay|ja|jo|nein|ne|haha|danke|passt|klar|gn8|gute nacht|guten morgen|alles klar)\b/i.test(t)&&t.length<45)s-=2.5;if(/\b(überweis\w*|passwort|pin|paypal|miete|rechnung|termin)\b/i.test(t))s-=3;return s};
const DEMO=`01.04.26, 21:40 - Ich: hast du den Schlüssel?
02.04.26, 15:02 - Jonas: und?? gelandet?
02.04.26, 15:31 - Ich: Ja
02.04.26, 16:20 - Ich: Hab grad an einem Automaten heißen Kaffee in der DOSE gezogen. Ich ziehe hierher
02.04.26, 16:21 - Jonas: haha
02.04.26, 16:48 - Ich: Ok gute Nacht
06.04.26, 02:58 - Ich: Der Zug hatte 40 Sekunden Verspätung und der Schaffner hat sich entschuldigt. Zweimal
06.04.26, 03:10 - Jonas: überweist du mir noch die 23 Euro?
06.04.26, 03:12 - Ich: mach ich heute abend
06.04.26, 22:35 - Ich: Bin um FÜNF aufgestanden. Freiwillig. Hier ist noch kein Mensch, nur eine Katze die mich verfolgt
06.04.26, 22:36 - Ich: https://example.com/route
06.04.26, 22:52 - Ich: Sie ist immer noch da
09.04.26, 13:55 - Ich: Der Koch hat mir gezeigt dass ich die Suppe falsch esse. Ich esse sie jetzt lauter
09.04.26, 14:02 - Jonas: foto?
12.04.26, 01:40 - Ich: Rufe später an, will das hier nicht tippen. War ein stiller Morgen heute`;
self.CHAT={unzip,parse,score,DEMO};
}
