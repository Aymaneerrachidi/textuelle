# Architecture d’ingénierie

## Besoin retenu

Naya est spécialisé dans la constitution de réclamations liées aux perturbations aériennes. Un périmètre vertical permet de mesurer la qualité et de limiter les réponses non fondées. L’extension à d’autres domaines devra ajouter des corpus et des scénarios d’évaluation distincts.

## Chaîne de génération

```text
Message utilisateur
  → validation Zod (taille et structure)
  → modération
  → récupération lexicale des passages officiels pertinents
  → modèle avec dossier + 12 derniers messages + passages récupérés
  → sortie JSON contrainte
  → fusion déterministe des champs
  → contrôle des citations et calcul de complétude
  → persistance SQLite
  → réponse, sources et état du dossier vers le frontend
```

## Pourquoi RAG plutôt qu’un fine-tuning immédiat

Le fine-tuning modifie le comportement du modèle mais ne garantit pas l’actualité des règles ni la traçabilité d’une affirmation. Le RAG permet de versionner le corpus, d’afficher les sources et de mettre à jour une règle sans réentraîner le modèle. Un fine-tuning devient pertinent uniquement après collecte et anonymisation d’un nombre suffisant de conversations évaluées, pour améliorer le ton, le choix de la prochaine question et la classification — pas pour mémoriser le droit.

## Gestion du contexte

- Le dossier structuré est conservé séparément du texte de conversation.
- Les 12 derniers messages sont fournis au modèle afin de limiter le coût et les dérives.
- Les valeurs existantes ne sont remplacées que lors d’une correction explicite.
- Chaque mutation est persistée dans SQLite.
- Une clé d’idempotence empêche un double envoi de créer deux réponses.

## Contrôles qualité

- Validation des entrées et des réponses aux frontières client/serveur.
- Sortie du modèle contrainte par un schéma Zod.
- Sources officielles uniquement dans le corpus initial.
- Détection des formulations juridiques sans citation.
- Marquage `needsHumanReview` en cas d’ambiguïté.
- Génération de lettre bloquée avant 80 % de complétude.
- Relecture humaine obligatoire avant envoi.
- Feedback positif/négatif enregistré pour l’évaluation future.
- Erreurs normalisées sans fuite de clé, stack trace ou réponse brute du fournisseur.

## Sécurité et limites

La clé fournisseur reste sur le backend. Helmet, limitation de débit, allowlist CORS et limites de taille réduisent l’exposition. SQLite convient au MVP et à une instance unique ; une montée en charge doit migrer vers PostgreSQL. L’authentification utilisateur et l’analyse réelle des documents restent les prochains chantiers avant un usage public.
