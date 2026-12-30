// The words of the page "Behind Spur". Kept apart from the interface because they are read, not used.
export const about = {
  de: {
    title: 'Hinter Spur',
    lead: [
      'Von einer Reise bringst du vielleicht achthundert Fotos mit. Verschickt hast du davon elf, mit ein paar Sätzen dazu. Spur geht davon aus, dass du genau an diese elf wieder denken willst.',
      'Darum liest Spur einen Chat. Nachträglich schreiben musst du nichts.',
    ],
    tryTitle: 'Was Spur behalten würde',
    tryWhy: 'Schreib eine Nachricht. Derselbe Filter liest auch deinen Chat.',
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
    nowhere: 'Ein Ort kommt nicht vor.',
    numbersTitle: 'Wie gut das klappt',
    numbers: [
      [
        'Reisen finden',
        'In den echten Alltagsnachrichten von 24 Menschen waren 72 erfundene Reisen versteckt. Spur hat alle 72 gefunden.',
      ],
      [
        'Fehlalarme',
        'In 849 Monaten Alltag ohne versteckte Reise hat es acht gemeldet. Mindestens eine davon gab es wirklich, da war jemand in Japan.',
      ],
      [
        'Kurze Chats',
        'Bei ein paar eingefügten Nachrichten stimmte anfangs eine von neun Reisen. Nach fünf Runden Nachbessern waren es sieben von acht.',
      ],
      [
        'Deutsche Wörter',
        'In 39.447 gesprochenen Sätzen war sich Spur bei 243 Orten sicher, und alle 243 gibt es. Im ersten Anlauf wurde aus „an Corona erkrankt“ noch eine Reise nach Corona in Kalifornien.',
      ],
      ['Briefmarke', 'Die Beispielreise mit fünf Orten und jedem Wort braucht 292 Byte. Das sind gut zwei SMS.'],
    ],
    numbersNote:
      'Der Alltag stammt aus dem <a href="https://github.com/kite1988/nus-sms-corpus">NUS SMS Corpus</a> (Chen und Kan, 2013), die deutschen Sätze aus <a href="https://github.com/common-voice/common-voice">Common Voice</a>. Weil die versteckten Reisen erfunden sind, wird Spur bei echten mehr übersehen.',
    choicesTitle: 'Entscheidungen',
    choices: [
      [
        'Nur deine eigenen Nachrichten',
        'Die andere Person hat nie zugestimmt, in deinem Tagebuch zu stehen. Ihr „Wie ist Porto?“ wäre ein guter Hinweis, aber Spur liest es nicht mit.',
      ],
      [
        'Regeln statt KI',
        'Mit Regeln bleibt der Chat auf dem Gerät, und jede Auswahl lässt sich erklären. Ironie und Dialekt versteht Spur deshalb schlecht.',
      ],
      [
        'Im Zweifel raten',
        'Wer zehn Nachrichten einfügt und eine leere Seite sieht, ist vermutlich weg. Also rät Spur und schreibt das dazu. In 4 von 19 kurzen Chats ohne Reise lag es damit daneben.',
      ],
      [
        'Kein Server, kein Konto',
        'Eine Reise steckt komplett in ihrem Link oder in der Briefmarke. Handy und Rechner wissen dafür nichts voneinander.',
      ],
      [
        'Kein GPS',
        'Es kostet Akku, und du müsstest vor der Reise daran denken. Spur zeigt darum einzelne Orte und nicht den Weg dazwischen.',
      ],
      [
        'Fotos ohne Ort',
        'Handys löschen den Ort, bevor eine Webseite das Bild bekommt. Spur ordnet Fotos deshalb nach der Uhrzeit ein.',
      ],
    ],
    beforeTitle: 'Was vorher kam',
    before: [
      ['docs/before-1.jpg', 'Version 1, ein Reiseplakat. Die Farben waren gut, der Rest war steif.'],
      ['docs/before-2.jpg', 'Version 2, weich und bunt. Auf der Startseite stand nirgends, was Spur kann.'],
      [
        'docs/before-3.jpg',
        'Version 3, lila Verläufe und runde Knöpfe. Sah aus, als hätte es eine KI entworfen. Hatte sie auch.',
      ],
    ],
    openTitle: 'Offene Fragen',
    open: [
      [
        'Vertrauen',
        'Exportiert jemand einen privaten Chat, weil auf einer Seite steht, dass er im Browser bleibt? Daran hängt alles.',
      ],
      [
        'Nutzen',
        'Öffnet jemand seine Reise nach einer Woche noch einmal? Tun das von zehn Leuten weniger als drei, ist die Idee falsch.',
      ],
      [
        'Zugang',
        'WhatsApp kann den Export jederzeit ändern, und mit erweitertem Datenschutz gibt es ihn schon heute nicht. Dann bleibt das Kopieren aus WhatsApp Web, und dabei kommt nur mit, was jemand markiert.',
      ],
    ],
    openNote:
      'Außerhalb des Projekts hat Spur noch niemand getestet. Als Nächstes sind fünf Leute dran, jeder mit einem eigenen Chat.',
    stepsTitle: 'Dein Besuch',
    stepsWhy:
      'Spur zählt fünf Schritte mit, aber nur in deinem Browser. Wenn du beim Testen helfen willst, kopier sie und schick sie selbst.',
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
    end: 'Idee von Mick Kohler, gebaut mit Claude Code. <a href="https://github.com/MickKohler/spur">Quelltext auf GitHub</a>',
    go: 'Chat auswählen',
  },
  en: {
    title: 'Behind Spur',
    lead: [
      'You come home from a trip with maybe eight hundred photos. You sent eleven of them, with a few sentences. Spur assumes that those eleven are the ones you want to remember.',
      'So it reads a chat, and you do not have to write anything up afterwards.',
    ],
    tryTitle: 'What Spur would keep',
    tryWhy: 'Write a message. The same filter reads your chat.',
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
    against_plan: 'a plan, nothing has happened yet',
    against_you: 'it is about the other person',
    against_short: 'too short',
    against_none: 'tells too little',
    here: (place) => `And you were in ${place}.`,
    nowhere: 'It names no place.',
    numbersTitle: 'How well it works',
    numbers: [
      ['Finding trips', '72 made-up trips were hidden among the real everyday messages of 24 people. Spur found all 72.'],
      [
        'False alarms',
        'In 849 months of everyday life with nothing hidden, it reported eight. At least one of them was real, somebody did go to Japan.',
      ],
      [
        'Short chats',
        'With a handful of pasted messages, one trip in nine came out right at first. After five rounds of fixes it was seven of eight.',
      ],
      [
        'German words',
        'In 39,447 spoken German sentences Spur was sure about 243 places, and all 243 exist. The first attempt had still turned “an Corona erkrankt” (down with Covid) into a trip to Corona, California.',
      ],
      ['The stamp', 'The example trip with five places and every word takes 282 bytes, about two text messages.'],
    ],
    numbersNote:
      'Everyday life comes from the <a href="https://github.com/kite1988/nus-sms-corpus">NUS SMS Corpus</a> (Chen and Kan, 2013), the German sentences from <a href="https://github.com/common-voice/common-voice">Common Voice</a>. The hidden trips were made up, so Spur will miss more of the real ones.',
    choicesTitle: 'Decisions',
    choices: [
      [
        'Only your own messages',
        'The other person never agreed to be in your diary. Their “How is Porto?” would be a good hint, but Spur does not read it.',
      ],
      [
        'Rules instead of AI',
        'With rules the chat stays on the device, and every pick can be explained. The downside is that Spur is bad at irony and dialect.',
      ],
      [
        'Guess when in doubt',
        'Somebody who pastes ten messages and gets an empty page is probably gone. So Spur guesses, and says so. In 4 of 19 short chats without a trip, the guess was wrong.',
      ],
      [
        'No server, no account',
        'A trip fits completely into its link or its stamp. In return, your phone and your laptop know nothing about each other.',
      ],
      [
        'No GPS',
        'It drains the battery, and you would have to think of it before the trip. That is why Spur shows single places and not the way between them.',
      ],
      [
        'Photos without a place',
        'Phones strip the location before a web page gets the picture. Spur sorts photos in by their time instead.',
      ],
    ],
    beforeTitle: 'Earlier versions',
    before: [
      ['docs/before-1.jpg', 'Version 1, a travel poster. The colours were good, the rest was stiff.'],
      ['docs/before-2.jpg', 'Version 2, soft and colourful. Nothing on the home page said what Spur does.'],
      [
        'docs/before-3.jpg',
        'Version 3, purple gradients and round buttons. It looked as if an AI had designed it, which it had.',
      ],
    ],
    openTitle: 'Open questions',
    open: [
      [
        'Trust',
        'Will anybody export a private chat because a page says that it stays in the browser? Everything depends on that.',
      ],
      ['Use', 'Does anybody open their trip again a week later? If fewer than three in ten do, the idea is wrong.'],
      [
        'Access',
        'WhatsApp can change its export at any time, and with advanced chat privacy it is already gone. That leaves copying from WhatsApp Web, which only brings along what somebody selects.',
      ],
    ],
    openNote: 'Nobody outside the project has tested Spur yet. Next up are five people, each with a chat of their own.',
    stepsTitle: 'Your visit',
    stepsWhy:
      'Spur counts five steps, but only in your browser. If you want to help with testing, copy them and send them yourself.',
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
    end: 'An idea by Mick Kohler, built with Claude Code. <a href="https://github.com/MickKohler/spur">Source code on GitHub</a>',
    go: 'Choose a chat',
  },
};
