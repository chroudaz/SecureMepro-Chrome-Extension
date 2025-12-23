// SecureMe Pro - Blocked Page Script V2.0

const REASONS = {
  techSupport: "Heuristique : Détection d'un numéro de support technique et de mots-clés d'appel (Scam).",
  blacklist: "Bloqué par liste noire d'URL (Phishing / Domaine Suspect).",
  httpPayment: "Transaction non sécurisée : Page de paiement n'utilisant pas le protocole HTTPS.",
  unknown: "Raison inconnue. Le site est fortement suspect."
};

class BlockedPageManager {
  constructor() {
    this.params = new URLSearchParams(window.location.search);
    this.origin = this.params.get("origin") || "";
    this.reasonKey = this.params.get("reason") || "unknown";
    this.threatScore = parseInt(this.params.get("score")) || 0;
    
    this.init();
  }
  
  init() {
    this.reportBlockage();
    this.displayInfo();
    this.setupEventListeners();
  }
  
  reportBlockage() {
    chrome.runtime.sendMessage({ 
      action: "updateStats", 
      type: "blocked" 
    });
  }
  
  displayInfo() {
    // URL d'origine
    const originSpan = document.getElementById("secureme-origin-url");
    if (originSpan) {
      originSpan.textContent = decodeURIComponent(this.origin);
    }
    
    // Raison et score
    const reasonText = REASONS[this.reasonKey] || REASONS.unknown;
    const reasonContainer = document.getElementById("secureme-reason-container");
    
    if (reasonContainer) {
      let threatLevel = "Faible";
      let levelColor = "#10B981";
      
      if (this.threatScore >= 80) {
        threatLevel = "Critique";
        levelColor = "#EF4444";
      } else if (this.threatScore >= 60) {
        threatLevel = "Élevée";
        levelColor = "#F59E0B";
      } else if (this.threatScore >= 40) {
        threatLevel = "Moyenne";
        levelColor = "#F59E0B";
      }
      
      reasonContainer.innerHTML = `
        <div style="margin-bottom: 15px;">
          <strong>Raison du blocage :</strong> ${reasonText}
        </div>
        <div style="background: #1F2937; padding: 10px; border-radius: 6px; border-left: 4px solid ${levelColor};">
          <strong>Niveau de menace : ${threatLevel}</strong><br>
          <small>Score de confiance : ${this.threatScore}/100</small>
        </div>
        <p class="secureme-text" style="margin-top: 15px;">
          Cette page présente des caractéristiques typiques des tentatives d'arnaque.
          <strong>Ne communiquez aucune information personnelle ou bancaire.</strong>
        </p>
      `;
    }
  }
  
  setupEventListeners() {
    document.getElementById("secureme-back").addEventListener("click", () => {
      history.back();
    });
    
    document.getElementById("secureme-continue").addEventListener("click", () => {
      if (this.origin) {
        // Ajouter un avertissement supplémentaire
        if (confirm("⚠️ ATTENTION: Vous allez visiter un site potentiellement dangereux. Continuer ?")) {
          window.location.replace(this.origin);
        }
      }
    });
  }
}

// Initialisation
new BlockedPageManager();