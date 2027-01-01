(() => {
  const header = document.querySelector('.site-header');
  const path = window.location.pathname.split('/').pop() || 'index.html';
  const isHome = path === 'index.html' || path === 'index-de.html' || path === 'index-es.html' || path === 'index-fr.html' || path === 'index-pt.html';

  if (header && !isHome) {
    const pageLang = String(document.documentElement.lang || '').toLowerCase().split('-')[0];
    const isGerman = pageLang === 'de';
    const isSpanish = pageLang === 'es';
    const isFrench = pageLang === 'fr';
    const isPortuguese = pageLang === 'pt';
    const home = isSpanish ? 'index-es.html' : isGerman ? 'index-de.html' : isFrench ? 'index-fr.html' : isPortuguese ? 'index-pt.html' : 'index.html';
    const items = isFrench ? [
      ['Un ciel rempli d’étoiles', `${home}#stars`],
      ['L’histoire de Sky', 'skys-story-fr.html'],
      ['Comment ça fonctionne', 'how-it-works-fr.html'],
      ['Se souvenir d’un enfant', 'child-loss-memorial-fr.html'],
      ['Communauté', `${home}#guestCommunity`],
      ['Aide professionnelle', 'professional-help-fr.html']
    ] : isPortuguese ? [
      ['Um céu cheio de estrelas', `${home}#stars`],
      ['A história de Sky', 'skys-story-pt.html'],
      ['Como funciona', 'how-it-works-pt.html'],
      ['Lembrar um filho', 'child-loss-memorial-pt.html'],
      ['Comunidade', `${home}#guestCommunity`],
      ['Ajuda profissional', 'professional-help-pt.html']
    ] : isSpanish ? [["Un cielo lleno de estrellas", "index-es.html#stars"], ["La historia de Sky", "skys-story-es.html"], ["Cómo funciona", "how-it-works-es.html"], ["Recordar a un hijo", "child-loss-memorial-es.html"], ["Comunidad", "index-es.html#guestCommunity"], ["Ayuda profesional", "professional-help-es.html"]] : isGerman ? [
      ['Ein Himmel voller Sterne', `${home}#stars`],
      ['Skys Geschichte', 'skys-story-de.html'],
      ['So funktioniert es', 'how-it-works-de.html'],
      ['Sternenkind & Kindsverlust', 'sternenkind-kindsverlust.html'],
      ['Gemeinschaft', `${home}#guestCommunity`],
      ['Professionelle Hilfe', 'professional-help-de.html']
    ] : [
      ['A Sky Full of Stars', `${home}#stars`],
      ["Sky's Story", 'skys-story.html'],
      ['How It Works', 'how-it-works.html'],
      ['Child Loss Memorial', 'child-loss-memorial.html'],
      ['Community', `${home}#guestCommunity`],
      ['Professional Help', 'professional-help.html']
    ];

    let tools = header.querySelector('.header-tools');
    if (!tools) {
      tools = document.createElement('div');
      tools.className = 'header-tools';
      header.appendChild(tools);
    }

    let menuButton = tools.querySelector('.menu-button');
    if (!menuButton) {
      menuButton = document.createElement('button');
      menuButton.className = 'menu-button';
      menuButton.type = 'button';
      menuButton.setAttribute('aria-label', isSpanish ? 'Abrir navegación' : isGerman ? 'Navigation öffnen' : isFrench ? 'Ouvrir le menu de navigation' : isPortuguese ? 'Abrir o menu de navegação' : 'Open navigation');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.textContent = '☰';
      tools.appendChild(menuButton);
    }

    const existingNav = header.querySelector('.main-nav');
    const nav = existingNav || document.createElement('nav');
    nav.className = 'main-nav';
    nav.setAttribute('aria-label', isSpanish ? 'Navegación principal' : isGerman ? 'Hauptnavigation' : isFrench ? 'Navigation principale' : isPortuguese ? 'Navegação principal' : 'Primary');
    nav.replaceChildren();

    items.forEach(([label, href]) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      if (!href.includes('#') && href === path) {
        link.classList.add('is-current');
        link.setAttribute('aria-current', 'page');
      }
      nav.appendChild(link);
    });

    if (!existingNav) header.appendChild(nav);

    menuButton.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.textContent = open ? '×' : '☰';
    });
  }

  const navigation = header?.querySelector('.main-nav');
  const navigationLinks = Array.from(navigation?.querySelectorAll('a:not(.button)') || []);

  const roomSections = new Set(['#community', '#communityRoomsIntro', '#guestCommunity', '#roomArea']);
  function setCurrentNavigation(hash = window.location.hash) {
    const currentPath = window.location.pathname.split('/').pop() || 'index.html';

    navigationLinks.forEach(link => {
      const target = new URL(link.getAttribute('href'), window.location.href);
      const targetPath = target.pathname.split('/').pop() || 'index.html';
      const samePage = targetPath === currentPath;
      const isSection = samePage && target.hash && (target.hash === hash ||
        (roomSections.has(target.hash) && roomSections.has(hash)));
      const isStandalonePage = samePage && !target.hash;
      const current = isSection || isStandalonePage;

      link.classList.toggle('is-current', current);
      if (current) link.setAttribute('aria-current', target.hash ? 'location' : 'page');
      else link.removeAttribute('aria-current');
    });
  }

  setCurrentNavigation();

  if (isHome && navigationLinks.length) {
    const sections = ['stars', 'guestCommunity', 'roomArea', 'roomView']
      .map(id => document.getElementById(id))
      .filter(Boolean);

    const observer = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setCurrentNavigation(visible.target.id === 'roomView' ? '#roomArea' : `#${visible.target.id}`);
    }, { rootMargin: '-18% 0px -58% 0px', threshold: [0.08, 0.3, 0.6] });

    sections.forEach(section => observer.observe(section));
    window.addEventListener('hashchange', () => setCurrentNavigation());
    navigationLinks.forEach(link => link.addEventListener('click', () => {
      const target = new URL(link.href);
      if (target.hash) setCurrentNavigation(target.hash);
    }));
  }

  document.querySelectorAll('[data-language-link]').forEach(link => {
    link.addEventListener('click', event => {
      const target = new URL(link.getAttribute('href'), window.location.href);
      const isHomePair = /index(?:-(?:de|es|fr|pt))?\.html$/.test(target.pathname) || target.pathname.endsWith('/');
      if (isHomePair && window.location.hash) target.hash = window.location.hash;
      try { localStorage.setItem('skysbridge-language', link.dataset.languageLink || 'en'); } catch (_) {}
      event.preventDefault();
      window.location.assign(target.href);
    });
  });
})();

(() => {
  const cfg = window.SKYSBRIDGE_CONFIG || {};
  const db = window.supabase?.createClient &&
    cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY
      ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
      : null;

  const PHOTO_BUCKET = 'memory-photos';
  const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
  const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const pageLang = String(document.documentElement.lang || '').toLowerCase().split('-')[0];

  const eagerNativePhotos = document.documentElement.classList.contains('skysbridge-native');
  const TEXTS = {
    en: {
    photoLabel: 'Photo (optional)',
    chooseFile: 'Choose file',
    noFile: 'No file selected',
    photoHelp: 'JPG, PNG or WebP, maximum 5 MB. Only the owner and accepted family members can see it.',
    invalidType: 'Please choose a JPG, PNG or WebP image.',
    tooLarge: 'The photo must be 5 MB or smaller.',
    signIn: 'Please sign in before leaving a memory.',
    uploading: 'Uploading photo securely…',
    submitting: 'Saving memory…',
    success: 'Your memory was saved privately.',
    memoriesHeading: 'Memories',
    noApprovedMemories: 'There are no memories yet.',
    deleteMemory: 'Delete memory',
    deleting: 'Deleting…',
    confirmDelete: author => `Permanently delete this memory from ${author || 'this author'}? This cannot be undone.`,
    deleteFailed: message => `The memory could not be deleted: ${message}`,
    nothingDeleted: 'Nothing was deleted. Please check your permissions.',
    photoAlt: author => `Memory photo from ${author || 'a contributor'}`,
    reviewPhotoAlt: 'Photo submitted with this memory'
  },
    de: {
    photoLabel: 'Foto (optional)',
    chooseFile: 'Datei auswählen',
    noFile: 'Keine Datei ausgewählt',
    photoHelp: 'JPG, PNG oder WebP, maximal 5 MB. Nur der Besitzer und bestätigte Familienmitglieder sehen das Foto.',
    invalidType: 'Bitte wähle ein Foto im Format JPG, PNG oder WebP.',
    tooLarge: 'Das Foto darf höchstens 5 MB groß sein.',
    signIn: 'Bitte melde dich an, bevor du eine Erinnerung einreichst.',
    uploading: 'Foto wird sicher hochgeladen …',
    submitting: 'Erinnerung wird gespeichert …',
    success: 'Deine Erinnerung wurde privat gespeichert.',
    memoriesHeading: 'Erinnerungen',
    noApprovedMemories: 'Es gibt noch keine Erinnerungen.',
    deleteMemory: 'Erinnerung löschen',
    deleting: 'Wird gelöscht …',
    confirmDelete: author => `Diese Erinnerung von ${author || 'dieser Person'} dauerhaft löschen? Das kann nicht rückgängig gemacht werden.`,
    deleteFailed: message => `Die Erinnerung konnte nicht gelöscht werden: ${message}`,
    nothingDeleted: 'Es wurde nichts gelöscht. Prüfe bitte deine Berechtigung.',
    photoAlt: author => `Foto zur Erinnerung von ${author || 'einer Person'}`,
    reviewPhotoAlt: 'Foto zu dieser Erinnerung'
  },
    es: {
    photoLabel: 'Foto (opcional)',
    chooseFile: 'Seleccionar archivo',
    noFile: 'Ningún archivo seleccionado',
    photoHelp: 'JPG, PNG o WebP, máximo 5 MB. Solo el propietario y sus familiares aceptados pueden ver la foto.',
    invalidType: 'Elige una imagen JPG, PNG o WebP.',
    tooLarge: 'La foto no puede superar los 5 MB.',
    signIn: 'Inicia sesión antes de compartir un recuerdo.',
    uploading: 'Subiendo la foto de forma segura…',
    submitting: 'Guardando el recuerdo…',
    success: 'Tu recuerdo se ha guardado de forma privada.',
    memoriesHeading: 'Recuerdos',
    noApprovedMemories: 'Aún no hay recuerdos.',
    deleteMemory: 'Eliminar recuerdo',
    deleting: 'Eliminando…',
    confirmDelete: author => `¿Eliminar permanentemente este recuerdo de ${author || 'esta persona'}? Esta acción no se puede deshacer.`,
    deleteFailed: message => `No se ha podido eliminar el recuerdo: ${message}`,
    nothingDeleted: 'No se ha eliminado nada. Comprueba tus permisos.',
    photoAlt: author => `Foto de recuerdo de ${author || 'una persona de la comunidad'}`,
    reviewPhotoAlt: 'Foto enviada con este recuerdo'
  },
    fr: {
    photoLabel: 'Photo (facultative)',
    chooseFile: 'Choisir un fichier',
    noFile: 'Aucun fichier sélectionné',
    photoHelp: 'JPG, PNG ou WebP, 5 Mo maximum. Seuls la personne responsable de l’étoile et les membres de la famille acceptés peuvent voir la photo.',
    invalidType: 'Veuillez choisir une image JPG, PNG ou WebP.',
    tooLarge: 'La photo ne doit pas dépasser 5 Mo.',
    signIn: 'Veuillez vous connecter avant de partager un souvenir.',
    uploading: 'Envoi sécurisé de la photo…',
    submitting: 'Enregistrement du souvenir…',
    success: 'Votre souvenir a été enregistré en privé.',
    memoriesHeading: 'Souvenirs',
    noApprovedMemories: 'Il n’y a pas encore de souvenirs.',
    deleteMemory: 'Supprimer le souvenir',
    deleting: 'Suppression…',
    confirmDelete: author => `Supprimer définitivement ce souvenir de ${author || 'cette personne'} ? Cette action est irréversible.`,
    deleteFailed: message => `Le souvenir n’a pas pu être supprimé : ${message}`,
    nothingDeleted: 'Rien n’a été supprimé. Veuillez vérifier vos autorisations.',
    photoAlt: author => `Photo souvenir partagée par ${author || 'une personne de la communauté'}`,
    reviewPhotoAlt: 'Photo envoyée avec ce souvenir'
  },
    pt: {
    photoLabel: 'Foto (opcional)',
    chooseFile: 'Escolher arquivo',
    noFile: 'Nenhum arquivo selecionado',
    photoHelp: 'JPG, PNG ou WebP, no máximo 5 MB. Só a pessoa responsável pela estrela e os familiares aceitos podem ver a foto.',
    invalidType: 'Escolha uma imagem JPG, PNG ou WebP.',
    tooLarge: 'A foto não pode ter mais de 5 MB.',
    signIn: 'Entre na sua conta antes de compartilhar uma lembrança.',
    uploading: 'Enviando a foto com segurança…',
    submitting: 'Guardando a lembrança…',
    success: 'A sua lembrança foi guardada de forma privada.',
    memoriesHeading: 'Lembranças',
    noApprovedMemories: 'Ainda não há lembranças.',
    deleteMemory: 'Apagar lembrança',
    deleting: 'Apagando…',
    confirmDelete: author => `Apagar definitivamente esta lembrança de ${author || 'esta pessoa'}? Esta ação não pode ser desfeita.`,
    deleteFailed: message => `Não foi possível apagar a lembrança: ${message}`,
    nothingDeleted: 'Nada foi apagado. Verifique as suas permissões.',
    photoAlt: author => `Foto de lembrança de ${author || 'uma pessoa da comunidade'}`,
    reviewPhotoAlt: 'Foto enviada com esta lembrança'
  }
  };
  const text = TEXTS[pageLang] || TEXTS.en;

  let adminCache;
  let pendingPhotoTimer;

  function ensurePhotoStyles() {
    if (document.querySelector('link[data-memory-photo-styles]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'css/memory-photos-v43.css?v=43';
    link.dataset.memoryPhotoStyles = 'true';
    document.head.appendChild(link);
  }

  ensurePhotoStyles();

  function setNotice(element, message, type = '') {
    if (!element) return;
    element.hidden = false;
    element.className = `notice memory-notice ${type}`.trim();
    element.textContent = message;
  }

  async function currentUserIsAdmin() {
    if (!db) return false;
    if (adminCache !== undefined) return adminCache;

    const { data: { user }, error: userError } = await db.auth.getUser();
    if (userError || !user) {
      adminCache = false;
      return false;
    }

    const { data, error } = await db
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();

    adminCache = !error && data?.is_admin === true;
    return adminCache;
  }

  if (db) {
    db.auth.onAuthStateChange(() => {
      adminCache = undefined;
      window.setTimeout(schedulePendingPhotoEnhancement, 0);
    });
  }

  function validatePhoto(file) {
    if (!file || !file.size) return null;
    if (!ALLOWED_PHOTO_TYPES.has(file.type)) return text.invalidType;
    if (file.size > MAX_PHOTO_BYTES) return text.tooLarge;
    return null;
  }

  function fileExtension(file) {
    if (file.type === 'image/png') return 'png';
    if (file.type === 'image/webp') return 'webp';
    return 'jpg';
  }

  function makePhotoPath(userId, file) {
    const token = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return `${userId}/${token}.${fileExtension(file)}`;
  }

  async function signedPhotoUrl(path) {
    if (!db || !path) return null;
    const { data, error } = await db.storage
      .from(PHOTO_BUCKET)
      .download(path);
    if (error || !data) return null;
    return URL.createObjectURL(data);
  }

  function formatMemoryDate(value) {
    if (!value) return '';
    return new Intl.DateTimeFormat(
      ({ es: 'es-ES', de: 'de-DE', fr: 'fr', pt: 'pt-BR' })[pageLang] || 'en-GB',
      { day: 'numeric', month: 'long', year: 'numeric' }
    ).format(new Date(value));
  }

  function buildPhotoField(form) {
    if (form.querySelector('[data-memory-photo-field]')) {
      return form.querySelector('input[name="memory_photo"]');
    }

    const label = document.createElement('label');
    label.className = 'memory-photo-field';
    label.dataset.memoryPhotoField = 'true';
    label.append(document.createTextNode(text.photoLabel));

    const input = document.createElement('input');
    input.type = 'file';
    input.name = 'memory_photo';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.className = 'memory-photo-input';
    input.style.position = 'absolute';
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.opacity = '0';
    input.style.overflow = 'hidden';

    const picker = document.createElement('span');
    picker.className = 'button button-gold memory-photo-picker';
    picker.textContent = text.chooseFile;
    picker.style.display = 'inline-flex';
    picker.style.marginTop = '0.65rem';
    picker.style.marginRight = '0.75rem';
    picker.style.cursor = 'pointer';
    picker.style.padding = '9px 13px';
    picker.style.fontSize = '0.9rem';
    picker.style.lineHeight = '1.25';
    picker.style.minHeight = '0';
    picker.style.width = 'auto';
    picker.style.boxShadow = 'none';
    const filename = document.createElement('span');
    filename.className = 'memory-photo-filename';
    filename.textContent = text.noFile;

    const help = document.createElement('small');
    help.className = 'memory-photo-help';
    help.textContent = text.photoHelp;

    const preview = document.createElement('div');
    preview.className = 'memory-photo-preview';
    preview.hidden = true;

    label.append(input, picker, filename, help, preview);

    const submitButton = form.querySelector('button[type="submit"]');
    form.insertBefore(label, submitButton || form.firstChild);

    let previewUrl = null;
    input.addEventListener('change', () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }

      preview.replaceChildren();
      preview.hidden = true;

      const file = input.files?.[0];
      filename.textContent = file?.name || text.noFile;
      if (!file) return;

      const error = validatePhoto(file);
      if (error) {
        input.value = '';
        filename.textContent = text.noFile;
        const status = form.querySelector('#memoryStatus');
        setNotice(status, error, 'error');
        return;
      }

      previewUrl = URL.createObjectURL(file);
      const image = document.createElement('img');
      image.src = previewUrl;
      image.alt = '';
      preview.appendChild(image);
      preview.hidden = false;
    });

    return input;
  }

  function enhanceMemoryForm(form, target) {
    const memorialId = typeof target === 'object' ? String(target?.memorialId || '') : '';
    const starSlug = typeof target === 'string' ? target : String(target?.starSlug || '');
    if (!form || (!memorialId && !starSlug) || !db) return;

    const input = buildPhotoField(form);
    if (starSlug) form.dataset.memoryPhotoSlug = starSlug;
    if (memorialId) form.dataset.memoryPhotoMemorialId = memorialId;

    form.onsubmit = async event => {
      event.preventDefault();

      const status = form.querySelector('#memoryStatus');
      const submitButton = form.querySelector('button[type="submit"]');
      const originalButtonText = submitButton?.textContent || '';

      const { data: { user }, error: userError } = await db.auth.getUser();
      if (userError || !user || user.is_anonymous) {
        setNotice(status, text.signIn, 'error');
        return;
      }

      const values = new FormData(form);
      const file = input?.files?.[0];
      const validationError = validatePhoto(file);
      if (validationError) {
        setNotice(status, validationError, 'error');
        return;
      }

      let photoPath = null;

      try {
        if (submitButton) submitButton.disabled = true;

        if (file) {
          setNotice(status, text.uploading);
          photoPath = makePhotoPath(user.id, file);

          const { error: uploadError } = await db.storage
            .from(PHOTO_BUCKET)
            .upload(photoPath, file, {
              cacheControl: '3600',
              contentType: file.type,
              upsert: false
            });

          if (uploadError) throw uploadError;
        }

        setNotice(status, text.submitting);

        const payload = {
          ...(memorialId ? { memorial_id: memorialId } : { star_slug: starSlug }),
          user_id: user.id,
          author_name: values.get('author_name'),
          message: values.get('message'),
          photo_path: photoPath
        };

        const { error: insertError } = await db.from('memories').insert(payload);
        if (insertError) throw insertError;

        form.reset();
        const filename = form.querySelector('.memory-photo-filename');
        if (filename) filename.textContent = text.noFile;
        const preview = form.querySelector('.memory-photo-preview');
        if (preview) {
          preview.replaceChildren();
          preview.hidden = true;
        }
        setNotice(status, text.success, 'success');
        if (form.isConnected && form.closest('.memory-section') && !form.closest('#modal')?.hidden) {
          void showApprovedMemories(memorialId ? { memorialId } : starSlug);
        }
      } catch (error) {
        if (photoPath) {
          await db.storage.from(PHOTO_BUCKET).remove([photoPath]);
        }
        setNotice(status, error?.message || String(error), 'error');
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = originalButtonText;
        }
      }
    };
  }

  async function waitForMemorySection() {
    for (let i = 0; i < 40; i++) {
      const section = document.querySelector('#modal:not([hidden]) #memorySection')
        || document.querySelector('#modal:not([hidden]) .memory-section')
        || document.querySelector('.sky-native-modal:target #memorySection')
        || document.querySelector('.sky-native-modal:target .memory-section');
      if (section) return section;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return null;
  }

  async function showApprovedMemories(target) {
    const memorialId = typeof target === 'object' ? String(target?.memorialId || '') : '';
    const starSlug = typeof target === 'string' ? target : String(target?.starSlug || '');
    if (!db || (!memorialId && !starSlug)) return;

    const section = await waitForMemorySection();
    if (!section) return;

    let form = section.querySelector('#memoryForm');
    const accessArgs = { p_star_slug: starSlug || null, p_memorial_id: memorialId || null };
    if (form) form.hidden = true;
    const { data: { user } } = await db.auth.getUser();
    const access = user && !user.is_anonymous
      ? await db.rpc('family_memory_access', { ...accessArgs, p_owner_only: false })
      : { data: false };
    const allowed = access.data === true && !access.error;
    if (!section.isConnected) return;
    if (form && allowed) {
      enhanceMemoryForm(form, memorialId ? { memorialId } : starSlug);
      form.hidden = false;
    } else if (form) {
      form.remove();
      section.querySelector('.memory-intro')?.remove();
      form = null;
    }

    const previousList = section.querySelector('#approvedMemories');
    previousList?.querySelectorAll('img').forEach(image => {
      if (image.src.startsWith('blob:')) URL.revokeObjectURL(image.src);
    });
    previousList?.remove();

    const parentColumn = memorialId ? 'memorial_id' : 'star_slug';
    const parentId = memorialId || starSlug;
    let result = await db
      .from('memories')
      .select('id,user_id,author_name,message,photo_path,created_at')
      .eq(parentColumn, parentId)
      .eq('archived', false)
      .order('created_at', { ascending: false });

    if (result.error && /photo_path/i.test(result.error.message || '')) {
      result = await db
        .from('memories')
        .select('id,user_id,author_name,message,created_at')
        .eq(parentColumn, parentId)
        .eq('archived', false)
        .order('created_at', { ascending: false });
    }

    if (result.error) return;

    const memories = result.data || [];
    if (!memories.length && !form) {
      section.hidden = true;
      return;
    }
    section.hidden = false;

    const ownerAccess = allowed && memories.length
      ? await db.rpc('family_memory_access', { ...accessArgs, p_owner_only: true })
      : { data: false };
    const canDelete = ownerAccess.data === true && !ownerAccess.error;
    const rows = await Promise.all(memories.map(async item => ({
      ...item,
      photoUrl: item.photo_path ? await signedPhotoUrl(item.photo_path) : null
    })));

    const list = document.createElement('section');
    list.id = 'approvedMemories';
    list.className = 'approved-memories';

    const listHeading = document.createElement('h4');
    listHeading.className = 'approved-memories-heading';
    listHeading.textContent = text.memoriesHeading;
    list.appendChild(listHeading);

    if (!rows.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = text.noApprovedMemories;
      list.appendChild(empty);
    }

    rows.forEach(item => {
      const card = document.createElement('article');
      card.className = 'approved-memory-card';

      if (item.photoUrl) {
        const figure = document.createElement('figure');
        figure.className = 'approved-memory-photo';

        const image = document.createElement('img');
        image.src = item.photoUrl;
        image.alt = text.photoAlt(item.author_name);
        image.loading = eagerNativePhotos ? 'eager' : 'lazy';

        figure.appendChild(image);
        card.appendChild(figure);
      }

      const message = document.createElement('p');
      message.className = 'approved-memory-message';
      message.textContent = item.message;

      const author = document.createElement('p');
      author.className = 'approved-memory-author';
      const memoryDate = formatMemoryDate(item.created_at);
      author.textContent = [item.author_name || '', memoryDate]
        .filter(Boolean)
        .join(' · ');

      card.append(message, author);

      if (canDelete || (allowed && user?.id === item.user_id)) {
        const actions = document.createElement('div');
        actions.className = 'approved-memory-actions';

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'button button-danger';
        deleteButton.textContent = text.deleteMemory;

        deleteButton.addEventListener('click', async event => {
          event.preventDefault();
          event.stopPropagation();

          const confirmed = window.confirm(text.confirmDelete(item.author_name));
          if (!confirmed) return;

          const originalText = deleteButton.textContent;
          deleteButton.disabled = true;
          deleteButton.textContent = text.deleting;

          const { data: deletedRows, error: deleteError } = await db
            .from('memories')
            .delete()
            .eq('id', item.id)
            .select('id');

          if (deleteError) {
            deleteButton.disabled = false;
            deleteButton.textContent = originalText;
            window.alert(text.deleteFailed(deleteError.message));
            return;
          }

          if (!deletedRows?.length) {
            deleteButton.disabled = false;
            deleteButton.textContent = originalText;
            window.alert(text.nothingDeleted);
            return;
          }

          if (item.photo_path) {
            await db.storage.from(PHOTO_BUCKET).remove([item.photo_path]);
          }

          card.remove();
          if (list.querySelectorAll('.approved-memory-card').length === 0) list.remove();
        });

        actions.appendChild(deleteButton);
        card.appendChild(actions);
      }

      list.appendChild(card);
    });

    if (form) form.insertAdjacentElement('beforebegin', list);
    else section.appendChild(list);
  }

  async function enhancePendingMemoryPhotos() {
    if (!db) return;
    const target = document.querySelector('#pendingMemories');
    if (!target) return;
    if (!(await currentUserIsAdmin())) return;

    const { data, error } = await db
      .from('memories')
      .select('id,photo_path')
      .eq('approved', false)
      .is('rejection_reason', null)
      .order('created_at', { ascending: true });

    if (error || !data?.length) return;

    for (const item of data) {
      if (!item.photo_path) continue;
      const button = target.querySelector(`.review-memory[data-id="${item.id}"]`);
      const reviewItem = button?.closest('.review-item');
      if (!reviewItem || reviewItem.querySelector('[data-review-memory-photo]')) continue;

      const url = await signedPhotoUrl(item.photo_path);
      if (!url) continue;

      const figure = document.createElement('figure');
      figure.className = 'review-memory-photo';
      figure.dataset.reviewMemoryPhoto = 'true';

      const image = document.createElement('img');
      image.src = url;
      image.alt = text.reviewPhotoAlt;
      image.loading = eagerNativePhotos ? 'eager' : 'lazy';

      figure.appendChild(image);
      const actions = reviewItem.querySelector('.review-actions');
      reviewItem.insertBefore(figure, actions || null);
    }
  }

  function schedulePendingPhotoEnhancement() {
    window.clearTimeout(pendingPhotoTimer);
    pendingPhotoTimer = window.setTimeout(enhancePendingMemoryPhotos, 80);
  }

  const pendingTarget = document.querySelector('#pendingMemories');
  if (pendingTarget) {
    const observer = new MutationObserver(schedulePendingPhotoEnhancement);
    observer.observe(pendingTarget, { childList: true, subtree: true });
  }

  document.addEventListener('click', event => {
    const star = event.target.closest?.('[data-star]');
    if (star) showApprovedMemories(star.dataset.star);

    const declineButton = event.target.closest?.('.review-memory[data-decision="decline"]');
    if (declineButton && db) {
      const memoryId = declineButton.dataset.id;
      if (memoryId) {
        void (async () => {
          const { data } = await db
            .from('memories')
            .select('photo_path')
            .eq('id', memoryId)
            .maybeSingle();

          if (data?.photo_path) {
            window.setTimeout(() => {
              void db.storage.from(PHOTO_BUCKET).remove([data.photo_path]);
            }, 900);
          }
        })();
      }
    }
  }, true);

  window.addEventListener('skysbridge:open-memorial', event => {
    const memorialId = String(event.detail?.memorialId || '');
    if (memorialId) void showApprovedMemories({ memorialId });
  });

  schedulePendingPhotoEnhancement();
})();

/* Keep a clear route home from every content page and normalize Contact across languages. */
(() => {
  const lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
  const path = location.pathname.split('/').pop().toLowerCase();
  const isHome = path === '' || path === 'index.html' || path === 'index-de.html' || path === 'index-es.html' || path === 'index-fr.html' || path === 'index-pt.html';
  const header = document.querySelector('.site-header');

  if (header && !isHome && !document.querySelector('.site-home-return')) {
    const homeLink = document.createElement('a');
    homeLink.className = 'site-home-return';
    homeLink.href = lang === 'de' ? 'index-de.html' : lang === 'es' ? 'index-es.html' : lang === 'fr' ? 'index-fr.html' : lang === 'pt' ? 'index-pt.html' : 'index.html';
    const arrow = document.createElement('span');
    arrow.className = 'site-home-return__arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '←';
    const label = document.createElement('span');
    label.textContent = lang === 'de' ? 'Startseite' : lang === 'es' ? 'Inicio' : lang === 'fr' ? 'Accueil' : lang === 'pt' ? 'Início' : 'Home';
    homeLink.append(arrow, label);
    homeLink.setAttribute('aria-label', lang === 'de' ? 'Zur Startseite' : lang === 'es' ? 'Volver al inicio' : lang === 'fr' ? 'Retour à l’accueil' : lang === 'pt' ? 'Voltar ao início' : 'Return to the home page');
    header.insertAdjacentElement('afterend', homeLink);
  }

  const footerNav = document.querySelector('footer nav');
  if (footerNav && !document.querySelector('footer .footer-contact')) {
    const contactLink = Array.from(footerNav.querySelectorAll('a')).find(link =>
      /^mailto:together@skysbridge\.org(?:\?|$)/i.test(link.getAttribute('href') || '')
    );
    if (contactLink) {
      const contact = document.createElement('div');
      contact.className = 'footer-contact';
      const star = document.createElement('span');
      star.className = 'footer-contact-star';
      star.setAttribute('aria-hidden', 'true');
      star.textContent = '✦';
      contact.append(star, contactLink);
      footerNav.insertAdjacentElement('afterend', contact);
    }
  }
})();

/* Keep the web header on one row. Reuse the original links and auth action. */
;(() => {
  const header = document.querySelector('.site-header');
  const tools = header?.querySelector('.header-tools');
  const links = tools?.querySelector('.language-switch');
  const menu = tools?.querySelector('.menu-button');
  const nav = header?.querySelector('.main-nav');
  if (!links || !menu || !nav || header.querySelector('.sb-mobile-lang')) return;
  const choices = Array.from(links.querySelectorAll('a[data-language-link]'));
  if (!choices.length) return;
  const auth = tools.querySelector('[data-header-auth]');
  const mobile = matchMedia('(max-width: 900px)');
  const style = document.createElement('style');
  style.textContent = `
    html body .site-header .sb-mobile-lang {display:none}
    @media (max-width:900px) {
      html body header.site-header.sb-one-row {
        flex-flow:row nowrap;justify-content:space-between;gap:6px;padding:7px 12px;
      }
      html body header.site-header.sb-one-row > .brand {
        flex:1 1 auto;min-width:0;justify-content:flex-start;
      }
      html body header.site-header.sb-one-row > .brand img {
        width:min(100%,215px)!important;max-width:100%;height:48px;object-fit:contain;object-position:left center;
      }
      html body header.site-header.sb-one-row > .header-tools {
        margin:0;flex:0 0 auto;flex-wrap:nowrap;gap:8px;
      }
      html body header.sb-one-row .header-tools .language-switch {display:none!important}
      html body header.sb-one-row .sb-mobile-lang {
        display:grid;place-items:center;position:relative;width:60px;height:44px;
        font:600 13px system-ui;color:#f4d493;
      }
      .sb-mobile-lang::before {content:"";position:absolute;inset:5px 0;border:1px solid #e8bf7180;border-radius:20px}
      .sb-mobile-lang:focus-within::before {outline:2px solid #ffe2a1}
      html body header.sb-one-row .sb-mobile-lang select {
        position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px;
      }
      html body header.sb-one-row nav.main-nav.open {max-height:calc(100dvh - 68px);overflow-y:auto;box-sizing:border-box}
      html body header.sb-one-row nav.main-nav > [data-header-auth] {
        display:flex;flex:none;width:auto;min-height:44px;align-self:stretch;margin:4px 0;font-size:16px;
      }
    }`;
  document.head.append(style);
  const box = document.createElement('div');
  box.className = 'sb-mobile-lang notranslate';
  const select = document.createElement('select');
  const lang = document.documentElement.lang.split('-')[0];
  select.setAttribute('aria-label',({de:'Sprache',es:'Idioma',pt:'Idioma',fr:'Langue'})[lang] || 'Language');
  const current = choices.find(a=>a.matches('.is-active,[aria-current="page"]')) ||
    choices.find(a=>a.dataset.languageLink===lang) || choices[0];
  for (const a of choices) select.add(new Option(a.title || a.textContent,a.dataset.languageLink));
  select.value = current.dataset.languageLink;
  select.onchange = () => {
    const target = choices[select.selectedIndex];
    select.value = current.dataset.languageLink;
    target?.click();
  };
  box.append(current.dataset.languageLink.toUpperCase()+' ▾',select);
  links.after(box);
  function syncHeader(){
    const compact = mobile.matches && !document.documentElement.matches('.native-app,.skysbridge-native') && !window.Capacitor?.isNativePlatform?.();
    header.classList.toggle('sb-one-row',compact);
    if (!auth) return;
    if (compact) nav.append(auth);
    else menu.before(auth);
  }
  auth?.addEventListener('click',()=>{
    if (nav.contains(auth) && nav.classList.contains('open')) menu.click();
  });
  mobile.addEventListener('change',syncHeader);
  syncHeader();
})();
