// SecureMe Anti-Arnaques Pro - Content Script V2.0 (CORRIGÉ)

class SemanticAnalyzer {
  static analyzePage() {
    const text = document.body?.innerText || "";
    const score = this.calculateThreatScore(text);
    
    return {
      score,
      hasPhone: this.containsPhoneNumber(text),
      hasUrgency: this.detectUrgencyLanguage(text),
      hasSuspiciousKeywords: this.detectSuspiciousKeywords(text),
      hasFinancialTerms: this.detectFinancialTerms(text)
    };
  }
  
  static calculateThreatScore(text) {
    let score = 0;
    const lowerText = text.toLowerCase();
    
    // Mots-clés d'urgence
    const urgencyWords = ["immédiat", "urgence", "important", "attention", "alerte"];
    urgencyWords.forEach(word => {
      if (lowerText.includes(word)) score += 10;
    });
    
    // Termes financiers sensibles (CORRECTIF : Prise en compte dans le score)
    const financialWords = ["carte bancaire", "code secret", "rib", "iban", "bitcoin", "virement"];
    financialWords.forEach(word => {
      if (lowerText.includes(word)) score += 15;
    });
    
    // Si la fonction detectFinancialTerms retourne vrai, on ajoute un malus global
    if (this.detectFinancialTerms(text)) {
        score += 20; 
    }
    
    // Termes techniques suspects
    const techWords = ["support technique", "vérification", "virus", "hack", "microsoft", "windows defender"];
    techWords.forEach(word => {
      if (lowerText.includes(word)) score += 12;
    });
    
    return Math.min(score, 100);
  }
  
  static containsPhoneNumber(text) {
    const phoneRegex = /(\+?\d{1,3}[\s-]?)?(\(?0?\d{1,4}\)?[\s-]?)?[\d\s-]{8,}/g;
    const matches = text.match(phoneRegex);
    if (!matches) return false;
    
    return matches.some(phone => {
      const digitsOnly = phone.replace(/[\s-]/g, '');
      return digitsOnly.length >= 10;
    });
  }
  
  static detectUrgencyLanguage(text) {
    const urgencyPatterns = [
      /appelez\s+(immédiatement|de suite|urgemment)/i,
      /ne\s+quittez\s+pas\s+la\s+page/i,
      /cliquez\s+maintenant/i,
      /offre\s+limitée/i
    ];
    return urgencyPatterns.some(pattern => pattern.test(text));
  }
  
  static detectSuspiciousKeywords(text) {
    const keywords = ["gratuit", "gain", "loterie", "cadeau", "remboursement"];
    return keywords.some(keyword => text.toLowerCase().includes(keyword));
  }
  
  static detectFinancialTerms(text) {
    const terms = ["paypal", "mastercard", "visa", "virement", "transaction", "numéro de carte", "cvv", "expiration"];
    return terms.some(term => text.toLowerCase().includes(term));
  }
}

// Analyse au chargement de la page
window.addEventListener("DOMContentLoaded", () => {
  const currentUrl = window.location.href;
  
  if (currentUrl.startsWith("chrome-extension://")) return;
  
  // Signaler le scan
  chrome.runtime.sendMessage({ action: "updateStats", type: "scanned" }, () => { 
      if (chrome.runtime.lastError) {} 
  });
  
  // Analyse sémantique avancée
  const analysis = SemanticAnalyzer.analyzePage();
  
  // Si score de menace élevé
  if (analysis.score >= 60 || (analysis.hasPhone && analysis.hasUrgency)) {
    chrome.runtime.sendMessage({ action: "updateStats", type: "blocked" }, () => {
      if (chrome.runtime.lastError) return;
      redirectToBlockedPage(currentUrl, "techSupport", analysis.score);
    });
  }
  
  // Surveillance des formulaires sensibles
  monitorSensitiveForms();
});

function monitorSensitiveForms() {
  const forms = document.querySelectorAll('form');
  forms.forEach(form => {
    form.addEventListener('submit', (e) => {
      const inputs = form.querySelectorAll('input[type="password"], input[name*="card"], input[name*="cvv"], input[name*="cb"]');
      
      // Si on trouve des champs sensibles sur une page non HTTPS
      if (inputs.length > 0 && !window.location.protocol.startsWith('https')) {
        e.preventDefault(); // Bloquer l'envoi
        e.stopPropagation();
        
        // CORRECTIF : Redirection immédiate vers la page de blocage au lieu d'une simple alerte
        chrome.runtime.sendMessage({ action: "updateStats", type: "blocked" });
        redirectToBlockedPage(window.location.href, "httpPayment", 90);
      }
    });
  });
}

function redirectToBlockedPage(originUrl, reason = 'unknown', score = 0) {
  if (originUrl.startsWith("chrome-extension://") || originUrl.includes("blocked.html")) return;
  
  try {
    const blockedUrl = chrome.runtime.getURL("blocked.html");
    // Utilisation de location.replace pour éviter le retour arrière infini
    window.location.replace(`${blockedUrl}?origin=${encodeURIComponent(originUrl)}&reason=${reason}&score=${score}`);
  } catch (e) {
    console.error("Erreur redirection SecureMe:", e);
  }
}

// Communication avec le background
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "forceBlock") {
    redirectToBlockedPage(window.location.href, message.reason || "blacklist");
  }
  
  if (message.action === "analyzePage") {
    const analysis = SemanticAnalyzer.analyzePage();
    sendResponse(analysis);
  }
});