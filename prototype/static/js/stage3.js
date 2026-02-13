/**
 * Stage 3: Multi-Layer Perceptron (Neural Network)
 * 
 * This stage demonstrates how hidden layers allow neural networks to solve 
 * non-linear problems like XOR by learning intermediate feature representations.
 */

class MLPStage {
    constructor() {
        this.canvas = document.getElementById('mlp-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = 400;
        this.height = 400;
        
        // State
        this.points = [];
        this.patternType = 'xor'; // 'xor' or 'circle'
        this.isTraining = false;
        this.showHeatmap = true;
        this.animationSpeed = 1;
        this.epoch = 0;
        this.lossHistory = [];
        this.accuracy = 0;
        
        // Network Architecture: 2 -> 4 -> 1
        this.network = {
            layers: [2, 4, 1],
            weights: [], // [layer][from][to]
            biases: [],  // [layer][node]
            activations: [[0, 0], [0, 0, 0, 0], [0]],
            hiddenFeatures: [] // Heatmaps for each hidden neuron
        };

        this.init();
    }

    init() {
        this.generatePattern();
        this.initializeWeights();
        this.setupEventListeners();
        this.startAnimationLoop();
    }

    initializeWeights() {
        // Random initialization for visualization before training
        this.network.weights = [];
        this.network.biases = [];
        
        for (let i = 0; i < this.network.layers.length - 1; i++) {
            const layerWeights = [];
            const layerBiases = [];
            const currentSize = this.network.layers[i];
            const nextSize = this.network.layers[i + 1];
            
            for (let j = 0; j < currentSize; j++) {
                const nodeWeights = [];
                for (let k = 0; k < nextSize; k++) {
                    nodeWeights.push((Math.random() * 2 - 1));
                }
                layerWeights.push(nodeWeights);
            }
            
            for (let k = 0; k < nextSize; k++) {
                layerBiases.push((Math.random() * 2 - 1));
            }
            
            this.network.weights.push(layerWeights);
            this.network.biases.push(layerBiases);
        }
    }

    generatePattern() {
        this.points = [];
        this.epoch = 0;
        this.lossHistory = [];
        this.accuracy = 0;
        
        if (this.patternType === 'xor') {
            // XOR Pattern: Corners (0,0) and (100,100) are Class 0, others Class 1
            for (let i = 0; i < 100; i++) {
                const x = Math.random() * 100;
                const y = Math.random() * 100;
                // XOR logic: (x > 50) != (y > 50)
                const label = (x > 50) === (y > 50) ? 0 : 1;
                this.points.push({ x, y, label });
            }
        } else {
            // Circle Pattern: Inner circle vs Outer ring
            for (let i = 0; i < 100; i++) {
                const x = Math.random() * 100;
                const y = Math.random() * 100;
                const dist = Math.sqrt(Math.pow(x - 50, 2) + Math.pow(y - 50, 2));
                const label = dist < 30 ? 0 : 1;
                this.points.push({ x, y, label });
            }
        }
    }

    setupEventListeners() {
        document.getElementById('btn-train').addEventListener('click', () => this.startTraining());
        document.getElementById('btn-reset').addEventListener('click', () => {
            this.isTraining = false;
            this.generatePattern();
            this.initializeWeights();
        });
        document.getElementById('btn-pattern').addEventListener('click', () => {
            this.patternType = this.patternType === 'xor' ? 'circle' : 'xor';
            this.generatePattern();
            this.initializeWeights();
        });
        document.getElementById('speed-control').addEventListener('input', (e) => {
            this.animationSpeed = parseFloat(e.target.value);
        });
        document.getElementById('toggle-heatmap').addEventListener('change', (e) => {
            this.showHeatmap = e.target.checked;
        });
    }

    async startTraining() {
        if (this.isTraining) return;
        this.isTraining = true;
        
        try {
            const response = await fetch('/api/mlp/train', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    points: this.points,
                    pattern: this.patternType
                })
            });
            
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            
            while (true) {
                const { value, done } = await reader.read();
                if (done || !this.isTraining) break;
                
                const chunk = decoder.decode(value);
                const lines = chunk.split('\n').filter(l => l.trim());
                
                for (const line of lines) {
                    const data = JSON.parse(line);
                    this.updateTrainingState(data);
                    // Artificial delay based on speed control
                    await new Promise(r => setTimeout(r, 100 / this.animationSpeed));
                }
            }
        } catch (error) {
            console.error('Training failed:', error);
        } finally {
            this.isTraining = false;
        }
    }

    updateTrainingState(data) {
        this.epoch = data.epoch;
        this.lossHistory.push(data.loss);
        this.accuracy = data.accuracy;
        this.network.weights = data.weights;
        this.network.biases = data.biases;
        this.network.hiddenFeatures = data.hiddenFeatures; // Heatmaps for hidden neurons
        this.decisionBoundary = data.decisionBoundary; // Final output heatmap
        
        // Update UI elements outside canvas if they exist
        const lossEl = document.getElementById('loss-value');
        if (lossEl) lossEl.innerText = data.loss.toFixed(4);
        
        const accEl = document.getElementById('acc-value');
        if (accEl) accEl.innerText = (data.accuracy * 100).toFixed(1) + '%';
    }

    startAnimationLoop() {
        const render = () => {
            this.draw();
            requestAnimationFrame(render);
        };
        render();
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        this.drawGrid();
        if (this.showHeatmap) this.drawHeatmap();
        this.drawPoints();
        this.drawNetwork();
        this.drawLossCurve();
    }

    drawGrid() {
        this.ctx.strokeStyle = '#e0e0e0';
        this.ctx.lineWidth = 1;
        for (let i = 0; i <= 100; i += 20) {
            const pos = (i / 100) * this.width;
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
            this.ctx.fillStyle = p.label === 0 ? '#3498db' : '#e74c3c';
            this.ctx.beginPath();
            this.ctx.arc((p.x / 100) * this.width, (p.y / 100) * this.height, 4, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.strokeStyle = 'white';
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
        });
    }

    drawHeatmap() {
        const gridSize = 40; // Higher resolution for heatmap
        const cellSize = this.width / gridSize;
        
        // If we have hidden features from the API, we could use them.
        // Otherwise, we can't easily compute the full forward pass in JS 
        // without a small math library or manual implementation.
        // For this visualization, we'll assume the API provides a 2D array 'decisionBoundary'
        if (this.decisionBoundary) {
            for (let i = 0; i < gridSize; i++) {
                for (let j = 0; j < gridSize; j++) {
                    const val = this.decisionBoundary[i][j];
                    // Blue for Class 0, Red for Class 1
                    this.ctx.fillStyle = `rgba(${val > 0.5 ? '231, 76, 60' : '52, 152, 219'}, ${Math.abs(val - 0.5) * 0.4})`;
                    this.ctx.fillRect(i * cellSize, j * cellSize, cellSize, cellSize);
                }
            }
        }
    }

    /**
     * Visualizes what each neuron in the hidden layer has learned.
     * This is the "Feature Extraction" part of the educational content.
     */
    drawHiddenFeatures() {
        if (!this.network.hiddenFeatures || this.network.hiddenFeatures.length === 0) return;

        const thumbSize = 60;
        const spacing = 10;
        const startX = 10;
        const startY = this.height - thumbSize - 10;

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        this.ctx.font = 'bold 12px Arial';
        this.ctx.fillText('Hidden Layer Features:', startX, startY - 5);

        this.network.hiddenFeatures.forEach((feature, idx) => {
            const x = startX + idx * (thumbSize + spacing);
            const y = startY;

            // Draw feature thumbnail
            const featGridSize = Math.sqrt(feature.length);
            const featCellSize = thumbSize / featGridSize;

            for (let i = 0; i < featGridSize; i++) {
                for (let j = 0; j < featGridSize; j++) {
                    const val = feature[i * featGridSize + j];
                    this.ctx.fillStyle = `rgba(${val > 0.5 ? '231, 76, 60' : '52, 152, 219'}, 0.6)`;
                    this.ctx.fillRect(x + i * featCellSize, y + j * featCellSize, featCellSize, featCellSize);
                }
            }

            this.ctx.strokeStyle = '#34495e';
            this.ctx.lineWidth = 1;
            this.ctx.strokeRect(x, y, thumbSize, thumbSize);
            
            this.ctx.fillStyle = '#2c3e50';
            this.ctx.font = '10px Arial';
            this.ctx.fillText(`Neuron ${idx + 1}`, x, y + thumbSize + 10);
        });
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        this.drawGrid();
        if (this.showHeatmap) this.drawHeatmap();
        this.drawPoints();
        this.drawNetwork();
        this.drawLossCurve();
        this.drawHiddenFeatures();
        this.drawStatus();
    }

    drawStatus() {
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.fillText(`Epoch: ${this.epoch}`, 10, 20);
        this.ctx.fillText(`Accuracy: ${(this.accuracy * 100).toFixed(1)}%`, 10, 40);
        
        if (this.isTraining) {
            this.ctx.fillStyle = '#e67e22';
            this.ctx.fillText('Training...', 10, 60);
        }
    }

    drawNetwork() {
        const layerX = [50, 200, 350]; // X positions for layers
        const nodeRadius = 15;
        
        // Draw connections first
        for (let l = 0; l < this.network.layers.length - 1; l++) {
            const currentLayerSize = this.network.layers[l];
            const nextLayerSize = this.network.layers[l + 1];
            
            for (let i = 0; i < currentLayerSize; i++) {
                for (let j = 0; j < nextLayerSize; j++) {
                    const x1 = layerX[l];
                    const y1 = this.getNodeY(l, i);
                    const x2 = layerX[l + 1];
                    const y2 = this.getNodeY(l + 1, j);
                    
                    const weight = this.network.weights[l][i][j];
                    this.ctx.strokeStyle = weight > 0 ? `rgba(46, 204, 113, ${Math.abs(weight)})` : `rgba(231, 76, 60, ${Math.abs(weight)})`;
                    this.ctx.lineWidth = Math.abs(weight) * 3;
                    
                    this.ctx.beginPath();
                    this.ctx.moveTo(x1, y1);
                    this.ctx.lineTo(x2, y2);
                    this.ctx.stroke();
                    
                    // Animate flow
                    if (this.isTraining) {
                        const offset = (Date.now() / 1000 * this.animationSpeed) % 1;
                        const fx = x1 + (x2 - x1) * offset;
                        const fy = y1 + (y2 - y1) * offset;
                        this.ctx.fillStyle = 'white';
                        this.ctx.beginPath();
                        this.ctx.arc(fx, fy, 2, 0, Math.PI * 2);
                        this.ctx.fill();
                    }
                }
            }
        }

        // Draw nodes
        for (let l = 0; l < this.network.layers.length; l++) {
            for (let i = 0; i < this.network.layers[l]; i++) {
                const x = layerX[l];
                const y = this.getNodeY(l, i);
                
                this.ctx.fillStyle = 'white';
                this.ctx.strokeStyle = '#34495e';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.arc(x, y, nodeRadius, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.stroke();
                
                // Show activation level
                const activation = this.network.activations[l][i] || 0;
                this.ctx.fillStyle = `rgba(52, 152, 219, ${activation})`;
                this.ctx.beginPath();
                this.ctx.arc(x, y, nodeRadius - 2, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }
    }

    getNodeY(layerIndex, nodeIndex) {
        const layerSize = this.network.layers[layerIndex];
        const totalHeight = 300;
        const startY = (this.height - totalHeight) / 2;
        const spacing = totalHeight / (layerSize + 1);
        return startY + spacing * (nodeIndex + 1);
    }

    drawLossCurve() {
        if (this.lossHistory.length < 2) return;
        
        const margin = 10;
        const w = 100;
        const h = 50;
        const x = this.width - w - margin;
        const y = margin;
        
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.fillRect(x, y, w, h);
        this.ctx.strokeStyle = '#7f8c8d';
        this.ctx.strokeRect(x, y, w, h);
        
        this.ctx.beginPath();
        this.ctx.strokeStyle = '#e67e22';
        this.ctx.lineWidth = 1;
        
        const maxLoss = Math.max(...this.lossHistory);
        for (let i = 0; i < this.lossHistory.length; i++) {
            const px = x + (i / this.lossHistory.length) * w;
            const py = y + h - (this.lossHistory[i] / maxLoss) * h;
            if (i === 0) this.ctx.moveTo(px, py);
            else this.ctx.lineTo(px, py);
        }
        this.ctx.stroke();
        
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.font = '10px Arial';
        this.ctx.fillText('Loss', x + 2, y + 10);
    }
}

// Expose class globally for main.js
window.MLPStage = MLPStage;
