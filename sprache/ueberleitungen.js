/* Imres Tales – Überleitungen: ganze Sätze, wie sie am Spieltisch fallen, die mehrere Ebenen auf einmal bewegen.
   s     = wörtliche Fassungen (klein, ohne Satzzeichen)
   folge = Schlüsselfolgen: alle Wörter in dieser Reihenfolge, höchstens 6 Wörter auseinander („wir schlagen hier
           schnell unser lager auf“ passt zu ["lager", "auf"]). Nur Wörter nehmen, die selten zufällig zusammen fallen.
   tun   = [art, id] – Orte immer als Klangwelt (welt/…); das Bühnen-Pult bildet sie über ImresWortschatz.abbild ab.
   Arten: welt kulisse wetter zeit szene szene_aus geraeusch einschlag stimmung spannung gehen stille zusatz begleiter aus */
(function (wurzel) {
  "use strict";
  const U = [];
  const add = (gruppe, s, folge, tun) => U.push({ gruppe, s, folge: folge || undefined, tun });

  /* ---------- Reise und Ankunft ---------- */
  const R = "reise";
  add(R, ["wir brechen auf", "wir machen uns auf den weg", "auf geht's", "wir ziehen los"], [["brechen", "auf"], ["machen", "auf", "weg"]], [["welt", "strasse"], ["gehen", "an"], ["stimmung", "reise"]]);
  add(R, ["wir reiten los", "wir satteln die pferde", "auf die pferde"], [["satteln", "pferde"], ["reiten", "los"]], [["welt", "strasse"], ["gehen", "an"], ["geraeusch", "g_galopp"], ["stimmung", "reiter"]]);
  add(R, ["wir folgen der straße", "wir wandern weiter", "die reise geht weiter"], [["folgen", "straße"], ["reise", "weiter"]], [["welt", "strasse"], ["gehen", "an"]]);
  add(R, ["wir betreten den wald", "wir gehen in den wald", "der weg führt in den wald"], [["betreten", "wald"], ["führt", "wald"]], [["welt", "waldtag"], ["gehen", "an"], ["stimmung", "wald"]]);
  add(R, ["wir kommen im dorf an", "vor uns liegt ein dorf", "wir erreichen das dorf"], [["erreichen", "dorf"], ["kommen", "dorf", "an"]], [["welt", "dorf"], ["gehen", "aus"], ["geraeusch", "g_hahn"], ["stimmung", "auenland"]]);
  add(R, ["wir erreichen die stadt", "wir kommen in die stadt", "die stadttore öffnen sich"], [["erreichen", "stadt"], ["stadttore", "öffnen"]], [["welt", "markt"], ["gehen", "aus"], ["stimmung", "marktplatz"]]);
  add(R, ["wir steigen in die berge", "der pfad führt ins gebirge", "wir überqueren den pass"], [["steigen", "berge"], ["überqueren", "pass"]], [["welt", "gebirge"], ["gehen", "an"], ["wetter", "schnee"], ["geraeusch", "g_schnee"]]);
  add(R, ["wir erreichen die burg", "vor uns ragt die burg auf", "wir reiten durch das burgtor"], [["erreichen", "burg"], ["durch", "burgtor"]], [["welt", "burg"], ["gehen", "aus"], ["stimmung", "hof"]]);
  add(R, ["wir erreichen den fluss", "am ufer des flusses", "wir folgen dem fluss"], [["erreichen", "fluss"], ["folgen", "fluss"]], [["welt", "ufer"], ["geraeusch", "g_frosch"]]);
  add(R, ["wir waten durch den sumpf", "der boden wird sumpfig", "wir sinken im morast ein"], [["durch", "sumpf"], ["boden", "sumpfig"]], [["welt", "sumpf"], ["geraeusch", "g_nass"], ["stimmung", "spannung"]]);
  add(R, ["wir bleiben stehen", "wir halten an", "alle bleiben stehen"], [["bleiben", "stehen"]], [["gehen", "aus"]]);
  add(R, ["wir laufen los", "wir rennen", "schnell weg hier", "lauft"], [["rennen", "weg"]], [["gehen", "an"], ["geraeusch", "g_rennen"], ["stimmung", "verfolgung"]]);
  add(R, ["eine kutsche nähert sich", "da kommt eine kutsche", "wir nehmen die kutsche"], [["kutsche", "nähert"], ["nehmen", "kutsche"]], [["welt", "strasse"], ["geraeusch", "g_kutsche"]]);
  add(R, ["wir erreichen die küste", "vor uns liegt das meer", "wir sehen das meer"], [["erreichen", "küste"], ["sehen", "meer"]], [["welt", "kueste"], ["geraeusch", "g_moewe"]]);
  add(R, ["wir kommen auf einen bauernhof", "ein bauernhof am wegesrand"], [["kommen", "bauernhof"]], [["welt", "dorf"], ["geraeusch", "g_huhn"]]);
  add(R, ["wir pilgern zum tempel", "wir erreichen den tempel", "vor uns steht ein tempel"], [["erreichen", "tempel"], ["pilgern", "tempel"]], [["welt", "tempel"], ["gehen", "aus"], ["stimmung", "pilger"]]);

  /* ---------- Rast und Nacht ---------- */
  const N = "rast";
  add(N, ["wir schlagen das lager auf", "wir rasten für die nacht", "lager aufschlagen", "wir machen ein lagerfeuer"], [["lager", "auf"], ["rasten", "nacht"], ["machen", "lagerfeuer"]], [["welt", "lagerfeuer"], ["zeit", "nacht"], ["gehen", "aus"], ["stimmung", "rast"]]);
  add(N, ["wir legen uns schlafen", "alle schlafen ein", "gute nacht"], [["legen", "schlafen"], ["schlafen", "ein"]], [["zeit", "nacht"], ["gehen", "aus"], ["stimmung", "wiegen"], ["spannung", "friedlich"]]);
  add(N, ["wer hält wache", "ich übernehme die erste wache", "wir halten wache"], [["halten", "wache"], ["übernehme", "wache"]], [["welt", "lagerfeuer"], ["zeit", "nacht"], ["spannung", "wachsam"], ["geraeusch", "g_eule"]]);
  add(N, ["die sonne geht auf", "der morgen graut", "ein neuer tag beginnt", "wir wachen auf"], [["sonne", "geht", "auf"], ["neuer", "tag"]], [["zeit", "tag"], ["spannung", "friedlich"], ["geraeusch", "g_hahn"]]);
  add(N, ["die sonne geht unter", "es wird abend", "die dämmerung bricht herein"], [["sonne", "geht", "unter"], ["dämmerung", "bricht"]], [["zeit", "daemmerung"]]);
  add(N, ["die nacht bricht herein", "es wird dunkel", "die nacht ist da"], [["nacht", "bricht"], ["wird", "dunkel"]], [["zeit", "nacht"], ["geraeusch", "g_eule"]]);
  add(N, ["wir übernachten in der taverne", "wir nehmen ein zimmer", "wir mieten uns ein zimmer"], [["nehmen", "zimmer"], ["übernachten", "taverne"]], [["welt", "taverne"], ["zeit", "nacht"], ["stimmung", "kamin"]]);
  add(N, ["wir bauen das zelt auf", "wir kriechen ins zelt", "wir suchen schutz im zelt"], [["zelt", "auf"], ["ins", "zelt"]], [["welt", "zelt"], ["wetter", "regen"]]);
  add(N, ["wir machen eine kurze pause", "kurze rast", "wir ruhen uns aus"], [["kurze", "pause"], ["ruhen", "aus"]], [["gehen", "aus"], ["stimmung", "rast"], ["spannung", "friedlich"]]);
  add(N, ["wir setzen uns ans feuer", "am lagerfeuer erzählt jemand eine geschichte", "wir wärmen uns am feuer"], [["setzen", "feuer"], ["wärmen", "feuer"]], [["welt", "lagerfeuer"], ["stimmung", "ballade"]]);
  add(N, ["es ist still im wald", "der wald schläft", "nachts im wald"], [["nachts", "wald"], ["wald", "schläft"]], [["welt", "waldnacht"], ["zeit", "nacht"], ["spannung", "wachsam"]]);
  add(N, ["ein wolf heult in der ferne", "in der ferne heulen wölfe", "wölfe heulen"], [["wolf", "heult"], ["wölfe", "heulen"]], [["geraeusch", "g_wolf"], ["spannung", "wachsam"]]);
  add(N, ["wir sitzen am kamin", "ein gemütlicher abend am kamin", "das feuer im kamin knistert"], [["sitzen", "kamin"], ["feuer", "kamin"]], [["welt", "taverne"], ["zeit", "daemmerung"], ["stimmung", "kamin"]]);
  add(N, ["die nacht vergeht ruhig", "die nacht bleibt ruhig", "nichts passiert in der nacht"], [["nacht", "ruhig"]], [["zeit", "nacht"], ["spannung", "friedlich"]]);

  /* ---------- Wetterumschwung ---------- */
  const W = "wetter";
  add(W, ["ein gewitter zieht auf", "dunkle wolken ziehen auf", "es beginnt zu donnern"], [["gewitter", "zieht", "auf"], ["wolken", "ziehen"]], [["wetter", "gewitter"], ["einschlag", "donner"], ["spannung", "wachsam"]]);
  add(W, ["es fängt an zu regnen", "der regen setzt ein", "regen setzt ein", "es beginnt zu regnen"], [["fängt", "regnen"], ["regen", "setzt", "ein"]], [["wetter", "regen"]]);
  add(W, ["es nieselt leicht", "ein leichter nieselregen", "ein feiner sprühregen"], [["nieselt", "leicht"]], [["wetter", "niesel"]]);
  add(W, ["der regen hört auf", "es klart auf", "die sonne kommt heraus", "das wetter beruhigt sich"], [["regen", "hört", "auf"], ["sonne", "kommt"]], [["aus", "wetter"]]);
  add(W, ["ein sturm bricht los", "der sturm tobt", "ein orkan fegt über uns"], [["sturm", "bricht"], ["sturm", "tobt"]], [["wetter", "sturm"], ["einschlag", "donner"]]);
  add(W, ["der wind frischt auf", "eine kalte brise weht", "der wind wird stärker"], [["wind", "frischt"], ["wind", "stärker"]], [["wetter", "wind"]]);
  add(W, ["es beginnt zu schneien", "schneeflocken fallen", "ein schneesturm zieht auf"], [["beginnt", "schneien"], ["schneesturm", "zieht"]], [["wetter", "schnee"]]);
  add(W, ["ein blitz schlägt ein", "der blitz schlägt in einen baum", "es blitzt und donnert"], [["blitz", "schlägt"], ["blitzt", "donnert"]], [["einschlag", "donner"], ["wetter", "gewitter"]]);
  add(W, ["wir suchen schutz vor dem regen", "wir stellen uns unter", "es schüttet wie aus eimern"], [["schutz", "regen"], ["schüttet", "eimern"]], [["wetter", "regen"], ["geraeusch", "g_nass"]]);
  add(W, ["ein sturm zieht über das meer", "auf see bricht ein sturm los", "die wellen schlagen hoch"], [["sturm", "meer"], ["wellen", "hoch"]], [["welt", "schiff"], ["wetter", "sturm"], ["szene", "sturm"]]);
  add(W, ["nebel zieht auf", "dichter nebel", "der nebel wird dichter"], [["nebel", "zieht"], ["nebel", "dichter"]], [["spannung", "unheimlich"], ["szene", "windspiel"]]);
  add(W, ["der himmel verdunkelt sich", "die sonne verschwindet hinter wolken"], [["himmel", "verdunkelt"]], [["wetter", "wind"], ["spannung", "wachsam"]]);
  add(W, ["ein unwetter über den bergen", "über den gipfeln tobt ein sturm"], [["unwetter", "bergen"], ["gipfeln", "sturm"]], [["welt", "gipfel"], ["wetter", "sturm"]]);
  add(W, ["eiskalter wind pfeift über den pass", "es ist bitterkalt"], [["kalter", "wind"], ["bitter", "kalt"]], [["welt", "gebirge"], ["wetter", "schnee"]]);

  /* ---------- Kampfbeginn und Kampfende ---------- */
  const K = "kampf";
  add(K, ["würfelt initiative", "würfelt eure initiative", "initiative bitte", "rollt initiative", "wir würfeln initiative"], [["würfelt", "initiative"], ["würfeln", "initiative"], ["rollt", "initiative"]], [["stimmung", "kampf"], ["spannung", "bedrohlich"], ["gehen", "aus"]]);
  add(K, ["zieht eure waffen", "waffen raus", "zu den waffen", "ich ziehe mein schwert"], [["zieht", "waffen"], ["ziehe", "schwert"]], [["geraeusch", "g_schwert"], ["stimmung", "kampf"], ["spannung", "bedrohlich"]]);
  add(K, ["wir werden angegriffen", "ein hinterhalt", "sie greifen an", "angriff"], [["werden", "angegriffen"], ["greifen", "an"]], [["stimmung", "kampf"], ["einschlag", "horn"], ["spannung", "bedrohlich"]]);
  add(K, ["der kampf beginnt", "es kommt zum kampf", "auf sie"], [["kampf", "beginnt"]], [["stimmung", "kampf"], ["spannung", "bedrohlich"]]);
  add(K, ["der drache greift an", "der drache erhebt sich", "ein drache stürzt herab"], [["drache", "greift"], ["drache", "erhebt"]], [["stimmung", "boss"], ["einschlag", "bruellen"], ["spannung", "bedrohlich"]]);
  add(K, ["der endgegner erscheint", "der bossgegner", "jetzt wird es ernst"], [["endgegner", "erscheint"], ["wird", "ernst"]], [["stimmung", "boss"], ["einschlag", "wirbel"], ["spannung", "bedrohlich"]]);
  add(K, ["der kampf ist vorbei", "wir haben gesiegt", "der letzte gegner fällt", "geschafft"], [["kampf", "vorbei"], ["haben", "gesiegt"]], [["stimmung", "sieg"], ["spannung", "friedlich"]]);
  add(K, ["wir fliehen", "rückzug", "wir ziehen uns zurück", "flieht"], [["ziehen", "zurück"]], [["stimmung", "verfolgung"], ["gehen", "an"], ["geraeusch", "g_rennen"]]);
  add(K, ["eine wirtshausschlägerei bricht aus", "eine prügelei in der taverne", "stühle fliegen"], [["schlägerei", "bricht"], ["stühle", "fliegen"]], [["welt", "schlaegerei"], ["stimmung", "taverne"]]);
  add(K, ["die schlacht beginnt", "die armeen prallen aufeinander", "zum angriff"], [["schlacht", "beginnt"], ["armeen", "prallen"]], [["welt", "kriegsschauplatz"], ["stimmung", "kampf"], ["einschlag", "horn"], ["szene", "trommeln"]]);
  add(K, ["ich fordere dich zum duell", "ein duell", "zweikampf in der arena"], [["fordere", "duell"], ["zweikampf", "arena"]], [["welt", "duell"], ["stimmung", "kampf"], ["geraeusch", "g_klingen"]]);
  add(K, ["pfeile regnen auf uns herab", "bogenschützen schießen", "ein pfeilhagel"], [["pfeile", "regnen"], ["bogenschützen", "schießen"]], [["geraeusch", "g_pfeilhagel"], ["stimmung", "kampf"]]);
  add(K, ["orks greifen an", "eine horde orks", "goblins überfallen uns"], [["orks", "greifen"], ["horde", "orks"]], [["geraeusch", "g_grunzen"], ["stimmung", "kampf"], ["spannung", "bedrohlich"]]);
  add(K, ["die untoten erheben sich", "skelette erheben sich", "die toten stehen auf"], [["untoten", "erheben"], ["toten", "stehen", "auf"]], [["geraeusch", "g_untot"], ["stimmung", "grusel"], ["spannung", "bedrohlich"]]);
  add(K, ["nach der schlacht", "das schlachtfeld ist still", "rauch über dem schlachtfeld"], [["schlachtfeld", "still"], ["rauch", "schlachtfeld"]], [["welt", "schlachtfeld"], ["stimmung", "klage"], ["spannung", "friedlich"]]);
  add(K, ["wir haben verloren", "wir sind besiegt", "unser freund ist gefallen"], [["haben", "verloren"], ["freund", "gefallen"]], [["stimmung", "trauer"], ["einschlag", "glocke"]]);

  /* ---------- Unheimliches ---------- */
  const H = "unheimlich";
  add(H, ["etwas stimmt hier nicht", "hier ist etwas faul", "ich habe ein ungutes gefühl"], [["stimmt", "nicht"], ["ungutes", "gefühl"]], [["spannung", "unheimlich"], ["stimmung", "spannung"]]);
  add(H, ["wir hören schritte", "da kommt jemand", "schritte nähern sich"], [["hören", "schritte"], ["schritte", "nähern"]], [["geraeusch", "g_stein"], ["spannung", "wachsam"]]);
  add(H, ["ein schrei zerreißt die stille", "ein entsetzlicher schrei", "jemand schreit"], [["schrei", "stille"], ["entsetzlicher", "schrei"]], [["einschlag", "schrei"], ["spannung", "bedrohlich"]]);
  add(H, ["es spukt hier", "ein geist erscheint", "geister"], [["geist", "erscheint"], ["spukt", "hier"]], [["stimmung", "grusel"], ["einschlag", "schrei"], ["spannung", "unheimlich"]]);
  add(H, ["eine totenglocke läutet", "die glocke schlägt mitternacht", "irgendwo läutet eine glocke"], [["totenglocke", "läutet"], ["glocke", "mitternacht"]], [["einschlag", "glocke"], ["zeit", "nacht"], ["spannung", "unheimlich"]]);
  add(H, ["wir betreten die gruft", "die krypta", "wir steigen in die gruft hinab"], [["betreten", "gruft"], ["in", "gruft"]], [["welt", "gefallene"], ["stimmung", "grusel"], ["spannung", "unheimlich"]]);
  add(H, ["eine tür knarrt", "die tür öffnet sich von selbst", "knarrend öffnet sich die tür"], [["tür", "knarrt"], ["tür", "öffnet"]], [["geraeusch", "g_tuer"], ["spannung", "wachsam"]]);
  add(H, ["die tür fällt ins schloss", "hinter uns schlägt die tür zu"], [["tür", "schloss"], ["schlägt", "tür", "zu"]], [["geraeusch", "g_tuerzu"], ["spannung", "unheimlich"]]);
  add(H, ["psst", "seid leise", "still", "hört ihr das"], [["seid", "leise"], ["hört", "ihr", "das"]], [["stille", "kurz"], ["spannung", "wachsam"]]);
  add(H, ["im dunkeln bewegt sich etwas", "etwas lauert in den schatten", "schatten bewegen sich"], [["bewegt", "sich", "etwas"], ["lauert", "schatten"]], [["geraeusch", "g_schatten"], ["spannung", "unheimlich"]]);
  add(H, ["ein spukhaus", "das alte haus ist verlassen", "wir betreten das verlassene haus"], [["verlassene", "haus"], ["haus", "verlassen"]], [["stimmung", "grusel"], ["spannung", "unheimlich"], ["geraeusch", "g_holz"]]);
  add(H, ["ketten rasseln in der tiefe", "wir hören ketten", "gefangene stöhnen"], [["ketten", "rasseln"], ["hören", "ketten"]], [["welt", "kerker"], ["geraeusch", "g_kette"], ["spannung", "unheimlich"]]);
  add(H, ["die kerze erlischt", "die fackel geht aus", "plötzlich ist es dunkel"], [["kerze", "erlischt"], ["fackel", "aus"]], [["spannung", "unheimlich"], ["stille", "kurz"]]);
  add(H, ["krähen kreisen über uns", "ein rabe krächzt"], [["krähen", "kreisen"], ["rabe", "krächzt"]], [["geraeusch", "g_kraehe"], ["spannung", "unheimlich"]]);
  add(H, ["die ruinen einer alten stadt", "wir erkunden die ruinen", "alte ruinen"], [["erkunden", "ruinen"], ["alte", "ruinen"]], [["stimmung", "ruinen"], ["spannung", "wachsam"]]);

  /* ---------- Stadt und Taverne ---------- */
  const S = "stadt";
  add(S, ["wir betreten die taverne", "wir gehen in die taverne", "wir kehren ein", "ab in die kneipe"], [["betreten", "taverne"], ["in", "taverne"], ["in", "kneipe"]], [["welt", "taverne"], ["gehen", "aus"], ["stimmung", "taverne"], ["spannung", "friedlich"]]);
  add(S, ["eine runde für alle", "wir bestellen bier", "prost auf uns", "der wirt bringt das bier"], [["runde", "alle"], ["bestellen", "bier"]], [["welt", "taverne"], ["geraeusch", "g_krug"], ["stimmung", "trinklied"]]);
  add(S, ["der barde spielt auf", "ein lied für die gäste", "musik bitte"], [["barde", "spielt"], ["lied", "gäste"]], [["welt", "taverne"], ["stimmung", "ballade"]]);
  add(S, ["wir verlassen die taverne", "wir gehen raus auf die straße"], [["verlassen", "taverne"], ["raus", "straße"]], [["welt", "strasse"]]);
  add(S, ["wir gehen über den markt", "auf dem marktplatz", "wir schlendern über den markt", "wir gehen einkaufen"], [["über", "markt"], ["gehen", "einkaufen"]], [["welt", "markt"], ["stimmung", "marktplatz"], ["spannung", "friedlich"]]);
  add(S, ["wir gehen zum schmied", "beim schmied", "der schmied hämmert"], [["zum", "schmied"], ["schmied", "hämmert"]], [["welt", "schmiede"], ["geraeusch", "g_schmied"], ["stimmung", "schmiede"]]);
  add(S, ["wir besuchen den alchemisten", "im laden des alchemisten", "der magier braut einen trank"], [["besuchen", "alchemisten"], ["braut", "trank"]], [["welt", "labor"], ["geraeusch", "g_trank"]]);
  add(S, ["wir gehen in die bibliothek", "in der bibliothek", "wir suchen in alten büchern"], [["in", "bibliothek"], ["alten", "büchern"]], [["welt", "bibliothek"], ["geraeusch", "g_buch"], ["spannung", "friedlich"]]);
  add(S, ["eine audienz beim könig", "wir stehen vor dem thron", "der könig empfängt uns"], [["audienz", "könig"], ["vor", "thron"], ["könig", "empfängt"]], [["welt", "burg"], ["stimmung", "hof"], ["gehen", "aus"]]);
  add(S, ["ein dorffest", "die leute tanzen", "es wird gefeiert"], [["leute", "tanzen"], ["wird", "gefeiert"]], [["welt", "dorf"], ["stimmung", "dorffest"]]);
  add(S, ["die wachen halten uns auf", "stehen bleiben im namen des königs", "die stadtwache"], [["wachen", "halten"], ["namen", "königs"]], [["geraeusch", "g_geruestet"], ["spannung", "wachsam"]]);
  add(S, ["der wirt", "wir sprechen mit dem wirt", "der wirt begrüßt uns"], [["sprechen", "wirt"], ["wirt", "begrüßt"]], [["welt", "taverne"], ["geraeusch", "g_gruss"]]);
  add(S, ["wir spielen karten", "ein würfelspiel", "wir würfeln um gold"], [["spielen", "karten"], ["würfeln", "gold"]], [["welt", "taverne"], ["geraeusch", "g_wuerfel"]]);
  add(S, ["wir bezahlen", "hier ist das gold", "er zählt die münzen"], [["zählt", "münzen"], ["ist", "gold"]], [["geraeusch", "g_muenzen"]]);
  add(S, ["die glocken der stadt läuten", "die kirchenglocken läuten"], [["glocken", "läuten"]], [["szene", "gelaeut"]]);
  add(S, ["im tempel", "wir beten im tempel", "die mönche singen"], [["beten", "tempel"], ["mönche", "singen"]], [["welt", "tempel"], ["stimmung", "pilger"], ["szene", "moenche"]]);

  /* ---------- Wasser und Schiff ---------- */
  const A = "wasser";
  add(A, ["wir gehen an bord", "wir besteigen das schiff", "alle an bord"], [["gehen", "bord"], ["besteigen", "schiff"]], [["welt", "schiff"], ["stimmung", "shanty"], ["gehen", "aus"]]);
  add(A, ["wir stechen in see", "leinen los", "das schiff legt ab", "wir segeln los"], [["stechen", "see"], ["schiff", "legt", "ab"], ["segeln", "los"]], [["welt", "schiff"], ["stimmung", "shanty"], ["geraeusch", "g_moewe"]]);
  add(A, ["wir legen im hafen an", "wir erreichen den hafen", "land in sicht"], [["legen", "hafen"], ["erreichen", "hafen"]], [["welt", "hafen"], ["stimmung", "hafen"]]);
  add(A, ["wir gehen zum hafen", "am kai", "unten am hafen"], [["zum", "hafen"], ["am", "kai"]], [["welt", "hafen"], ["geraeusch", "g_moewe"]]);
  add(A, ["wir springen ins wasser", "wir tauchen", "wir tauchen unter"], [["springen", "wasser"], ["tauchen", "unter"]], [["welt", "unterwasser"], ["geraeusch", "g_platsch"]]);
  add(A, ["ein wal singt in der tiefe", "wir hören einen wal", "ein gewaltiges seeungeheuer"], [["wal", "singt"], ["gewaltiges", "seeungeheuer"]], [["szene", "leviathan"], ["geraeusch", "g_wal"]]);
  add(A, ["wir stehen am strand", "wir gehen am strand entlang", "die brandung rauscht"], [["am", "strand"], ["brandung", "rauscht"]], [["welt", "kueste"], ["geraeusch", "g_moewe"]]);
  add(A, ["auf offener see", "weit und breit nur wasser", "nachts auf dem meer"], [["offener", "see"], ["nachts", "meer"]], [["welt", "ozean"], ["zeit", "nacht"]]);
  add(A, ["wir kommen an einen wasserfall", "ein rauschender wasserfall", "hinter dem wasserfall"], [["an", "wasserfall"], ["hinter", "wasserfall"]], [["welt", "fluss"]]);
  add(A, ["wir rudern über den fluss", "ein boot bringt uns ans andere ufer", "wir setzen über"], [["rudern", "fluss"], ["boot", "ufer"]], [["welt", "ufer"], ["geraeusch", "g_platsch"]]);
  add(A, ["piraten", "ein piratenschiff", "piraten entern das schiff"], [["piraten", "entern"]], [["welt", "schiff"], ["stimmung", "kampf"], ["geraeusch", "g_klingen"]]);
  add(A, ["etwas fällt ins wasser", "platsch", "jemand fällt über bord"], [["fällt", "wasser"], ["über", "bord"]], [["geraeusch", "g_platsch"]]);

  /* ---------- Unterreich und Höhle ---------- */
  const T = "tiefe";
  add(T, ["wir betreten die höhle", "wir gehen in die höhle", "der höhleneingang"], [["betreten", "höhle"], ["in", "höhle"]], [["welt", "hoehle"], ["spannung", "wachsam"]]);
  add(T, ["wir steigen ins unterreich hinab", "tief unter der erde", "wir erreichen das unterreich"], [["ins", "unterreich"], ["unter", "erde"], ["erreichen", "unterreich"]], [["welt", "unterreich"], ["stimmung", "unterreich"], ["spannung", "unheimlich"]]);
  add(T, ["wir gehen in die mine", "die alte zwergenmine", "wir folgen dem stollen"], [["in", "mine"], ["folgen", "stollen"]], [["welt", "mine"], ["stimmung", "zwerge"], ["geraeusch", "g_bergbau"]]);
  add(T, ["wir werden in den kerker geworfen", "wir sind gefangen", "das verlies"], [["in", "kerker"], ["sind", "gefangen"]], [["welt", "kerker"], ["geraeusch", "g_riegel"], ["stimmung", "klage"]]);
  add(T, ["die decke stürzt ein", "die höhle stürzt ein", "ein einsturz"], [["decke", "stürzt"], ["höhle", "stürzt"]], [["einschlag", "einsturz"], ["geraeusch", "g_steinschlag"]]);
  add(T, ["wir blicken in einen abgrund", "ein bodenloser abgrund", "eine tiefe schlucht"], [["in", "abgrund"], ["tiefe", "schlucht"]], [["welt", "abgrund"], ["szene", "grollen"]]);
  add(T, ["wir betreten den drachenhort", "berge von gold", "der drache schläft auf seinem schatz"], [["betreten", "drachenhort"], ["drache", "schläft"]], [["welt", "hort"], ["spannung", "unheimlich"], ["stille", "kurz"]]);
  add(T, ["ein schweres steintor öffnet sich", "das tor der zwerge", "wir öffnen das steintor"], [["steintor", "öffnet"], ["öffnen", "steintor"]], [["geraeusch", "g_steintor"], ["einschlag", "gong"]]);
  add(T, ["wasser tropft von der decke", "es tropft", "tropfsteine"], [["tropft", "decke"]], [["welt", "hoehle"]]);
  add(T, ["spinnweben überall", "riesige spinnen", "es krabbelt"], [["riesige", "spinnen"], ["spinnweben", "überall"]], [["welt", "unterreich"], ["geraeusch", "g_kaefer"], ["spannung", "unheimlich"]]);
  add(T, ["trommeln in der tiefe", "wir hören trommeln", "aus der tiefe dröhnen trommeln"], [["trommeln", "tiefe"], ["hören", "trommeln"]], [["szene", "trommeln"], ["spannung", "bedrohlich"]]);
  add(T, ["eine falle", "ich trete auf eine falle", "die falle schnappt zu"], [["auf", "falle"], ["falle", "schnappt"]], [["geraeusch", "g_falle"]]);
  add(T, ["wir öffnen die truhe", "eine schatztruhe", "in der truhe liegt"], [["öffnen", "truhe"]], [["geraeusch", "g_truhe"]]);

  /* ---------- Magie ---------- */
  const M = "magie";
  add(M, ["ich wirke einen zauber", "ich zaubere", "er spricht einen zauber"], [["wirke", "zauber"], ["spricht", "zauber"]], [["geraeusch", "g_zauber"]]);
  add(M, ["ich werfe einen feuerball", "ein feuerball", "feuerball"], [["werfe", "feuerball"]], [["geraeusch", "g_feuer"], ["stimmung", "kampf"]]);
  add(M, ["ein blitz aus seinen händen", "ich schleudere einen blitz", "blitzschlag"], [["schleudere", "blitz"], ["blitz", "händen"]], [["geraeusch", "g_blitz"]]);
  add(M, ["ich heile dich", "heiliges licht", "ein heilzauber", "sie wirkt einen segen"], [["heile", "dich"], ["wirkt", "segen"]], [["geraeusch", "g_segen"]]);
  add(M, ["dunkle magie", "ein fluch", "er spricht einen fluch"], [["dunkle", "magie"], ["spricht", "fluch"]], [["geraeusch", "g_fluch"], ["spannung", "unheimlich"]]);
  add(M, ["ich trinke den trank", "ich trinke einen heiltrank"], [["trinke", "trank"], ["trinke", "heiltrank"]], [["geraeusch", "g_trank"]]);
  add(M, ["ein portal öffnet sich", "wir treten durch das portal", "ein magisches tor"], [["portal", "öffnet"], ["durch", "portal"]], [["einschlag", "zauber"], ["szene", "windspiel"]]);
  add(M, ["uralte magie erwacht", "die runen leuchten", "der kristall beginnt zu leuchten"], [["magie", "erwacht"], ["runen", "leuchten"]], [["einschlag", "zauber"], ["stimmung", "elben"]]);
  add(M, ["wir reisen zu den sternen", "zwischen den sternen", "auf der astralebene"], [["zu", "sternen"], ["auf", "astralebene"]], [["welt", "sterne"], ["szene", "schalen"]]);
  add(M, ["ein feenwald", "feen tanzen", "wir betreten das feenreich"], [["feen", "tanzen"], ["betreten", "feenreich"]], [["welt", "waldtag"], ["stimmung", "fey"], ["spannung", "friedlich"]]);
  add(M, ["die elben singen", "wir sind bei den elben", "ein elbenlied"], [["elben", "singen"], ["bei", "elben"]], [["welt", "waldtag"], ["stimmung", "elben"]]);
  add(M, ["ein ritual beginnt", "der kult beginnt sein ritual", "die beschwörung beginnt"], [["ritual", "beginnt"], ["beschwörung", "beginnt"]], [["einschlag", "chor"], ["stimmung", "spannung"], ["spannung", "unheimlich"]]);
  add(M, ["ein magisches geschoss", "magisches geschoss"], [["magisches", "geschoss"]], [["geraeusch", "g_geschoss"]]);

  /* ---------- Abschied und Schluss ---------- */
  const B = "abschied";
  add(B, ["das wars für heute", "wir machen schluss für heute", "ende der sitzung", "schluss für heute"], [["schluss", "heute"], ["ende", "sitzung"]], [["aus", "alles"]]);
  add(B, ["wir machen eine pause", "kurze pause bitte", "pinkelpause"], [["machen", "eine", "pause"], ["pause", "bitte"]], [["aus", "musik"], ["stille", "lang"]]);
  add(B, ["wir verabschieden uns", "lebt wohl", "auf wiedersehen"], [["verabschieden", "uns"], ["lebt", "wohl"]], [["stimmung", "ballade"]]);
  add(B, ["wir trauern um unseren freund", "eine beerdigung", "wir begraben die toten"], [["trauern", "freund"], ["begraben", "toten"]], [["stimmung", "klage"], ["einschlag", "glocke"]]);
  add(B, ["ein held ist geboren", "ihr habt es geschafft", "die stadt feiert euch", "ruhm und ehre"], [["held", "geboren"], ["habt", "geschafft"], ["stadt", "feiert"]], [["stimmung", "heldenlied"], ["spannung", "friedlich"]]);
  add(B, ["musik aus", "keine musik", "musik stopp"], [["musik", "aus"]], [["aus", "musik"]]);
  add(B, ["alles aus", "ruhe bitte", "stopp alles"], [["alles", "aus"]], [["aus", "alles"]]);
  add(B, ["die geschichte endet hier", "und so endet unser abenteuer", "fortsetzung folgt"], [["geschichte", "endet"], ["fortsetzung", "folgt"]], [["stimmung", "heldenlied"], ["einschlag", "chor"]]);
  add(B, ["wir verlassen den ort", "weiter gehts", "auf zum nächsten abenteuer"], [["nächsten", "abenteuer"], ["verlassen", "ort"]], [["welt", "strasse"], ["gehen", "an"], ["stimmung", "reise"]]);

  /* ---------- Nachträge (gemischt) ---------- */
  add(R, ["wir verlassen den wald", "wir treten aus dem wald"], [["verlassen", "wald"], ["aus", "wald"]], [["welt", "strasse"]]);
  add(R, ["wir erreichen den gipfel", "oben auf dem gipfel"], [["erreichen", "gipfel"]], [["welt", "gipfel"], ["wetter", "wind"]]);
  add(R, ["ein reiter galoppiert vorbei", "ein bote kommt angeritten"], [["reiter", "galoppiert"], ["bote", "angeritten"]], [["geraeusch", "g_galopp"]]);
  add(N, ["wir übernachten im stall", "wir schlafen auf dem heuboden"], [["übernachten", "stall"], ["schlafen", "heuboden"]], [["welt", "dorf"], ["zeit", "nacht"], ["geraeusch", "g_pferd"]]);
  add(N, ["die grillen zirpen", "eine laue sommernacht"], [["grillen", "zirpen"], ["laue", "sommernacht"]], [["welt", "waldnacht"], ["zeit", "nacht"], ["spannung", "friedlich"]]);
  add(W, ["die sonne brennt", "ein heißer tag", "kein wölkchen am himmel"], [["sonne", "brennt"], ["heißer", "tag"]], [["aus", "wetter"], ["zeit", "tag"]]);
  add(K, ["ein riese stapft heran", "der riese greift an"], [["riese", "stapft"], ["riese", "greift"]], [["geraeusch", "g_riese"], ["stimmung", "boss"], ["spannung", "bedrohlich"]]);
  add(K, ["die belagerung beginnt", "ein rammbock donnert gegen das tor"], [["belagerung", "beginnt"], ["rammbock", "tor"]], [["welt", "burg"], ["geraeusch", "g_rammbock"], ["stimmung", "kampf"]]);
  add(K, ["wir werden verfolgt", "sie sind hinter uns her"], [["werden", "verfolgt"], ["hinter", "uns", "her"]], [["stimmung", "verfolgung"], ["gehen", "an"], ["spannung", "bedrohlich"]]);
  add(H, ["ein heulen in der nacht", "etwas heult da draußen"], [["heulen", "nacht"], ["heult", "draußen"]], [["geraeusch", "g_wolf"], ["zeit", "nacht"], ["spannung", "unheimlich"]]);
  add(S, ["wir gehen in die kathedrale", "der riesige dom"], [["in", "kathedrale"], ["riesige", "dom"]], [["welt", "kathedrale"], ["stimmung", "pilger"]]);
  add(A, ["wir fahren über den see", "auf dem see"], [["über", "see"]], [["welt", "ufer"], ["geraeusch", "g_ente"]]);
  add(T, ["wir klettern in den schacht", "ein dunkler schacht"], [["in", "schacht"], ["dunkler", "schacht"]], [["welt", "mine"], ["spannung", "wachsam"]]);
  add(M, ["die zeit bleibt stehen", "alles erstarrt"], [["zeit", "bleibt", "stehen"], ["alles", "erstarrt"]], [["stille", "lang"], ["einschlag", "gong"]]);
  add(B, ["willkommen zurück", "wo waren wir stehen geblieben", "letztes mal"], [["willkommen", "zurück"], ["stehen", "geblieben"]], [["stimmung", "ballade"], ["spannung", "friedlich"]]);

  if (typeof module !== "undefined" && module.exports) module.exports = U;
  else wurzel.ImresUeberleitungen = U;
})(typeof window !== "undefined" ? window : globalThis);
