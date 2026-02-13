class RegressionStage11 {
    constructor() {
        this.canvas = document.getElementById('stage1-1-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.points = [];
        this.nextPointId = 1;
        this.isTraining = false;
        this.animationId = null;
        
        this.epochDisplay = document.getElementById('stage1-1-epoch');
        this.mseDisplay = document.getElementById('stage1-1-mse');
        this.slopeDisplay = document.getElementById('stage1-1-slope');
        this.interceptDisplay = document.getElementById('stage1-1-intercept');
        this.slopeChangeDisplay = document.getElementById('stage1-1-slope-change');
        this.interceptChangeDisplay = document.getElementById('stage1-1-intercept-change');
        this.progressBar = document.getElementById('stage1-1-progress');
        this.explanationDisplay = document.getElementById('stage1-1-explanation');
        this.hintDisplay = document.getElementById('stage1-1-hint');
        this.clearBtn = document.getElementById('stage1-1-clear');
        this.trainBtn = document.getElementById('stage1-1-train');
        this.nextBtn = document.getElementById('stage1-1-next');
        this.paramContainer = document.getElementById('stage1-1-param-3d');
        this.paramWDisplay = document.getElementById('stage1-1-param-w');
        this.paramBDisplay = document.getElementById('stage1-1-param-b');
        
        this.aiLine = null;
        this.targetLine = null;
        this.hasTrained = false;
        this.prevW = null;
        this.prevB = null;
        this.lastPointerDownAt = 0;
        this.paramHistory = [];
        this.paramBounds = null;
        this.surfaceGrid = null;
        this.surfaceBounds = null;
        this.paramBoundsLocked = false;

        this.renderer = null;
        this.scene = null;
        this.camera = null;
        this.paramGroup = null;
        this.surfaceMesh = null;
        this.pathLine = null;
        this.minMarker = null;

        if (!this.isInitialized) {
            this.init();
        }
    }

    init() {
        if (this.isInitialized) return;
        this.isInitialized = true;
        console.log('[DEBUG 1-1] init started');
        try {
            this.setupCanvas();
            console.log('[DEBUG 1-1] setupCanvas done');
            this.setupParam3D();
            console.log('[DEBUG 1-1] setupParam3D done');
            this.bindEvents();
            console.log('[DEBUG 1-1] bindEvents done');
            this.draw();
            console.log('[DEBUG 1-1] draw done');
        } catch (e) {
            console.error('[ERROR 1-1] init failed:', e);
        }
        console.log('[DEBUG 1-1] init completed');
    }

    setupCanvas() {
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
        this.scaleX = this.canvas.width / 100;
        this.scaleY = this.canvas.height / 100;
    }

    setupParam3D() {
        if (!this.paramContainer || !window.THREE) return;
        const size = 420;
        this.paramContainer.innerHTML = '';

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(size, size, false);
        this.renderer.setPixelRatio(window.devicePixelRatio || 1);
        this.paramContainer.appendChild(this.renderer.domElement);

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 10);
        this.camera.position.set(0, -2.0, 1.4);
        this.camera.lookAt(0, 0, 0);

        const ambient = new THREE.AmbientLight(0xffffff, 0.7);
        const dir = new THREE.DirectionalLight(0xffffff, 0.6);
        dir.position.set(1, -1, 2);
        this.scene.add(ambient, dir);

        this.paramGroup = new THREE.Group();
        this.scene.add(this.paramGroup);

        this.axesHelper = new THREE.AxesHelper(0.9);
        this.paramGroup.add(this.axesHelper);

        this.updateSurfaceGrid();
        this.renderParamScene();
    }

    bindEvents() {
        this.clearBtn.addEventListener('click', () => this.clear());
        this.trainBtn.addEventListener('click', () => this.startTraining());
        this.nextBtn.addEventListener('click', () => window.app.goToStage('1-2'));

        this.canvas.addEventListener('pointerdown', (e) => {
            if (e.isPrimary === false) return;
            this.lastPointerDownAt = Date.now();
            this.handleCanvasClick(e);
        });
        this.canvas.addEventListener('click', (e) => {
            if (Date.now() - this.lastPointerDownAt < 250) return;
            this.handleCanvasClick(e);
        });

        if (this.paramContainer) {
            this.paramContainer.style.cursor = 'grab';
            this.paramContainer.addEventListener('pointerdown', (e) => this.startRotate(e));
            window.addEventListener('pointermove', (e) => this.rotateParamSpace(e));
            window.addEventListener('pointerup', () => this.endRotate());
        }
    }

    handleCanvasClick(e) {
        if (this.isTraining) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const dataX = x / this.scaleX;
        const dataY = (this.canvas.height - y) / this.scaleY;
        
        this.points.push({ id: this.nextPointId++, x: dataX, y: dataY });
        if (!this.paramBoundsLocked && this.points.length >= 2) {
            this.paramBounds = this.estimateParamBoundsFromPoints();
        }
        this.updateSurfaceGrid();
        this.draw();
        this.drawParamSpace();
        
        this.hintDisplay.innerHTML = `📍 ${this.points.length}개의 점이 추가되었습니다<br>${this.points.length >= 2 ? '✅ "AI 추세선 그리기" 버튼을 눌러주세요!' : '최소 2개의 점이 필요합니다'}`;
        
        if (this.points.length >= 2) {
            this.trainBtn.disabled = false;
        }
    }

    async startTraining() {
        if (this.points.length < 2) return;
        
        this.isTraining = true;
        this.clearBtn.disabled = true;
        this.prevW = null;
        this.prevB = null;
        
        try {
            const response = await fetch('/api/regression/train', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    points: this.points.map(p => [p.x, p.y]),
                    epochs: 30
                })
            });
            
            const data = await response.json();
            
            if (data.history && data.history.length > 0) {
                this.paramHistory = data.history;
                this.paramBoundsLocked = true;
                this.updateSurfaceGrid();
                await this.animateTraining(data.history);
            }
            
            this.hasTrained = true;
            this.nextBtn.disabled = false;
            
        } catch (error) {
            console.error('Training error:', error);
        } finally {
            this.isTraining = false;
            this.clearBtn.disabled = false;
        }
    }

    async animateTraining(history) {
        const totalFrames = history.length;
        const frameDelay = 50;
        
        for (let i = 0; i < totalFrames; i++) {
            const state = history[i];
            this.updateTrainingDisplay(state, i + 1, totalFrames);
            this.draw();
            this.drawParamSpace(i);
            await new Promise(resolve => setTimeout(resolve, frameDelay));
        }
    }

    updateTrainingDisplay(state, epoch, totalEpochs) {
        this.epochDisplay.textContent = `${epoch}/${totalEpochs}`;
        this.progressBar.style.width = `${(epoch / totalEpochs) * 100}%`;
        
        this.aiLine = { w: state.w, b: state.b };
        
        this.mseDisplay.textContent = state.mse !== undefined ? state.mse.toFixed(4) : '-';
        this.slopeDisplay.textContent = state.w !== undefined ? state.w.toFixed(3) : '-';
        this.interceptDisplay.textContent = state.b !== undefined ? state.b.toFixed(3) : '-';
        
        if (state.w !== undefined && this.prevW !== null) {
            const deltaW = state.w - this.prevW;
            this.slopeChangeDisplay.textContent = `(변화: ${deltaW >= 0 ? '+' : ''}${deltaW.toFixed(3)})`;
        } else {
            this.slopeChangeDisplay.textContent = '(변화: -)';
        }
        if (state.b !== undefined && this.prevB !== null) {
            const deltaB = state.b - this.prevB;
            this.interceptChangeDisplay.textContent = `(변화: ${deltaB >= 0 ? '+' : ''}${deltaB.toFixed(3)})`;
        } else {
            this.interceptChangeDisplay.textContent = '(변화: -)';
        }
        
        if (state.w !== undefined) this.prevW = state.w;
        if (state.b !== undefined) this.prevB = state.b;
        
        if (this.paramWDisplay) this.paramWDisplay.textContent = state.w !== undefined ? state.w.toFixed(3) : '-';
        if (this.paramBDisplay) this.paramBDisplay.textContent = state.b !== undefined ? state.b.toFixed(3) : '-';
    }

    computeLoss(w, b) {
        if (this.points.length === 0) return 0;
        let sum = 0;
        for (const p of this.points) {
            const yhat = w * p.x + b;
            const err = p.y - yhat;
            sum += err * err;
        }
        return sum / this.points.length;
    }

    computeAnalyticalMin() {
        if (this.points.length < 2) return null;
        const xs = this.points.map(p => p.x);
        const ys = this.points.map(p => p.y);
        const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
        const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
        let varX = 0;
        let covXY = 0;
        for (let i = 0; i < xs.length; i++) {
            varX += (xs[i] - meanX) ** 2;
            covXY += (xs[i] - meanX) * (ys[i] - meanY);
        }
        const w = varX > 0 ? (covXY / varX) : 0;
        const b = meanY - w * meanX;
        const z = this.computeLoss(w, b);
        return { w, b, z };
    }

    estimateParamBoundsFromPoints() {
        if (this.points.length === 0) {
            return { wMin: -2, wMax: 2, bMin: -50, bMax: 50 };
        }
        const xs = this.points.map(p => p.x);
        const ys = this.points.map(p => p.y);
        const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
        const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
        let varX = 0;
        let covXY = 0;
        for (let i = 0; i < xs.length; i++) {
            varX += (xs[i] - meanX) ** 2;
            covXY += (xs[i] - meanX) * (ys[i] - meanY);
        }
        const wGuess = varX > 0 ? (covXY / varX) : 0;
        const bGuess = meanY - wGuess * meanX;
        const wRange = 2;
        const yRange = Math.max(20, (Math.max(...ys) - Math.min(...ys)) * 0.6);
        return {
            wMin: wGuess - wRange,
            wMax: wGuess + wRange,
            bMin: bGuess - yRange,
            bMax: bGuess + yRange
        };
    }

    updateSurfaceGrid() {
        const bounds = this.paramBounds || this.estimateParamBoundsFromPoints();
        const size = 45;
        const grid = [];
        let zMin = Infinity;
        let zMax = -Infinity;
        let zMinPoint = null;
        
        for (let i = 0; i < size; i++) {
            const row = [];
            const w = bounds.wMin + (i / (size - 1)) * (bounds.wMax - bounds.wMin);
            for (let j = 0; j < size; j++) {
                const b = bounds.bMin + (j / (size - 1)) * (bounds.bMax - bounds.bMin);
                const z = this.computeLoss(w, b);
                row.push({ w, b, z });
                if (z < zMin) {
                    zMin = z;
                    zMinPoint = { w, b, z };
                }
                if (z > zMax) zMax = z;
            }
            grid.push(row);
        }
        
        if (zMin === zMax) {
            zMin = 0;
            zMax = zMin + 1;
        }
        
        this.surfaceGrid = grid;
        this.surfaceBounds = { ...bounds, zMin, zMax };
        
        const analyticMin = this.computeAnalyticalMin();
        this.surfaceMin = analyticMin || zMinPoint;
        
        this.buildSurfaceMesh();
        this.buildMinMarker();
    }

    toThreePoint(w, b, z) {
        if (!this.surfaceBounds) return new THREE.Vector3(0, 0, 0);
        const bounds = this.surfaceBounds;
        const wNorm = (w - bounds.wMin) / (bounds.wMax - bounds.wMin) - 0.5;
        const bNorm = (b - bounds.bMin) / (bounds.bMax - bounds.bMin) - 0.5;
        const zMin = this.surfaceBounds.zMin;
        const zMax = this.surfaceBounds.zMax;
        const zShift = Math.max(0, z - zMin);
        const zRange = Math.max(1e-6, zMax - zMin);
        let zNorm = zShift / zRange;
        const s = 1.2;
        return new THREE.Vector3(wNorm * s, bNorm * s, zNorm * s);
    }

    buildSurfaceMesh() {
        if (!this.paramGroup || !this.surfaceGrid || !this.surfaceBounds) return;
        if (this.surfaceMesh) {
            this.paramGroup.remove(this.surfaceMesh);
            this.surfaceMesh.geometry.dispose();
            this.surfaceMesh.material.dispose();
            this.surfaceMesh = null;
        }

        const size = this.surfaceGrid.length;
        const vertCount = size * size;
        const positions = new Float32Array(vertCount * 3);
        const colors = new Float32Array(vertCount * 3);
        const indices = [];

        const zMin = this.surfaceBounds.zMin;
        const zMax = this.surfaceBounds.zMax;
        const zRange = zMax - zMin;
        
        const colorForZ = (z) => {
            // 정규화된 값 (0 ~ 1)
            let t = Math.min(1, Math.max(0, (z - zMin) / zRange));
            
            // 최솟값 부근에서 변화가 더 잘 보이도록 비선형 변환
            // t가 작을 때(최솟값 부근) 더 많은 색상 범위를 할당
            t = Math.pow(t, 0.4);
            
            let r, g, b;
            
            if (t < 0.15) {
                // 최솟값: 본문색 (128, 0, 128)
                const localT = t / 0.15;
                r = (128 * (1 - localT) + 59 * localT) / 255;
                g = (0 * (1 - localT) + 130 * localT) / 255;
                b = (128 * (1 - localT) + 246 * localT) / 255;
            } else if (t < 0.4) {
                // 본문색 → 파란색 → 청록색
                const localT = (t - 0.15) / 0.25;
                r = (59 + (0 - 59) * localT) / 255;
                g = (130 + (150 - 130) * localT) / 255;
                b = (246 + (255 - 246) * localT) / 255;
            } else if (t < 0.7) {
                // 청록색 → 초록색 → 노란색
                const localT = (t - 0.4) / 0.3;
                r = (0 + (255 - 0) * localT) / 255;
                g = (150 + (255 - 150) * localT) / 255;
                b = (255 * (1 - localT)) / 255;
            } else {
                // 노란색 → 주황색 → 빨간색
                const localT = (t - 0.7) / 0.3;
                r = 255 / 255;
                g = (255 * (1 - localT) + 68 * localT) / 255;
                b = (0 + (68 - 0) * localT) / 255;
            }
            
            return { r, g, b };
        };

        let idx = 0;
        for (let i = 0; i < size; i++) {
            for (let j = 0; j < size; j++) {
                const p = this.surfaceGrid[i][j];
                const v = this.toThreePoint(p.w, p.b, p.z);
                positions[idx * 3 + 0] = v.x;
                positions[idx * 3 + 1] = v.y;
                positions[idx * 3 + 2] = v.z;
                const c = colorForZ(p.z);
                colors[idx * 3 + 0] = c.r;
                colors[idx * 3 + 1] = c.g;
                colors[idx * 3 + 2] = c.b;
                idx++;
            }
        }

        for (let i = 0; i < size - 1; i++) {
            for (let j = 0; j < size - 1; j++) {
                const a = i * size + j;
                const b = (i + 1) * size + j;
                const c = (i + 1) * size + (j + 1);
                const d = i * size + (j + 1);
                indices.push(a, b, d);
                indices.push(b, c, d);
            }
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.78
        });

        this.surfaceMesh = new THREE.Mesh(geometry, material);
        this.paramGroup.add(this.surfaceMesh);
    }

    buildPathLine(currentIndex = -1) {
        if (!this.paramGroup) return;
        if (this.pathLine) {
            this.paramGroup.remove(this.pathLine);
            this.pathLine.geometry.dispose();
            this.pathLine.material.dispose();
            this.pathLine = null;
        }
        if (this.currentPosMarker) {
            this.paramGroup.remove(this.currentPosMarker);
            this.currentPosMarker.geometry.dispose();
            this.currentPosMarker.material.dispose();
            this.currentPosMarker = null;
        }
        if (this.startPosMarker) {
            this.paramGroup.remove(this.startPosMarker);
            this.startPosMarker.geometry.dispose();
            this.startPosMarker.material.dispose();
            this.startPosMarker = null;
        }
        if (!this.paramHistory || this.paramHistory.length === 0) return;

        const lastIndex = currentIndex >= 0 ? currentIndex : this.paramHistory.length - 1;
        const pts = [];
        for (let i = 0; i <= lastIndex; i++) {
            const p = this.paramHistory[i];
            const z = this.computeLoss(p.w, p.b);
            pts.push(this.toThreePoint(p.w, p.b, z));
        }
        const geometry = new THREE.BufferGeometry().setFromPoints(pts);
        const material = new THREE.LineBasicMaterial({ color: 0x3b82f6, linewidth: 2 });
        this.pathLine = new THREE.Line(geometry, material);
        this.paramGroup.add(this.pathLine);

        // 시작점 마커 (초록색)
        const startP = this.paramHistory[0];
        const startZ = this.computeLoss(startP.w, startP.b);
        const startPos = this.toThreePoint(startP.w, startP.b, startZ);
        const startGeom = new THREE.SphereGeometry(0.025, 16, 16);
        const startMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.3 });
        this.startPosMarker = new THREE.Mesh(startGeom, startMat);
        this.startPosMarker.position.copy(startPos);
        this.paramGroup.add(this.startPosMarker);

        // 현재 위치 마커 (빨간색) - 학습 중 실시간 이동
        const currentP = this.paramHistory[lastIndex];
        const currentZ = this.computeLoss(currentP.w, currentP.b);
        const currentPos = this.toThreePoint(currentP.w, currentP.b, currentZ);
        const currentGeom = new THREE.SphereGeometry(0.035, 16, 16);
        const currentMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 });
        this.currentPosMarker = new THREE.Mesh(currentGeom, currentMat);
        this.currentPosMarker.position.copy(currentPos);
        this.paramGroup.add(this.currentPosMarker);
    }

    buildMinMarker() {
        if (!this.paramGroup || !this.surfaceMin) return;
        if (this.minMarker) {
            this.paramGroup.remove(this.minMarker);
            this.minMarker.geometry.dispose();
            this.minMarker.material.dispose();
            this.minMarker = null;
        }
        const p = this.toThreePoint(this.surfaceMin.w, this.surfaceMin.b, this.surfaceMin.z);
        const geometry = new THREE.SphereGeometry(0.02, 12, 12);
        const material = new THREE.MeshStandardMaterial({ color: 0x0f172a });
        this.minMarker = new THREE.Mesh(geometry, material);
        this.minMarker.position.copy(p);
        this.paramGroup.add(this.minMarker);
    }

    drawParamSpace(currentIndex = -1) {
        if (!this.renderer || !this.scene || !this.camera) return;
        this.buildPathLine(currentIndex);
        this.renderParamScene();
    }

    renderParamScene() {
        if (!this.renderer || !this.scene || !this.camera) return;
        this.renderer.render(this.scene, this.camera);
    }

    draw() {
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.drawGrid();
        this.drawPoints();
        
        if (this.aiLine) {
            this.drawAILine();
        }
    }

    drawGrid() {
        this.ctx.strokeStyle = '#e2e8f0';
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i <= 10; i++) {
            const x = i * 10 * this.scaleX;
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
            
            const y = i * 10 * this.scaleY;
            this.ctx.beginPath();
            this.ctx.moveTo(0, this.canvas.height - y);
            this.ctx.lineTo(this.canvas.width, this.canvas.height - y);
            this.ctx.stroke();
        }
    }

    drawPoints() {
        for (let i = 0; i < this.points.length; i++) {
            const point = this.points[i];
            const x = point.x * this.scaleX;
            const y = this.canvas.height - (point.y * this.scaleY);
            
            this.ctx.fillStyle = '#3b82f6';
            this.ctx.beginPath();
            this.ctx.arc(x, y, 6, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.fillStyle = '#1e293b';
            this.ctx.font = '11px Arial';
            this.ctx.fillText(`P${point.id}`, x + 8, y - 8);
            
            // Draw error line and value if aiLine exists
            if (this.aiLine) {
                const predictedY = this.aiLine.w * point.x + this.aiLine.b;
                const predictedY_canvas = this.canvas.height - (predictedY * this.scaleY);
                
                // Draw error line (dashed)
                this.ctx.setLineDash([4, 4]);
                this.ctx.strokeStyle = '#ef4444';
                this.ctx.lineWidth = 1.5;
                this.ctx.beginPath();
                this.ctx.moveTo(x, y);
                this.ctx.lineTo(x, predictedY_canvas);
                this.ctx.stroke();
                this.ctx.setLineDash([]);
                
                // Draw error value at center of dashed line
                const error = point.y - predictedY;
                const errorText = `오차: ${error.toFixed(1)}`;
                const midY = (y + predictedY_canvas) / 2;
                
                this.ctx.fillStyle = '#ef4444';
                this.ctx.font = '10px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText(errorText, x, midY);
                this.ctx.textAlign = 'left';
                this.ctx.textBaseline = 'alphabetic';
            }
        }
    }

    drawAILine() {
        if (!this.aiLine) return;
        const w = this.aiLine.w;
        const b = this.aiLine.b;
        
        const y1 = b;
        const y2 = w * 100 + b;
        
        const x1 = 0;
        const x2 = this.canvas.width;
        const screenY1 = this.canvas.height - (y1 * this.scaleY);
        const screenY2 = this.canvas.height - (y2 * this.scaleY);
        
        this.ctx.strokeStyle = '#ef4444';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(x1, screenY1);
        this.ctx.lineTo(x2, screenY2);
        this.ctx.stroke();
    }

    clear() {
        this.points = [];
        this.nextPointId = 1;
        this.aiLine = null;
        this.isTraining = false;
        this.paramHistory = [];
        this.paramBounds = null;
        this.paramBoundsLocked = false;
        this.surfaceGrid = null;
        this.surfaceBounds = null;
        
        this.epochDisplay.textContent = '0';
        this.mseDisplay.textContent = '-';
        this.slopeDisplay.textContent = '-';
        this.interceptDisplay.textContent = '-';
        this.progressBar.style.width = '0%';
        this.hintDisplay.innerHTML = '📍 점을 클릭하여 데이터를 추가하세요<br>"AI 추세선 그리기" 버튼을 눌러 학습을 시작하세요!';
        this.nextBtn.disabled = true;
        this.trainBtn.disabled = true;
        
        this.draw();
        this.updateSurfaceGrid();
        this.drawParamSpace();
    }

    startRotate(e) {
        if (!this.paramContainer) return;
        this.isRotating = true;
        this.lastRotatePos = { x: e.clientX, y: e.clientY };
        this.paramContainer.style.cursor = 'grabbing';
    }

    rotateParamSpace(e) {
        if (!this.isRotating || !this.lastRotatePos) return;
        const dx = e.clientX - this.lastRotatePos.x;
        this.lastRotatePos = { x: e.clientX, y: e.clientY };
        this.paramGroup.rotation.z += dx * 0.005;
        this.renderParamScene();
    }

    endRotate() {
        this.isRotating = false;
        this.lastRotatePos = null;
        if (this.paramContainer) this.paramContainer.style.cursor = 'grab';
    }
}

window.RegressionStage11 = RegressionStage11;