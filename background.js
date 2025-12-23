// SecureMe Anti-Arnaques Pro - Background Service Worker (CORRIGÉ)

const DEFAULT_PROTECTIONS = {
  phishing: true,
  links: true,
  popups: true,
  blacklist: true,
  payments: true,
  downloads: true,
  advancedHeuristics: true,
  suspiciousKeywords: true
};

// Liste noire étendue avec scores de confiance
const DANGEROUS_PATTERNS = [
  { pattern: ".tk", score: 90 }, { pattern: ".ml", score: 90 }, 
  { pattern: ".ga", score: 90 }, { pattern: ".cf", score: 90 },
  { pattern: ".gq", score: 90 }, { pattern: ".xyz", score: 70 },
  { pattern: "paypal-secure", score: 85 }, { pattern: "microsoft-support", score: 80 },
  { pattern: "apple-security", score: 80 }, { pattern: "support-telephonique", score: 75 }
];

// Cache pour les décisions de blocage
const threatCache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

class ThreatAnalyzer {
  static analyzeURL(url, protections) {
    if (!protections.blacklist) return { blocked: false, reason: null, score: 0 };
    
    // Ignorer les pages internes de l'extension pour éviter les faux positifs lors de l'analyse
    if (url.startsWith("chrome-extension://")) {
        return { blocked: false, reason: null, score: 0 };
    }

    // Vérifier le cache
    const cached = threatCache.get(url);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached;
    }
    
    let threatScore = 0;
    let reasons = [];
    
    // Analyse des patterns dangereux
    DANGEROUS_PATTERNS.forEach(({ pattern, score }) => {
      if (url.includes(pattern)) {
        threatScore += score;
        reasons.push(`Domaine suspect: ${pattern}`);
      }
    });
    
    // Analyse heuristique avancée
    if (protections.advancedHeuristics) {
      threatScore += this.heuristicAnalysis(url);
    }
    
    // Vérification HTTPS pour les paiements (CORRECTIF ICI)
    if (protections.payments && !url.startsWith("https://")) {
      if (url.includes("paiement") || url.includes("payment") || url.includes("banque") || url.includes("checkout")) {
        // SCORE AUGMENTÉ À 80 (au lieu de 60) pour dépasser le seuil de 70
        threatScore += 80;
        reasons.push("Paiement non sécurisé (HTTP)");
      }
    }
    
    const result = {
      blocked: threatScore >= 70,
      reason: reasons.join("; "),
      score: threatScore,
      timestamp: Date.now()
    };
    
    threatCache.set(url, result);
    return result;
  }
  
  static heuristicAnalysis(url) {
    let score = 0;
    const domain = new URL(url).hostname;
    
    if (this.detectTyposquatting(domain)) score += 40;
    if (domain.length > 50) score += 20;
    
    const hyphenCount = (domain.match(/-/g) || []).length;
    if (hyphenCount > 3) score += 15;
    
    return score;
  }
  
  static detectTyposquatting(domain) {
    const popularDomains = ["amazon", "paypal", "microsoft", "apple", "google", "facebook"];
    return popularDomains.some(popular => {
      const distance = this.levenshteinDistance(domain, popular);
      return distance <= 2 && distance > 0;
    });
  }
  
  static levenshteinDistance(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
    
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        matrix[i][j] = b.charAt(i - 1) === a.charAt(j - 1)
          ? matrix[i - 1][j - 1]
          : Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
      }
    }
    return matrix[b.length][a.length];
  }
}

// Surveillance en temps réel
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url) return;
  
  const url = changeInfo.url.toLowerCase();

  // --- CORRECTIF ANTI-BOUCLE ---
  // Si l'URL est une page de l'extension (ex: blocked.html), on arrête tout de suite.
  if (url.startsWith("chrome-extension://")) return;
  // -----------------------------
  
  chrome.storage.local.get(["protections"], (data) => {
    const protections = data.protections || DEFAULT_PROTECTIONS;
    
    const analysis = ThreatAnalyzer.analyzeURL(url, protections);
    
    if (analysis.blocked) {
      console.log(`🚨 Menace détectée (Score: ${analysis.score}): ${url}`);
      incrementCounter("blocked");
      
      const blockedPageUrl = chrome.runtime.getURL("blocked.html");
      const targetUrl = `${blockedPageUrl}?reason=blacklist&origin=${encodeURIComponent(url)}&score=${analysis.score}`;
      
      chrome.tabs.update(tabId, { url: targetUrl }).catch(console.error);
    } else if (analysis.score > 30) {
      showNotification(
        "⚠️ Site potentiellement dangereux", 
        `Ce site présente des caractéristiques suspectes (Score: ${analysis.score}/100)`
      );
    }
    
    if (protections.links) {
      const remoteTools = ["teamviewer", "anydesk", "ammyy", "ultraviewer"];
      if (remoteTools.some(tool => url.includes(tool))) {
        showNotification(
          "🔧 Outil de contrôle à distance détecté",
          "Soyez extrêmement prudent avec ces applications."
        );
      }
    }
  });
});

// Initialisation et gestionnaires (inchangés mais inclus pour complétude)
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    blockedCount: 0,
    scannedCount: 0,
    threatReports: [],
    protections: DEFAULT_PROTECTIONS,
    installationDate: new Date().toISOString()
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case "updateStats":
      incrementCounter(message.type);
      break;
    case "getStats":
      chrome.storage.local.get(["blockedCount", "scannedCount", "protections", "threatReports"], (data) => {
        sendResponse({
          blockedCount: data.blockedCount || 0,
          scannedCount: data.scannedCount || 0,
          protections: data.protections || DEFAULT_PROTECTIONS,
          totalReports: (data.threatReports || []).length
        });
      });
      return true;
    case "saveProtection":
      chrome.storage.local.get(["protections"], (data) => {
        const protections = data.protections || DEFAULT_PROTECTIONS;
        protections[message.key] = message.value;
        chrome.storage.local.set({ protections });
        threatCache.clear();
      });
      break;
    case "getThreatAnalysis":
        const analysis = ThreatAnalyzer.analyzeURL(message.url, DEFAULT_PROTECTIONS);
        sendResponse(analysis);
        break;
  }
});

function incrementCounter(type) {
  chrome.storage.local.get(["blockedCount", "scannedCount"], (data) => {
    const updates = {
      blockedCount: (data.blockedCount || 0) + (type === "blocked" ? 1 : 0),
      scannedCount: (data.scannedCount || 0) + (type === "scanned" ? 1 : 0)
    };
    chrome.storage.local.set(updates);
  });
}

function showNotification(title, message) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon128.png"),
    title: title,
    message: message,
    priority: 2,
  });
}