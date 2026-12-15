let currentGame = null;
let allArticlesIndex = [];

const ARCHIVE_CATEGORY_LABELS = {
  research: { zh: '考据', en: 'Research' },
  interview: { zh: '采访', en: 'Interview' },
  news: { zh: '资讯', en: 'News' }
};

function archiveCatLabel(category) {
  const labels = ARCHIVE_CATEGORY_LABELS[category];
  return labels ? labels[currentLang] : category;
}

function formatArchiveDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  if (currentLang === 'en') {
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
}

function articleUrl(id) {
  return 'article.html?id=' + encodeURIComponent(id);
}

function getEmbeddedArticlesData() {
  const data = window.ARCHIVE_ARTICLES_DATA;
  return data && Array.isArray(data.articles) ? data : null;
}

async function fetchArticlesIndex() {
  const urls = [
    new URL('data/articles.json', window.location.href).href,
    new URL('./data/articles.json', window.location.href).href
  ];

  let lastError = null;
  for (let i = 0; i < urls.length; i++) {
    try {
      const res = await fetch(urls[i], { cache: 'no-store' });
      if (!res.ok) {
        lastError = new Error('HTTP ' + res.status);
        continue;
      }
      const data = await res.json();
      return (data.articles || []).sort((a, b) => b.date.localeCompare(a.date));
    } catch (err) {
      lastError = err;
    }
  }

  const embedded = getEmbeddedArticlesData();
  if (embedded) {
    return embedded.articles.slice().sort((a, b) => b.date.localeCompare(a.date));
  }

  throw lastError || new Error('articles.json not found');
}

function getArticlesForGame(gameId) {
  return allArticlesIndex.filter(article => {
    return (article.games || []).some(id => String(id) === String(gameId));
  });
}

function pageLang() {
  if (typeof getSiteLang === 'function') return getSiteLang();
  return document.documentElement.lang === 'en' ? 'en' : 'zh';
}

function fieldText(obj, field) {
  if (!obj) return '';
  const zh = obj[field + 'Zh'];
  const en = obj[field + 'En'];
  if (pageLang() === 'en') return en || zh || '';
  return zh || en || '';
}

function galleryFiles(game) {
  const files = [];
  if (game.cover) files.push(game.cover);
  (game.screenshots || []).forEach(file => {
    if (file && files.indexOf(file) === -1) files.push(file);
  });
  return files;
}

function renderDescriptionHtml(text) {
  return String(text || '')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => '<p>' + escapeHtml(p).replace(/\n/g, '<br>') + '</p>')
    .join('');
}

function renderRelatedArticles(gameId) {
  const section = document.getElementById('gameRelatedArticles');
  const list = document.getElementById('gameRelatedList');
  if (!section || !list) return;

  const related = getArticlesForGame(gameId);
  if (!related.length) {
    section.classList.add('hidden');
    list.innerHTML = '';
    return;
  }

  list.innerHTML = related.map(article => {
    return (
      '<a class="game-related-card" href="' + articleUrl(article.id) + '">' +
        '<span class="game-related-cat cat-' + escapeHtml(article.category) + '">' +
          escapeHtml(archiveCatLabel(article.category)) +
        '</span>' +
        '<span class="game-related-title">' + escapeHtml(article.title) + '</span>' +
        '<span class="game-related-date">' + escapeHtml(formatArchiveDate(article.date)) + '</span>' +
      '</a>'
    );
  }).join('');

  section.classList.remove('hidden');
}

function renderRelease(game) {
  const page = document.getElementById('releasePage');
  page?.classList.remove('hidden');

  const meta = getGameRoleMeta('published');
  const label = document.getElementById('releaseLabel');
  if (label) {
    label.innerHTML =
      '<span class="lang-zh-inline">' + meta.badgeZh + '</span>' +
      '<span class="lang-en-inline">' + meta.badgeEn + '</span>';
  }

  const titleEl = document.getElementById('releaseTitle');
  if (titleEl) titleEl.textContent = gameText(game, 'title');

  const dev = fieldText(game, 'developer');
  const metaEl = document.getElementById('releaseMeta');
  if (metaEl) {
    metaEl.textContent = dev
      ? (pageLang() === 'en' ? 'Developer · ' + dev : '开发 ' + dev)
      : '';
  }

  const excerptEl = document.getElementById('releaseExcerpt');
  if (excerptEl) excerptEl.textContent = gameText(game, 'excerpt');

  const descEl = document.getElementById('releaseDesc');
  if (descEl) descEl.innerHTML = renderDescriptionHtml(gameText(game, 'description'));

  const steam = document.getElementById('releaseSteam');
  if (steam) {
    steam.href = game.steamUrl || '#';
    steam.classList.toggle('is-disabled', !game.steamUrl);
  }

  const files = galleryFiles(game);
  const stage = document.getElementById('releaseStage');
  const thumbs = document.getElementById('releaseThumbs');
  const hero = page ? page.querySelector('.release-hero') : null;

  function showShot(index) {
    const src = gameAssetUrl(game, files[index]);
    if (stage) stage.innerHTML = '<img src="' + escapeHtml(src) + '" alt="">';
    if (!thumbs) return;
    thumbs.querySelectorAll('.release-thumb').forEach((btn, i) => {
      btn.classList.toggle('is-active', i === index);
    });
  }

  if (!files.length) {
    hero?.classList.add('hidden');
  } else {
    hero?.classList.remove('hidden');
    if (thumbs) {
      thumbs.innerHTML = files.map((file, i) => {
        const src = gameAssetUrl(game, file);
        return '<button type="button" class="release-thumb" data-index="' + i + '">' +
          '<img src="' + escapeHtml(src) + '" alt="">' +
        '</button>';
      }).join('');
      thumbs.hidden = files.length < 2;
      thumbs.querySelectorAll('.release-thumb').forEach(btn => {
        btn.addEventListener('click', () => {
          showShot(Number(btn.getAttribute('data-index')) || 0);
        });
      });
    }
    showShot(0);
  }

  const people = Array.isArray(game.characters) ? game.characters : [];
  const castSection = document.getElementById('releaseCast');
  const cast = document.getElementById('releaseCharacters');
  if (!people.length) {
    castSection?.classList.add('hidden');
  } else {
    castSection?.classList.remove('hidden');
    if (cast) {
      cast.innerHTML = people.map(person => {
        const portrait = gameAssetUrl(game, person.portrait);
        const img = portrait ? '<img src="' + escapeHtml(portrait) + '" alt="">' : '';
        return '<article class="release-character">' +
          img +
          '<div class="release-character-body">' +
            '<div class="release-character-role">' + escapeHtml(fieldText(person, 'role')) + '</div>' +
            '<div class="release-character-name">' + escapeHtml(fieldText(person, 'name')) + '</div>' +
            '<p class="release-character-bio">' + escapeHtml(fieldText(person, 'bio')) + '</p>' +
          '</div></article>';
      }).join('');
    }
  }

  const journalEl = document.getElementById('releaseJournal');
  if (journalEl && window.JournalSave) {
    JournalSave.mount({ root: journalEl, kind: 'game', id: game.id });
  }
}

function renderGameDetail() {
  const wrap = document.getElementById('gameDetail');
  const empty = document.getElementById('gameNotFound');
  if (!wrap) return;

  const shell = document.getElementById('gameCardShell');
  const releaseEl = document.getElementById('releasePage');

  if (!currentGame) {
    wrap.classList.add('hidden');
    shell?.classList.remove('hidden');
    releaseEl?.classList.add('hidden');
    empty?.classList.remove('hidden');
    document.getElementById('gameRelatedArticles')?.classList.add('hidden');
    document.title = currentLang === 'en'
      ? 'Game Not Found — Weird Games Club'
      : '未找到游戏 — Weird Games Club';
    return;
  }

  empty?.classList.add('hidden');

  const title = gameText(currentGame, 'title');
  document.title = title + ' — Weird Games Club';

  if (typeof setSiteMeta === 'function') {
    setSiteMeta({
      path: 'game.html?id=' + currentGame.id,
      title: title + ' — Weird Games Club',
      description: gameText(currentGame, 'excerpt')
    });
  }

  const labelEl = document.getElementById('gameDetailLabel');
  if (labelEl) {
    if (!isGameListed(currentGame)) {
      labelEl.innerHTML =
        '<span class="lang-zh-inline">档案关联</span><span class="lang-en-inline">In the Archives</span>';
    } else {
      const meta = getGameRoleMeta(getGameRole(currentGame));
      labelEl.innerHTML =
        '<span class="lang-zh-inline">' + meta.badgeZh + '</span>' +
        '<span class="lang-en-inline">' + meta.badgeEn + '</span>';
    }
  }

  if (getGameRole(currentGame) === 'published') {
    wrap.classList.add('hidden');
    shell?.classList.add('hidden');
    renderRelease(currentGame);
    renderRelatedArticles(currentGame.id);
    return;
  }

  shell?.classList.remove('hidden');
  releaseEl?.classList.add('hidden');
  wrap.classList.remove('hidden');

  const mediaEl = document.getElementById('gameDetailMedia');
  const titleEl = document.getElementById('gameDetailTitle');
  const descEl = document.getElementById('gameDetailDesc');
  const steamEl = document.getElementById('gameSteamLink');

  if (mediaEl) {
    mediaEl.innerHTML = renderCoverHtml(currentGame, 'game-detail-cover');
  }
  if (titleEl) {
    titleEl.textContent = title;
  }
  if (descEl) {
    descEl.innerHTML = renderDescriptionHtml(gameText(currentGame, 'description'));
  }
  if (steamEl) {
    steamEl.href = currentGame.steamUrl || '#';
    steamEl.classList.toggle('is-disabled', !currentGame.steamUrl);
  }

  const journalEl = document.getElementById('journalSave');
  if (journalEl && window.JournalSave) {
    JournalSave.mount({ root: journalEl, kind: 'game', id: currentGame.id });
  }

  renderRelatedArticles(currentGame.id);
}

window.gamesRerenderDetail = renderGameDetail;

async function bootGamePage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  try {
    await loadAllGames();
  } catch (err) {
    console.warn('Using embedded games for detail page:', err);
  }

  try {
    allArticlesIndex = await fetchArticlesIndex();
  } catch (err) {
    console.warn('Article index unavailable for related archives:', err);
    allArticlesIndex = [];
  }

  currentGame = findGameById(id);
  renderGameDetail();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGamePage);
} else {
  bootGamePage();
}
