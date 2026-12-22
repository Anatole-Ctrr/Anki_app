"""
Générateur du paquet Anki 'Vocabulaire Anglais' extrait des fiches manuscrites.
Génère le fichier 'Vocabulaire_Anglais.apkg'.
"""

import sys
from pathlib import Path

# Ajouter le chemin racine pour importer anki_tool
sys.path.insert(0, str(Path(__file__).parent))

from anki_tool.builder import AnkiPackageBuilder


def format_card(term: str, translation: str, badge: str = "Vocabulaire", definition: str = "", extra: str = "") -> tuple[str, str]:
    front = f"""<div class="card-container">
  <div class="term">{term}</div>
</div>"""

    def_html = f'<div class="definition-box"><span class="def-label">Définition / Contexte :</span> {definition}</div>' if definition else ""
    extra_html = f'<div class="extra-box">💡 {extra}</div>' if extra else ""

    back = f"""<div class="card-container">
  <div class="translation">{translation}</div>
  {def_html}
  {extra_html}
</div>"""
    return front, back


CARD_CSS = """
.card {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  font-size: 20px;
  text-align: center;
  color: #1e293b;
  background-color: #f8fafc;
  padding: 24px;
  line-height: 1.6;
}
.card-container {
  max-width: 560px;
  margin: 0 auto;
  background: #ffffff;
  border-radius: 16px;
  padding: 32px 24px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e2e8f0;
}
.term {
  font-size: 30px;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.02em;
}
.translation {
  font-size: 26px;
  font-weight: 700;
  color: #2563eb;
  margin-bottom: 12px;
}
.definition-box {
  background: #f1f5f9;
  border-left: 4px solid #3b82f6;
  border-radius: 8px;
  padding: 12px 16px;
  font-size: 16px;
  color: #334155;
  text-align: left;
  margin-top: 14px;
  line-height: 1.5;
}
.def-label {
  font-weight: 700;
  color: #1e293b;
}
.extra-box {
  background: #fefce8;
  border: 1px solid #fef08a;
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 15px;
  color: #854d0e;
  text-align: left;
  margin-top: 12px;
}
"""


def build_english_deck(output_filename: str = "Vocabulaire_Anglais.apkg"):
    root_deck = "Vocabulaire Anglais (Fiches Manuscrites)"
    # afmt="{{Back}}" permet de ne PAS refaire apparaître la question au verso
    builder = AnkiPackageBuilder(deck_name=root_deck, css=CARD_CSS, afmt="{{Back}}")

    # =========================================================================
    # FICHE 1 : Justice & Expressions
    # =========================================================================
    deck1 = f"{root_deck}::1. Fiche 1 - Justice & Expressions"
    cards_f1 = [
        ("attorney", "avocat, juriste", "Droit & Justice", "lawyer (souvent le représentant légal ou procureur/avocat en droit américain)", "Synonyme : lawyer"),
        ("arrow", "flèche", "Vocabulaire", "", "Expression associée : straight as an arrow"),
        ("straight as an arrow", "droit comme un i / très honnête, intègre", "Idiome", "Extrêmement franc, honnête ou allant tout droit", ""),
        ("pass it off (as)", "faire croire que / faire passer (quelque chose) pour", "Phrasal Verb", "Faire accepter un mensonge ou une imitation pour du vrai", "Ex : He passed it off as his own work."),
        ("impeaching / to impeach", "mettre en accusation / destituer", "Droit & Justice", "accuser formellement un haut fonctionnaire ou un président de trahison ou faute grave", ""),
        ("by the book (they did it by the book)", "faire dans les règles / selon les règles de l'art", "Idiome", "Suivre strictement la procédure établie", ""),
        ("under duress", "sous la contrainte / sous la pression", "Droit & Justice", "Agir contre son gré en raison de menaces ou violence", ""),
        ("they don't give a rat's ass", "ils n'en ont rien à cirer / ils s'en foutent complètement", "Idiome", "Expression très familière marquant une indifférence totale", ""),
        ("belittling", "méprisant, rabaissant", "Vocabulaire", "Qui diminue l'importance ou la valeur de quelqu'un", "Verbe : to belittle = rabaisser, dénigrer"),
        ("stricken", "frappé, affecté, touché", "Vocabulaire", "Participe passé irrégulier de strike (frappé par la maladie, la foudre, la douleur)", "Ex : grief-stricken, poverty-stricken"),
        ("I wouldn't trust you as far as I could throw you", "Je ne te ferais pas confiance une seule seconde / Je me méfie totalement de toi", "Idiome", "Méfiance absolue envers quelqu'un", ""),
        ("to grill someone about their background", "cuisiner / interroger sévèrement quelqu'un sur ses antécédents", "Verbe & Expression", "Soumettre quelqu'un à un interrogatoire serré et insistant", "to grill this woman about her background"),
        ("they rip you out", "ils t'arrachent / ils vous séparent violemment", "Phrasal Verb", "Arracher brusquement de son environnement", "Note : to rip someone off = arnaquer quelqu'un"),
        ("witness tampering charge", "accusation de subornation / falsification de témoin", "Droit & Justice", "Le fait de menacer, payer ou manipuler un témoin dans un procès", "a small witness tampering charge"),
        ("a wuss", "une mauviette / une poule mouillée", "Vocabulaire", "Personne jugée faible, lâche ou craintive (familier)", ""),
        ("you owe me 50 bucks", "tu me dois 50 balles / 50 dollars", "Vocabulaire", "bucks = terme familier pour désigner des dollars", ""),
        ("to negotiate over", "négocier à propos de / sur", "Verbe & Expression", "Discuter des termes d'un accord sur un sujet donné", ""),
        ("conceive", "concevoir", "Vocabulaire", "Former une idée dans son esprit OU tomber enceinte", ""),
        ("top asset", "atout majeur / ressource clé", "Business", "L'élément ou la personne la plus précieuse d'une organisation", ""),
        ("trump", "éclipser, surpasser, l'emporter sur", "Verbe & Expression", "Dépasser ou l'emporter grâce à un atout supérieur", "Synonymes notés : exceed, surpass, overshoot, outperform"),
        ("on the spot", "sur-le-champ (immédiatement) / sur place", "Idiome", "Sans délai OU à l'endroit exact où se produit l'événement", ""),
        ("we are even", "on est quittes", "Idiome", "Dette ou différend réglé entre deux personnes", ""),
        ("to rat / ratting", "retourner sa veste / dénonciation, moucharder, balancer", "Idiome", "Trahir son groupe pour dénoncer des complices à la police", "to rat someone out"),
        ("horn honking", "coups de klaxon / klaxonner", "Vocabulaire", "Le bruit fait par les avertisseurs de voiture", ""),
        ("prosecution", "poursuites judiciaires / le parquet, l'accusation", "Droit & Justice", "La partie qui accuse au procès pénal", ""),
        ("mergers", "fusions (d'entreprises)", "Business", "Opération financière où deux entreprises s'unissent", "mergers and acquisitions (M&A)"),
        ("run the show", "mener la danse / être aux commandes / diriger la baraque", "Idiome", "Être le responsable principal qui organise tout", ""),
        ("sympathetic", "compatissant, compréhensif", "Vocabulaire", "Qui éprouve ou montre de la compassion / bienveillance", "⚠️ Faux ami ! 'Sympathique' au sens agréable se traduit par 'nice' ou 'friendly'."),
        ("appeal", "faire appel (en justice) / attrait, plaire", "Droit & Justice", "Recours juridique devant une juridiction supérieure", ""),
    ]
    for term, trans, badge, defn, extra in cards_f1:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-1", badge.lower().replace(" & ", "-").replace(" ", "-")], deck_name=deck1)

    # =========================================================================
    # FICHE 2 : Idiomes & Vie Quotidienne
    # =========================================================================
    deck2 = f"{root_deck}::2. Fiche 2 - Idiomes & Vie Quotidienne"
    cards_f2 = [
        ("woodcutters", "bûcherons", "Vocabulaire", "people whose job is to cut down trees", ""),
        ("cut (something / someone) up", "découper en morceaux / blesser / faire une queue de poisson", "Phrasal Verb", "Découper physiquement en morceaux OU couper la route à un véhicule", ""),
        ("cutbacks (cut backs)", "coupes budgétaires / réductions d'effectifs", "Business", "Diminution forcée des dépenses ou des ressources allouées", ""),
        ("in order to / so as to", "afin de / de manière à / pour", "Vocabulaire", "Indique l'intention ou l'objectif d'une action", ""),
        ("to seal one's fate", "sceller son destin", "Idiome", "Rendre une fin inévitable ou irrévocable", "seal = scellé / cachet / joint"),
        ("under the guise of", "sous l'apparence de / sous le couvert de / sous prétexte de", "Idiome", "En dissimulant sa véritable nature sous un faux prétexte", ""),
        ("instrumental in", "jouer un rôle essentiel / déterminant dans", "Idiome", "Être un acteur ou facteur clé de la réussite de quelque chose", ""),
        ("impromptu speech (improvised speech)", "discours improvisé / impromptu", "Vocabulaire", "Discours prononcé sans aucune préparation préalable", ""),
        ("to succumb to", "succomber à / céder à", "Verbe & Expression", "to fail to resist", "Ne pas parvenir à résister à une tentation, pression ou maladie"),
        ("in stark contrast to", "en contraste saisissant avec / aux antipodes de", "Idiome", "En opposition flagrante et très visible avec quelque chose", ""),
        ("medal tally", "tableau des médailles / total des médailles", "Vocabulaire", "number of medals won", "Bilan cumulé des médailles remportées lors d'une compétition"),
        ("feeds on", "se nourrir de", "Verbe & Expression", "eat, consumes (especially for animals)", "Consommer une nourriture spécifique"),
        ("driving him around the bend", "le rendre fou / lui taper sur les nerfs", "Idiome", "making him very annoyed", "Agacer quelqu'un jusqu'à l'exaspération"),
        ("comes around (come around)", "finir par accepter / changer d'avis / reprendre ses esprits", "Phrasal Verb", "begins to accept something previously rejected", "Accepter progressivement une idée autrefois rejetée"),
        ("round and round", "tourner en rond / mouvement circulaire", "Idiome", "moving in a circular direction", ""),
        ("round the clock", "24h/24, jour et nuit sans interruption", "Idiome", "all day and all night", "Activité continue sans arrêt"),
        ("round", "autour de / de tous les côtés", "Vocabulaire", "on all sides (of something)", ""),
        ("goes round to (go round to)", "passer chez / rendre visite à", "Phrasal Verb", "visits", "Aller faire une visite informelle au domicile de quelqu'un"),
        ("in a roundabout kind of way", "de manière détournée / indirecte", "Idiome", "more or less / sort of", "Sans aborder le sujet frontalement"),
        ("round off", "parachever, terminer en beauté / arrondir", "Phrasal Verb", "finish; complete", "Conclure harmonieusement une séquence ou arrondir un nombre"),
        ("to claim", "réclamer, revendiquer, affirmer", "Verbe & Expression", "Déclarer détenir un droit ou prétendre une vérité", ""),
        ("flee", "fuir, s'enfuir", "Verbe & Expression", "Prendre la fuite rapidement face à un danger", "Verbe irrégulier : flee -> fled -> fled"),
        ("sorties", "sorties militaires / missions brèves", "Vocabulaire", "short missions", "Vols ou missions opérationnelles courtes d'avions de chasse"),
        ("rickety", "bancal, branlant, délabré", "Vocabulaire", "not stable, likely to break", "Meuble ou structure qui menace de s'effondrer à tout instant"),
        ("marine reserve", "réserve marine / aire marine protégée", "Vocabulaire", "Zone océanique protégée où la pêche et les activités sont restreintes", ""),
        ("mourning", "le deuil", "Vocabulaire", "sadness because someone has died", "Période ou sentiment de tristesse après la perte d'un proche"),
        ("remembrance", "en mémoire / souvenir / commémoration", "Vocabulaire", "Hommage rendu au souvenir d'une personne ou d'un événement", ""),
        ("naughty", "vilain, coquin, espiègle", "Vocabulaire", "vilain / espiègle (pour les enfants ou taquineries)", ""),
        ("spare", "de rechange / libre / disponible", "Vocabulaire", "de rechange / libre (ex: spare parts, spare time)", ""),
        ("grounded", "cloué au sol / puni (privé de sortie) / ayant les pieds sur terre", "Vocabulaire", "Avion cloué au sol, adolescent privé de sortie, ou personne équilibrée", ""),
    ]
    for term, trans, badge, defn, extra in cards_f2:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-2", badge.lower().replace(" & ", "-").replace(" ", "-")], deck_name=deck2)

    # =========================================================================
    # FICHE 3 : Verbes, Nuances & Expressions
    # =========================================================================
    deck3 = f"{root_deck}::3. Fiche 3 - Verbes & Nuances"
    cards_f3 = [
        ("utter", "proférer / émettre (un son) ; total, absolu", "Verbe & Expression", "proférer / émettre (verbe) ; complet / total (adj)", "Ex: utter nonsense = un non-sens absolu"),
        ("she doesn't even get to see", "elle n'a même pas l'occasion / le droit de voir", "Verbe & Expression", "she don't even get to see", "Ne pas avoir l'opportunité de faire l'expérience de quelque chose"),
        ("swallow", "avaler, déglutir / une hirondelle", "Verbe & Expression", "Faire descendre par la gorge OU ravaler sa fierté", ""),
        ("probe", "enquête, investigation / sonder", "Vocabulaire", "investigation / appareil d'exploration", "Adjectif : probing = inquisiteur, scrutateur (a device for gathering information)"),
        ("wise / wisdom", "sage / la sagesse", "Vocabulaire", "wise = sage ; wisdom = sagesse", "Avoir un jugement éclairé et mûri"),
        ("riveting", "captivant, palpitant, passionnant", "Vocabulaire", "clouage, very relevant / absorbing", "Qui retient l'attention de façon irrésistible"),
        ("pertinent", "pertinent, approprié, qui convient", "Vocabulaire", "relevant / appropriate / fitting", ""),
        ("insightful", "perspicace, pénétrant, judicieux", "Vocabulaire", "Qui démontre une compréhension profonde et fine d'une situation", ""),
        ("soak", "tremper, imbiber, faire tremper", "Verbe & Expression", "Mettre dans un liquide pour imbiber complètement", ""),
        ("damning", "accablant, très critique", "Vocabulaire", "very critical", "Preuve ou rapport qui ne laisse aucun doute sur la culpabilité"),
        ("trend", "tendance, évolution générale", "Business", "general development in a situation", ""),
        ("to collude", "comploter, être de connivence, s'entendre", "Verbe & Expression", "s'entendre secrètement dans un but frauduleux ou anticoncurrentiel", ""),
        ("repel", "repousser / dégoûter, répugner", "Verbe & Expression", "keep something away / something or someone repels you", "Provoquer un rejet physique ou moral"),
        ("to deter", "dissuader, décourager", "Verbe & Expression", "prevent / discourage someone from doing something by making it difficult or unpleasant", ""),
        ("a pun", "un jeu de mots, un calembour", "Idiome", "a funny way of using words so that more than one meaning is suggested", ""),
        ("steer clear of", "éviter soigneusement, se tenir à distance de", "Idiome", "to avoid someone or something", ""),
        ("to run around like a headless chicken", "courir dans tous les sens comme un poulet sans tête", "Idiome", "S'agiter dans la panique sans aucune méthode ni organisation", ""),
        ("eluded (elude)", "échapper à / ne pas réussir à atteindre", "Verbe & Expression", "failed to be achieved / escaped detection", "Ex: Success has eluded him."),
        ("blazes", "grands incendies, brasiers ardents", "Vocabulaire", "very large fires", ""),
        ("prematurely", "prématurément, avant le terme prévu", "Vocabulaire", "before its expected time", ""),
        ("cut out", "supprimer, éliminer de son alimentation", "Phrasal Verb", "stop eating / eliminate", "Ex: I decided to cut out sugar."),
        ("to cut a long story short", "pour faire court, bref, en un mot", "Idiome", "to only tell the main points / summarize", ""),
        ("cut someone short", "couper la parole à quelqu'un / interrompre brutalement", "Phrasal Verb", "Interrompre une personne au milieu de sa phrase", ""),
        ("shortcut", "un raccourci", "Vocabulaire", "Chemin plus court ou méthode plus rapide pour arriver au résultat", ""),
        ("cut to the chase", "aller droit au but, en venir au fait", "Idiome", "don't waste time, just get to the important bit", "Origine cinématographique : passer directement à la scène de poursuite"),
        ("cutting down", "abattre (un arbre) / réduire", "Phrasal Verb", "making a tree fall / reducing consumption", ""),
    ]
    for term, trans, badge, defn, extra in cards_f3:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-3", badge.lower().replace(" & ", "-").replace(" ", "-")], deck_name=deck3)

    # =========================================================================
    # FICHE 4 : Expressions MAKE & TURN, Vocabulaire
    # =========================================================================
    deck4 = f"{root_deck}::4. Fiche 4 - Make, Turn & Société"
    cards_f4 = [
        ("has made a name for himself", "s'est fait un nom / s'est forgé une réputation", "Idiome", "Devenir célèbre ou reconnu dans son domaine", ""),
        ("to make matters worse", "pour empirer les choses / pour ne rien arranger", "Idiome", "Ajouter une difficulté supplémentaire à une situation déjà mauvaise", ""),
        ("makes for", "se diriger vers / contribuer à, favoriser", "Phrasal Verb", "moves towards / contributes to", "Ex: Courtesy makes for safer driving."),
        ("makes a start", "se mettre au travail, commencer quelque chose", "Verbe & Expression", "begins to do something", ""),
        ("makes his blood boil", "lui faire bouillir le sang / le mettre hors de lui", "Idiome", "causes him to be very angry", ""),
        ("makes up his mind", "se décider enfin / prendre une décision", "Idiome", "finally decides", ""),
        ("make of (what do you make of...?)", "comprendre le sens de / penser de", "Phrasal Verb", "understand the meaning of / interpret", "Ex: What do you make of his strange behaviour?"),
        ("makes time", "trouver le temps / dégager un créneau", "Verbe & Expression", "finds spare time to do something", ""),
        ("hold / keep / play your cards close to your chest", "ne pas dévoiler son jeu / garder ses cartes secrètes", "Idiome", "not give key information / keep intentions hidden", ""),
        ("come clean", "avouer, cracher le morceau, dire la vérité", "Idiome", "tell the truth about something you were keeping secret", ""),
        ("big deal / not that big a deal", "une grosse affaire / pas si grave, pas si important", "Idiome", "something important / not very important", ""),
        ("bout", "un épisode, une crise, un accès / courte période", "Vocabulaire", "short period when you are ill or unhappy; a short period of activity", "Ex: a bout of flu"),
        ("bat away", "repousser d'un revers de main, rejeter", "Phrasal Verb", "(here) reject, dismiss quickly", ""),
        ("address", "discours formel, allocution / aborder un problème", "Vocabulaire", "formal speech / to deal with an issue", "Ex: The President's address to the nation."),
        ("leaked", "fuité, divulgué au public", "Vocabulaire", "made secret information public", ""),
        ("cracked", "résolu, déchiffré, élucidé", "Verbe & Expression", "understood something previously unexplained", "Ex: The police cracked the code / the case."),
        ("take a turn for the worse", "prendre une mauvaise tournure, empirer subitement", "Idiome", "suddenly become worse", "Utilisé pour la santé, la météo ou une crise"),
        ("turns a blind eye", "fermer les yeux sur quelque chose", "Idiome", "ignores deliberately", "Faire semblant de ne pas voir une faute"),
        ("turns out", "s'avérer, se révéler au final", "Phrasal Verb", "Se solder par un résultat inattendu ou conforme", "Ex: It turns out he was right."),
        ("turn back", "rebrousser chemin, faire demi-tour", "Phrasal Verb", "Revenir en arrière", ""),
        ("turn of events", "tournure des événements, revirement de situation", "Idiome", "outcome of a situation / unforeseen change", ""),
        ("turn up", "arriver, se pointer, réapparaître", "Phrasal Verb", "arrive unexpectedly / be found", ""),
        ("turns into", "se transformer en, devenir", "Phrasal Verb", "Changer de nature ou d'état", ""),
        ("turns (moves body)", "pivoter, se retourner, tourner le corps", "Verbe & Expression", "moves her body", ""),
        ("turn her nose up (at)", "faire la fine bouche, dédaigner, rejeter", "Idiome", "reject with disdain or contempt", ""),
        ("turned (e.g. turned 40)", "avoir atteint un certain âge", "Vocabulaire", "become a certain age", "Ex: She just turned forty yesterday."),
        ("in turn", "à son tour / par conséquent", "Idiome", "as a result / in succession", ""),
        ("giant / massive / gigantic", "géant / massif / gigantesque", "Vocabulaire", "Trois adjectifs décrivant une taille colossale", ""),
        ("extraterrestrial", "extraterrestre", "Vocabulaire", "coming from outside planet Earth", ""),
        ("eavesdrop", "écouter aux portes / écouter indiscrètement", "Verbe & Expression", "secretly listen to a conversation", "Écouter une conversation privée sans être invité"),
        ("potential", "potentiel, possible", "Vocabulaire", "possible / capacités futures", ""),
        ("saddened", "attristé, rendu malheureux", "Vocabulaire", "make unhappy", ""),
        ("sensation", "un phénomène, une vedette qui fait sensation", "Vocabulaire", "(here) someone or somebody very popular", "Ex: a pop sensation"),
    ]
    for term, trans, badge, defn, extra in cards_f4:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-4", badge.lower().replace(" & ", "-").replace(" ", "-")], deck_name=deck4)

    # =========================================================================
    # FICHE 5 : Phrasal Verbs (Carry, Hold, Keep, Break)
    # =========================================================================
    deck5 = f"{root_deck}::5. Fiche 5 - Phrasal Verbs (Carry, Hold, Keep)"
    cards_f5 = [
        ("break off", "détacher, séparer / interrompre brusquement", "Phrasal Verb", "to detach, separate, or abruptly stop something", "Ex: break off negotiations, break off a piece"),
        ("to carry out", "mener à bien, exécuter, accomplir une tâche", "Phrasal Verb", "to perform, conduct or execute a task", "Ex: carry out research, carry out orders"),
        ("carry away (get carried away)", "s'emporter, perdre son sang-froid, s'emballer", "Phrasal Verb", "to lose self control or get overly excited", "Ex: Don't get carried away!"),
        ("carry over", "reporter, transférer dans un autre contexte", "Phrasal Verb", "to extend, transfer, or apply from one context into another", "Ex: Funds will carry over to next year."),
        ("hold back", "retenir, freiner les progrès, hésiter", "Phrasal Verb", "to restrain, impede or delay progress", "Ex: Fear held him back."),
        ("hold up", "résister, tenir le coup / retarder / braquer", "Phrasal Verb", "to withstand pressure, remain functional", "Ex: The structure held up under strong winds."),
        ("hold off", "différer, retarder, attendre avant d'agir", "Phrasal Verb", "to delay, postpone or wait before taking action", "Ex: Let's hold off until we have all the facts."),
        ("to keep up with", "se tenir informé de / suivre le rythme", "Phrasal Verb", "to stay informed about a topic / match the pace", "Ex: Keep up with current affairs."),
        ("to keep to something", "s'en tenir à quelque chose, respecter", "Phrasal Verb", "Respecter scrupuleusement un plan, une règle ou un horaire", "Ex: Keep to the schedule."),
        ("keep back", "retenir, garder en réserve, dissimuler", "Phrasal Verb", "to withhold, restrain, or reserve something", "Ex: She kept back some crucial information."),
    ]
    for term, trans, badge, defn, extra in cards_f5:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-5", "phrasal-verb"], deck_name=deck5)

    # =========================================================================
    # FICHE 6 : LIGHT, BREAK, Tendances Économiques
    # =========================================================================
    deck6 = f"{root_deck}::6. Fiche 6 - Light, Break & Tendances"
    cards_f6 = [
        ("light (verb)", "allumer, embraser", "Verbe & Expression", "start to make something burn", "Ex: light a candle, light a fire"),
        ("light (noun)", "la lumière, la clarté", "Vocabulaire", "brightness", ""),
        ("shed light on", "faire la lumière sur, éclairer une situation", "Idiome", "give new information to help explain a situation", ""),
        ("light (adj - colour)", "clair, pâle", "Vocabulaire", "pale in colour (ex: light blue)", ""),
        ("out like a light", "endormi d'un coup, plongé dans un sommeil profond", "Idiome", "in a deep sleep / fell asleep immediately", ""),
        ("brings to light", "mettre au jour, révéler ce qui était caché", "Idiome", "reveals something previously unknown", ""),
        ("in the light of", "à la lumière de, compte tenu de certains faits", "Idiome", "because of certain facts / considering", ""),
        ("an upset", "une surprise, une victoire inattendue contre le favori", "Vocabulaire", "when someone beats the team or player that was expected to win", ""),
        ("pull something off", "réussir un coup difficile, remporter la mise", "Phrasal Verb", "to succeed in something that is difficult", "Ex: It was risky, but they pulled it off."),
        ("egg somebody on", "inciter / pousser quelqu'un à agir (ou faire une bêtise)", "Idiome", "encourage someone or urge someone", ""),
        ("pandemonium", "le pandémonium, le chaos, le tohu-bohu", "Vocabulaire", "lot of noise or craziness", ""),
        ("breaks the news", "annoncer une mauvaise nouvelle", "Idiome", "tells someone about something bad", ""),
        ("break off / break up", "rompre une relation amoureuse", "Phrasal Verb", "end a relationship", ""),
        ("breaks into", "s'introduire par effraction, forcer l'entrée", "Phrasal Verb", "enters a place by force", "Ex: Thieves broke into the museum."),
        ("breaks down", "fondre en larmes, craquer / tomber en panne", "Phrasal Verb", "starts to cry, gets upset / ceases to function", ""),
        ("break her promise", "rompre sa promesse, manquer à sa parole", "Idiome", "not do something she had agreed to do", ""),
        ("breaking", "se briser en morceaux", "Verbe & Expression", "separating into smaller pieces", ""),
        ("breaks her heart", "lui briser le cœur", "Idiome", "makes her feel extremely sad", ""),
        ("dread / dreading", "redouter / redoutant", "Verbe & Expression", "dread = redouter ; dreading = redoutant", "Éprouver une grande inquiétude à l'égard de l'avenir"),
        ("dishwashing (la plonge)", "la plonge / faire la vaisselle", "Vocabulaire", "La tâche de laver la vaisselle (en cuisine ou restaurant)", "Noté phonétiquement: diskwashing"),
        ("underestimated", "sous-estimé", "Vocabulaire", "Évalué en dessous de sa valeur réelle", ""),
        ("livelihoods", "moyens de subsistance, gagne-pain", "Business", "ways of earning money in order to live", ""),
        ("soaring", "montant en flèche, en forte hausse", "Business", "rising quickly", "Ex: soaring prices / soaring inflation"),
        ("plummeting", "en chute libre, s'effondrant brutalement", "Business", "falling quickly and suddenly", "Ex: plummeting sales"),
        ("staggering", "stupéfiant, ahurissant, vertigineux", "Vocabulaire", "very shocking and surprising", "Ex: a staggering amount of money"),
        ("bear the brunt of", "subir de plein fouet, essuyer le plus lourd tribut", "Idiome", "suffer the worst part or effect of something bad or harmful", ""),
        ("plunge / surge", "plonger (chuter rapidement) / bondir (monter en flèche)", "Business", "fall quickly (plunge) / rise quickly (surge)", ""),
        ("outbreaks", "épidémies, flambées soudaines de maladie ou guerre", "Vocabulaire", "sudden occurrences of disease or war", "Ex: viral outbreak"),
        ("passed away", "décédé, s'en est allé (euphémisme)", "Idiome", "died (respectful euphemism)", ""),
        ("spotted", "repéré, aperçu après avoir bien regardé", "Verbe & Expression", "noticed after looking carefully", ""),
    ]
    for term, trans, badge, defn, extra in cards_f6:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-6", badge.lower().replace(" & ", "-").replace(" ", "-")], deck_name=deck6)

    # =========================================================================
    # FICHE 7 : Phrasal Verbs Essentiels
    # =========================================================================
    deck7 = f"{root_deck}::7. Fiche 7 - Phrasal Verbs Essentiels"
    cards_f7 = [
        ("look forward to", "attendre avec impatience, se réjouir d'avance de", "Phrasal Verb", "Anticiper un événement heureux avec plaisir", "Suivi d'un nom ou d'un gérondif en -ing"),
        ("look into", "enquêter sur, examiner attentivement", "Phrasal Verb", "to investigate", "Ex: The inspector promised to look into the matter."),
        ("look over", "inspecter rapidement, jeter un œil attentif", "Phrasal Verb", "to inspect quickly", "Ex: Look over this contract before signing."),
        ("run out of", "être à court de, ne plus avoir de", "Phrasal Verb", "Épuiser la réserve disponible", "Ex: We've run out of fuel."),
        ("run into", "rencontrer par hasard, tomber sur quelqu'un", "Phrasal Verb", "meet someone by chance", "Ex: I ran into my old colleague yesterday."),
        ("run through", "passer rapidement en revue, répéter", "Phrasal Verb", "to examine quickly / rehearse", "Ex: Let's run through the plan one more time."),
        ("to take up", "se mettre à une nouvelle activité / un nouveau hobby", "Phrasal Verb", "to start a new hobby / occupation", "Ex: She decided to take up photography."),
        ("to take in", "assimiler, comprendre pleinement une information", "Phrasal Verb", "to absorb, fully understand an information", "Ex: It was too much news to take in at once."),
        ("take over", "prendre le contrôle, assumer la direction / la responsabilité", "Phrasal Verb", "to assume control or responsibility", "Ex: The vice-president took over the company."),
        ("cut down on", "réduire sa consommation de, diminuer", "Phrasal Verb", "to reduce the amount, consumption", "Ex: Cut down on salt and caffeine."),
        ("cut off", "couper la communication, isoler, interrompre", "Phrasal Verb", "to disconnect, isolate, interrupt", "Ex: They were cut off from the outside world."),
        ("cutting-edge", "de pointe, à l'avant-garde, dernier cri", "Vocabulaire", "highly advanced, state of the art & innovative", "Ex: cutting-edge technology"),
        ("bring about", "provoquer, susciter, amener un changement", "Phrasal Verb", "to cause something to happen", "Ex: The reform brought about major improvements."),
        ("bring up", "soulever un sujet de discussion / élever un enfant", "Phrasal Verb", "to raise a topic or issue for discussion", "Ex: Don't bring up politics at dinner."),
        ("bring together / gather", "rassembler, réunir, synthétiser des éléments", "Phrasal Verb", "to combine, gather or synthesize different elements / data", ""),
        ("to break down", "décomposer, analyser étape par étape", "Phrasal Verb", "to analyse components, separate into small steps", "Décomposer un problème complexe en parties faciles"),
        ("to break through", "franchir un obstacle / faire une percée majeure", "Phrasal Verb", "to overcome an obstacle or make a major technological discovery", "Ex: Scientists broke through a new barrier."),
    ]
    for term, trans, badge, defn, extra in cards_f7:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-7", "phrasal-verb"], deck_name=deck7)

    # =========================================================================
    # FICHE 8 : Droit, Nature & Proverbes
    # =========================================================================
    deck8 = f"{root_deck}::8. Fiche 8 - Droit, Nature & Proverbes"
    cards_f8 = [
        ("undermine", "saper, ébranler, compromettre", "Verbe & Expression", "saper / compromettre", "Affaiblir insidieusement l'autorité ou une fondation"),
        ("exerts relentless force", "exercer une force sans relâche", "Verbe & Expression", "exercer une pression ou contrainte continue sans répit", ""),
        ("energy yield", "rendement énergétique", "Business", "rendement énergétique / production nette d'énergie", ""),
        ("pave the way (for)", "ouvrir la voie à, préparer le terrain", "Idiome", "Faciliter l'arrivée ou le développement de quelque chose", ""),
        ("under the mattress", "sous le matelas (économies cachées)", "Idiome", "sous le matelas (argent liquide dissimulé chez soi)", ""),
        ("scapegoat", "bouc émissaire", "Vocabulaire", "Personne sur laquelle on fait retomber tous les torts d'un groupe", ""),
        ("endowment", "dotation, fonds de dotation", "Business", "Fonds financiers accordés à une institution (ex: université)", ""),
        ("subpoena", "assignation à comparaître (en justice)", "Droit & Justice", "Ordre légal délivré par un tribunal exigeant la présence ou la fourniture de documents", ""),
        ("power line", "ligne électrique (haute tension)", "Vocabulaire", "Câbles acheminant l'électricité", ""),
        ("you wouldn't happen to know...", "vous ne sauriez pas par hasard... / tu ne saurais pas...", "Idiome", "Tournure polie pour demander une information à quelqu'un", ""),
        ("prosecutor", "procureur, magistrat du parquet", "Droit & Justice", "Avocat représentant l'État contre un accusé", ""),
        ("settlement", "accord amiable, transaction, règlement", "Droit & Justice", "accord / arrangement financier clôturant un litige", "Verbe associé : to settle = régler un accord"),
        ("bait", "appât, leurre", "Vocabulaire", "Substance ou promesse utilisée pour attirer et piéger", ""),
        ("lowest rungs on the ladder", "les échelons les plus bas de l'échelle (sociale)", "Idiome", "les échelons les plus bas de l'échelle", ""),
        ("untapped", "inexploité, vierge", "Vocabulaire", "Ressource ou potentiel jamais encore entamé (untapped potential)", ""),
        ("fenlands", "terres marécageuses, marais", "Vocabulaire", "Zone géographique humide et marécageuse", ""),
        ("But for... / If it hadn't been for...", "Sans... / Si ce n'avait été...", "Idiome", "Sans l'intervention de cette circonstance déterminante", "Ex: But for your help, I would have failed."),
        ("paramount (of paramount importance)", "primordial, de première importance, souverain", "Vocabulaire", "of supreme importance", "D'une priorité absolue"),
        ("give way", "céder, s'effondrer sous la pression", "Idiome", "to collapse, yield under pressure", "Céder sous le poids ou la force"),
        ("rodents", "rongeurs", "Vocabulaire", "rongeurs (souris, rats, écureuils, etc.)", ""),
        ("drunk-dial", "téléphoner sous l'emprise de l'alcool", "Idiome", "appel téléphonique impulsif passé en état d'ébriété", ""),
        ("the pot calling the kettle black (the pot accusing the kettle)", "c'est l'hôpital qui se moque de la charité", "Idiome", "Reprocher à autrui un défaut que l'on possède soi-même à l'excès", "Sur la fiche : the pot accusing the kettle"),
        ("water under the bridge", "c'est du passé, de l'histoire ancienne", "Idiome", "c'est de l'histoire ancienne / de l'eau a coulé sous les ponts", "Événements passés oubliés et pardonnés"),
        ("to peel", "éplucher, peler", "Verbe & Expression", "Retirer la peau d'un légume ou d'un fruit", ""),
        ("What a pity!", "Quel dommage !", "Idiome", "Quelle désolation / quel dommage", ""),
        ("pouring (pour out)", "déverser, couler à flot", "Verbe & Expression", "déverser / couler à grands flots (pouring rain = pluie battante)", ""),
        ("filthy", "crasseux, sordide, immonde", "Vocabulaire", "Extrêmement sale ou immoral", ""),
        ("wretches", "misérables, pauvres bougres, malheureux", "Vocabulaire", "Personnes vivant dans une grande misère ou détresse", ""),
        ("wailing", "pleurs, gémissements, lamentations", "Vocabulaire", "Cris et pleurs de douleur ou de deuil (verbe associé : weep = pleurer)", ""),
        ("earnestness", "sérieux, sincérité, ferveur", "Vocabulaire", "Caractère sincère, dévoué et appliqué", ""),
        ("despise", "mépriser, détester profondément", "Verbe & Expression", "mépriser / détester (disregard / loathe)", ""),
    ]
    for term, trans, badge, defn, extra in cards_f8:
        f, b = format_card(term, trans, badge, defn, extra)
        builder.add_card(f, b, tags=["fiche-8", badge.lower().replace(" & ", "-").replace(" ", "-")], deck_name=deck8)

    # Générer le fichier .apkg final
    out_path = Path(output_filename).resolve()
    builder.write_apkg(out_path)
    print(f"Paquet généré avec succès : {out_path} ({len(builder.notes)} cartes)")
    return out_path


if __name__ == "__main__":
    out_file = sys.argv[1] if len(sys.argv) > 1 else "Vocabulaire_Anglais.apkg"
    build_english_deck(out_file)
