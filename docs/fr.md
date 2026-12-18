# Prise en main de CueLoom

[Ouvrir le studio](https://hamzaaqq.github.io/cueloom/) · [Télécharger la version hors ligne](https://hamzaaqq.github.io/cueloom/CueLoom.zip)

Sélectionnez **Français** dans le menu des langues. Pour travailler sans connexion, décompressez le fichier ZIP et ouvrez `CueLoom.html` dans votre navigateur.

## Préparer des sous-titres bilingues

1. Lancez la lecture de l’exemple silencieux. Sélectionnez une ligne pour modifier son texte ou ses horaires.
2. Dans **Outils**, choisissez **Associer une traduction** et sélectionnez le [fichier arabe](../examples/atlas.ar.vtt) fourni avec les sources. Chaque traduction apparaît sous la ligne anglaise.
3. Cliquez sur **Exporter**, sélectionnez SRT ou WebVTT et cliquez sur **Télécharger**. Vérifiez le fichier avant de fermer l’onglet.

Les deux fichiers doivent contenir le même nombre de sous-titres. L’écart maximal accepté est de 250 ms pour chaque début et chaque fin. Il faut fournir la traduction.

## Transcrire et traduire

Sur le Web ou sous Windows, ouvrez un enregistrement puis choisissez **IA → Transcrire le média**. Pour traduire une piste, choisissez **Traduire les sous-titres**. La traduction fonctionne dans les deux sens entre l’anglais et le français, l’arabe ou l’espagnol. Cliquez sur **Créer un brouillon** et relisez le texte avant de l’appliquer.

Le premier téléchargement d’un modèle peut atteindre plusieurs centaines de mégaoctets. Le traitement se fait sur votre appareil. Limitez chaque enregistrement à 20 minutes et 250 Mo. Le fichier HTML autonome permet les modifications manuelles.

## Corriger un décalage

Choisissez **Ouvrir** pour charger un fichier SRT ou VTT simple en UTF-8. Ajoutez un enregistrement avec **Ouvrir un média**. Si le texte arrive une demi-seconde trop tôt, appliquez un décalage de `500` ms dans **Outils**. Pour avancer le texte d’une demi-seconde, utilisez `-500`. Une valeur qui produirait un temps négatif est refusée.

Placez le curseur entre deux mots et utilisez **Scinder** pour séparer un sous-titre. Sélectionnez **Alertes** pour examiner les chevauchements et la vitesse de lecture. Vos fichiers restent sur votre appareil. Un rechargement de la page efface les modifications en mémoire.

[Retour au projet](../README.md)
