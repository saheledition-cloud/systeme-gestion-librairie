@echo off
echo ===============================================
echo    Installation Automatique - Librairie App
echo ===============================================
echo.

:: Vérifier si Node.js est installé
echo [1/6] Vérification de Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERREUR: Node.js n'est pas installé!
    echo Téléchargez-le depuis: https://nodejs.org/
    pause
    exit /b 1
)
echo Node.js détecté!

:: Vérifier si npm est disponible
echo [2/6] Vérification de npm...
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERREUR: npm n'est pas disponible!
    pause
    exit /b 1
)
echo npm disponible!

:: Installer les dépendances
echo [3/6] Installation des dépendances...
npm install
if %errorlevel% neq 0 (
    echo ERREUR: Échec de l'installation des dépendances!
    pause
    exit /b 1
)
echo Dépendances installées avec succès!

:: Créer le fichier .env si il n'existe pas
echo [4/6] Configuration de l'environnement...
if not exist .env (
    echo Création du fichier de configuration .env...
    (
        echo # Configuration de la base de données PostgreSQL
        echo DATABASE_URL=postgresql://postgres:motdepasse@localhost:5432/librairie_db
        echo.
        echo # Variables d'environnement
        echo NODE_ENV=development
        echo PORT=5000
    ) > .env
    echo.
    echo IMPORTANT: Modifiez le fichier .env avec vos vraies informations de base de données!
    echo Fichier .env: %cd%\.env
    echo.
) else (
    echo Fichier .env existe déjà.
)

:: Construire l'application
echo [5/6] Construction de l'application...
npm run build
if %errorlevel% neq 0 (
    echo ATTENTION: Échec de la construction, mais vous pouvez utiliser le mode développement.
)

echo [6/6] Installation terminée!
echo.
echo ===============================================
echo    PROCHAINES ÉTAPES:
echo ===============================================
echo 1. Configurez PostgreSQL sur votre PC
echo 2. Créez une base de données nommée 'librairie_db'
echo 3. Modifiez le fichier .env avec vos informations
echo 4. Exécutez: npm run db:push
echo 5. Démarrez l'app: npm run dev
echo.
echo L'application sera disponible sur: http://localhost:5000
echo.
echo Consultez DEPLOIEMENT_LOCAL.md pour plus de détails.
echo ===============================================
pause