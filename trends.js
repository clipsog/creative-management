/**
 * Trends module
 */

const STATUSES = ['Idea', 'ToShoot', 'Editing', 'Published'];
const STATUS_LABELS = {
  Idea: 'Idea',
  ToShoot: 'To shoot',
  Editing: 'Editing',
  Published: 'Published',
};

const PIPELINES = {
  inspiration: {
    id: 'inspiration',
    label: 'Inspirations',
    hash: '#inspirations',
    addLabel: 'Add inspiration',
    empty: 'No inspirations yet. Save references you want to recreate.',
  },
  wip: {
    id: 'wip',
    label: 'Work in progress',
    hash: '#wip',
    addLabel: 'Add project',
    empty: 'Nothing in progress. Move an inspiration here when you start shooting.',
  },
  posted: {
    id: 'posted',
    label: 'Posted',
    hash: '#posted',
    addLabel: 'Add posted',
    empty: 'No posted content yet. Mark a project as posted when it goes live.',
  },
};

const LEGACY_HASHES = {
  '#trends': 'inspiration',
  '#tiktok': 'inspiration',
  '#instagram': 'inspiration',
};

function normalizePipeline(trend) {
  if (trend.pipeline && PIPELINES[trend.pipeline]) return trend.pipeline;
  return 'inspiration';
}

const DEFAULT_TAG_CATEGORIES = [
  {
    id: 'format',
    label: 'Format',
    tags: ['solo', 'duo', 'trio'],
  },
  {
    id: 'setting',
    label: 'Setting',
    tags: ['do from home', 'car', 'restaurant', 'bedroom', 'gym', 'outdoors', 'office'],
  },
  {
    id: 'camera',
    label: 'Camera',
    tags: ['selfie', 'tripod', 'camera man', 'horizontal'],
  },
  {
    id: 'theme',
    label: 'Theme & Aesthetic',
    tags: [
      'cozy',
      'luxury',
      'soft girl',
      'dark feminine',
      'minimalist',
      'y2k',
      'clean girl',
      'sultry',
      'playful',
      'golden hour',
      'high contrast',
      'vintage',
    ],
  },
  {
    id: 'content',
    label: 'Content',
    tags: ['lipsync', 'dance', 'transition', 'voiceover', 'greenscreen', 'storytime', 'b-roll'],
  },
  {
    id: 'style',
    label: 'Style',
    tags: ['fit check', 'grwm', 'outfit change'],
  },
  {
    id: 'props',
    label: 'Props',
    tags: [],
  },
];

function normalizeTagKey(tag) {
  return tag.trim().toLowerCase().replace(/\s+/g, ' ');
}

function cloneDefaultCategories() {
  return DEFAULT_TAG_CATEGORIES.map((cat) => ({
    id: cat.id,
    label: cat.label,
    tags: [...cat.tags],
  }));
}

function mergeTagCategories(saved) {
  const savedById = new Map((saved || []).map((cat) => [cat.id, cat]));
  return DEFAULT_TAG_CATEGORIES.map((def) => {
    const existing = savedById.get(def.id);
    if (existing) {
      return { id: def.id, label: def.label, tags: [...(existing.tags || [])] };
    }
    return { id: def.id, label: def.label, tags: [...def.tags] };
  });
}

function getTagCategories() {
  return app.tagCategories || DEFAULT_TAG_CATEGORIES;
}

function buildPresetTagLookup() {
  const map = new Map();
  getTagCategories().forEach((cat) => {
    cat.tags.forEach((tag) => map.set(normalizeTagKey(tag), cat));
  });
  return map;
}

function getAllPresetTags() {
  return getTagCategories().flatMap((cat) => cat.tags);
}

function findCategoryForTag(tag) {
  const key = normalizeTagKey(tag);
  const lookup = buildPresetTagLookup();
  return lookup.get(key) || null;
}

function getTagCategory(tag) {
  const cat = findCategoryForTag(tag);
  return cat || { id: 'custom', label: 'Custom' };
}

function groupTagsByCategory(tags) {
  const groups = new Map();
  (tags || []).forEach((tag) => {
    const key = normalizeTagKey(tag);
    if (!key) return;
    const cat = getTagCategory(key);
    if (!groups.has(cat.id)) {
      groups.set(cat.id, { id: cat.id, label: cat.label, tags: [] });
    }
    groups.get(cat.id).tags.push(key);
  });

  const order = [...getTagCategories().map((c) => c.id), 'custom'];
  return order.filter((id) => groups.has(id)).map((id) => groups.get(id));
}

const trendsModule = {
  formTags: new Set(),
  formPipeline: 'inspiration',
  filter: { query: '', tags: new Set() },
  dragTag: null,
  dragFromCategory: null,

  init() {
    this.initFilters();
    this.bindTagForm();
    document.getElementById('trend-pipeline')?.addEventListener('change', () => this.onFormPipelineChange());
  },

  onFormPipelineChange() {
    const pipelineSelect = document.getElementById('trend-pipeline');
    const pipeline = pipelineSelect?.value || this.formPipeline;
    this.formPipeline = pipeline;

    const statusField = document.getElementById('trend-status-field');
    const statusSelect = document.getElementById('trend-status');
    if (statusSelect) {
      if (pipeline === 'wip') {
        const current = statusSelect.value;
        statusSelect.innerHTML = `
          <option value="Idea">Idea</option>
          <option value="ToShoot">To shoot</option>
          <option value="Editing">Editing</option>
        `;
        if (['Idea', 'ToShoot', 'Editing'].includes(current)) statusSelect.value = current;
        else statusSelect.value = 'Idea';
      } else {
        statusSelect.innerHTML = `<option value="Idea">Idea</option>`;
        statusSelect.value = 'Idea';
      }
    }
    if (statusField) statusField.hidden = pipeline !== 'wip';
  },

  getCurrentPipeline() {
    let hash = window.location.hash || '#inspirations';
    if (LEGACY_HASHES[hash]) return LEGACY_HASHES[hash];
    const match = Object.values(PIPELINES).find((p) => p.hash === hash);
    return match ? match.id : 'inspiration';
  },

  getPipelineConfig(id) {
    return PIPELINES[id] || PIPELINES.inspiration;
  },

  normalizeTrend(trend) {
    return {
      ...trend,
      tags: Array.isArray(trend.tags) ? trend.tags : [],
      pipeline: normalizePipeline(trend),
      status: trend.status || 'Idea',
    };
  },

  syncViewChrome() {
    const pipeline = this.getCurrentPipeline();
    const config = this.getPipelineConfig(pipeline);

    document.querySelectorAll('.nav-link').forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === config.hash);
    });

    document.querySelectorAll('.view').forEach((view) => {
      view.classList.toggle('active', view.id === 'pipeline');
    });

    const title = document.getElementById('view-title');
    const addBtn = document.querySelector('[data-action="add-trend"]');
    if (title) title.textContent = config.label;
    if (addBtn) addBtn.textContent = config.addLabel;

    if (this._lastPipeline !== undefined && this._lastPipeline !== pipeline) {
      this.onPipelineChange();
    }
    this._lastPipeline = pipeline;
  },

  resolveCategories(saved) {
    return mergeTagCategories(saved);
  },

  bindTagForm() {
    const presets = document.getElementById('trend-tag-presets');
    const selected = document.getElementById('trend-tags-selected');

    if (presets) {
      presets.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        const input = e.target.closest('.tag-section-input');
        if (!input) return;
        e.preventDefault();
        e.stopPropagation();
        this.addTagToCategory(input.dataset.category, input.value);
        input.value = '';
      };

      presets.onclick = (e) => {
        const addBtn = e.target.closest('[data-add-to-category]');
        if (addBtn) {
          e.preventDefault();
          const catId = addBtn.dataset.addToCategory;
          const input = presets.querySelector(`.tag-section-input[data-category="${catId}"]`);
          this.addTagToCategory(catId, input?.value || '');
          if (input) {
            input.value = '';
            input.focus();
          }
          return;
        }

        const btn = e.target.closest('[data-tag]');
        if (!btn) return;
        e.preventDefault();
        this.toggleTag(btn.dataset.tag);
      };
    }

    if (selected) {
      selected.onclick = (e) => {
        const btn = e.target.closest('[data-remove-tag]');
        if (!btn) return;
        e.preventDefault();
        this.toggleTag(btn.dataset.removeTag);
      };
    }
  },

  renderPresetTags() {
    const el = document.getElementById('trend-tag-presets');
    if (!el) return;

    const categoriesHtml = getTagCategories().map(
      (cat) => `
        <div class="tag-category" data-category="${cat.id}">
          <span class="tag-category-label">${escapeHtml(cat.label)}</span>
          <div class="tag-category-chips">
            ${cat.tags
              .map(
                (tag) =>
                  `<button type="button" class="tag-chip" data-tag="${escapeAttr(tag)}">${escapeHtml(tag)}</button>`
              )
              .join('')}
          </div>
          <div class="tag-category-add">
            <input type="text" class="tag-section-input" data-category="${cat.id}" placeholder="Add to ${escapeAttr(cat.label)}…" autocomplete="off">
            <button type="button" class="btn sm tag-section-add-btn" data-add-to-category="${cat.id}" title="Add to ${escapeAttr(cat.label)}">+</button>
          </div>
        </div>
      `
    ).join('');

    el.innerHTML =
      categoriesHtml +
      `
        <div class="tag-category tag-category--custom" id="trend-tag-custom-group" data-category="custom" hidden>
          <span class="tag-category-label">Other</span>
          <div class="tag-category-chips"></div>
        </div>
      `;
  },

  normalizeTag(tag) {
    return tag.trim().toLowerCase().replace(/\s+/g, ' ');
  },

  setFormTags(tags) {
    this.formTags = new Set((tags || []).map((t) => this.normalizeTag(t)).filter(Boolean));
    this.syncTagPickerUi();
  },

  toggleTag(tag) {
    const key = this.normalizeTag(tag);
    if (!key) return;
    if (this.formTags.has(key)) this.formTags.delete(key);
    else this.formTags.add(key);
    this.syncTagPickerUi();
  },

  addTagToCategory(categoryId, rawValue) {
    const tag = this.normalizeTag(rawValue);
    if (!tag) return;

    const cat = app.tagCategories.find((c) => c.id === categoryId);
    if (!cat) return;

    const existingCat = findCategoryForTag(tag);
    if (existingCat && existingCat.id !== categoryId) {
      this.formTags.add(tag);
      this.syncTagPickerUi();
      return;
    }

    if (!cat.tags.some((t) => this.normalizeTag(t) === tag)) {
      cat.tags.push(tag);
      app.save();
    }

    this.formTags.add(tag);
    this.renderPresetTags();
    this.syncTagPickerUi();
  },

  getFormTags() {
    return [...this.formTags];
  },

  syncTagPickerUi() {
    const presetKeys = new Set(getAllPresetTags().map((t) => this.normalizeTag(t)));
    const customGroup = document.querySelector('#trend-tag-custom-group');
    const customChips = customGroup?.querySelector('.tag-category-chips');

    if (customGroup && customChips) {
      const extraTags = [...this.formTags].filter((t) => !presetKeys.has(t));
      customGroup.hidden = extraTags.length === 0;
      customChips.innerHTML = extraTags
        .map(
          (tag) =>
            `<button type="button" class="tag-chip active" data-tag="${escapeAttr(tag)}" data-custom="1">${escapeHtml(tag)}</button>`
        )
        .join('');
    }

    document.querySelectorAll('#trend-tag-presets .tag-chip').forEach((btn) => {
      const active = this.formTags.has(this.normalizeTag(btn.dataset.tag));
      btn.classList.toggle('active', active);
    });

    const selectedEl = document.getElementById('trend-tags-selected');
    if (!selectedEl) return;
    const tags = this.getFormTags();
    selectedEl.innerHTML = tags.length
      ? groupTagsByCategory(tags)
          .map(
            (group) => `
              <div class="tag-bubble-group">
                <span class="tag-bubble-group-label">${escapeHtml(group.label)}</span>
                <div class="tag-bubble-row">
                  ${group.tags
                    .map(
                      (tag) =>
                        `<span class="tag-bubble"><span>${escapeHtml(tag)}</span><button type="button" class="tag-bubble-remove" data-remove-tag="${escapeAttr(tag)}" aria-label="Remove ${escapeAttr(tag)}">×</button></span>`
                    )
                    .join('')}
                </div>
              </div>
            `
          )
          .join('')
      : '<span class="tag-bubbles-empty">Added tags show up here</span>';
  },

  tagsHtml(tags) {
    if (!tags?.length) return '';
    return groupTagsByCategory(tags)
      .map(
        (group) => `
          <div class="tags-group">
            <span class="tags-group-label">${escapeHtml(group.label)}</span>
            <div class="tags">
              ${group.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
            </div>
          </div>
        `
      )
      .join('');
  },

  initFilters() {
    document.getElementById('trend-search')?.addEventListener('input', (e) => {
      this.filter.query = e.target.value.trim().toLowerCase();
      this.refreshTrendsView();
    });

    document.getElementById('trend-filter-open')?.addEventListener('click', () => {
      this.openFilterDialog();
    });

    document.getElementById('trend-filter-done')?.addEventListener('click', () => {
      document.getElementById('filter-dialog')?.close();
    });

    document.getElementById('trend-filter-clear')?.addEventListener('click', () => {
      this.clearTagFilters();
    });

    const tagsEl = document.getElementById('trend-filter-tags');
    tagsEl?.addEventListener('click', (e) => {
      const deleteBtn = e.target.closest('[data-delete-tag]');
      if (deleteBtn) {
        e.preventDefault();
        e.stopPropagation();
        this.deleteTag(deleteBtn.dataset.deleteTag);
        return;
      }
      const chip = e.target.closest('[data-filter-tag]');
      if (!chip) return;
      this.toggleFilterTag(chip.dataset.filterTag);
    });

    tagsEl?.addEventListener('dragstart', (e) => {
      if (e.target.closest('[data-delete-tag]')) {
        e.preventDefault();
        return;
      }
      const chip = e.target.closest('[data-filter-tag][draggable="true"]');
      if (!chip) return;
      this.dragTag = chip.dataset.filterTag;
      this.dragFromCategory = chip.dataset.tagCategory;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', this.dragTag);
      chip.classList.add('is-dragging');
    });

    tagsEl?.addEventListener('dragend', (e) => {
      e.target.closest('[data-filter-tag]')?.classList.remove('is-dragging');
      this.dragTag = null;
      this.dragFromCategory = null;
      tagsEl.querySelectorAll('.tag-drop-zone.is-drag-over').forEach((zone) => {
        zone.classList.remove('is-drag-over');
      });
    });

    tagsEl?.addEventListener('dragover', (e) => {
      const zone = e.target.closest('.tag-drop-zone');
      if (!zone) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      tagsEl.querySelectorAll('.tag-drop-zone.is-drag-over').forEach((el) => {
        if (el !== zone) el.classList.remove('is-drag-over');
      });
      zone.classList.add('is-drag-over');
    });

    tagsEl?.addEventListener('dragleave', (e) => {
      const zone = e.target.closest('.tag-drop-zone');
      if (zone && !zone.contains(e.relatedTarget)) {
        zone.classList.remove('is-drag-over');
      }
    });

    tagsEl?.addEventListener('drop', (e) => {
      e.preventDefault();
      const zone = e.target.closest('.tag-drop-zone');
      if (!zone || !this.dragTag) return;
      zone.classList.remove('is-drag-over');
      const toCategory = zone.dataset.dropCategory;
      if (toCategory && toCategory !== this.dragFromCategory) {
        this.moveTagToCategory(this.dragTag, toCategory);
      }
    });
  },

  openFilterDialog() {
    this.renderFilterPanel();
    document.getElementById('filter-dialog')?.showModal();
  },

  toggleFilterTag(tag) {
    const key = this.normalizeTag(tag);
    if (this.filter.tags.has(key)) this.filter.tags.delete(key);
    else this.filter.tags.add(key);
    this.refreshTrendsView();
  },

  clearTagFilters() {
    this.filter.tags.clear();
    this.refreshTrendsView();
  },

  clearFilters() {
    this.filter.query = '';
    this.filter.tags.clear();
    const search = document.getElementById('trend-search');
    if (search) search.value = '';
    this.refreshTrendsView();
  },

  onPipelineChange() {
    this.filter.query = '';
    this.filter.tags.clear();
    const search = document.getElementById('trend-search');
    if (search) search.value = '';
  },

  refreshTrendsView() {
    this.renderFilterPanel();
    this.updateFilterButton();
    this.renderTrendsList();
  },

  updateFilterButton() {
    const btn = document.getElementById('trend-filter-open');
    const badge = document.getElementById('trend-filter-badge');
    const count = this.filter.tags.size;
    if (btn) btn.classList.toggle('has-filters', count > 0);
    if (badge) {
      badge.hidden = count === 0;
      badge.textContent = count > 0 ? ` ${count}` : '';
    }
  },

  collectAllTagsGrouped() {
    return groupTagsByCategory(this.collectAllTags());
  },

  getManagementTagGroups() {
    const groups = getTagCategories().map((cat) => ({
      id: cat.id,
      label: cat.label,
      tags: cat.tags.map((tag) => this.normalizeTag(tag)),
    }));

    const presetKeys = new Set(getAllPresetTags().map((tag) => normalizeTagKey(tag)));
    const orphans = this.collectAllTags().filter((tag) => !presetKeys.has(tag));
    if (orphans.length) {
      groups.push({ id: 'custom', label: 'Other', tags: orphans });
    }

    return groups;
  },

  moveTagToCategory(tag, toCategoryId) {
    const key = this.normalizeTag(tag);
    if (!key || toCategoryId === 'custom') return;

    app.tagCategories.forEach((cat) => {
      cat.tags = cat.tags.filter((t) => this.normalizeTag(t) !== key);
    });

    const target = app.tagCategories.find((cat) => cat.id === toCategoryId);
    if (target && !target.tags.some((t) => this.normalizeTag(t) === key)) {
      target.tags.push(key);
    }

    app.save();
    this.refreshTrendsView();
  },

  deleteTag(tag) {
    const key = this.normalizeTag(tag);
    if (!key) return;
    if (!confirm(`Delete "${key}"? It will be removed from all trends.`)) return;

    app.tagCategories.forEach((cat) => {
      cat.tags = cat.tags.filter((t) => this.normalizeTag(t) !== key);
    });

    app.trends.forEach((t) => {
      t.tags = (t.tags || []).filter((tg) => this.normalizeTag(tg) !== key);
    });

    this.filter.tags.delete(key);
    app.save();
    this.refreshTrendsView();
  },

  hasActiveFilters() {
    return Boolean(this.filter.query) || this.filter.tags.size > 0;
  },

  collectAllTags() {
    const tagSet = new Set();
    app.trends.forEach((t) => (t.tags || []).forEach((tag) => tagSet.add(this.normalizeTag(tag))));
    return [...tagSet].sort((a, b) => a.localeCompare(b));
  },

  applyFilters(trends) {
    const { query, tags } = this.filter;
    return trends.filter((t) => {
      const trendTags = (t.tags || []).map((tag) => this.normalizeTag(tag));
      if (tags.size > 0) {
        const matchesTag = [...tags].some((ft) => trendTags.includes(ft));
        if (!matchesTag) return false;
      }
      if (query) {
        const blob = `${t.name} ${t.hook || ''} ${trendTags.join(' ')}`.toLowerCase();
        if (!blob.includes(query)) return false;
      }
      return true;
    });
  },

  renderFilterPanel() {
    const tagsEl = document.getElementById('trend-filter-tags');
    if (!tagsEl) return;

    const activeTags = this.filter.tags;
    const groups = this.getManagementTagGroups();

    tagsEl.innerHTML = groups
      .map((group) => {
        const chipsHtml = group.tags.length
          ? group.tags
              .map((tag) => {
                const isActive = activeTags.has(tag);
                return `
                  <span
                    class="tag-chip filter-chip manage-chip${isActive ? ' active' : ''}"
                    draggable="true"
                    data-filter-tag="${escapeAttr(tag)}"
                    data-tag-category="${escapeAttr(group.id)}"
                    role="button"
                    tabindex="0"
                  >
                    <span class="tag-chip-text">${escapeHtml(tag)}</span>
                    <button type="button" class="tag-chip-delete" draggable="false" data-delete-tag="${escapeAttr(tag)}" aria-label="Delete ${escapeAttr(tag)}">×</button>
                  </span>
                `;
              })
              .join('')
          : '<span class="tag-drop-empty-hint">Drag tags here</span>';

        return `
          <div class="filter-dialog-group" data-tag-category="${escapeAttr(group.id)}">
            <span class="filter-dialog-group-label">${escapeHtml(group.label)}</span>
            <div class="tag-category-chips tag-drop-zone${group.tags.length ? '' : ' tag-drop-zone--empty'}" data-drop-category="${escapeAttr(group.id)}">
              ${chipsHtml}
            </div>
          </div>
        `;
      })
      .join('');
  },

  render() {
    this.syncViewChrome();
    const hash = window.location.hash || '#inspirations';
    if (Object.values(PIPELINES).some((p) => p.hash === hash) || LEGACY_HASHES[hash]) {
      this.refreshTrendsView();
    }
  },

  trendsForCurrentPipeline() {
    const pipeline = this.getCurrentPipeline();
    return app.trends.filter((t) => normalizePipeline(t) === pipeline);
  },

  renderTrendsList() {
    const el = document.getElementById('trends-list');
    if (!el) return;

    const config = this.getPipelineConfig(this.getCurrentPipeline());
    const trends = this.applyFilters([...this.trendsForCurrentPipeline()]);
    const filtering = this.hasActiveFilters();

    el.innerHTML = trends.length
      ? trends.map((t) => this.cardHtml(t)).join('')
      : `<p class="empty">${filtering ? 'Nothing matches your filters.' : config.empty}</p>`;

    el.querySelectorAll('[data-trend-edit]').forEach((node) => {
      node.addEventListener('click', () => this.openForm(node.dataset.trendEdit));
    });
    el.querySelectorAll('[data-trend-delete]').forEach((node) => {
      node.addEventListener('click', () => this.remove(node.dataset.trendDelete));
    });
    el.querySelectorAll('.card-move-select').forEach((select) => {
      select.addEventListener('change', () => {
        const id = select.dataset.trendId;
        const trend = app.trends.find((t) => t.id === id);
        if (!trend) return;
        const next = select.value;
        if (next === normalizePipeline(trend)) return;
        this.moveToPipeline(next, id);
      });
    });
  },

  moveToPipeline(pipeline, id, options = {}) {
    const { navigate = true } = options;
    if (!PIPELINES[pipeline]) return;
    const trend = app.trends.find((t) => t.id === id);
    if (!trend) return;

    trend.pipeline = pipeline;
    if (pipeline === 'posted') trend.status = 'Published';
    if (pipeline === 'wip' && trend.status === 'Published') trend.status = 'Editing';
    if (pipeline === 'inspiration' && trend.status === 'Published') trend.status = 'Idea';

    app.save();
    if (navigate) {
      window.location.hash = PIPELINES[pipeline].hash;
    } else {
      app.render();
    }
  },

  moveSelectHtml(t, currentPipeline) {
    const options = Object.values(PIPELINES)
      .map(
        (p) =>
          `<option value="${p.id}"${p.id === currentPipeline ? ' selected' : ''}>${escapeHtml(p.label)}</option>`
      )
      .join('');
    return `
      <label class="card-move">
        <span class="card-move-label">Move to</span>
        <select class="card-move-select" data-trend-id="${t.id}" aria-label="Move ${escapeAttr(t.name)} to section">
          ${options}
        </select>
      </label>
    `;
  },

  cardHtml(t) {
    const embed = embedForUrl(t.url);
    const pipeline = normalizePipeline(t);
    const statusLabel = STATUS_LABELS[t.status] || t.status;
    const showStatus = pipeline === 'wip';
    const moveSelect = this.moveSelectHtml(t, pipeline);

    return `
      <article class="trend-card">
        <div class="trend-card-head">
          <h3>${escapeHtml(t.name)}</h3>
          ${showStatus ? `<span class="badge badge-status">${escapeHtml(statusLabel)}</span>` : ''}
        </div>
        ${this.tagsHtml(t.tags)}
        ${embed || (t.url ? `<a href="${escapeAttr(t.url)}" target="_blank" rel="noopener">Open link</a>` : '')}
        ${t.hook ? `<p class="hook">${escapeHtml(t.hook)}</p>` : ''}
        <div class="card-actions card-actions--top">
          ${moveSelect}
        </div>
        <div class="card-actions">
          <button type="button" class="btn sm" data-trend-edit="${t.id}">Edit</button>
          <button type="button" class="btn sm danger" data-trend-delete="${t.id}">Delete</button>
        </div>
      </article>
    `;
  },

  remove(id) {
    if (!confirm('Delete this item?')) return;
    app.trends = app.trends.filter((t) => t.id !== id);
    app.save();
    app.render();
  },

  openForm(id) {
    const dialog = document.getElementById('trend-dialog');
    const t = id ? app.trends.find((x) => x.id === id) : null;
    const pipeline = t ? normalizePipeline(t) : this.getCurrentPipeline();
    this.formPipeline = pipeline;

    const config = this.getPipelineConfig(pipeline);
    document.getElementById('trend-dialog-title').textContent = t ? 'Edit' : config.addLabel;
    document.getElementById('trend-id').value = t?.id || '';
    document.getElementById('trend-name').value = t?.name || '';
    document.getElementById('trend-url').value = t?.url || '';
    document.getElementById('trend-hook').value = t?.hook || '';

    const pipelineSelect = document.getElementById('trend-pipeline');
    if (pipelineSelect) pipelineSelect.value = pipeline;

    const statusField = document.getElementById('trend-status-field');
    const statusSelect = document.getElementById('trend-status');
    if (statusField) statusField.hidden = pipeline !== 'wip';
    if (statusSelect) {
      statusSelect.innerHTML =
        pipeline === 'wip'
          ? `
            <option value="Idea">Idea</option>
            <option value="ToShoot">To shoot</option>
            <option value="Editing">Editing</option>
          `
          : `<option value="Idea">Idea</option>`;
      statusSelect.value = t?.status && pipeline === 'wip' ? t.status : 'Idea';
      if (pipeline === 'wip' && t?.status === 'Published') statusSelect.value = 'Editing';
    }

    this.onFormPipelineChange();

    this.setFormTags(t?.tags || []);
    this.renderPresetTags();
    this.bindTagForm();
    dialog.showModal();
  },

  saveFromForm() {
    const id = document.getElementById('trend-id').value;
    const pipeline = document.getElementById('trend-pipeline')?.value || this.formPipeline;
    let status = document.getElementById('trend-status').value;

    if (pipeline === 'posted') status = 'Published';
    if (pipeline === 'inspiration' && status === 'Published') status = 'Idea';

    const payload = {
      name: document.getElementById('trend-name').value.trim(),
      url: document.getElementById('trend-url').value.trim(),
      hook: document.getElementById('trend-hook').value.trim(),
      status,
      pipeline,
      tags: this.getFormTags(),
    };

    if (!payload.name) return;

    if (id) {
      const i = app.trends.findIndex((t) => t.id === id);
      if (i >= 0) app.trends[i] = { ...app.trends[i], ...payload };
    } else {
      app.trends.push({ id: app.uid('t'), ...payload });
    }

    app.save();
    document.getElementById('trend-dialog').close();
    window.location.hash = PIPELINES[pipeline].hash;
    app.render();
  },
};

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function escapeAttr(s) {
  return s.replace(/"/g, '&quot;');
}

function embedForUrl(url) {
  if (!url) return '';

  const tiktokId = parseTikTokVideoId(url);
  const ig = parseInstagramEmbed(url);

  if (tiktokId) {
    return `
      <div class="video-embed video-embed--tiktok">
        <iframe
          src="https://www.tiktok.com/embed/v2/${tiktokId}"
          title="TikTok video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
          loading="lazy"
        ></iframe>
      </div>
    `;
  }

  if (ig) {
    return `
      <div class="video-embed video-embed--instagram">
        <iframe
          src="https://www.instagram.com/${ig.type}/${ig.code}/embed/"
          title="Instagram post"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
          loading="lazy"
        ></iframe>
      </div>
    `;
  }

  return '';
}

function parseTikTokVideoId(url) {
  try {
    const u = new URL(url.trim());
    const match = u.pathname.match(/\/video\/(\d+)/) || u.pathname.match(/\/v\/(\d+)/);
    return match ? match[1] : null;
  } catch {
    const match = url.match(/tiktok\.com\/.*\/video\/(\d+)/i);
    return match ? match[1] : null;
  }
}

function parseInstagramEmbed(url) {
  try {
    const u = new URL(url.trim());
    const match = u.pathname.match(/\/(p|reel|tv)\/([A-Za-z0-9_-]+)/);
    if (!match) return null;
    return { type: match[1], code: match[2] };
  } catch {
    const match = url.match(/instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)/i);
    return match ? { type: match[1], code: match[2] } : null;
  }
}

document.addEventListener('DOMContentLoaded', () => trendsModule.init());
