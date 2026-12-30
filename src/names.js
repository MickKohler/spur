// What people call places. The place list (GeoNames) knows one spelling per city and no islands, regions or countries.

/** name in the list | country | German | English | other spellings */
const CITIES = `Aachen|DE|||aix la chapelle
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
Saint Petersburg|RU|Sankt Petersburg|St Petersburg|petersburg,sankt petersburg,st petersburg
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
Zaragoza|ES|Saragossa||
Katowice|PL|Kattowitz||
Nicosia|CY|Nikosia||
Addis Ababa|ET|Addis Abeba||
Dar es Salaam|TZ|Daressalam||
Riyadh|SA|Riad||
Jeddah|SA|Dschidda||
Muscat|OM|Maskat||
Tashkent|UZ|Taschkent||
Bukhara|UZ|Buchara||
Bishkek|KG|Bischkek||
Ashgabat|TM|Aschgabat||
Dushanbe|TJ|Duschanbe||
Karachi|PK|Karatschi||
Yangon|MM|Rangun||rangoon
Shanghai|CN|||schanghai
Vladivostok|RU|Wladiwostok||
Novosibirsk|RU|Nowosibirsk||
Yekaterinburg|RU|Jekaterinburg||
Kharkiv|UA|Charkiw||kharkov,charkow
Chernivtsi|UA|Czernowitz||
Lviv|UA|Lwiw||lemberg
Sibiu|RO|||hermannstadt
Braşov|RO|||kronstadt
Cluj-Napoca|RO|Cluj|Cluj|klausenburg
Timişoara|RO|||temeswar
Dunkerque|FR|Dünkirchen|Dunkirk|
Opole|PL|Oppeln||
Toruń|PL|||thorn
Bydgoszcz|PL|||bromberg
Kołobrzeg|PL|Kolberg||
Świnoujście|PL|Swinemünde||
Mariánské Lázně|CZ|Marienbad||
Karlovy Vary|CZ|Karlsbad||
Františkovy Lázně|CZ|Franzensbad||
České Budějovice|CZ|Budweis||
Olomouc|CZ|Olmütz||
Brno|CZ|Brünn||
Trento|IT|Trient||
Siracusa|IT|Syrakus|Syracuse|
Padova|IT|Padua|Padua|
Sorrento|IT|Sorrent||
Århus|DK|Aarhus|Aarhus|
Klagenfurt am Wörthersee|AT|Klagenfurt|Klagenfurt|
Las Palmas de Gran Canaria|ES|Las Palmas|Las Palmas|
Xi’an|CN|||xian
Malacca|MY|Malakka||melaka
Giza|EG|Gizeh||
Aqaba|JO|Akaba||
Chennai|IN|||madras
Antigua Guatemala|GT|Antigua|Antigua|`;

// Small, but where people actually mean this one when they are nearby.
export const WELL_KNOWN = new Set(
  'Lagos|PT,Nazaré|PT,Sagres|PT,Faro|PT,Granada|ES,Córdoba|ES,Ronda|ES,Tarifa|ES,Valencia|ES,Mérida|MX,Antigua Guatemala|GT,Taormina|IT,Siena|IT,Como|IT,Lucca|IT,Bled|SI,Kotor|ME,Hvar|HR,Vis|HR,Kandy|LK,Galle|LK,Ubud|ID,Hội An|VN,Pokhara|NP,Luang Prabang|LA,Queenstown|NZ,Nelson|NZ,Victoria|CA,Banff|CA,Gaillimh|IE,Bath|GB,York|GB,Brugge|BE,Gent|BE,Kuta|ID,Cartagena|CO,Hobart|AU,Wellington|NZ,Christchurch|NZ,Colombo|LK,Amalfi|IT,Valparaíso|CL,Cambridge|GB,Inverness|GB,Interlaken|CH,Brighton|GB,Toledo|ES,Salamanca|ES,Mendoza|AR,Salta|AR,Trinidad|CU,Flores|GT,Santa Marta|CO,Perth|AU,Darwin|AU,Portland|US,Santa Fe|US,Santa Cruz|US,Grado|IT,Padova|IT,Rust|DE,Sorrento|IT,Lviv|UA,Bergamo|IT,Pisa|IT,Nice|FR,Venice|IT'.split(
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
Abel Tasman||-40.9|173.0|NZ
Acadia||44.35|-68.25|US
Ahrenshoop||54.38|12.42|DE
Amed||-8.34|115.65|ID
Andermatt||46.64|8.59|CH
Angkor Wat||13.41|103.87|KH|angkor
Antelope Canyon||36.86|-111.37|US
Ätna|Etna|37.75|14.99|IT|mount etna
Atitlán||14.69|-91.2|GT|lake atitlan,atitlan see,atitlansee
Ayutthaya||14.35|100.57|TH
Baltrum||53.73|7.37|DE
Bergen aan Zee||52.66|4.63|NL
Blåvand||55.56|8.13|DK
Bleder See|Lake Bled|46.36|14.09|SI
Blaue Lagune|Blue Lagoon|63.88|-22.45|IS|blauen lagune
Binz||54.4|13.61|DE
Boltenhagen||53.99|11.2|DE
Borkum||53.59|6.7|DE
Borobudur||-7.61|110.2|ID
Brixen||46.72|11.66|IT|bressanone
Brocken||51.8|10.62|DE
Bruneck||46.8|11.94|IT|brunico
Bryce Canyon||37.6|-112.17|US
Cala Ratjada||39.71|3.46|ES|cala rajada
Cameron Highlands||4.47|101.38|MY
Cebu||10.31|123.89|PH
Chinesische Mauer|Great Wall of China|40.43|116.57|CN|chinesischen mauer,great wall
Cliffs of Moher||52.97|-9.43|IE
Colca Canyon||-15.6|-71.9|PE
Comporta||38.38|-8.79|PT
Conil||36.28|-6.09|ES|conil de la frontera
Cortina||46.54|12.14|IT|cortina d ampezzo
Cotopaxi||-0.68|-78.44|EC
Domburg||51.56|3.5|NL
Egmond||52.62|4.63|NL|egmond aan zee
Eibsee||47.46|10.98|DE
Ella||6.87|81.05|LK
Ephesus||37.94|27.34|TR|ephesos
Europapark|Europa-Park|48.27|7.72|DE
Franz Josef||-43.39|170.18|NZ|franz josef glacier
Garmisch||47.49|11.1|DE
Giant's Causeway||55.24|-6.51|GB|giants causeway
Gili Air||-8.36|116.08|ID
Glacier National Park||48.7|-113.8|US
Göhren||54.34|13.74|DE
Goldstrand|Golden Sands|43.28|28.04|BG
Großglockner||47.07|12.69|AT
Guatapé||6.23|-75.16|CO
Halong-Bucht|Ha Long Bay|20.9|107.1|VN|halong bay,halong,ha long
Himara||40.1|19.74|AL
Hossegor||43.66|-1.43|FR
Ipanema||-22.98|-43.2|BR
Jesolo||45.5|12.64|IT|lido di jesolo
Jökulsárlón||64.05|-16.18|IS
Juist||53.68|7.0|DE
Jungfraujoch||46.55|7.98|CH
Khao Lak||8.68|98.25|TH
Khao Sok||8.94|98.53|TH
Kilimandscharo|Kilimanjaro|-3.07|37.35|TZ
Knokke||51.35|3.29|BE|knokke heist
Korinth|Corinth|37.94|22.93|GR
Kühlungsborn||54.15|11.76|DE
La Digue||-4.36|55.84|SC
Lake Placid||44.28|-73.98|US
Lake Tekapo||-44.0|170.48|NZ|tekapo
Langeoog||53.75|7.48|DE
Lauterbrunnen||46.59|7.91|CH
Lignano||45.69|13.14|IT|lignano sabbiadoro
Limone||45.81|10.79|IT|limone sul garda
Loch Ness||57.3|-4.45|GB
Manuel Antonio||9.39|-84.14|CR
Matterhorn||45.98|7.66|CH
Mindo||-0.05|-78.78|EC
Misdroy|Międzyzdroje|53.93|14.45|PL
Mont Blanc||45.83|6.86|FR
Monteverde||10.3|-84.82|CR
Monument Valley||37.0|-110.1|US
Mount Cook||-43.73|170.1|NZ|aoraki
Mount Fuji||35.36|138.73|JP|fujisan,fuji san
Nessebar||42.66|27.73|BG|nesebar
Neuschwanstein||47.56|10.75|DE
Niagarafälle|Niagara Falls|43.08|-79.07|CA|niagarafällen
Niseko||42.8|140.69|JP
Noordwijk||52.24|4.45|NL|noordwijk aan zee
Norderney||53.71|7.15|DE
Nusa Lembongan||-8.68|115.45|ID|lembongan
Obertauern||47.25|13.56|AT
Ostende|Ostend|51.23|2.92|BE|oostende
Pai||19.36|98.44|TH
Patras||38.25|21.73|GR
Plitvice||44.88|15.62|HR|plitvicer seen,plitvice lakes
Pompeji|Pompeii|40.75|14.49|IT
Praslin||-4.33|55.74|SC
Prerow||54.44|12.57|DE
Renesse||51.73|3.77|NL
San Cristóbal||16.74|-92.64|MX|san cristobal de las casas
Santa Teresa||9.64|-85.17|CR
Saranda||39.87|20.01|AL|sarande
Sayulita||20.87|-105.44|MX
Schierke||51.77|10.66|DE
Semuc Champey||15.53|-89.96|GT
Shirakawa-go||36.26|136.91|JP|shirakawago
Sonnenstrand|Sunny Beach|42.69|27.71|BG
Spiekeroog||53.77|7.7|DE
St Andrews||56.34|-2.8|GB
St. Anton||47.13|10.27|AT|sankt anton
St. Moritz||46.5|9.84|CH|sankt moritz
St. Peter-Ording||54.3|8.65|DE
Sterzing||46.9|11.43|IT|vipiteno
Stonehenge||51.18|-1.83|GB
Stromboli||38.79|15.21|IT
Taj Mahal||27.17|78.04|IN
Tikal||17.22|-89.62|GT
Titisee||47.9|8.15|DE
Tongariro||-39.2|175.6|NZ
Tortuguero||10.54|-83.5|CR
Travemünde||53.96|10.87|DE
Triglav||46.38|13.84|SI
Vesuv|Vesuvius|40.82|14.43|IT|mount vesuvius
Viktoriafälle|Victoria Falls|-17.93|25.83|ZW|viktoriafällen
Waikiki||21.28|-157.83|US
Wangerooge||53.79|7.9|DE
Wannsee||52.42|13.16|DE
Watzmann||47.55|12.92|DE
Zinnowitz||54.08|13.91|DE
Zugspitze||47.42|10.99|DE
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
Korčula||42.94|16.9|HR|korcula
Abruzzen|Abruzzo|42.2|13.9|IT
Alentejo||38.5|-7.9|PT
Alpen|Alps|47.0|10.9|AT
Amrum||54.65|8.34|DE
Ardennen|Ardennes|50.2|5.6|BE
Asturien|Asturias|43.3|-5.9|ES
Attersee||47.9|13.55|AT
Baden-Württemberg||48.6|9.0|DE|bawü
Balkan|Balkans|43.0|20.5|RS
Bayerischer Wald|Bavarian Forest|48.97|13.3|DE|bayerischen wald,bayrischer wald,bayrischen wald
Bayern|Bavaria|48.7|11.5|DE
Berner Oberland|Bernese Oberland|46.6|7.9|CH
Brandenburg||52.4|13.0|DE
British Columbia||50.0|-122.0|CA
Burgenland||47.5|16.4|AT
Burgund|Burgundy|47.1|4.6|FR
Chiemsee||47.87|12.45|DE
Costa Blanca||38.5|-0.2|ES
Costa del Sol||36.6|-4.5|ES
Eifel||50.35|6.9|DE
Elsass|Alsace|48.3|7.45|FR
Engadin|Engadine|46.6|9.95|CH
Erzgebirge|Ore Mountains|50.5|13.1|DE
Franken|Franconia|49.6|11.0|DE
Friesland||53.1|5.8|NL
Föhr||54.71|8.5|DE
Galicien|Galicia|42.8|-8.2|ES
Genfer See|Lake Geneva|46.42|6.55|CH
Graubünden|Grisons|46.7|9.6|CH
Hessen|Hesse|50.6|9.0|DE
Hiddensee||54.55|13.1|DE
Highlands||57.1|-4.7|GB|scottish highlands
Hohe Tatra|High Tatras|49.17|20.1|SK|hohen tatra,tatra
Hokkaido||43.2|142.8|JP
Hunsrück||49.9|7.3|DE
Jakobsweg|Camino de Santiago|42.6|-5.6|ES|camino
Kalabrien|Calabria|38.9|16.5|IT
Karibik|Caribbean|18.4|-66.5|PR
Kaukasus|Caucasus|42.7|44.6|GE
Kerala||10.2|76.5|IN
Kyushu||32.8|130.9|JP
Kärnten|Carinthia|46.75|13.9|AT
Königssee||47.56|12.98|DE
Ladakh||34.2|77.6|IN
Lago Maggiore|Lake Maggiore|46.0|8.65|IT
Lake District||54.45|-3.1|GB
Lake Tahoe||39.1|-120.0|US
Lombardei|Lombardy|45.6|9.8|IT
Lüneburger Heide|Lüneburg Heath|53.15|9.9|DE
Masuren|Masuria|53.9|21.5|PL
Mecklenburg-Vorpommern||53.8|12.6|DE|mecklenburg,meck pomm,meckpomm
Mecklenburgische Seenplatte|Mecklenburg Lakes|53.4|12.6|DE|mecklenburgischen seenplatte,müritz
Mosel|Moselle|50.1|7.1|DE
Neusiedler See|Lake Neusiedl|47.83|16.75|AT
Niedersachsen|Lower Saxony|52.6|9.8|DE
Nordinsel|North Island|-38.7|175.8|NZ
Nordkap|North Cape|71.17|25.78|NO|nordkapp
Nordrhein-Westfalen|North Rhine-Westphalia|51.4|7.5|DE|nrw
Nordsee|North Sea|54.1|8.85|DE
Oberbayern|Upper Bavaria|47.8|11.6|DE
Odenwald||49.6|8.9|DE
Ostfriesland|East Frisia|53.45|7.5|DE
Ostsee|Baltic Sea|54.18|12.08|DE
Peak District||53.3|-1.8|GB
Pfalz|Palatinate|49.3|7.9|DE|pfälzerwald
Piemont|Piedmont|44.9|8.0|IT
Plattensee|Lake Balaton|46.83|17.74|HU|balaton
Queensland||-22.0|147.0|AU
Rajasthan||26.6|73.9|IN
Rheinland-Pfalz|Rhineland-Palatinate|50.0|7.3|DE
Rhön||50.5|9.95|DE
Rocky Mountains||39.6|-106.0|US|rockies
Ruhrgebiet||51.5|7.2|DE|ruhrpott
Saarland||49.4|7.0|DE
Sachsen|Saxony|51.0|13.4|DE
Sachsen-Anhalt|Saxony-Anhalt|51.95|11.7|DE
Sahara||31.1|-4.0|MA
Salzkammergut||47.72|13.6|AT
Sauerland||51.2|8.2|DE
Schleswig-Holstein||54.3|9.6|DE|holstein
Schwaben|Swabia|48.4|9.9|DE
Schwäbische Alb|Swabian Jura|48.4|9.3|DE|schwäbischen alb
Skandinavien|Scandinavia|61.5|13.0|SE
Spreewald||51.87|14.0|DE
Steiermark|Styria|47.2|14.9|AT
Stubaital||47.1|11.3|AT
Sächsische Schweiz|Saxon Switzerland|50.92|14.07|DE|sächsischen schweiz,elbsandsteingebirge
Südinsel|South Island|-43.9|170.5|NZ
Taunus||50.2|8.4|DE
Tegernsee||47.71|11.75|DE
Tessin|Ticino|46.2|8.8|CH
Thüringen|Thuringia|50.9|11.0|DE
Tirol|Tyrol|47.2|11.4|AT
Tohoku||39.0|140.9|JP
Vancouver Island||49.6|-125.5|CA
Venetien|Veneto|45.6|11.9|IT
Vierwaldstättersee|Lake Lucerne|47.0|8.43|CH
Vogesen|Vosges|48.0|7.0|FR
Vorarlberg||47.25|9.9|AT
Wallis|Valais|46.2|7.6|CH
Westerwald||50.6|7.8|DE
Wolfgangsee||47.75|13.39|AT
Wörthersee||46.62|14.12|AT
Yorkshire||54.0|-1.5|GB
Zeeland||51.5|3.75|NL
Zillertal||47.2|11.88|AT
Ötztal||46.97|10.97|AT
Åland||60.2|20.0|FI
Ameland||53.45|5.75|NL
Ammersee||48.0|11.12|DE
Annapurna||28.6|83.8|NP
Aran Islands||53.12|-9.72|IE
Ardèche||44.4|4.4|FR
Arlberg||47.13|10.2|AT
Atlasgebirge|Atlas Mountains|31.1|-7.9|MA|high atlas,hohen atlas
Baja California||26.0|-112.0|MX
Big Island||19.6|-155.5|US
Blue Mountains||-33.7|150.3|AU
Böhmische Schweiz|Bohemian Switzerland|50.87|14.3|CZ|böhmischen schweiz
Bohol||9.85|124.2|PH
Bora Bora||-16.5|-151.74|PF
Bornholm||55.13|14.92|DK
Camargue||43.5|4.5|FR
Cape Cod||41.7|-70.3|US
Chalkidiki|Halkidiki|40.2|23.4|GR
Chianti||43.5|11.3|IT
Connemara||53.5|-9.9|IE
Costa Brava||41.9|3.2|ES
Costa Dorada||41.1|1.2|ES
Côte d'Azur|French Riviera|43.55|7.0|FR
Dachstein||47.47|13.6|AT
Darß||54.42|12.5|DE
Death Valley||36.5|-117.1|US
Djerba||33.8|10.87|TN|jerba
Drakensberge|Drakensberg|-29.4|29.3|ZA|drakensbergen
Durmitor||43.15|19.0|ME
Edersee||51.18|9.06|DE
El Hierro||27.74|-18.02|ES
Epirus||39.6|20.8|GR
Everglades||25.5|-80.9|US
Fernando de Noronha||-3.85|-32.42|BR
Flores||-8.6|121.1|ID
Florida Keys||24.7|-81.1|US
Fraser Island||-25.2|153.1|AU
Fünen|Funen|55.35|10.4|DK
Garden Route||-34.0|23.0|ZA|gardenroute
Gargano||41.8|15.9|IT
Goa||15.4|74.0|IN
Gozo||36.04|14.25|MT
Great Barrier Reef||-18.3|147.7|AU
Great Ocean Road||-38.7|143.4|AU
Hamptons|The Hamptons|40.95|-72.2|US
Île de Ré||46.2|-1.4|FR
Iseosee|Lake Iseo|45.72|10.07|IT
Isle of Wight||50.68|-1.3|GB
Jackson Hole||43.6|-110.7|US
Jütland|Jutland|56.2|9.0|DK
Kauai||22.05|-159.5|US
Kefalonia||38.2|20.6|GR|cephalonia
Koh Chang||12.05|102.35|TH|ko chang
Koh Rong||10.7|103.25|KH
Kruger-Nationalpark|Kruger National Park|-24.0|31.5|ZA|krüger nationalpark,kruger,krugerpark,krügerpark
Langkawi||6.35|99.8|MY
Lesbos||39.2|26.3|GR
Loire||47.4|0.7|FR
Long Island||40.8|-73.3|US
Lošinj||44.58|14.4|HR
Mahé||-4.68|55.48|SC
Mar Menor||37.73|-0.79|ES
Martha's Vineyard||41.4|-70.6|US|marthas vineyard
Masai Mara||-1.5|35.1|KE|maasai mara
Maui||20.8|-156.33|US
Mekong-Delta|Mekong Delta|10.0|105.8|VN|mekongdelta
Mljet||42.75|17.5|HR
Moorea||-17.53|-149.83|PF
Napa Valley||38.4|-122.3|US
Oahu||21.45|-158.0|US
Okavango||-19.3|22.9|BW|okavango delta,okavangodelta
Öland||56.7|16.6|SE
Ometepe||11.5|-85.55|NI
Osterinsel|Easter Island|-27.12|-109.35|CL|rapa nui
Outback||-25.0|133.0|AU
Outer Banks||35.6|-75.5|US
Penang||5.4|100.3|MY
Perhentian||5.9|102.75|MY|perhentians,perhentian islands,perhentian inseln
Picos de Europa||43.2|-4.8|ES
Poel||54.0|11.43|DE
Riesengebirge|Giant Mountains|50.75|15.7|CZ
Ring of Kerry||51.9|-10.0|IE
Roatán||16.35|-86.45|HN
Rømø||55.13|8.55|DK
Rotes Meer|Red Sea|27.2|33.9|EG|roten meer
Salento||40.2|18.1|IT
Samos||37.75|26.85|GR
San Blas||9.57|-78.82|PA|san blas islands,san blas inseln
Schwarzes Meer|Black Sea|43.2|28.0|BG|schwarzen meer
Shetland||60.3|-1.2|GB|shetlands
Sierra Nevada||37.1|-3.1|ES
Silicon Valley||37.4|-122.0|US
Sinai||28.5|34.0|EG
Småland||57.2|14.9|SE
Snowdonia||53.0|-3.9|GB
Soča||46.3|13.6|SI
Starnberger See|Lake Starnberg|47.9|11.31|DE
Steinhuder Meer||52.47|9.33|DE
Tahiti||-17.65|-149.43|PF
Terschelling||53.4|5.32|NL
Texel||53.08|4.8|NL
Tioman||2.8|104.17|MY
Totes Meer|Dead Sea|31.5|35.5|JO|toten meer
Veluwe||52.2|5.8|NL
Verdon||43.76|6.35|FR|gorges du verdon
Vlieland||53.28|5.05|NL
Whitsundays||-20.3|149.0|AU|whitsunday islands`;

/** Large enough that a city in them can be far from their middle. */
const STATES = `
Alabama||32.8|-86.8|US
Alaska||63.5|-150.0|US
Arizona||34.3|-111.7|US
Arkansas||34.8|-92.4|US
Colorado||39.0|-105.8|US
Connecticut||41.6|-72.7|US
Delaware||39.0|-75.5|US
Idaho||44.2|-114.5|US
Illinois||40.0|-89.2|US
Indiana||39.9|-86.3|US
Iowa||42.0|-93.5|US
Kansas||38.5|-98.4|US
Kentucky||37.5|-85.3|US
Louisiana||31.0|-92.0|US
Maine||45.3|-69.0|US
Maryland||39.0|-76.7|US
Massachusetts||42.3|-71.8|US
Michigan||44.3|-85.4|US
Minnesota||46.3|-94.3|US
Mississippi||32.7|-89.7|US
Missouri||38.4|-92.5|US
Montana||47.0|-109.6|US
Nebraska||41.5|-99.8|US
Nevada||39.3|-116.6|US
New Hampshire||43.7|-71.6|US
New Jersey||40.2|-74.7|US
New Mexico||34.4|-106.1|US
North Carolina||35.5|-79.4|US
North Dakota||47.4|-100.5|US
Ohio||40.3|-82.8|US
Oklahoma||35.6|-97.5|US
Oregon||43.9|-120.6|US
Pennsylvania||40.9|-77.8|US
Rhode Island||41.7|-71.6|US
South Carolina||33.9|-80.9|US
South Dakota||44.4|-100.2|US
Tennessee||35.9|-86.4|US
Texas||31.5|-99.3|US
Utah||39.3|-111.7|US
Vermont||44.1|-72.7|US
Virginia||37.5|-78.9|US
West Virginia||38.6|-80.6|US
Wisconsin||44.6|-89.7|US
Wyoming||43.0|-107.6|US`;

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
Großbritannien|Great Britain|54.0|-2.0|GB|uk,united kingdom,vereinigten königreich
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
Kap Verde|Cape Verde|15.1|-23.6|CV|kapverden,cabo verde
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
Zypern|Cyprus|35.0|33.2|CY
Afghanistan||34.3|66.0|AF
Algerien|Algeria|35.0|3.0|DZ
Andorra||42.54|1.57|AD
Angola||-12.3|17.0|AO
Antigua und Barbuda|Antigua and Barbuda|17.1|-61.8|AG
Aruba||12.52|-69.97|AW
Bahamas||25.0|-77.4|BS
Bahrain||26.05|50.55|BH
Bangladesch|Bangladesh|23.8|90.3|BD
Barbados||13.17|-59.55|BB
Belarus||53.7|27.9|BY|weißrussland
Belize||17.2|-88.6|BZ
Benin||9.6|2.3|BJ
Bermuda||32.3|-64.78|BM
Bhutan||27.4|90.4|BT
Brunei||4.6|114.7|BN
Burkina Faso||12.3|-1.6|BF
Burundi||-3.4|29.9|BI
Cookinseln|Cook Islands|-21.2|-159.8|CK
Curaçao||12.17|-69.0|CW|curacao
Dominica||15.4|-61.35|DM
Dschibuti|Djibouti|11.6|42.9|DJ
El Salvador||13.7|-88.9|SV
Elfenbeinküste|Ivory Coast|7.5|-5.5|CI
Eritrea||15.3|38.9|ER
Eswatini||-26.5|31.5|SZ|swasiland,swaziland
Falklandinseln|Falkland Islands|-51.7|-59.0|FK|falklands
Französisch-Guayana|French Guiana|4.0|-53.0|GF
Französisch-Polynesien|French Polynesia|-17.6|-149.5|PF
Gabun|Gabon|-0.6|11.7|GA
Gambia||13.4|-15.5|GM
Ghana||7.6|-1.1|GH
Grenada||12.1|-61.7|GD
Guadeloupe||16.2|-61.5|GP
Guam||13.45|144.8|GU
Guernsey||49.45|-2.58|GG
Guyana||5.5|-58.9|GY
Haiti||18.9|-72.5|HT
Honduras||14.8|-86.7|HN
Irak|Iraq|33.3|44.0|IQ
Isle of Man||54.2|-4.5|IM
Jemen|Yemen|15.4|45.0|YE
Jungferninseln|Virgin Islands|18.34|-64.9|VI
Kaimaninseln|Cayman Islands|19.3|-81.3|KY
Kamerun|Cameroon|5.5|12.4|CM
Katar|Qatar|25.3|51.2|QA
Komoren|Comoros|-11.7|43.3|KM
Kongo|Congo|-2.9|23.7|CD
Kosovo||42.6|20.9|XK
Kuwait||29.35|47.9|KW
La Réunion||-21.1|55.5|RE|la reunion
Lesotho||-29.5|28.3|LS
Libanon|Lebanon|33.9|35.7|LB
Liberia||6.4|-9.6|LR
Libyen|Libya|31.5|15.0|LY
Liechtenstein||47.15|9.53|LI
Malawi||-13.5|34.0|MW
Mali||14.5|-4.5|ML
Martinique||14.65|-61.0|MQ
Mauretanien|Mauritania|19.0|-12.0|MR
Mayotte||-12.8|45.2|YT
Moldawien|Moldova|47.2|28.6|MD|republik moldau
Mosambik|Mozambique|-18.7|35.5|MZ
Neukaledonien|New Caledonia|-21.5|165.5|NC
Niger||16.5|9.0|NE
Nigeria||9.1|8.0|NG
Nordkorea|North Korea|39.5|126.5|KP
Nordmazedonien|North Macedonia|41.6|21.7|MK|mazedonien,macedonia
Pakistan||31.5|72.5|PK
Palau||7.4|134.5|PW
Palästina|Palestine|31.9|35.2|PS|westjordanland,west bank
Papua-Neuguinea|Papua New Guinea|-6.5|145.0|PG
Paraguay||-25.4|-57.0|PY
Puerto Rico||18.2|-66.4|PR
Russland|Russia|55.7|40.0|RU
Salomonen|Solomon Islands|-9.4|160.0|SB
Sambia|Zambia|-14.0|28.0|ZM
Samoa||-13.75|-172.1|WS
Saudi-Arabien|Saudi Arabia|24.5|44.5|SA
Sierra Leone||8.5|-11.8|SL
Simbabwe|Zimbabwe|-18.5|30.0|ZW
Somalia||5.0|46.0|SO
St. Lucia|Saint Lucia|13.9|-60.97|LC|st lucia
Sudan||15.5|32.5|SD
Suriname||5.5|-55.2|SR
Syrien|Syria|34.8|38.5|SY
Südsudan|South Sudan|6.0|31.0|SS
Tadschikistan|Tajikistan|38.6|70.0|TJ
Timor-Leste||-8.8|125.9|TL|osttimor,east timor
Togo||8.0|1.1|TG
Tonga||-21.2|-175.2|TO
Trinidad und Tobago|Trinidad and Tobago|10.45|-61.3|TT|tobago
Tschad|Chad|13.0|17.0|TD
Turkmenistan||38.5|59.5|TM
Vanuatu||-17.7|168.3|VU
Vatikan|Vatican|41.9|12.45|VA|vatikanstadt,vatican city
Venezuela||8.0|-66.0|VE
Vereinigte Arabische Emirate|United Arab Emirates|24.2|54.6|AE|emirate,emiraten,uae`;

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
const ALSO_WORDS = new Set(
  'Turkey,Jordan,Georgia,Island,Java,Harz,Hydra,Ella,Brocken,Outback,Limone,Flores,Franken,Schwaben,Jakobsweg,Virginia,Indiana,Chad,Balkan,Mali,Sahara'.split(
    ',',
  ),
);
// How far a region reaches from its middle, in km. A city within it says more precisely where somebody was.
const NARROW = new Set(
  'Amrum,Ameland,Ammersee,Attersee,Bornholm,Cape Cod,Chiemsee,Comer See,Darß,Djerba,Edersee,El Hierro,Elba,Föhr,Formentera,Fuerteventura,Gardasee,Gozo,Gran Canaria,Hamptons,Helgoland,Hiddensee,Ibiza,Iseosee,Isle of Skye,Isle of Wight,Kauai,Koh Chang,Koh Rong,Korčula,Königssee,La Gomera,La Palma,Lago Maggiore,Langkawi,Lanzarote,Lošinj,Mahé,Maui,Menorca,Mljet,Mykonos,Napa Valley,Naxos,Neusiedler See,Oahu,Penang,Perhentian,Poel,Rügen,Rømø,Samos,Santorin,Silicon Valley,Starnberger See,Steinhuder Meer,Stubaital,Sylt,Tegernsee,Teneriffa,Terschelling,Texel,Tioman,Usedom,Vlieland,Wolfgangsee,Wörthersee,Zillertal,Ötztal'.split(
    ',',
  ),
);
const WIDE = new Set(
  'Alpen,Andalusien,Baja California,Balkan,Borneo,British Columbia,Florida,Hokkaido,Java,Kalifornien,Kanaren,Karibik,Kaukasus,Kerala,Kyushu,Lappland,Neuengland,Nordinsel,Outback,Patagonien,Queensland,Rajasthan,Sahara,Skandinavien,Sumatra,Südinsel,Transsilvanien'.split(
    ',',
  ),
);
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
    reach: NARROW.has(de) ? 50 : WIDE.has(de) ? 400 : 130,
    word: ALSO_WORDS.has(en || de) || ALSO_WORDS.has(de),
  });
/** Places the list lacks. `area` is 1 for islands and regions, 2 for countries: they say less about where exactly. */
const spots = rows(SPOTS);
const firstRegion = spots.findIndex(([de]) => de === 'Lofoten');
export const moreplaces = [
  ...spots.slice(0, firstRegion).map(place(0)),
  ...spots.slice(firstRegion).map(place(1)),
  ...rows(STATES)
    .map(place(1))
    .map((p) => ({ ...p, reach: 400 })),
  ...rows(COUNTRIES).map(place(2)),
];
