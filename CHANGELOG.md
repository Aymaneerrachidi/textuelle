# Changelog

Les changements significatifs de Naya sont consignés ici.

## 0.2.0 — 2026-12-07

### Ajouté

- Nouvelle identité produit : Naya — « Votre dossier, clairement. »
- Historique persistant et reprise des dossiers depuis l’interface.
- Endpoint de synthèse `GET /api/conversations`.
- Cahier des charges, matrice de traçabilité, rapport PFE, guide utilisateur et soutenance.
- Quality gate `npm run check` et workflow CI Node.js 22.
- Test d’isolation des réponses idempotentes entre conversations.

### Modifié

- Vérification de l’existence du dossier avant lecture du cache idempotent.
- Résultats d’évaluation actualisés : 6/6 scénarios live et 10/10 tests.

### Limites connues

- Latence p95 d’environ 14,7 s, supérieure à la cible de 8 s.
- Authentification et politique de rétention requises avant ouverture publique.

## 0.1.0 — 2026-11-16

- Première version du chatbot vertical, RAG local, persistance SQLite, génération de lettre, garde-fous et interface responsive.
