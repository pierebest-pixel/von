// Tous les textes du jeu. Ce sont des brouillons : remplace-les par tes mots à toi.
window.TEXTES = {
  // Ce que dit le narrateur (toi) au début, puis quand elle revient te parler.
  intro: [
    "Te voilà enfin. Je t'attendais.",
    "Bienvenue dans notre clairière. Cette nuit, tout ce qu'il y a ici est pour toi.",
    "Tu vois ces grottes ? Chacune cache un cadeau. Certaines mènent chez moi, là où quelque chose t'attend pour de vrai.",
    "Va où tu veux, dans l'ordre que tu veux. Rien n'est fermé.",
    "Et si tu te perds, reviens me voir. Je ne bouge pas d'ici.",
  ],
  parler: [
    "Chaque grotte que tu visites allume une étoile au-dessus d'elle.",
    "Prends ton temps. Je suis là.",
  ],

  // Les 8 grottes. « type » : piece, musee, tickets, bocal ou video.
  grottes: [
    { nom: "La salle blanche", type: "salle" },
    { nom: "Deuxième cadeau", type: "piece", texte: "Cette pièce arrive bientôt." },
    { nom: "Troisième cadeau", type: "piece", texte: "Cette pièce arrive bientôt." },
    { nom: "Quatrième cadeau", type: "piece", texte: "Cette pièce arrive bientôt." },
    { nom: "Le musée de nous deux", type: "musee", texte: "Nos photos arrivent bientôt." },
    { nom: "Les tickets à gratter", type: "tickets" },
    { nom: "Le bocal à mots", type: "bocal" },
    { nom: "Deux lumières", type: "video", texte: "La vidéo arrive bientôt." },
  ],

  // La salle blanche : trois devinettes donnent trois mots, qui lui rappellent sa phrase. Elle va ensuite la redire au tableau.
  salle: {
    accueil: [
      "Tu as vu comme c'est blanc, ici ? Il n'y a que lui, au fond. Et moi.",
      "Il garde quelque chose pour toi. Mais il n'ouvre qu'à un mot de passe.",
      "Ce mot de passe, tu le connais déjà. Je vais juste t'aider à t'en souvenir : trois devinettes, trois mots.",
    ],
    devinettes: [
      { question: "Je pleus sur toi sans un nuage, je te réchauffe sans être un feu, et quand tu me quittes tu es toute neuve. Qui suis-je ?",
        choix: ["La pluie", "La douche", "La mer", "Le soleil"], bon: 1, mot: "douche" },
      { question: "On me marche dessus sans me faire de mal. Je bois ce qui tombe de toi, et pourtant je n'ai jamais soif. Qui suis-je ?",
        choix: ["La serviette", "L'éponge", "Le tapis", "Le sol"], bon: 2, mot: "tapis" },
      { question: "J'ai porté cent ans de feuilles, puis on m'a tout pris. Il me reste mes cercles pour compter mes années. Qui suis-je ?",
        choix: ["L'horloge", "Le livre", "La bague", "La souche"], bon: 3, mot: "souche" },
    ],
    bravo: "Oui. Garde ce mot : « {mot} ».",
    raté: "Non. Écoute encore.",
    après: [
      "Douche. Tapis. Souche.",
      "Ça ne te rappelle rien ? C'est ta phrase. Celle que tu me répètes tout le temps.",
      "Va la lui dire, au fond. Lui, il n'écoute que ça.",
    ],
    rappel: ["Tu as tes trois mots. Va lui dire ta phrase, au fond."],
    tableauFermé: ["Il te regarde. Il attend quelque chose.", "Viens me voir d'abord : je crois savoir ce qu'il veut entendre."],
    consigne: "Touche les morceaux dans l'ordre pour redire ta phrase.",
    // la phrase, en morceaux, dans le bon ordre
    phrase: ["Ordure", "de neuille", "d'hiver,", "quand t'as fini", "ta douche,", "le tapis,", "pose-le", "sur", "la souche."],
    // après la victoire : n est le numéro du cadeau qu'elle a choisi
    victoire: (n) => ["Tu l'as vaincu.", "Tu as choisi le cadeau n° " + n + ".", "Montre-moi cet écran : il est à toi."],
  },

  tickets: [
    "Bon pour un dîner où tu choisis tout, même mon plat.",
    "Bon pour un week-end surprise, rien que nous deux.",
    "Bon pour un massage d'une heure, sans négociation.",
    "Bon pour un mois de vaisselle. Oui, un mois entier.",
    "Joker : tu as raison, et je le dis à voix haute.",
    "Bon pour une soirée film de ton choix. Je ne critique pas.",
  ],

  mots: [
    "Je t'aime, tout simplement.",
    "Ton rire est mon bruit préféré.",
    "Avec toi, même les jours ordinaires me plaisent.",
    "Merci d'être restée les jours où j'étais difficile.",
    "Tu es la première personne à qui j'ai envie de tout raconter.",
    "J'aime la façon dont tu me regardes quand tu crois que je ne te vois pas.",
    "Chez moi, c'est là où tu es.",
    "Tu me rends meilleur sans jamais me le demander.",
    "Je referais tout pareil, juste pour te retrouver.",
    "Tu es belle le matin. Surtout le matin.",
    "Je suis fier de toi, plus que tu ne le crois.",
    "Encore mille ans comme ça, s'il te plaît.",
  ],

  // Elle peut les ouvrir quand elle veut : le titre n'est qu'une invitation.
  enveloppes: [
    { titre: "À ouvrir le jour de ton anniversaire", texte: "Joyeux anniversaire, mon amour. (à écrire)" },
    { titre: "À ouvrir à la Saint-Valentin", texte: "(à écrire)" },
    { titre: "À ouvrir un jour où ça ne va pas", texte: "Respire. Je suis là, et ça va passer. (à écrire)" },
  ],
};
