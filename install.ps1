# Installation PowerShell - Système de Gestion de Librairie
# Exécutez ce script avec: PowerShell -ExecutionPolicy Bypass -File install.ps1

Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "   Installation Automatique - Librairie App" -ForegroundColor Cyan  
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host

# Vérifier Node.js
Write-Host "[1/6] Vérification de Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "Node.js détecté: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "ERREUR: Node.js n'est pas installé!" -ForegroundColor Red
    Write-Host "Téléchargez-le depuis: https://nodejs.org/" -ForegroundColor Yellow
    Read-Host "Appuyez sur Entrée pour quitter"
    exit 1
}

# Vérifier npm
Write-Host "[2/6] Vérification de npm..." -ForegroundColor Yellow
try {
    $npmVersion = npm --version
    Write-Host "npm disponible: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "ERREUR: npm n'est pas disponible!" -ForegroundColor Red
    Read-Host "Appuyez sur Entrée pour quitter"
    exit 1
}

# Installer les dépendances
Write-Host "[3/6] Installation des dépendances..." -ForegroundColor Yellow
try {
    npm install
    Write-Host "Dépendances installées avec succès!" -ForegroundColor Green
} catch {
    Write-Host "ERREUR: Échec de l'installation des dépendances!" -ForegroundColor Red
    Read-Host "Appuyez sur Entrée pour quitter"
    exit 1
}

# Créer le fichier .env
Write-Host "[4/6] Configuration de l'environnement..." -ForegroundColor Yellow
if (-not (Test-Path ".env")) {
    $envContent = @"
# Configuration de la base de données PostgreSQL
DATABASE_URL=postgresql://postgres:motdepasse@localhost:5432/librairie_db

# Variables d'environnement
NODE_ENV=development
PORT=5000
"@
    $envContent | Out-File -FilePath ".env" -Encoding UTF8
    Write-Host "Fichier .env créé!" -ForegroundColor Green
    Write-Host ""
    Write-Host "IMPORTANT: Modifiez le fichier .env avec vos vraies informations!" -ForegroundColor Yellow
    Write-Host "Fichier .env: $PWD\.env" -ForegroundColor Cyan
} else {
    Write-Host "Fichier .env existe déjà." -ForegroundColor Green
}

# Construire l'application
Write-Host "[5/6] Construction de l'application..." -ForegroundColor Yellow
try {
    npm run build
    Write-Host "Application construite avec succès!" -ForegroundColor Green
} catch {
    Write-Host "ATTENTION: Échec de la construction, mais vous pouvez utiliser le mode développement." -ForegroundColor Yellow
}

Write-Host "[6/6] Installation terminée!" -ForegroundColor Green
Write-Host ""
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "   PROCHAINES ÉTAPES:" -ForegroundColor Cyan
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "1. Configurez PostgreSQL sur votre PC" -ForegroundColor White
Write-Host "2. Créez une base de données nommée 'librairie_db'" -ForegroundColor White
Write-Host "3. Modifiez le fichier .env avec vos informations" -ForegroundColor White
Write-Host "4. Exécutez: npm run db:push" -ForegroundColor White
Write-Host "5. Démarrez l'app: npm run dev" -ForegroundColor White
Write-Host ""
Write-Host "L'application sera disponible sur: http://localhost:5000" -ForegroundColor Green
Write-Host ""
Write-Host "Consultez DEPLOIEMENT_LOCAL.md pour plus de détails." -ForegroundColor Cyan
Write-Host "===============================================" -ForegroundColor Cyan
Read-Host "Appuyez sur Entrée pour continuer"