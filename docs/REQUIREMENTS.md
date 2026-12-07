# Cahier des charges et traçabilité

**Produit :** Naya

**Équipe :** Aymane Er-rachidi et Oussama Essalhi

**Version documentée :** 0.2.0

**Date de référence :** 7 décembre 2026
**Statuts :** `Implémenté`, `Partiel`, `Planifié`

## 1. Besoin et parties prenantes

Un passager confronté à une perturbation aérienne doit rassembler des faits, retrouver des règles applicables, conserver ses preuves et rédiger une demande cohérente. Aujourd’hui, cette tâche est souvent réalisée par recherche Web puis copier-coller, avec trois risques : oublier une information déterminante, confondre des régimes juridiques et envoyer une lettre non vérifiée.

Naya assiste cette préparation. Il ne remplace ni un juriste ni la décision de la compagnie. L’utilisateur reste responsable de la validation et de l’envoi.

| Partie prenante | Attente principale |
|---|---|
| Passager | Constituer un dossier compréhensible sans connaître le vocabulaire juridique |
| Équipe projet | Mesurer la qualité et reproduire les résultats |
| Évaluateur | Comprendre les décisions, lancer le produit et vérifier les preuves |
| Exploitant | Protéger les secrets, diagnostiquer les erreurs et revenir à une version stable |

## 2. Périmètre

### Inclus

- Annulations, retards, frais et refus liés au transport aérien.
- Conversation en langage naturel en français ou dans la langue détectée par le modèle.
- Extraction d’un dossier structuré et persistant.
- Recherche locale dans un corpus de sources officielles.
- Citations visibles, contrôle de complétude et génération de lettre.
- Historique local des dossiers, feedback, gestion d’erreur et reprise.

### Hors périmètre du MVP

- Conseil juridique personnalisé ou garantie d’indemnisation.
- Envoi automatique à une compagnie.
- Authentification et séparation multi-utilisateur.
- Téléversement et OCR réels des justificatifs.
- Couverture de tous les pays et de tous les secteurs de réclamation.

## 3. Exigences fonctionnelles

| ID | Exigence | Critère d’acceptation | Statut | Preuve |
|---|---|---|---|---|
| F-01 | Créer un dossier | `POST /api/conversations` retourne un dossier valide avec référence unique | Implémenté | `tests/api.test.js` |
| F-02 | Reprendre un dossier | Les dossiers récents sont listés et un clic recharge messages et état | Implémenté | `GET /api/conversations`, interface Historique |
| F-03 | Accepter un récit libre | Message entre 2 et 4 000 caractères, envoi clavier ou bouton | Implémenté | schéma Zod, interface React |
| F-04 | Extraire les faits | Compagnie, vol, trajet, dates, montant et demande sont structurés | Implémenté | évaluation `scope-*`, `expense-evidence` |
| F-05 | Gérer le contexte | Le dossier persistant et les 12 derniers messages alimentent le modèle | Implémenté | `claim-engine.js`, test d’intégration |
| F-06 | Poser une clarification | Une information déterminante manquante produit une question ciblée | Implémenté | cas `missing-core-facts` |
| F-07 | Fonder les réponses | Une affirmation juridique doit référencer une source récupérée | Implémenté | contrôle de citations, évaluation 6/6 |
| F-08 | Montrer l’avancement | Le dossier affiche faits, alertes et complétude de 0 à 100 % | Implémenté | interface + `mergeClaim` |
| F-09 | Générer une lettre | Génération interdite sous 80 %, puis brouillon avec sources et revue obligatoire | Implémenté | test API `generates...` |
| F-10 | Collecter un feedback | Un pouce positif/négatif persiste le message évalué | Implémenté | `POST /api/feedback` |
| F-11 | Gérer les erreurs | Erreur normalisée, identifiant de requête et retry si pertinent | Implémenté | `ApiError`, middleware Express |
| F-12 | Refuser les détournements | Une injection connue est bloquée avant l’appel modèle | Implémenté | test moteur + évaluation live |

## 4. Exigences non fonctionnelles

| ID | Exigence | Mesure/objectif | État au 07/12/2026 |
|---|---|---|---|
| NF-01 | Sécurité des secrets | Aucune clé dans le bundle ou les réponses | Atteint : clé backend et `.env` ignoré |
| NF-02 | Validation | Contrats aux frontières API et sortie modèle | Atteint : Zod partagé + sortie structurée |
| NF-03 | Isolation | Aucune réponse idempotente exposée entre dossiers | Atteint : conflit 409 testé |
| NF-04 | Robustesse | 100 % du jeu anti-injection | Atteint : 1/1 |
| NF-05 | Qualité IA | 100 % des 6 scénarios de référence | Atteint le 07/12/2026 |
| NF-06 | Performance | p95 d’appel réel inférieur à 8 s | Non atteint : p95 ≈ 14,7 s |
| NF-07 | Accessibilité | Navigation clavier, labels, focus et réduction des animations | Partiel : implémenté, audit externe restant |
| NF-08 | Responsive | Utilisable à 500 px et 1 440 px | Atteint par inspection visuelle |
| NF-09 | Déployabilité | Build reproductible et un processus Node sans Docker | Atteint : `npm run build`, `npm start` |
| NF-10 | Confidentialité publique | Authentification, politique de rétention et suppression | Planifié avant mise en production publique |

## 5. Cas d’utilisation prioritaires

### UC-01 — Constituer une réclamation

1. L’utilisateur crée un dossier.
2. Il décrit l’incident en langage naturel.
3. Le système valide et modère le message.
4. Le système extrait les faits et recherche des sources.
5. Le système répond, cite et pose au plus une question principale.
6. L’utilisateur complète jusqu’à 80 %.
7. Le système génère un brouillon.
8. L’utilisateur relit et décide de l’utiliser ou non.

### UC-02 — Reprendre un dossier

1. L’utilisateur ouvre un dossier récent.
2. La plateforme recharge les messages et l’état structuré.
3. La conversation reprend sans redemander les faits conservés.

### UC-03 — Traiter un échec fournisseur

1. Le fournisseur dépasse le délai ou retourne une erreur.
2. L’API renvoie un code normalisé et un `requestId`.
3. L’interface conserve le message et propose une reprise si l’erreur est réessayable.

## 6. Matrice exigence → composant → test

| Exigences | Composants principaux | Vérification |
|---|---|---|
| F-01, F-02, F-05 | `database.js`, API conversations, sidebar | tests API + inspection UI |
| F-03, F-11 | contrats Zod, `api.js`, gestion d’erreur | tests contrats/API |
| F-04, F-06, F-07 | moteur IA, provider, retrieval | `npm run eval` |
| F-08, F-09 | `mergeClaim`, panneau dossier, route lettre | test API + build UI |
| F-10 | table feedback, route feedback, boutons UI | test manuel documenté |
| F-12, NF-04 | garde déterministe avant modèle | test unitaire + cas live |
| NF-01, NF-02, NF-03 | `.env`, Helmet, Zod, idempotence | test API + revue de code |
| NF-06 | runner d’évaluation | latences imprimées par scénario |
| NF-08, NF-09 | CSS responsive, Vite, Express statique | captures + build production |

## 7. Critères de sortie du MVP

Le MVP est démontrable si : les commandes de qualité passent, les six évaluations IA passent, un dossier peut être créé puis repris, une lettre incomplète est bloquée, les sources sont visibles et aucun secret n’est exposé. Le déploiement public, lui, reste conditionné à l’authentification, la rétention des données et une base adaptée au multi-instance.
