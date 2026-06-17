# Big Boss - application monobloc RH et parc informatique

Application Node.js / Express / Twig / Prisma permettant a un chef d'entreprise de gerer ses employes et ses ordinateurs depuis un tableau de bord unique.

## Fonctionnalites

- Inscription d'une entreprise avec raison sociale, SIRET, mot de passe hashe avec Bcrypt et nom du directeur optionnel.
- Connexion chef d'entreprise par SIRET + mot de passe.
- Session Express pour proteger les routes entreprise et employe.
- CRUD employes : creation, affichage, modification, suppression, avatar optionnel.
- Postes hierarchiques et grades metier selectionnes dans des menus deroulants lors de la creation/modification d'un employe.
- CRUD ordinateurs : creation, affichage, modification, suppression.
- Association employe / ordinateur avec contrainte forte : un employe ne peut pas etre affecte a deux postes.
- Connexion employe par mail + mot de passe cree par l'entreprise.
- Espace employe avec informations personnelles, avatar et ordinateur associe.
- Declaration de panne par l'employe.
- Pastille rouge et heure de panne visibles cote chef d'entreprise.
- CSS maison dans `public/css/style.css`.

## API externe utilisee

Le projet utilise l'API publique **goQR / QR Server** :

`https://api.qrserver.com/v1/create-qr-code/`

Elle sert a generer un QR code pour chaque ordinateur. Le QR code contient les informations utiles du materiel : entreprise, SIRET, adresse MAC, employe affecte et etat du poste. La fonctionnalite est visible sur le tableau de bord entreprise et sur l'espace employe.

L'appel passe par le serveur Express via la route :

`GET /computers/:id/qr`

Si l'API externe ne repond pas, l'application affiche automatiquement un SVG de secours indiquant que le QR code est temporairement indisponible.

## Installation

1. Installer les dependances :

```bash
npm install
```

2. Copier `.env.example` vers `.env`, puis adapter les valeurs MySQL :

```bash
cp .env.example .env
```

Variables principales :

- `PORT` : port Express.
- `SESSION_SECRET` : secret de session.
- `SALT` : nombre de rounds Bcrypt.
- `DATABASE_URL` : URL utilisee par Prisma pour les migrations.
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` : connexion utilisee par l'application.
- `QR_CODE_API_URL` : endpoint de l'API QR Code.

3. Creer la base MySQL, puis lancer les migrations :

```bash
npm run prisma:migrate
```

4. Generer le client Prisma :

```bash
npm run prisma:generate
```

5. Demarrer l'application :

```bash
npm run dev
```

L'application est disponible par defaut sur `http://localhost:3000`.

## Modele de donnees

- `Company` represente l'entreprise et le chef d'entreprise. Elle possede plusieurs employes et plusieurs ordinateurs.
- `Employee` appartient a une entreprise. Son mail est unique et son mot de passe est hashe.
- `Employee.jobPosition` et `Employee.jobGrade` stockent le poste hierarchique et le grade metier selectionnes par l'entreprise.
- `Computer` appartient a une entreprise. Son adresse MAC est unique.
- `Computer.employeeId` est unique et optionnel : c'est cette contrainte relationnelle qui empeche un employe d'etre associe a plusieurs ordinateurs.
- Lorsqu'un employe est supprime, l'ordinateur associe est conserve et redevient disponible.

## Routes principales

- `GET /subscribe` et `POST /subscribe` : inscription entreprise.
- `GET /login` et `POST /login` : connexion entreprise ou employe.
- `GET /dashboard` : tableau de bord entreprise protege.
- `GET /employee/dashboard` : espace employe protege.
- `POST /employees` : creation employe.
- `GET /employees/:id/edit` et `POST /employees/:id/edit` : modification employe.
- `POST /employees/:id/delete` : suppression employe.
- `POST /computers` : creation ordinateur.
- `GET /computers/:id/edit` et `POST /computers/:id/edit` : modification ordinateur et affectation.
- `POST /computers/:id/delete` : suppression ordinateur.
- `POST /employee/computer/report-failure` : declaration de panne par l'employe.
- `POST /computers/:id/repair` : resolution de panne par l'entreprise.
- `GET /computers/:id/qr` : QR code materiel genere via API externe.
