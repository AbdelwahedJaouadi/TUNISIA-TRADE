# TUNISIA TRADE — prototype initial

Application React + Vite pour la gestion des produits, fournisseurs et bons de commande.

## Démarrage
1. Installer Node.js 20+
2. `npm install`
3. `npm run dev`

## Build
`npm run build`

## Fonctionnalités du prototype
- Tableau de bord
- Catalogue de produits avec ajout/modification et export CSV
- Répertoire fournisseurs
- Association produit/fournisseur et prix CAD
- Création de bon de commande avec TPS/TVQ configurables
- Impression du bon de commande (choisir « Enregistrer au format PDF » dans la boîte d'impression)
- Paramètres d'identité de l'entreprise et logo
- Persistance locale via localStorage

## Limites importantes
Ce livrable est un prototype frontend local. Les données sont stockées dans le navigateur courant et ne sont pas synchronisées entre appareils. Il n'inclut pas encore d'API, de base MongoDB, d'authentification multi-utilisateur, de stockage serveur des logos/PDF ni d'envoi d'e-mails. Les taux fiscaux et produits de démonstration doivent être vérifiés avant toute utilisation commerciale.
