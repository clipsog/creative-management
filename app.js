/**
 * Creator OS — core state & routing
 */

const STORAGE_KEY = 'creator_os_v2';

const app = {
  trends: [],
  tagCategories: null,

  init() {
    this.load();
    this.bindGlobal();
    this.setupRouting();
    this.render();
  },

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        this.trends = (data.trends || []).map((t) => trendsModule.normalizeTrend(t));
        this.tagCategories = trendsModule.resolveCategories(data.tagCategories);
        return;
      }
      const legacy = localStorage.getItem('creator_os_state');
      if (legacy) {
        const data = JSON.parse(legacy);
        this.trends = (data.trends || []).map((t) =>
          trendsModule.normalizeTrend({
            id: t.id,
            name: t.name,
            platform: t.platform,
            url: t.url || '',
            hook: t.hook || '',
            status: t.status,
            tags: Array.isArray(t.tags) ? t.tags : [],
          })
        );
        this.tagCategories = trendsModule.resolveCategories(null);
        this.save();
        return;
      }
    } catch (_) {}
    this.seed();
  },

  save() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        trends: this.trends,
        tagCategories: this.tagCategories,
      })
    );
  },

  seed() {
    this.tagCategories = trendsModule.resolveCategories(null);
    this.trends = [
      trendsModule.normalizeTrend({
        id: 't1',
        name: 'Sourdough vent voice overlay',
        platform: 'TikTok',
        url: '',
        hook: 'Kitchen B-roll + voice note about burnout',
        status: 'ToShoot',
        pipeline: 'wip',
        tags: ['solo', 'do from home', 'lipsync'],
      }),
      trendsModule.normalizeTrend({
        id: 't2',
        name: 'Owned channel carousel',
        platform: 'Instagram',
        url: '',
        hook: '3 slides: silhouette → “algorithm is rented land” → CTA',
        status: 'Idea',
        pipeline: 'inspiration',
        tags: [],
      }),
    ];
    this.save();
  },

  setupRouting() {
    const show = () => {
      let hash = window.location.hash || '#inspirations';
      const legacy = ['#trends', '#tiktok', '#instagram', '#chatters'];
      if (legacy.includes(hash)) {
        hash = '#inspirations';
        window.location.replace(hash);
        return;
      }

      trendsModule.syncViewChrome();
      this.render();
    };

    window.addEventListener('hashchange', show);
    show();
  },

  bindGlobal() {
    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const action = btn.dataset.action;
      if (action === 'add-trend') {
        trendsModule.openForm(null);
      } else if (action === 'close-dialog') {
        btn.closest('dialog')?.close();
      }
    });

    document.getElementById('trend-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      trendsModule.saveFromForm();
    });
  },

  render() {
    trendsModule.render();
  },

  uid(prefix) {
    return `${prefix}-${Date.now()}`;
  },
};

document.addEventListener('DOMContentLoaded', () => app.init());
