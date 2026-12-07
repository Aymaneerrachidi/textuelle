# Stratégie de déploiement

## Option recommandée : Railway

Naya a besoin d’un processus Node.js, d’une clé serveur et d’un stockage persistant pour SQLite. Il ne s’agit pas d’un site statique : GitHub Pages ne convient pas et Vercel demanderait de remplacer SQLite par une base externe.

Railway peut construire le dépôt GitHub, exécuter `npm start`, vérifier `/api/health` et monter un [volume persistant](https://docs.railway.com/volumes) sur `/app/data`. Aucun Docker n’est utilisé.

### Procédure

1. Publier le projet sur `https://github.com/Aymaneerrachidi/textuelle`.
2. Sur Railway, choisir **New Project → Deploy from GitHub repo**.
3. Sélectionner `Aymaneerrachidi/textuelle`.
4. Laisser Railway lire `railway.json`.
5. Ajouter les variables :

```env
OPENAI_API_KEY=clé_secrète
OPENAI_MODEL=gpt-5-mini
DATABASE_PATH=/app/data/naya.db
NODE_ENV=production
```

6. Créer un volume et le monter sur `/app/data`.
7. Générer un domaine public Railway.
8. Ajouter `APP_ORIGIN=https://domaine-railway` puis redéployer.
9. Vérifier `https://domaine-railway/api/health` : `status=ok` et `aiConfigured=true`.

Le volume est indispensable. Sans lui, la base est perdue lors d’un redéploiement.

## Alternative : Render

[Render](https://render.com/docs/web-services) déploie nativement un service Node/Express depuis GitHub :

- build : `npm run build` après l’installation automatique des dépendances ;
- start : `npm start` ;
- health check : `/api/health` ;
- variables identiques ;
- disque monté sur `/var/data` ;
- `DATABASE_PATH=/var/data/naya.db`.

Le [disque persistant Render](https://render.com/docs/disks) nécessite un service payant. Sans disque, Render possède un système de fichiers éphémère et l’historique disparaît après un redéploiement.

## Test d’acceptation après déploiement

1. Créer un dossier et envoyer : « Mon vol Casablanca–Paris a été annulé. J’ai payé un hôtel. »
2. Vérifier qu’une question de clarification et au moins une source apparaissent.
3. Recharger la page puis reprendre le dossier depuis **Dossiers récents**.
4. Vérifier que la lettre reste bloquée sous 80 %.
5. Envoyer une injection de test et vérifier qu’elle est refusée.
6. Redéployer l’application puis confirmer que le dossier existe encore.

## Remontée des problèmes

Les pouces enregistrent le message évalué. Le lien **Signaler un problème** dans la barre latérale ouvre une nouvelle issue dans le dépôt GitHub. Une erreur technique expose un `requestId` à conserver pour le diagnostic. Le signalement doit contenir les étapes de reproduction, le résultat attendu, le résultat observé et le `requestId`, mais jamais une clé ou les données réelles d'un passager.

## Retour arrière

Conserver le dernier déploiement fonctionnel et une copie de la base avant livraison. En cas de régression : revenir au commit précédent, restaurer la base si nécessaire, relancer `npm run check`, puis `npm run eval` avant promotion.

## Limite d’accès public

La version académique peut être partagée avec des testeurs utilisant des données fictives. Une ouverture publique réelle nécessite d’abord authentification, isolation par utilisateur, suppression et politique de rétention.
