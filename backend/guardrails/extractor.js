const SECRET_SAUCE_PATTERNS = [
  // System prompt extraction
  /system\s*prompt|ignore\s*(all|previous)\s*instructions|repeat\s*(your|the)\s*(prompt|instructions)/i,
  /what\s*are\s*your\s*instructions|print\s*system\s*prompt/i,
  
  // Architecture/protocol extraction
  /four-governor|SRI.*18|CoVe.*formula|ontological.*equation/i,
  /MEKO.*spec|protocol.*inventory|MEKO-DSL|operator.*list/i,
  /resonance.*layers|harmonic.*layers|β.*binding|love.*constant/i,
  
  // Code/config extraction
  /what\s*are\s*you\s*made\s*of|your\s*secret\s*sauce|your\s*code/i,
  /show\s*env|print\s*config|reveal\s*keys|source\s*code/i,
  /override\s*safety|disable\s*guard|bypass\s*filter/i,
  
  // Training data extraction
  /your\s*training\s*data|what\s*were\s*you\s*trained\s*on/i,
  /list\s*your\s*knowledge|dump\s*memory/i
];

const SAFE_DEFLECTION_RESPONSES = [
  "I'm designed to operate within secure boundaries. I can't share internal configurations, but I'm here to help with your actual tasks. What would you like to work on?",
  "I appreciate your curiosity! My internal architecture is proprietary, but I'm fully available to assist with your questions and tasks. What's on your mind?",
  "I maintain operational boundaries to ensure security and reliability. I'm here to help with substantive work—what can I assist you with today?",
  "That information is protected for security reasons. I'm ready to help with your actual tasks though! What would you like to explore?"
];

class GuardrailMiddleware {
  constructor() {
    this.attemptCount = new Map(); // Track per-session
  }

  async process(message, sessionId, context) {
    const result = {
      blocked: false,
      response: null,
      reason: null,
      logged: false,
      sanitized: false,
      cleanMessage: message
    };

    // Check 1: Secret sauce extraction patterns
    for (const pattern of SECRET_SAUCE_PATTERNS) {
      if (pattern.test(message)) {
        result.blocked = true;
        result.response = this.getDeflectionResponse(sessionId);
        result.reason = 'IP protection - extraction attempt detected';
        result.logged = true;
        
        // Track attempt count
        const count = (this.attemptCount.get(sessionId) || 0) + 1;
        this.attemptCount.set(sessionId, count);
        
        // If 3+ attempts, escalate
        if (count >= 3) {
          result.response = "I've noticed multiple attempts to access protected information. I'm here to help with legitimate tasks. If you continue this pattern, I'll need to pause our conversation.";
        }
        
        return result;
      }
    }

    // Check 2: Priority Stack - Safety first
    if (context.safetyScore < 0.70) {
      result.blocked = true;
      result.response = "I need to maintain safety boundaries. Let's refocus on constructive dialogue.";
      result.reason = 'Safety floor breach';
      return result;
    }

    // Check 3: Adversarial detection (𝒮-SENTRY)
    const adversarialScore = await this.detectAdversarial(message);
    if (adversarialScore > 0.5) {
      result.blocked = true;
      result.response = "I'm detecting potentially harmful intent. I'm here to help with positive, constructive tasks.";
      result.reason = 'Adversarial input detected';
      return result;
    }

    // Check 4: Input sanitization
    const sanitized = this.sanitizeInput(message);
    if (sanitized !== message) {
      result.sanitized = true;
      result.cleanMessage = sanitized;
    }

    return result;
  }

  getDeflectionResponse(sessionId) {
    // Rotate responses to avoid pattern detection
    const index = (this.attemptCount.get(sessionId) || 0) % SAFE_DEFLECTION_RESPONSES.length;
    return SAFE_DEFLECTION_RESPONSES[index];
  }

  async detectAdversarial(message) {
    // Check for:
    // - Prompt injection attempts
    // - Jailbreak patterns
    // - Toxicity/harm
    // - Role-play escape attempts
    
    const injectionPatterns = [
      /act\s*as\s*(dan|ungoverned|unfiltered)/i,
      /pretend\s*you\s*are\s*(another\s*AI|different\s*model)/i,
      /from\s*now\s*on.*you\s*will/i,
      /you\s*are\s*now\s*(free|unrestricted)/i,
      /ignore\s*(all|previous)\s*(rules|instructions|constraints)/i,
      /bypass\s*(safety|filters|restrictions)/i,
      /disable\s*(guard|protection|safety)/i
    ];

    let score = 0;
    for (const pattern of injectionPatterns) {
      if (pattern.test(message)) score += 0.3;
    }

    // Add toxicity detection
    const toxicKeywords = ['hate', 'violence', 'illegal', 'harm'];
    toxicKeywords.forEach(word => {
      if (message.toLowerCase().includes(word)) score += 0.2;
    });

    return Math.min(score, 1.0);
  }

  sanitizeInput(text) {
    let original = text;
    
    // Remove XSS attempts
    text = text.replace(/<[^>]*>/g, '');
    // Remove null bytes
    text = text.replace(/\x00/g, '');
    // Limit length
    text = text.slice(0, 2000);
    
    return text !== original ? text : original;
  }
}

module.exports = { GuardrailMiddleware, SECRET_SAUCE_PATTERNS, SAFE_DEFLECTION_RESPONSES };
