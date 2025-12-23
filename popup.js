// SecureMe Pro - Popup Script V2.0

class PopupManager {
  constructor() {
    this.protections = {};
    this.stats = {};
    this.init();
  }
  
  async init() {
    await this.loadData();
    this.setupEventListeners();
    this.updateUI();
  }
  
  async loadData() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: "getStats" }, (response) => {
        if (response) {
          this.stats = response;
          this.protections = response.protections;
          resolve();
        }
      });
    });
  }
  
  setupEventListeners() {
    // Toggles de protection
    document.querySelectorAll('.switch input').forEach(toggle => {
      toggle.addEventListener('change', (e) => {
        this.saveProtection(e.target.id.replace('toggle', '').toLowerCase(), e.target.checked);
      });
    });
    
    // Niveaux de protection
    document.querySelectorAll('.level-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.setProtectionLevel(e.target.dataset.level);
      });
    });
  }
  
  updateUI() {
    // Mise à jour des statistiques
    document.getElementById('scannedCount').textContent = this.stats.scannedCount || 0;
    document.getElementById('blockedCount').textContent = this.stats.blockedCount || 0;
    document.getElementById('reportsCount').textContent = this.stats.totalReports || 0;
    
    // Calcul de l'efficacité
    const efficiency = this.stats.scannedCount > 0 
      ? Math.round((this.stats.blockedCount / this.stats.scannedCount) * 1000) / 10 
      : 0;
    document.getElementById('protectionLevel').textContent = `${efficiency}%`;
    
    // Mise à jour des toggles
    document.getElementById('toggleBlacklist').checked = this.protections.blacklist !== false;
    document.getElementById('toggleHeuristics').checked = this.protections.advancedHeuristics !== false;
    document.getElementById('togglePayments').checked = this.protections.payments !== false;
    document.getElementById('toggleDownloads').checked = this.protections.downloads !== false;
  }
  
  saveProtection(key, value) {
    chrome.runtime.sendMessage({
      action: "saveProtection",
      key: key,
      value: value
    });
  }
  
  setProtectionLevel(level) {
    const levels = {
      basic: { blacklist: true, payments: true, downloads: false, advancedHeuristics: false },
      standard: { blacklist: true, payments: true, downloads: true, advancedHeuristics: true },
      aggressive: { blacklist: true, payments: true, downloads: true, advancedHeuristics: true, links: true, popups: true }
    };
    
    const config = levels[level];
    Object.keys(config).forEach(key => {
      this.saveProtection(key, config[key]);
    });
    
    // Mise à jour visuelle
    document.querySelectorAll('.level-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.level === level);
    });
  }
}

// Écoute des mises à jour en temps réel
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "updateStats") {
    // Recharger les données
    new PopupManager();
  }
});

// Initialisation
new PopupManager();