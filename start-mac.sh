#!/bin/bash

# AI 학습의 여정 - Mac/Linux 자동 실행 스크립트
# 부산수학문화관 전시용

# 색상 설정
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 기본 포트
PORT=${1:-8080}

# 헬퍼 함수
print_header() {
    echo -e "${CYAN}"
    echo "========================================"
    echo "  $1"
    echo "========================================"
    echo -e "${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

# 스크립트 시작
clear
print_header "AI 학습의 여정 - 실행기"
echo -e "${CYAN}부산수학문화관 전시용 AI 학습 체험 게임${NC}\n"

# 스크립트 위치 확인
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# 1. Python & uv 확인
print_header "1단계: Python & uv 확인"

# Python 확인
if command -v python3 &> /dev/null; then
    PYTHON_CMD="python3"
elif command -v python &> /dev/null; then
    PYTHON_CMD="python"
else
    print_error "Python이 설치되지 않았습니다!"
    echo -e "${YELLOW}"
    echo "다음 단계를 따라주세요:"
    echo "1. https://python.org 접속"
    echo "2. 'Downloads' 클릭 후 운영체제 선택"
    echo "3. Python 3.10 이상 다운로드 및 설치"
    echo -e "${NC}"
    echo "설치 후 이 스크립트를 다시 실행해주세요."
    read -p "Enter 키를 눌러 종료..."
    exit 1
fi

PYTHON_VERSION=$($PYTHON_CMD --version 2>&1)
print_success "Python 설치됨: $PYTHON_VERSION"

# 버전 확인 (3.10 이상 필요)
VERSION_NUM=$(echo "$PYTHON_VERSION" | grep -oE '[0-9]+\.[0-9]+' | head -1)
MAJOR=$(echo "$VERSION_NUM" | cut -d. -f1)
MINOR=$(echo "$VERSION_NUM" | cut -d. -f2)

if [ "$MAJOR" -lt 3 ] || ([ "$MAJOR" -eq 3 ] && [ "$MINOR" -lt 10 ]); then
    print_error "Python 3.10 이상이 필요합니다. 현재 버전: $MAJOR.$MINOR"
    echo "https://python.org 에서 최신 버전을 다운로드하세요."
    read -p "Enter 키를 눌러 종료..."
    exit 1
fi

# uv 확인 및 설치
if command -v uv &> /dev/null; then
    UV_VERSION=$(uv --version 2>&1)
    print_success "uv 설치됨: $UV_VERSION"
else
    print_warning "uv가 설치되지 않았습니다. 자동으로 설치합니다..."
    echo -e "${YELLOW}uv를 다운로드하고 설치 중...${NC}"
    
    curl -LsSf https://astral.sh/uv/install.sh | sh
    
    if [ $? -eq 0 ]; then
        # uv가 설치된 경로를 현재 세션에 추가
        export PATH="$HOME/.local/bin:$PATH"
        
        if command -v uv &> /dev/null; then
            UV_VERSION=$(uv --version 2>&1)
            print_success "uv 설치 완료: $UV_VERSION"
        else
            print_warning "uv가 PATH에 없습니다. 새 터미널에서 다시 실행해주세요."
            echo -e "${YELLOW}또는 다음 명령어를 실행하세요: source ~/.local/bin/env${NC}"
            read -p "Enter 키를 눌러 종료..."
            exit 1
        fi
    else
        print_error "uv 설치 실패"
        echo "인터넷 연결을 확인하고 다시 시도해주세요."
        read -p "Enter 키를 눌러 종료..."
        exit 1
    fi
fi

# 2. 가상환경 확인/생성
print_header "2단계: 가상환경 확인"

VENV_PATH="$SCRIPT_DIR/.venv"

if [ -d "$VENV_PATH" ]; then
    print_success "가상환경이 이미 존재합니다"
else
    echo -e "${YELLOW}가상환경을 생성합니다...${NC}"
    uv venv
    if [ $? -eq 0 ]; then
        print_success "가상환경 생성 완료"
    else
        print_error "가상환경 생성 실패"
        read -p "Enter 키를 눌러 종료..."
        exit 1
    fi
fi

# 3. 패키지 설치
print_header "3단계: 필요한 패키지 설치"

if [ -f "$SCRIPT_DIR/pyproject.toml" ]; then
    echo -e "${YELLOW}pyproject.toml에서 의존성을 동기화합니다...${NC}"
    echo -e "${YELLOW}(처음 설치 시 몇 분 정도 소요될 수 있습니다)${NC}\n"
    
    uv sync
    
    if [ $? -eq 0 ]; then
        print_success "패키지 동기화 완료"
    else
        print_error "패키지 동기화 실패"
        echo "인터넷 연결을 확인하고 다시 시도해주세요."
        read -p "Enter 키를 눌러 종료..."
        exit 1
    fi
else
    print_warning "pyproject.toml이 없습니다. 기본 패키지를 설치합니다..."
    echo -e "${YELLOW}(처음 설치 시 몇 분 정도 소요될 수 있습니다)${NC}\n"
    
    uv pip install fastapi uvicorn torch numpy jinja2 pydantic
    
    if [ $? -eq 0 ]; then
        print_success "패키지 설치 완료"
    else
        print_error "패키지 설치 실패"
        echo "인터넷 연결을 확인하고 다시 시도해주세요."
        read -p "Enter 키를 눌러 종료..."
        exit 1
    fi
fi

# 4. 서버 실행
print_header "4단계: 서버 실행"

if [ ! -f "$SCRIPT_DIR/main.py" ]; then
    print_error "main.py 파일을 찾을 수 없습니다"
    read -p "Enter 키를 눌러 종료..."
    exit 1
fi

echo -e "${YELLOW}서버를 시작합니다...${NC}"
echo -e "${CYAN}주소: http://localhost:$PORT${NC}"
echo -e "${GREEN}브라우저가 자동으로 열립니다...${NC}\n"

# 브라우저 자동 열기 (3초 후, 백그라운드에서 실행)
(
    sleep 3
    # 운영체제별 브라우저 열기
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        xdg-open "http://localhost:$PORT" &> /dev/null || true
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        open "http://localhost:$PORT" &> /dev/null || true
    fi
) &

echo -e "${GREEN}========================================"
echo "  AI 학습의 여정이 실행되었습니다!"
echo -e "========================================${NC}"
echo -e "${CYAN}\n🌐 브라우저에서 게임을 즐기세요${NC}"
echo -e "${YELLOW}\n⛔ 서버를 종료하려면 Ctrl+C를 누르세요${NC}\n"

# 서버 실행
uv run python main.py
