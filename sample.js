// Beispielreisen: Texte erfunden, Fotos von Flickr unter CC BY 2.0. Werden nie gespeichert.
{
self.CREDIT={
"demo/porto4.jpg": [
"Jose A.",
"https://www.flickr.com/photos/sky_hlv/19480045681"
],
"demo/aveiro25.jpg": [
"FLÁVIA PESSOA",
"https://www.flickr.com/photos/flapessoa/9778069903"
],
"demo/tram29.jpg": [
"Jenny Poole",
"https://www.flickr.com/photos/jenniferpoole/4926432754"
],
"demo/tram25.jpg": [
"Pedro Ribeiro Simões",
"https://www.flickr.com/photos/pedrosimoes7/16485639182"
],
"demo/hamburg0.jpg": [
"pedrik",
"https://www.flickr.com/photos/pedrik/16768243915"
],
"demo/oslo2.jpg": [
"Espen Klem",
"https://www.flickr.com/photos/eklem/5107707760"
],
"demo/finse4.jpg": [
"bjaglin",
"https://www.flickr.com/photos/bjaglin/455573578/"
],
"demo/bergen25.jpg": [
"tomislav medak",
"https://www.flickr.com/photos/tomislavmedak/2987344911"
],
"demo/lofoten3.jpg": [
"Roderick Eime",
"https://www.flickr.com/photos/rodeime/12739392993"
],
"demo/lofoten15.jpg": [
"DavideGorla",
"https://www.flickr.com/photos/66321334@N00/2455683430"
],
"demo/tokyo18.jpg": [
"Dick Thomas Johnson",
"https://www.flickr.com/photos/31029865@N06/16480768132"
],
"demo/tokyo7.jpg": [
"carlbob",
"https://www.flickr.com/photos/carlbob/4086813961"
],
"demo/fuji12.jpg": [
"Edward Dalmulder",
"https://www.flickr.com/photos/edwarddalmulder/3529020819"
],
"demo/kyoto12.jpg": [
"syvwlch",
"https://www.flickr.com/photos/27164521@N00/2615324527"
],
"demo/osaka23.jpg": [
"George Alexander Ishida Newman",
"https://www.flickr.com/photos/takoyaki_king/12286664704"
],
"demo/hiro14.jpg": [
"James Trosh",
"https://www.flickr.com/photos/troshy/3082571699"
]
};
const pk=(s,n=44)=>Array.from({length:n},(_,i)=>+(.25+.7*Math.abs(Math.sin(i*s)*Math.cos(i*s*.37+s))).toFixed(2));
const m=(id,trip,place,lat,lon,t,o,x)=>({id:'demo-'+id,demo:true,trip,place,lat,lon,t,o,text:'',msg:null,photos:[],voice:null,shared:true,...x});
const A='Mit dem Rad ans Ende Europas',B='Nordwärts, bis es hell bleibt',J='Japan, erster Versuch',f=(...n)=>n.map(x=>'demo/'+x+'.jpg');
self.SAMPLE=[
m('p1',A,'Porto',41.141,-8.613,'2024-09-12T18:55',1,{photos:f('porto4'),text:'Das Rad hat den Flug überlebt, der Gepäckträger nicht. Mit zwei Kabelbindern und viel Optimismus geht es morgen los.'}),
m('p2',A,'Aveiro',40.641,-8.654,'2024-09-14T13:05',1,{photos:f('aveiro25'),msg:{to:'Mama',text:'Mir gehts super!! Nur mein Hintern spricht nicht mehr mit mir. 78 km heute, alles Gegenwind'}}),
m('p3',A,'Nazaré',39.603,-9.068,'2024-09-17T17:10',1,{voice:{gen:'waves',dur:14,peaks:pk(.31)},text:'Man hört sie, bevor man sie sieht.'}),
m('p4',A,'Lissabon',38.711,-9.130,'2024-09-21T18:50',1,{photos:f('tram29','tram25'),text:'Oben am Hügel angekommen und beschlossen: Ab jetzt nehme ich die Bahn. Kurz danach fuhr sie mir vor der Nase weg.',shared:false}),
m('p5',A,'Sagres',37.009,-8.943,'2024-09-26T19:20',1,{text:'Weiter geht es nicht. Vor mir nur noch Wasser, und alle auf der Klippe werden im selben Moment still. Als die Sonne weg war, hat jemand geklatscht, und dann alle.'}),
m('n1',B,'Hamburg',53.553,10.006,'2025-06-14T05:35',2,{photos:f('hamburg0'),msg:{to:'die WG',text:'Zug ist da. ICH bin auch da. Das ist heute um halb sechs die eigentliche Sensation'}}),
m('n2',B,'Oslo',59.880,10.700,'2025-06-15T22:05',2,{photos:f('oslo2'),text:'Kurz nach zehn und ich lese noch ohne Lampe. Mein Körper hat keine Ahnung, was hier los ist.'}),
m('n3',B,'Flåm',60.863,7.114,'2025-06-17T11:15',2,{photos:f('finse4'),voice:{gen:'train',dur:12,peaks:pk(.83)},text:'Sieben Stunden Zug und kein einziges Mal aufs Handy geschaut.'}),
m('n4',B,'Bergen',60.393,5.324,'2025-06-18T16:20',2,{photos:f('bergen25'),voice:{gen:'rain',dur:13,peaks:pk(.57)},text:'Zehn Minuten Sonne. Dann wieder das hier.',shared:false}),
m('n5',B,'Raftsund',68.380,14.980,'2025-06-23T23:52',2,{photos:f('lofoten3'),text:'Acht Minuten vor Mitternacht. Keiner geht schlafen, weil keiner weiß, wann.'}),
m('n6',B,'Reine',67.932,13.089,'2025-06-25T10:20',2,{photos:f('lofoten15'),msg:{to:'die WG',text:'Könnt ihr mein Zimmer untervermieten? Für immer?'}}),
m('j1',J,'Tokio',35.690,139.700,'2026-04-02T23:10',9,{photos:f('tokyo18','tokyo7'),msg:{to:'die Jungs',text:'Leute ich hab grad 40 Minuten den Ausgang vom Bahnhof gesucht. Shinjuku hat über 200 davon'}}),
m('j2',J,'Shizuoka',34.975,138.383,'2026-04-06T09:32',9,{photos:f('fuji12'),text:'Rechte Fensterseite, hatten alle gesagt. Ich saß links und habe eine Stunde lang eine Lärmschutzwand gesehen. Dann hat mir ein Herr seinen Platz angeboten.'}),
m('j3',J,'Kyoto',34.967,135.773,'2026-04-07T05:48',9,{photos:f('kyoto12'),text:'Um fünf aufgestanden. Zwanzig Minuten lang gehörte der ganze Berg mir, einer Katze und einem Mann mit Besen.'}),
m('j4',J,'Osaka',34.669,135.501,'2026-04-09T20:40',9,{photos:f('osaka23'),msg:{to:'Mama',text:'Ja ich esse genug.'},shared:false}),
m('j5',J,'Hiroshima',34.395,132.454,'2026-04-12T08:15',9,{photos:f('hiro14'),text:'Lange auf der Brücke gestanden. Eine Schulklasse singt am Fluss. Ich schreibe das später richtig auf.',shared:false}),
];
}
