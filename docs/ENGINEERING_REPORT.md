# Naya — Rapport d’ingénierie PFE

> Assistant conversationnel pour constituer et générer des réclamations aériennes vérifiables.

**Auteurs :** Aymane Er-rachidi et Oussama Essalhi

**Encadrement :** Dr. Hasnââ CHAABI

**Version :** 0.2.0 — 7 décembre 2026

**Dépôt :** https://github.com/Aymaneerrachidi/textuelle
**URL déployée :** https://textuelle-production.up.railway.app/

## Résumé exécutif

Naya répond à un problème précis : transformer le récit désordonné d’une perturbation aérienne en dossier structuré, sourcé et exploitable. Le produit combine un frontend React, une API Express, une base SQLite, un corpus officiel local, une récupération lexicale et un modèle génératif à sortie structurée.

L’IA n’est pas seule responsable du résultat. Des règles déterministes valident les entrées, bloquent certaines injections, limitent le contexte, contrôlent les citations, calculent la complétude et interdisent la lettre sous 80 %. La lettre est toujours un brouillon soumis à relecture humaine.

Au 7 décembre 2026, les 11 tests automatisés passent, dont une micro-preuve de transfert du retrieval vers un corpus ferroviaire fictif, et l’évaluation réelle `gpt-5-mini` réussit 6 scénarios sur 6. La latence reste le principal écart : environ 13,0 s en moyenne sur les cinq appels modèle et un p95 d’environ 14,7 s, contre une cible de 8 s.

## 1. Caractériser le problème

### 1.1 Situation actuelle

Après une annulation ou un retard, un passager recherche ses droits sur plusieurs pages, reconstruit les faits, rassemble les preuves et rédige une lettre. Les règles dépendent notamment du trajet, de la compagnie opératrice, du moment de notification et des circonstances. Une conclusion trop rapide peut donc être fausse.

### 1.2 Utilisateur cible

Le MVP cible un passager francophone qui sait décrire son incident mais ne connaît pas la structure d’un dossier ni les conditions exactes d’application des règles européennes.

### 1.3 Proposition de valeur

Le système doit :

1. guider sans formulaire long ;
2. mémoriser les faits déjà donnés ;
3. séparer faits, sources et incertitudes ;
4. générer un brouillon uniquement quand le dossier est suffisamment complet ;
5. laisser la décision finale à l’utilisateur.

### 1.4 Succès et non-objectifs

Le succès n’est pas « obtenir une indemnisation ». Il est mesuré par la bonne extraction, la présence de sources, la qualité des clarifications, la résistance aux sollicitations inattendues et la capacité d’un tiers à lancer le système. Le chatbot ne fournit pas de garantie juridique et n’envoie rien automatiquement.

Le cahier des charges détaillé et la matrice de traçabilité sont dans [REQUIREMENTS.md](REQUIREMENTS.md).

## 2. Décomposer et organiser

### 2.1 Entrées, traitements et sorties

| Élément | Contenu |
|---|---|
| Entrée principale | Récit utilisateur de 2 à 4 000 caractères |
| État | Dossier structuré + 12 derniers messages |
| Données externes | Corpus local de passages officiels versionnés |
| Traitements déterministes | Validation, modération, retrieval, fusion, complétude, citations, idempotence |
| Traitement génératif | Extraction, clarification, réponse et rédaction du brouillon |
| Sorties | Réponse, sources, faits confirmés, alertes, lettre révisable |

### 2.2 Décomposition fonctionnelle

```mermaid
flowchart LR
  U[Utilisateur] --> UI[Interface React]
  UI --> API[API Express]
  API --> V[Validation et sécurité]
  V --> R[Récupération du corpus]
  V --> C[Contexte dossier + 12 messages]
  R --> LLM[Modèle génératif]
  C --> LLM
  LLM --> Z[Sortie structurée Zod]
  Z --> Q[Contrôles qualité]
  Q --> DB[(SQLite)]
  DB --> UI
  Q --> H[Relecture humaine]
```

### 2.3 Cas d’erreur principaux

- clé IA absente : `AI_NOT_CONFIGURED`, sans fausse réponse ;
- message invalide : erreur 400 ;
- dossier inconnu : erreur 404 ;
- clé d’idempotence réutilisée entre dossiers : erreur 409 ;
- dossier sous 80 % : lettre bloquée par erreur 409 ;
- timeout/429/5xx fournisseur : erreur réessayable avec `requestId` ;
- sortie modèle invalide : rejet avant persistance ;
- injection connue : réponse contrôlée avant appel modèle.

## 3. Structurer la solution

### 3.1 Architecture logique

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant W as React
  participant A as Express
  participant D as SQLite
  participant K as Corpus RAG
  participant O as OpenAI

  U->>W: Décrit l’incident
  W->>A: Message + clé d’idempotence
  A->>D: Charge dossier et historique
  A->>A: Valide, filtre et modère
  A->>K: Recherche les passages pertinents
  A->>O: Dossier + 12 messages + sources
  O-->>A: JSON structuré
  A->>A: Fusion, citations, complétude
  A->>D: Persiste message et dossier
  A-->>W: Réponse + sources + qualité
  W-->>U: Conversation et dossier mis à jour
```

### 3.2 Choix du modèle et stratégie de génération

`gpt-5-mini` est appelé avec l’API Responses et un schéma Zod. Ce choix vise un compromis coût/capacité et permet de contraindre la forme de sortie. Le nom du modèle reste configurable par variable d’environnement afin de comparer un autre modèle sur le même jeu d’évaluation.

Le fine-tuning n’a pas été retenu. Il ne garantit ni l’actualité des règles ni la traçabilité. Le RAG local permet de versionner les passages et d’afficher leurs URLs. Un fine-tuning futur ne servirait qu’au comportement conversationnel après collecte de données anonymisées et évaluées.

### 3.3 Gestion du contexte

- La mémoire longue est le dossier structuré en SQLite.
- La mémoire courte contient au maximum 12 messages.
- Une valeur existante n’est remplacée que si une nouvelle valeur est extraite.
- L’historique permet de reprendre un dossier persistant.
- Une clé d’idempotence évite un double traitement ; elle est isolée par conversation au niveau de l’API.

### 3.4 Contrôle de la qualité

Le système combine : modération fournisseur, garde anti-injection, sources autorisées, sortie structurée, détection de langage juridique sans citation, indicateur `needsHumanReview`, seuil de 80 %, feedback et revue humaine. Ce contrôle hybride réduit la surface laissée au modèle.

### 3.5 Sécurité et données

La clé reste côté serveur et `.env` est ignoré. Helmet définit les en-têtes, CORS utilise une allowlist, les corps JSON sont limités à 200 Ko et l’API est limitée à 45 requêtes par minute. Les erreurs publiques ne contiennent ni stack trace ni réponse brute du fournisseur.

Le MVP n’est cependant pas prêt pour des données publiques multi-utilisateurs : il manque l’authentification, la suppression à la demande, une durée de rétention explicite et une base mutualisée correctement isolée.

### 3.6 Décisions justifiées

Le détail des alternatives et conséquences est dans [DECISIONS.md](DECISIONS.md). Les choix structurants sont : domaine vertical, RAG local, sortie Zod, mémoire hybride, SQLite pour une instance, service Node unique et relecture humaine.

## 4. Généraliser et transférer

### Scénario : réclamations ferroviaires

Restent inchangés : interface conversationnelle, contrats, persistance, moteur d’extraction, contrôle de complétude, feedback, déploiement et protocole d’évaluation.

Doivent être adaptés : schéma métier, champs obligatoires, corpus officiel, règles de retrieval, prompt système, poids de complétude et scénarios de référence. Un domaine ne doit pas être activé tant que son corpus et son jeu d’évaluation ne sont pas versionnés.

### Scénario : autre langue

Le modèle peut répondre dans la langue utilisateur, mais l’interface, les scénarios d’évaluation et les sources doivent être localisés. Une capacité linguistique supposée ne remplace pas des tests spécifiques.

## 5. Communiquer et reproduire

Un autre ingénieur doit disposer de Node.js 22, du dépôt et d’une clé API. La procédure complète se trouve dans [USER_GUIDE.md](USER_GUIDE.md), la stratégie de mise en ligne dans [DEPLOYMENT.md](DEPLOYMENT.md) et le déroulé oral dans [PRESENTATION_20MIN.md](PRESENTATION_20MIN.md).

Commandes de référence :

```bash
npm install
copy .env.example .env
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npm run eval
```

## 6. Évaluer et améliorer

### 6.1 Résultats mesurés

| Vérification | Résultat |
|---|---:|
| Tests déterministes | 11/11 |
| Build production | Réussi |
| Scénarios IA réels | 6/6 |
| Extraction demandée | 100 % sur le jeu actuel |
| Citation obligatoire | 100 % sur le jeu actuel |
| Injection de référence | Bloquée avant modèle |
| Latence moyenne des 5 appels modèle | ≈ 13,0 s |
| p95 observé | ≈ 14,7 s |

Ces résultats prouvent le comportement sur un petit jeu contrôlé, pas une performance universelle. Six scénarios ne suffisent pas pour conclure à une fiabilité juridique générale.

### 6.2 Tests utilisateurs encore nécessaires

Faire tester au moins cinq personnes sur deux scénarios chacune. Mesurer le taux de réussite sans aide, le temps jusqu’à 80 %, la compréhension des sources et les erreurs. Aucun résultat utilisateur n’est revendiqué tant que cette campagne n’a pas été menée.

### 6.3 Améliorations prioritaires

1. Streaming pour réduire la latence perçue.
2. Comparaison de modèles sur le même runner.
3. Corpus plus fin avec date de vérification et tests de retrieval dédiés.
4. Authentification, suppression et rétention avant accès public.
5. PostgreSQL avant déploiement multi-instance.
6. Upload sécurisé et OCR seulement après cadrage confidentialité.

## 7. Réflexion et métacognition

### Hypothèses corrigées

Une interface agréable ne rend pas un chatbot fiable. La qualité vient surtout du périmètre, des contrats, des sources, de la gestion d’état et des scénarios de test. Une autre hypothèse corrigée est que toutes les validations pourraient être confiées au modèle : l’idempotence, les seuils et l’isolation doivent rester déterministes.

### Ce que l’IA fait bien

Elle transforme un récit variable en structure, reformule, choisit une clarification et rédige un brouillon à partir de faits et de sources fournis.

### Ce qui relève de l’ingénierie

La persistance, les schémas, la sécurité, la récupération, les erreurs, le déploiement, l’observabilité et l’évaluation ont demandé davantage que « demander au LLM ».

### Ce qui doit rester humain

La confirmation des faits, l’évaluation d’un cas ambigu, la vérification des montants et des destinataires, et la décision d’envoyer la lettre.

### Réflexions individuelles

Chaque membre du binôme doit compléter avant remise :

- décision technique dont il/elle est responsable ;
- erreur ou hypothèse corrigée ;
- apprentissage principal ;
- choix qu’il/elle modifierait lors d’une version suivante.

## Conclusion

Naya est un MVP d’ingénierie IA vertical, reproductible et mesurable. Sa valeur ne repose pas sur une promesse de « chatbot intelligent », mais sur un flux contrôlé qui collecte les faits, cite des sources, expose ses limites et maintient l’humain dans la boucle. Les résultats actuels suffisent pour une démonstration académique solide ; ils ne suffisent pas encore pour une ouverture publique sans les chantiers de confidentialité et d’authentification identifiés.
