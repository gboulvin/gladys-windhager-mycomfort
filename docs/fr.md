# Windhager myComfort

Suivez une chaudière Windhager (granulés, bois, gaz, fioul) depuis Gladys : températures, brûleur, alarmes et heures de fonctionnement, lus sur votre passerelle myComfort (RC7030) du réseau local.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Windhager myComfort** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez l'**adresse de la passerelle** (IP de la passerelle myComfort sur votre réseau), le **port** (80 par défaut), l'**identifiant** et le **mot de passe** de son interface web, ainsi que l'intervalle de rafraîchissement (une minute minimum). Cliquez sur **Tester la connexion** : le nombre de chaudières trouvées s'affiche. Ouvrez ensuite l'onglet **Découverte** et ajoutez votre chaudière.

## Utilisation

Chaque chaudière devient un appareil avec : température de la chaudière, consigne, puissance (%), brûleur en marche, alarme, nombre de démarrages du brûleur et durée de fonctionnement. Les valeurs sont lues à l'intervalle choisi.

## Scènes et tableaux de bord

- **Déclencheurs** : _Brûleur démarré ou arrêté_ et _Alarme de chaudière levée ou effacée_ (variables : état du brûleur, puissance, code d'alarme).
- **Action** : _Lire une chaudière maintenant_ renvoie la température, l'état du brûleur et l'état de l'alarme.
- **Widget** _État de la chaudière_ : températures chaudière et consigne, état du brûleur et de l'alarme, bouton d'actualisation.

## Limites

- L'intégration parle à la passerelle sur votre réseau local uniquement (aucun compte cloud Windhager) et ne fait que lire : elle ne modifie jamais un réglage de la chaudière.
- L'API de la passerelle est déduite du client communautaire [mycomfortclient](https://github.com/sarabanjina/mycomfortclient), testé sur une BioWIN II. D'autres modèles peuvent exposer moins de valeurs : une valeur indisponible n'est simplement pas publiée.
- L'application Windhager peut changer le mot de passe local de la passerelle : mettez-le à jour ici si le test de connexion est refusé.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-windhager-mycomfort/issues).
