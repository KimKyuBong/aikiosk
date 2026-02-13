"""
AI Learning Journey - FastAPI Backend with PyTorch
부산수학문화관 전시용 AI 학습 체험 게임
"""

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
from typing import List
import torch
import torch.nn as nn
import numpy as np

app = FastAPI(title="AI Learning Journey")

# Static files and templates
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


# Pydantic Models
class Point(BaseModel):
    x: float
    y: float


class RegressionRequest(BaseModel):
    points: List[List[float]]  # [[x1, y1], [x2, y2], ...]
    epochs: int = 100


class PerceptronRequest(BaseModel):
    points: List[List[float]]
    labels: List[int]
    epochs: int = 100


class MLPRequest(BaseModel):
    points: List[List[float]]
    labels: List[int]
    pattern_type: str = "xor"  # "xor" or "circle"
    epochs: int = 100


# Routes
@app.get("/", response_class=HTMLResponse)
async def root(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


# Stage 1: Linear Regression with PyTorch
@app.post("/api/regression/train")
async def train_regression(data: RegressionRequest):
    """선형 회귀 학습 - PyTorch 자동 미분 활용"""
    points = data.points
    epochs = min(data.epochs, 500)

    if len(points) < 2:
        return {"error": "최소 2개의 점이 필요합니다"}

    # 데이터 준비
    X = torch.tensor([[p[0]] for p in points], dtype=torch.float32)
    Y = torch.tensor([[p[1]] for p in points], dtype=torch.float32)

    # 정규화
    X_mean, X_std = X.mean(), X.std() + 1e-8
    Y_mean, Y_std = Y.mean(), Y.std() + 1e-8
    X_norm = (X - X_mean) / X_std
    Y_norm = (Y - Y_mean) / Y_std

    # PyTorch 모델 정의
    class LinearRegression(nn.Module):
        def __init__(self):
            super().__init__()
            self.linear = nn.Linear(1, 1)

        def forward(self, x):
            return self.linear(x)

    model = LinearRegression()
    with torch.no_grad():
        model.linear.weight.fill_(0.5)
        model.linear.bias.fill_(0.0)
    criterion = nn.MSELoss()
    optimizer = torch.optim.SGD(model.parameters(), lr=0.1)

    # 학습 이력 저장
    history = []

    for epoch in range(epochs):
        # Forward pass
        predictions = model(X_norm)
        loss = criterion(predictions, Y_norm)

        # Backward pass (자동 미분)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

        # 파라미터 추출
        w_norm = model.linear.weight.item()
        b_norm = model.linear.bias.item()

        # 역정규화
        w = w_norm * (Y_std / X_std)
        b = Y_mean + b_norm * Y_std - w * X_mean

        # MSE 계산 (역정규화된 값으로)
        with torch.no_grad():
            pred_orig = w * X + b
            mse = torch.mean((pred_orig - Y) ** 2).item()

        history.append(
            {
                "epoch": epoch,
                "mse": float(mse)
                if not np.isnan(mse) and not np.isinf(mse)
                else 999999.0,
                "w": float(w),
                "b": float(b),
            }
        )

    # 최종 결과
    final_w = history[-1]["w"]
    final_b = history[-1]["b"]
    final_mse = history[-1]["mse"]

    return {
        "history": history,
        "final_w": final_w,
        "final_b": final_b,
        "final_mse": final_mse,
    }


# Stage 2: Perceptron with PyTorch
@app.post("/api/perceptron/train")
async def train_perceptron(data: PerceptronRequest):
    """퍼셉트론 학습 - PyTorch로 구현"""
    points = data.points
    labels = data.labels
    epochs = min(data.epochs, 500)

    if len(points) < 2:
        return {"error": "최소 2개의 데이터가 필요합니다"}

    # 데이터 준비
    X = torch.tensor(points, dtype=torch.float32)
    Y = torch.tensor(labels, dtype=torch.float32).unsqueeze(1)

    # 정규화
    X_mean = X.mean(dim=0)
    X_std = X.std(dim=0) + 1e-8
    X_norm = (X - X_mean) / X_std

    # 단일 퍼셉트론 모델
    class Perceptron(nn.Module):
        def __init__(self):
            super().__init__()
            self.linear = nn.Linear(2, 1)

        def forward(self, x):
            return torch.sigmoid(self.linear(x))

    model = Perceptron()
    criterion = nn.BCELoss()
    optimizer = torch.optim.SGD(model.parameters(), lr=0.5)

    history = []

    for epoch in range(epochs):
        # Forward pass
        outputs = model(X_norm)
        loss = criterion(outputs, Y)

        # Backward pass
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

        # 정확도 계산
        with torch.no_grad():
            predicted = (outputs > 0.5).float()
            accuracy = (predicted == Y).float().mean().item()

        # 결정 경계 파라미터 (역정규화)
        with torch.no_grad():
            w1_norm = model.linear.weight[0, 0].item()
            w2_norm = model.linear.weight[0, 1].item()
            b_norm = model.linear.bias[0].item()

            # 역정규화
            w1 = w1_norm / X_std[0]
            w2 = w2_norm / X_std[1]
            b = b_norm - w1 * X_mean[0] - w2 * X_mean[1]

        history.append(
            {
                "epoch": epoch,
                "loss": float(loss.item()),
                "accuracy": float(accuracy),
                "w1": float(w1),
                "w2": float(w2),
                "bias": float(b),
            }
        )

    return {
        "history": history,
        "final_w1": history[-1]["w1"],
        "final_w2": history[-1]["w2"],
        "final_bias": history[-1]["bias"],
        "final_accuracy": history[-1]["accuracy"],
    }


# Stage 3: MLP (Multi-Layer Perceptron) with PyTorch
@app.post("/api/mlp/train")
async def train_mlp(data: MLPRequest):
    """다층 퍼셉트론 학습 - PyTorch로 구현"""
    points = data.points
    labels = data.labels
    epochs = min(data.epochs, 500)

    if len(points) < 4:
        return {"error": "최소 4개의 데이터가 필요합니다"}

    # 데이터 준비
    X = torch.tensor(points, dtype=torch.float32)
    Y = torch.tensor(labels, dtype=torch.float32).unsqueeze(1)

    # 정규화
    X_mean = X.mean(dim=0)
    X_std = X.std(dim=0) + 1e-8
    X_norm = (X - X_mean) / X_std

    # MLP 모델 (은닉층 2개)
    class MLP(nn.Module):
        def __init__(self):
            super().__init__()
            self.layer1 = nn.Linear(2, 8)
            self.layer2 = nn.Linear(8, 8)
            self.layer3 = nn.Linear(8, 1)
            self.relu = nn.ReLU()
            self.sigmoid = nn.Sigmoid()

        def forward(self, x):
            x = self.relu(self.layer1(x))
            x = self.relu(self.layer2(x))
            x = self.sigmoid(self.layer3(x))
            return x

    model = MLP()
    criterion = nn.BCELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=0.01)

    history = []

    for epoch in range(epochs):
        # Forward pass
        outputs = model(X_norm)
        loss = criterion(outputs, Y)

        # Backward pass
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

        # 정확도 계산
        with torch.no_grad():
            predicted = (outputs > 0.5).float()
            accuracy = (predicted == Y).float().mean().item()

        history.append(
            {"epoch": epoch, "loss": float(loss.item()), "accuracy": float(accuracy)}
        )

    # 그리드 예측 (시각화용)
    with torch.no_grad():
        grid_x = torch.linspace(0, 100, 20)
        grid_y = torch.linspace(0, 100, 20)
        grid_predictions = []

        for y in grid_y:
            row = []
            for x in grid_x:
                point = torch.tensor([[x, y]], dtype=torch.float32)
                point_norm = (point - X_mean) / X_std
                pred = model(point_norm).item()
                row.append(float(pred))
            grid_predictions.append(row)

    return {
        "history": history,
        "final_loss": history[-1]["loss"],
        "final_accuracy": history[-1]["accuracy"],
        "grid_predictions": grid_predictions,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8080)
