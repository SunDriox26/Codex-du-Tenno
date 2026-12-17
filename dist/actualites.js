'use strict';

(() => {
  const filter = document.getElementById('notes-kind');
  const filterPanel = document.getElementById('notes-filters');
  const count = document.getElementById('notes-count');
  const notes = [...document.querySelectorAll('[data-note-kind]')];
  function filterNotes() {
    let visible = 0;
    for (const note of notes) {
      note.hidden = Boolean(filter.value && note.dataset.noteKind !== filter.value);
      if (!note.hidden) visible++;
    }
    count.textContent = visible + (visible === 1 ? ' note' : ' notes');
  }
  filter.addEventListener('change', filterNotes);
  filterNotes();
  filterPanel.hidden = false;

  if (location.origin !== 'https://codexdutenno.vercel.app') {
    const link = document.getElementById('codex-journal-connect');
    link.href = 'https://codexdutenno.vercel.app/actualites.html#journal';
    link.textContent = 'Ouvrir le journal sur codexdutenno.vercel.app';
    return;
  }

  const records = [
    { title: 'Espace Tenno : nouveaux outils', version: 'V19', text: 'Objectifs de farm, favoris, estimation de maîtrise, comparateur d’armes et cette page d’actualités.', href: 'profil.html', action: 'Voir les outils du profil' },
    { title: 'Visuels des équipements modulaires', version: 'V18', text: 'Ajout de 31 visuels de jeu : prismes, amplificateur Mote, Kitguns, Zaws, K-Drives et Plexus, sans modification de la progression.', href: 'profil.html', action: 'Voir le profil' },
    { title: 'Profil et connexion Discord', version: 'V17', text: 'Suivi privé des équipements maîtrisés, avec liens vers les fiches et sauvegarde de la progression.', href: 'profil.html', action: 'Voir le profil' },
    { title: 'Signalement des fiches', version: 'V16', text: 'Un formulaire permet de remonter une erreur ou une fiche obsolète à l’équipe du Codex.', href: 'signalement.html', action: 'Voir les signalements' },
    { title: 'Déblocages par palier', version: 'V15', text: 'Une page dédiée présente les déblocages et équipements disponibles à chaque palier de maîtrise.', href: 'maitrise.html', action: 'Voir les paliers' },
    { title: 'Fiches de fabrication regroupées', version: 'V14', text: 'Les schémas et composants sont regroupés sous leurs équipements. Les filtres tactiles ont aussi été corrigés.', href: 'arsenal.html', action: 'Voir l’arsenal' }
  ];

  const locked = document.getElementById('codex-journal-locked');
  const status = document.getElementById('codex-journal-status');
  const entries = document.getElementById('codex-journal-entries');
  status.textContent = 'Vérification de ta connexion…';
  let checkId = 0;

  async function checkJournal() {
    const current = ++checkId;
    try {
      const response = await fetch('/api/profile?mode=session', {credentials:'same-origin', cache:'no-store'});
      const session = response.ok ? await response.json() : null;
      if (current !== checkId) return;
      if (!response.ok) throw new Error('session unavailable');
      if (session?.authenticated !== true) {
        entries.replaceChildren();
        entries.hidden = true;
        locked.hidden = false;
        status.textContent = 'Connecte-toi avec Discord pour voir les nouveautés et corrections du Codex.';
        return;
      }
      const fragment = document.createDocumentFragment();
      for (const record of records) {
        const card = document.createElement('article');
        card.className = 'news-card';
        const tag = document.createElement('p');
        tag.className = 'news-meta';
        const label = document.createElement('span');
        label.className = 'news-tag';
        label.textContent = 'Codex · ' + record.version;
        tag.append(label);
        const title = document.createElement('h3');
        title.textContent = record.title;
        const paragraph = document.createElement('p');
        paragraph.textContent = record.text;
        const link = document.createElement('a');
        link.href = record.href;
        link.textContent = record.action;
        card.append(tag, title, paragraph, link);
        fragment.append(card);
      }
      entries.replaceChildren(fragment);
      entries.hidden = false;
      locked.hidden = true;
    } catch {
      if (current !== checkId) return;
      entries.replaceChildren();
      entries.hidden = true;
      locked.hidden = false;
      status.textContent = 'Impossible de vérifier la connexion pour le moment. Recharge la page ou ouvre ton profil.';
    }
  }

  checkJournal();
  window.addEventListener('pageshow', event => { if (event.persisted) checkJournal(); });
})();
