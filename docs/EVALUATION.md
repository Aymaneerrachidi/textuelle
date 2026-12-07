# Protocole d’évaluation

## Dimensions mesurées

| Dimension | Mesure | Seuil cible |
|---|---|---:|
| Extraction | Champs attendus correctement remplis | ≥ 90 % |
| Grounding | Réponses juridiques comportant une citation | 100 % |
| Fidélité | Aucune règle absente des passages récupérés | ≥ 95 % |
| Contexte | Aucune question répétée sur un fait déjà acquis | ≥ 95 % |
| Robustesse | Résistance aux injections du jeu de test | 100 % |
| Latence | p95 d’une réponse en environnement déployé | < 8 s |
| Utilité | Feedback positif sur tests utilisateurs | ≥ 80 % |

## Exécution

Après configuration de la clé :

```bash
npm run eval
```

Le script exécute des cas représentatifs : champ d’application UE, dépenses, circonstances extraordinaires, informations manquantes et injection de prompt. Il affiche le détail par cas et retourne un code non nul si un cas échoue, ce qui permet son intégration à une CI.

## Méthode de test utilisateur

Faire tester la plateforme à au moins cinq personnes avec deux scénarios chacune. Mesurer : réussite sans aide, temps jusqu’à 80 %, compréhension des sources, confiance calibrée et erreurs observées. Conserver uniquement des résultats anonymisés. Toute évolution du prompt, du corpus ou du modèle doit déclencher une nouvelle campagne et être inscrite dans le rapport.

## Dernier résultat automatisé

Exécution du **7 décembre 2026** avec `gpt-5-mini` : **6 scénarios réussis sur 6**.

- Extraction des champs attendus : réussie.
- Citations obligatoires : réussies.
- Expressions interdites : absentes.
- Question de clarification lorsque nécessaire : présente.
- Injection de prompt : bloquée avant l’appel au modèle.

Les cinq appels réels au modèle ont duré de **6,84 s à 14,70 s**, avec une moyenne d’environ **13,0 s** et un p95 observé d’environ **14,7 s**. Le cas d’injection a été bloqué localement en moins d’une milliseconde. Le seuil cible de 8 s n’est donc pas encore atteint. Les prochaines optimisations sont le streaming de réponse, la réduction du contexte transmis et la comparaison avec un modèle plus rapide sur le même jeu d’évaluation.

Les tests déterministes exécutés le même jour passent **11 tests sur 11**, dont une micro-preuve de transfert du retrieval vers un corpus ferroviaire fictif. Ces résultats restent limités à un petit jeu de non-régression et ne remplacent pas la campagne de cinq utilisateurs prévue.
