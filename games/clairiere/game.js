import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";
import { scene, camera, renderer, grottes, obstacles, allumer, animer, cible, LIMITE } from "./decor.js";
import { salle, SALLE, cinématique, animerCiné } from "./salle.js";
import { combat } from "./combat.js";

const T = window.TEXTES;
const $ = (id) => document.getElementById(id);
const vues = new Set(JSON.parse(localStorage.getItem("clairiere:vues") || "[]"));
allumer(vues);

// ---------- personnages ----------
const horloge = new THREE.Clock();
let elle, lui;
function poser(obj, hauteur) {            // met le modèle à l'échelle, pieds au sol, dans un groupe
  const b = new THREE.Box3().setFromObject(obj);
  const k = hauteur / (b.max.y - b.min.y);
  obj.scale.multiplyScalar(k);
  obj.position.y -= b.min.y * k;
  obj.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  const g = new THREE.Group();
  g.add(obj);
  scene.add(g);
  return g;
}
const loader = new GLTFLoader();
const [gElle, gLui, gArme] = await Promise.all([loader.loadAsync("elle.glb"), loader.loadAsync("lui.glb"), loader.loadAsync("arme.glb")]);
elle = poser(gElle.scene, 1.72);
const départ = new URLSearchParams(location.search);   // ?x=..&z=.. : point de départ, pour les captures
elle.position.set(+départ.get("x") || 0, 0, +départ.get("z") || 8.5);
// Chaque personnage a ses animations, nommées dans le fichier. « jouer » installe une animation de fond qui tourne en boucle ;
// « geste » en joue une seule fois par-dessus (un salut, un rire), puis le fond reprend. Le visage cligne et sourit tout seul.
function animateur(gltf) {
  const mixer = new THREE.AnimationMixer(gltf.scene), actions = {}, visages = [];
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  gltf.scene.traverse((o) => { if (o.morphTargetDictionary) visages.push(o); });
  let courante = null, enGeste = null, clin = 0, prochainClin = 2 + Math.random() * 3, sourire = 0;
  const passer = (a) => {
    if (a === courante) return;
    if (courante) { a.reset().fadeIn(0.25).play(); courante.fadeOut(0.25); }
    else a.reset().play();      // la toute première : sans fondu, sinon on voit un instant la pose bras en croix
    courante = a;
  };
  mixer.addEventListener("finished", (e) => { if (e.action === enGeste) enGeste = null; });
  return {
    mixer,
    jouer(nom) { const a = actions[nom]; if (a && !enGeste) { a.setLoop(THREE.LoopRepeat, Infinity); passer(a); } },
    geste(nom) {
      const a = actions[nom];
      if (!a || enGeste) return;
      a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
      enGeste = a; passer(a);
    },
    couper() { enGeste = null; },
    rythme(nom, k) { if (actions[nom]) actions[nom].timeScale = k; },   // accélère une animation
    vivre(dt, sourit) {
      mixer.update(dt);
      prochainClin -= dt;
      if (prochainClin < 0) { clin = 0.16; prochainClin = 2.2 + Math.random() * 3.5; }
      clin = Math.max(0, clin - dt);
      sourire += ((sourit ? 1 : 0) - sourire) * Math.min(1, dt * 3);
      for (const v of visages) {
        const d = v.morphTargetDictionary;
        if (d.Clignement !== undefined) v.morphTargetInfluences[d.Clignement] = clin > 0 ? Math.sin(Math.PI * (1 - clin / 0.16)) : 0;
        if (d.Sourire !== undefined) v.morphTargetInfluences[d.Sourire] = sourire;
      }
    },
  };
}
// Sans décor qui se reflète, le métal poli rend noir : on le garde satiné.
for (const g of [gElle, gLui]) g.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = Math.min(m.metalness, 0.25); m.roughness = Math.max(m.roughness, 0.45); } });
const animElle = animateur(gElle), animLui = animateur(gLui);
animElle.rythme("course", 1.74);
animElle.rythme("sprint", 1.25);   // la foulée suit la vitesse, sinon les pieds glissent
animElle.jouer("repos");
animLui.jouer("repos");
lui = poser(gLui.scene, 1.86);
lui.position.set(-2.4, 0, 2.2);
$("chargement").hidden = true;

// ---------- l'arme : rangée dans l'étui de sa cuisse gauche, puis en main quand elle vise ----------
const arme = gArme.scene;
arme.traverse((o) => { o.castShadow = true; if (o.isMesh) for (const m of [].concat(o.material)) m.metalness = Math.min(m.metalness, 0.3); });
const os = (nom) => { let r = null; gElle.scene.traverse((o) => { if (o.isBone && o.name === nom) r = o; }); return r; };
const cuisse = os("ThighL"), main = os("HandL");
const prises = {};                        // où tient l'arme : dans l'étui, ou dans la main
{
  // Elle est encore bras en croix, immobile : c'est le moment de mesurer où poser l'arme sur chaque os.
  elle.updateWorldMatrix(true, true);
  const k = gElle.scene.scale.x, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const poserArme = (parent, position, bx, by, bz) => {
    arme.position.copy(position);
    arme.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, by, bz));
    arme.scale.setScalar(k);
    scene.add(arme);
    parent.attach(arme);
    return { parent, p: arme.position.clone(), q: arme.quaternion.clone(), s: arme.scale.clone() };
  };
  // dans l'étui : canon vers le bas, crosse qui dépasse vers l'arrière
  prises.étui = poserArme(cuisse, gElle.scene.localToWorld(V(0.208, 0.715, -0.012)), V(1, 0, 0), V(0, 0, 1), V(0, -1, 0));
  // dans la main gauche : canon dans l'axe du bras, dessus de l'arme côté pouce
  prises.main = poserArme(main, main.getWorldPosition(V()).add(V(0.132 * k, 0.004 * k, 0.066 * k)), V(0, 1, 0), V(0, 0, 1), V(1, 0, 0));
}
let enMain = true;
function tenir(où) {
  const t = prises[où];
  t.parent.add(arme);
  arme.position.copy(t.p); arme.quaternion.copy(t.q); arme.scale.copy(t.s);
  enMain = où === "main";
}
tenir("étui");
// Le tir se joue avec les deux bras seulement : on ne garde que leurs os dans les quatre animations de l'arme,
// pour que les jambes et le buste continuent de marcher, de courir ou de respirer en dessous.
const BRAS_GAUCHE = /^(Clavicle|UpperArm|Forearm|Hand|Phalange_\d_\d)[LR]\./;
const brasSeul = (nom, boucle) => {
  const c = gElle.animations.find((a) => a.name === nom).clone();
  c.tracks = c.tracks.filter((t) => BRAS_GAUCHE.test(t.name));
  const a = animElle.mixer.clipAction(c);
  a.setLoop(boucle ? THREE.LoopRepeat : THREE.LoopOnce, boucle ? Infinity : 1);
  return a;
};
const actVise = brasSeul("vise", true), actTir = brasSeul("tir", false), actDég = brasSeul("degaine", false), actRen = brasSeul("rengaine", false);
for (const a of [actDég, actRen]) a.clampWhenFinished = true;
// rangée -> dégaine (la main va à l'étui, sort l'arme, l'autre main la rejoint) -> vise -> rengaine -> rangée
let état = "rangée", tÉtat = 0, brasCourant = null;
const DURÉE_GESTE = 16 / 30;
function passer(vers) {
  état = vers; tÉtat = 0;
  brasCourant = { dégaine: actDég, vise: actVise, rengaine: actRen }[vers] || null;
  for (const a of [actVise, actDég, actRen]) if (a !== brasCourant) a.setEffectiveWeight(0);
  if (brasCourant) brasCourant.reset().setEffectiveWeight(0).play();
}

// ---------- cibles : des pointes de glace qui encaissent 20 points par rayon ----------
const PV_MAX = 60, DÉGÂTS = 20;
const cibles = [[-9, -6], [9, -6], [-12.5, 3], [12.5, 3], [-5, -11.5], [5, -11.5]].map(([x, z]) => {
  const groupe = cible(x, z), barre = document.createElement("div"), jauge = document.createElement("i");
  barre.className = "pv"; barre.hidden = true; barre.append(jauge); document.body.append(barre);
  const obstacle = { x, z, r: 1 };
  obstacles.push(obstacle);
  return { groupe, centre: new THREE.Vector3(x, 0.75, z), rayon: 0.95, pv: PV_MAX, retour: 0, barre, jauge, obstacle };
});
const texEclat = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(190,240,255,.6)"); g.addColorStop(1, "rgba(120,220,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const lumière = (opts) => new THREE.SpriteMaterial({ map: texEclat, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, ...opts });
// Un rayon : un trait de lumière de la bouche du canon jusqu'à l'impact, qui s'éteint en un dixième de seconde.
const rayons = Array.from({ length: 5 }, () => {
  const g = new THREE.Group(), geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const dedans = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false }));
  const dehors = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x4fdcff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  dedans.scale.set(0.018, 0.018, 1); dehors.scale.set(0.07, 0.07, 1);
  const bouche = new THREE.Sprite(lumière({ color: 0xbff3ff })), impact = new THREE.Sprite(lumière({ color: 0xbff3ff }));
  g.add(dedans, dehors); g.visible = false; bouche.visible = impact.visible = false;
  scene.add(g, bouche, impact);
  return { g, dedans, dehors, bouche, impact, vie: 0 };
});
const éclats = [];                        // gerbes de glace quand une cible cède
function gerbe(centre) {
  const n = 46, p = new Float32Array(n * 3), v = [];
  for (let i = 0; i < n; i++) { p.set([centre.x, centre.y, centre.z], i * 3); v.push(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).multiplyScalar(5.5)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: texEclat, size: 0.55, color: 0xcff4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pts.frustumCulled = false; scene.add(pts);
  éclats.push({ pts, v, vie: 0.9 });
}
function chiffre(point, texte) {            // le « −20 » qui s'envole de l'impact
  const e = document.createElement("div");
  e.className = "degat"; e.textContent = texte;
  const q = point.clone().project(camera);
  e.style.left = (q.x + 1) / 2 * innerWidth + "px"; e.style.top = (1 - q.y) / 2 * innerHeight + "px";
  document.body.append(e);
  setTimeout(() => e.remove(), 800);
}
let libre = 0;
function tirer(direction) {
  const départ = arme.localToWorld(new THREE.Vector3(0, 0.022, 0.185)), dir = direction.clone();
  // elle vise un peu pour elle : si une cible est presque dans l'axe, le rayon part vers elle
  const visables = lieu === "dehors" ? cibles : [];
  let mieux = null, angle = 0.26;
  for (const c of visables) {
    if (c.pv <= 0) continue;
    const vers = c.centre.clone().sub(départ), d = vers.length(), a = vers.normalize().angleTo(direction);
    if (d < 45 && a < angle) { angle = a; mieux = vers; }
  }
  if (mieux) dir.copy(mieux);
  let portée = lieu === "dehors" ? 45 : 22, touchée = null;
  for (const c of visables) {
    if (c.pv <= 0) continue;
    const t = c.centre.clone().sub(départ).dot(dir);
    if (t > 0 && t < portée && départ.clone().addScaledVector(dir, t).distanceTo(c.centre) < c.rayon) { portée = t - c.rayon * 0.5; touchée = c; }
  }
  const fin = départ.clone().addScaledVector(dir, portée), r = rayons[libre++ % rayons.length];
  r.g.position.copy(départ); r.g.lookAt(fin); r.g.scale.set(1, 1, portée); r.g.visible = true; r.vie = 0.13;
  r.bouche.position.copy(départ); r.bouche.visible = true;
  r.impact.position.copy(fin); r.impact.visible = !!touchée;
  actTir.reset().setEffectiveWeight(70).play();
  if (touchée) {
    touchée.pv -= DÉGÂTS;
    chiffre(fin, "−" + DÉGÂTS);
    if (touchée.pv <= 0) { touchée.groupe.visible = false; touchée.obstacle.r = 0; touchée.retour = 14; gerbe(touchée.centre); }
  }
}

// ---------- commandes : un doigt posé sur l'écran la fait avancer, le glisser tourne la caméra ; sprint à gauche, tirer à droite ----------
const dir = new THREE.Vector2();          // déplacement voulu : x = vers la droite de l'écran, y = vers le fond
let force = 0;                            // de 0 à 1 : un petit geste du doigt = elle marche, un grand = elle court
const vue = new THREE.Vector2();          // joystick de droite : x tourne, y monte ou descend
let sprinte = false, tire = false, lacet = 0, plongée = 0.2;
const touches = new Set();
let origine = null, doigtGauche = null, doigtDroit = null;
const toile = $("scene");
toile.addEventListener("pointerdown", (e) => {
  if (doigtGauche !== null) return;
  doigtGauche = e.pointerId; origine = { x: e.clientX, y: e.clientY }; toile.setPointerCapture(e.pointerId);
  dir.set(0, 1); force = 1;                 // le doigt posé : elle court droit devant, là où regarde la caméra
});
toile.addEventListener("pointermove", (e) => {
  if (e.pointerId !== doigtGauche) return;
  lacet -= (e.clientX - origine.x) * 0.0065;                                              // glisser tourne la caméra, donc la dirige
  plongée = Math.min(1.05, Math.max(-0.06, plongée + (e.clientY - origine.y) * 0.004));   // doigt vers le bas : la caméra monte
  origine = { x: e.clientX, y: e.clientY };
});
const lâcher = (e) => { if (e.pointerId !== doigtGauche) return; doigtGauche = null; origine = null; dir.set(0, 0); force = 0; };
toile.addEventListener("pointerup", lâcher);
toile.addEventListener("pointercancel", lâcher);
const manche = $("camera"), pouce = $("pouce");
const pencher = (e) => {
  const r = manche.getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  vue.set(x, -y);
  pouce.style.transform = `translate(${x * 32}px, ${y * 32}px)`;
};
manche.addEventListener("pointerdown", (e) => { doigtDroit = e.pointerId; manche.setPointerCapture(e.pointerId); pencher(e); e.preventDefault(); });
manche.addEventListener("pointermove", (e) => { if (e.pointerId === doigtDroit) pencher(e); });
const redresser = (e) => { if (e.pointerId !== doigtDroit) return; doigtDroit = null; vue.set(0, 0); pouce.style.transform = ""; };
manche.addEventListener("pointerup", redresser);
manche.addEventListener("pointercancel", redresser);
for (const [id, régler] of [["sprint", (v) => { sprinte = v; }], ["tirer", (v) => { tire = v; }]]) {
  const b = $(id);
  b.addEventListener("pointerdown", (e) => { régler(true); b.setPointerCapture(e.pointerId); b.classList.add("tenu"); e.preventDefault(); });
  for (const fin of ["pointerup", "pointercancel"]) b.addEventListener(fin, () => { régler(false); b.classList.remove("tenu"); });
}
// au clavier : flèches pour bouger, Maj pour sprinter, Espace pour tirer, I J K L pour la caméra
const auClavier = () => {
  const a = (t) => (touches.has(t) ? 1 : 0);
  dir.set(a("ArrowRight") - a("ArrowLeft"), a("ArrowUp") - a("ArrowDown")).normalize();
  force = dir.lengthSq() ? 1 : 0;
  sprinte = !!a("Shift"); tire = !!a(" ");
  if (doigtDroit === null) vue.set(a("l") - a("j"), a("k") - a("i"));
};
addEventListener("keydown", (e) => { touches.add(e.key); auClavier(); if (e.key === " ") e.preventDefault(); });
addEventListener("keyup", (e) => { touches.delete(e.key); auClavier(); });

// ---------- dialogue ----------
let répliques = null, ensuite = null, question = false;
function dire(lignes, puis = null) {          // « puis » : ce qui se passe quand il a fini de parler
  répliques = lignes.slice(); ensuite = puis; question = false;
  $("replique").textContent = répliques.shift();
  $("choix").hidden = true; $("suite").hidden = false;
  $("dialogue").hidden = false;
  $("agir").hidden = true;
}
function demander(texte, choix, répondre) {     // il pose une question : elle touche une des réponses
  répliques = []; ensuite = null; question = true;
  $("replique").textContent = texte;
  $("suite").hidden = true;
  const c = $("choix");
  c.replaceChildren();
  choix.forEach((libellé, i) => { const b = balise("button", libellé, c); b.onclick = (e) => { e.stopPropagation(); répondre(i); }; });
  c.hidden = false;
  $("dialogue").hidden = false;
  $("agir").hidden = true;
}
$("dialogue").addEventListener("click", () => {
  if (question) return;
  if (répliques.length) { $("replique").textContent = répliques.shift(); return; }
  const puis = ensuite;
  répliques = null; ensuite = null; $("dialogue").hidden = true;
  if (puis) puis();
});

// ---------- la salle blanche : les devinettes, puis la phrase à redire au tableau ----------
let lieu = "dehors";
const mots = new Set(JSON.parse(localStorage.getItem("clairiere:mots") || "[]"));
const dehors = { elle: new THREE.Vector3(), lui: new THREE.Vector3() };
function entrerSalle() {
  lieu = "salle";
  dehors.elle.copy(elle.position); dehors.lui.copy(lui.position);
  salle.add(elle, lui);
  for (const r of rayons) salle.add(r.g, r.bouche, r.impact);
  for (const c of cibles) c.barre.hidden = true;
  elle.position.set(SALLE.entrée[0], 0, SALLE.entrée[1]); elle.rotation.y = Math.PI;
  lui.position.set(SALLE.lui[0], 0, SALLE.lui[1]); lui.rotation.y = 0;
  lacet = 0; plongée = 0.16;
}
function sortirSalle() {
  lieu = "dehors";
  scene.add(elle, lui);
  for (const r of rayons) scene.add(r.g, r.bouche, r.impact);
  elle.position.copy(dehors.elle); lui.position.copy(dehors.lui);
}
function parlerSalle() {
  const D = T.salle.devinettes;
  const poser = () => {
    const k = D.findIndex((_, i) => !mots.has(i));
    if (k < 0) return dire(T.salle.après);
    demander(D[k].question, D[k].choix, (i) => {
      if (i !== D[k].bon) return dire([T.salle.raté], poser);
      mots.add(k);
      localStorage.setItem("clairiere:mots", JSON.stringify([...mots]));
      dire([T.salle.bravo.replace("{mot}", D[k].mot)], poser);
    });
  };
  if (mots.size >= D.length) dire(T.salle.rappel);
  else if (mots.size === 0) dire(T.salle.accueil, poser);
  else poser();
}
function lancerCombat(essai) {                  // dans le tableau, puis le panneau qui dit quel cadeau elle a choisi
  ouvert = true;
  $("manette").hidden = true; $("agir").hidden = true;
  combat(Von.sound, essai, (n) => {
    const c = $("contenu");
    $("titre").textContent = "Le Père Noël";
    c.replaceChildren();
    for (const ligne of T.salle.victoire(n)) balise("p", ligne, c);
    $("panneau").hidden = false;
  });
}
function direLaPhrase() {                       // devant le tableau : les morceaux en désordre, à toucher dans l'ordre
  ouvert = true;
  $("titre").textContent = "Le mot de passe";
  const c = $("contenu"), bonne = T.salle.phrase;
  c.replaceChildren();
  balise("p", T.salle.consigne, c);
  const dite = balise("div", "", c), tas = balise("div", "", c);
  dite.id = "dite"; tas.id = "morceaux";
  let rang = 0;
  const ordre = bonne.map((m, i) => i).sort(() => Math.random() - 0.5);
  const boutons = ordre.map((i) => {
    const b = balise("button", bonne[i], tas);
    b.onclick = () => {
      if (i !== rang) {                         // un faux pas : tout s'efface, elle recommence
        rang = 0; dite.textContent = ""; dite.className = "faux";
        setTimeout(() => { dite.className = ""; }, 400);
        boutons.forEach((x) => { x.disabled = false; });
        return;
      }
      b.disabled = true; rang++;
      dite.textContent = bonne.slice(0, rang).join(" ");
      if (rang === bonne.length) setTimeout(() => {
        $("panneau").hidden = true;
        $("manette").hidden = true; $("agir").hidden = true;
        cinématique(Von.sound, camera, () => lancerCombat(false));   // le tableau s'ouvre : le combat
      }, 700);
    };
    return b;
  });
  $("panneau").hidden = false;
  $("panneau").scrollTop = 0;
  $("agir").hidden = true;
}

// ---------- panneaux des grottes ----------
// La date du jour. ?date=2027-02-14 la remplace, pour essayer les lettres et la boîte sans attendre.
const aujourdhui = () => (départ.get("date") ? new Date(départ.get("date") + "T12:00") : new Date());
// Le 1er janvier 2027 est un vendredi : la semaine 0 va du 1er au 3, puis chaque lundi en ouvre une nouvelle (52 = du 27 au 31 décembre).
const semaineDe = (d) => Math.floor((Math.round((new Date(2027, d.getMonth(), d.getDate()) - new Date(2027, 0, 1)) / 864e5) + 4) / 7);
const enClair = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
function balise(nom, texte, parent) {
  const e = document.createElement(nom);
  if (texte) e.textContent = texte;
  if (parent) parent.append(e);
  return e;
}
function ticket(texte, parent) {
  const t = balise("div", texte, parent);
  t.className = "ticket";
  const c = balise("canvas", "", t);
  c.width = 400; c.height = 110;
  const x = c.getContext("2d");
  const or = x.createLinearGradient(0, 0, 400, 110);          // la pellicule : une feuille d'or brossé
  for (const [k, c_] of [[0, "#8a6420"], [0.25, "#f3dc9c"], [0.45, "#b98a2e"], [0.7, "#f7e7b4"], [1, "#8a6420"]]) or.addColorStop(k, c_);
  x.fillStyle = or; x.fillRect(0, 0, 400, 110);
  x.strokeStyle = "rgba(255,255,255,.1)"; for (let k = -110; k < 400; k += 7) { x.beginPath(); x.moveTo(k, 110); x.lineTo(k + 110, 0); x.stroke(); }
  x.strokeStyle = "rgba(60,40,6,.5)"; x.strokeRect(9.5, 9.5, 381, 91);
  x.fillStyle = "#3a2806"; x.font = "600 15px sans-serif"; x.textAlign = "center"; x.letterSpacing = "5px";
  x.fillText("✦  GRATTE ICI  ✦", 200, 61);
  x.globalCompositeOperation = "destination-out";
  const gratter = (e) => {
    if (!e.buttons && e.pointerType === "mouse") return;
    const r = c.getBoundingClientRect();
    x.beginPath();
    x.arc((e.clientX - r.left) * 400 / r.width, (e.clientY - r.top) * 110 / r.height, 24, 0, 7);
    x.fill();
  };
  c.addEventListener("pointerdown", gratter);
  c.addEventListener("pointermove", gratter);
}
const contenus = {
  tickets(c) { T.tickets.forEach((t) => ticket(t, c)); },
  // La boîte à mots : un mot par semaine, et un seul, du 1er janvier au 31 décembre 2027. Les lettres s'ouvrent à leur date.
  bocal(c) {
    const jour = aujourdhui(), tirés = JSON.parse(localStorage.getItem("clairiere:semaines") || "{}");
    const rang = semaineDe(jour);                  // 0 du 1er au 3 janvier, puis une de plus chaque lundi, jusqu'à 52
    const depuis = (n) => "semaine du " + new Date(2027, 0, Math.max(1, 1 + n * 7 - 4)).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    const montrer = (n, parent) => { const p = balise("div", T.mots[n % T.mots.length], parent); p.className = "papier"; balise("small", "Mot n° " + (n + 1) + " sur 53 · " + depuis(n), p); };
    const zone = balise("div", "", c);
    if (jour.getFullYear() < 2027) balise("p", T.boîte.avant, zone);
    else if (jour.getFullYear() > 2027) balise("p", T.boîte.après, zone);
    else if (rang in tirés) { montrer(rang, zone); if (rang < 52) balise("p", T.boîte.demain, zone).className = "note"; }
    else {
      balise("p", T.boîte.invite, zone);
      balise("button", "Tirer le mot de la semaine", zone).onclick = () => {
        tirés[rang] = 1; localStorage.setItem("clairiere:semaines", JSON.stringify(tirés));
        zone.replaceChildren(); montrer(rang, zone); if (rang < 52) balise("p", T.boîte.demain, zone).className = "note";
      };
    }
    const anciens = Object.keys(tirés).map(Number).filter((n) => n !== rang || jour.getFullYear() !== 2027).sort((x, y) => y - x);
    if (anciens.length) {                           // les mots déjà tirés restent à elle
      balise("p", "Tes mots", c).className = "note";
      for (const n of anciens) montrer(n, c);
    }
    balise("p", "Les lettres", c).className = "note";
    const lues = new Set(JSON.parse(localStorage.getItem("clairiere:lettres") || "[]"));
    T.enveloppes.forEach((env, n) => {
      const date = env.ouvre && new Date(env.ouvre + "T00:00"), scellée = date && jour < date;
      const l = balise("div", "", c), sceau = balise("div", "", l), texte = balise("div", "", l);
      l.className = "lettre" + (scellée ? " scellee" : lues.has(n) ? " brisee" : ""); sceau.className = "sceau";
      balise("b", env.titre, texte);
      balise("small", scellée ? "Scellée jusqu'au " + enClair(date) : "Touche pour l'ouvrir", texte);
      if (scellée) return;
      let feuille = null;
      l.onclick = () => {
        if (feuille) { feuille.remove(); feuille = null; return; }
        feuille = balise("div", env.texte, null); feuille.className = "papier"; l.after(feuille);
        l.classList.add("brisee"); lues.add(n); localStorage.setItem("clairiere:lettres", JSON.stringify([...lues]));
      };
    });
  },
};
let ouvert = false;
let dernier = "";
function entrer(g) {
  dernier = g.def.type;
  if (g.def.type === "salle") {
    vues.add(g.i); localStorage.setItem("clairiere:vues", JSON.stringify([...vues])); allumer(vues);
    return entrerSalle();
  }
  ouvert = true;
  for (const c of cibles) c.barre.hidden = true;
  vues.add(g.i);
  localStorage.setItem("clairiere:vues", JSON.stringify([...vues]));
  allumer(vues);
  $("titre").textContent = g.def.nom;
  const c = $("contenu");
  c.replaceChildren();
  if (contenus[g.def.type]) contenus[g.def.type](c); else balise("p", g.def.texte, c);
  $("panneau").hidden = false;
  $("panneau").scrollTop = 0;
  $("agir").hidden = true;
}
$("retour").onclick = () => { if (lieu === "dehors") animLui.geste("applaudit"); if (dernier === "tickets") animElle.geste("rire"); ouvert = false; images = 0; depuis = performance.now(); $("panneau").hidden = true; };

// ---------- boucle ----------
let cible_ = null;     // ce que le bouton d'action déclenche
$("agir").onclick = () => { if (cible_) cible_(); };
let pause = false, images = 0, depuis = performance.now();
let attente = 0, seuil = 6, attenteLui = 0, seuilLui = 9, salué = false, dégainée = 0, visée = 0, cadence = 0;
Von.onPause(() => { pause = true; });
Von.onResume(() => { pause = false; images = 0; depuis = performance.now(); horloge.getDelta(); });

renderer.setAnimationLoop(() => {
  const dt = Math.min(horloge.getDelta(), 0.05);
  if (animerCiné(camera)) {                      // la scène du tableau tient la caméra : les personnages continuent de respirer
    animElle.vivre(dt, false); animLui.vivre(dt, false);
    renderer.render(salle, camera);
    return;
  }
  if (pause || ouvert) return;
  // Si le téléphone peine, on baisse la finesse de l'image plutôt que la fluidité.
  if (++images === 120) {
    const fps = 120000 / (performance.now() - depuis);
    if (fps < 40 && renderer.getPixelRatio() > 1) renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.5));
    images = 0; depuis = performance.now();
  }
  // la caméra tourne autour d'elle avec le joystick de droite
  lacet -= vue.x * 2.3 * dt;
  plongée = Math.min(1.05, Math.max(-0.06, plongée + vue.y * 1.3 * dt));
  const devant = new THREE.Vector3(-Math.sin(lacet), 0, -Math.cos(lacet));       // là où regarde la caméra, à plat
  // elle se déplace par rapport à la caméra ; le bouton sprint la lance droit devant elle
  const veut = dir.lengthSq() > 0;
  let mx = Math.cos(lacet) * dir.x + devant.x * dir.y, mz = -Math.sin(lacet) * dir.x + devant.z * dir.y;
  if (sprinte && !veut) { mx = Math.sin(elle.rotation.y); mz = Math.cos(elle.rotation.y); }
  const bouge = !répliques && (veut || sprinte);
  const allure = sprinte ? "sprint" : force > 0.5 ? "course" : "marche";
  const vitesse = { sprint: 11.5, course: 7.7, marche: 1.6 }[allure];           // accordées aux foulées, pour que les pieds ne glissent pas
  const tourner = (vers, raideur) => { elle.rotation.y += Math.atan2(Math.sin(vers - elle.rotation.y), Math.cos(vers - elle.rotation.y)) * Math.min(1, dt * raideur); };
  if (bouge) {
    const p = elle.position;
    p.x += mx * vitesse * dt;
    p.z += mz * vitesse * dt;
    if (lieu === "salle") {
      p.x = Math.max(-SALLE.couloir, Math.min(SALLE.couloir, p.x));     // elle reste sur le tapis, entre les cordons
      p.z = Math.max(SALLE.zFond, Math.min(SALLE.zPorte, p.z));
    } else if (p.length() > LIMITE) p.setLength(LIMITE);
    for (const o of lieu === "salle" ? [{ x: lui.position.x, z: lui.position.z, r: 0.75 }] : obstacles) {          // on ne traverse ni la glace ni les cibles
      const dx = p.x - o.x || 0.05, dz = p.z - o.z, d = Math.hypot(dx, dz);      // pile en face, on glisse quand même sur le côté
      if (d < o.r) { p.x = o.x + dx / d * o.r; p.z = o.z + dz / d * o.r; }
    }
    animElle.couper();
    attente = 0;
  }
  // le tir : elle dégaine, se tourne vers là où regarde la caméra, et tire tant que le bouton est tenu
  if (tire && !répliques) {
    dégainée = 2.4; animElle.couper(); attente = 0;
    if (état === "rangée" || état === "rengaine") passer("dégaine");
  }
  dégainée -= dt; tÉtat += dt;
  if (état === "dégaine") {
    if (tÉtat > 0.19 && !enMain) tenir("main");          // l'instant où ses doigts se referment sur la crosse
    if (tÉtat >= DURÉE_GESTE) passer("vise");
  } else if (état === "vise") {
    if (dégainée <= 0) passer("rengaine");
  } else if (état === "rengaine") {
    if (tÉtat > 0.36 && enMain) tenir("étui");
    if (tÉtat >= DURÉE_GESTE) passer("rangée");
  }
  // les bras de l'arme prennent le dessus sur l'animation du corps, avec un court fondu à l'entrée et à la sortie
  if (brasCourant) brasCourant.setEffectiveWeight(30 * Math.max(0, Math.min(1, état === "dégaine" ? tÉtat / 0.1 : état === "rengaine" ? (DURÉE_GESTE - tÉtat) / 0.1 : 1)));
  if (état !== "rangée") tourner(Math.atan2(devant.x, devant.z), 14);
  else if (bouge) tourner(Math.atan2(mx, mz), 11);    // elle se tourne vers sa direction au lieu de pivoter d'un coup
  cadence -= dt;
  if (tire && !répliques && état === "vise" && tÉtat > 0.08 && cadence <= 0) { cadence = 0.27; tirer(devant); }
  const écartLui = lui.position.distanceTo(elle.position), près = écartLui < 4.2;
  if (!bouge && !répliques && état === "rangée") {   // à l'arrêt, elle ne reste pas figée : un regard, la nuque, un étirement
    attente += dt;
    if (attente > seuil) { animElle.geste(["regard", "nuque", "regard", "etire"][Math.floor(Math.random() * 4)]); attente = 0; seuil = 7 + Math.random() * 7; }
  }
  if (près && !salué && !répliques) { salué = true; animLui.geste("salut"); if (!bouge && état === "rangée") animElle.geste("salut"); }
  if (répliques) animLui.couper();
  else if ((attenteLui += dt) > seuilLui) { animLui.geste("regard"); attenteLui = 0; seuilLui = 11 + Math.random() * 9; }
  animElle.jouer(bouge ? allure : "repos");
  animLui.jouer(répliques ? "parle" : "repos");
  animElle.vivre(dt, près || !!répliques);
  animLui.vivre(dt, près);
  const versElle = Math.atan2(elle.position.x - lui.position.x, elle.position.z - lui.position.z);
  lui.rotation.y += Math.atan2(Math.sin(versElle - lui.rotation.y), Math.cos(versElle - lui.rotation.y)) * Math.min(1, dt * 4);

  const recul = 7.9 * Math.cos(plongée);
  camera.position.set(elle.position.x - devant.x * recul, Math.max(0.5, 1.9 + 7.9 * Math.sin(plongée)), elle.position.z - devant.z * recul);
  if (lieu === "salle") {                        // la caméra reste à l'intérieur des murs
    camera.position.x = Math.max(-8.6, Math.min(8.6, camera.position.x));
    camera.position.z = Math.max(-14.5, Math.min(14.5, camera.position.z));
    camera.position.y = Math.min(8.5, camera.position.y);
  }
  camera.lookAt(elle.position.x, 2.2, elle.position.z);
  if (lieu === "dehors") animer(horloge.elapsedTime, dt, elle.position);

  // rayons, gerbes de glace, cibles
  for (const r of rayons) {
    if (r.vie <= 0) continue;
    r.vie -= dt;
    const f = Math.max(0, r.vie / 0.13);
    r.dedans.material.opacity = f; r.dehors.material.opacity = f * 0.8;
    r.bouche.material.opacity = r.impact.material.opacity = f;
    r.bouche.scale.setScalar(0.9 + (1 - f) * 0.5); r.impact.scale.setScalar(1.2 + (1 - f) * 1.6);
    if (r.vie <= 0) r.g.visible = r.bouche.visible = r.impact.visible = false;
  }
  for (let i = éclats.length - 1; i >= 0; i--) {
    const e = éclats[i], P = e.pts.geometry.attributes.position;
    e.vie -= dt;
    for (let k = 0; k < P.count; k++) { e.v[k].y -= 9 * dt; P.setXYZ(k, P.getX(k) + e.v[k].x * dt, Math.max(0.05, P.getY(k) + e.v[k].y * dt), P.getZ(k) + e.v[k].z * dt); }
    P.needsUpdate = true;
    e.pts.material.opacity = Math.max(0, e.vie / 0.9);
    if (e.vie <= 0) { scene.remove(e.pts); e.pts.geometry.dispose(); éclats.splice(i, 1); }
  }
  for (const c of lieu === "dehors" ? cibles : []) {
    if (c.pv <= 0 && (c.retour -= dt) <= 0) { c.pv = PV_MAX; c.groupe.visible = true; c.obstacle.r = 1; }
    const blessée = c.pv > 0 && c.pv < PV_MAX;
    c.barre.hidden = !blessée;
    if (blessée) {
      const q = c.centre.clone().setY(2.1).project(camera);
      c.barre.hidden = q.z > 1;
      c.barre.style.left = (q.x + 1) / 2 * innerWidth + "px"; c.barre.style.top = (1 - q.y) / 2 * innerHeight + "px";
      c.jauge.style.width = c.pv / PV_MAX * 100 + "%";
    }
  }
  $("manette").hidden = !!répliques;

  // bouton d'action : la grotte ou le narrateur le plus proche
  cible_ = null;
  let libellé = "";
  const proche = lieu === "dehors" && grottes.find((g) => g.pos.distanceTo(elle.position) < 7.2);
  if (proche) { cible_ = () => entrer(proche); libellé = "Entrer : " + proche.def.nom; }
  else if (écartLui < 3) { cible_ = () => (lieu === "salle" ? parlerSalle() : dire(T.parler)); libellé = "Lui parler"; }
  else if (lieu === "salle" && elle.position.z < SALLE.zTableau) {
    const prête = mots.size >= T.salle.devinettes.length;
    cible_ = () => (prête ? direLaPhrase() : dire(T.salle.tableauFermé));
    libellé = prête ? "Dire le mot de passe" : "Regarder le tableau";
  } else if (lieu === "salle" && elle.position.z > SALLE.zSortie) { cible_ = sortirSalle; libellé = "Sortir"; }
  $("agir").hidden = !cible_ || !!répliques;
  if (cible_) $("agir").textContent = libellé;

  renderer.render(lieu === "salle" ? salle : scene, camera);
});

if (départ.get("salle") || départ.get("combat")) entrerSalle();
if (départ.get("combat")) lancerCombat(true);       // ?combat=1 : droit au combat, pour les réglages (le choix du cadeau n'est pas retenu)
if (false) entrerSalle();            // ?salle=1 : arriver directement dans la salle blanche, pour les essais
if (!localStorage.getItem("clairiere:intro")) {
  localStorage.setItem("clairiere:intro", "1");
  dire(T.intro);
}
