# Observatoire des pesées — MDR
Application statique indépendante du Camion Fromage. Dézipper et déposer tous les fichiers à la racine d'un nouveau dépôt GitHub Pages (Settings → Pages → Deploy from a branch → main / root). Aucun serveur de données ni compte requis. Pour tester en local, lancer un serveur HTTP dans le dossier (par ex. `python -m http.server 8000`) et ouvrir http://localhost:8000. L'ouverture directe en file:// peut bloquer les modules et le lecteur PDF.
 
Importer plusieurs rapports textuels du produit sélectionné « Valeurs individuelles ». L’application conserve les données uniquement en mémoire. Les doublons identiques sont ignorés (identité du rapport + valeurs), mais deux tickets portant le même lot et la même date avec des heures différentes restent distincts. Les erreurs sont affichées séparément.
 
Pour le CDD 300, le poids cible interne par défaut est 334,5 g (tolérance inclusive ±8 g). L'écart-type est celui d'un échantillon (n−1), comme sur les tickets. La moyenne globale est pondérée par les pesées; l'écart-type global est calculé sur l'ensemble des poids, distinct de la moyenne des écarts-types par ticket.
 
Les profils utilisent les tickets d’au moins 3 mesures, répartis en tranches successives selon leur avancement relatif; pour 75 mesures, le calcul historique (25 groupes de 3 et 3 tiers de 25) est conservé. Ne pas interpréter les groupes comme des positions de plateau garanties. La date utilisée est la date/heure du ticket, sans conversion en date de fabrication. Le quantième est conservé tel que déclaré. Aucun PDF ni donnée réelle n'est inclus dans l'archive. Le bouton d'exemple contient uniquement des valeurs fictives.

## V2 — Import automatique d'un dossier

Cliquer sur **Importer un dossier**, puis sélectionner le dossier de la semaine (ou un dossier annuel, ou un dossier AN). Le navigateur peut demander une confirmation de lecture du dossier : les fichiers ne sont pas envoyés sur internet. L'application examine uniquement le chemin et le nom des fichiers, sans lire les fichiers exclus. Elle lit ensuite uniquement les PDF dont le nom correspond au produit sélectionné (sans tenir compte de la casse) et dont le chemin contient un dossier nommé exactement AN. Tout chemin contenant un dossier AS est exclu. Les sous-dossiers de AN sont pris en charge. Le lecteur valide ensuite le produit dans l’en-tête du rapport. Les PDF image/scannés sans texte ne sont pas pris en charge.

Le bilan indique le nombre de fichiers sélectionnés et ignorés, les nouveaux tickets, les doublons et les erreurs. Importer plusieurs semaines successivement conserve les résultats en mémoire et évite les doublons ; aucun fichier source n'est modifié. Chrome et Edge sur PC sont recommandés pour l'import de dossier. Le bouton d'import manuel des PDF reste disponible. L'import annuel n'a pas été testé en charge ; il peut être préférable d'importer par semaine.

## V5 — Sélecteur de produit

Choisir CDD 300, FIZ, POP 200, SA 300 ou BIG avant l’import du dossier. Les noms doivent commencer par le code produit sélectionné. Les espaces, tirets, traits de soulignement et différences de casse sont tolérés dans le code, mais les autres appellations ne sont pas assimilées au produit. Les autres produits ne sont pas lus. Un produit non reconnu dans l’en-tête du rapport est refusé pour éviter un mélange. Les rapports doivent conserver le format textuel des tickets Mettler Toledo (date, lot et valeurs individuelles numérotées en grammes).

Les données et les seuils restent séparés par produit pendant la session. Le changement de sélecteur conserve les données précédemment importées en mémoire mais n’affiche que les données du produit actif. Le bouton Tout effacer ne vide que ce produit. L’export CSV porte son nom et ses seuils. En l’absence de cible ou tolérance, les statistiques descriptives fonctionnent mais aucun taux de conformité ni classement de couleur n’est calculé. Le CDD 300 conserve sa cible de 334,5 g ± 8 g et son objectif d’écart-type de 10 g. Il est possible de modifier les seuils sans réimporter les PDF. Les seuils restent en mémoire uniquement, comme les données.

Tests effectués sur les vrais tickets CDD et sur des exemples simulés pour les autres types de produits. Les formats réels des autres produits doivent être validés dès le premier import.

## V6 — Cibles corrigées et reconnaissance SA 300

Cibles internes par défaut : CDD 300 334,5 g ± 8 g; FIZ 210 g ± 8 g; POP 200 220 g ± 8 g; SA 300 300 g ± 8 g. Les seuils sont modifiables dans l’interface. BIG : 367,9 g ± 8 g. Le nom SA 300 remplace ST 300 dans le menu, les chemins et la validation de l’en-tête du rapport. Le nominal du PDF n’est pas assimilé à la cible interne; quand il est lisible, il est affiché et un avertissement apparaît si la cible interne et le nominal sont trop éloignés. Sur le ticket SA 300 fourni, le nominal imprimé est de 300 g, ce qui correspond à la cible corrigée. Le profil accepte désormais également les rapports de 73 pesées.

## V7 — Profil adaptable à tous les produits

Les tickets de 3 pesées ou plus sont comparables. Le nombre de tranches du profil est au maximum 25 et jamais supérieur au nombre de pesées du plus court ticket sélectionné. Chaque ticket est réparti en tranches contiguës selon son propre nombre de mesures; les moyennes des tranches de même avancement sont ensuite moyennées à poids égal entre les tickets. Il n'y a pas d'interpolation, aucune mesure n'est perdue ni répétée dans une partition. Pour une sélection de tickets de 75 pesées uniquement, les 25 groupes de 3 restent exactement identiques à la version précédente. Sinon, l’axe indique la fin de chaque tranche en pourcentage d’avancement relatif de la série. Ce pourcentage n’est ni une mesure du temps écoulé ni une mesure de position physique. Les trois tiers ont des tailles éventuellement différentes d’une mesure; les écarts fin − début, la carte des variations, le tableau et l’export CSV fonctionnent désormais aussi pour les tickets non-75. Les tickets de moins de 3 pesées sont conservés dans les statistiques générales et exclus uniquement du profil.

## V8 — Mode sombre et sélection d'une portion du profil

Le bouton Mode sombre/clair permet de changer le thème de toute l'interface, graphiques inclus. Seule la préférence d'apparence est mémorisée dans le navigateur, pas les pesées.

Sous le profil moyen, les deux poignées du sélecteur couvrent par défaut 0–100 % du déroulement. Déplacer la poignée gauche ou droite masque visuellement les parties exclues et recalcule les indicateurs de la portion sélectionnée sans changer les autres statistiques globales. La tranche est appliquée séparément à chaque ticket visible et comparable (au moins 3 pesées) : pour n mesures, les indices retenus sont les indices de début = partie entière de n × début/100 jusqu'à fin = partie entière de n × fin/100 exclue. Les pesées individuelles sont regroupées pour calculer leur moyenne et leur écart-type d'échantillon (n−1), pas l'écart-type des moyennes du graphique. Les tickets sont pondérés par leur nombre de mesures retenues. Une plage sans mesures affiche des tirets. Le bouton Toute la courbe remet 0–100 %. Le changement de produit remet également la plage complète.

## V9 — Carte des variations par groupes réels

La carte est indépendante du profil moyen à avancement normalisé. Chaque ligne affiche les moyennes des vrais groupes successifs de trois mesures (1–3, 4–6, etc.) sans plafond de 25. Le dernier groupe contient les mesures restantes (1 ou 2) s'il est incomplet, et son contour est pointillé. Le nombre de colonnes dépend du ticket le plus long dans les filtres actifs. Les lignes plus courtes affichent des tirets, sans valeur fictive. Exemples : 75 mesures = 25 groupes, 95 mesures = 32 groupes (31 complets et un de 2), 99 mesures = 33 groupes. Les autres graphiques, les cibles et le sélecteur de portion restent inchangés.

## V10 — Thème sombre par défaut

Le mode sombre est proposé à la première ouverture. Le petit interrupteur soleil/lune, placé à l'extrémité droite du bandeau, bascule entre les deux thèmes et mémorise le choix. Si une préférence avait déjà été enregistrée par une version précédente, elle est conservée.

## V11 — Cible BIG

La cible interne BIG est de 367,9 g, avec une tolérance inclusive de ±8 g (359,9–375,9 g). Les autres réglages restent identiques.
