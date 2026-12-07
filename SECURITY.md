# Sécurité

## Version supportée

La version académique supportée est `0.2.x`.

## Signaler un problème

Signaler le problème directement aux membres du binôme ou via un canal privé du dépôt. Ne pas publier une clé, une conversation réelle ou des données personnelles dans une issue publique. Inclure si possible le `requestId`, la route, l’heure et les étapes de reproduction.

## Secrets

- La clé OpenAI appartient uniquement au fichier `.env` local ou au gestionnaire de secrets de l’hébergeur.
- `.env` ne doit jamais être commité.
- Une clé exposée doit être révoquée puis remplacée immédiatement.

## Données personnelles

La version actuelle est un MVP de démonstration. Elle ne doit pas être ouverte au public avant ajout d’une authentification, d’une isolation par utilisateur, d’une durée de rétention et d’un mécanisme de suppression. Utiliser des scénarios fictifs pendant la soutenance.

## Menaces couvertes dans le MVP

- validation de taille et de structure ;
- limitation de débit ;
- allowlist CORS et en-têtes Helmet ;
- sortie structurée ;
- blocage d’une famille d’injections ;
- erreurs sans stack trace ;
- isolation du cache idempotent par conversation au niveau API.

Ces contrôles réduisent le risque ; ils ne constituent pas un audit de sécurité complet.
