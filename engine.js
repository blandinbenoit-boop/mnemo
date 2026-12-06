/* Mnémo — moteur local de génération de fiches (sans IA, sans serveur).
   Entrée : le texte brut du cours. Sortie : une fiche { titre, essentiel, approfondi, motsCles, quiz, bd, carte, mnemo }.
   Principe : découpage en parties et phrases, repérage des mots-clés (fréquence + titres + définitions),
   détection des définitions par motifs, notation des phrases, puis génération des exercices. */
(function (G) {
  'use strict';
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const STOP = new Set(fold(`a à au aux avec ce ces cet cette ceux celle celles celui c ça cela ceci dans de des du d elle elles en et est eux il ils je j la le les l leur leurs lui ma mais me même mêmes mes moi mon ne n nos notre nous on ou où par pas pour qu que quoi qui sa se ses s son sont sur ta te tes toi ton tu un une vos votre vous y été être avoir ont avait avaient était étaient fait faire font plus moins très tout tous toute toutes peut peuvent aussi ainsi donc alors car comme si sans sous entre vers chez dont après avant pendant depuis lors encore déjà bien autre autres chaque quand non oui dès afin selon cependant toujours jamais souvent parfois deux trois quatre cinq premier première premiers premières second seconde fois exemple exemples partie parties chapitre leçon cours page doc document voir figure fig schéma etc ici là avons avez sera seront serait étant ayant doit doivent permet permettent grâce celui-ci celle-ci ceux-ci cet aussi leurs peu beaucoup trop tant certains certaines plusieurs aucun aucune tel telle tels telles quel quelle quels quelles lequel laquelle lesquels autant puis enfin ensuite d'abord abord également notamment surtout vraiment environ pourquoi comment combien sinon soit soient ait aient fut furent avait eu sont-ils elle-même lui-même nommé appelé appelée appelés dit dite dits ceux-là avoir être faut faudra voici voilà ni or mot mots chose choses façon manière cas lorsque lorsqu puisque quelque quelques attention remarque rappel conclusion méthode methode définition vocabulaire application exercice exercices astuce conseil important retenir résumé bilan nb janvier février fevrier mars avril mai juin juillet août aout septembre octobre novembre décembre decembre`).split(/\s+/));
  const MONTHS = 'janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre';
  const RX_DATE = new RegExp(`(?:\\b(?:1er|[1-3]?\\d)\\s+(?:${MONTHS})\\s+)?\\b(?:1\\d{3}|20\\d{2})\\b|\\b[1-9]\\d{1,3}\\s*(?:av\\.?|apr\\.?)\\s*J\\.?-?C\\.?|\\b[IVXL]{1,6}e\\s+siècle\\b`, 'gi');
  const RX_NUM = /\b\d+(?:[,.]\d+)?\s?(?:%|km²|km|m²|m|cm|mm|kg|g|°C|°|L|mL|ml|h|min|s|€|ans|millions?|milliards?)(?![A-Za-zÀ-ÿ])/g;
  const RX_HEADNUM = /^(?:(?:[IVX]{1,5}|[Il|1]{1,3}(?=\.)|\d{1,2}(?:\.\d{1,2})?|[A-Ha-h])\s*[.)\-–°/]|(?:chapitre|partie|leçon|lecon|thème|theme|séquence|sequence|séance)\b)/i;
  const RX_BUL = /^(?:[-•*►▪◦✓→➢>·]|o(?=\s))\s*/;
  const PRON = /^(il|elle|ils|elles|on|ce|c'|cela|ça|celui|celle|ceux|nous|vous|je|tu|cet|cette|ces|leur|son|sa|ses|y|en|dans|pour|par|avec|mais|et|ou|si|quand|alors|donc|puis|ensuite|enfin|après|avant|depuis|il y a)\b/i;

  /* ---------- 1. Nettoyage et structure ---------- */
  function cleanLines(t) {
    t = String(t || '').normalize('NFC').replace(/\r/g, '').replace(/­/g, '').replace(/[“”«»]/g, '"').replace(/[’‘`]/g, "'").replace(/\t/g, ' ').replace(/[|]{2,}/g, ' ');
    t = t.replace(/([a-zà-ÿ])-\n([a-zà-ÿ])/g, '$1$2');
    return t.split('\n').map(l => l.replace(/\s+/g, ' ').replace(/^["'\s]+$/, '').trim());
  }
  const letterRatio = l => { const L = l.replace(/[^A-Za-zÀ-ÿ]/g, ''); return { n: L.length, up: L.replace(/[^A-ZÀ-Þ]/g, '').length }; };
  function isHeading(l) {
    if (l.length < 3 || l.length > 80 || /[.;,]$/.test(l)) return false;
    const w = l.split(' ').length, r = letterRatio(l);
    if (r.n >= 4 && r.up / r.n > 0.75 && w <= 10) return true;
    if (RX_HEADNUM.test(l) && w <= 12 && !/[.!?]$/.test(l)) return true;
    if (/:$/.test(l) && w <= 8) return true;
    return false;
  }
  function stripHead(l) {
    let s = l.replace(/^(?:chapitre|partie|leçon|lecon|thème|theme|séquence|sequence|séance)\s*[\dIVX]*\s*[:\-–.]?\s*/i, '')
      .replace(/^(?:[IVX]{1,5}|[Il|1]{1,3}(?=\.)|\d{1,2}(?:\.\d{1,2})?|[A-Ha-h])\s*[.)\-–°/]\s*/, '').replace(/\s*:$/, '').trim();
    const r = letterRatio(s);
    if (r.n >= 4 && r.up / r.n > 0.75) s = s.charAt(0) + s.slice(1).toLowerCase();
    return s;
  }
  function structure(text) {
    const lines = cleanLines(text);
    let title = '', secs = [], cur = { t: '', paras: [] }, para = '';
    const flush = () => { if (para.trim()) cur.paras.push(para.trim()); para = ''; };
    for (const l of lines) {
      if (!l) { flush(); continue; }
      if (/^(?:p\.?\s*)?\d{1,3}$/i.test(l) || l.length < 2) continue;
      if (!title && !secs.length && !cur.paras.length && !para && l.length <= 70 && !/[.!?;,]$/.test(l) && l.split(' ').length <= 10) { title = stripHead(l); continue; }
      if (isHeading(l)) { flush(); if (cur.paras.length) secs.push(cur); else if (cur.t && secs.length === 0 && !title) title = cur.t; cur = { t: stripHead(l), paras: [] }; continue; }
      if (RX_BUL.test(l)) { flush(); para = l.replace(RX_BUL, ''); continue; }
      if (para && !/[.!?:]$/.test(para)) para += ' ' + l; else { flush(); para = l; }
    }
    flush(); if (cur.paras.length) secs.push(cur);
    return { title, secs };
  }
  function splitSentences(p) {
    let s = p.replace(/\b(av|apr|etc|ex|env|cf|p|M|Mme|St|Dr|Pr|fig|vol|chap)\./g, '$1․').replace(/J\.\s?-?C\./g, 'J․-C․').replace(/(\d)\.(\d)/g, '$1․$2');
    return s.replace(/([.!?…])\s+(?=["(]?[A-ZÀ-Þ0-9])/g, '$1\n').split('\n').map(x => x.replace(/․/g, '.').trim()).filter(x => x.replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 10);
  }

  /* ---------- 2. Mots, mots-clés, définitions ---------- */
  function tokens(s) {
    const out = [];
    const re = /[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9₀-₉²³]+(?:[-'][A-Za-zÀ-ÖØ-öø-ÿŒœ0-9₀-₉]+)*/g; let m;
    while ((m = re.exec(s))) {
      let w = m[0], i = m.index;
      const el = w.match(/^(?:[ldjmnstcLDJMNSTC]|qu|Qu|jusqu|lorsqu|puisqu)'/);
      if (el) { i += el[0].length; w = w.slice(el[0].length); }
      if (w) out.push({ w, i, f: fold(w) });
    }
    return out;
  }
  const isContent = t => !STOP.has(t.f) && (t.w.length >= 3 || /[A-Z].*\d|\d.*[A-Z]|^[A-Z]{2,}$/.test(t.w)) && !/^\d+$/.test(t.w) && !/^[ivxlc]+$/i.test(t.w) && !/^[A-H]{1,3}$/.test(t.w);
  const isContentPh = t => isContent(t) || /^[IVXLC]{2,}$/.test(t.w);
  const DEF_RX = [
    /^(?:(?:le|la|les|un|une|des)\s+|l')?([^:,;]{2,45}?)\s*:\s+(.{8,})$/i,
    /^(?:(?:le|la|les|un|une|des)\s+|l')?([^,;:]{2,45}?)\s+(?:est|sont)\s+((?:un|une|des|le|la|les|l')\s?.{8,})$/i,
    /(?:^|\s)on\s+(?:appelle|nomme|désigne par)\s+(?:(?:le|la|les|un|une|des)\s+|l')?([^,;:]{2,45}?)\s+(?:l'ensemble|le|la|les|un|une|des|ce|ces|tout|toute)\s+(.{8,})$/i,
    /^(?:(?:le|la|les|un|une|des)\s+|l')?([^,;:]{2,45}?)\s+(?:désigne|désignent|correspond à|correspondent à|signifie|signifient|se définit comme|consiste à|consiste en)\s+(.{8,})$/i,
    /^([^=]{1,30}?)\s*=\s*(.{3,})$/
  ];
  const LABELS = /^(exemples?|attention|remarques?|rappels?|conclusion|méthode|methode|définitions?|propriétés?|théorème|theoreme|à retenir|a retenir|vocabulaire|applications?|exercices?|notes?|astuces?|conseils?|important|nb|n\.b\.|bilan|résumé|consigne|question|réponse|correction|schéma|document|source)$/i;
  function findDef(s, depth) {
    const lab = s.match(/^([^:]{2,25})\s*:\s+(.+)$/);
    if (lab && LABELS.test(lab[1].trim())) return depth ? null : findDef(lab[2], 1);
    const ctx = s.match(/^(?:dans|en|chez|pour|selon|au|aux|à|a|lors|d'après)\b[^,]{0,70},\s*(.{10,})$/i);
    for (let k = 0; k < DEF_RX.length; k++) {
      const m = s.match(DEF_RX[k]); if (!m) continue;
      const term = m[1].trim().replace(/^["(]|[")]$/g, ''), def = m[2].trim().replace(/[.;]\s*$/, '');
      const wc = term.split(/\s+/).length;
      if (wc > (k === 0 ? 5 : 6) || PRON.test(term) || /\d{3,}/.test(term) && k !== 4 || def.length > 260) continue;
      if (k === 1 && /^(?:un|une|des|le|la|les|l')\s?(?:peu|moment|fait|cas)\b/i.test(def)) continue;
      if (/^(si|quand|lorsque|alors|on|il|elle|cela)\b/i.test(def) && k !== 4) continue;
      return { term, def, kind: k };
    }
    return ctx && !depth ? findDef(ctx[1], 1) : null;
  }

  function analyse(text) {
    const st = structure(text);
    const all = []; // phrases
    st.secs.forEach((sec, si) => {
      sec.sents = [];
      sec.paras.forEach(p => splitSentences(p).forEach(s => { const o = { s, si, idx: all.length, def: findDef(s) }; sec.sents.push(o); all.push(o); }));
    });
    // sections sans titre : on regroupe par paquets de phrases
    let secs = st.secs.filter(s => s.sents.length);
    if (secs.length === 1 && !secs[0].t && secs[0].sents.length > 8) {
      const ss = secs[0].sents, n = Math.ceil(ss.length / 6), size = Math.ceil(ss.length / n); secs = [];
      for (let i = 0; i < ss.length; i += size) secs.push({ t: '', paras: [], sents: ss.slice(i, i + size) });
    }
    secs.forEach((sec, si) => sec.sents.forEach(o => { o.si = si; }));
    // fréquences
    const uni = new Map(), phr = new Map(), forms = new Map();
    const bump = (map, k, v = 1) => map.set(k, (map.get(k) || 0) + v);
    const headWords = new Set();
    [st.title, ...secs.map(s => s.t)].forEach(h => tokens(h || '').filter(isContent).forEach(t => headWords.add(t.f)));
    const defTerms = new Set(all.filter(o => o.def).map(o => fold(o.def.term)));
    for (const o of all) {
      const tk = tokens(o.s);
      tk.forEach((t, j) => {
        if (!isContent(t)) return;
        bump(uni, t.f);
        const key = t.f, start = j === 0;
        if (!forms.has(key)) forms.set(key, new Map());
        bump(forms.get(key), t.w, start ? 0.4 : 1);
      });
      // groupes de mots : contenu (de|du|des|d') contenu ...
      for (let j = 0; j < tk.length; j++) {
        if (!isContent(tk[j])) continue;
        let words = [tk[j]], k = j + 1, raw = [tk[j]];
        while (k < tk.length && words.length < 4) {
          const t = tk[k];
          if (isContentPh(t)) { words.push(t); raw.push(t); k++; }
          else if (/^(de|du|des|d)$/.test(t.f) && k + 1 < tk.length && isContentPh(tk[k + 1]) && o.s.slice(t.i - 1, t.i) !== ',') { raw.push(t); k++; }
          else break;
          if (words.length >= 2 && isContentPh(raw[raw.length - 1])) {
            const a = raw[0].i, b = raw[raw.length - 1].i + raw[raw.length - 1].w.length;
            const surf = o.s.slice(a, b);
            if (!/[,;:.()]/.test(surf)) { const f = fold(surf); bump(phr, f); if (!forms.has(f)) forms.set(f, new Map()); bump(forms.get(f), surf, j === 0 ? 0.4 : 1); }
          }
        }
      }
    }
    const best = f => { const m = forms.get(f); if (!m) return f; return [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]; };
    const cands = [];
    uni.forEach((n, f) => {
      const w = best(f); let sc = n * (f.length >= 7 ? 1.35 : 1);
      if (headWords.has(f)) sc += 3; if (defTerms.has(f)) sc += 5;
      if (/^[A-ZÀ-Þ]/.test(w)) sc += 1; if (/\d/.test(w) && /[A-Z]/.test(w)) sc += 1.5;
      if (n >= 1 && sc >= 1.5) cands.push({ f, w, sc, n, len: 1 });
    });
    phr.forEach((n, f) => {
      const w = best(f), cap = /^[A-ZÀ-Þ]/.test(w) && w.split(' ').some((x, i) => i > 0 && /^[A-ZÀ-Þ]/.test(x));
      const inHead = [...headWords].length && fold(st.title + ' ' + secs.map(s => s.t).join(' ')).includes(f);
      const isDef = defTerms.has(f);
      if (n < 2 && !inHead && !isDef && !cap) return;
      cands.push({ f, w, sc: n * 2.4 + (inHead ? 3 : 0) + (isDef ? 6 : 0) + (cap ? 2 : 0), n, len: w.split(' ').length });
    });
    cands.sort((a, b) => b.sc - a.sc || b.len - a.len);
    const kws = [];
    for (const c of cands) {
      if (kws.length >= 16) break;
      if (kws.some(k => k.f === c.f)) continue;
      if (c.len === 1 && kws.some(k => k.len > 1 && (' ' + k.f + ' ').includes(' ' + c.f + ' ') && c.n <= k.n + 1)) continue;
      if (c.len > 1 && kws.some(k => k.len > 1 && (k.f.includes(c.f) || c.f.includes(k.f)))) continue;
      kws.push(c);
    }
    const dates = []; all.forEach(o => { (o.s.match(RX_DATE) || []).forEach(d => { if (!dates.some(x => x.d === d)) dates.push({ d, o }); }); });
    // notation des phrases
    const CUE = /(retenir|important|essentiel|attention|toujours|jamais|définition|règle|formule|conclusion|donc|propriété|théorème|on appelle|c'est-à-dire|permet de|est appelé|sont appelés)/i;
    all.forEach(o => {
      const fs = ' ' + fold(o.s) + ' ';
      let sc = 0; kws.forEach((k, r) => { if (fs.includes(' ' + k.f) || fs.includes("'" + k.f)) sc += Math.max(1, 4 - r * 0.2); });
      if (o.def) sc += 5; if (RX_DATE.test(o.s)) sc += 2; RX_DATE.lastIndex = 0;
      if (CUE.test(o.s)) sc += 2; if (secs[o.si] && secs[o.si].sents[0] === o) sc += 1;
      if (o.s.length < 30) sc -= 2; if (o.s.length > 240) sc -= 3;
      if (/[^\x00-\x7FÀ-ÿŒœ₀-₉²³°€–—…]/.test(o.s.replace(/[A-Za-z0-9\s.,;:!?'"()\-=+/%]/g, ''))) sc -= 1;
      o.sc = sc;
    });
    return { title: st.title, secs, all, kws, dates };
  }

  /* ---------- 3. Mise en forme ---------- */
  function bold(s, kws, max = 3) {
    const fs = fold(s), marks = [];
    for (const k of [...kws].sort((a, b) => b.f.length - a.f.length)) {
      if (marks.length >= max) break;
      let from = 0;
      while (true) {
        const i = fs.indexOf(k.f, from); if (i < 0) break;
        const j = i + k.f.length, pre = s[i - 1] || ' ', post = s[j] || ' ';
        if (!/[A-Za-zÀ-ÿ0-9]/.test(pre) && !/[A-Za-zÀ-ÿ0-9]/.test(post) && !marks.some(m => i < m[1] && j > m[0])) { marks.push([i, j]); break; }
        from = i + 1;
      }
    }
    marks.sort((a, b) => b[0] - a[0]);
    let out = s; for (const [i, j] of marks) out = out.slice(0, i) + '**' + out.slice(i, j) + '**' + out.slice(j);
    return out;
  }
  const label = (s, n) => { const w = s.split(/\s+/).slice(0, n); while (w.length > 1 && STOP.has(fold(w[w.length - 1]).replace(/[^a-z']/g, ''))) w.pop(); return w.join(' ').replace(/[,:;]$/, ''); };
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const trimEnd = s => s.replace(/\s*[.;:]\s*$/, '');
  function shorten(s, maxW) {
    const w = s.split(/\s+/); if (w.length <= maxW) return s;
    const cut = w.slice(0, maxW).join(' '), p = Math.max(cut.lastIndexOf(','), cut.lastIndexOf(';'), cut.lastIndexOf(' : '));
    return (p > cut.length * 0.45 ? cut.slice(0, p) : cut) + '…';
  }
  const pick = (a, n) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };

  /* ---------- 4. Pictogrammes du storyboard (mots déclencheurs, sans accents) ---------- */
  const ICON_KW = {
    soleil: 'soleil lumier chaleur solair jour$ ete$ etoil', eau: 'eau pluie mer$ mers$ ocean riviere fleuve liquid goutt hydr lac$ lacs$',
    plante: 'plant vegeta feuill arbre fleur foret grain racin photosynth chlorophyl tige', cellule: 'cellul noyau microscop adn gene chromosom bacteri virus cytoplasm',
    coeur: 'coeur sang organ corps sante muscl vaisseau arter digest respir poumon', planete: 'terre$ terres$ planet monde globe climat atmospher univers lune system solair',
    carte: 'pays territoir ville region frontier carte contin europ franc afriq amer asi paysag', couronne: 'roi$ rois$ reine monarch empereur empir pharaon seigneur nobl pouvoir princ royaum',
    epee: 'guerr batail armee soldat conflit combat conquet militair invasion', drapeau: 'revolution republiq nation democrat vote citoyen election libert etat$ loi$ lois$ droits$ constitution',
    temple: 'grec romain antiq templ dieu religion eglis cite chretien islam juif mythe', livre: 'definition text ecrit auteur roman poem lectur langu grammair verb phras recit',
    calendrier: 'date siecl annee periode epoqu chronolog moyen-age', nombres: 'nombr calcul fraction equation somme produit egal pourcent multipl divis entier decimal',
    geometrie: 'triangl cercl angl droit figur aire perimetr geometr carre rectangl pythagor thales',
    atome: 'atom molecul ion electron chimi reaction element matier', eclair: 'electric courant tension circuit energi puissanc forc lamp',
    fiole: 'experienc melang solution acid transformation test protocol reactif', usine: 'industri usine travail ouvrier production econom machin entrepris',
    argent: 'argent commerc monnai prix echang march richess impot', foule: 'populat societ peupl homm femm famill habitant group social',
    bateau: 'navir bateau explorat voyag decouvert colon port$ ports$ marin', maison: 'maison habitat logement villag construct batiment',
    cycle: 'cycle transform evolution changement etap circul', thermometre: 'temperatur chaud froid degre therm', nuage: 'air$ gaz vent nuag meteo oxygen dioxygen dioxyd co2 o2 carbon',
    animal: 'animal espec aliment predat mammif insect oiseau poisson faune', loupe: 'observ analys etud recherch indic preuv document source',
    parole: 'dialogu parl oral discours anglais espagnol allemand dire'
  };
  function iconsFor(s) {
    const fs = ' ' + fold(s).replace(/[^a-z0-9]+/g, ' ') + ' ', out = [];
    for (const k in ICON_KW) { const n = ICON_KW[k].split(' ').reduce((a, w) => a + (fs.includes(' ' + (w.endsWith('$') ? w.slice(0, -1) + ' ' : w)) ? 1 : 0), 0); if (n) out.push([k, n]); }
    return out.sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  const iconFor = s => iconsFor(s)[0] || null;

  /* ---------- 5. Construction de la fiche ---------- */
  function build(text, opt) {
    opt = opt || {};
    const A = analyse(text), { secs, all, kws } = A;
    if (all.length < 2) throw new Error('trop-court');
    const kwTop = kws.slice(0, 12);
    const title = A.title || (kws[0] ? cap(kws[0].w) : 'Ma fiche');
    // Essentiel / approfondi
    const used = new Set(), essentiel = [], approfondi = [];
    const defs = all.filter(o => o.def);
    secs.forEach((sec, i) => {
      const n = Math.max(2, Math.min(4, Math.round(sec.sents.length * 0.4)));
      const shownDef = o => o.def && defs.indexOf(o) < 8 && o.def.kind !== 4;
      sec.sents.filter(shownDef).forEach(o => used.add(o.idx));
      const top = sec.sents.filter(o => !shownDef(o)).sort((a, b) => b.sc - a.sc).slice(0, n).sort((a, b) => a.idx - b.idx);
      top.forEach(o => used.add(o.idx));
      const t = sec.t || (secs.length > 1 ? 'Partie ' + (i + 1) : 'Ce qu\'il faut savoir');
      if (top.length) essentiel.push({ t, p: top.map(o => bold(trimEnd(o.s), kwTop)) });
      const rest = sec.sents.filter(o => !used.has(o.idx)).slice(0, 7);
      if (rest.length) approfondi.push({ t, p: rest.map(o => bold(trimEnd(o.s), kwTop, 2)) });
    });
    const defShown = defs.filter(o => o.def.kind !== 4).slice(0, 8);
    if (defShown.length) essentiel.unshift({ t: 'Les définitions à connaître', p: defShown.map(o => '**' + cap(o.def.term) + '** : ' + trimEnd(o.def.def)) });
    if (A.dates.length >= 2) {
      const yr = d => { const m = d.match(/(\d{3,4})/); const v = m ? +m[1] : 0; return /av/i.test(d) ? -v : (/siècle/i.test(d) ? (parseInt(d, 10) || 0) : v); };
      const ch = A.dates.slice(0, 10).sort((a, b) => yr(a.d) - yr(b.d)).map(x => '**' + x.d + '** : ' + shorten(trimEnd(x.o.s), 24));
      approfondi.push({ t: 'Frise des dates', p: ch });
    }
    const vocab = kwTop.filter(k => !defs.some(o => fold(o.def.term) === k.f)).slice(0, 8);
    if (vocab.length >= 3) approfondi.push({ t: 'Le vocabulaire du cours', p: [vocab.map(k => '**' + k.w + '**').join(', ')] });

    // Mots-clés (cartes)
    const cards = [];
    defs.forEach(o => { if (cards.length < 10 && !cards.some(c => fold(c.mot) === fold(o.def.term))) cards.push({ mot: cap(o.def.term), def: cap(trimEnd(o.def.def)) }); });
    A.dates.forEach(x => { if (cards.length < 10) cards.push({ mot: x.d, def: shorten(trimEnd(x.o.s), 30) }); });
    const cardUsed = new Set(defs.map(o => o.idx));
    kwTop.forEach(k => {
      if (cards.length >= 10 || cards.some(c => fold(c.mot) === k.f)) return;
      const o = all.filter(o => !cardUsed.has(o.idx) && (' ' + fold(o.s)).includes(' ' + k.f)).sort((a, b) => b.sc - a.sc)[0];
      if (o) cardUsed.add(o.idx);
      if (o) cards.push({ mot: cap(k.w), def: shorten(trimEnd(o.s), 30) });
    });

    // Quiz
    const quiz = [], qUsed = new Set(), ansCount = new Map();
    const isYear = d => /\d{3,4}|siècle/i.test(d);
    function distractDate(d) {
      const others = A.dates.map(x => x.d).filter(x => x !== d && isYear(x));
      const out = pick(others, 3);
      const m = d.match(/(\d{3,4})/);
      if (m) { const v = +m[1]; const offs = pick([3, 7, 12, 25, 40, 60, 100, -4, -9, -15, -30, -50, -80], 9); for (const o of offs) { if (out.length >= 3) break; const nv = d.replace(m[1], String(v + o)); if (!out.includes(nv) && nv !== d) out.push(nv); } }
      return out.slice(0, 3);
    }
    function distractNum(n) {
      const m = n.match(/(\d+(?:[,.]\d+)?)/); if (!m) return [];
      const v = parseFloat(m[1].replace(',', '.')), dec = /[,.]/.test(m[1]);
      const fmt = x => { const s = dec ? x.toFixed(1) : String(Math.round(x)); return n.replace(m[1], m[1].includes(',') ? s.replace('.', ',') : s); };
      return [...new Set([v * 2, v / 2, v * 10, v + Math.max(1, Math.round(v * 0.3)), v - Math.max(1, Math.round(v * 0.25))].filter(x => x > 0).map(fmt))].filter(x => x !== n).slice(0, 3);
    }
    function distractWord(k) {
      const pool = kws.filter(x => x.f !== k.f && !x.f.includes(k.f) && !k.f.includes(x.f));
      const pl = w => /[sx]$/i.test(w), up = w => /^[A-ZÀ-Þ]/.test(w);
      const same = pool.filter(x => x.len === k.len && up(x.w) === up(k.w) && pl(x.w) === pl(k.w));
      const near = pool.filter(x => pl(x.w) === pl(k.w));
      const out = pick(same, 3); pick(near, 6).forEach(x => { if (out.length < 3 && !out.includes(x)) out.push(x); }); pick(pool, 6).forEach(x => { if (out.length < 3 && !out.includes(x)) out.push(x); });
      return out.map(x => x.w);
    }
    function blankQ(o, niv) {
      if (qUsed.has(o.idx) || o.s.length > 230) return null;
      const s = trimEnd(o.s); let ans = null, dis = [];
      const d = (s.match(RX_DATE) || [])[0], nm = (s.match(RX_NUM) || [])[0];
      const fs = fold(s), inS = kws.filter(k => { const i = fs.indexOf(k.f); return i >= 0 && !/[a-z0-9]/.test(fs[i - 1] || ' ') && !/[a-z0-9]/.test(fs[i + k.f.length] || ' ') && !/[=²]/.test(k.w); });
      const k = inS.sort((a, b) => (ansCount.get(a.f) || 0) - (ansCount.get(b.f) || 0) || b.sc - a.sc)[0];
      if (d && Math.random() < 0.7) { ans = d; dis = distractDate(d); }
      else if (k) { if ((ansCount.get(k.f) || 0) >= 2) return null; const i = fs.indexOf(k.f); ans = s.slice(i, i + k.f.length); dis = distractWord(k); ansCount.set(k.f, (ansCount.get(k.f) || 0) + 1); }
      else if (nm) { ans = nm; dis = distractNum(nm); }
      if (!ans || dis.length < 3) return null;
      const i = s.indexOf(ans); if (i < 0) return null;
      const q = 'Complète : « ' + s.slice(0, i) + '……' + s.slice(i + ans.length) + ' »';
      qUsed.add(o.idx);
      const choix = [ans, ...dis.map(x => /^[A-ZÀ-Þ]/.test(ans) ? cap(x) : (i > 0 && !/^[A-Z]{2}/.test(x) && !/^[A-ZÀ-Þ][a-zà-ÿ]+\s[A-ZÀ-Þ]/.test(x) && !kws.find(z => z.w === x && /^[A-ZÀ-Þ]/.test(z.w)) ? x : x))];
      return { q, choix, bonne: 0, expl: 'Le cours dit : « ' + s + ' ».', niv };
    }
    function defQ(o, niv) {
      if (qUsed.has(o.idx)) return null;
      const others = defs.filter(x => x !== o && fold(x.def.term) !== fold(o.def.term));
      if (others.length >= 3) {
        qUsed.add(o.idx);
        return { q: 'Que signifie « ' + o.def.term + ' » ?', choix: [shorten(trimEnd(o.def.def), 22), ...pick(others, 3).map(x => shorten(trimEnd(x.def.def), 22))], bonne: 0, expl: cap(o.def.term) + ' : ' + trimEnd(o.def.def) + '.', niv };
      }
      const pool = [...others.map(x => cap(x.def.term)), ...kws.filter(k => k.f !== fold(o.def.term)).map(k => cap(k.w))].filter((x, i, a) => a.indexOf(x) === i && fold(x) !== fold(o.def.term));
      if (pool.length < 3) return null;
      qUsed.add(o.idx);
      return { q: 'Quel mot correspond à cette définition : « ' + shorten(trimEnd(o.def.def), 26) + ' » ?', choix: [cap(o.def.term), ...pick(pool, 3)], bonne: 0, expl: cap(o.def.term) + ' : ' + trimEnd(o.def.def) + '.', niv };
    }
    function vfQ(o, niv) {
      if (qUsed.has(o.idx) || o.s.length > 200) return null;
      const s = trimEnd(o.s), fs = fold(s), k = kws.find(k => fs.includes(k.f) && !/[=²]/.test(k.w));
      if (!k) return null;
      const truth = Math.random() < 0.45;
      let st = s;
      if (!truth) { const alt = distractWord(k)[0]; if (!alt) return null; const i = fs.indexOf(k.f); st = s.slice(0, i) + alt + s.slice(i + k.f.length); }
      qUsed.add(o.idx);
      return { q: 'Vrai ou faux ? « ' + st + ' »', choix: ['Vrai', 'Faux'], bonne: truth ? 0 : 1, expl: truth ? 'Vrai : c\'est ce que dit le cours.' : 'Faux. Le cours dit : « ' + s + ' ».', niv };
    }
    const essSet = all.filter(o => used.has(o.idx)).sort((a, b) => b.sc - a.sc);
    const proSet = all.filter(o => !used.has(o.idx)).sort((a, b) => b.sc - a.sc);
    const add = q => { if (q) quiz.push(q); return !!q; };
    defs.slice(0, 4).forEach(o => { if (quiz.length < 4) add(defQ(o, 'base')); });
    for (const o of essSet) { if (quiz.filter(q => q.niv === 'base').length >= 7) break; add(blankQ(o, 'base')); }
    let vf = 0;
    for (const o of proSet) { if (quiz.filter(q => q.niv === 'pro').length >= 5) break; if (vf < 2 && Math.random() < 0.4) { if (add(vfQ(o, 'pro'))) { vf++; continue; } } add(blankQ(o, 'pro')); }
    for (const o of essSet.concat(proSet)) { if (quiz.length >= 10) break; add(vfQ(o, quiz.filter(q => q.niv === 'base').length < 7 ? 'base' : 'pro')); }

    // Carte mentale
    let branches;
    if (secs.length >= 2) {
      const taken = new Map();
      branches = secs.slice(0, 6).map((sec, i) => {
        const txt = ' ' + sec.sents.map(o => fold(o.s)).join(' ') + ' ';
        const items = kws.filter(k => txt.includes(' ' + k.f)).sort((a, b) => (taken.get(a.f) || 0) - (taken.get(b.f) || 0)).slice(0, 3).map(k => { taken.set(k.f, (taken.get(k.f) || 0) + 1); return k.w; });
        return { label: label(sec.t || 'Partie ' + (i + 1), 4), items: items.length ? items : [shorten(trimEnd(sec.sents[0].s), 4)] };
      });
    } else {
      branches = [];
      if (defs.length) branches.push({ label: 'Définitions', items: defs.slice(0, 3).map(o => cap(o.def.term)) });
      if (A.dates.length) branches.push({ label: 'Dates', items: A.dates.slice(0, 3).map(x => x.d) });
      const rest = kws.filter(k => !branches.some(b => b.items.some(i => fold(i) === k.f)));
      for (let i = 0; i < rest.length && branches.length < 5; i += 3) branches.push({ label: cap(rest[i].w), items: rest.slice(i + 1, i + 3).map(k => k.w) });
    }

    // Storyboard : les phrases clés dans l'ordre du cours
    const nP = Math.max(3, Math.min(6, essSet.length));
    const chosen = essSet.slice(0, nP).sort((a, b) => a.idx - b.idx);
    const hist = []; const moods = ['explique', 'pense', 'surpris', 'content'];
    const bd = chosen.map((o, i) => {
      const generic = [o.def ? 'livre' : null, /\d{3,4}|siècle/.test(o.s) ? 'calendrier' : null, /\d/.test(o.s) ? 'nombres' : null, 'ampoule', 'loupe', 'cycle', 'livre'].filter(Boolean);
      const ranked = [...iconsFor(o.s), ...iconsFor((secs[o.si] && secs[o.si].t || '') + ' ' + title), ...generic];
      const tired = x => hist.slice(-2).filter(h => h === x).length >= 2 || (hist[hist.length - 1] === x && ranked.indexOf(x) > 0);
      const icon = ranked.find(x => !tired(x)) || ranked[0];
      hist.push(icon);
      const k = kwTop.find(k => fold(o.s).includes(k.f));
      const leg = (i + 1) + '. ' + (o.def ? cap(o.def.term) : (secs[o.si] && secs[o.si].t && secs.length > 1 ? label(secs[o.si].t, 5) : (k ? cap(k.w) : 'À retenir')));
      const mood = o.def ? 'explique' : /\d{3,4}/.test(o.s) ? 'pense' : moods[i % 4];
      return { legende: leg, bulle: bold(shorten(trimEnd(o.s), 24), kwTop, 2), humeur: mood, icon, fond: '' };
    });

    // Moyen mnémotechnique : acronyme des mots-clés de l'essentiel
    const mk = kwTop.filter(k => /^[a-zà-ÿA-ZÀ-Þ]/.test(k.w)).slice(0, 5);
    const acro = mk.map(k => fold(k.w).charAt(0).toUpperCase()).join('.');
    const mnemo = mk.length >= 3 ? `Retiens le code « ${acro}. » : ${mk.map(k => cap(k.w)).join(', ')}. Récite-le à voix haute, puis explique chaque mot sans regarder.` : '';

    const top = all.slice().sort((a, b) => b.sc - a.sc)[0];
    const warn = [];
    if (all.length < 6) warn.push('Le texte est court : la fiche sera plus riche avec tout le cours.');
    if (opt.ocrConf && opt.ocrConf < 70) warn.push('Certaines lignes ont pu être mal lues : vérifie les mots bizarres dans le texte.');
    return {
      titre: title, matiere: opt.matiere || guessSubject(all.map(o => o.s).join(' ')), resume: top ? bold(shorten(trimEnd(top.s), 30), kwTop, 2) : '',
      avertissement: warn.join(' '), essentiel, approfondi, motsCles: cards, mnemo,
      carte: { centre: label(title, 4), branches: branches.filter(b => b.label) }, bd, quiz
    };
  }
  const SUBJ = { 'SVT': 'cellul organ plant animal espec photosynth respir digest sang ecosyst volcan seism roch genet adn vegeta microb', 'Histoire': 'roi guerr siecl revolution empir republiq batail traite antiq moyen-age seigneur colon pharaon', 'Géographie': 'territoir ville population pays mondialis espace urbain agricult paysag carte littoral migrat', 'Physique-chimie': 'atom molecul energi vitess forc tension courant masse volume reaction chimiq lumier electr', 'Mathématiques': 'nombr fraction equation triangl angl calcul fonction theorem perimetr aire droit cercl proportion', 'Français': 'narrat personnag recit poem vers roman auteur figur metaphor verb conjug grammair phras', 'EMC': 'citoyen droit devoir laic democrat vote loi libert egal' };
  function guessSubject(t) { const fs = ' ' + fold(t).replace(/[^a-z0-9-]+/g, ' ') + ' '; let b = '', bn = 1; for (const k in SUBJ) { const n = SUBJ[k].split(' ').reduce((a, w) => a + (fs.split(' ' + w).length - 1), 0); if (n > bn) { bn = n; b = k; } } return b; }

  G.RevEngine = { build, analyse, iconFor, iconsFor, fold, ICONS: Object.keys(ICON_KW).concat(['ampoule']) };
})(typeof window !== 'undefined' ? window : globalThis);
