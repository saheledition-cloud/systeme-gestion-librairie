# Guide de Déploiement Local - Système de Gestion de Librairie

## Prérequis

### 1. Installation de Node.js
- Téléchargez et installez Node.js version 18 ou plus récente depuis [nodejs.org](https://nodejs.org/)
- Vérifiez l'installation en ouvrant un terminal et tapant :
  ```bash
  node --version
  npm --version
  ```

### 2. Installation de PostgreSQL
- **Windows** : Téléchargez depuis [postgresql.org](https://www.postgresql.org/download/windows/)
- **Configurer un utilisateur et mot de passe** lors de l'installation
- **Créer une base de données** nommée `librairie_db`

### 3. Installation de Git (optionnel)
- Téléchargez depuis [git-scm.com](https://git-scm.com/download/win)

## Étapes d'Installation

### 1. Télécharger le Code
```bash
# Si vous avez Git
git clone [URL_DU_PROJET]
cd [NOM_DU_DOSSIER]

# OU téléchargez le ZIP et extrayez-le
```

### 2. Installer les Dépendances
Ouvrez un terminal dans le dossier du projet et exécutez :
```bash
npm install
```

### 3. Configuration de la Base de Données

#### Créer le fichier .env
Créez un fichier `.env` à la racine du projet avec ce contenu :
```env
# Configuration de la base de données PostgreSQL
DATABASE_URL=postgresql://[VOTRE_UTILISATEUR]:[VOTRE_MOT_DE_PASSE]@localhost:5432/librairie_db

# Remplacez par vos vraies valeurs :
# DATABASE_URL=postgresql://postgres:monmotdepasse@localhost:5432/librairie_db

# Variables d'environnement optionnelles
NODE_ENV=development
PORT=5000
```

#### Initialiser la Base de Données
```bash
# Créer les tables
npm run db:push
```

### 4. Démarrer l'Application

#### Mode Développement (recommandé pour tester)
```bash
npm run dev
```
L'application sera accessible sur : http://localhost:5000

#### Mode Production
```bash
# Construire l'application
npm run build

# Démarrer en production
npm start
```

## Structure du Projet

```
projet/
├── client/           # Interface utilisateur (React)
├── server/           # Serveur backend (Express)
├── shared/           # Code partagé (schémas de base de données)
├── package.json      # Dépendances du projet
├── .env             # Configuration (à créer)
└── DEPLOIEMENT_LOCAL.md # Ce guide
```

## Fonctionnalités Disponibles

### 1. Gestion des Livres
- Ajouter, modifier, supprimer des livres
- Import/Export Excel intelligent avec détection de doublons
- Gestion du stock (quantité, seuils d'alerte)
- Support des livres locaux et d'importation

### 2. Facturation
- Création de proformas et factures
- Export PDF automatique
- Gestion des clients
- Calcul automatique des totaux et taxes

### 3. Statistiques
- Vue d'ensemble du stock
- Livres en rupture ou stock faible
- Valeur totale du stock

## Configuration Avancée

### Base de Données Externe
Si vous voulez utiliser une base de données externe (comme Neon ou Supabase) :
```env
DATABASE_URL=postgresql://utilisateur:motdepasse@host:port/database
```

### Port Personnalisé
Pour changer le port de l'application :
```env
PORT=3000
```

## Résolution des Problèmes Courants

### Erreur de Connexion Base de Données
1. Vérifiez que PostgreSQL est démarré
2. Vérifiez les identifiants dans le fichier `.env`
3. Assurez-vous que la base de données `librairie_db` existe

### Port Déjà Utilisé
Si le port 5000 est occupé :
1. Changez la variable `PORT` dans `.env`
2. Ou arrêtez le processus qui utilise le port

### Problèmes d'Installation
```bash
# Nettoyer le cache npm
npm cache clean --force

# Supprimer node_modules et réinstaller
rm -rf node_modules
npm install
```

## Maintenance

### Sauvegarde des Données
Les données sont stockées dans PostgreSQL. Pour sauvegarder :
```bash
pg_dump librairie_db > sauvegarde.sql
```

### Mise à Jour
Pour mettre à jour l'application :
```bash
git pull origin main  # Si vous utilisez Git
npm install           # Installer nouvelles dépendances
npm run db:push       # Mettre à jour la base de données
```

## Support

Pour tout problème :
1. Vérifiez les logs dans le terminal
2. Consultez la console du navigateur (F12)
3. Vérifiez que tous les prérequis sont installés

---

**Note** : Cette application est conçue pour fonctionner en local sur votre réseau. Pour un accès externe, des configurations de sécurité supplémentaires seraient nécessaires.