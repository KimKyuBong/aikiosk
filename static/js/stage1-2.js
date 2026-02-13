/**
 * Stage 1-2: User Linear Regression (Manual)
 * 산점도가 주어지면 사용자가 직접 회귀선을 그리고 AI와 비교
 */

class RegressionStage12 {
    constructor() {
        console.log('[DEBUG] Stage1-2 constructor called');
        this.canvas = document.getElementById('stage1-2-canvas');
        console.log('[DEBUG] Canvas element:', this.canvas);
        this.ctx = this.canvas.getContext('2d');
        this.points = [];
        this.userLine = null; // {start: {x, y}, end: {x, y}}
        this.aiLine = null; // {w, b}
        this.isDrawing = false;
        this.lineStart = null;
        this.hasCompared = false;
        
        // UI elements
        this.epochDisplay = document.getElementById('stage1-2-epoch');
        this.mseDisplay = document.getElementById('stage1-2-mse');
        this.slopeDisplay = document.getElementById('stage1-2-slope');
        this.interceptDisplay = document.getElementById('stage1-2-intercept');
        this.comparisonDisplay = document.getElementById('comparison-result');
        this.scoreDisplay = document.getElementById('match-score');
        this.userSlopeDisplay = document.getElementById('user-slope');
        this.aiSlopeDisplay = document.getElementById('ai-slope');
        this.userInterceptDisplay = document.getElementById('user-intercept');
        this.aiInterceptDisplay = document.getElementById('ai-intercept');
        this.winnerDisplay = document.getElementById('winner-announcement');
        this.waitingMessage = document.getElementById('waiting-message');
        this.hintDisplay = document.getElementById('stage1-2-hint');
        this.generateBtn = document.getElementById('stage1-2-new-data');
        this.clearBtn = document.getElementById('stage1-2-clear');
        this.compareBtn = document.getElementById('stage1-2-train');
        
        this.isInitialized = false;
    }
    
    init() {
        console.log('[DEBUG] Stage1-2 init called');
        if (this.isInitialized) {
            console.log('[DEBUG] Stage1-2 already initialized');
            return;
        }
        this.isInitialized = true;
        console.log('[DEBUG] Stage1-2 setting up canvas...');
        this.setupCanvas();
        console.log('[DEBUG] Stage1-2 binding events...');
        this.bindEvents();
        console.log('[DEBUG] Stage1-2 generating initial data...');
        // 바로 게임 시작 - 산점도 생성
        this.generateRandomData();
    }
    
    setupCanvas() {
        this.canvas.width = 400;
        this.canvas.height = 400;
        this.scaleX = this.canvas.width / 100;
        this.scaleY = this.canvas.height / 100;
    }
    
    bindEvents() {
        console.log('[DEBUG] Stage1-2 bindEvents called');
        console.log('[DEBUG] generateBtn:', this.generateBtn);
        console.log('[DEBUG] clearBtn:', this.clearBtn);
        console.log('[DEBUG] compareBtn:', this.compareBtn);
        
        // Generate new data
        this.generateBtn?.addEventListener('click', () => {
            console.log('[DEBUG] Generate button clicked');
            this.generateRandomData();
        });
        
        // Clear user line
        this.clearBtn?.addEventListener('click', () => {
            console.log('[DEBUG] Clear button clicked');
            this.clearUserLine();
        });
        
        // Compare with AI
        this.compareBtn?.addEventListener('click', () => {
            console.log('[DEBUG] Compare button clicked');
            this.compareWithAI();
        });
        
        
        // Canvas events for drawing line
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
    }
    
    generateRandomData() {
        // Generate random linear data with noise
        this.points = [];
        const trueW = 0.5 + Math.random() * 1.5; // 0.5 ~ 2.0
        const trueB = 10 + Math.random() * 30; // 10 ~ 40
        
        for (let i = 0; i < 15; i++) {
            const x = 10 + Math.random() * 80; // 10 ~ 90
            const noise = (Math.random() - 0.5) * 20; // -10 ~ 10
            const y = trueW * x + trueB + noise;
            
            // Clamp y to 0-100
            const clampedY = Math.max(5, Math.min(95, y));
            this.points.push({ x, y: clampedY });
        }
        
        // Sort by x for better visualization
        this.points.sort((a, b) => a.x - b.x);
        
        this.userLine = null;
        this.aiLine = null;
        this.hasCompared = false;
        this.compareBtn.disabled = true;
        this.generateBtn.disabled = false;
        if (this.comparisonDisplay) {
            this.comparisonDisplay.style.display = 'none';
        }
        if (this.waitingMessage) {
            this.waitingMessage.style.display = 'block';
        }
        if (this.winnerDisplay) {
            this.winnerDisplay.innerHTML = '';
        }
        if (this.hintDisplay) {
            this.hintDisplay.innerHTML = '📏 마우스로 드래그하여 회귀선을 그려보세요!';
        }
        
        // Reset displays
        this.epochDisplay.textContent = '-';
        this.mseDisplay.textContent = '-';
        this.slopeDisplay.textContent = '-';
        this.interceptDisplay.textContent = '-';
        
        this.draw();
    }
    
    handleMouseDown(e) {
        if (this.hasCompared) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
        
        this.isDrawing = true;
        this.lineStart = { x, y };
    }
    
    handleMouseMove(e) {
        if (!this.isDrawing || this.hasCompared) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
        
        this.userLine = {
            start: this.lineStart,
            end: { x, y }
        };
        
        this.draw();
    }
    
    handleMouseUp(e) {
        if (!this.isDrawing) return;
        
        this.isDrawing = false;
        
        if (this.userLine) {
            this.compareBtn.disabled = false;
            this.hintDisplay.innerHTML = '✅ 회귀선을 그렸습니다! AI와 비교필보세요.';
        }
    }
    
    async compareWithAI() {
        if (!this.userLine || this.points.length < 2) return;
        
        this.compareBtn.disabled = true;
        this.hasCompared = true;
        
        try {
            const response = await fetch('/api/regression/train', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    points: this.points.map(p => [p.x, p.y]),
                    epochs: 100
                })
            });
            
            const data = await response.json();
            
            if (data.final_w !== undefined && data.final_b !== undefined) {
                this.aiLine = { w: data.final_w, b: data.final_b };
                
                // Animate AI line drawing
                await this.animateAILine(data.history);
                
                // Calculate and display comparison
                this.calculateSimilarity();
                
            }
        } catch (error) {
            console.error('Comparison error:', error);
            this.hintDisplay.innerHTML = '❌ 오류가 발생했습니다.';
        }
    }
    
    async animateAILine(history) {
        const totalFrames = history.length;
        const frameDelay = 30;
        
        for (let i = 0; i < totalFrames; i += 2) {
            const state = history[i];
            this.aiLine = { w: state.w, b: state.b };
            
            // Update displays
            this.epochDisplay.textContent = `${i + 1}/${totalFrames}`;
            this.mseDisplay.textContent = state.mse?.toFixed(4) || '-';
            this.slopeDisplay.textContent = state.w?.toFixed(3) || '-';
            this.interceptDisplay.textContent = state.b?.toFixed(3) || '-';
            
            this.draw();
            await new Promise(resolve => setTimeout(resolve, frameDelay));
        }
        
        // 반드시 마지막 프레임(최종 결과) 표시
        const finalState = history[history.length - 1];
        this.aiLine = { w: finalState.w, b: finalState.b };
        this.epochDisplay.textContent = `${totalFrames}/${totalFrames}`;
        this.mseDisplay.textContent = finalState.mse?.toFixed(4) || '-';
        this.slopeDisplay.textContent = finalState.w?.toFixed(3) || '-';
        this.interceptDisplay.textContent = finalState.b?.toFixed(3) || '-';
        this.draw();
        
        // Show final result
        this.calculateSimilarity();
    }
    
    calculateSimilarity() {
        if (!this.userLine || !this.aiLine) return;
        
        // Convert user line to w, b format
        // Line from (x1, y1) to (x2, y2)
        // w = (y2 - y1) / (x2 - x1)
        // b = y1 - w * x1
        
        const x1 = this.userLine.start.x / this.scaleX;
        const y1 = 100 - (this.userLine.start.y / this.scaleY);
        const x2 = this.userLine.end.x / this.scaleX;
        const y2 = 100 - (this.userLine.end.y / this.scaleY);
        
        // Avoid division by zero
        let userW, userB;
        if (Math.abs(x2 - x1) < 0.1) {
            // Vertical line - approximate
            userW = 100;
            userB = y1 - userW * x1;
        } else {
            userW = (y2 - y1) / (x2 - x1);
            userB = y1 - userW * x1;
        }
        
        const aiW = this.aiLine.w;
        const aiB = this.aiLine.b;
        
        // Calculate similarity (0-100%)
        // Weight similarity: 50%, Bias similarity: 50%
        const wDiff = Math.abs(userW - aiW);
        const bDiff = Math.abs(userB - aiB);
        
        // Normalize differences
        const wScore = Math.max(0, 100 - (wDiff / Math.abs(aiW)) * 100);
        const bScore = Math.max(0, 100 - (bDiff / Math.abs(aiB)) * 100);
        
        const totalScore = Math.round((wScore + bScore) / 2);
        
        // Display results - 70% threshold for win/lose
        const threshold = 70;
        let resultMessage = '';
        let resultColor = '';
        let resultBg = '';
        
        if (totalScore >= threshold) {
            resultMessage = `🎉 축하합니다! 당신이 이겼습니다!<br><small>일치도 ${totalScore}% (기준: ${threshold}%)</small>`;
            resultColor = '#ffffff';
            resultBg = '#22c55e';
        } else {
            resultMessage = `🤖 AI가 이겼습니다!<br><small>일치도 ${totalScore}% (기준: ${threshold}%)</small>`;
            resultColor = '#ffffff';
            resultBg = '#ef4444';
        }
        
        this.scoreDisplay.innerHTML = `
            <div style="font-size: 48px; font-weight: bold; color: ${resultColor}; margin: 10px 0; background: ${resultBg}; padding: 20px; border-radius: 12px; text-align: center;">
                ${totalScore}%
            </div>
            <div style="color: ${resultBg}; font-weight: bold; font-size: 18px; margin-top: 10px;">${resultMessage}</div>
        `;
        
        this.comparisonDisplay.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 15px;">
                <div style="background: #dbeafe; padding: 10px; border-radius: 8px;">
                    <strong style="color: #3b82f6;">👤 당신의 선</strong><br>
                    기울기: ${userW.toFixed(3)}<br>
                    절편: ${userB.toFixed(3)}
                </div>
                <div style="background: #dcfce7; padding: 10px; border-radius: 8px;">
                    <strong style="color: #22c55e;">🤖 AI의 선</strong><br>
                    기울기: ${aiW.toFixed(3)}<br>
                    절편: ${aiB.toFixed(3)}
                </div>
            </div>
        `;
        
        this.hintDisplay.innerHTML = '✅ 비교 완료! 다음 단계로 이동하세요.';
    }
    
    clear() {
        this.points = [];
        this.userLine = null;
        this.aiLine = null;
        this.hasCompared = false;
        this.isDrawing = false;
        this.lineStart = null;
        
        if (this.generateBtn) this.generateBtn.disabled = false;
        if (this.clearBtn) this.clearBtn.disabled = true;
        if (this.compareBtn) this.compareBtn.disabled = true;
        
        if (this.comparisonDisplay) this.comparisonDisplay.innerHTML = '';
        if (this.scoreDisplay) this.scoreDisplay.innerHTML = '';
        if (this.hintDisplay) {
            this.hintDisplay.innerHTML = '📊 "새로운 데이터" 버튼을 눌러 시작하세요!';
        }
        
        if (this.epochDisplay) this.epochDisplay.textContent = '-';
        if (this.mseDisplay) this.mseDisplay.textContent = '-';
        if (this.slopeDisplay) this.slopeDisplay.textContent = '-';
        if (this.interceptDisplay) this.interceptDisplay.textContent = '-';
        
        this.draw();
    }
    
    clearUserLine() {
        this.userLine = null;
        this.aiLine = null;
        this.hasCompared = false;
        if (this.compareBtn) this.compareBtn.disabled = true;
        if (this.comparisonDisplay) this.comparisonDisplay.innerHTML = '';
        if (this.scoreDisplay) this.scoreDisplay.innerHTML = '';
        if (this.hintDisplay) {
            this.hintDisplay.innerHTML = '📏 마우스로 드래그하여 회귀선을 그려보세요!';
        }
        
        if (this.epochDisplay) this.epochDisplay.textContent = '-';
        if (this.mseDisplay) this.mseDisplay.textContent = '-';
        if (this.slopeDisplay) this.slopeDisplay.textContent = '-';
        if (this.interceptDisplay) this.interceptDisplay.textContent = '-';
        
        this.draw();
    }
    
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawGrid();
        this.drawAxes();
        
        // Draw AI line if available
        if (this.aiLine) {
            this.drawAILine();
        }
        
        // Draw user line if available
        if (this.userLine) {
            this.drawUserLine();
        }
        
        this.drawPoints();
    }
    
    drawGrid() {
        this.ctx.strokeStyle = '#e2e8f0';
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i <= 100; i += 10) {
            const x = i * this.scaleX;
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }
        
        for (let i = 0; i <= 100; i += 10) {
            const y = this.canvas.height - (i * this.scaleY);
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }
    
    drawAxes() {
        this.ctx.strokeStyle = '#64748b';
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.canvas.height);
        this.ctx.lineTo(this.canvas.width, this.canvas.height);
        this.ctx.stroke();
        
        this.ctx.beginPath();
        this.ctx.moveTo(0, 0);
        this.ctx.lineTo(0, this.canvas.height);
        this.ctx.stroke();
        
        this.ctx.fillStyle = '#64748b';
        this.ctx.font = '12px Arial';
        this.ctx.fillText('X', this.canvas.width - 20, this.canvas.height - 10);
        this.ctx.fillText('Y', 10, 20);
    }
    
    drawPoints() {
        this.ctx.fillStyle = '#3b82f6';
        
        for (const point of this.points) {
            const x = point.x * this.scaleX;
            const y = this.canvas.height - (point.y * this.scaleY);
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, 6, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.strokeStyle = '#1d4ed8';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
        }
    }
    
    drawUserLine() {
        if (!this.userLine) return;
        
        this.ctx.strokeStyle = '#f97316';
        this.ctx.lineWidth = 3;
        this.ctx.setLineDash([5, 5]);
        
        this.ctx.beginPath();
        this.ctx.moveTo(this.userLine.start.x, this.userLine.start.y);
        this.ctx.lineTo(this.userLine.end.x, this.userLine.end.y);
        this.ctx.stroke();
        
        this.ctx.setLineDash([]);
        
        // Label
        this.ctx.fillStyle = '#f97316';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.fillText('👤 당신의 선', 10, 30);
    }
    
    drawAILine() {
        if (!this.aiLine) return;
        
        const w = this.aiLine.w;
        const b = this.aiLine.b;
        
        const y1 = b;
        const y2 = w * 100 + b;
        
        const x1_canvas = 0;
        const y1_canvas = this.canvas.height - (y1 * this.scaleY);
        const x2_canvas = 100 * this.scaleX;
        const y2_canvas = this.canvas.height - (y2 * this.scaleY);
        
        this.ctx.strokeStyle = '#22c55e';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(x1_canvas, y1_canvas);
        this.ctx.lineTo(x2_canvas, y2_canvas);
        this.ctx.stroke();
        
        // Label
        this.ctx.fillStyle = '#22c55e';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.fillText('🤖 AI 선', 10, 50);
    }
}

window.RegressionStageUser = RegressionStage12;
