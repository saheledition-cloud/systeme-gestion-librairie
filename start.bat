@echo off
title Librairie App - Système de Gestion
echo ===============================================
echo    Démarrage de l'Application Librairie
echo ===============================================
echo.

:: Vérifier si les dépendances sont installées
if not exist node_modules (
    echo Installation des dépendances...
    npm install
)

:: Démarrer l'application en mode développement
echo Démarrage de l'application...
echo.
echo L'application sera disponible sur: http://localhost:5000
echo Appuyez sur Ctrl+C pour arrêter l'application
echo.
npm run dev