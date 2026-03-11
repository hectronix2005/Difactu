/* ===== DIFACTU ADMIN - INLINE CONTENT EDITOR ===== */
(function () {
  'use strict';

  var STORAGE_KEY = 'difactu_admin_edits';
  var CAROUSEL_KEY = 'difactu_admin_carousel';
  var editing = false;
  var toolbar, toast, modalOverlay;
  var carouselTrack = null;
  var activeImgElement = null;
  var activeCarouselIndex = null;

  // ── Helpers ──

  function getPageId() {
    var path = location.pathname.replace(/\/$/, '');
    var file = path.split('/').pop() || 'index';
    return file.replace('.html', '');
  }

  function showToast(message, type) {
    type = type || 'success';
    if (!toast) return;
    toast.textContent = message;
    toast.className = 'admin-toast admin-toast--' + type;
    void toast.offsetWidth;
    toast.classList.add('visible');
    setTimeout(function () { toast.classList.remove('visible'); }, 2400);
  }

  // ── Storage ──

  function loadEdits() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch (_) { return {}; }
  }

  function saveEdits(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function loadCarouselData() {
    try { return JSON.parse(localStorage.getItem(CAROUSEL_KEY)) || null; }
    catch (_) { return null; }
  }

  function saveCarouselData(data) {
    localStorage.setItem(CAROUSEL_KEY, JSON.stringify(data));
  }

  // ── Apply saved text/image edits on page load ──

  function applyEdits() {
    var edits = loadEdits();
    var pageId = getPageId();

    var textEls = document.querySelectorAll('[data-editable]');
    for (var i = 0; i < textEls.length; i++) {
      var key = pageId + '::' + textEls[i].getAttribute('data-editable');
      if (edits[key] !== undefined) {
        textEls[i].innerHTML = edits[key];
      }
    }

    var imgEls = document.querySelectorAll('[data-editable-img]');
    for (var j = 0; j < imgEls.length; j++) {
      var imgKey = pageId + '::img::' + imgEls[j].getAttribute('data-editable-img');
      if (edits[imgKey] !== undefined) {
        var img = imgEls[j].querySelector('img');
        if (img) img.src = edits[imgKey];
      }
    }
  }

  // ── Serialize current text edits ──

  function serializeEdits() {
    var edits = loadEdits();
    var pageId = getPageId();
    var textEls = document.querySelectorAll('[data-editable]');
    for (var i = 0; i < textEls.length; i++) {
      var key = pageId + '::' + textEls[i].getAttribute('data-editable');
      edits[key] = textEls[i].innerHTML;
    }
    return edits;
  }

  // ── Edit Mode ──

  function enableEditing() {
    editing = true;
    document.body.classList.add('admin-editing');
    toolbar.classList.add('editing');

    var textEls = document.querySelectorAll('[data-editable]');
    for (var i = 0; i < textEls.length; i++) {
      textEls[i].setAttribute('contenteditable', 'true');
    }

    var editBtn = toolbar.querySelector('.admin-toolbar__btn--edit');
    editBtn.innerHTML = '&#9724; Stop Editing';
    editBtn.classList.add('active');
    showToast('Edit mode ON - click any highlighted element', 'info');
  }

  function disableEditing() {
    editing = false;
    document.body.classList.remove('admin-editing');
    toolbar.classList.remove('editing');

    var textEls = document.querySelectorAll('[data-editable]');
    for (var i = 0; i < textEls.length; i++) {
      textEls[i].removeAttribute('contenteditable');
    }

    var editBtn = toolbar.querySelector('.admin-toolbar__btn--edit');
    editBtn.innerHTML = '&#9998; Edit';
    editBtn.classList.remove('active');
  }

  function toggleEditing() {
    if (editing) disableEditing();
    else enableEditing();
  }

  // ── Save ──

  function handleSave() {
    var edits = serializeEdits();
    saveEdits(edits);
    if (carouselTrack) syncCarouselOnSave();
    showToast('Changes saved!', 'success');
  }

  // ── Reset ──

  function handleReset() {
    if (!confirm('Reset all edits on ALL pages? This cannot be undone.')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(CAROUSEL_KEY);
    disableEditing();
    showToast('All edits cleared - reloading...', 'warning');
    setTimeout(function () { location.reload(); }, 800);
  }

  // ── Export ──

  function handleExport() {
    var edits = serializeEdits();
    if (carouselTrack) {
      edits.__carousel = getCarouselState();
      saveCarouselData(edits.__carousel);
    }
    saveEdits(edits);

    var json = JSON.stringify(edits, null, 2);
    var blob = new Blob([json], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'difactu-edits-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Edits exported as JSON', 'success');
  }

  // ── Image Modal ──

  function createModal() {
    modalOverlay = document.createElement('div');
    modalOverlay.className = 'admin-modal-overlay';
    modalOverlay.innerHTML =
      '<div class="admin-modal">' +
        '<div class="admin-modal__title">Edit Image</div>' +
        '<label class="admin-modal__label" for="admin-img-url">Image URL</label>' +
        '<input class="admin-modal__input" id="admin-img-url" type="text" placeholder="https://...">' +
        '<div class="admin-modal__divider"><span>or upload a file</span></div>' +
        '<label class="admin-modal__upload" id="admin-upload-label">' +
          '<input type="file" id="admin-img-file" accept="image/*" hidden>' +
          '<span class="admin-modal__upload-text">Click to select image</span>' +
        '</label>' +
        '<div class="admin-modal__preview"><span class="admin-modal__preview-placeholder">Preview</span></div>' +
        '<div class="admin-modal__actions">' +
          '<button class="admin-modal__btn admin-modal__btn--cancel">Cancel</button>' +
          '<button class="admin-modal__btn admin-modal__btn--apply">Apply</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modalOverlay);

    var input = modalOverlay.querySelector('#admin-img-url');
    var fileInput = modalOverlay.querySelector('#admin-img-file');
    var uploadLabel = modalOverlay.querySelector('#admin-upload-label');
    var previewArea = modalOverlay.querySelector('.admin-modal__preview');

    input.addEventListener('input', function () {
      var val = input.value.trim();
      if (val) {
        previewArea.innerHTML = '<img src="' + val.replace(/"/g, '&quot;') + '" alt="Preview" onerror="this.parentNode.innerHTML=\'<span class=admin-modal__preview-placeholder>Invalid URL</span>\'">';
        uploadLabel.querySelector('.admin-modal__upload-text').textContent = 'Click to select image';
      } else {
        previewArea.innerHTML = '<span class="admin-modal__preview-placeholder">Preview</span>';
      }
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Please select an image file', 'warning');
        return;
      }
      var reader = new FileReader();
      reader.onload = function (e) {
        var dataUrl = e.target.result;
        input.value = dataUrl;
        previewArea.innerHTML = '<img src="' + dataUrl + '" alt="Preview">';
        uploadLabel.querySelector('.admin-modal__upload-text').textContent = file.name;
      };
      reader.readAsDataURL(file);
    });

    modalOverlay.querySelector('.admin-modal__btn--cancel').addEventListener('click', closeModal);
    modalOverlay.querySelector('.admin-modal__btn--apply').addEventListener('click', handleApplyImage);
    modalOverlay.addEventListener('click', function (e) {
      if (e.target === modalOverlay) closeModal();
    });
  }

  function openModal(imgContainer) {
    activeImgElement = imgContainer;
    var img = imgContainer.querySelector('img');
    var input = modalOverlay.querySelector('#admin-img-url');
    var previewArea = modalOverlay.querySelector('.admin-modal__preview');

    if (img && img.src) {
      input.value = img.src;
      previewArea.innerHTML = '<img src="' + img.src.replace(/"/g, '&quot;') + '" alt="Preview">';
    } else {
      input.value = '';
      previewArea.innerHTML = '<span class="admin-modal__preview-placeholder">Preview</span>';
    }
    modalOverlay.classList.add('visible');
    input.focus();
  }

  function closeModal() {
    modalOverlay.classList.remove('visible');
    activeImgElement = null;
    activeCarouselIndex = null;
    // Reset file input
    var fileInput = modalOverlay.querySelector('#admin-img-file');
    if (fileInput) fileInput.value = '';
    var uploadLabel = modalOverlay.querySelector('#admin-upload-label');
    if (uploadLabel) uploadLabel.querySelector('.admin-modal__upload-text').textContent = 'Click to select image';
  }

  function handleApplyImage() {
    // Carousel logo mode
    if (activeCarouselIndex !== null) {
      handleCarouselLogoApply();
      return;
    }

    if (!activeImgElement) return;
    var input = modalOverlay.querySelector('#admin-img-url');
    var url = input.value.trim();
    if (!url) return;

    var img = activeImgElement.querySelector('img');
    if (img) img.src = url;

    var edits = loadEdits();
    var pageId = getPageId();
    var imgKey = pageId + '::img::' + activeImgElement.getAttribute('data-editable-img');
    edits[imgKey] = url;
    saveEdits(edits);
    closeModal();
    showToast('Image updated!', 'success');
  }

  // ── Image click handler ──

  function handleImgClick(e) {
    if (!editing) return;
    var container = e.target.closest('[data-editable-img]');
    if (container) {
      e.preventDefault();
      e.stopPropagation();
      openModal(container);
    }
  }

  // ══════════════════════════════════════════
  // ── Carousel Management ──
  // ══════════════════════════════════════════

  function getOriginalItems() {
    if (!carouselTrack) return [];
    return Array.prototype.slice.call(
      carouselTrack.querySelectorAll('.logos-carousel__item[data-carousel-item]')
    );
  }

  function getCarouselState() {
    var items = getOriginalItems();
    return items.map(function (el) {
      var span = el.querySelector('span');
      var img = el.querySelector('img.carousel-logo');
      return {
        name: span ? span.textContent : '',
        logo: (img && img.getAttribute('src')) ? img.getAttribute('src') : ''
      };
    });
  }

  function buildCarouselItem(index, name, logoUrl) {
    var div = document.createElement('div');
    div.className = 'logos-carousel__item';
    if (logoUrl) div.classList.add('has-logo');
    div.setAttribute('data-carousel-item', String(index));

    if (logoUrl) {
      var img = document.createElement('img');
      img.className = 'carousel-logo';
      img.src = logoUrl;
      img.alt = name;
      div.appendChild(img);
    }

    var span = document.createElement('span');
    span.setAttribute('data-editable', 'home-carousel-' + index);
    span.textContent = name;
    div.appendChild(span);

    var controls = document.createElement('div');
    controls.className = 'carousel-item__controls';
    controls.innerHTML =
      '<button class="carousel-item__ctrl-btn carousel-item__ctrl-btn--logo" title="Add/change logo">&#128247;</button>' +
      '<button class="carousel-item__ctrl-btn carousel-item__ctrl-btn--remove" title="Remove">&#10005;</button>';
    div.appendChild(controls);

    return div;
  }

  function buildCloneItem(name, logoUrl) {
    var div = document.createElement('div');
    div.className = 'logos-carousel__item logos-carousel__clone';
    if (logoUrl) {
      div.classList.add('has-logo');
      var img = document.createElement('img');
      img.className = 'carousel-logo';
      img.src = logoUrl;
      img.alt = name;
      div.appendChild(img);
    }
    var span = document.createElement('span');
    span.textContent = name;
    div.appendChild(span);
    return div;
  }

  function rebuildCarousel(data) {
    if (!carouselTrack) return;
    carouselTrack.innerHTML = '';

    for (var i = 0; i < data.length; i++) {
      carouselTrack.appendChild(buildCarouselItem(i, data[i].name, data[i].logo));
    }

    // "+" button (visible only in edit mode via CSS)
    var addBtn = document.createElement('div');
    addBtn.className = 'carousel-add-btn';
    addBtn.innerHTML = '+';
    addBtn.title = 'Add new item';
    addBtn.addEventListener('click', handleCarouselAdd);
    carouselTrack.appendChild(addBtn);

    // Clones for infinite loop animation
    var comment = document.createComment(' Duplicado para loop continuo ');
    carouselTrack.appendChild(comment);
    for (var j = 0; j < data.length; j++) {
      carouselTrack.appendChild(buildCloneItem(data[j].name, data[j].logo));
    }

    // If in edit mode, make carousel spans contenteditable
    if (editing) {
      var spans = carouselTrack.querySelectorAll('[data-carousel-item] span[data-editable]');
      for (var k = 0; k < spans.length; k++) {
        spans[k].setAttribute('contenteditable', 'true');
      }
    }
  }

  function handleCarouselAdd() {
    var data = getCarouselState();
    data.push({ name: 'New Brand', logo: '' });
    rebuildCarousel(data);
    saveCarouselData(data);
    showToast('Item added', 'info');
  }

  function handleCarouselRemove(index) {
    var data = getCarouselState();
    if (data.length <= 1) {
      showToast('Cannot remove last item', 'warning');
      return;
    }
    data.splice(index, 1);
    rebuildCarousel(data);
    saveCarouselData(data);
    showToast('Item removed', 'info');
  }

  function openCarouselLogoModal(index) {
    activeCarouselIndex = index;
    activeImgElement = null;
    var items = getOriginalItems();
    var item = items[index];
    var img = item ? item.querySelector('img.carousel-logo') : null;
    var input = modalOverlay.querySelector('#admin-img-url');
    var previewArea = modalOverlay.querySelector('.admin-modal__preview');

    if (img && img.src && img.src !== location.href) {
      input.value = img.src;
      previewArea.innerHTML = '<img src="' + img.src.replace(/"/g, '&quot;') + '" alt="Preview">';
    } else {
      input.value = '';
      previewArea.innerHTML = '<span class="admin-modal__preview-placeholder">Paste a logo URL</span>';
    }
    modalOverlay.classList.add('visible');
    input.focus();
  }

  function handleCarouselLogoApply() {
    if (activeCarouselIndex === null) return;
    var input = modalOverlay.querySelector('#admin-img-url');
    var url = input.value.trim();
    var data = getCarouselState();

    if (activeCarouselIndex < data.length) {
      data[activeCarouselIndex].logo = url;
      rebuildCarousel(data);
      saveCarouselData(data);
    }
    activeCarouselIndex = null;
    closeModal();
    showToast(url ? 'Logo updated!' : 'Logo removed', 'success');
  }

  function handleCarouselClick(e) {
    if (!editing || !carouselTrack) return;

    var logoBtn = e.target.closest('.carousel-item__ctrl-btn--logo');
    if (logoBtn) {
      var item = logoBtn.closest('[data-carousel-item]');
      if (item) {
        e.preventDefault();
        e.stopPropagation();
        openCarouselLogoModal(parseInt(item.getAttribute('data-carousel-item'), 10));
      }
      return;
    }

    var removeBtn = e.target.closest('.carousel-item__ctrl-btn--remove');
    if (removeBtn) {
      var removeItem = removeBtn.closest('[data-carousel-item]');
      if (removeItem) {
        e.preventDefault();
        e.stopPropagation();
        handleCarouselRemove(parseInt(removeItem.getAttribute('data-carousel-item'), 10));
      }
      return;
    }
  }

  function initCarousel() {
    carouselTrack = document.getElementById('logoCarouselTrack');
    if (!carouselTrack) return;

    // Apply saved carousel data
    var data = loadCarouselData();
    if (data && data.length > 0) {
      rebuildCarousel(data);
    } else {
      injectCarouselControls();
    }

    // Delegate carousel button clicks
    carouselTrack.addEventListener('click', handleCarouselClick);
  }

  function injectCarouselControls() {
    if (!carouselTrack) return;
    var items = getOriginalItems();
    for (var i = 0; i < items.length; i++) {
      if (!items[i].querySelector('.carousel-item__controls')) {
        var controls = document.createElement('div');
        controls.className = 'carousel-item__controls';
        controls.innerHTML =
          '<button class="carousel-item__ctrl-btn carousel-item__ctrl-btn--logo" title="Add/change logo">&#128247;</button>' +
          '<button class="carousel-item__ctrl-btn carousel-item__ctrl-btn--remove" title="Remove">&#10005;</button>';
        items[i].appendChild(controls);
      }
    }

    if (!carouselTrack.querySelector('.carousel-add-btn')) {
      var addBtn = document.createElement('div');
      addBtn.className = 'carousel-add-btn';
      addBtn.innerHTML = '+';
      addBtn.title = 'Add new item';
      addBtn.addEventListener('click', handleCarouselAdd);
      var firstClone = carouselTrack.querySelector('.logos-carousel__clone');
      if (firstClone) carouselTrack.insertBefore(addBtn, firstClone);
      else carouselTrack.appendChild(addBtn);
    }
  }

  function syncCarouselOnSave() {
    if (!carouselTrack) return;
    var data = getCarouselState();
    saveCarouselData(data);
    rebuildCarousel(data);
  }

  // ── Build Toolbar ──

  function createToolbar() {
    toolbar = document.createElement('div');
    toolbar.className = 'admin-toolbar';
    toolbar.innerHTML =
      '<button class="admin-toolbar__btn admin-toolbar__btn--edit" title="Toggle edit mode">&#9998; Edit</button>' +
      '<button class="admin-toolbar__btn admin-toolbar__btn--save" title="Save changes">&#128190; Save</button>' +
      '<button class="admin-toolbar__btn admin-toolbar__btn--reset" title="Reset all changes">&#128260; Reset</button>' +
      '<button class="admin-toolbar__btn admin-toolbar__btn--export" title="Export edits as JSON">&#128229; Export</button>';
    document.body.appendChild(toolbar);

    toolbar.querySelector('.admin-toolbar__btn--edit').addEventListener('click', toggleEditing);
    toolbar.querySelector('.admin-toolbar__btn--save').addEventListener('click', handleSave);
    toolbar.querySelector('.admin-toolbar__btn--reset').addEventListener('click', handleReset);
    toolbar.querySelector('.admin-toolbar__btn--export').addEventListener('click', handleExport);
  }

  function createToast() {
    toast = document.createElement('div');
    toast.className = 'admin-toast';
    document.body.appendChild(toast);
  }

  // ── Init ──

  function init() {
    createToolbar();
    createToast();
    createModal();

    // Delegate click for image editable containers
    document.addEventListener('click', handleImgClick);

    // Escape key
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (modalOverlay.classList.contains('visible')) closeModal();
        else if (editing) disableEditing();
      }
    });

    // Apply saved text/image edits
    applyEdits();

    // Initialize carousel management (only runs on pages with the carousel)
    initCarousel();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
