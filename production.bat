@echo off
title Librairie App - Mode Production
echo ===============================================
echo    Déploiement Production - Librairie App
echo ===============================================
echo.

echo [1/3] Construction de l'application...
npm run build
if %errorlevel% neq 0 (
    echo ERREUR: Échec de la construction!
    pause
    exit /b 1
)

echo [2/3] Initialisation de la base de données...
npm run db:push
if %errorlevel% neq 0 (
    echo ATTENTION: Problème avec la base de données. Vérifiez votre configuration.
)

echo [3/3] Démarrage en mode production...
echo.
echo Application disponible sur: http://localhost:5000
echo Mode production activé - Performance optimisée
echo.
set NODE_ENV=production
npm start