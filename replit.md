# Système de Gestion de Librairie

## Vue d'ensemble
Application complète de gestion de stock pour librairie développée avec React + Express + PostgreSQL. L'application offre une gestion intelligente des livres, facturation automatisée, et import/export Excel avec détection de doublons.

## Architecture du Projet
- **Frontend**: React 18 avec TypeScript, TailwindCSS, Shadcn/ui
- **Backend**: Node.js/Express avec TypeScript
- **Base de données**: PostgreSQL avec Drizzle ORM
- **Import/Export**: Support Excel avec détection intelligente de doublons
- **PDF**: Génération automatique de factures et proformas

## Fonctionnalités Principales

### Gestion des Livres
- CRUD complet des livres (titre, auteur, ISBN, éditeur, etc.)
- Support livres locaux et d'importation
- Gestion du stock avec seuils d'alerte
- Recherche et filtrage avancés

### Import/Export Excel
- Import intelligent avec détection automatique des colonnes
- Système de reprise d'importation en cas d'interruption
- Détection et gestion des doublons
- Protection contre la perte de données lors d'interruptions

### Facturation
- Création de proformas et factures
- Sélection de livres avec quantités personnalisées
- Calcul automatique des totaux et taxes
- Export PDF professionnel

### Statistiques
- Vue d'ensemble du stock total
- Alertes stock faible/rupture
- Valeur totale du stock

## Changements Récents

### 24 Juin 2025
- **Correction majeure du système d'importation Excel**:
  - Résolution du bug de reprise d'importation (recommençait depuis le début)
  - Amélioration de la sauvegarde d'état avec versioning
  - Protection contre les doublons lors de la reprise
  - Interface utilisateur améliorée avec alertes visuelles
  - Vérification des livres existants avant ajout

### Déploiement Local
- **Package complet de déploiement créé**:
  - Scripts d'installation automatique (install.bat, install.ps1)
  - Scripts de démarrage (start.bat, production.bat)
  - Vérification système (verifier-systeme.bat)
  - Configuration exemple (config-exemple.env)
  - Documentation complète (DEPLOIEMENT_LOCAL.md)

## Configuration de Déploiement

### Prérequis
- Node.js 18+
- PostgreSQL
- npm/yarn

### Variables d'Environnement
```env
DATABASE_URL=postgresql://utilisateur:motdepasse@localhost:5432/librairie_db
NODE_ENV=development|production
PORT=5000
```

### Scripts Disponibles
- `npm run dev` - Mode développement
- `npm run build` - Construction production
- `npm start` - Démarrage production
- `npm run db:push` - Synchronisation base de données

## Préférences Utilisateur

### Style de Communication
- Communication en français
- Ton professionnel et direct
- Explications techniques détaillées quand nécessaire

### Priorités Fonctionnelles
1. Fiabilité de l'importation Excel (critique)
2. Performance et éviter les doublons
3. Interface utilisateur intuitive
4. Facilité de déploiement local

### Préférences Techniques
- Utilisation de TypeScript strict
- Gestion d'erreurs robuste
- Logging détaillé pour le débogage
- Scripts d'automatisation pour le déploiement

## Notes Techniques

### Import Excel
- Format requis: N° | ISBN | Nom du livre | Auteur | Maison d'édition | Année | Nombre d'exemplaires | Prix | Spécialité/التخصص | Type
- Sauvegarde automatique de progression dans localStorage
- Reprise intelligente en cas d'interruption
- Version 2.0 du système de sauvegarde d'état

### Base de Données
- Schéma Drizzle avec relations
- Support des migrations automatiques
- Backup système intégré

### Sécurité
- Validation des données avec Zod
- Protection CSRF
- Gestion de sessions

## État Actuel
L'application est entièrement fonctionnelle avec le système d'import Excel corrigé. Package de déploiement local créé et prêt pour installation sur PC Windows.