// What people call places. The place list (GeoNames) knows one spelling per city and no islands, regions or countries.

/** name in the list | country | German | English | other spellings */
const CITIES = `
Aachen|DE|||aix la chapelle
Algiers|DZ|Algier|
Antwerpen|BE||Antwerp|anvers
Aswan|EG|Assuan|
Athens|GR|Athen||athina
Baghdad|IQ|Bagdad|
Basel|CH||Basel|basle
Beijing|CN|Peking|
Belgrade|RS|Belgrad||beograd
Bern|CH||Bern|berne
Bogotá|CO|Bogota||
Bolzano|IT|Bozen||
Bratislava|SK|||pressburg
Brugge|BE|Brügge|Bruges|
Brussels|BE|Brüssel||bruxelles
Bucharest|RO|Bukarest||bucuresti
Busan|KR|||pusan
Cadiz|ES|Cádiz|Cádiz|
Cairo|EG|Kairo||
Cape Town|ZA|Kapstadt||
Chaniá|GR|Chania|Chania|
Köln|DE||Cologne|
Copenhagen|DK|Kopenhagen||kobenhavn
Damascus|SY|Damaskus||
Donostia / San Sebastián|ES|San Sebastián|San Sebastián|donostia
Dubrovnik|HR|||
Edinburgh|GB|||edinburg
Florence|IT|Florenz||firenze
Frankfurt am Main|DE|Frankfurt|Frankfurt|
Fès|MA|Fès|Fez|fes
Gaillimh|IE|Galway|Galway|
Gdańsk|PL|Danzig|Gdansk|
Genève|CH|Genf|Geneva|
Genoa|IT|Genua||genova
Gent|BE||Ghent|
Göteborg|SE||Gothenburg|
Halle (Saale)|DE|Halle|Halle|
Hannover|DE||Hanover|
Havana|CU|Havanna||la habana
Ho Chi Minh City|VN|Ho-Chi-Minh-Stadt||saigon
Hong Kong|HK|Hongkong||
Irákleion|GR|Heraklion|Heraklion|iraklio
Jerusalem|IL|||
Kathmandu|NP|||katmandu
Kolkata|IN|Kalkutta||calcutta
Kraków|PL|Krakau|Krakow|
Kuala Lumpur|MY|||kl
Kyiv|UA|Kiew||kiev
Leipzig|DE|||
Lisbon|PT|Lissabon||lisboa
Liège|BE|Lüttich||liege
Ljubljana|SI|||laibach
Los Angeles|US|||la
Luxor|EG|||
Luzern|CH||Lucerne|
Marrakesh|MA|Marrakesch||marrakech
Merano|IT|Meran||
Mexico City|MX|Mexiko-Stadt||cdmx
Milan|IT|Mailand||milano
Moscow|RU|Moskau||
Mumbai|IN|||bombay
Munich|DE|München||muc
Málaga|ES|||
Náfplio|GR|Nafplio|Nafplio|nauplia
Naples|IT|Neapel||napoli
Nara-shi|JP|Nara|Nara|
New Delhi|IN|Neu-Delhi||
New York City|US|New York|New York|nyc
Nice|FR|Nizza||
Nürnberg|DE||Nuremberg|
Palma|ES|||palma de mallorca
Paris|FR|||
Porto|PT|||oporto
Poznań|PL|Posen|Poznan|
Prague|CZ|Prag||praha
Reykjavík|IS|Reykjavik|Reykjavik|
Rome|IT|Rom||roma
Saint Petersburg|RU|Sankt Petersburg|St Petersburg|petersburg
Salzburg|AT|||
San Carlos de Bariloche|AR|Bariloche|Bariloche|
San Francisco|US|||sf
Sankt Gallen|CH||St Gallen|st gallen
Seoul|KR|||
Sevilla|ES||Seville|
Singapore|SG|Singapur||
Strasbourg|FR|Straßburg||
Szczecin|PL|Stettin||
Taipei|TW|Taipeh||
Tangier|MA|Tanger||
Tbilisi|GE|Tiflis||
Tehran|IR|Teheran||
Tel Aviv|IL|||
The Hague|NL|Den Haag||
Thessaloníki|GR|Thessaloniki|Thessaloniki|saloniki
Tokyo|JP|Tokio||
Trieste|IT|Triest||
Turin|IT|||torino
Tórshavn|FO|||torshavn
Valparaíso|CL|||
Venice|IT|Venedig||venezia
Vienna|AT|Wien||
Vilnius|LT|||wilna
Warsaw|PL|Warschau||warszawa
Washington  D.C.|US|Washington|Washington DC|
Wrocław|PL|Breslau|Wroclaw|
Yerevan|AM|Jerewan||eriwan
Zürich|CH||Zurich|
Zaragoza|ES|Saragossa||`;

// Small, but where people actually mean this one when they are nearby.
export const WELL_KNOWN = new Set(
  'Lagos|PT,Nazaré|PT,Sagres|PT,Faro|PT,Granada|ES,Córdoba|ES,Ronda|ES,Tarifa|ES,Valencia|ES,Mérida|MX,Antigua Guatemala|GT,Taormina|IT,Siena|IT,Como|IT,Lucca|IT,Bled|SI,Kotor|ME,Hvar|HR,Vis|HR,Kandy|LK,Galle|LK,Ubud|ID,Hội An|VN,Pokhara|NP,Luang Prabang|LA,Queenstown|NZ,Nelson|NZ,Victoria|CA,Banff|CA,Galway|IE,Bath|GB,York|GB,Brugge|BE,Gent|BE'.split(
    ',',
  ),
);

/** German | English | latitude | longitude | country | other spellings. First places missing in the list, then islands and regions. */
const SPOTS = `
Hallstatt||47.562|13.649|AT
Bohinj||46.281|13.886|SI|bohinjsko jezero
Perast||42.487|18.699|ME
Meteora||39.721|21.631|GR|kalambaka
Hydra||37.349|23.466|GR
Mont-Saint-Michel||48.636|-1.511|FR|mont st michel
Chamonix||45.924|6.869|FR
Wengen||46.606|7.922|CH
Seyðisfjörður||65.26|-14.01|IS
Vík||63.419|-19.006|IS|vik i myrdal
Flåm||60.863|7.114|NO
Geiranger||62.101|7.206|NO
Preikestolen||58.986|6.19|NO
Nordkapp|North Cape|71.17|25.784|NO
Abisko||68.35|18.83|SE
Henningsvær||68.154|14.203|NO
Killarney||52.06|-9.507|IE
Doolin||53.016|-9.377|IE
Kappadokien|Cappadocia|38.643|34.829|TR|göreme
Ölüdeniz||36.549|29.115|TR
Wadi Rum||29.577|35.42|JO
Siwa||29.204|25.519|EG
Chefchaouen||35.169|-5.264|MA
Merzouga||31.099|-4.011|MA
Imsouane||30.841|-9.823|MA
Sapa||22.336|103.844|VN|sa pa
Phu Quoc||10.29|103.984|VN
Phong Nha||17.61|106.31|VN
Đà Lạt|Da Lat|11.94|108.458|VN|dalat
Vang Vieng||18.923|102.448|LA
Koh Lanta||7.56|99.04|TH|ko lanta
Koh Tao||10.096|99.84|TH|ko tao
Koh Phangan||9.738|100.03|TH|ko phangan,koh pha ngan
Koh Samui||9.512|100.013|TH|ko samui
Koh Phi Phi||7.741|98.778|TH|ko phi phi,phi phi
Railay||8.011|98.838|TH|railay beach
Siargao||9.86|126.05|PH
Palawan||9.83|118.73|PH
Boracay||11.968|121.925|PH
Canggu||-8.65|115.139|ID
Seminyak||-8.691|115.168|ID
Uluwatu||-8.829|115.085|ID
Nusa Penida||-8.727|115.544|ID
Gili Trawangan||-8.35|116.039|ID|gili t,gili inseln,gili islands,gilis
Bromo||-7.942|112.953|ID|mount bromo
Ijen||-8.058|114.242|ID
Raja Ampat||-0.5|130.5|ID
Sigiriya||7.957|80.76|LK
Mirissa||5.948|80.458|LK
Arugam Bay||6.84|81.836|LK
Miyajima||34.296|132.32|JP
Naoshima||34.46|133.995|JP
Koyasan||34.213|135.585|JP|mount koya
Kawaguchiko||35.498|138.768|JP
Noosa||-26.394|153.09|AU
Uluru||-25.344|131.037|AU|ayers rock
Milford Sound||-44.671|167.925|NZ
Wanaka||-44.703|169.132|NZ
Kaikoura||-42.4|173.681|NZ
Yosemite||37.745|-119.593|US
Grand Canyon||36.057|-112.143|US
Yellowstone||44.6|-110.5|US
Tofino||49.153|-125.907|CA
Big Sur||36.27|-121.807|US
Holbox||21.525|-87.38|MX|isla holbox
Caye Caulker||17.738|-88.025|BZ
Utila||16.096|-86.93|HN
Tamarindo||10.3|-85.837|CR
Puerto Viejo||9.656|-82.754|CR
La Fortuna||10.468|-84.643|CR
Tayrona||11.306|-74.066|CO
Minca||11.143|-74.117|CO
Machu Picchu||-13.163|-72.545|PE|aguas calientes
Huacachina||-14.088|-75.763|PE
Titicacasee|Lake Titicaca|-15.84|-69.34|PE|titicaca
San Pedro de Atacama||-22.909|-68.2|CL|atacama
Torres del Paine||-50.942|-73.407|CL
El Chaltén||-49.331|-72.886|AR
Iguazú||-25.695|-54.437|AR|iguacu,iguazu falls,iguassu
Ilha Grande||-23.142|-44.17|BR
Jericoacoara||-2.796|-40.514|BR
Sossusvlei||-24.728|15.291|NA
Etosha||-18.95|16.35|NA
Stone Town||-6.162|39.189|TZ
Serengeti||-2.33|34.83|TZ
Diani||-4.28|39.59|KE|diani beach
Ksamil||39.769|20.0|AL
Theth||42.395|19.774|AL
Kasbegi||42.659|44.64|GE|stepantsminda
Mestia||43.045|42.73|GE
Warnemünde||54.177|12.083|DE
Raftsund||68.38|14.98|NO|raftsundet
Trolltunga||60.124|6.74|NO
Lofoten||68.2|13.9|NO|lofotinseln
Algarve||37.1|-8.2|PT
Allgäu||47.6|10.3|DE
Amalfiküste|Amalfi Coast|40.63|14.6|IT
Andalusien|Andalusia|37.4|-4.6|ES
Apulien|Puglia|40.9|16.9|IT
Azoren|Azores|37.78|-25.5|PT|sao miguel
Bali||-8.4|115.2|ID
Baskenland|Basque Country|43.0|-2.6|ES
Bodensee|Lake Constance|47.62|9.4|DE
Borneo||4.2|116.6|MY
Bretagne|Brittany|48.2|-3.0|FR
Cinque Terre||44.128|9.712|IT
Comer See|Lake Como|46.0|9.26|IT
Cornwall||50.4|-4.9|GB
Cotswolds||51.83|-1.83|GB
Dalmatien|Dalmatia|43.5|16.6|HR
Dolomiten|Dolomites|46.45|11.9|IT
Elba||42.78|10.3|IT
Färöer|Faroe Islands|62.0|-6.9|FO|faeroer
Feuerland|Tierra del Fuego|-54.4|-68.0|AR
Fidschi|Fiji|-17.8|178.0|FJ
Florida||28.0|-81.7|US
Formentera||38.7|1.45|ES
Fuerteventura||28.4|-14.0|ES
Galápagos||-0.7|-90.4|EC
Gardasee|Lake Garda|45.65|10.68|IT|lago di garda
Gotland||57.5|18.5|SE
Gran Canaria||27.95|-15.6|ES
Grönland|Greenland|69.2|-51.0|GL
Harz||51.75|10.6|DE
Hawaii||20.8|-156.3|US
Hebriden|Hebrides|57.8|-6.9|GB
Helgoland||54.18|7.89|DE
Himalaya||28.0|86.9|NP
Ibiza||38.98|1.43|ES
Isle of Skye||57.3|-6.23|GB
Istrien|Istria|45.2|13.9|HR
Java||-7.5|110.2|ID
Jeju||33.38|126.55|KR
Kalifornien|California|36.8|-119.4|US
Kanaren|Canary Islands|28.3|-15.8|ES|kanarische inseln,canaries
Katalonien|Catalonia|41.8|1.6|ES
Korfu|Corfu|39.6|19.85|GR
Korsika|Corsica|42.1|9.1|FR
Kreta|Crete|35.24|24.8|GR
Kykladen|Cyclades|37.0|25.2|GR
La Gomera||28.12|-17.22|ES
La Palma||28.7|-17.87|ES
Lanzarote||29.04|-13.6|ES
Lappland|Lapland|68.0|25.0|FI
Ligurien|Liguria|44.4|8.8|IT
Lombok||-8.6|116.3|ID
Madeira||32.75|-17.0|PT
Mallorca|Majorca|39.62|2.98|ES
Menorca|Minorca|39.95|4.1|ES
Mykonos||37.45|25.35|GR
Naxos||37.06|25.48|GR
Neuengland|New England|43.6|-71.6|US
Normandie|Normandy|49.0|0.1|FR
Okinawa||26.5|127.9|JP
Patagonien|Patagonia|-49.3|-72.0|AR
Peloponnes|Peloponnese|37.4|22.3|GR
Provence||43.9|5.6|FR
Pyrenäen|Pyrenees|42.7|0.7|ES
Rhodos|Rhodes|36.2|28.0|GR
Rügen||54.4|13.4|DE
Sansibar|Zanzibar|-6.16|39.3|TZ
Santorin|Santorini|36.4|25.43|GR|santorini
Sardinien|Sardinia|40.1|9.0|IT
Schwarzwald|Black Forest|48.1|8.2|DE
Seychellen|Seychelles|-4.7|55.5|SC
Sizilien|Sicily|37.6|14.2|IT
Spitzbergen|Svalbard|78.2|15.6|SJ
Südtirol|South Tyrol|46.7|11.4|IT
Sumatra||-0.6|101.3|ID
Sylt||54.9|8.34|DE
Tasmanien|Tasmania|-42.0|146.6|AU
Teneriffa|Tenerife|28.3|-16.5|ES
Toskana|Tuscany|43.4|11.2|IT
Transsilvanien|Transylvania|46.5|24.5|RO|siebenbürgen
Umbrien|Umbria|42.95|12.5|IT
Usedom||53.95|14.08|DE
Yucatán||20.7|-89.0|MX|yucatan
Korčula||42.94|16.9|HR|korcula`;

const COUNTRIES = `
Ägypten|Egypt|26.8|30.0|EG
Albanien|Albania|41.1|20.0|AL
Argentinien|Argentina|-34.6|-64.0|AR
Armenien|Armenia|40.2|44.8|AM
Aserbaidschan|Azerbaijan|40.3|47.7|AZ
Äthiopien|Ethiopia|9.0|39.6|ET
Australien|Australia|-25.3|134.0|AU
Belgien|Belgium|50.6|4.6|BE
Bolivien|Bolivia|-17.0|-65.0|BO
Bosnien|Bosnia|44.0|17.8|BA
Botswana||-22.3|24.7|BW
Brasilien|Brazil|-10.0|-52.0|BR
Bulgarien|Bulgaria|42.7|25.5|BG
Chile||-33.5|-70.9|CL
China||34.5|108.0|CN
Costa Rica||9.9|-84.1|CR
Dänemark|Denmark|55.9|9.5|DK
Dominikanische Republik|Dominican Republic|18.8|-70.2|DO|domrep
Ecuador||-1.3|-78.6|EC
England||52.4|-1.5|GB
Estland|Estonia|58.7|25.5|EE
Finnland|Finland|62.0|26.0|FI
Frankreich|France|46.6|2.5|FR
Georgien|Georgia|42.1|43.9|GE
Griechenland|Greece|39.1|22.3|GR
Großbritannien|Great Britain|54.0|-2.0|GB|uk
Guatemala||15.5|-90.3|GT
Indien|India|22.0|79.0|IN
Indonesien|Indonesia|-2.5|118.0|ID
Iran||32.5|54.0|IR
Irland|Ireland|53.3|-7.8|IE
Island|Iceland|64.9|-18.6|IS
Israel||31.4|35.0|IL
Italien|Italy|42.8|12.8|IT
Jamaika|Jamaica|18.1|-77.3|JM
Japan||36.2|138.2|JP
Jordanien|Jordan|31.0|36.3|JO
Kambodscha|Cambodia|12.6|105.0|KH
Kanada|Canada|56.0|-106.0|CA
Kap Verde|Cape Verde|15.1|-23.6|CV|kapverden
Kasachstan|Kazakhstan|48.0|67.0|KZ
Kenia|Kenya|0.2|37.9|KE
Kirgisistan|Kyrgyzstan|41.4|74.6|KG|kirgistan
Kolumbien|Colombia|4.5|-73.5|CO
Kroatien|Croatia|44.5|16.4|HR
Kuba|Cuba|21.8|-79.0|CU
Laos||18.5|103.8|LA
Lettland|Latvia|56.9|24.9|LV
Litauen|Lithuania|55.3|23.9|LT
Madagaskar|Madagascar|-19.4|46.7|MG
Malaysia||4.1|102.0|MY
Malediven|Maldives|3.7|73.2|MV
Malta||35.9|14.4|MT
Marokko|Morocco|31.9|-6.3|MA
Mauritius||-20.3|57.6|MU
Mexiko|Mexico|22.0|-101.0|MX
Mongolei|Mongolia|46.9|103.0|MN
Montenegro||42.8|19.2|ME
Myanmar||21.0|96.0|MM
Namibia||-22.1|17.2|NA
Nepal||28.3|84.0|NP
Neuseeland|New Zealand|-41.8|172.6|NZ
Nicaragua||12.9|-85.4|NI
Niederlande|Netherlands|52.3|5.4|NL|holland
Norwegen|Norway|61.5|8.8|NO
Oman||21.0|57.0|OM
Österreich|Austria|47.6|14.1|AT
Panama||8.5|-80.1|PA
Peru||-9.2|-75.0|PE
Philippinen|Philippines|12.9|122.0|PH
Polen|Poland|52.1|19.4|PL
Portugal||39.6|-8.0|PT
Rumänien|Romania|45.9|25.0|RO
Ruanda|Rwanda|-2.0|29.9|RW
Schottland|Scotland|56.8|-4.2|GB
Schweden|Sweden|62.0|15.0|SE
Schweiz|Switzerland|46.8|8.2|CH
Senegal||14.4|-14.5|SN
Serbien|Serbia|44.2|20.9|RS
Slowakei|Slovakia|48.7|19.7|SK
Slowenien|Slovenia|46.1|14.8|SI
Spanien|Spain|40.2|-3.6|ES
Sri Lanka||7.6|80.7|LK
Südafrika|South Africa|-30.6|22.9|ZA
Südkorea|South Korea|36.4|127.9|KR|korea
Taiwan||23.7|121.0|TW
Tansania|Tanzania|-6.4|34.9|TZ
Thailand||15.1|101.0|TH
Tschechien|Czechia|49.8|15.5|CZ|czech republic
Tunesien|Tunisia|34.0|9.6|TN
Türkei|Turkey|39.0|35.0|TR
Uganda||1.4|32.3|UG
Ukraine||49.0|31.4|UA
Ungarn|Hungary|47.2|19.5|HU
Uruguay||-32.8|-56.0|UY
USA||39.8|-98.6|US|vereinigten staaten,united states,the states
Usbekistan|Uzbekistan|41.4|64.6|UZ
Vietnam||16.2|107.9|VN
Wales||52.3|-3.7|GB
Zypern|Cyprus|35.0|33.2|CY`;

const rows = (table) =>
  table
    .trim()
    .split('\n')
    .map((line) => line.split('|'));
const others = (list) => (list || '').split(',').filter(Boolean);

/** "Lisbon|PT" -> { de: "Lissabon", en: "Lisbon", also: ["lisboa"] } */
export const cityNames = new Map(
  rows(CITIES).map(([name, country, de, en, also]) => [
    `${name}|${country}`,
    { de: de || name, en: en || name, also: others(also) },
  ]),
);

// English words that are also a country or an island. They only count with a capital letter.
const ALSO_WORDS = new Set(['Turkey', 'Jordan', 'Georgia', 'Island', 'Java', 'Harz', 'Hydra']);
const place =
  (area) =>
  ([de, en, lat, lon, country, also]) => ({
    name: en || de,
    de,
    en: en || de,
    also: others(also),
    lat: +lat,
    lon: +lon,
    country,
    area,
    word: ALSO_WORDS.has(en || de) || ALSO_WORDS.has(de),
  });
/** Places the list lacks. `area` is 1 for islands and regions, 2 for countries: they say less about where exactly. */
const spots = rows(SPOTS);
const firstRegion = spots.findIndex(([de]) => de === 'Lofoten');
export const moreplaces = [
  ...spots.slice(0, firstRegion).map(place(0)),
  ...spots.slice(firstRegion).map(place(1)),
  ...rows(COUNTRIES).map(place(2)),
];
