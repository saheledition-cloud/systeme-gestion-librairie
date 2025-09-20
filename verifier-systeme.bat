@echo off
title Vérification Système - Librairie App
echo ===============================================
echo    Vérification de la Configuration Système
echo ===============================================
echo.

echo [Vérification 1/5] Node.js...
node --version >nul 2>&1
if %errorlevel% equ 0 (
    for /f "tokens=*" %%i in ('node --version') do echo   ✓ Node.js installé: %%i
) else (
    echo   ✗ Node.js NON INSTALLÉ
    echo     Téléchargez depuis: https://nodejs.org/
)

echo.
echo [Vérification 2/5] npm...
npm --version >nul 2>&1
if %errorlevel% equ 0 (
    for /f "tokens=*" %%i in ('npm --version') do echo   ✓ npm disponible: %%i
) else (
    echo   ✗ npm NON DISPONIBLE
)

echo.
echo [Vérification 3/5] PostgreSQL...
psql --version >nul 2>&1
if %errorlevel% equ 0 (
    for /f "tokens=*" %%i in ('psql --version') do echo   ✓ PostgreSQL installé: %%i
) else (
    echo   ✗ PostgreSQL NON DÉTECTÉ ou non dans PATH
    echo     Téléchargez depuis: https://www.postgresql.org/download/windows/
)

echo.
echo [Vérification 4/5] Dépendances du projet...
if exist node_modules (
    echo   ✓ Dépendances installées
) else (
    echo   ✗ Dépendances NON INSTALLÉES
    echo     Exécutez: npm install
)

echo.
echo [Vérification 5/5] Fichier de configuration...
if exist .env (
    echo   ✓ Fichier .env présent
) else (
    echo   ✗ Fichier .env MANQUANT
    echo     Copiez config-exemple.env vers .env et modifiez-le
)

echo.
echo ===============================================
echo    Résumé de la Configuration
echo ===============================================

echo Port de l'application: 5000
echo URL d'accès: http://localhost:5000

if exist .env (
    echo.
    echo Configuration actuelle dans .env:
    findstr /v "^#" .env | findstr /v "^$"
)

echo.
echo ===============================================
pause