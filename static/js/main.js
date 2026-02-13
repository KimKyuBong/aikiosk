/**
 * AI Learning Journey - Main Controller
 * Coordinates the four stages of the educational game:
 * Stage 1-1: Linear Regression - AI Auto Learning
 * Stage 1-2: Linear Regression - User Draw & Compare
 * Stage 2: Perceptron Classification
 * Stage 3: Neural Network Learning
 */

class AILearningJourney {
    constructor() {
        // State management
        this.currentStage = '1-1';
        this.maxReachedStage = '1-1';
        
        // Stage definitions
        this.stages = {
            '1-1': { 
                instance: null, 
                get class() { return window.RegressionStage11; },
                completed: false, 
                containerId: 'stage-1-1',
                title: { ko: '1-1. AI가 배우는 과정', en: '1-1. How AI Learns' },
                next: '1-2'
            },
            '1-2': { 
                instance: null, 
                get class() { return window.RegressionStageUser; },
                completed: false, 
                containerId: 'stage-1-2',
                title: { ko: '1-2. 내가 직접 그려보기', en: '1-2. Draw Yourself' },
                next: '2'
            },
            '2': { 
                instance: null, 
                get class() { return window.PerceptronStage; },
                completed: false, 
                containerId: 'stage-2-container',
                title: { ko: '2. 퍼셉트론 분류', en: '2. Perceptron Classification' },
                next: '3'
            },
            '3': { 
                instance: null, 
                get class() { return window.MLPStage; },
                completed: false, 
                containerId: 'stage-3-container',
                title: { ko: '3. 신경망 학습', en: '3. Neural Network Learning' },
                next: null
            }
        };

        this.language = 'ko';
        this.userActions = [];
        
        // UI Elements
        this.elements = {
            progressBar: document.getElementById('overall-progress'),
            stageIndicators: document.querySelectorAll('.stage-indicator'),
            nextBtn: document.getElementById('next-btn'),
            prevBtn: document.getElementById('prev-btn'),
            restartBtn: document.getElementById('restart-btn'),
            langToggle: document.getElementById('lang-toggle'),
            welcomeModal: document.getElementById('welcome-modal'),
            celebrationModal: document.getElementById('celebration-modal'),
            hintBox: document.getElementById('hint-box')
        };

        this.init();
    }

    async init() {
        console.log('Initializing AI Learning Journey...');
        
        // this.loadProgress(); // Disabled for testing
        this.setupEventListeners();
        this.updateUI();
        
        await this.initializeStage(this.currentStage);
        
        if (!localStorage.getItem('ai_journey_visited')) {
            this.showModal('welcomeModal');
            localStorage.setItem('ai_journey_visited', 'true');
        }

        this.handleResize();
    }

    setupEventListeners() {
        console.log('[DEBUG] Setting up event listeners...');
        
        this.elements.nextBtn?.addEventListener('click', () => {
            console.log('[DEBUG] Next button clicked');
            this.nextStage();
        });
        this.elements.prevBtn?.addEventListener('click', () => {
            console.log('[DEBUG] Prev button clicked');
            this.prevStage();
        });
        this.elements.restartBtn?.addEventListener('click', () => {
            console.log('[DEBUG] Restart button clicked');
            this.restartGame();
        });
        this.elements.langToggle?.addEventListener('click', () => {
            console.log('[DEBUG] Language toggle clicked');
            this.toggleLanguage();
        });

        // Stage navigation buttons
        const stageBtns = document.querySelectorAll('.stage-btn');
        console.log('[DEBUG] Found stage buttons:', stageBtns.length);
        
        stageBtns.forEach((btn, idx) => {
            console.log(`[DEBUG] Button ${idx}: data-stage = ${btn.dataset.stage}`);
            btn.addEventListener('click', () => {
                const stageId = btn.dataset.stage;
                console.log('[DEBUG] Stage button clicked:', stageId);
                if (stageId) {
                    console.log('[DEBUG] Calling goToStage with:', stageId);
                    this.goToStage(stageId);
                }
            });
        });

        window.addEventListener('keydown', (e) => {
            if (e.key === '1') this.goToStage('1-1');
            if (e.key === '2') this.goToStage('1-2');
            if (e.key === '3') this.goToStage('2');
            if (e.key === '4') this.goToStage('3');
        });

        window.addEventListener('resize', this.debounce(() => this.handleResize(), 250));

        window.addEventListener('beforeunload', (e) => {
            if (this.isTrainingActive()) {
                e.preventDefault();
                e.returnValue = '';
            }
        });

        document.addEventListener('touchmove', (e) => {
            if (e.scale !== 1) e.preventDefault();
        }, { passive: false });
    }

    async initializeStage(stageId) {
        console.log('[DEBUG] initializeStage called for:', stageId);
        const stageConfig = this.stages[stageId];
        console.log('[DEBUG] Stage config:', stageConfig);
        
        if (!stageConfig.instance) {
            console.log('[DEBUG] Creating new instance for:', stageId);
            try {
                const StageClass = stageConfig.class;
                console.log('[DEBUG] Stage class:', StageClass);
                stageConfig.instance = new StageClass(this);
                console.log('[DEBUG] Instance created, calling init...');
                await stageConfig.instance.init();
                console.log('[DEBUG] Init completed for:', stageId);
            } catch (error) {
                console.error(`[DEBUG] Failed to initialize Stage ${stageId}:`, error);
            }
        } else {
            console.log('[DEBUG] Instance already exists for:', stageId);
        }
    }

    async goToStage(stageId) {
        console.log('[DEBUG] goToStage called with:', stageId, 'current:', this.currentStage);
        if (stageId === this.currentStage) {
            console.log('[DEBUG] Same stage, returning');
            return;
        }
        
        const stageOrder = ['1-1', '1-2', '2', '3'];
        const currentIdx = stageOrder.indexOf(this.currentStage);
        const targetIdx = stageOrder.indexOf(stageId);
        
        if (targetIdx > currentIdx && !this.canAccessStage(stageId)) {
            this.showHint('이전 단계를 먼저 완료해주세요!', 'Please complete the previous stage first!');
            return;
        }

        this.cleanupCurrentStage();
        
        this.currentStage = stageId;
        if (targetIdx > stageOrder.indexOf(this.maxReachedStage)) {
            this.maxReachedStage = stageId;
        }
        
        await this.initializeStage(stageId);
        this.updateUI();
        this.saveProgress();
        this.triggerStageAnimation(stageId);
    }

    canAccessStage(stageId) {
        // 모든 단계 자유롭게 이동 가능
        return true;
    }

    nextStage() {
        const currentConfig = this.stages[this.currentStage];
        if (currentConfig.next) {
            this.goToStage(currentConfig.next);
        } else if (this.stages['3'].completed) {
            this.showCelebration();
        }
    }

    prevStage() {
        const stageOrder = ['1-1', '1-2', '2', '3'];
        const currentIdx = stageOrder.indexOf(this.currentStage);
        if (currentIdx > 0) {
            this.goToStage(stageOrder[currentIdx - 1]);
        }
    }

    cleanupCurrentStage() {
        const currentInstance = this.stages[this.currentStage].instance;
        if (currentInstance && typeof currentInstance.destroy === 'function') {
            currentInstance.destroy();
        }
        
        Object.values(this.stages).forEach(s => {
            const el = document.getElementById(s.containerId);
            if (el) el.style.display = 'none';
        });
    }

    updateUI() {
        const currentContainer = document.getElementById(this.stages[this.currentStage].containerId);
        if (currentContainer) currentContainer.style.display = 'block';

        this.elements.stageIndicators.forEach((indicator) => {
            const stageId = indicator.dataset.stage;
            indicator.classList.toggle('active', stageId === this.currentStage);
            indicator.classList.toggle('completed', this.stages[stageId]?.completed);
            indicator.classList.toggle('locked', !this.canAccessStage(stageId) && stageId !== this.currentStage);
        });

        const stageOrder = ['1-1', '1-2', '2', '3'];
        const currentIdx = stageOrder.indexOf(this.currentStage);
        const completedCount = stageOrder.filter(s => this.stages[s].completed).length;
        const progress = (completedCount / 4) * 100;
        
        if (this.elements.progressBar) {
            this.elements.progressBar.style.width = `${progress}%`;
        }

        if (this.elements.prevBtn) {
            this.elements.prevBtn.disabled = currentIdx === 0;
        }
        
        if (this.elements.nextBtn) {
            const isLast = !this.stages[this.currentStage].next;
            this.elements.nextBtn.textContent = isLast ? 
                (this.language === 'ko' ? '완료' : 'Finish') : 
                (this.language === 'ko' ? '다음' : 'Next');
        }
    }

    completeStage(stageId) {
        this.stages[stageId].completed = true;
        this.updateUI();
        this.saveProgress();
        
        if (stageId === '3') {
            this.showCelebration();
        }
    }

    toggleLanguage() {
        this.language = this.language === 'ko' ? 'en' : 'ko';
        document.documentElement.lang = this.language;
        this.updateUI();
        Object.values(this.stages).forEach(s => {
            if (s.instance && typeof s.instance.onLanguageChange === 'function') {
                s.instance.onLanguageChange(this.language);
            }
        });
    }

    saveProgress() {
        const data = {
            currentStage: this.currentStage,
            maxReachedStage: this.maxReachedStage,
            completedStages: Object.keys(this.stages).filter(k => this.stages[k].completed),
            language: this.language
        };
        localStorage.setItem('ai_journey_progress', JSON.stringify(data));
    }

    loadProgress() {
        const saved = localStorage.getItem('ai_journey_progress');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                this.currentStage = data.currentStage || '1-1';
                this.maxReachedStage = data.maxReachedStage || '1-1';
                this.language = data.language || 'ko';
                data.completedStages?.forEach(s => {
                    if (this.stages[s]) this.stages[s].completed = true;
                });
            } catch (e) {
                console.error('Failed to load progress', e);
            }
        }
    }

    restartGame() {
        if (confirm(this.language === 'ko' ? '모든 진행 상황을 초기화하시겠습니까?' : 'Reset all progress?')) {
            localStorage.removeItem('ai_journey_progress');
            window.location.reload();
        }
    }

    trackAction(actionType, details) {
        this.userActions.push({
            timestamp: Date.now(),
            stage: this.currentStage,
            type: actionType,
            details: details
        });
    }

    showHint(ko, en) {
        if (this.elements.hintBox) {
            this.elements.hintBox.textContent = this.language === 'ko' ? ko : en;
            this.elements.hintBox.classList.add('show');
            setTimeout(() => this.elements.hintBox.classList.remove('show'), 5000);
        }
    }

    showModal(modalId) {
        const modal = this.elements[modalId] || document.getElementById(modalId);
        if (modal) modal.style.display = 'flex';
    }

    showCelebration() {
        this.showModal('celebrationModal');
        const summary = this.generateSummary();
        const summaryEl = document.getElementById('learning-summary');
        if (summaryEl) summaryEl.innerHTML = summary;
    }

    generateSummary() {
        const actionsCount = this.userActions.length;
        if (this.language === 'ko') {
            return `<h3>학습 요약</h3>
                    <p>총 ${actionsCount}번의 상호작용을 통해 AI 학습 원리를 경험하셨습니다.</p>
                    <ul>
                        <li>1-1. AI 학습 과정 관찰: ${this.stages['1-1'].completed ? '완료' : '미완료'}</li>
                        <li>1-2. 직접 회귀선 그리기: ${this.stages['1-2'].completed ? '완료' : '미완료'}</li>
                        <li>2. 퍼셉트론 분류: ${this.stages['2'].completed ? '완료' : '미완료'}</li>
                        <li>3. 신경망 학습: ${this.stages['3'].completed ? '완료' : '미완료'}</li>
                    </ul>`;
        } else {
            return `<h3>Learning Summary</h3>
                    <p>You experienced AI learning principles through ${actionsCount} interactions.</p>
                    <ul>
                        <li>1-1. AI Learning Process: ${this.stages['1-1'].completed ? 'Done' : 'Incomplete'}</li>
                        <li>1-2. Draw Regression Line: ${this.stages['1-2'].completed ? 'Done' : 'Incomplete'}</li>
                        <li>2. Perceptron Classification: ${this.stages['2'].completed ? 'Done' : 'Incomplete'}</li>
                        <li>3. Neural Network: ${this.stages['3'].completed ? 'Done' : 'Incomplete'}</li>
                    </ul>`;
        }
    }

    debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    async apiFetch(url, options = {}) {
        try {
            const response = await fetch(url, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    ...options.headers
                }
            });
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return await response.json();
        } catch (e) {
            console.error('API call failed:', e);
            this.showHint('서버 통신에 실패했습니다.', 'Server communication failed.');
            throw e;
        }
    }

    getCanvasCoordinates(canvas, event) {
        const rect = canvas.getBoundingClientRect();
        const x = (event.clientX || event.touches?.[0].clientX) - rect.left;
        const y = (event.clientY || event.touches?.[0].clientY) - rect.top;
        return { x, y };
    }

    handleResize() {
        const currentInstance = this.stages[this.currentStage].instance;
        if (currentInstance && typeof currentInstance.onResize === 'function') {
            currentInstance.onResize();
        }
    }

    triggerStageAnimation(stageId) {
        const container = document.getElementById(this.stages[stageId].containerId);
        if (container) {
            container.classList.remove('fade-in');
            void container.offsetWidth;
            container.classList.add('fade-in');
        }
    }

    isTrainingActive() {
        return this.stages[this.currentStage].instance?.isTraining;
    }
}

// Initialize the game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new AILearningJourney();
});
