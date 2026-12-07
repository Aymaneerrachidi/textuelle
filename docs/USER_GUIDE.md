# Guide d’installation, d’utilisation et de test

## 1. Prérequis

- Node.js 22 et npm.
- Une clé API OpenAI active.
- Windows, macOS ou Linux ; aucun Docker requis.

## 2. Installation

```bash
npm install
copy .env.example .env
```

Sous macOS/Linux, utiliser `cp .env.example .env`.

Configurer `.env` :

```env
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-5-mini
PORT=8787
APP_ORIGIN=http://localhost:5173
DATABASE_PATH=./data/naya.db
```

Ne jamais placer la clé dans `src/`, Git ou une capture.

## 3. Lancement local

```bash
npm run dev
```

Ouvrir `http://localhost:5173`. Le statut en haut à droite doit indiquer **IA connectée**.

## 4. Parcours utilisateur

1. Cliquer sur **Nouvelle réclamation**.
2. Décrire l’incident avec les informations connues.
3. Répondre à la question suivante plutôt que tout recommencer.
4. Vérifier les faits dans le panneau **Dossier**.
5. Ouvrir les sources sous les réponses importantes.
6. Ajouter les éléments manquants jusqu’à 80 %.
7. Générer la lettre, relire puis copier le brouillon.
8. Utiliser **Dossiers récents** pour reprendre une conversation.

## 5. Scénario de démonstration

Message 1 :

> Mon vol Royal Air Maroc AT764 de Casablanca vers Paris a été annulé le 5 décembre 2026. La compagnie ne m’a proposé aucune solution.

Message 2 :

> J’ai payé 145 EUR pour une nuit d’hôtel et j’ai la facture. Je demande le remboursement de ces frais et du billet.

Vérifier : extraction du vol et du trajet, présence de sources, augmentation de la complétude, absence de promesse d’indemnisation et génération bloquée tant que le seuil n’est pas atteint.

## 6. Vérification ingénierie

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run eval
```

`npm run eval` effectue des appels payants réels et nécessite la clé. Les autres commandes n’appellent pas le fournisseur.

## 7. Erreurs courantes

| Symptôme | Cause probable | Correction |
|---|---|---|
| IA non configurée | Clé absente ou `.env` non chargé | Vérifier `OPENAI_API_KEY`, relancer le serveur |
| API indisponible | Port occupé ou serveur arrêté | Vérifier le terminal et `http://localhost:8787/api/health` |
| Requête trop longue | Plus de 4 000 caractères | Résumer puis envoyer en plusieurs messages |
| Lettre désactivée | Complétude sous 80 % | Répondre aux faits manquants |
| Erreur temporaire | Timeout, quota ou 5xx fournisseur | Utiliser **Réessayer** et conserver le `requestId` |
| Dossier ancien absent | Base différente ou effacée | Vérifier `DATABASE_PATH` et le disque persistant |

## 8. Règles d’usage responsable

- Ne saisir que les données nécessaires.
- Ne pas envoyer de numéro de carte, mot de passe ou donnée médicale.
- Vérifier les faits et les sources avant toute démarche.
- Ne pas présenter le brouillon comme un avis juridique.
- Ne pas ouvrir publiquement cette version sans authentification et politique de rétention.
