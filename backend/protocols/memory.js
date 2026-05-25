class MemoryInjector {
  constructor() {
    this.sessions = new Map();
    this.globalMemories = [];
  }

  async inject(sessionId, userId) {
    const session = this.sessions.get(sessionId) || this.createSession(sessionId, userId);
    
    // Load memories with temporal decay
    const memories = session.memories || [];
    const decayed = memories.map(mem => ({
      ...mem,
      weight: this.applyDecay(mem.timestamp),
      priority: mem.priority || 0,
      active: this.isActive(mem)
    }));

    // Filter active memories above threshold
    const activeMemories = decayed.filter(m => 
      m.active && (m.weight * m.priority) > 0.5
    );

    // Load relationship level (L0-L3)
    const relationship = session.relationship || 'L0';
    
    // Load tags
    const tags = {
      PREF: session.tags?.PREF || [],           // User preferences
      LEARNED_PATTERN: session.tags?.LEARNED_PATTERN || [],
      KG_ENTITY: session.tags?.KG_ENTITY || [],
      RELATIONSHIP: relationship
    };

    return {
      memories: activeMemories,
      relationship,
      tags,
      sessionAge: Date.now() - session.createdAt
    };
  }

  applyDecay(timestamp) {
    const ageDays = (Date.now() - timestamp) / (1000 * 60 * 60 * 24);
    
    // Temporal decay function
    if (ageDays <= 7) return 1.0;      // 0% decay
    if (ageDays <= 30) return 0.95;    // -5%
    if (ageDays <= 90) return 0.90;    // -10%
    if (ageDays <= 180) return 0.80;   // -20%
    return 0.70;                        // -30% max
  }

  isActive(memory) {
    // Check if memory is still relevant
    const ageDays = (Date.now() - memory.timestamp) / (1000 * 60 * 60 * 24);
    
    // Auto-expire low-priority memories after 90 days
    if (memory.priority < 0.5 && ageDays > 90) return false;
    
    // Check for explicit expiration
    if (memory.expiresAt && Date.now() > memory.expiresAt) return false;
    
    return true;
  }

  async store(sessionId, userId, data) {
    let session = this.sessions.get(sessionId);
    if (!session) {
      session = this.createSession(sessionId, userId);
    }
    
    session.memories.push({
      ...data,
      timestamp: Date.now(),
      id: this.generateId()
    });

    // Limit memory count (prevent unbounded growth)
    if (session.memories.length > 100) {
      session.memories = session.memories.slice(-100);
    }

    this.sessions.set(sessionId, session);
  }

  createSession(sessionId, userId) {
    return {
      sessionId,
      userId,
      createdAt: Date.now(),
      lastActive: Date.now(),
      memories: [],
      relationship: 'L0', // L0=new, L1=familiar, L2=trusted, L3=intimate
      tags: {
        PREF: [],
        LEARNED_PATTERN: [],
        KG_ENTITY: []
      },
      metadata: {}
    };
  }

  generateId() {
    return Math.random().toString(36).substr(2, 9);
  }

  updateRelationship(sessionId, newLevel) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.relationship = newLevel;
      session.lastActive = Date.now();
      this.sessions.set(sessionId, session);
    }
  }

  addTag(sessionId, tagType, tagValue) {
    const session = this.sessions.get(sessionId);
    if (session && session.tags[tagType]) {
      if (!session.tags[tagType].includes(tagValue)) {
        session.tags[tagType].push(tagValue);
      }
      this.sessions.set(sessionId, session);
    }
  }
}

module.exports = { MemoryInjector };
