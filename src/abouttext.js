// The words of the page "Behind Spur". Kept apart from the interface because they are read, not used.
export const about = {
  de: {
    title: 'Abschicken ist Aussuchen',
    lead: [
      'Tagebuch-Apps bitten dich, unterwegs zu schreiben. Die Kamera hebt einfach alles auf. Und hinterher sucht niemand mehr etwas heraus.',
      'Von achthundert Fotos hast du vielleicht elf verschickt, dazu ein paar Sätze. In dem Moment hast du entschieden, was erzählenswert war. Spur wettet, dass genau das dein Tagebuch ist.',
    ],
    tryTitle: 'Würde Spur das behalten?',
    tryWhy: 'Schreib eine Nachricht. Hier läuft derselbe Filter wie beim Einlesen, und er sagt dir, warum.',
    tryLabel: 'Eine Nachricht zum Ausprobieren',
    tryStart: 'Gelandet in Lissabon! Die Oma neben mir im Bus hat jede Haltestelle vorgesungen',
    tryMore: [
      'Kannst du mir die 23 Euro überweisen?',
      'Sind auf Kreta angekommen, es riecht nach Thymian und Diesel',
      'Mama ist gerade in Hamburg',
    ],
    yes: 'Ja.',
    maybe: 'Nur, wenn an dem Tag nichts Besseres da ist.',
    no: 'Nein.',
    never: 'Nie. Geld, Krankheit, Streit und Liebeserklärungen bleiben im Chat.',
    against_question: 'eine Frage',
    against_arrange: 'eine Absprache',
    against_reply: 'eine Antwort ohne Geschichte',
    against_plan: 'ein Plan, noch kein Erlebnis',
    against_you: 'es geht um dein Gegenüber',
    against_short: 'zu knapp',
    against_none: 'erzählt zu wenig',
    here: (place) => `Und du warst in ${place}.`,
    nowhere: 'Ein Ort steckt nicht darin.',
    numbersTitle: 'Nachgemessen',
    numbers: [
      ['72 von 72', 'erfundenen Reisen hat Spur wiedergefunden, versteckt in echten Alltagsnachrichten von 24 Menschen.'],
      [
        '8 Reisen',
        'meldet es in 849 Monaten Alltag, in denen keine versteckt war. Mindestens eine davon war echt: Jemand war wirklich in Japan.',
      ],
      [
        '243 von 243',
        'Orten, bei denen es sich in 39.447 gesprochenen deutschen Sätzen sicher ist, gibt es wirklich. Im ersten Versuch wurde aus „an Corona erkrankt“ noch eine Reise nach Corona in Kalifornien.',
      ],
      ['292 Byte', 'braucht eine Reise mit fünf Halten und allen Worten. So viel passt in gut zwei SMS.'],
      ['0', 'Nachrichten verlassen dabei deinen Browser.'],
    ],
    numbersNote:
      'Der Alltag stammt aus dem <a href="https://github.com/kite1988/nus-sms-corpus">NUS SMS Corpus</a> (Chen und Kan, 2013), einer öffentlichen Sammlung echter Kurznachrichten, die deutschen Sätze aus <a href="https://github.com/common-voice/common-voice">Common Voice</a>. Die versteckten Reisen sind erfunden. Bei echten Reisenden wird Spur also mehr übersehen, als diese Zahlen vermuten lassen.',
    choicesTitle: 'Was gewonnen hat, und was es kostet',
    choices: [
      [
        'Nur deine eigenen Nachrichten',
        'Dein Gegenüber hat nie zugestimmt, in deinem Tagebuch zu stehen. Der Preis: Fragt jemand „Wie ist Porto?“, schaut Spur weg, auch wenn es geholfen hätte.',
      ],
      [
        'Regeln statt KI',
        'So bleibt der Chat auf dem Gerät, alles dauert Sekundenbruchteile und jede Auswahl hat einen Grund. Der Preis: Ironie und Dialekt versteht Spur schlecht.',
      ],
      [
        'Lieber raten als nichts zeigen',
        'Wer zehn Nachrichten einfügt und eine leere Seite sieht, ist vermutlich weg. Der Preis: In 4 von 19 kurzen Chats ohne Reise rät Spur eine herbei. Es schreibt dazu, dass es geraten ist.',
      ],
      [
        'Kein Server, kein Konto',
        'Eine Reise verschickt sich selbst, als Link oder Briefmarke. Der Preis: Dein Telefon und dein Rechner wissen nichts voneinander.',
      ],
      [
        'Kein GPS im Hintergrund',
        'Das kostet Akku und Vertrauen, und du müsstest vorher daran denken. Der Preis: Halte statt einer Linie entlang der Straße.',
      ],
      [
        'Fotos dürfen ortlos sein',
        'Telefone entfernen den Ort, bevor eine Webseite das Bild bekommt. Deshalb verrät der Chat, wo du warst, und das Foto findet seinen Platz über die Uhrzeit.',
      ],
    ],
    beforeTitle: 'Zweimal verworfen',
    before: [
      ['docs/before-1.jpg', 'Ein Reiseplakat. Eigenständig, aber streng und ruckelig.'],
      ['docs/before-2.jpg', 'Weich und bunt. Nur verriet die Startseite niemandem, was Spur kann.'],
    ],
    openTitle: 'Was noch nicht bewiesen ist',
    open: [
      [
        'Vertrauen',
        'Exportiert jemand einen privaten Chat, nur weil dasteht, dass er im Browser bleibt? Das ist die riskanteste Annahme von allen.',
      ],
      [
        'Wert',
        'Behält jemand die erste Reise und öffnet sie nach einer Woche noch einmal? Tun das von zehn Leuten weniger als drei, ist die Idee falsch.',
      ],
      [
        'Zugang',
        'WhatsApp kann den Export jederzeit ändern. Ist in einem Chat der erweiterte Datenschutz an, geht er schon heute nicht. Der zweite Weg ist Kopieren aus WhatsApp Web, aber dann kommt nur mit, was jemand markiert.',
      ],
    ],
    openNote:
      'Bisher hat Spur niemand außerhalb des Projekts getestet. Der nächste Schritt sind fünf Menschen, ein Chat und Zuschauen, ohne zu helfen.',
    stepsTitle: 'Dein Besuch',
    stepsWhy:
      'Spur zählt fünf Schritte mit, aber nur in deinem Browser. Gesendet wird nichts. Wer beim Testen helfen will, kopiert sie und schickt sie selbst.',
    steps: {
      example: 'Beispiel angesehen',
      read: 'Eigenen Chat eingelesen',
      keep: 'Reise behalten',
      send: 'Reise verschickt',
      again: 'An einem anderen Tag wiedergekommen',
    },
    after: (time) => `nach ${time}`,
    notYet: 'noch nicht',
    copy: 'Schritte kopieren',
    copied: 'Kopiert. Es stehen nur diese fünf Schritte darin.',
    end: 'Eine Idee von Mick Kohler, gebaut mit Claude Code. <a href="https://github.com/MickKohler/spur">Quelltext auf GitHub</a>.',
    go: 'Jetzt mit deinem Chat',
  },
  en: {
    title: 'Sending is choosing',
    lead: [
      'Journal apps ask you to write while you travel. The camera simply keeps everything. And afterwards nobody ever picks the good ones.',
      'Out of eight hundred photos you sent maybe eleven, and a few sentences with them. At that moment you decided what was worth telling. Spur bets that this is your diary.',
    ],
    tryTitle: 'Would Spur keep this?',
    tryWhy: 'Write a message. This is the same filter that reads your chat, and it tells you why.',
    tryLabel: 'A message to try',
    tryStart: 'Landed in Lisbon! The old lady next to me on the bus sang every single stop',
    tryMore: [
      'Can you send me the 23 euros?',
      'Arrived on Crete, it smells like thyme and diesel',
      'Mum is in Hamburg right now',
    ],
    yes: 'Yes.',
    maybe: 'Only if there is nothing better from that day.',
    no: 'No.',
    never: 'Never. Money, illness, quarrels and love stay in the chat.',
    against_question: 'a question',
    against_arrange: 'an arrangement',
    against_reply: 'a reply without a story',
    against_plan: 'a plan, not an experience yet',
    against_you: 'it is about the other person',
    against_short: 'too short',
    against_none: 'tells too little',
    here: (place) => `And you were in ${place}.`,
    nowhere: 'There is no place in it.',
    numbersTitle: 'Measured',
    numbers: [
      ['72 of 72', 'made-up trips were found again, hidden among real everyday messages from 24 people.'],
      [
        '8 trips',
        'is what it reports in 849 months of everyday life with nothing hidden. At least one of them was real: somebody actually went to Japan.',
      ],
      [
        '243 of 243',
        'places it is sure about in 39,447 spoken German sentences really are places. The first run still turned “an Corona erkrankt” (down with Covid) into a trip to Corona, California.',
      ],
      ['282 bytes', 'hold a trip with five stops and every word. That is about two text messages.'],
      ['0', 'messages leave your browser on the way.'],
    ],
    numbersNote:
      'Everyday life comes from the <a href="https://github.com/kite1988/nus-sms-corpus">NUS SMS Corpus</a> (Chen and Kan, 2013), a public collection of real text messages, the German sentences from <a href="https://github.com/common-voice/common-voice">Common Voice</a>. The hidden trips are made up, so with real travellers Spur will miss more than these numbers suggest.',
    choicesTitle: 'What won, and what it costs',
    choices: [
      [
        'Only your own messages',
        'The other person never agreed to be in your diary. The price: if somebody asks “How is Porto?”, Spur looks away, even though it would have helped.',
      ],
      [
        'Rules instead of AI',
        'The chat stays on the device, everything takes a fraction of a second, and every pick has a reason. The price: Spur is bad at irony and dialect.',
      ],
      [
        'A guess beats an empty page',
        'Whoever pastes ten messages and gets nothing is probably gone. The price: in 4 of 19 short chats without a trip, Spur guesses one. It says that it is a guess.',
      ],
      [
        'No server, no account',
        'A trip sends itself, as a link or as a stamp. The price: your phone and your laptop know nothing about each other.',
      ],
      [
        'No GPS in the background',
        'It costs battery and trust, and you would have to think of it beforehand. The price: stops instead of a line along the road.',
      ],
      [
        'Photos may arrive without a place',
        'Phones remove the location before a web page gets the picture. So the chat tells where you were, and the photo finds its spot by the clock.',
      ],
    ],
    beforeTitle: 'Thrown away twice',
    before: [
      ['docs/before-1.jpg', 'A travel poster. It had character, but it felt stiff and jerky.'],
      ['docs/before-2.jpg', 'Soft and colourful. But the home page told nobody what Spur does.'],
    ],
    openTitle: 'What is not proven yet',
    open: [
      [
        'Trust',
        'Does anybody export a private chat just because a page says that it stays in the browser? That is the riskiest assumption of all.',
      ],
      [
        'Value',
        'Does somebody keep their first trip and open it again a week later? If fewer than three in ten do, the idea is wrong.',
      ],
      [
        'Access',
        'WhatsApp can change its export at any time. Where advanced chat privacy is switched on, it is already gone. The second way in is copying from WhatsApp Web, but that only brings along what somebody selects.',
      ],
    ],
    openNote:
      'So far nobody outside the project has tested Spur. The next step is five people, one chat each, and watching without helping.',
    stepsTitle: 'Your visit',
    stepsWhy:
      'Spur counts five steps, but only in your browser. Nothing is sent. If you want to help with testing, copy them and send them yourself.',
    steps: {
      example: 'Looked at an example',
      read: 'Read a chat of your own',
      keep: 'Kept a trip',
      send: 'Sent a trip',
      again: 'Came back on another day',
    },
    after: (time) => `after ${time}`,
    notYet: 'not yet',
    copy: 'Copy the steps',
    copied: 'Copied. Only these five steps are in it.',
    end: 'An idea by Mick Kohler, built with Claude Code. <a href="https://github.com/MickKohler/spur">Source code on GitHub</a>.',
    go: 'Now with your chat',
  },
};
