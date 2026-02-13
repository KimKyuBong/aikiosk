# AI 학습의 여정 - Windows 자동 실행 스크립트
# 부산수학문화관 전시용

param(
    [int]$Port = 8080
)

# 한글 출력 설정
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

# 색상 설정
$Green = "Green"
$Yellow = "Yellow"
$Red = "Red"
$Cyan = "Cyan"

function Write-Header {
    param([string]$Message)
    Write-Host "`n========================================" -ForegroundColor $Cyan
    Write-Host "  $Message" -ForegroundColor $Cyan
    Write-Host "========================================" -ForegroundColor $Cyan
}

function Write-Success {
    param([string]$Message)
    Write-Host "✓ $Message" -ForegroundColor $Green
}

function Write-Warning {
    param([string]$Message)
    Write-Host "⚠ $Message" -ForegroundColor $Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "✗ $Message" -ForegroundColor $Red
}

# 스크립트 시작
Clear-Host
Write-Header "AI 학습의 여정 - 실행기"
Write-Host "부산수학문화관 전시용 AI 학습 체험 게임`n" -ForegroundColor $Cyan

# 1. Python & uv 확인
Write-Header "1단계: Python & uv 확인"

# Python 확인
try {
    $pythonVersion = python --version 2>$null
    if ($LASTEXITCODE -eq 0 -and $pythonVersion) {
        Write-Success "Python 설치됨: $pythonVersion"
        
        # 버전 확인 (3.10 이상 필요)
        $versionMatch = $pythonVersion -match "Python (\d+)\.(\d+)"
        if ($versionMatch) {
            $major = [int]$matches[1]
            $minor = [int]$matches[2]
            if ($major -lt 3 -or ($major -eq 3 -and $minor -lt 10)) {
                Write-Error "Python 3.10 이상이 필요합니다. 현재 버전: $major.$minor"
                Write-Host "https://python.org 에서 최신 버전을 다운로드하세요." -ForegroundColor $Yellow
                Read-Host "`nEnter 키를 눌러 종료..."
                exit 1
            }
        }
    } else {
        throw "Python not found"
    }
} catch {
    Write-Error "Python이 설치되지 않았습니다!"
    Write-Host "`n다음 단계를 따라주세요:" -ForegroundColor $Yellow
    Write-Host "1. https://python.org 접속" -ForegroundColor $White
    Write-Host "2. 'Downloads' → 'Windows' 클릭" -ForegroundColor $White
    Write-Host "3. Python 3.11 이상 다운로드 및 설치" -ForegroundColor $White
    Write-Host "4. 설치 시 'Add Python to PATH' 꼭 체크!" -ForegroundColor $Yellow
    Write-Host "`n설치 후 이 스크립트를 다시 실행해주세요."
    Read-Host "`nEnter 키를 눌러 종료..."
    exit 1
}

# uv 확인 및 설치
try {
    $uvVersion = uv --version 2>$null
    if ($LASTEXITCODE -eq 0 -and $uvVersion) {
        Write-Success "uv 설치됨: $uvVersion"
    } else {
        throw "uv not found"
    }
} catch {
    Write-Warning "uv가 설치되지 않았습니다. 자동으로 설치합니다..."
    try {
        powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
        if ($LASTEXITCODE -eq 0) {
            Write-Success "uv 설치 완료"
            # PATH 새로고침
            $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
        } else {
            throw "uv install failed"
        }
    } catch {
        Write-Error "uv 설치 실패"
        Write-Host "수동으로 설치하려면 다음 명령어를 실행하세요:" -ForegroundColor $Yellow
        Write-Host 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"' -ForegroundColor $Cyan
        Read-Host "`nEnter 키를 눌러 종료..."
        exit 1
    }
}

# 2. 가상환경 확인/생성
Write-Header "2단계: 가상환경 확인"

$venvPath = Join-Path $PSScriptRoot ".venv"

if (Test-Path $venvPath) {
    Write-Success "가상환경이 이미 존재합니다"
} else {
    Write-Host "가상환경을 생성합니다..." -ForegroundColor $Yellow
    try {
        uv venv
        if ($LASTEXITCODE -eq 0) {
            Write-Success "가상환경 생성 완료"
        } else {
            throw "venv creation failed"
        }
    } catch {
        Write-Error "가상환경 생성 실패"
        Write-Host "uv가 제대로 설치되어 있는지 확인하세요." -ForegroundColor $Yellow
        Read-Host "`nEnter 키를 눌러 종료..."
        exit 1
    }
}

# 3. 의존성 설치
Write-Header "3단계: 필요한 패키지 설치"

$pyprojectPath = Join-Path $PSScriptRoot "pyproject.toml"

if (Test-Path $pyprojectPath) {
    Write-Host "pyproject.toml에서 의존성을 설치합니다..." -ForegroundColor $Yellow
    try {
        uv sync
        if ($LASTEXITCODE -eq 0) {
            Write-Success "패키지 설치 완료 (uv sync)"
        } else {
            throw "uv sync failed"
        }
    } catch {
        Write-Error "패키지 설치 실패"
        Write-Host "인터넷 연결을 확인하고 다시 시도해주세요." -ForegroundColor $Yellow
        Read-Host "`nEnter 키를 눌러 종료..."
        exit 1
    }
} else {
    Write-Warning "pyproject.toml이 없습니다. 기본 패키지를 설치합니다..."
    try {
        uv pip install fastapi uvicorn torch numpy jinja2 pydantic
        if ($LASTEXITCODE -eq 0) {
            Write-Success "패키지 설치 완료"
        } else {
            throw "uv pip install failed"
        }
    } catch {
        Write-Error "패키지 설치 실패"
        Write-Host "인터넷 연결을 확인하고 다시 시도해주세요." -ForegroundColor $Yellow
        Read-Host "`nEnter 키를 눌러 종료..."
        exit 1
    }
}

# 4. 서버 실행
Write-Header "4단계: 서버 실행"

$mainPyPath = Join-Path $PSScriptRoot "main.py"

if (-not (Test-Path $mainPyPath)) {
    Write-Error "main.py 파일을 찾을 수 없습니다: $mainPyPath"
    Read-Host "`nEnter 키를 눌러 종료..."
    exit 1
}

Write-Host "서버를 시작합니다..." -ForegroundColor $Yellow
Write-Host "주소: http://localhost:$Port" -ForegroundColor $Cyan
Write-Host "`n브라우저가 자동으로 열립니다...`n" -ForegroundColor $Green

# 브라우저 자동 열기 (3초 후)
Start-Job -ScriptBlock {
    param($Port)
    Start-Sleep -Seconds 3
    Start-Process "http://localhost:$Port"
} -ArgumentList $Port | Out-Null

Write-Host "========================================" -ForegroundColor $Green
Write-Host "  AI 학습의 여정이 실행되었습니다!" -ForegroundColor $Green
Write-Host "========================================" -ForegroundColor $Green
Write-Host "`n🌐 브라우저에서 게임을 즐기세요" -ForegroundColor $Cyan
Write-Host "`n⛔ 서버를 종료하려면 Ctrl+C를 누르세요`n" -ForegroundColor $Yellow

# 서버 실행
try {
    uv run python main.py
} catch {
    Write-Error "서버 실행 중 오류 발생"
    Write-Host $_.Exception.Message -ForegroundColor $Red
    Read-Host "`nEnter 키를 눌러 종료..."
    exit 1
}
