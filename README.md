# Naya

**Votre dossier, clairement.**

Naya est un assistant intelligent spécialisé dans la constitution de réclamations aériennes. Il transforme un récit libre en dossier structuré, récupère des passages de sources officielles, produit des réponses citées et génère une lettre uniquement lorsque les informations essentielles sont présentes.

Projet réalisé par **Aymane Er-rachidi** et **Oussama Essalhi**.
Dépôt : [github.com/Aymaneerrachidi/textuelle](https://github.com/Aymaneerrachidi/textuelle)

![Interface Naya](docs/assets/naya-preview.png)

## Ce qui est réellement implémenté

- Modèle OpenAI appelé uniquement depuis le backend.
- RAG local sur un corpus officiel versionné.
- Extraction JSON contrainte par Zod.
- Contexte : dossier persistant + 12 derniers messages.
- Base SQLite pour conversations, messages, états et feedbacks.
- Historique de dossiers persistants et reprise d’une conversation.
- Modération, contrôle des citations et revue humaine.
- Envois idempotents, limitation de débit et erreurs normalisées.
- Génération d’une lettre à partir de 80 % de complétude.
- Interface React responsive avec sources, retry et statut du modèle.
- Tests de contrats et d’intégration API.
- Jeu d’évaluation reproductible.
- Instructions de déploiement pour un service Node.js standard.

## Installation

Prérequis : Node.js 22.

```bash
npm install
copy .env.example .env
```

Ouvrir `.env`, puis ajouter la clé :

```env
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-5-mini
```

Ne jamais placer la clé dans le frontend, Git ou une capture d’écran.

## Lancer

```bash
npm run dev
```

- Frontend : `http://localhost:5173`
- API : `http://localhost:8787`
- Santé : `http://localhost:8787/api/health`

Sans clé, la plateforme démarre mais les routes IA retournent explicitement `AI_NOT_CONFIGURED` : aucune réponse factice n’est utilisée.

## Vérifier

```bash
npm test
npm run build
npm run eval
```

`npm run eval` effectue de vrais appels au modèle et nécessite la clé API.

Pour exécuter le quality gate déterministe complet utilisé en CI :

```bash
npm run check
```

## Structure

```text
src/                       Interface React et client API validé
shared/contracts.js        Contrats Zod partagés
server/app.js              Routes, sécurité et erreurs
server/ai/                 Génération structurée et garde-fous
server/knowledge/          Corpus RAG officiel versionné
server/evaluation/         Cas d’évaluation
tests/                     Tests de contrats et API
docs/                      Architecture, évaluation, déploiement
```

## Documentation PFE

- [Rapport d’ingénierie](docs/ENGINEERING_REPORT.md)
- [Rapport PFE complet en LaTeX](docs/rapport-pfe/main.tex)
- [Cahier des charges et traçabilité](docs/REQUIREMENTS.md)
- [Architecture et décisions](docs/ARCHITECTURE.md)
- [Registre des décisions](docs/DECISIONS.md)
- [Protocole d’évaluation](docs/EVALUATION.md)
- [Stratégie de déploiement](docs/DEPLOYMENT.md)
- [Guide utilisateur et reproductibilité](docs/USER_GUIDE.md)
- [Protocole de test utilisateur](docs/USER_TEST_PROTOCOL.md)
- [Soutenance de 20 minutes](docs/PRESENTATION_20MIN.md)

## Limites avant une mise en production publique

L’authentification, la gestion réelle de fichiers, l’anonymisation automatique et une base PostgreSQL multi-instance restent à ajouter. Le corpus initial couvre les perturbations aériennes et doit être complété par domaine avant d’accepter d’autres types de réclamations.
