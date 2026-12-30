# Observatoire des pesées — MDR
Application statique indépendante du Camion Fromage. Dézipper et déposer tous les fichiers à la racine d'un nouveau dépôt GitHub Pages (Settings → Pages → Deploy from a branch → main / root). Aucun serveur de données ni compte requis. Pour tester en local, lancer un serveur HTTP dans le dossier (par ex. `python -m http.server 8000`) et ouvrir http://localhost:8000. L'ouverture directe en file:// peut bloquer les modules et le lecteur PDF.
 
Importer plusieurs rapports textuels CDD 300 « Valeurs individuelles ». L’application conserve les données uniquement en mémoire. Les doublons identiques sont ignorés (identité du rapport + valeurs), mais deux tickets portant le même lot et la même date avec des heures différentes restent distincts. Les erreurs sont affichées séparément.
 
Le poids cible interne est 334,5 g (tolérance inclusive ±8 g). L'écart-type est celui d'un échantillon (n−1), comme sur les tickets. La moyenne globale est pondérée par les pesées; l'écart-type global est calculé sur l'ensemble des poids, distinct de la moyenne des écarts-types par ticket.
 
Les profils utilisent exclusivement les tickets de 75 mesures, 25 groupes de 3 mesures successives, et trois tiers de 25 mesures. Ne pas interpréter les groupes comme des positions de plateau garanties. La date utilisée est la date/heure du ticket, sans conversion en date de fabrication. Le quantième est conservé tel que déclaré. Aucun PDF ni donnée réelle n'est inclus dans l'archive. Le bouton d'exemple contient uniquement des valeurs fictives.

## V2 — Import automatique d'un dossier

Cliquer sur **Importer un dossier**, puis sélectionner le dossier de la semaine (ou un dossier annuel, ou un dossier AN). Le navigateur peut demander une confirmation de lecture du dossier : les fichiers ne sont pas envoyés sur internet. L'application examine uniquement le chemin et le nom des fichiers, sans lire les fichiers exclus. Elle lit ensuite uniquement les PDF dont le nom commence par CDD (sans tenir compte de la casse) et dont le chemin contient un dossier nommé exactement AN. Tout chemin contenant un dossier AS est exclu. Les sous-dossiers de AN sont pris en charge. Le lecteur valide ensuite le produit CDD 300 à l'intérieur du rapport. Les PDF image/scannés sans texte ne sont pas pris en charge.

Le bilan indique le nombre de fichiers sélectionnés et ignorés, les nouveaux tickets, les doublons et les erreurs. Importer plusieurs semaines successivement conserve les résultats en mémoire et évite les doublons ; aucun fichier source n'est modifié. Chrome et Edge sur PC sont recommandés pour l'import de dossier. Le bouton d'import manuel des PDF reste disponible. L'import annuel n'a pas été testé en charge ; il peut être préférable d'importer par semaine.
