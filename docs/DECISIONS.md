# Registre des décisions d’architecture

Ce registre rend les choix contestables et évite de les présenter comme des préférences arbitraires.

| ID | Décision | Alternatives comparées | Justification | Conséquence assumée |
|---|---|---|---|---|
| ADR-001 | Limiter le MVP aux réclamations aériennes | Chatbot généraliste, multi-secteur | Un domaine vertical permet un corpus contrôlé et des critères mesurables | Couverture fonctionnelle volontairement réduite |
| ADR-002 | Utiliser un RAG local versionné | Prompt seul, recherche Web temps réel, fine-tuning | Sources traçables, mise à jour sans entraînement, tests reproductibles | Corpus à maintenir manuellement |
| ADR-003 | Utiliser une sortie structurée Zod | Texte libre puis regex | Les champs, types et limites sont validés avant persistance | Le schéma doit évoluer avec le métier |
| ADR-004 | Séparer dossier et historique | Envoyer toute la conversation, résumé libre | Le dossier porte la mémoire longue ; 12 messages limitent coût et dérive | Les nuances très anciennes peuvent être perdues |
| ADR-005 | SQLite en WAL pour le MVP | Fichiers JSON, PostgreSQL | Transactions, requêtes et zéro service externe pour une instance | Pas adapté à plusieurs instances concurrentes |
| ADR-006 | React + Express dans un service Node | Deux déploiements, framework full-stack | Un domaine, moins de CORS et une procédure simple sans Docker | Frontend et API sont livrés ensemble |
| ADR-007 | OpenAI derrière une interface provider | Appel direct depuis React, modèle local | Secret côté serveur, timeout/retry centralisés, provider testable | Dépendance fournisseur et latence réseau |
| ADR-008 | Relecture humaine obligatoire | Envoi automatique | Le système manipule des faits sensibles et du droit conditionnel | Une étape manuelle reste nécessaire |
| ADR-009 | Contrôle hybride IA + règles | Tout confier au LLM | Idempotence, seuil de 80 %, injection et citations sont déterministes | Davantage de code métier à maintenir |
| ADR-010 | Ne pas utiliser Docker | Conteneur Docker | Le besoin de cours et Render Node ne l’exigent pas ; moins d’outillage | Reproductibilité liée à Node 22 et au lockfile |

## Décisions différées

- **Authentification :** nécessaire avant ouverture publique ; le choix dépendra du contexte de déploiement.
- **PostgreSQL :** migration requise avant plusieurs instances.
- **OCR/document upload :** à cadrer avec antivirus, limites de taille et politique de conservation.
- **Streaming :** candidat principal pour améliorer la latence perçue, sans masquer la latence mesurée.
