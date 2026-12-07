# Rapport PFE LaTeX - Naya

Le fichier maître est `main.tex`. Le rapport est rédigé en français et utilise `biblatex` avec Biber.

## Compilation

Depuis ce dossier :

```powershell
C:\miktexx\miktex\bin\x64\latexmk.exe -pdf -interaction=nonstopmode -halt-on-error main.tex
```

`latexmk` nécessite Perl. Si Perl n'est pas installé, utiliser la chaîne équivalente :

```powershell
& 'C:\miktexx\miktex\bin\x64\pdflatex.exe' --enable-installer -interaction=nonstopmode -halt-on-error main.tex
& 'C:\miktexx\miktex\bin\x64\biber.exe' main
& 'C:\miktexx\miktex\bin\x64\pdflatex.exe' --enable-installer -interaction=nonstopmode -halt-on-error main.tex
& 'C:\miktexx\miktex\bin\x64\pdflatex.exe' --enable-installer -interaction=nonstopmode -halt-on-error main.tex
```

Le PDF produit est `main.pdf`. La version remise se trouve également dans `output/pdf/Naya_Rapport_PFE.pdf` à la racine du projet.

## Éléments à personnaliser avant remise

- Ajouter le nom officiel de l'établissement et de la filière si requis par la charte locale.
- Ajouter les signatures ou attestations imposées par l'établissement.
- Remplacer la section de tests utilisateurs par des résultats mesurés si une campagne est réalisée.
- Vérifier la date de remise et le numéro de version.

## Sources et preuves

Les chiffres techniques proviennent du dépôt versionné, des résultats d'évaluation documentés et du quality gate exécuté le 7 décembre 2026. Les captures d'écran référencent les images réelles présentes dans le dépôt.
