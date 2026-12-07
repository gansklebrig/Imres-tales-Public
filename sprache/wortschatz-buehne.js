/* Imres Tales – gemeinsamer Wortschatz der Sprachsteuerung (Klangwelten, Bühnen-Pult, Zynthian).
   Je Ziel die Wörter und kurzen Wendungen, die beim Erzählen dafür fallen. Alles klein, ohne Satzzeichen.
   Wörter, die das kleine Vosk-Modell nicht kennt, zerlegt sprache.js selbst in bekannte Teile.

   abbild: Klangwelten und Bühnen-Pult benennen Orte und Wetter verschieden. Eine Überleitung nennt immer die
   Klangwelt (welt/…); das Bühnen-Pult schlägt hier nach, welche Kulisse (und welcher Zusatz) dazu passt. */
(function (wurzel) {
  "use strict";
  const WS = {
    welt: {
      taverne: ["taverne", "wirtshaus", "kneipe", "gasthaus", "schenke", "schänke", "gaststube", "spelunke", "zum tänzelnden pony", "wirt"],
      lagerfeuer: ["lagerfeuer", "feuer", "lager", "feuerstelle", "nachtlager", "unter freiem himmel"],
      waldtag: ["wald", "forst", "wäldchen", "hain", "unter den bäumen", "lichtung", "waldweg"],
      waldnacht: ["nachtwald", "wald bei nacht", "dunkler wald", "finsterer wald", "wald nachts", "nächtlicher wald"],
      zelt: ["zelt", "im zelt", "zeltplane", "unter der plane", "biwak"],
      hoehle: ["höhle", "grotte", "felsenhöhle", "tropfsteinhöhle", "höhleneingang", "felsspalte"],
      unterreich: ["unterreich", "unterwelt", "tief unter der erde", "die tiefe", "dunkle tiefe", "tunnel"],
      kerker: ["kerker", "verlies", "gefängnis", "zelle", "kerkerzelle", "gefangen", "ketten"],
      kueste: ["küste", "meer", "strand", "brandung", "ufer des meeres", "klippen", "steilküste"],
      schiff: ["an deck", "schiff", "segeln", "segelschiff", "auf see", "an bord", "kahn"],
      fluss: ["wasserfall", "kaskade", "gischt", "rauschendes wasser", "stromschnellen"],
      schmiede: ["schmiede", "schmied", "amboss", "esse", "werkstatt"],
      labor: ["alchemist", "labor", "alchemie", "alchemistenstube", "zauberer", "magierturm", "laboratorium"],
      bibliothek: ["bibliothek", "bücherei", "archiv", "bücher", "lesesaal", "schriftrollen"],
      tempel: ["tempel", "kirche", "kloster", "kapelle", "schrein", "heiligtum"],
      sumpf: ["sumpf", "moor", "morast", "marsch", "sumpfland", "tümpel"],
      unterwasser: ["unter wasser", "unterwasser", "tauchen", "auf dem meeresgrund", "wir tauchen ab", "in der tiefe des meeres"],
      dorf: ["bauernhof", "dorf", "gehöft", "hof", "weiler", "felder", "bauern"],
      markt: ["markt", "marktplatz", "basar", "händler", "marktstände", "jahrmarkt"],
      hafen: ["hafen", "kai", "anlegestelle", "mole", "hafenstadt", "pier"],
      gebirge: ["gebirge", "berge", "bergpass", "schnee", "gipfelpfad", "passhöhe", "gletscher"],
      mine: ["mine", "zwergenmine", "bergwerk", "stollen", "schacht", "erzader"],
      strasse: ["unterwegs", "straße", "landstraße", "reise", "auf dem weg", "pfad", "handelsstraße"],
      burg: ["burg", "burghof", "festung", "schloss", "zitadelle", "wehrgang", "palast"],
      ufer: ["fluss", "ufer", "flussufer", "bach", "strom", "furt"],
      kriegsschauplatz: ["schlacht", "krieg", "kriegsschauplatz", "gefecht", "belagerung", "front"],
      schlaegerei: ["schlägerei", "prügelei", "kneipenschlägerei", "rauferei", "keilerei", "kneipenprügelei"],
      duell: ["duell", "zweikampf", "arena", "turnier", "kampfring", "fechtkampf"],
      kathedrale: ["kathedrale", "dom", "münster", "riesige kirche", "gotteshaus"],
      gipfel: ["gipfel", "sturm über dem gipfel", "bergspitze", "auf dem gipfel", "höhensturm"],
      abgrund: ["abgrund", "schlund", "bodenlos", "kluft", "schlucht"],
      ozean: ["ozean", "offene see", "hohe see", "weites meer", "nachtmeer"],
      hort: ["drachenhort", "hort", "drache", "schatzkammer", "drachenhöhle", "goldschatz"],
      gefallene: ["halle der gefallenen", "gefallene", "totenhalle", "gruft", "krypta", "grabkammer"],
      sterne: ["sterne", "weltall", "zwischen den sternen", "astralebene", "sternenhimmel", "himmelszelt"],
      schlachtfeld: ["schlachtfeld", "nach der schlacht", "leichenfeld", "verbrannte erde", "trümmerfeld"]
    },
    /* Bühnen-Pult: Orte, die es nur dort gibt oder die dort anders heißen */
    kulisse: {
      meer: ["küste", "meer", "strand", "brandung", "klippen"],
      wasserfall: ["wasserfall", "kaskade", "gischt"],
      schlacht: ["schlacht", "krieg", "kriegsschauplatz", "schlachtfeld", "gefecht"]
    },
    wetter: {
      niesel: ["niesel", "nieselregen", "es nieselt", "sprühregen", "feiner regen", "leichter regen"],
      regen: ["regen", "es regnet", "regenschauer", "es schüttet", "platzregen", "der regen prasselt"],
      gewitter: ["gewitter", "unwetter", "es donnert", "blitz und donner", "ein gewitter zieht auf", "donnergrollen"],
      wind: ["wind", "es windet", "eine brise", "der wind frischt auf", "böen", "windig"],
      sturm: ["sturm", "orkan", "sturmböen", "der sturm tobt", "heulender wind", "stürmisch"],
      schnee: ["schnee", "es schneit", "schneetreiben", "schneesturm", "flocken", "blizzard"]
    },
    zeit: {
      tag: ["es wird tag", "morgen", "die sonne geht auf", "am morgen", "sonnenaufgang", "tagsüber"],
      daemmerung: ["dämmerung", "abend", "die sonne geht unter", "es dämmert", "abenddämmerung", "zwielicht"],
      nacht: ["es wird nacht", "nacht", "mitternacht", "in der nacht", "dunkelheit bricht herein", "nachts"]
    },
    geraeusch: {
      g_tuer: ["die tür knarrt", "tür knarrt", "tür geht auf", "öffnet die tür"], g_tuerzu: ["tür fällt zu", "die tür knallt zu", "tür schlägt zu"],
      g_truhe: ["truhe", "öffnet die truhe", "schatztruhe"], g_falle: ["falle", "eine falle", "falle schnappt zu"],
      g_schwert: ["zieht sein schwert", "zieht das schwert", "schwert ziehen"], g_dolch: ["dolch", "zieht den dolch"],
      g_bogen: ["pfeil", "schießt einen pfeil", "bogen spannen"], g_armbrust: ["armbrust", "armbrustbolzen"],
      g_krug: ["prost", "zum wohl", "krüge anstoßen", "stoßt an"], g_muenzen: ["münzen", "geld", "goldstücke", "münzbeutel"],
      g_wuerfel: ["würfel", "würfelspiel"], g_glas: ["glas zerbricht", "klirr"], g_buch: ["buch", "schlägt das buch auf"],
      g_kette: ["ketten rasseln", "ketten klirren"], g_wolf: ["wolf", "wölfe", "ein wolf heult", "wolfsgeheul"],
      g_eule: ["eule", "eulenruf", "kauz"], g_kraehe: ["krähe", "raben", "rabe"], g_hund: ["hund", "ein hund bellt"],
      g_pferd: ["pferd", "pferde", "ross"], g_galopp: ["reiter", "galopp", "ein reiter"], g_drache: ["drache brüllt", "drachenbrüllen"],
      g_untot: ["untote", "zombie", "skelette"], g_troll: ["ork", "orks", "troll"], g_riese: ["riese", "riesen"],
      g_zauber: ["zauber", "zaubert", "magie wirkt"], g_feuer: ["feuerball"], g_blitz: ["blitzschlag", "blitz"],
      g_segen: ["heiliges licht", "segen", "heilt"], g_fluch: ["dunkle magie", "fluch"], g_trank: ["trank", "heiltrank"],
      g_frosch: ["frosch", "frösche"], g_moewe: ["möwe", "möwen"], g_hahn: ["hahn", "der hahn kräht"],
      g_glocklein: ["ladenglocke", "glöckchen"], g_signalhorn: ["signalhorn", "horn", "hornsignal"], g_trommler: ["trommeln", "trommler"],
      g_platsch: ["platsch", "fällt ins wasser"], g_steintor: ["steintor", "schweres tor"], g_schlange: ["schlange", "zischen"]
    },
    stimmung: {
      kampf: ["kampf", "kampfmusik", "initiative", "angriff"], boss: ["endgegner", "bossgegner", "endkampf"],
      spannung: ["spannung", "spannend", "angespannt"], grusel: ["gruselig", "spuk", "spukhaus"], trauer: ["trauer", "traurig"],
      sieg: ["sieg", "gewonnen", "triumph"], reise: ["reise", "wanderung"], rast: ["rast", "ruhepause"],
      trinklied: ["trinklied", "feiern", "party"], verfolgung: ["verfolgung", "flucht", "verfolgungsjagd"]
    },
    abbild: {
      welt: {
        taverne: ["taverne"], lagerfeuer: ["wald", ["zusatz", "feuer"]], waldtag: ["wald", ["zeit", "tag"]], waldnacht: ["wald", ["zeit", "nacht"]],
        zelt: ["wald", ["zusatz", "regen"]], hoehle: ["hoehle"], unterreich: ["unterreich"], kerker: ["kerker"], kueste: ["meer"], schiff: ["schiff"],
        fluss: ["wasserfall"], schmiede: ["schmiede"], labor: ["labor"], bibliothek: ["bibliothek"], tempel: ["tempel"], sumpf: ["sumpf"],
        unterwasser: ["unterwasser"], dorf: ["dorf"], markt: ["markt"], hafen: ["hafen"], gebirge: ["gebirge", ["zusatz", "schnee"]], mine: ["mine"],
        strasse: ["strasse"], burg: ["burg"], ufer: ["ufer"], kriegsschauplatz: ["schlacht"], schlaegerei: ["schlaegerei"], duell: ["duell"],
        kathedrale: ["tempel"], gipfel: ["gebirge", ["zusatz", "sturm"]], abgrund: ["unterreich"], ozean: ["meer"], hort: ["hoehle", ["zusatz", "monster"]],
        gefallene: ["kerker", ["zusatz", "geist"]], sterne: ["gebirge", ["zeit", "nacht"]], schlachtfeld: ["schlacht", ["zusatz", "kraehe"]]
      },
      wetter: { niesel: { stufe: 1 }, regen: { stufe: 2 }, gewitter: { stufe: 3 }, wind: { stufe: 0, zusatz: "wind" }, sturm: { stufe: 0, zusatz: "sturm" }, schnee: { stufe: 0, zusatz: "schnee" } },
      geraeusch: {
        g_wolf: "wolf", g_eule: "eule", g_kraehe: "kraehe", g_hund: "hund", g_pferd: "pferd", g_kuh: "kuh", g_schaf: "schaf", g_huhn: "huhn",
        g_schwein: "schwein", g_katze: "katze", g_frosch: "frosch", g_moewe: "moewe", g_specht: "specht", g_wal: "wal", g_ente: "ente",
        g_esel: "esel", g_ziege: "ziege", g_hirsch: "hirsch", g_keiler: "keiler", g_greif: "greif", g_schlange: "schlange", g_yeti: "yeti",
        g_untot: "untot", g_kette: "ketten", g_schmied: "schmiede", g_holzhacken: "axt", g_bergbau: "hacke", g_trommler: "kriegstrommeln", g_troll: "monster"
      }
    }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = WS;
  else wurzel.ImresWortschatz = WS;
})(typeof window !== "undefined" ? window : globalThis);
