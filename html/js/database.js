'use strict';

const DatabaseSync = {
  client: null,
  user: null,
  isAdmin: false,
  native: false,
  localDb: null,
  applyingRemote: false,
  saveTimer: 0,
  adminTimer: 0,
  metaKey: 'iceRun_sync_meta_v1',
  adminMetaKey: 'iceRun_admin_sync_meta_v1',
  handledUserId: null,
  async init() {
    await this.openLocalDatabase();
    const config = window.ICE_RUN_DATABASE_CONFIG || {};
    if (!config.url || !config.anonKey || !window.supabase?.createClient) {
      this.bindUI();
      this.setStatus('Base local activa. Configura Supabase para sincronizar en la nube.');
      return;
    }

    this.client = window.supabase.createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    this.native = !!window.Capacitor?.isNativePlatform?.();
    await this.installNativeAuth();
    this.client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        this.handleSession(session).catch(error => this.reportError('No se pudo procesar la sesión', error));
      }, 0);
    });
    this.bindUI();
    const { data, error } = await this.client.auth.getSession();
    if (error) {
      this.reportError('No se pudo recuperar la sesión de Supabase', error);
      return;
    }
    await this.handleSession(data.session);
  },
  async openLocalDatabase() {
    if (!('indexedDB' in window)) return;
    this.localDb = await new Promise((resolve, reject) => {
      const request = indexedDB.open('ice-run-local-v1', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('No se pudo abrir IndexedDB'));
    }).catch(error => {
      console.error('[Database] IndexedDB no está disponible:', error);
      return null;
    });
    if (!this.localDb) return;
    try {
      let localSave = null;
      try {
        localSave = localStorage.getItem(Save.KEY);
      } catch (error) {
        console.warn('[Database] localStorage no está disponible; se intentará recuperar IndexedDB:', error);
      }
      if (!localSave) {
        const snapshot = await this.getLocal('save');
        if (snapshot) {
          try {
            localStorage.setItem(Save.KEY, JSON.stringify(snapshot));
          } catch (error) {
            console.warn('[Database] No se pudo restaurar localStorage; se usará el respaldo IndexedDB:', error);
          }
          save = Save.load(snapshot);
          UI.refreshLobby?.();
        }
      } else {
        await this.putLocal('save', save);
      }
      let localAdmin = null;
      try {
        localAdmin = localStorage.getItem('iceRun_admin_v1');
      } catch (error) {
        console.warn('[Database] No se pudo leer el admin local; se intentará recuperar IndexedDB:', error);
      }
      if (localAdmin) {
        await this.putLocal('admin', JSON.parse(localAdmin));
      } else {
        const adminSnapshot = await this.getLocal('admin');
        if (adminSnapshot) AdminSystem.importJson(JSON.stringify(adminSnapshot));
      }
    } catch (error) {
      console.error('[Database] No se pudo recuperar el respaldo local:', error);
    }
  },
  getLocal(key) {
    if (!this.localDb) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const transaction = this.localDb.transaction('snapshots', 'readonly');
      const request = transaction.objectStore('snapshots').get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('No se pudo leer IndexedDB'));
    });
  },
  putLocal(key, value) {
    if (!this.localDb) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const transaction = this.localDb.transaction('snapshots', 'readwrite');
      transaction.objectStore('snapshots').put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('No se pudo actualizar IndexedDB'));
    }).catch(error => {
      console.error(`[Database] No se pudo guardar ${key} en IndexedDB:`, error);
    });
  },
  bindUI() {
    document.getElementById('btn-google-sign-in')?.addEventListener('click', () => {
      this.signInWithGoogle().catch(error => this.reportError('No se pudo iniciar sesión con Google', error));
    });
    document.getElementById('btn-google-sign-out')?.addEventListener('click', () => {
      this.signOut().catch(error => this.reportError('No se pudo cerrar sesión', error));
    });
    document.getElementById('btn-database-sync')?.addEventListener('click', () => {
      this.syncNow().catch(error => this.reportError('Falló la sincronización', error));
    });
  },
  isAuthenticated() {
    return !!this.user;
  },
  async signInWithGoogle() {
    if (!this.client) {
      this.setStatus('Falta configurar la URL y la clave pública de Supabase.');
      return;
    }
    const config = window.ICE_RUN_DATABASE_CONFIG || {};
    const redirectTo = this.native
      ? 'icerun://auth/callback'
      : (config.redirectUrl || window.location.href);
    const { data, error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: this.native },
    });
    if (error) {
      this.reportError('No se pudo iniciar sesión con Google', error);
      return;
    }
    if (!this.native) return;
    try {
      if (!data.url) throw new Error('Supabase no devolvió la URL OAuth');
      if (this.nativePlugins?.Browser) await this.nativePlugins.Browser.open({ url: data.url });
      else if (window.Capacitor?.Plugins?.Browser) await window.Capacitor.Plugins.Browser.open({ url: data.url });
      else window.open(data.url, '_system');
    } catch (error) {
      this.reportError('No se pudo abrir el inicio de sesión del sistema', error);
    }
  },
  async signOut() {
    if (!this.client) return;
    const { error } = await this.client.auth.signOut();
    if (error) this.reportError('No se pudo cerrar sesión', error);
    else {
      this.user = null;
      this.isAdmin = false;
      this.refreshAccountUI();
      this.setStatus('Sesión cerrada. El guardado local sigue disponible.');
    }
  },
  async installNativeAuth() {
    if (!this.native) return;
    try {
      const [appModule, browserModule] = await Promise.all([
        import('https://esm.sh/@capacitor/app@7?bundle'),
        import('https://esm.sh/@capacitor/browser@7?bundle'),
      ]);
      this.nativePlugins = { App: appModule.App, Browser: browserModule.Browser };
      await this.nativePlugins.App.addListener('appUrlOpen', async ({ url }) => {
        if (!url.startsWith('icerun://auth/callback')) return;
        const code = new URL(url).searchParams.get('code');
        if (!code) {
          this.setStatus('Google no devolvió el código de autorización.');
          return;
        }
        const { error } = await this.client.auth.exchangeCodeForSession(code);
        if (error) this.reportError('No se pudo completar el inicio de sesión', error);
        await this.nativePlugins.Browser.close();
      });
    } catch (error) {
      this.reportError('No se pudieron cargar los plugins OAuth de Capacitor', error);
    }
  },
  async handleSession(session) {
    this.user = session?.user || null;
    this.refreshAccountUI();
    if (!this.user || !this.client) {
      this.handledUserId = null;
      return;
    }
    if (this.handledUserId === this.user.id) return;
    this.handledUserId = this.user.id;
    const membershipReady = await this.loadAdminMembership();
    await this.syncNow(membershipReady);
  },
  async loadAdminMembership() {
    const { data, error } = await this.client
      .from('ice_run_admins')
      .select('user_id')
      .eq('user_id', this.user.id)
      .maybeSingle();
    if (error) {
      this.reportError('No se pudo comprobar el acceso de administrador', error);
      return false;
    }
    this.isAdmin = !!data;
    return true;
  },
  async syncNow(membershipReady = true) {
    if (!this.client || !this.user) {
      this.setStatus('Inicia sesión con Google para sincronizar.');
      return;
    }
    this.setStatus('Sincronizando progreso y ajustes…');
    try {
      const result = await this.syncPlayerSave();
      if (!result) return;
      if (!await this.syncAdminConfiguration()) return;
      if (!await this.syncRedeemCodes()) return;
      if (!await this.syncRedemptions()) return;
      this.setStatus(membershipReady
        ? `Sincronizado · ${this.user.email || 'Google'}${this.isAdmin ? ' · administrador' : ''}`
        : 'Progreso sincronizado, pero no se pudo comprobar el permiso admin.');
    } catch (error) {
      this.reportError('Falló la sincronización', error);
    }
  },
  async syncPlayerSave() {
    const { data: cloud, error } = await this.client
      .from('ice_run_player_saves')
      .select('data, updated_at')
      .eq('user_id', this.user.id)
      .maybeSingle();
    if (error) {
      this.reportError('No se pudo leer el progreso en la nube', error);
      return false;
    }
    const storedTimestamp = Number(localStorage.getItem(this.metaKey) || 0);
    const hasLegacySave = !!localStorage.getItem(Save.KEY);
    const localUpdated = storedTimestamp || (hasLegacySave ? Date.now() : 0);
    if (!storedTimestamp && hasLegacySave) localStorage.setItem(this.metaKey, String(localUpdated));
    const cloudUpdated = cloud ? Date.parse(cloud.updated_at) : 0;
    if (cloud && cloudUpdated > localUpdated) {
      if (!this.applyRemoteSave(cloud.data, cloudUpdated)) return false;
    } else {
      if (!await this.pushPlayerSave()) return false;
    }
    return true;
  },
  applyRemoteSave(data, updatedAt) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
    this.applyingRemote = true;
    try {
      localStorage.setItem(Save.KEY, JSON.stringify(data));
      localStorage.setItem(this.metaKey, String(updatedAt));
      save = Save.load();
      this.putLocal('save', save);
      UI.refreshLobby?.();
      UI.refreshOptionsUI?.();
      if (window.VideoSettings?.applyAll) window.VideoSettings.applyAll();
      return true;
    } catch (error) {
      this.reportError('No se pudo aplicar el progreso sincronizado', error);
      return false;
    } finally {
      this.applyingRemote = false;
    }
  },
  queuePlayerSave(data) {
    if (this.applyingRemote || !data) return;
    const updatedAt = Date.now();
    try {
      localStorage.setItem(this.metaKey, String(updatedAt));
    } catch (error) {
      console.error('[Database] No se pudo guardar la marca de sincronización:', error);
    }
    this.putLocal('save', data);
    if (!this.client || !this.user) return;
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.pushPlayerSave().catch(error => this.reportError('Falló la sincronización del progreso', error));
    }, 1200);
  },
  async pushPlayerSave() {
    if (!this.client || !this.user) return;
    const updatedAt = Date.now();
    const { error } = await this.client.from('ice_run_player_saves').upsert({
      user_id: this.user.id,
      data: save,
      updated_at: new Date(updatedAt).toISOString(),
    }, { onConflict: 'user_id' });
    if (error) {
      this.reportError('No se pudo sincronizar el progreso; se conserva localmente', error);
      return false;
    }
    localStorage.setItem(this.metaKey, String(updatedAt));
    return true;
  },
  queueAdminConfig(data) {
    if (!data) return;
    localStorage.setItem(this.adminMetaKey, String(Date.now()));
    this.putLocal('admin', data);
    if (!this.client || !this.user || !this.isAdmin) return;
    window.clearTimeout(this.adminTimer);
    this.adminTimer = window.setTimeout(() => {
      this.pushAdminConfig(data).catch(error => this.reportError('Falló la sincronización de administración', error));
    }, 900);
  },
  async pushAdminConfig(data) {
    if (!this.client || !this.user || !this.isAdmin) return;
    const config = JSON.parse(JSON.stringify(data));
    const redeemConfig = { redeemCodes: config.redeemCodes || [] };
    delete config.pinHash;
    delete config.redeemCodes;
    const { data: updated, error } = await this.client.from('ice_run_admin_config').upsert({
      id: 1,
      data: config,
      updated_by: this.user.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' }).select('updated_at').single();
    if (error) {
      this.reportError('No se pudo sincronizar el contenido admin', error);
      return false;
    }
    localStorage.setItem(this.adminMetaKey, String(Date.parse(updated.updated_at)));
    return this.pushRedeemCodes(redeemConfig);
  },
  async pushRedeemCodes(config) {
    if (!this.client || !this.user || !this.isAdmin) return;
    const codes = (config.redeemCodes || []).map(code => ({
      code: String(code.code || '').trim().toUpperCase(),
      label: String(code.label || 'Recompensa'),
      reward_coins: Math.max(0, Math.round(Number(code.rewardCoins) || 0)),
      reward_gems: Math.max(0, Math.round(Number(code.rewardGems) || 0)),
      visible_in_menu: code.visibleInMenu !== false,
      enabled: true,
      created_by: this.user.id,
    })).filter(code => code.code);
    if (codes.length) {
      const { error } = await this.client.from('ice_run_redeem_codes').upsert(codes, { onConflict: 'code' });
      if (error) {
        this.reportError('No se pudieron sincronizar los códigos admin', error);
        return false;
      }
    }
    const { data: current, error: readError } = await this.client
      .from('ice_run_redeem_codes').select('code');
    if (readError) {
      this.reportError('No se pudieron comprobar los códigos admin existentes', readError);
      return false;
    }
    const retained = new Set(codes.map(code => code.code));
    const removed = (current || []).map(row => row.code).filter(code => !retained.has(code));
    if (!removed.length) return true;
    const { error: deleteError } = await this.client
      .from('ice_run_redeem_codes').update({ enabled: false }).in('code', removed);
    if (deleteError) {
      this.reportError('No se pudieron desactivar los códigos retirados', deleteError);
      return false;
    }
    return true;
  },
  async syncAdminConfiguration() {
    const { data, error } = await this.client.from('ice_run_admin_config')
      .select('data,updated_at')
      .eq('id', 1)
      .maybeSingle();
    if (error) {
      this.reportError('No se pudo cargar el contenido compartido', error);
      return false;
    }
    const localUpdated = Number(localStorage.getItem(this.adminMetaKey) || 0);
    const cloudUpdated = data ? Date.parse(data.updated_at) : 0;
    if (this.isAdmin && localUpdated > cloudUpdated) {
      if (!await this.pushAdminConfig(AdminSystem.getData())) return false;
    } else if (data?.data && Object.keys(data.data).length > 0) {
      AdminSystem.applyCloudConfig(data.data);
      localStorage.setItem(this.adminMetaKey, String(cloudUpdated));
    } else if (this.isAdmin) {
      if (!await this.pushAdminConfig(AdminSystem.getData())) return false;
    }
    return true;
  },
  async syncRedeemCodes() {
    const { data, error } = await this.client.from('ice_run_redeem_codes')
      .select('code,label,reward_coins,reward_gems,visible_in_menu')
      .eq('enabled', true);
    if (error) {
      this.reportError('No se pudieron cargar los códigos compartidos', error);
      return false;
    }
    AdminSystem.applyCloudRedeemCodes(data || []);
    AdminPanel.refreshMenuRedeemViewer?.();
    return true;
  },
  async syncRedemptions() {
    const { data, error } = await this.client.from('ice_run_redemptions')
      .select('code')
      .eq('user_id', this.user.id);
    if (error) {
      this.reportError('No se pudo cargar el historial de canjes', error);
      return false;
    }
    AdminSystem.applyCloudRedemptions((data || []).map(row => row.code));
    return true;
  },
  async redeemCode(code) {
    const { data, error } = await this.client.rpc('ice_run_redeem_code', { p_code: code });
    if (error) {
      const messages = {
        code_not_found: 'Código de canje inválido.',
        code_already_used: 'Este código ya fue canjeado en esta cuenta.',
      };
      const message = error.message || '';
      return { ok: false, reason: Object.entries(messages).find(([key]) => message.includes(key))?.[1] || `No se pudo canjear en la nube: ${message}` };
    }
    return { ok: true, data };
  },
  refreshAccountUI() {
    const signIn = document.getElementById('btn-google-sign-in');
    const signOut = document.getElementById('btn-google-sign-out');
    if (signIn) signIn.classList.toggle('is-hidden', !!this.user);
    if (signOut) signOut.classList.toggle('is-hidden', !this.user);
    if (this.user) this.setStatus(`Conectado como ${this.user.email || 'cuenta Google'}.`);
  },
  setStatus(message) {
    const status = document.getElementById('databaseSyncStatus');
    if (status) status.textContent = message;
  },
  reportError(message, error) {
    console.error(`[Database] ${message}:`, error);
    this.setStatus(`${message}. ${error?.message || ''}`.trim());
  },
};

document.addEventListener('DOMContentLoaded', () => {
  DatabaseSync.init().catch(error => DatabaseSync.reportError('No se pudo inicializar la base local', error));
});
