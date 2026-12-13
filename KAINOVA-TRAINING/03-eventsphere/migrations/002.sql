BEGIN;
INSERT INTO users(id,name) VALUES ('00000000-0000-4000-8000-000000000001','Collectif Horizon • Démonstration');
INSERT INTO events(owner,slug,title,description,category,image,city,address,online,starts,ends,zone,capacity,agenda,conditions,demo,state)
SELECT '00000000-0000-4000-8000-000000000001', slug,title,descr,cat,'/img/'||pic||'.webp',city,place,false,d,d+interval '3 hours',zone,cap,agenda,'Une place par adresse e-mail. Présentez votre QR code à l’accueil. Lieu fictif, aucun déplacement à prévoir.',true,'live'
FROM (VALUES
('nuits-sonores','Nuits électriques','Une scène à ciel ouvert pour les voix de la nouvelle vague afro-électro. Venez découvrir trois univers, du live acoustique au dernier set.','Musique',10,'Ouagadougou','Jardin Azur',7,19,350,'Ouverture des portes • Concert live • DJ set'),
('digital-creators','Digital Creators Summit','Des créateurs partagent les coulisses de leurs productions. Découvrez comment écrire un format court et construire une audience fidèle.','Technologie',2,'Lagos','Studio Coast',10,10,160,'Conférence • Démonstrations • Questions'),
('run-club','Sunrise Run Club','Parcourez cinq kilomètres au lever du jour en petits groupes. Deux allures au choix, débutants bienvenus. Pensez à votre gourde.','Sport',4,'Abidjan','Parc des Lagunes',12,6,80,'Échauffement • Course • Étirements'),
('pigments','Pigments et matières','Explorez les contrastes à la peinture acrylique et repartez avec une composition personnelle. Matériel fourni.','Culture',5,'Bobo-Dioulasso','Atelier Indigo',15,15,24,'Couleurs • Atelier libre • Accrochage'),
('pitch','Le labo des entrepreneurs','Présentez votre idée en deux minutes puis retravaillez votre pitch avec les autres fondateurs.','Entrepreneuriat',6,'Ouagadougou','Espace Pollen',18,14,45,'Rencontres • Pitchs • Retours croisés'),
('code','Mon premier site web','Un atelier guidé pour mettre en ligne votre première page. Apportez votre ordinateur et une idée de projet.','Formation',3,'Lagos','Campus Delta',21,9,30,'HTML • Mise en page • Publication'),
('villes','Villes en mouvement','Comment les habitants peuvent-ils transformer les rues de leur quartier ? Architectes et urbanistes ouvrent la discussion.','Conférence',8,'Abidjan','Forum Horizon',23,16,200,'Interventions • Table ronde • Débat'),
('ensemble','Le pique-nique des créatifs','Rencontrez des photographes, designers et musiciens autour d’un repas partagé. Apportez un projet à montrer.','Communauté',0,'Ouagadougou','Jardin des Arts',26,12,90,'Accueil • Présentations • Repas partagé')
) AS v(slug,title,descr,cat,pic,city,place,days,hr,cap,agenda)
CROSS JOIN LATERAL (SELECT CASE WHEN city='Lagos' THEN 'Africa/Lagos' ELSE 'Africa/Ouagadougou' END zone) z
CROSS JOIN LATERAL (SELECT (current_date+days+hr*interval '1 hour') AT TIME ZONE zone d) t;
INSERT INTO types(event,name,capacity,active,position) SELECT id,'Admission générale',capacity,true,0 FROM events WHERE demo;
COMMIT;
