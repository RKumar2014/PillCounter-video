@echo off
echo ============================================
echo  Starting Pill Counter Local Backend
echo ============================================
echo.

cd backend

echo Activating virtual environment...
call ..\venv\Scripts\activate.bat

echo.
echo Starting FastAPI server on http://localhost:8000...
echo Press Ctrl+C to stop
echo.

python main.py
