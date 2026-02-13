/**
 * Stage 1: Linear Regression
 * Visitors place points and watch AI learn the best-fit line using gradient descent
 */

class RegressionStage {
    constructor() {
        console.log('RegressionStage constructor called');
        this.canvas = document.getElementById('stage1-canvas');
        console.log('Canvas found:', this.canvas);
        this.ctx = this.canvas.getContext('2d');
        this.points = [];
        this.isTraining = false;
        this.userLine = null; // {m, b} slope and intercept
        this.aiLine = null;
        this.animationId = null;
        this.trainingHistory = [];
        
        this.trainBtn = document.getElementById('stage1-train');
        this.clearBtn = document.getElementById('stage1-clear');
        
        this.setupCanvas();
        this.bindEvents();
        this.draw();
    }
    
    setupCanvas() {
        // Set canvas size with device pixel ratio for sharp rendering
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = 400 * dpr;
        this.canvas.height = 400 * dpr;
        this.ctx.scale(dpr, dpr);
        this.canvas.style.width = '400px';
        this.canvas.style.height = '400px';
        
        this.width = 400;
        this.height = 400;
        this.padding = 40;
        this.scaleX = (this.width - 2 * this.padding) / 100;
        this.scaleY = (this.height - 2 * this.padding) / 100;
    }
    
    bindEvents() {
        let isDrawing = false;
        let startPoint = null;
        
        this.canvas.addEventListener('mousedown', (e) => {
            if (this.isTraining) return;
            
            const rect = this.canvas.getBoundingClientRect();
            const x = (e.clientX - rect.left - this.padding) / this.scaleX;
            const y = 100 - (e.clientY - rect.top - this.padding) / this.scaleY;
            
            if (e.shiftKey) {
                // Shift+click to draw user line
                isDrawing = true;
                startPoint = {x, y};
            } else {
                // Normal click to add point
                if (this.points.length < 20 && x >= 0 && x <= 100 && y >= 0 && y <= 100) {
                    this.points.push({x, y});
                    this.updateStats();
                    this.draw();
                    
                    // Enable train button when we have points
                    if (this.points.length >= 2) {
                        this.trainBtn.disabled = false;
                    }
                }
            }
        });
        
        this.canvas.addEventListener('mousemove', (e) => {
            if (!isDrawing || !startPoint) return;
            
            const rect = this.canvas.getBoundingClientRect();
            const x = (e.clientX - rect.left - this.padding) / this.scaleX;
            const y = 100 - (e.clientY - rect.top - this.padding) / this.scaleY;
            
            // Calculate line from startPoint to current position
            if (x !== startPoint.x) {
                const m = (y - startPoint.y) / (x - startPoint.x);
                const b = startPoint.y - m * startPoint.x;
                this.userLine = {m, b};
                this.draw();
            }
        });
        
        this.canvas.addEventListener('mouseup', () => {
            isDrawing = false;
            startPoint = null;
        });
        
        // Button events
        document.getElementById('stage1-clear').addEventListener('click', () => this.clear());
        document.getElementById('stage1-train').addEventListener('click', () => this.startTraining());
        document.getElementById('stage1-next').addEventListener('click', () => this.goToNext());
    }
    
    clear() {
        this.points = [];
        this.userLine = null;
        this.aiLine = null;
        this.trainingHistory = [];
        this.isTraining = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        this.updateStats();
        this.draw();
    }
    
    async startTraining() {
        if (this.points.length < 2) {
            alert('최소 2개 이상의 점을 찍어주세요!');
            return;
        }
        
        this.isTraining = true;
        document.getElementById('stage1-train').disabled = true;
        
        try {
            const response = await fetch('/api/regression/train', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    points: this.points.map(p => [p.x, p.y]),
                    epochs: 100,
                    learning_rate: 0.01
                })
            });
            
            const data = await response.json();
            this.trainingHistory = data.history;
            this.animateTraining();
        } catch (error) {
            console.error('Training error:', error);
            alert('학습 중 오류가 발생했습니다.');
            this.isTraining = false;
            document.getElementById('stage1-train').disabled = false;
        }
    }
    
    animateTraining() {
        let frame = 0;
        const totalFrames = this.trainingHistory.length;
        const animationSpeed = 1; // frames per update
        
        const animate = () => {
            if (frame >= totalFrames) {
                this.isTraining = false;
                document.getElementById('stage1-train').disabled = false;
                this.aiLine = {
                    m: this.trainingHistory[totalFrames - 1].w,
                    b: this.trainingHistory[totalFrames - 1].b
                };
                this.showFinalComparison();
                return;
            }
            
            const state = this.trainingHistory[frame];
            this.aiLine = {m: state.w, b: state.b};
            this.updateTrainingDisplay(state, frame);
            this.draw();
            
            frame++;
            this.animationId = requestAnimationFrame(animate);
        };
        
        animate();
    }
    
    updateTrainingDisplay(state, epoch) {
        const loss = state.mse !== undefined ? state.mse : state.loss;
        document.getElementById('stage1-epoch').textContent = `에포크: ${epoch + 1}`;
        document.getElementById('stage1-mse').textContent = loss.toFixed(4);
        document.getElementById('stage1-slope').textContent = state.w.toFixed(3);
        document.getElementById('stage1-intercept').textContent = state.b.toFixed(3);
        
        // Update explanation
        const explanation = this.getExplanation(state, epoch, loss);
        document.getElementById('stage1-explanation').textContent = explanation;
    }
    
    getExplanation(state, epoch, loss) {
        if (epoch === 0) {
            return '경사하강법이 시작되었습니다. 오차를 최소화하는 방향으로 직선을 조정합니다.';
        } else if (loss < 1) {
            return '거의 최적의 직선에 도달했습니다! AI가 수학적으로 최적해를 찾았습니다.';
        } else if (loss < 5) {
            return '점점 더 정확해지고 있습니다. 기울기와 절편이 데이터 패턴을 따라갑니다.';
        } else {
            return 'AI가 오차를 계산하고, 그 방향 반대로 직선을 이동시킵니다.';
        }
    }
    
    showFinalComparison() {
        const aiFinal = this.trainingHistory[this.trainingHistory.length - 1];
        const aiMSE = aiFinal.mse;
        
        let message = `<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px; margin-top: 15px;">`;
        message += `<h3 style="margin: 0 0 15px 0; font-size: 1.3em;">🎉 학습 완료!</h3>`;
        
        // AI 결과
        message += `<div style="background: rgba(255,255,255,0.2); padding: 15px; border-radius: 8px; margin-bottom: 15px;">`;
        message += `<h4 style="margin: 0 0 10px 0; color: #ffd700;">🤖 AI의 최종 결과</h4>`;
        message += `<p style="margin: 5px 0;"><strong>오차 (MSE):</strong> ${aiMSE.toFixed(6)}</p>`;
        message += `<p style="margin: 5px 0;"><strong>직선 방정식:</strong> y = ${aiFinal.w.toFixed(4)}x + ${aiFinal.b.toFixed(4)}</p>`;
        message += `</div>`;
        
        // 사용자 결과 비교
        if (this.userLine) {
            const userMSE = this.calculateMSE(this.userLine.m, this.userLine.b);
            const matchScore = this.calculateMatchScore(this.userLine.m, this.userLine.b, aiFinal.w, aiFinal.b);
            
            message += `<div style="background: rgba(255,255,255,0.2); padding: 15px; border-radius: 8px; margin-bottom: 15px;">`;
            message += `<h4 style="margin: 0 0 10px 0; color: #00ff88;">👤 사용자의 선</h4>`;
            message += `<p style="margin: 5px 0;"><strong>오차 (MSE):</strong> ${userMSE.toFixed(6)}</p>`;
            message += `<p style="margin: 5px 0;"><strong>직선 방정식:</strong> y = ${this.userLine.m.toFixed(4)}x + ${this.userLine.b.toFixed(4)}</p>`;
            message += `</div>`;
            
            // 일치도 점수
            message += `<div style="background: rgba(255,215,0,0.3); padding: 15px; border-radius: 8px; text-align: center; margin-bottom: 15px;">`;
            message += `<h4 style="margin: 0 0 10px 0; color: #ffd700;">⭐ 일치도 점수</h4>`;
            message += `<div style="font-size: 2.5em; font-weight: bold; color: #ffd700; margin: 10px 0;">${matchScore}%</div>`;
            message += `<p style="margin: 5px 0; font-size: 0.9em;">${this.getMatchComment(matchScore)}</p>`;
            message += `</div>`;
            
            // 승자 표시
            if (aiMSE < userMSE) {
                message += `<div style="background: rgba(0,255,136,0.3); padding: 12px; border-radius: 8px; text-align: center;">`;
                message += `<p style="margin: 0; font-size: 1.1em;">🏆 AI가 더 정확한 직선을 찾았습니다!</p>`;
                message += `<p style="margin: 5px 0 0 0; font-size: 0.9em; opacity: 0.9;">수학적 최적화(경사하강법)의 힘입니다</p>`;
                message += `</div>`;
            } else {
                message += `<div style="background: rgba(255,100,100,0.3); padding: 12px; border-radius: 8px; text-align: center;">`;
                message += `<p style="margin: 0; font-size: 1.1em;">🌟 와우! 사용자의 직관이 AI보다 좋았습니다!</p>`;
                message += `<p style="margin: 5px 0 0 0; font-size: 0.9em; opacity: 0.9;">당신의 직관력이 뛰어납니다!</p>`;
                message += `</div>`;
            }
        } else {
            message += `<div style="background: rgba(255,255,255,0.2); padding: 12px; border-radius: 8px; text-align: center;">`;
            message += `<p style="margin: 0;">💡 <strong>팁:</strong> 다음에는 Shift+드래그로 먼저 직선을 그려보세요!</p>`;
            message += `</div>`;
        }
        
        message += `</div>`;
        
        const comparisonEl = document.getElementById('stage1-comparison');
        if (comparisonEl) {
            comparisonEl.innerHTML = message;
        }
    }
    
    calculateMatchScore(userM, userB, aiM, aiB) {
        // 기울기와 절편의 유사도 계산 (0-100%)
        const mDiff = Math.abs(userM - aiM);
        const bDiff = Math.abs(userB - aiB);
        
        // 기울기 유사도 (최대 차이 10 기준)
        const mSimilarity = Math.max(0, 1 - mDiff / 10);
        // 절편 유사도 (최대 차이 100 기준)
        const bSimilarity = Math.max(0, 1 - bDiff / 100);
        
        // 가중 평균 (기울기 60%, 절편 40%)
        const score = (mSimilarity * 0.6 + bSimilarity * 0.4) * 100;
        return Math.round(score);
    }
    
    getMatchComment(score) {
        if (score >= 95) return "완벽합니다! AI와 거의 동일한 직선입니다! 🎯";
        if (score >= 80) return "매우 훌륭합니다! AI와 매우 가까운 예측입니다! 👏";
        if (score >= 60) return "좋습니다! AI의 학습 방향을 잘 짚으셨습니다! 👍";
        if (score >= 40) return "괜찮습니다! 방향은 맞았지만 조금 더 정밀하게... 🤔";
        return "아쉽습니다. 다음에는 더 가까운 직선을 그려보세요! 💪";
    }
    
    calculateMSE(m, b) {
        let sumError = 0;
        for (const p of this.points) {
            const predicted = m * p.x + b;
            const error = p.y - predicted;
            sumError += error * error;
        }
        return sumError / this.points.length;
    }
    
    init() {
        // 초기화 메서드 - main.js에서 호출됨
        this.updateStats();
    }
    
    updateStats() {
        const epochEl = document.getElementById('stage1-epoch');
        const mseEl = document.getElementById('stage1-mse');
        const slopeEl = document.getElementById('stage1-slope');
        const interceptEl = document.getElementById('stage1-intercept');
        const explanationEl = document.getElementById('stage1-explanation');
        
        if (epochEl) epochEl.textContent = this.currentEpoch;
        if (mseEl) mseEl.textContent = this.currentLoss ? this.currentLoss.toFixed(4) : '-';
        if (slopeEl) slopeEl.textContent = this.currentWeight ? this.currentWeight.toFixed(4) : '-';
        if (interceptEl) interceptEl.textContent = this.currentBias ? this.currentBias.toFixed(4) : '-';
        
        // Update explanation
        if (explanationEl && this.isTraining) {
            explanationEl.innerHTML = `
                <p><strong>학습 중...</strong> 에포크 ${this.currentEpoch}</p>
                <p>현재 오차: ${this.currentLoss ? this.currentLoss.toFixed(4) : '-'}</p>
                <p>직선 방정식: y = ${this.currentWeight ? this.currentWeight.toFixed(2) : '?'}x + ${this.currentBias ? this.currentBias.toFixed(2) : '?'}</p>
            `;
        }
    }
    
    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        // Draw grid
        this.drawGrid();
        
        // Draw axes
        this.drawAxes();
        
        // Draw points
        this.drawPoints();
        
        // Draw user line
        if (this.userLine) {
            this.drawLine(this.userLine.m, this.userLine.b, '#f97316', '사용자');
        }
        
        // Draw AI line
        if (this.aiLine) {
            this.drawLine(this.aiLine.m, this.aiLine.b, '#2563eb', 'AI');
        }
    }
    
    drawGrid() {
        this.ctx.strokeStyle = '#e2e8f0';
        this.ctx.lineWidth = 1;
        
        // Vertical grid lines
        for (let i = 0; i <= 10; i++) {
            const x = this.padding + i * 10 * this.scaleX;
            this.ctx.beginPath();
            this.ctx.moveTo(x, this.padding);
            this.ctx.lineTo(x, this.height - this.padding);
            this.ctx.stroke();
        }
        
        // Horizontal grid lines
        for (let i = 0; i <= 10; i++) {
            const y = this.height - this.padding - i * 10 * this.scaleY;
            this.ctx.beginPath();
            this.ctx.moveTo(this.padding, y);
            this.ctx.lineTo(this.width - this.padding, y);
            this.ctx.stroke();
        }
    }
    
    drawAxes() {
        this.ctx.strokeStyle = '#64748b';
        this.ctx.lineWidth = 2;
        
        // X axis
        this.ctx.beginPath();
        this.ctx.moveTo(this.padding, this.height - this.padding);
        this.ctx.lineTo(this.width - this.padding, this.height - this.padding);
        this.ctx.stroke();
        
        // Y axis
        this.ctx.beginPath();
        this.ctx.moveTo(this.padding, this.padding);
        this.ctx.lineTo(this.padding, this.height - this.padding);
        this.ctx.stroke();
        
        // Labels
        this.ctx.fillStyle = '#64748b';
        this.ctx.font = '12px sans-serif';
        this.ctx.textAlign = 'center';
        
        for (let i = 0; i <= 10; i++) {
            const x = this.padding + i * 10 * this.scaleX;
            this.ctx.fillText(i * 10, x, this.height - this.padding + 20);
        }
        
        this.ctx.textAlign = 'right';
        for (let i = 0; i <= 10; i++) {
            const y = this.height - this.padding - i * 10 * this.scaleY;
            this.ctx.fillText(i * 10, this.padding - 10, y + 4);
        }
    }
    
    drawPoints() {
        this.ctx.fillStyle = '#14b8a6';
        for (const p of this.points) {
            const x = this.padding + p.x * this.scaleX;
            const y = this.height - this.padding - p.y * this.scaleY;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, 6, 0, 2 * Math.PI);
            this.ctx.fill();
        }
    }
    
    drawLine(m, b, color, label) {
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 3;
        this.ctx.setLineDash(label === '사용자' ? [5, 5] : []);
        
        // Calculate line points at x=0 and x=100
        const y1 = m * 0 + b;
        const y2 = m * 100 + b;
        
        // Clip to canvas bounds
        const x1Canvas = this.padding;
        const y1Canvas = this.height - this.padding - y1 * this.scaleY;
        const x2Canvas = this.width - this.padding;
        const y2Canvas = this.height - this.padding - y2 * this.scaleY;
        
        this.ctx.beginPath();
        this.ctx.moveTo(x1Canvas, y1Canvas);
        this.ctx.lineTo(x2Canvas, y2Canvas);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        
        // Label
        this.ctx.fillStyle = color;
        this.ctx.font = 'bold 14px sans-serif';
        this.ctx.fillText(label, x2Canvas - 40, y2Canvas - 10);
    }
    
    goToNext() {
        window.aiLearningJourney.goToStage(2);
    }
}

// Expose class globally for main.js
window.RegressionStage = RegressionStage;