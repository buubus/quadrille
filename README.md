# Quadrille

Jeu de mots quotidien en français. Trouvez les quatre groupes de quatre mots.

**Jouer :** https://buubus.github.io/quadrille/

---

## Ce que c'est

Une grille de seize mots par jour, à répartir en quatre groupes de quatre. Quatre erreurs permises. La difficulté monte au fil de la semaine — lundi *Découverte*, dimanche *Diabolique*.

Les catégories ne sont pas seulement thématiques. Aux niveaux élevés, elles reposent sur la langue elle-même : mots cachés, homophones, genre trompeur, étymologie, consonnes muettes. Au niveau *Diabolique*, aucun groupe n'est thématique — les regroupements qui *semblent* évidents sont précisément les pièges.

## Version de test

Ceci est une préversion publique pendant que l'application mobile se construit. Les remarques sont bienvenues, en particulier sur :

- une grille ambiguë ou insoluble
- une affirmation linguistique inexacte (étymologie, prononciation, grammaire)
- un mot mal placé dans sa catégorie
- l'équilibre de difficulté d'un niveau à l'autre

Merci d'indiquer le **numéro de grille** et la **version** affichés en bas de page.

## État

| | |
|---|---|
| Grilles | 250 (50 par niveau) |
| Niveaux | 5 |
| Rotation | ~11,5 mois pour lundi, samedi et dimanche ; ~5,8 mois du mardi au vendredi (deux jours par niveau) |
| Contenu | intégralement original |

## Vie privée

La page ne collecte rien. Aucun compte, aucun serveur, aucune requête réseau, aucun traceur, aucune publicité. Votre série et votre historique restent dans le navigateur, sur votre appareil, et n'en sortent jamais.

## Technique

Un seul fichier HTML autonome, sans dépendance ni étape de compilation. Ouvrez-le, il fonctionne — y compris hors ligne.

Le contenu est contrôlé par `validate-puzzles.mjs`, qui vérifie la structure des grilles et, surtout, que les groupes « mots cachant X » contiennent bien la cible dans leurs quatre mots **et** dans aucun des douze autres — condition sans laquelle une grille devient ambiguë.

```
node validate-puzzles.mjs puzzles.json
```

## Licence

Tous droits réservés. Le contenu des grilles est une œuvre originale.
