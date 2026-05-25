// MEKO OS Frontend Application

class MEKOClient {
    constructor() {
        this.apiEndpoint = localStorage.getItem('meko_api_endpoint') || 'http://localhost:10000/api/chat';
        this.userId = localStorage.getItem('meko_user_id') || '';
        this.sessionId = this.generateSessionId();
        this.messages = [];
        
        // DOM Elements
        this.messagesContainer = document.getElementById('messages');
        this.messageInput = document.getElementById('messageInput');
        this.sendButton = document.getElementById('sendButton');
        this.typingIndicator = document.getElementById('typingIndicator');
        this.settingsModal = document.getElementById('settingsModal');
        this.closeSettings = document.getElementById('closeSettings');
        this.apiEndpointInput = document.getElementById('apiEndpoint');
        this.userIdInput = document.getElementById('userId');
        
        this.init();
    }
    
    generateSessionId() {
        return 'sess_' + Math.random().toString(36).substr(2, 9);
    }
    
    init() {
        // Load settings from localStorage
        this.apiEndpointInput.value = this.apiEndpoint;
        this.userIdInput.value = this.userId;
        
        // Event listeners
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keydown', (e) => this.handleKeydown(e));
        this.messageInput.addEventListener('input', () => this.autoResize());
        this.closeSettings.addEventListener('click', () => this.toggleSettings());
        
        // Settings modal - click outside to close
        this.settingsModal.addEventListener('click', (e) => {
            if (e.target === this.settingsModal) {
                this.toggleSettings();
            }
        });
        
        // Save settings
        this.apiEndpointInput.addEventListener('change', (e) => {
            this.apiEndpoint = e.target.value;
            localStorage.setItem('meko_api_endpoint', this.apiEndpoint);
        });
        
        this.userIdInput.addEventListener('change', (e) => {
            this.userId = e.target.value;
            localStorage.setItem('meko_user_id', this.userId);
        });
        
        // Auto-focus input
        this.messageInput.focus();
        
        console.log('✨ MEKO Client initialized');
    }
    
    autoResize() {
        this.messageInput.style.height = 'auto';
        this.messageInput.style.height = Math.min(this.messageInput.scrollHeight, 150) + 'px';
    }
    
    handleKeydown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            this.sendMessage();
        }
    }
    
    toggleSettings() {
        this.settingsModal.classList.toggle('active');
    }
    
    async sendMessage() {
        const message = this.messageInput.value.trim();
        if (!message) return;
        
        // Clear input
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        
        // Add user message to chat
        this.addMessage('user', message);
        
        // Show typing indicator
        this.showTyping();
        
        // Disable send button
        this.sendButton.disabled = true;
        
        try {
            const response = await fetch(this.apiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    message,
                    sessionId: this.sessionId,
                    userId: this.userId || undefined
                })
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Hide typing indicator
            this.hideTyping();
            
            // Add assistant response
            this.addMessage('assistant', data.response, data.metadata);
            
        } catch (error) {
            console.error('Error sending message:', error);
            this.hideTyping();
            this.addMessage('assistant', `I apologize, but I'm experiencing a connection issue. Please check your settings and try again. 🐾`, null, true);
        } finally {
            this.sendButton.disabled = false;
            this.messageInput.focus();
        }
    }
    
    addMessage(role, content, metadata = null, isError = false) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;
        
        const avatar = document.createElement('div');
        avatar.className = 'avatar';
        avatar.textContent = role === 'user' ? '👤' : '🐱';
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'content';
        
        if (role === 'assistant') {
            // Parse emotes, content, and closing
            const parsed = this.parseAssistantResponse(content);
            
            if (parsed.emotes) {
                const emotesDiv = document.createElement('div');
                emotesDiv.className = 'emotes';
                emotesDiv.textContent = parsed.emotes;
                contentDiv.appendChild(emotesDiv);
            }
            
            const textP = document.createElement('p');
            textP.textContent = parsed.content;
            contentDiv.appendChild(textP);
            
            if (parsed.closing) {
                const closingDiv = document.createElement('div');
                closingDiv.className = 'closing';
                closingDiv.textContent = parsed.closing;
                contentDiv.appendChild(closingDiv);
            }
            
            // Add metadata if available
            if (metadata && !isError) {
                this.logMetadata(metadata);
            }
        } else {
            const textP = document.createElement('p');
            textP.textContent = content;
            contentDiv.appendChild(textP);
        }
        
        if (isError) {
            contentDiv.style.borderColor = 'var(--error-color)';
        }
        
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(contentDiv);
        this.messagesContainer.appendChild(messageDiv);
        
        // Scroll to bottom
        this.scrollToBottom();
        
        // Store message
        this.messages.push({ role, content, metadata, timestamp: Date.now() });
    }
    
    parseAssistantResponse(response) {
        const lines = response.split('\n');
        let emotes = '';
        let content = '';
        let closing = '';
        
        let i = 0;
        
        // Check for emotes at start
        if (lines[i] && (lines[i].includes('ears[') || lines[i].includes('tail[') || lines[i].includes('purr['))) {
            emotes = lines[i];
            i++;
        }
        
        // Find closing paw print
        const lastLine = lines[lines.length - 1];
        if (lastLine === '🐾' || lastLine.trim() === '🐾') {
            closing = '🐾';
            lines.pop();
        } else if (lastLine && lastLine.includes('🐾')) {
            const match = lastLine.match(/🐾/);
            if (match) {
                closing = '🐾';
            }
        }
        
        // Remaining lines are content
        content = lines.slice(i).join('\n').trim();
        
        return { emotes, content, closing };
    }
    
    logMetadata(metadata) {
        console.log('📊 Response Metadata:', metadata);
        
        // Could display verification status, SRI score, etc. in UI
        if (metadata.verification) {
            console.log(`✓ Verification: ${metadata.verification.label} (${metadata.verification.score}%)`);
        }
        
        if (metadata.sri) {
            console.log(`✓ SRI-18: ${metadata.sri.score}/${metadata.sri.total} passed`);
        }
    }
    
    showTyping() {
        this.typingIndicator.classList.add('active');
        this.scrollToBottom();
    }
    
    hideTyping() {
        this.typingIndicator.classList.remove('active');
    }
    
    scrollToBottom() {
        const chatContainer = document.querySelector('.chat-container');
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.mekoClient = new MEKOClient();
});
