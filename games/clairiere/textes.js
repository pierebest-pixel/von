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
    { nom: "Premier cadeau", type: "piece", texte: "Cette pièce arrive bientôt." },
    { nom: "Deuxième cadeau", type: "piece", texte: "Cette pièce arrive bientôt." },
    { nom: "Troisième cadeau", type: "piece", texte: "Cette pièce arrive bientôt." },
    { nom: "Quatrième cadeau", type: "piece", texte: "Cette pièce arrive bientôt." },
    { nom: "Le musée de nous deux", type: "musee", texte: "Nos photos arrivent bientôt." },
    { nom: "Les tickets à gratter", type: "tickets" },
    { nom: "Le bocal à mots", type: "bocal" },
    { nom: "Deux lumières", type: "video", texte: "La vidéo arrive bientôt." },
  ],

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
