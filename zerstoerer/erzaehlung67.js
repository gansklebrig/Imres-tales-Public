/* Ezekiel – The Destroyer · W67 Erzaehlung: Geschichte rund um Bosse und den großen Bogen
   1) Erste Begegnung je Boss/Wächter: nach dem Auftritt (Kamerafahrt, Namensband aus uebergang.js) eine kurze Szene mit
      Kinobalken – der Boss sagt einen Satz (Kamera auf ihn), Ezekiel antwortet mit einem Wort (Kamera auf ihn), Barradin
      setzt „später am Feuer“ eine Randbemerkung darunter. Die Welt steht währenddessen (wie beim Auftritt), jede Taste,
      jedes Tippen bricht ab. Ab der zweiten Begegnung: nur noch das Namensband (wie bisher).
      Nie mitten im Kampf: Sind andere wache Gegner nah, entfällt die Szene (sie kommt dann bei der nächsten ersten Begegnung).
   2) Nach dem ersten Sieg je Boss eine kurze Nachszene ohne Anhalten: letzte Worte des Bosses und Barradins Erinnerung
      (bei Endbossen nur die letzten Worte – das Ende-Fenster erzählt weiter).
   3) Barradins Chronik: 16 Seiten in Barradins Stimme, die den Kampagnenverlauf (Kapitel I–III) nacherzählen. Freigeschaltet
      durch Meilensteine (Anfang, je Bosssieg, erstes Ende), lesbar im Lager im Fundbuch (Barradin) und am Gedenkstein.
   4) Abspann: Beim ersten Erreichen eines Endes läuft nach „Zum Lager“ ein Abspann (Spielleiter, Helden, Gefährten,
      Gegenspieler, Musik und Klänge, dezent „Gemacht mit Claude“), danach der Hinweis auf die nächste Härte (Neues Spiel+).
      Beim ersten Mal lang, danach kurz. Im Ende-Fenster jederzeit über „Abspann“ abrufbar.
   Abschalten: Z.settings.cineOff (Filmmomente aus) schaltet 1, 2 und den automatischen Abspann ab; „Boss-Auftritte: aus“ und
   Bossrausch schalten 1 ab, „kurz“ lässt Barradins Randbemerkung weg. Online (Gastgeber und Gast): keine Szenen, der Gast
   schreibt nichts in seinen Spielstand (die Chronik schaltet nur der Gastgeber frei).
   Speicher: Z.meta.w67 = { v, bi:{id:1}, bd:{id:1}, ch:{seite:Lauf}, neu:{seite:1}, abspann, nach } – nur Erweiterung.
   Farben: Glut, Ocker, Gold, Pergament – kein Blau. */
(function () {
  "use strict";
  const Z = window.Z; if (!Z || Z.w67) return;
  const L = v => Z.L(v), A = Z.audio, inp = Z.input;
  const ui = () => Z.ui || {};
  const esc = Z.U.esc;
  const snd = (k, o) => { try { A && A.play && A.play(k, o || {}); } catch (_) {} };
  const S = () => Z.settings || {};
  const cineOff = () => !!S().cineOff;

  /* ======================= TEXTE: BOSSE ======================= */
  /* b: Satz des Bosses (wer: anderer Sprecher), z: Ezekiels Wort, r: Barradins Randbemerkung, l: letzte Worte, m: Erinnerung */
  const BOSS = {
    glasstab: {
      b: ["Ihr schon wieder. Rote Roben stehen euch übrigens nicht.", "You again. Red robes don't suit you, by the way."],
      z: ["Stimmt.", "True."],
      r: ["In Phandalin sind wir in roten Roben in sein Versteck spaziert. Rex hat den Geheimgang gefunden, beim Kaninchenjagen. Ich nenne das Teamwork. Rex nennt es Kaninchen.", "In Phandalin we strolled into his hideout wearing red robes. Rex found the secret passage while chasing rabbits. I call that teamwork. Rex calls it rabbits."],
      s: ["Meine Roten Roben fegen dich morgen zusammen.", "My Redbrands will sweep you up tomorrow."],
      l: ["Ihr habt … keine Ahnung … wer die Fäden zieht …", "You have… no idea… who pulls the threads…"],
      m: ["Langsam ahnen wir es. Ich schreibe mit. Wer schreibt, der bleibt – und wer liest, bekommt Gänsehaut.", "We're starting to. I'm taking notes. Who writes, remains – and who reads, gets goosebumps."]
    },
    bugbear: {
      wer: "Nezna",
      b: ["Der Zwerg bleibt hier. Und ihr bald auch.", "The dwarf stays here. And soon, so will you."],
      z: ["Zwei.", "Two."],
      r: ["Er zählt. Mehr Taktik bespricht Ezekiel nicht. Im echten Wachturm saß übrigens Nundro im Keller, verschnürt wie ein Weihnachtspaket.", "He's counting. That's all the tactics Ezekiel discusses. In the real watchtower, by the way, Nundro sat in the cellar, trussed up like a Christmas parcel."],
      s: ["Nezna! Das Abendbrot liegt schon.", "Nezna! Supper's already lying down."],
      l: ["Grrh … Nezna … warte …", "Grrh… Nezna… wait…"],
      m: ["Nezna wartet nie. Beim zweiten Mal, in der Mine, hat Ezekiel sie dann doch erwischt. Das ist die Art Fortsetzung, die ich mag.", "Nezna never waits. The second time, in the mine, Ezekiel caught her after all. That's the kind of sequel I like."]
    },
    schmiedewaechter: {
      b: ["Nur wer die Runen kennt, darf die Glut berühren.", "Only one who knows the runes may touch the embers."],
      z: ["Doch.", "Watch."],
      r: ["In der echten Schmiede haben die Runen gesungen. Ich habe zurückgesungen. Seitdem sind wir, nun ja, im Gespräch.", "In the real forge the runes sang. I sang back. We've been, well, in conversation ever since."],
      s: ["Schlacke. Entfernt.", "Slag. Removed."],
      l: ["Die Glut … gehört … dem, der sie hütet …", "The embers… belong… to the one who keeps them…"],
      m: ["Nundro wird fragen, ob du ein Stück Rune mitgebracht hast. Bring ihm eins. Er tut dann so, als wäre es nichts Besonderes.", "Nundro will ask whether you brought back a piece of rune. Bring him one. He'll pretend it's nothing special."]
    },
    venomfang: {
      b: ["Du riechst nach Donnerbaum. Nach dem Turm. Nach Rache.", "You smell of Thundertree. Of the tower. Of revenge."],
      z: ["Wieder.", "Again."],
      r: ["In Donnerbaum habe ich ihn mit einem hypnotischen Bann festgehalten, und Ezekiel hat geschossen. Ezekiel erzählt die Geschichte anders. Ezekiel erzählt die Geschichte überhaupt nicht.", "In Thundertree I held him with a hypnotic spell, and Ezekiel shot. Ezekiel tells the story differently. Ezekiel doesn't tell the story at all."],
      s: ["Dafür hättest du nun wirklich einen Barden mitbringen können.", "For this you really could have brought a bard."],
      l: ["Diesmal … kein … Barde …", "This time… no… bard…"]
    },
    ilvaraW: {
      b: ["Ihr seid entkommen. Wie unhöflich. Die Suppe war noch warm.", "You escaped. How rude. The soup was still warm."],
      z: ["Satt.", "Full."],
      r: ["Ilvara: Druidin, Gastgeberin, Drow, Kerkermeisterin. Ein Lebenslauf wie ein Schweizer Taschenmesser. Ich esse seitdem keine Suppe mehr, die ich nicht selbst umgerührt habe.", "Ilvara: druid, hostess, drow, jailer. A CV like a Swiss army knife. Since then I don't eat any soup I haven't stirred myself."],
      s: ["Nachschlag?", "Seconds?"],
      l: ["Wir sehen uns, Zerstörer. Die Spinne vergisst nichts.", "We'll meet again, Destroyer. The Spider forgets nothing."],
      m: ["Ein Platschen. Wieder. Ilvara geht nie unter, sie taucht nur ab. Wie ein vergessenes Tamagotchi: Irgendwann piept sie wieder.", "A splash. Again. Ilvara never goes under, she just dives. Like a forgotten Tamagotchi: sooner or later she beeps again."]
    },
    chasme: {
      wer: ["Chasme", "Chasme"],
      b: ["Bsssssss …", "Bzzzzzzz…"],
      z: ["Fliege.", "Fly."],
      r: ["Eine Chasme hat Friedrich damals mit einem Stich umgelegt. Er lag da wie nach einer durchgezockten Nacht am Gameboy. Ezekiel hat zurückgestochen. Ins Auge.", "A chasme once floored Friedrich with a single sting. He lay there like after an all-nighter on the Game Boy. Ezekiel stung back. In the eye."],
      s: ["Bssss … satt.", "Bzzzz… full."],
      l: ["Bsss … ss … s.", "Bzzz… zz… z."],
      m: ["Endlich Ruhe. Ich höre das Summen trotzdem noch. Ist das jetzt ein Ohrwurm? Bitte nicht.", "Finally, quiet. I can still hear the droning, though. Is that an earworm now? Please, no."]
    },
    vrock: {
      b: ["KRAAAH! Fleisch! Frisches Fleisch!", "KRAAAH! Meat! Fresh meat!"],
      z: ["Runter.", "Down."],
      r: ["Echo hat beim Ausbruch einen Vrock vom Himmel geholt. Mit einem Blitz. Ich habe applaudiert. Der Vrock nicht.", "During our breakout Echo brought a vrock down from the sky. With lightning. I applauded. The vrock didn't."],
      s: ["KRAAAH! Meins!", "KRAAAH! Mine!"],
      l: ["Kraah … h …", "Kraah… h…"],
      m: ["Eine Feder ist übrig. Ich stecke sie mir an den Hut. Echo sagt, sie stinkt. Echo hat recht. Sie bleibt trotzdem.", "One feather is left. I stick it in my hat. Echo says it stinks. Echo is right. It stays anyway."]
    },
    wraith: {
      b: ["Kein Licht … dringt … hier herab.", "No light… reaches… down here."],
      z: ["Noch.", "Yet."],
      r: ["Im Grab der Magierin Khaem hat ein Wraith unseren Begleiter Fagas getötet. Dann zog Ezekiel ein Schwert aus einem Steinsarg, und mitten im Unterreich ging die Sonne auf.", "In the tomb of the mage Khaem a wraith killed our companion Fagas. Then Ezekiel drew a sword from a stone coffin, and the sun rose in the middle of the Underdark."],
      s: ["Bleib … hier unten … bei mir …", "Stay… down here… with me…"],
      l: ["Licht … aus … Stein …", "Light… from… stone…"],
      m: ["Fagas hätte dieser Ausgang gefallen. Fagas hätte allerdings auch gern überlebt.", "Fagas would have liked this outcome. Then again, Fagas would also have liked to survive."]
    },
    erzpriesterin: {
      b: ["Der See ruft. Und ihr seid das Opfer, das er sich wünscht.", "The lake is calling. And you are the offering it wishes for."],
      z: ["Falsch.", "Wrong."],
      r: ["Der echte Erzpriester, Ploopploopeen, hat uns damals in seine Stadt geschmuggelt. Fischstadt. Riecht, wie es klingt. Ich hatte ihm ein Lied versprochen. Es wurde ein Klagelied.", "The real archpriest, Ploopploopeen, once smuggled us into his town. Fish town. Smells the way it sounds. I had promised him a song. It became a lament."],
      s: ["Der See dankt für die Spende.", "The lake thanks you for your donation."],
      l: ["Er … kommt … aus der Tiefe …", "He… comes… from the deep…"],
      m: ["Unter dem Steg grollt es. Ich kenne das Geräusch. Beim letzten Mal stieg danach ein Gott aus dem See.", "Something rumbles beneath the pier. I know that sound. Last time, a god rose out of the lake right after."]
    },
    demogorgon: {
      b: ["Zwei Köpfe. Ein Hunger. Komm näher, Kleiner.", "Two heads. One hunger. Come closer, little one."],
      z: ["Groß.", "Big."],
      r: ["In Sloobludop stieg er aus dem See. Friedrich hat auf ihn geschossen. Wirkung: keine. Friedrich sagt, er habe ihn trotzdem geboxt. Ich war dabei. Er hat ihn nicht geboxt.", "In Sloobludop he rose from the lake. Friedrich shot him. Effect: none. Friedrich says he punched him anyway. I was there. He did not punch him."],
      s: ["Zwei Köpfe. Ein Bissen.", "Two heads. One bite."],
      l: ["Wir … kommen … wieder … aus … jeder … Tiefe …", "We… will return… from… every… deep…"]
    },
    riese: {
      b: ["DIE STIMMEN! SIE SAGEN … ZERSCHLAGEN!", "THE VOICES! THEY SAY… SMASH!"],
      z: ["Schlaf.", "Sleep."],
      r: ["Auf dem Markt von Gracklstugh hat Friedrich ihn mit einem frisch gekauften Schlaftrunk umgelegt. Bester Einkauf seines Lebens. Gleich nach Rex’ Leine.", "In the Gracklstugh market Friedrich put him down with a freshly bought sleeping draught. Best purchase of his life. Right after Rex's leash."],
      s: ["DIE STIMMEN SAGEN … GUT GEMACHT.", "THE VOICES SAY… WELL DONE."],
      l: ["… so … leise … endlich …", "…so… quiet… at last…"],
      m: ["Er schläft. Ich habe ihm ein Wiegenlied gesungen. Friedrich sagt, das war der Schlaftrunk. Friedrich hat keine Ahnung von Kunst.", "He's asleep. I sang him a lullaby. Friedrich says that was the sleeping draught. Friedrich knows nothing about art."]
    },
    themberchaud: {
      b: ["Habt ihr mein Ei gefunden? Nein? Dann seid ihr Abendessen.", "Have you found my egg? No? Then you're dinner."],
      z: ["Nein.", "No."],
      r: ["Ich habe vor diesem Drachen gesungen. Natürliche Zwanzig. Er hat uns nicht gefressen, sondern beauftragt. Ezekiel hat, wie man sieht, eine andere Verhandlungstaktik.", "I sang before this dragon. Natural twenty. He didn't eat us, he hired us. Ezekiel, as you can see, has a different negotiating style."],
      s: ["Zu klein zum Sattwerden. Aber knusprig.", "Too small to fill me up. But crispy."],
      l: ["Mein … Ei … findet ihr … nie …", "My… egg… you'll… never find…"]
    },
    buppido: {
      b: ["Hihi! Besuch! Wollt ihr meinen Altar sehen? Ihr passt so gut drauf!", "Hee-hee! Visitors! Want to see my altar? You'd fit on it so nicely!"],
      z: ["Weg.", "Move."],
      r: ["Ich habe Buppido damals gelähmt. Er stand da wie eine Wachsfigur bei Madame Tussauds, nur grinsender. Ich träume noch davon. Nicht gut.", "I paralysed Buppido back then. He stood there like a waxwork at Madame Tussauds, only grinnier. I still dream about it. Not fondly."],
      s: ["Hihi! Du passt wirklich perfekt drauf!", "Hee-hee! You really do fit perfectly!"],
      l: ["Hihi … ihr habt … meinen Altar … gar nicht … angesehen …", "Hee-hee… you never… even looked… at my altar…"],
      m: ["Doch. Glaub mir. Ich sehe ihn heute noch, jede Nacht, kurz vor dem Einschlafen.", "Oh, we did. Believe me. I still see it every night, right before I fall asleep."]
    },
    weberin: {
      b: ["Ich habe jeden Faden gezählt, Zerstörer. Deiner fehlt.", "I have counted every thread, Destroyer. Yours is missing."],
      z: ["Gut.", "Good."],
      r: ["Wer die Spinne wirklich ist, erzählt Imre. Irgendwann. Bis dahin sage ich: acht Augen und kein einziger Freund. Kein Wunder.", "Who the Spider really is, Imre will tell. Someday. Until then I'll say: eight eyes and not a single friend. No wonder."],
      s: ["Noch ein Faden. Wie hübsch. Er ist rot.", "One more thread. How pretty. It's red."],
      l: ["Das Netz … ist nur ein Muster … es kommt … wieder …", "The web… is only a pattern… it comes… back…"]
    }
  };

  /* ======================= TEXTE: BARRADINS CHRONIK ======================= */
  /* boss: Seite kommt mit dem ersten Sieg über diesen Boss; frei: von Anfang an; ende: mit dem ersten Ende */
  const SEITEN = [
    { id: "anfang", frei: true, t: ["Ein Brief, ein Hafen, ein Zwerg", "A Letter, a Harbour, a Dwarf"],
      x: ["Jede gute Geschichte beginnt mit einem Brief. Unsere mit dem von Gundren, einem Zwerg mit großen Plänen und noch größerem Bart. Er rief uns in den Hafen von Neverwinter: mich, Friedrich samt Rex, Echo – und Ezekiel. Die Vorstellungsrunde verlief holprig. Ich stellte mich mit einem Lied vor, Ezekiel mit seinem Namen. Nur mit dem Namen.<br><br>Auf dem Weg nach Phandalin sprangen Goblins aus dem Gebüsch, und einige unserer Angriffe gingen mit großer Überzeugung ins Leere. Meine eingeschlossen. Aber so werden Freunde gemacht: Man verfehlt gemeinsam.",
        "Every good story begins with a letter. Ours began with one from Gundren, a dwarf with big plans and an even bigger beard. He called us to the harbour of Neverwinter: me, Friedrich with Rex, Echo – and Ezekiel. The introductions were bumpy. I introduced myself with a song, Ezekiel with his name. Just the name.<br><br>On the road to Phandalin goblins leapt from the bushes, and several of our attacks missed with tremendous conviction. Mine included. But that's how friends are made: you miss together."] },
    { id: "glasstab", boss: "glasstab", t: ["Die Roten Roben", "The Red Robes"],
      x: ["Phandalin zahlte Schutzgeld an eine Bande in roten Roben. Rex fand beim Kaninchenjagen den Geheimgang in ihr Versteck – ich bestehe darauf, dass das zum Plan gehörte. Wir zogen selbst rote Roben an und spazierten hinein, als gehörten wir dazu.<br><br>Ihr Anführer hieß Glasstab, ein Magier mit einer Schwäche für Phiolen. Er floh, Friedrichs Pfeil war schneller. Seine letzten Worte: die Spinne. Ich habe sie mir notiert. Seitdem sehe ich in jeder Ecke Netze.",
        "Phandalin paid protection money to a gang in red robes. While chasing rabbits, Rex found the secret passage into their hideout – I insist that was part of the plan. We put on red robes ourselves and strolled in as if we belonged.<br><br>Their leader was called Glasstaff, a wizard with a weakness for vials. He fled; Friedrich's arrow was faster. His last words: the Spider. I wrote them down. Ever since, I see webs in every corner."] },
    { id: "bugbear", boss: "bugbear", t: ["Ein Wachturm und ein Zwilling", "A Watchtower and a Twin"],
      x: ["In einer sternklaren Nacht stürmten wir einen Wachturm. Oben ein Bugbear von der Größe eines Kleiderschranks, daneben Nezna, eine Drow mit Krummsäbel und schlechter Laune. Ezekiels Dolche fällten den Bugbear. Nezna verwandelte sich in eine Fledermaus und flatterte davon – eine Begabung, die ich künstlerisch respektiere.<br><br>Im Keller, verschnürt wie ein Paket: Nundro, Gundrens Zwillingsbruder. Er bedankte sich, indem er sofort nach seinem Hammer fragte. Zwerge.",
        "On a starry night we stormed a watchtower. At the top a bugbear the size of a wardrobe, beside it Nezna, a drow with a scimitar and a bad mood. Ezekiel's daggers felled the bugbear. Nezna turned into a bat and fluttered off – a talent I respect artistically.<br><br>In the cellar, trussed up like a parcel: Nundro, Gundren's twin brother. He thanked us by immediately asking for his hammer. Dwarves."] },
    { id: "schmiede", boss: "schmiedewaechter", t: ["Die Schmiede, die sang", "The Forge That Sang"],
      x: ["Durch eine alte Mine, vorbei an Skeletten und Fledermausbiestern, bis zu Nezna. Diesmal traf sie Ezekiels Dolch, und es gab keine Fledermaus mehr, nur Stille.<br><br>Dahinter lag die magische Schmiede, voller Runen, die leise summten wie ein Chor, der den Text vergessen hat. Ich habe mitgesummt. Seitdem gehört sie uns. Nundro poliert den Amboss jeden Abend und behauptet, das in seinen Augen sei nur Staub.",
        "Through an old mine, past skeletons and bat-beasts, to Nezna. This time Ezekiel's dagger found her, and there was no bat, only silence.<br><br>Beyond lay the magic forge, full of runes humming softly like a choir that forgot the lyrics. I hummed along. Since then it's ours. Nundro polishes the anvil every evening and claims what's in his eyes is just dust."] },
    { id: "venomfang", boss: "venomfang", t: ["Ein Drache in Donnerbaum", "A Dragon in Thundertree"],
      x: ["Die Allianz der Lords nahm uns auf: eine Nacht im weichen Bett, ein langes Gespräch, und schon waren wir Mitglieder. Mir gefällt, wie das klingt. Erster Auftrag: das verlassene Dorf Donnerbaum.<br><br>Oben auf dem Turm wartete ein grüner Drache namens Venomfang. Ich band ihn mit einem hypnotischen Bann, Ezekiel schoss, der Drache fiel. Ezekiel erzählt die Geschichte anders. Ezekiel erzählt die Geschichte überhaupt nicht. Deshalb schreibe ich sie auf.",
        "The Lords' Alliance took us in: a night in a soft bed, a long conversation, and we were members. I like the sound of that. First assignment: the abandoned village of Thundertree.<br><br>At the top of the tower waited a green dragon called Venomfang. I held him with a hypnotic spell, Ezekiel shot, the dragon fell. Ezekiel tells the story differently. Ezekiel doesn't tell the story at all. That's why I write it down."] },
    { id: "ilvara", boss: "ilvaraW", t: ["Suppe für Wanderer", "Soup for Travellers"],
      x: ["Im letzten Haus von Donnerbaum empfing uns eine freundliche Druidin, ganz in Grün, mit Fuchs und köchelndem Topf. Ilvara. Sie bat uns herein. Kaum saßen wir, lag ein süßlicher Dampf in der Luft. Friedrich zog die Nase kraus, Echo rief „Gift!“ – und ich hatte den Löffel schon in der Hand.<br><br>Als wir aufwachten, lagen wir in Ketten, tief unter der Erde. Die Druidin war eine Drow. Die Suppe war, im Nachhinein betrachtet, sehr gut.",
        "In the last house of Thundertree a kind druid welcomed us, all in green, with a fox and a simmering pot. Ilvara. She invited us in. We'd barely sat down when a sweet vapour filled the air. Friedrich wrinkled his nose, Echo shouted 'Poison!' – and I already had the spoon in my hand.<br><br>When we woke, we were in chains, deep underground. The druid was a drow. The soup, in hindsight, was very good."] },
    { id: "kerker", boss: "chasme", t: ["Aufgewacht hinter Gittern", "Waking Up Behind Bars"],
      x: ["Ein Kerker im Unterreich. Echo verwandelte sich in eine Ratte, nagte unsere Fesseln durch und holte sogar unsere Ausrüstung zurück. Einfach genial, und das sage ich nicht oft über Ratten. Ich beleidigte die Wachen so kunstvoll, dass sie in unseren Hinterhalt liefen.<br><br>Dann kam eine Chasme, ein Dämon wie eine Fliege mit Ambitionen. Ein Stich, und Friedrich fiel um, bis Ezekiel ihr den Dolch ins Auge rammte. In welches, fragt man bei einer Chasme besser nicht.",
        "A dungeon in the Underdark. Echo turned into a rat, gnawed through our bonds and even fetched our gear. Simply brilliant, and I don't often say that about rats. I insulted the guards so artfully that they ran into our ambush.<br><br>Then came a chasme, a demon like a fly with ambitions. One sting and Friedrich went down, until Ezekiel rammed his dagger into its eye. Which eye – with a chasme, you'd rather not ask."] },
    { id: "ausbruch", boss: "vrock", t: ["Ausbruch mit Dämonen", "Breakout with Demons"],
      x: ["Über dem Gefängnis kreiste ein Vrock, ein Geier aus dem Abyss, der nach Blut und nassen Federn roch. Echo holte ihn mit einem Blitz vom Himmel. Ich applaudierte. Der Vrock nicht.<br><br>Im Durcheinander sprang Ilvara in den Fluss – ein Platschen, und weg war sie. Wir rannten in die Dunkelheit, ohne Karte, ohne Plan, aber zusammen. Wie auf Klassenfahrt, nur mit mehr Dämonen.",
        "Above the prison circled a vrock, a vulture from the Abyss that smelled of blood and wet feathers. Echo brought it down with a bolt of lightning. I applauded. The vrock didn't.<br><br>In the chaos Ilvara leapt into the river – a splash, and she was gone. We ran into the dark, no map, no plan, but together. Like a school trip, only with more demons."] },
    { id: "dawnbringer", boss: "wraith", t: ["Dawnbringer", "Dawnbringer"],
      x: ["Wir balancierten über Spinnennetze und Schluchten; nur Friedrichs Hand bewahrte mich vor dem Fall. In einem Kokon steckte Fagas, ein Gnom auf der Suche nach dem Grab der Magierin Khaem. Wir fanden es. Leider fand uns auch der Wraith, der es bewachte, und Fagas überlebte das nicht.<br><br>In einem Steinsarg lag ein Schwert. Ezekiel nahm es, und mitten im Unterreich ging die Sonne auf. Dawnbringer. Ich habe noch nie einen so wütenden Sonnenaufgang gesehen.",
        "We balanced over spider webs and chasms; only Friedrich's hand kept me from falling. In a cocoon hung Fagas, a gnome searching for the tomb of the mage Khaem. We found it. Sadly, the wraith guarding it found us too, and Fagas didn't survive.<br><br>In a stone coffin lay a sword. Ezekiel took it, and in the middle of the Underdark the sun rose. Dawnbringer. I have never seen such an angry sunrise."] },
    { id: "fischstadt", boss: "erzpriesterin", t: ["Fischstadt", "Fish Town"],
      x: ["Ploopploopeen, Erzpriester der Kuo-Toa, schmuggelte uns in seine Stadt am See. Sloobludop. Riecht, wie es klingt. Dort beteten nicht alle zum selben Gott: Eine falsche Erzpriesterin rief nach Demogorgon, und der See hörte zu.<br><br>Im Chaos befreiten wir einen Zwerg namens Kardal. Ich hatte Ploopploopeen ein Lied versprochen. Ich habe Wort gehalten. Es wurde nur kein fröhliches.",
        "Ploopploopeen, archpriest of the kuo-toa, smuggled us into his town on the lake. Sloobludop. It smells the way it sounds. Not everyone there prayed to the same god: a false archpriestess called out to Demogorgon, and the lake listened.<br><br>In the chaos we freed a dwarf named Kardal. I had promised Ploopploopeen a song. I kept my word. It just wasn't a cheerful one."] },
    { id: "demogorgon", boss: "demogorgon", t: ["Ein Gott steigt aus dem See", "A God Rises from the Lake"],
      x: ["Und dann begann der See zu kochen. Zwei Pavianköpfe, Tentakel statt Arme, größer als jeder Tempel: Demogorgon, Fürst der Dämonen. Friedrich schoss. Wirkung: keine. Friedrich sagt, er habe ihn trotzdem geboxt. Ich war dabei. Er hat ihn nicht geboxt.<br><br>Wir flohen im Boot, während Ploopploopeens Tempel versank. In der Feste, so heißt es, hat Ezekiel ihn später zurück in die Tiefe geschickt. Auf Nachfrage: „Nass.“",
        "And then the lake began to boil. Two baboon heads, tentacles for arms, bigger than any temple: Demogorgon, Prince of Demons. Friedrich shot. Effect: none. Friedrich says he punched him anyway. I was there. He did not punch him.<br><br>We fled by boat while Ploopploopeen's temple sank. In the keep, they say, Ezekiel later sent him back into the deep. When asked: 'Wet.'"] },
    { id: "gracklstugh", boss: "riese", t: ["Stadt aus Ruß", "City of Soot"],
      x: ["Am Ende des Sees: Gracklstugh, eine Festung im Fels, die nach Ruß und Schwefel riecht. Kardal entpuppte sich als Sohn von König Horga – das erklärte, warum die Wachen plötzlich sehr höflich wurden.<br><br>Auf dem Markt raste ein Riese, Stimmen im Kopf, bis Friedrichs frisch gekaufter Schlaftrunk ihn stillstellte. Steinsprecher Hgraam sprach in Rätseln: Etwas Unersättliches regt sich. Der Stein schreit. Ich habe zurückgefragt, ob der Stein auch Wünsche annimmt. Er nicht.",
        "At the end of the lake: Gracklstugh, a fortress in the rock that smells of soot and sulphur. Kardal turned out to be King Horga's son – which explained why the guards suddenly became very polite.<br><br>In the market a giant raged, voices in his head, until Friedrich's freshly bought sleeping draught put him down. Stonespeaker Hgraam spoke in riddles: something insatiable stirs. The stone screams. I asked whether the stone takes requests. He didn't."] },
    { id: "drache", boss: "themberchaud", t: ["Ein Lied für einen Drachen", "A Song for a Dragon"],
      x: ["Themberchaud, Meister der Flammen, lag auf einem Goldberg, so hoch wie ein Haus. Ich sang. Natürliche Zwanzig. Er fraß uns nicht, und das ist, ehrlich gesagt, die beste Kritik, die ich je bekommen habe.<br><br>Stattdessen gab er uns einen Auftrag: Jemand hat ihm ein Ei gestohlen. Ein Drachenei. Verdächtig: ein gewisser Drokey von den Grauen Geistern. In der Feste hat Ezekiel mit dem Drachen anders verhandelt. Eine Münze hat er mitgebracht. Für die Gruppenkasse.",
        "Themberchaud, Master of Flames, lay on a mountain of gold as high as a house. I sang. Natural twenty. He didn't eat us, which, honestly, is the best review I've ever had.<br><br>Instead he gave us a job: someone stole an egg from him. A dragon egg. Suspect: a certain Drokey of the Grey Ghosts. In the keep, Ezekiel negotiated with the dragon differently. He brought back one coin. For the group fund."] },
    { id: "buppido", boss: "buppido", t: ["Buppido und die Toten", "Buppido and the Dead"],
      x: ["Wir suchten die Grauen Geister und fanden einen Tunnel mit leuchtendem Erz. Dahinter Berge von Leichen und einen kleinen, kichernden Kerl namens Buppido, der uns unbedingt seinen Altar zeigen wollte. Ich lähmte ihn, Echo ließ unter der Erde ein Gewitter los, Friedrich und Rex erledigten den Rest.<br><br>Auf dem Altar lag ein Arm mit einem Ring, und ein Geist bat, ihn heim nach Blingdenstone zu bringen. Wir nahmen den ganzen Arm mit. Echo sieht den Ring sehr oft an.",
        "We were looking for the Grey Ghosts and found a tunnel of glowing ore. Beyond it, mountains of corpses and a small, giggling fellow named Buppido who absolutely wanted to show us his altar. I paralysed him, Echo unleashed a thunderstorm underground, Friedrich and Rex did the rest.<br><br>On the altar lay an arm with a ring, and a ghost asked us to bring it home to Blingdenstone. We took the whole arm. Echo looks at that ring very often."] },
    { id: "spinne", boss: "weberin", t: ["Wer ist die Spinne?", "Who Is the Spider?"],
      x: ["Glasstab sprach von ihr. Ilvara drohte mit ihr. In der Feste nennen sie sie die Weberin, und jeder Besiegte wird zu einem ihrer Fäden. Ezekiel hat sie alle durchtrennt, einen nach dem anderen, und am Ende auch sie.<br><br>Ob sie die Spinne ist, nach der wir im Unterreich fragen? Ich habe eine Theorie. Ich habe sogar drei. Aber wer die Spinne wirklich ist, das erzählt Imre. Irgendwann. Bis dahin halte ich die Feder bereit.",
        "Glasstaff spoke of her. Ilvara threatened us with her. In the keep they call her the Weaver, and every defeated soul becomes one of her threads. Ezekiel cut them all, one after another, and in the end her as well.<br><br>Is she the Spider we keep asking about in the Underdark? I have a theory. I even have three. But who the Spider really is, Imre will tell. Someday. Until then I keep my quill ready."] },
    { id: "ende", ende: true, t: ["Vorerst: Ende", "For Now: The End"],
      x: ["Hier sollte ein großes Ende stehen, mit Fanfaren. Aber die Wahrheit ist: Unsere Geschichte ist noch nicht fertig. Irgendwo im Unterreich wartet ein gestohlenes Drachenei, ein Arm will nach Blingdenstone, und wir sind, wie immer, leider mit dabei.<br><br>Ezekiel hat die Feste bezwungen. Am Feuer habe ich ihn gefragt, wie sich das anfühlt. Er hat lange nachgedacht.<br>„Gut.“<br><br>Für seine Verhältnisse ist das praktisch eine Ballade.",
        "This is where a grand ending should go, with fanfares. But the truth is: our story isn't finished. Somewhere in the Underdark a stolen dragon egg is waiting, an arm wants to go home to Blingdenstone, and we are, as always, unfortunately involved.<br><br>Ezekiel has conquered the keep. By the fire I asked him how that feels. He thought for a long time.<br>'Good.'<br><br>By his standards, that's practically a ballad."] }
  ];
  const SEITE = {}; for (const s of SEITEN) SEITE[s.id] = s;
  const BOSS2SEITE = {}; for (const s of SEITEN) if (s.boss) BOSS2SEITE[s.boss] = s.id;
  const ROEM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI"];

  /* ======================= SPEICHER ======================= */
  const obj = o => !!o && typeof o === "object" && !Array.isArray(o);
  const runs = () => ((Z.meta && Z.meta.runs) | 0);
  let nachgeschrieben = 0; /* alte Spielstände: Seiten, die beim Anlegen nachgetragen wurden (einmal melden) */
  function W() {
    const m = Z.meta; if (!m) return null;
    let s = m.w67, neu = false;
    if (!obj(s)) { s = m.w67 = { v: 1, bi: {}, bd: {}, ch: {}, neu: {}, abspann: 0, nach: 0 }; neu = true; }
    for (const k of ["bi", "bd", "ch", "neu"]) if (!obj(s[k])) s[k] = {};
    if (!Number.isFinite(s.v)) s.v = 1;
    if (!Number.isFinite(s.abspann)) s.abspann = 0;
    if (neu) {
      s.ch.anfang = runs(); s.neu.anfang = 1;
      /* alter Spielstand: schon besiegte Bosse und erreichte Enden tragen ihre Seiten gleich nach */
      const B = obj(m.bosses) ? m.bosses : {};
      for (const id in BOSS2SEITE) if (B[id] && (B[id].won | 0) > 0) { s.ch[BOSS2SEITE[id]] = runs(); s.neu[BOSS2SEITE[id]] = 1; nachgeschrieben++; }
      if (obj(m.endings) && Object.keys(m.endings).some(k => m.endings[k])) { s.ch.ende = runs(); s.neu.ende = 1; nachgeschrieben++; }
      if (!nachgeschrieben) s.nach = 1;
    }
    return s;
  }
  const save = () => { try { Z.saveMeta && Z.saveMeta(); } catch (_) {} };

  /* ======================= ONLINE ======================= */
  const OS = () => (Z.online && Z.online.S) || null;
  const online = () => { const s = OS(); return !!(s && s.role && (s.playing || s.link)); };
  const gast = () => { const s = OS(); return !!(s && s.role === "guest"); };

  /* ======================= CHRONIK FREISCHALTEN ======================= */
  const anzahl = () => { const s = W(); return s ? SEITEN.filter(p => s.ch[p.id] != null).length : 0; };
  const ungelesen = () => { const s = W(); return s ? SEITEN.filter(p => s.ch[p.id] != null && s.neu[p.id]).length : 0; };
  function freischalten(id, still) {
    if (gast() || !SEITE[id]) return false;
    const s = W(); if (!s || s.ch[id] != null) return false;
    s.ch[id] = runs(); s.neu[id] = 1; save();
    if (!still) notify("📜 <b>" + L(["Neue Seite in Barradins Chronik", "New page in Barradin's Chronicle"]) + "</b> · " + L(["„", "'"]) + esc(L(SEITE[id].t)) + L(["“", "'"]) + "<br><small>" +
      L(["Im Lager lesen: Gedenkstein oder Barradins Fundbuch", "Read it at camp: memorial stone or Barradin's ledger"]) + " · " + anzahl() + "/" + SEITEN.length + "</small>", 6500, "w67seite" + id);
    return true;
  }
  function notify(html, ms, key) {
    const u = ui();
    if (u.notify) { try { return u.notify(html, { prio: 2, art: "gold", dauer: ms, key }); } catch (_) {} }
    if (Z.toast) Z.toast(html, ms);
  }

  /* ======================= SZENE: ANZEIGE ======================= */
  let el = null;
  function bauen() {
    if (el) return el;
    el = document.createElement("div"); el.id = "w67szene"; el.hidden = true; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    el.innerHTML = '<i class="w67-balken o"></i><i class="w67-balken u"></i><div class="w67-zeile"><b></b><span></span></div><small class="w67-weiter"></small>';
    document.body.appendChild(el);
    return el;
  }
  function zeigen(balken) { const e = bauen(); e.hidden = false; e.classList.toggle("balken", !!balken); void e.offsetWidth; e.classList.add("an"); }
  function verbergen() { if (!el) return; el.classList.remove("an", "balken"); const e = el; setTimeout(() => { if (!e.classList.contains("an")) e.hidden = true; }, 450); }
  function zeile(wer, txt, art) {
    const e = bauen(), z = e.querySelector(".w67-zeile");
    z.className = "w67-zeile " + (art || ""); z.querySelector("b").textContent = wer || ""; z.querySelector("span").textContent = txt || "";
    z.classList.remove("neu"); void z.offsetWidth; z.classList.add("neu");
  }
  const tasteText = () => L(inp && inp.device === "touch" ? ["Tippen: weiter", "Tap: continue"] : inp && inp.device === "pad" ? ["Beliebige Taste: weiter", "Any button: continue"] : ["Beliebige Taste: weiter", "Any key: continue"]);

  /* ======================= SZENE 1: ERSTE BEGEGNUNG ======================= */
  let sz = null; /* { e, id, lv, schritte:[{wer,txt,art,ziel,dauer}], i, t, warte, lock0, kurz } */
  const bossName = (id, e) => { const d = (e && e.def) || (Z.BOSSDEF || {})[id]; return d && d.n ? L(d.n) : id; };
  function szeneErlaubt() {
    if (cineOff() || online() || !Z.cam) return false;
    const m = S().bossAuftritt; if (m === "aus") return false;
    if (Z.run && (Z.run.rausch || Z.run.w21rausch)) return false;
    if (Z.bossrausch && Z.bossrausch.aktiv && Z.bossrausch.aktiv()) return false;
    return true;
  }
  function kampfNah(e) {
    const P = Z.player; if (!P) return true;
    for (const x of Z.enemies || []) {
      if (!x || x.dead || x === e || x === e.partner || x.master === e || x.dummy || !x.aware) continue;
      if (Math.abs(x.x - P.x) < 260 && Math.abs(x.y - P.y) < 160) return true;
    }
    return !!(P.hurtT > 0 && P.hurtT > 0.2);
  }
  function bossIntro(e) {
    if (!e || !e.id || !BOSS[e.id] || sz) return;
    const s = W(); if (!s || s.bi[e.id] || gast()) return;
    if (!szeneErlaubt()) return;
    if (kampfNah(e)) return; /* andere Gegner wach in der Nähe: nicht eingreifen, beim nächsten Mal */
    const d = BOSS[e.id], kurz = S().bossAuftritt === "kurz";
    const wer = d.wer ? (typeof d.wer === "string" ? d.wer : L(d.wer)) : bossName(e.id, e);
    const P = Z.player;
    const schritte = [
      { wer, txt: L(d.b), art: "boss", ziel: "boss", dauer: 1.3 + L(d.b).length * 0.04 },
      { wer: "Ezekiel", txt: L(d.z), art: "zek", ziel: "zek", dauer: 1.35 }
    ];
    if (!kurz) schritte.push({ wer: L(["Barradin · später am Feuer", "Barradin · later, by the fire"]), txt: L(d.r), art: "bar", ziel: "mitte", dauer: 1.8 + L(d.r).length * 0.037 });
    s.bi[e.id] = 1; save();
    sz = { e, id: e.id, lv: Z.level, schritte, i: -1, t: 0, warte: 0.25, lock0: Z.cam.lock, P, alter: 0 };
  }
  function zielSetzen(z) {
    if (!sz || !Z.cam) return;
    const e = sz.e, P = Z.player; if (!e || !P) return;
    const bx = e.x + e.w / 2, by = e.y + e.h * 0.45, px = P.x + P.w / 2, py = P.y + P.h / 2;
    const p = z === "boss" ? [bx, by] : z === "zek" ? [px, py - 6] : [(bx + px) / 2, (by + py) / 2];
    Z.cam.lock = { x: p[0], y: p[1], k: 0.06, w67: 1 };
  }
  function szeneWeiter() {
    if (!sz) return;
    sz.i++;
    if (sz.i >= sz.schritte.length) return szeneEnde();
    const st = sz.schritte[sz.i]; sz.t = 0;
    if (sz.i === 0) { try { Z.w30boss.titelAus(); } catch (_) {} zeigen(true); const w = bauen().querySelector(".w67-weiter"); if (w) w.textContent = tasteText(); }
    zeile(st.wer, st.txt, st.art); zielSetzen(st.ziel);
    snd(st.art === "boss" ? "shadow" : st.art === "zek" ? "ui" : "scroll", { vol: st.art === "boss" ? 0.3 : 0.25, rate: st.art === "zek" ? 0.7 : 1 });
  }
  function szeneEnde() {
    if (!sz) return;
    const k = sz;
    sz = null;
    if (Z.cam && Z.cam.lock && Z.cam.lock.w67) Z.cam.lock = k.lock0 && !k.lock0.w67 ? k.lock0 : null;
    verbergen();
  }
  /* Takt (ui.frame): wartet das Namensband/den Auftritt ab, hält dann die Welt an und schaltet die Zeilen weiter */
  let skipReq = false, padPrev = [];
  function szeneTakt(dt) {
    if (!sz) return false;
    const e = sz.e, P = Z.player;
    if (Z.level !== sz.lv || !e || e.dead || e.hp <= 0 || Z.bossDefeated || !P || P.dead) { szeneEnde(); return false; }
    if (ui().modalOpen) return true;
    sz.alter += dt;
    /* Auftritt aus uebergang.js zuerst zu Ende laufen lassen (dort steht die Welt ohnehin) */
    if (sz.i < 0) {
      const w = Z.w30boss && Z.w30boss.state ? Z.w30boss.state() : null;
      if (((w && w.scene && w.scene.block) || (e.dg && e.intro > 0.3)) && sz.alter < 9) { skipReq = false; return false; } /* Demogorgon: erst ganz auftauchen lassen – sonst redet ein leerer See */
      sz.warte -= dt; if (sz.warte > 0) return true;
      szeneWeiter(); return true;
    }
    sz.t += dt;
    if (sz.t >= sz.schritte[sz.i].dauer) szeneWeiter();
    return !!sz;
  }
  function eingabeGedrueckt() {
    let any = skipReq; skipReq = false;
    if (inp && inp.pressed) for (const k in inp.pressed) if (inp.pressed[k] && k !== "left" && k !== "right" && k !== "up" && k !== "down") any = true;
    const pad = inp && inp.lastPad;
    if (pad && pad.buttons) { const now = pad.buttons.map(b => !!b && (b.pressed || b.value > 0.45)); if (now.some((v, i) => v && !padPrev[i])) any = true; padPrev = now; }
    return any;
  }
  addEventListener("keydown", ev => { if (!ev.repeat && sz && sz.i >= 0 && !(ui().modalOpen)) skipReq = true; }, true);
  addEventListener("pointerdown", ev => { if (sz && sz.i >= 0 && !(ui().modalOpen) && ev.target && (ev.target.id === "cv" || ev.target.id === "w67szene" || (ev.target.closest && (ev.target.closest("#touch") || ev.target.closest("#w67szene"))))) skipReq = true; }, true);
  let frameTief = 0; /* hüllt ein anderes Modul ui.frame später neu ein, liegt eine zweite Hülle außen: nur die äußere arbeitet */
  function frameHuelle(f0) {
    const h = function (dt) {
      if (frameTief > 0) return f0.apply(this, arguments);
      frameTief++;
      try {
        if (sz && Z.level) {
          const halten = szeneTakt(+dt || 0);
          if (halten && sz && sz.i >= 0 && !ui().modalOpen) {
            const any = eingabeGedrueckt();
            if (sz.t > 0.25 || sz.i > 0) { if (any) szeneEnde(); }
            if (sz) {
              if (inp && inp.pressed) for (const k in inp.pressed) inp.pressed[k] = false;
              if (inp && inp.released) for (const k in inp.released) inp.released[k] = false;
              if (Z.fx) Z.fx.hitstop = Math.max(Z.fx.hitstop || 0, 0.05);
              Z.interactTarget = null;
            }
          } else if (sz && sz.i < 0) { const pad = inp && inp.lastPad; if (pad && pad.buttons) padPrev = pad.buttons.map(b => !!b && (b.pressed || b.value > 0.45)); }
        }
        nachTakt(+dt || 0);
      } catch (err) { console.error("W67 Erzaehlung", err); sz = null; }
      try { return f0.apply(this, arguments); } finally { frameTief--; }
    };
    h._w67 = true;
    return h;
  }
  function frameAnbringen() { const u = Z.ui; if (u && typeof u.frame === "function" && !u.frame._w67) u.frame = frameHuelle(u.frame); }

  /* ======================= SZENE 2: NACH DEM ERSTEN SIEG ======================= */
  let nach = null; /* { zeilen:[{wer,txt,art,dauer}], i, t, warte, lv, final } */
  function bossDown(b) {
    if (!b || !b.id || gast()) return;
    const s = W(); if (!s) return;
    const sid = BOSS2SEITE[b.id];
    const erst = !s.bd[b.id];
    if (erst) { s.bd[b.id] = 1; save(); }
    const final = !!(Z.level && Z.ARENAS && Z.ARENAS[Z.level.arena] && Z.ARENAS[Z.level.arena].final);
    if (sid && s.ch[sid] == null) setTimeout(() => freischalten(sid), final ? 200 : 7600);
    const d = BOSS[b.id];
    if (!erst || !d || cineOff() || online() || (Z.run && (Z.run.rausch || Z.run.w21rausch))) return;
    const zeilen = [{ wer: bossName(b.id, b), txt: L(d.l), art: "boss", dauer: 1.6 + L(d.l).length * 0.045 }];
    if (d.m && !final) zeilen.push({ wer: L(["Barradin · später am Feuer", "Barradin · later, by the fire"]), txt: L(d.m), art: "bar", dauer: 2.4 + L(d.m).length * 0.042 });
    nach = { zeilen, i: -1, t: 0, warte: final ? 0.9 : 2.4, lv: Z.level, final };
  }
  function nachTakt(dt) {
    if (!nach) return;
    if (Z.level !== nach.lv || (Z.player && Z.player.dead)) { nach = null; verbergen(); return; }
    if (ui().modalOpen) { if (nach.final || nach.i >= 0) { nach = null; verbergen(); } return; }
    if (sz) return;
    if (nach.i < 0) { nach.warte -= dt; if (nach.warte > 0) return; }
    else { nach.t += dt; if (nach.t < nach.zeilen[nach.i].dauer) return; }
    nach.i++; nach.t = 0;
    if (nach.i >= nach.zeilen.length) { nach = null; verbergen(); return; }
    const z = nach.zeilen[nach.i];
    if (nach.i === 0) { zeigen(false); const w = bauen().querySelector(".w67-weiter"); if (w) w.textContent = ""; }
    zeile(z.wer, z.txt, z.art);
  }
  addEventListener("keydown", ev => { if (!ev.repeat && nach && nach.i >= 0 && nach.t > 0.6 && ev.key === "Escape") { nach = null; verbergen(); } }, true);

  /* ======================= CHRONIK LESEN ======================= */
  let blatt = 0;
  function chronikHTML(i) {
    const s = W() || { ch: {}, neu: {} };
    blatt = Math.max(0, Math.min(SEITEN.length - 1, i | 0));
    const p = SEITEN[blatt], offen = s.ch[p.id] != null;
    if (offen && s.neu[p.id] && !gast()) { delete s.neu[p.id]; save(); } /* gelesen */
    let h = '<h2>' + esc(L(["Barradins Chronik", "Barradin's Chronicle"])) + ' <span class="bank">' + anzahl() + " / " + SEITEN.length + "</span></h2>";
    h += '<div class="w67-buch"><nav class="w67-liste">';
    SEITEN.forEach((q, j) => {
      const o = s.ch[q.id] != null;
      h += '<button data-act="w67blatt" data-arg="' + j + '" class="' + (j === blatt ? "an" : "") + (o ? "" : " zu") + '">' + ROEM[j] + " · " + (o ? esc(L(q.t)) : "???") + (o && s.neu[q.id] ? ' <i class="w67-neu">✦</i>' : "") + "</button>";
    });
    h += '</nav><article class="w67-seite">';
    if (offen) {
      h += '<p class="w67-kap">' + L(["Kapitel ", "Chapter "]) + ROEM[blatt] + '</p><h3>' + esc(L(p.t)) + '</h3><p class="w67-text">' + L(p.x) + '</p><p class="w67-sig">– Barradin</p>';
    } else {
      const wie = p.boss ? L(["Diese Seite schreibt Barradin nach Ezekiels erstem Sieg gegen: ", "Barradin writes this page after Ezekiel's first victory over: "]) + "<b>" + esc(bossName(p.boss)) + "</b>" : p.ende ? L(["Diese Seite schreibt Barradin nach dem ersten Ende.", "Barradin writes this page after the first ending."]) : "";
      h += '<p class="w67-kap">' + L(["Kapitel ", "Chapter "]) + ROEM[blatt] + '</p><h3>???</h3><p class="w67-text zu">' + wie + "</p>";
    }
    h += "</article></div>";
    h += '<div class="knoepfe"><button data-act="w67blatt" data-arg="' + Math.max(0, blatt - 1) + '"' + (blatt === 0 ? " disabled" : "") + ">‹ " + esc(L(["Zurück", "Previous"])) + "</button>" +
      '<button data-act="w67blatt" data-arg="' + Math.min(SEITEN.length - 1, blatt + 1) + '"' + (blatt === SEITEN.length - 1 ? " disabled" : "") + ">" + esc(L(["Weiter", "Next"])) + " ›</button>" +
      '<button data-act="close" autofocus>' + esc(L(["Schließen", "Close"])) + "</button></div>";
    return h;
  }
  function chronikOeffnen(i) {
    const u = ui(); if (!u.open) return;
    const s = W();
    if (i == null && s) { const n = SEITEN.findIndex(p => s.ch[p.id] != null && s.neu[p.id]); i = n >= 0 ? n : 0; }
    u.open(chronikHTML(i), { cls: "breit w67-chronik" });
    snd("scroll", { vol: 0.4 });
  }
  function chronikKnopf(box) {
    if (!box || box.querySelector("[data-act='w67chronik']")) return;
    const kn = box.querySelector(".knoepfe"); if (!kn) return;
    const n = ungelesen(), b = document.createElement("button");
    b.dataset.act = "w67chronik";
    b.innerHTML = "📜 " + esc(L(["Barradins Chronik", "Barradin's Chronicle"])) + " <small>" + anzahl() + "/" + SEITEN.length + "</small>" + (n ? ' <i class="w67-neu">✦ ' + n + "</i>" : "");
    kn.insertBefore(b, kn.firstChild);
  }

  /* ======================= ABSPANN ======================= */
  let abspannOffen = null, abspannWartet = null, abspannZu = 0; /* abspannWartet: Ende-Schlüssel, für den nach „Zum Lager“ der Abspann läuft */
  function namenBewohner() {
    try { const R = (Z.lager && Z.lager.RES) || {}; return Object.keys(R).map(k => R[k] && R[k].n).filter(n => typeof n === "string" && n && !/\s/.test(n) && ["Barradin", "Friedrich", "Echo", "Ezekiel", "Nundro", "Rex"].indexOf(n) < 0); } catch (_) { return []; }
  }
  function abspannHTML(lang) {
    const blk = (t, zeilen) => '<section><h4>' + esc(L(t)) + "</h4>" + zeilen.map(z => "<p>" + z + "</p>").join("") + "</section>";
    let h = '<div class="w67-titel"><b>Glut und Asche</b><small>' + esc(L(["Ezekiel – The Destroyer · ein Spiel aus Imres Tales", "Ezekiel – The Destroyer · a game from Imres Tales"])) + "</small></div>";
    h += blk(["Spielleiter", "Dungeon Master"], ["<b>Imre</b>"]);
    h += blk(["Die Helden", "The Heroes"], ["<b>Ezekiel</b> · the Destroyer", "<b>Barradin</b> · " + esc(L(["Barde und Chronist", "bard and chronicler"])), "<b>Friedrich</b> · " + esc(L(["Waldläufer, mit Rex", "ranger, with Rex"])), "<b>Echo</b> · " + esc(L(["Druide", "druid"]))]);
    if (lang) {
      const bew = namenBewohner();
      h += blk(["Im Lager", "At Camp"], ["<b>Nundro</b> · " + esc(L(["Schmied", "smith"]))].concat(bew.length ? [esc(bew.join(" · "))] : []));
      h += blk(["Gegenspieler", "Adversaries"], [esc(["glasstab", "bugbear", "ilvaraW", "buppido", "demogorgon", "themberchaud", "venomfang", "weberin"].map(id => bossName(id)).join(" · ")), esc(L(["und Nezna, die immer entkommt", "and Nezna, who always gets away"]))]);
      h += blk(["Musik und Klänge", "Music and Sound"], [
        esc(L(["Die Musik spielt das Spiel selbst, Takt für Takt.", "The game plays its own music, bar by bar."])),
        esc(L(["Instrumente: VSCO 2 Community Edition (Versilian Studios, CC0), Orgel von Simon Dalzell (Ivy Audio), Fluid-R3-Klangsatz von Frank Wen, aufbereitet von Benjamin Gleitzman (CC BY 3.0).", "Instruments: VSCO 2 Community Edition (Versilian Studios, CC0), organ by Simon Dalzell (Ivy Audio), Fluid R3 sound set by Frank Wen, prepared by Benjamin Gleitzman (CC BY 3.0)."])),
        esc(L(["Geräusche und Kulissen: Kenney und OpenGameArt (CC0), Aufnahmen von Freesound und SoundBible über Blanket, AmbientSounds, Noisekun und Moodist.", "Sounds and ambience: Kenney and OpenGameArt (CC0), recordings from Freesound and SoundBible via Blanket, AmbientSounds, Noisekun and Moodist."])),
        "<small>" + esc(L(["Alle Einzelnachweise stehen in der Lizenzdatei des Klangordners.", "Full credits are in the licence file of the sound folder."])) + "</small>"
      ]);
    }
    h += '<section class="w67-zitat"><p>' + L(["„", "\u201C"]) + esc(L(["Und wenn sie nicht gestorben sind, dann laufen sie heute noch durch die Feste. Ezekiel jedenfalls. Immer wieder.", "And if they haven't died, they're still running through the keep today. Ezekiel, at least. Again and again."])) + L(["“", "\u201D"]) + "</p><p class=\"w67-sig\">– Barradin</p></section>";
    // W95: Fassung im Abspann
    h += '<section class="w67-claude"><small>' + esc(L(["Gemacht mit Claude", "Made with Claude"]) + (Z.FASSUNG ? L([" · Fassung ", " · Version "]) + Z.FASSUNG : "")) + "</small></section>";
    return h;
  }
  function ngHinweis() {
    const sk = (Z.meta && Z.meta.skulls) | 0;
    const t = [L(["Die Geschichte geht weiter.", "The story goes on."])];
    if (sk > 0) t.push(L(["Neues Spiel+: Am Tor wartet ", "New Game+: at the gate waits "]) + (sk === 1 ? L(["der erste Schädel", "the first skull"]) : sk + L([" Schädel", " skulls"])) + L([" – die Feste wird härter, die Beute besser.", " – the keep grows harder, the loot better."]));
    else t.push(L(["Neues Spiel+: Jeder Sieg schaltet eine härtere Feste frei.", "New Game+: every victory unlocks a harder keep."]));
    if (Z.haerte) t.push(L(["Echos Altar der Härte im Lager zeigt, was dich erwartet.", "Echo's Altar of Hardness at camp shows what awaits you."]));
    return t.map(esc).join("<br>");
  }
  function abspann(fertig, opts) {
    opts = opts || {};
    if (abspannOffen) return;
    const s = W(), lang = opts.lang != null ? !!opts.lang : !(s && s.abspann > 0);
    const box = document.createElement("div"); box.id = "w67abspann"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", L(["Abspann", "Credits"])); box.tabIndex = -1;
    const dauer = lang ? 46 : 16;
    box.innerHTML = '<div class="w67-rolle" style="animation-duration:' + dauer + 's">' + abspannHTML(lang) + '</div><div class="w67-ng"><p>' + ngHinweis() + '</p></div><small class="w67-weiter">' + esc(L(["Beliebige Taste: überspringen", "Any key: skip"])) + "</small>";
    document.body.appendChild(box);
    void box.offsetWidth; box.classList.add("an");
    try { box.focus({ preventScroll: true }); } catch (_) {}
    const t0 = performance.now();
    let zu = false, timer = 0, raf = 0, prev = null;
    const schliessen = () => {
      if (zu) return; zu = true; abspannOffen = null; abspannZu = performance.now();
      clearTimeout(timer); cancelAnimationFrame(raf);
      removeEventListener("keydown", taste, true); box.removeEventListener("pointerdown", tipp);
      box.classList.remove("an"); setTimeout(() => box.remove(), 500);
      if (s && !gast()) { s.abspann = (s.abspann | 0) + 1; save(); }
      if (typeof fertig === "function") try { fertig(); } catch (e) { console.error("W67 Abspann", e); }
    };
    const bereit = () => performance.now() - t0 > 700;
    const taste = ev => { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat && bereit()) schliessen(); };
    const tipp = ev => { ev.preventDefault(); if (bereit()) schliessen(); };
    addEventListener("keydown", taste, true); box.addEventListener("pointerdown", tipp);
    const padPoll = () => {
      if (zu) return;
      try { const ps = navigator.getGamepads ? navigator.getGamepads() : []; let now = []; for (const p of ps) if (p && p.buttons) now = now.concat(p.buttons.map(b => !!b && (b.pressed || b.value > 0.45))); if (prev && bereit() && now.some((v, i) => v && !prev[i])) return schliessen(); prev = now; } catch (_) {}
      raf = requestAnimationFrame(padPoll);
    };
    raf = requestAnimationFrame(padPoll);
    timer = setTimeout(() => { if (zu) return; box.classList.add("ng"); timer = setTimeout(schliessen, 7000); }, dauer * 1000);
    abspannOffen = { box, schliessen, lang, dauer };
    snd("holy", { vol: 0.35 });
  }

  /* ---------- Niederlage gegen einen Boss: sein Gesicht, sein letztes Wort und wie knapp es war ---------- */
  function bossSiegt(o) {
    const e = Z.boss, d = e && BOSS[e.id], box = document.querySelector("#modal .mbox"); if (!e || e.dead || Z.bossDefeated || !d || !box || (o && o.abort) || box.querySelector(".w67-sieger")) return;
    const q = Math.max(1, Math.round(100 * e.hp / e.hpMax)), k = document.createElement("div"); k.className = "w67-sieger";
    k.innerHTML = '<blockquote>' + esc(L(["„" + d.s[0] + "“", "“" + d.s[1] + "”"])) + '</blockquote><div class="w67-rest"><i style="width:' + q + '%"></i></div><small>' + esc(bossName(e.id, e)) + " · " + esc(q <= 12 ? L(["nur noch " + q + " % – so knapp", "only " + q + "% left – so close"]) : L(["noch " + q + " % Leben", q + "% health left"])) + "</small>";
    let bild = null; try { bild = Z.bossGestalt.bild(e.id, 132, 132); } catch (_) {} 
    const h = box.querySelector("h2"); if (h) h.after(k); else box.prepend(k); if (bild) { bild.className = "w67-siegerbild"; (h || k).before(bild); }
    box.classList.add("w67-besiegt");
  }

  /* ======================= HÜLLEN ======================= */
  Z.fenster("deathScreen", "boss", { nach(r, h) { bossSiegt(h.a); } });
  Z.fenster("ending", "abspann", {
    vor(h) { const E = (Z.meta || {}).endings; h.erst = !(E && E[h.a]); },
    nach(r, { a: key, erst, m }) {
      const box = m.querySelector(".endfenster"); if (!box) return; /* im Bossrausch gibt es kein Ende */
      if (!gast()) freischalten("ende");
      const kn = box.querySelector(".knoepfe");
      if (kn && !kn.querySelector("[data-act='w67abspann']")) { const b = document.createElement("button"); b.dataset.act = "w67abspann"; b.textContent = "✦ " + L(["Abspann", "Credits"]); kn.appendChild(b); }
      abspannWartet = erst && !cineOff() && !gast() ? key : null;
    }
  });
  function anbringen() {
    const u = Z.ui; if (!u) return;
    frameAnbringen();
    if (typeof u.bossIntro === "function" && !u.bossIntro._w67) {
      const bi0 = u.bossIntro;
      u.bossIntro = function (e) { const r = bi0.apply(this, arguments); try { bossIntro(e); } catch (err) { console.error("W67 Auftritt", err); sz = null; } return r; };
      u.bossIntro._w67 = true;
    }
    if (typeof u.bossDown === "function" && !u.bossDown._w67) {
      const bd0 = u.bossDown;
      u.bossDown = function (b) { const r = bd0.apply(this, arguments); try { if (sz) szeneEnde(); bossDown(b); } catch (err) { console.error("W67 Sieg", err); nach = null; } return r; };
      u.bossDown._w67 = true;
    }
    if (u.actions) {
      const a = u.actions;
      if (typeof a.toCamp === "function" && !a.toCamp._w67) {
        const tc0 = a.toCamp;
        a.toCamp = function () {
          const self = this, args = arguments;
          if (abspannOffen || performance.now() - abspannZu < 450) return; /* Knopf unter dem Abspann (Controller) */
          if (abspannWartet && !cineOff() && document.querySelector("#modal .endfenster")) { abspannWartet = null; abspann(() => tc0.apply(self, args)); return; }
          abspannWartet = null;
          return tc0.apply(this, arguments);
        };
        a.toCamp._w67 = true;
      }
      a.w67abspann = () => { abspann(null, { lang: true }); };
      a.w67chronik = () => chronikOeffnen();
      a.w67blatt = arg => { const u2 = ui(); if (!u2.modalOpen) return; const m = document.querySelector("#modal .mbox"); if (m) { m.innerHTML = chronikHTML(+arg || 0); const f = m.querySelector(".w67-liste .an"); try { (f || m.querySelector("[data-act='close']")).focus({ preventScroll: true }); } catch (_) {} } };
    }
    if (typeof u.codex === "function" && !u.codex._w67) {
      const cx0 = u.codex;
      u.codex = function () { const r = cx0.apply(this, arguments); try { chronikKnopf(document.querySelector("#modal .mbox")); } catch (_) {} return r; };
      u.codex._w67 = true;
    }
    if (typeof u.open === "function" && !u.open._w67) {
      const op0 = u.open;
      u.open = function (html) { const r = op0.apply(this, arguments); try { if (typeof html === "string" && html.indexOf('class="lg-zitat"') >= 0) chronikKnopf(document.querySelector("#modal .mbox")); } catch (_) {} return r; };
      u.open._w67 = true;
    }
  }

  /* Lagerbesuch: alte Spielstände melden nachgetragene Seiten einmal */
  /* einmalige Meldung erst zeigen, wenn der Meldungsbereich frei ist (sonst kann sie hinter anderen Lager-Meldungen gleicher Stufe verfallen); spätestens nach 12 s */
  function spaeter(fn) {
    const t0 = Date.now();
    const pruef = () => { const m = document.getElementById("meldungen"); const frei = !m || !m.querySelector(".an"); if (frei || Date.now() - t0 > 12000) fn(); else setTimeout(pruef, 400); };
    setTimeout(pruef, 2500);
  }
  Z.haken.nach("loadArea", "w67", function () {
    try {
      if (sz) szeneEnde(); nach = null; verbergen();
      if (gast()) return;
      const lv = Z.level, s = W(); if (!lv || !lv.hub || !s) return;
      if (!s.nach) {
        s.nach = 1; save();
        if (nachgeschrieben > 0) spaeter(() => notify("📜 <b>" + L(["Barradin hat nachgeschrieben", "Barradin has caught up"]) + "</b><br><small>" + nachgeschrieben + L([" neue Seiten in seiner Chronik – am Gedenkstein oder in seinem Fundbuch.", " new pages in his chronicle – at the memorial stone or in his ledger."]) + "</small>", 6500, "w67nach"), 2500);
      }
    } catch (e) { console.error("W67 Erzaehlung", e); }
  });

  /* ---------- Gestaltung ---------- */
  const css = document.createElement("style");
  css.textContent = [
    "#w67szene{position:fixed;inset:0;z-index:35;pointer-events:none;opacity:0;transition:opacity .35s}",
    "#w67szene.an{opacity:1}",
    /* Niederlage gegen einen Boss: sein Gesicht statt des Siegels */
    ".w67-besiegt .bilanz-siegel,.w67-besiegt .unter{display:none!important}.w67-siegerbild{display:block;width:132px;height:132px;margin:-2px auto 8px;border-radius:50%;background:radial-gradient(circle at 50% 38%,#5a1812,#1a0608 72%);box-shadow:0 0 0 3px #2a1210,0 0 0 5px #7a4a34,0 0 34px rgba(255,60,24,.55),inset 0 -14px 26px rgba(0,0,0,.7);animation:w67sieger 2.6s ease-in-out infinite}",
    "@keyframes w67sieger{50%{box-shadow:0 0 0 3px #2a1210,0 0 0 5px #a8623c,0 0 54px rgba(255,70,24,.85),inset 0 -14px 26px rgba(0,0,0,.6)}}@media (prefers-reduced-motion:reduce){.w67-siegerbild{animation:none}}@media (max-height:520px){.w67-siegerbild{width:92px;height:92px}}",
    ".w67-sieger{text-align:center;margin:2px auto 8px;max-width:520px}.w67-sieger blockquote{margin:0 0 8px;font:italic 1.24em var(--fd,serif);color:#ffcfa8}.w67-sieger small{color:#c8a890}.w67-rest{height:9px;margin:0 auto 4px;max-width:360px;border:1px solid #6a4030;border-radius:5px;background:#140809;overflow:hidden}.w67-rest i{display:block;height:100%;background:linear-gradient(#ff8a5a,#b82818)}",
    "#w67szene .w67-balken{position:absolute;left:0;right:0;height:0;background:#0a0606;transition:height .45s ease-out}",
    "#w67szene .w67-balken.o{top:0}#w67szene .w67-balken.u{bottom:0}",
    "#w67szene.balken.an .w67-balken.o{height:5vh}#w67szene.balken.an .w67-balken.u{height:max(17vh,96px);background:linear-gradient(rgba(10,6,6,.82),#0a0606 30%)}",
    "#w67szene .w67-zeile{position:absolute;left:50%;bottom:max(2.5vh,12px);transform:translateX(-50%);width:min(760px,90vw);text-align:center;font-family:var(--fb,'Alegreya Sans',sans-serif);",
    "font-size:var(--fs-l,19px);line-height:1.38;color:#f3e6c8;text-shadow:0 2px 6px #000,0 0 2px #000;zoom:var(--hud,1)}",
    "#w67szene:not(.balken) .w67-zeile{bottom:auto;top:40%;background:linear-gradient(rgba(30,16,12,.86),rgba(18,10,8,.86));border:1px solid #6a4a2a;border-radius:6px;padding:8px 14px 9px;width:min(620px,88vw);font-size:var(--fs-m,16px)}",
    "#w67szene .w67-zeile b{display:block;font-size:12px;letter-spacing:.14em;text-transform:uppercase;margin-bottom:3px;color:#e5b454}",
    "#w67szene .w67-zeile.boss b{color:#ff8a5a}#w67szene .w67-zeile.zek b{color:#e04a3a}#w67szene .w67-zeile.bar b{color:#d08ad0}",
    "#w67szene .w67-zeile.zek span{font-weight:700;font-size:1.15em;letter-spacing:.04em}#w67szene .w67-zeile.bar span{font-style:italic;color:#ecdcb4}",
    "#w67szene .w67-zeile.neu{animation:w67rein .35s ease-out}",
    "@keyframes w67rein{from{opacity:0;transform:translate(-50%,6px)}to{opacity:1;transform:translate(-50%,0)}}",
    "#w67szene .w67-weiter{position:absolute;right:16px;bottom:6px;font-size:11px;color:#ab9c8c;opacity:.85;zoom:var(--hud,1)}",
    "#w67szene:not(.balken) .w67-weiter{display:none}",
    "body.w67-film #meldungen{opacity:.35}",
    /* Chronik */
    ".w67-chronik{max-width:min(900px,96vw)!important}",
    ".w67-buch{display:flex;gap:14px;align-items:stretch;min-height:300px}",
    ".w67-liste{display:flex;flex-direction:column;gap:3px;flex:0 0 230px;max-height:60vh;overflow:auto;padding-right:4px}",
    ".w67-liste button{text-align:left;font-size:13px;padding:5px 9px;min-height:0;background:rgba(58,38,30,.55);color:#e8d8b8;border:1px solid rgba(196,140,70,.28);border-radius:3px}.w67-liste button:hover{background:rgba(96,58,36,.65)}",
    ".w67-liste button.an{outline:2px solid var(--gold,#e5b454)}.w67-liste button.zu{opacity:.55}",
    ".w67-neu{font-style:normal;color:var(--gold,#e5b454)}",
    ".w67-seite{flex:1;background:linear-gradient(170deg,#ecdcb4,#d3b986);color:#2a1810;border:1px solid #8a6a3a;border-radius:5px;padding:14px 20px 12px;box-shadow:inset 0 0 30px rgba(120,80,30,.35);max-height:60vh;overflow:auto}",
    ".w67-seite .w67-kap{margin:0;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#7a2a14}",
    ".w67-seite h3{margin:2px 0 10px;font-size:22px;color:#3a1a0a}",
    ".w67-seite .w67-text{font-size:15.5px;line-height:1.5;margin:0}.w67-seite .w67-text.zu{font-style:italic;color:#6a4a2a}",
    ".w67-seite .w67-sig,#w67abspann .w67-sig{text-align:right;font-style:italic;margin:10px 0 0;color:#7a2a14}",
    "@media (max-width:640px){.w67-buch{flex-direction:column}.w67-liste{flex:none;max-height:22vh}}",
    /* Abspann */
    "#w67abspann{position:fixed;inset:0;z-index:70;overflow:hidden;background:radial-gradient(ellipse at 50% 100%,rgba(140,40,20,.35),rgba(0,0,0,0) 60%),#0a0607;opacity:0;transition:opacity .6s;outline:none}",
    "#w67abspann.an{opacity:1}",
    "#w67abspann .w67-rolle{position:absolute;left:50%;top:100%;width:min(640px,90vw);transform:translate(-50%,0);text-align:center;color:#ecdcb4;font-family:var(--fb,'Alegreya Sans',sans-serif);animation-name:w67rolle;animation-timing-function:linear;animation-fill-mode:forwards}",
    "@keyframes w67rolle{from{transform:translate(-50%,0)}to{transform:translate(-50%,calc(-100% - 45vh))}}",
    "#w67abspann .w67-titel b{display:block;font-size:46px;color:#e5b454;letter-spacing:.04em;text-shadow:0 0 18px rgba(229,140,60,.45)}",
    "#w67abspann .w67-titel small{display:block;font-size:15px;color:#ab9c8c;margin:4px 0 60px}",
    "#w67abspann section{margin:0 0 54px}#w67abspann h4{margin:0 0 10px;font-size:13px;letter-spacing:.22em;text-transform:uppercase;color:#c8823a}",
    "#w67abspann section p{margin:4px 0;font-size:18px;line-height:1.45}#w67abspann section p small{font-size:13px;color:#ab9c8c}",
    "#w67abspann .w67-zitat p{font-style:italic;font-size:20px}",
    "#w67abspann .w67-claude small{font-size:12px;color:#8a7a6a;letter-spacing:.08em}",
    "#w67abspann .w67-ng{position:absolute;left:50%;top:50%;transform:translate(-50%,-40%);width:min(560px,88vw);text-align:center;color:#f3e6c8;font-size:19px;line-height:1.5;opacity:0;transition:opacity 1s,transform 1s;pointer-events:none}",
    "#w67abspann.ng .w67-ng{opacity:1;transform:translate(-50%,-50%)}#w67abspann.ng .w67-rolle{opacity:0;transition:opacity .8s}",
    "#w67abspann .w67-weiter{position:absolute;right:16px;bottom:12px;font-size:12px;color:#8a7a6a}"
  ].join("");
  document.head.appendChild(css);

  /* ======================= SCHNITTSTELLE ======================= */
  Z.w67 = {
    SEITEN, BOSS, W, anzahl, freischalten, chronik: chronikOeffnen, abspann,
    /* Tests */
    _szene: () => (sz ? { id: sz.id, i: sz.i, n: sz.schritte.length, t: +sz.t.toFixed(2) } : null),
    _nach: () => (nach ? { i: nach.i, n: nach.zeilen.length, final: nach.final } : null),
    _abspann: () => (abspannOffen ? { lang: abspannOffen.lang, dauer: abspannOffen.dauer } : null),
    _wartet: () => abspannWartet
  };
  anbringen();
  if (document.readyState === "complete") setTimeout(anbringen, 0);
  else addEventListener("load", () => { setTimeout(anbringen, 0); setTimeout(anbringen, 300); });
})();
