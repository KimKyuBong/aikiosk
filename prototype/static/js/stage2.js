/**
 * Stage 2: Perceptron Classification
 * This script handles the interactive perceptron learning visualization.
 */

class PerceptronStage {
    constructor() {
        this.canvas = document.getElementById('perceptron-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        this.scale = this.width / 100; // 0-100 coordinate system

        this.points = [];
        this.currentLabel = 0; // 0: Circle (Blue), 1: Triangle (Orange)
        this.maxPoints = 30;

        this.userLine = null; // {x1, y1, x2, y2}
        this.isDrawingUserLine = false;
        
        this.perceptronWeights = { w1: 0, w2: 0, b: 0 };
        this.isTraining = false;
        this.trainingHistory = [];
        this.animationFrame = null;

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.draw();
        this.updateUI();
    }

    setupEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));

        document.getElementById('toggle-shape')?.addEventListener('click', () => {
            this.currentLabel = this.currentLabel === 0 ? 1 : 0;
            this.updateUI();
        });

        document.getElementById('clear-btn')?.addEventListener('click', () => {
            this.points = [];
            this.userLine = null;
            this.perceptronWeights = { w1: 0, w2: 0, b: 0 };
            this.trainingHistory = [];
            this.stopAnimation();
            this.draw();
            this.updateUI();
        });

        document.getElementById('train-btn')?.addEventListener('click', () => {
            this.trainPerceptron();
        });
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) / this.scale,
            y: (this.height - (e.clientY - rect.top)) / this.scale // Invert Y for 0-100 bottom-up
        };
    }

    handleMouseDown(e) {
        if (this.isTraining) return;

        const pos = this.getMousePos(e);

        // If Shift key is pressed, start drawing user line
        if (e.shiftKey) {
            this.isDrawingUserLine = true;
            this.userLine = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
        } else {
            if (this.points.length < this.maxPoints) {
                this.points.push({ x: pos.x, y: pos.y, label: this.currentLabel });
            }
        }
        this.draw();
    }

    handleMouseMove(e) {
        if (this.isDrawingUserLine) {
            const pos = this.getMousePos(e);
            this.userLine.x2 = pos.x;
            this.userLine.y2 = pos.y;
            this.draw();
        }
    }

    handleMouseUp(e) {
        if (this.isDrawingUserLine) {
            this.isDrawingUserLine = false;
            this.calculateUserClassification();
            this.draw();
        }
    }

    calculateUserClassification() {
        if (!this.userLine) return;

        // Convert two points to line equation: ax + by + c = 0
        // (y2-y1)x - (x2-x1)y + (x2y1 - y2x1) = 0
        const a = this.userLine.y2 - this.userLine.y1;
        const b = -(this.userLine.x2 - this.userLine.x1);
        const c = this.userLine.x2 * this.userLine.y1 - this.userLine.y2 * this.userLine.x1;

        let misclassified = 0;
        this.points.forEach(p => {
            const val = a * p.x + b * p.y + c;
            const prediction = val >= 0 ? 1 : 0;
            if (prediction !== p.label) {
                misclassified++;
            }
        });

        console.log(`User line misclassified: ${misclassified}`);
        const accuracy = this.points.length > 0 ? ((this.points.length - misclassified) / this.points.length * 100).toFixed(1) : 0;
        
        const stats = document.getElementById('user-stats');
        if (stats) {
            stats.innerText = `사용자 정확도: ${accuracy}% (오분류: ${misclassified})`;
        }
    }

    async trainPerceptron() {
        if (this.points.length < 2 || this.isTraining) return;

        this.isTraining = true;
        this.updateUI();

        const payload = {
            points: this.points.map(p => ({ x: p.x, y: p.y })),
            labels: this.points.map(p => p.label),
            learning_rate: 0.1,
            epochs: 100
        };

        try {
            const response = await fetch('/api/perceptron/train', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();
            if (data.error) {
                alert(data.error);
                this.isTraining = false;
                this.updateUI();
                return;
            }

            this.trainingHistory = data.history;
            this.animateTraining();
        } catch (error) {
            console.error('Training failed:', error);
            this.isTraining = false;
            this.updateUI();
        }
    }

    animateTraining() {
        let step = 0;
        const animate = () => {
            if (step >= this.trainingHistory.length) {
                this.isTraining = false;
                this.updateUI();
                return;
            }

            const state = this.trainingHistory[step];
            this.perceptronWeights = {
                w1: state.w[0],
                w2: state.w[1],
                b: state.b
            };

            this.draw();
            this.updateStats(state);

            step++;
            this.animationFrame = setTimeout(animate, 100); // 100ms per step
        };
        animate();
    }

    stopAnimation() {
        if (this.animationFrame) {
            clearTimeout(this.animationFrame);
            this.animationFrame = null;
        }
    }

    updateStats(state) {
        const stats = document.getElementById('perceptron-stats');
        if (stats) {
            const accuracy = ((this.points.length - state.error) / this.points.length * 100).toFixed(1);
            stats.innerHTML = `
                <div>Epoch: ${state.epoch}</div>
                <div>Weights: [${state.w[0].toFixed(2)}, ${state.w[1].toFixed(2)}]</div>
                <div>Bias: ${state.b.toFixed(2)}</div>
                <div>Error: ${state.error}</div>
                <div>Accuracy: ${accuracy}%</div>
            `;
        }
        
        this.updateConfusionMatrix(state);
        this.updateEducationalContent(state);
    }

    updateEducationalContent(state) {
        const edu = document.getElementById('explanation-text');
        if (!edu) return;

        if (state.error === 0) {
            edu.innerHTML = `
                <h3>학습 완료!</h3>
                <p>퍼셉트론이 모든 데이터를 완벽하게 분류하는 직선을 찾아냈습니다.</p>
                <p><strong>학습 규칙:</strong> 오차가 발생할 때마다 가중치를 조금씩 수정하여 직선의 방향과 위치를 바꿉니다.</p>
                <p>이제 데이터를 섞어서 직선 하나로 나눌 수 없는 경우(비선형 분리 가능)를 만들어보세요. 퍼셉트론이 해결하지 못하는 문제를 다음 단계에서 다층 퍼셉트론(MLP)으로 해결하게 됩니다.</p>
            `;
        } else if (state.epoch > 90 && state.error > 0) {
            edu.innerHTML = `
                <h3>선형 분리 불가능?</h3>
                <p>학습이 거의 끝났지만 여전히 오차가 남아있습니다. 혹시 두 그룹이 직선 하나로 나누어질 수 없는 상태인가요?</p>
                <p>단층 퍼셉트론은 오직 <strong>직선</strong>으로만 데이터를 나눌 수 있습니다. 이를 '선형 분리 가능 문제'라고 합니다.</p>
            `;
        } else {
            edu.innerHTML = `
                <h3>퍼셉트론이 배우는 중...</h3>
                <p>현재 가중치: [${state.w[0].toFixed(2)}, ${state.w[1].toFixed(2)}], 편향: ${state.b.toFixed(2)}</p>
                <p>오차가 발생한 점들에 대해 가중치를 업데이트하며 결정 경계를 이동시키고 있습니다.</p>
            `;
        }
    }

    updateConfusionMatrix(state) {
        const matrix = document.getElementById('confusion-matrix');
        if (!matrix) return;

        let tp = 0, tn = 0, fp = 0, fn = 0;
        const w1 = state.w[0];
        const w2 = state.w[1];
        const b = state.b;

        this.points.forEach(p => {
            const activation = w1 * p.x + w2 * p.y + b;
            const prediction = activation >= 0 ? 1 : 0;
            
            if (p.label === 1 && prediction === 1) tp++;
            else if (p.label === 0 && prediction === 0) tn++;
            else if (p.label === 0 && prediction === 1) fp++;
            else if (p.label === 1 && prediction === 0) fn++;
        });

        matrix.innerHTML = `
            <table>
                <tr><td></td><td>Pred 0</td><td>Pred 1</td></tr>
                <tr><td>Actual 0</td><td>${tn}</td><td>${fp}</td></tr>
                <tr><td>Actual 1</td><td>${fn}</td><td>${tp}</td></tr>
            </table>
        `;
    }

    updateUI() {
        const toggleBtn = document.getElementById('toggle-shape');
        if (toggleBtn) {
            toggleBtn.innerText = this.currentLabel === 0 ? '현재: 파란색 원 (클래스 0)' : '현재: 주황색 삼각형 (클래스 1)';
        }

        const trainBtn = document.getElementById('train-btn');
        if (trainBtn) {
            trainBtn.disabled = this.isTraining || this.points.length < 2;
            trainBtn.innerText = this.isTraining ? '학습 중...' : '퍼셉트론 학습 시작';
        }
        
        const countDisplay = document.getElementById('point-count');
        if (countDisplay) {
            countDisplay.innerText = `데이터 개수: ${this.points.length} / ${this.maxPoints}`;
        }
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.drawGrid();
        this.drawPoints();
        this.drawUserLine();
        this.drawPerceptronBoundary();
        this.drawWeightVector();
    }

    drawGrid() {
        this.ctx.strokeStyle = '#e0e0e0';
        this.ctx.lineWidth = 1;
        for (let i = 0; i <= 100; i += 10) {
            const pos = i * this.scale;
            // Vertical
            this.ctx.beginPath();
            this.ctx.moveTo(pos, 0);
            this.ctx.lineTo(pos, this.height);
            this.ctx.stroke();
            // Horizontal
            this.ctx.beginPath();
            this.ctx.moveTo(0, pos);
            this.ctx.lineTo(this.width, pos);
            this.ctx.stroke();
        }
    }

    drawPoints() {
        this.points.forEach(p => {
            const px = p.x * this.scale;
            const py = this.height - (p.y * this.scale);

            // Check if misclassified by current perceptron
            let isMisclassified = false;
            if (this.perceptronWeights.w1 !== 0 || this.perceptronWeights.w2 !== 0) {
                const activation = this.perceptronWeights.w1 * p.x + this.perceptronWeights.w2 * p.y + this.perceptronWeights.b;
                const prediction = activation >= 0 ? 1 : 0;
                if (prediction !== p.label) isMisclassified = true;
            }

            if (isMisclassified) {
                this.ctx.beginPath();
                this.ctx.arc(px, py, 8, 0, Math.PI * 2);
                this.ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
                this.ctx.fill();
            }

            if (p.label === 0) {
                // Blue Circle
                this.ctx.beginPath();
                this.ctx.arc(px, py, 5, 0, Math.PI * 2);
                this.ctx.fillStyle = '#2196F3';
                this.ctx.fill();
                this.ctx.strokeStyle = '#0D47A1';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            } else {
                // Orange Triangle
                this.ctx.beginPath();
                this.ctx.moveTo(px, py - 6);
                this.ctx.lineTo(px - 6, py + 6);
                this.ctx.lineTo(px + 6, py + 6);
                this.ctx.closePath();
                this.ctx.fillStyle = '#FF9800';
                this.ctx.fill();
                this.ctx.strokeStyle = '#E65100';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            }
        });
    }

    drawUserLine() {
        if (!this.userLine) return;

        this.ctx.beginPath();
        this.ctx.setLineDash([5, 5]);
        this.ctx.strokeStyle = '#9e9e9e';
        this.ctx.lineWidth = 2;
        
        // Draw a long line through the two points
        const dx = this.userLine.x2 - this.userLine.x1;
        const dy = this.userLine.y2 - this.userLine.y1;
        
        if (dx === 0 && dy === 0) {
            // Just a point
        } else {
            const length = 200; // Long enough to cover canvas
            const x1 = this.userLine.x1 - dx * length;
            const y1 = this.userLine.y1 - dy * length;
            const x2 = this.userLine.x2 + dx * length;
            const y2 = this.userLine.y2 + dy * length;

            this.ctx.moveTo(x1 * this.scale, this.height - (y1 * this.scale));
            this.ctx.lineTo(x2 * this.scale, this.height - (y2 * this.scale));
            this.ctx.stroke();
        }
        this.ctx.setLineDash([]);
    }

    drawPerceptronBoundary() {
        const { w1, w2, b } = this.perceptronWeights;
        if (w1 === 0 && w2 === 0) return;

        this.ctx.beginPath();
        this.ctx.strokeStyle = '#4CAF50';
        this.ctx.lineWidth = 3;

        // w1*x + w2*y + b = 0  =>  y = (-w1*x - b) / w2
        if (Math.abs(w2) > 0.0001) {
            const x0 = 0;
            const y0 = (-w1 * x0 - b) / w2;
            const x1 = 100;
            const y1 = (-w1 * x1 - b) / w2;

            this.ctx.moveTo(x0 * this.scale, this.height - (y0 * this.scale));
            this.ctx.lineTo(x1 * this.scale, this.height - (y1 * this.scale));
        } else {
            // Vertical line: x = -b / w1
            const x = -b / w1;
            this.ctx.moveTo(x * this.scale, 0);
            this.ctx.lineTo(x * this.scale, this.height);
        }
        this.ctx.stroke();
    }

    drawWeightVector() {
        const { w1, w2, b } = this.perceptronWeights;
        if (w1 === 0 && w2 === 0) return;

        // Find a point on the line to start the vector
        let startX, startY;
        if (Math.abs(w2) > 0.0001) {
            startX = 50;
            startY = (-w1 * startX - b) / w2;
        } else {
            startX = -b / w1;
            startY = 50;
        }

        // Weight vector direction is (w1, w2)
        const length = 20;
        const mag = Math.sqrt(w1*w1 + w2*w2);
        const dx = (w1 / mag) * length;
        const dy = (w2 / mag) * length;

        const px = startX * this.scale;
        const py = this.height - (startY * this.scale);

        this.ctx.beginPath();
        this.ctx.strokeStyle = '#F44336';
        this.ctx.lineWidth = 2;
        this.ctx.moveTo(px, py);
        this.ctx.lineTo(px + dx, py - dy); // Invert dy for canvas
        this.ctx.stroke();

        // Arrow head
        const angle = Math.atan2(-dy, dx);
        this.ctx.beginPath();
        this.ctx.moveTo(px + dx, py - dy);
        this.ctx.lineTo(px + dx - 5 * Math.cos(angle - Math.PI / 6), py - dy - 5 * Math.sin(angle - Math.PI / 6));
        this.ctx.moveTo(px + dx, py - dy);
        this.ctx.lineTo(px + dx - 5 * Math.cos(angle + Math.PI / 6), py - dy - 5 * Math.sin(angle + Math.PI / 6));
        this.ctx.stroke();
    }
}

// Expose class globally for main.js
window.PerceptronStage = PerceptronStage;
