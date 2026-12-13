# EventSphere · Kainova Training 03

Application pédagogique indépendante de réservation gratuite et de contrôle d’entrée. Les huit exemples de départ sont fictifs. Les lieux, programmes et dates servent à l’essai. Utiliser des identités de test et des adresses en @example.org.

## Essai en dix minutes

1. Ouvrir /decouvrir et chercher « electriques » sans accent. Choisir un événement, indiquer un nom et un e-mail fictifs et accepter la politique. Conserver le lien privé ou imprimer la page. Aucun courriel ne part.
2. Pour essayer le contrôle, créer **son propre événement**. Les exemples appartiennent à un profil système sans mot de passe. Aller dans /connexion → Créer un compte. Choisir un mot de passe unique de 12 à 128 caractères. Le premier compte reste un compte ordinaire.
3. Dans /espace, créer un événement futur, charger une photo autorisée (2 Mo maximum), régler le total à deux et ajouter deux catégories de quota un. Sauvegarder le brouillon, publier, ouvrir la fiche et copier son lien.
4. Réserver comme visiteur dans un autre navigateur. Actualiser la gestion. Ouvrir une ligne pour vérifier l’inscription, filtrer, exporter le CSV. Tester aussi l’annulation avant tout scan avec le deuxième billet.
5. En tant que propriétaire, ouvrir Contrôler les entrées. Autre possibilité, faire créer un second compte, récupérer son code de compte depuis son espace, vérifier son identité et coller le code dans Équipe de contrôle. Le second compte actualise son espace et choisit l’événement.
6. Sur HTTPS, autoriser la caméra à la demande et présenter le QR sur un autre appareil. Sur un appareil unique, importer une capture du QR ou chercher sa référence puis confirmer. Scanner deux fois. Vérifier la première entrée, le refus suivant, puis révoquer le contrôleur et vérifier le refus de sa prochaine opération.

## Choix et organisation

Node 24 et Express 5 rendent le HTML avec EJS. Du JavaScript natif améliore les formulaires et charge qr-scanner seulement sur demande. Cela permet de suivre une requête du navigateur à PostgreSQL sans couche de synchronisation React, ORM ou service d’identité supplémentaire. Le coût de ce choix est de gérer nous-mêmes les sessions, sans validation de boîte mail ni récupération de mot de passe. Cette version pédagogique ne doit pas servir à un événement sensible.

- api/index.js gère les pages, actions JSON, sessions, transactions et réponses HTTP. domain.js regroupe les contrôles, les requêtes de lecture et la présentation des dates Luxon.
- views/page.ejs et views/space.ejs séparent les pages publiques et les outils des comptes. public contient les photos, les styles et les interactions. assets.js copie Manrope et le lecteur QR depuis npm. icons.json contient des icônes Lucide. Voir [les photos](PHOTOS.md).
- migrations/001.sql crée le modèle. 002.sql installe les exemples une fois seulement. 003.sql définit les droits du serveur. tests contient le PostgreSQL jetable et les scénarios. local.js démarre le serveur local. vercel.json relie les chemins dynamiques à la fonction.
- Le bandeau violet et vert, les cartes datées et la recherche par ville s’inspirent des parcours de [Luma](https://luma.com/discover), [Eventbrite](https://www.eventbrite.com/), [Meetup](https://help.meetup.com/hc/en-us/articles/39235072484109-Finding-an-event) et de l’étude [Axesum](https://dribbble.com/shots/27695516-Axesum-Event-Discovery-Management-Platform). La date et le lieu précèdent la réservation. Le contrôle propose une seule décision à la fois.

## Données et règles

Un profil users possède plusieurs events. Un événement possède plusieurs types de billets. bookings réunit inscription et billet car il existe exactement un billet par réservation. Une clé étrangère composée impose le bon événement pour chaque catégorie. Le champ used et le journal logs enregistrent les contrôles. staff relie un compte à un événement. sessions conserve les empreintes des cookies et limits les compteurs temporaires. images conserve les octets WebP réencodés par Sharp. Les photos publiées sont publiques, y compris après dépublication si leur URL est connue.

Les brouillons peuvent être publiés avec au moins une catégorie active et un début futur. Une publication sans réservation active peut revenir en brouillon avant le début. Le catalogue retire les événements au début. La fin est calculée à partir de l’instant de clôture. Annuler un événement invalide ses billets restants. Les entrées passées restent historiques. Archivage définitif après annulation, fin ou abandon du brouillon. Aucune suppression en cascade. Horaires locaux IANA convertis en instants UTC, horaires ambigus refusés. Les champs essentiels sont verrouillés en présence d’inscrits.

Une réservation valide devient utilisée ou annulée. L’annulation avant le début libère le quota. Une réservation utilisée ne peut plus être annulée. Le contrôle est possible dès publication jusqu’à la fin pour permettre la répétition. Les totaux du tableau de bord comptent les billets non annulés, y compris utilisés. Les places libres globales mesurent la capacité physique restante des publications futures. Une catégorie inactive ou saturée peut réduire les places effectivement réservables.

Chaque écriture métier verrouille la ligne de l’événement avec SELECT FOR UPDATE, puis relit les quotas et les autorisations sur la même connexion. Deux requêtes concurrentes attendent leur tour. L’index unique partiel bloque une deuxième inscription active au même e-mail normalisé. La clé aléatoire de 256 bits conservée dans l’onglet permet de resoumettre les mêmes champs après une coupure. Un succès réutilise la même réservation. Le lien /billet#… contient cette clé dans le fragment, envoyé au serveur uniquement dans le corps JSON. Le QR contient une empreinte distincte. La base conserve uniquement les empreintes de vérification. Une référence courte ne suffit jamais pour consulter le billet privé. Les contrôleurs autorisés peuvent toutefois l’utiliser à l’entrée.

Les mots de passe sont dérivés par scrypt avec sel individuel. Cookie HttpOnly, SameSite=Lax, Secure en production, expiration à 12 heures. Les requêtes sensibles exigent JSON, un en-tête dédié et vérifient l’origine du navigateur. Requêtes paramétrées, échappement HTML, politique de contenu, contrôle de taille, limites par origine réseau et opération et neutralisation de formules CSV. Les pages privées sont exclues de l’indexation et du cache. /technique ne montre que le nombre d’événements et l’heure serveur, uniquement pour le compte défini par ADMIN_ID côté serveur. Désactivé par défaut.

## Lancement et exploitation

Utiliser Node 24, npm et PostgreSQL. Dans ce dossier, exécuter npm ci puis npm run build. Créer une base vide dédiée. Avec le propriétaire, appliquer une fois 001, éventuellement 002, puis 003 via psql -v ON_ERROR_STOP=1 -f chemin.sql. Sur une installation neuve, activer LOGIN pour sphere_runtime et définir son mot de passe avec la commande interactive de psql \\password sphere_runtime. Ne jamais placer un secret dans Git. Définir DATABASE_URL avec ce rôle dans l’environnement serveur, TLS obligatoire sur Neon. ADMIN_ID est facultatif, PORT vaut 3000 en local. npm start puis ouvrir http://127.0.0.1:3000.

Sur Vercel, importer newton20com-ui/projets-1, branche main, racine KAINOVA-TRAINING/03-eventsphere, projet indépendant, framework Other, commande npm run build, sortie public, fonction api/index.js. Renseigner DATABASE_URL secrète uniquement en production. Utiliser une autre base pour les prévisualisations. Vérifier le domaine, les ressources, la création de session et la lecture des données après déploiement.

Avant migration, sauvegarder avec pg_dump -Fc depuis un poste sûr, protéger le fichier et tester pg_restore dans une base distincte. Pour revenir en arrière, restaurer le code précédent puis pointer vers une base restaurée compatible après comparaison des écritures récentes. Ne pas rejouer les données de démonstration sur la production. La rétention de Neon dépend du compte. Aucune sauvegarde périodique externe configurée ici.

## Reproduire les contrôles

Sous Bash avec curl, ports 3000 et 55438 libres, lancer npm test. Le test démarre PostgreSQL embarqué avec mot de passe aléatoire, applique les migrations et utilise le rôle restreint. Le serveur de test doit rester local. Pour le navigateur, installer Playwright Python et Chromium, puis lancer BROWSER_TEST=1 npm test. CHROME peut désigner un exécutable Chromium déjà installé. Les erreurs réseau déclenchées délibérément servent à vérifier le repli. Les tests ne visent jamais Neon. La base embarquée utilise une autre version majeure, donc contrôler aussi le déploiement.

## Limites avant ouverture réelle

Pas de paiements, d’envoi de courriels, de réinitialisation, de vérification d’identité, de duplication automatique, de mode hors ligne pour les entrées ou de synchronisation temps réel entre plusieurs scanners. Actualiser pour voir les opérations d’un autre poste. Perdre le lien privé après fermeture peut rendre le billet irrécupérable. Les démonstrations expirent naturellement. Les listes sont chargées en entier pour ce petit catalogue. Prévoir pagination, stockage objet et nettoyage des images obsolètes à grande échelle. Avant une ouverture publique réelle, définir la durée de conservation, le canal de suppression et de support, une politique de modération, un service d’identité vérifié et une protection anti-abus renforcée. Ne pas partager les exports. Prévoir les obligations de confidentialité du contexte réel.

## Ce que l'utilisateur doit comprendre après EventSphere

1. Le backend est le point commun entre les téléphones. Sans lui, chacun pourrait croire qu’il reste une place.
2. Une base relationnelle relie le billet à une catégorie, à un événement et à son propriétaire par des identifiants.
3. Une API définit les questions et les actions que le navigateur peut adresser au serveur.
4. Le formulaire transforme les champs en JSON, les envoie et attend la confirmation avant d’afficher le billet.
5. L’authentification reconnaît un compte grâce au mot de passe puis au cookie de session.
6. L’autorisation vérifie séparément si ce compte peut agir sur cet événement précis.
7. Le visiteur peut modifier son navigateur. Le serveur recalcule donc lui-même les places libres.
8. Le QR encode une chaîne opaque que la caméra transforme en texte.
9. Une capture d’écran peut être copiée. Le serveur vérifie l’état actuel avant chaque entrée.
10. Un verrou fait attendre le second scanner. Celui-ci relit ensuite un billet déjà utilisé.
11. Une transaction valide toutes les étapes ensemble ou revient en arrière si une étape échoue.
12. Une clé de reprise reconnaît une requête répétée. Un index unique protège contre une autre demande au même e-mail.
13. Un état indique ce qui est encore permis. Un billet annulé ne redevient jamais valide.
14. Lire le message et le contexte. Un refus 403 concerne les droits, un conflit 409 peut concerner une place et une erreur 500 exige un diagnostic serveur.
15. En production, les variables, le domaine, HTTPS ou les fichiers inclus dans la fonction peuvent différer du poste local.
16. Essayer le parcours normal, les refus, les interruptions, deux actions simultanées et le site déployé. Une réussite locale seule ne valide pas tout.
17. Une sauvegarde permet de retrouver les réservations après une erreur. Tester sa restauration prouve qu’elle est exploitable.
18. L’interface explique et recueille les choix. Le serveur décide. PostgreSQL conserve les décisions et impose les contraintes partagées.
