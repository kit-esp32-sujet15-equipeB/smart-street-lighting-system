## 1. Architecture générale

Le système Smart Street Lighting repose sur une architecture distribuée en 5 couches :

```
ESP32 (capteur + LED) ──MQTT──► Broker EMQX Cloud ──MQTT──► Backend Node.js
                                                              │
                                                              ▼
                                                        MongoDB Atlas
                                                              │
                                                        Socket.IO / REST
                                                              ▼
                                                        Frontend React
```

### 1.1 Flux de données

1. **ESP32 → Broker** : l'ESP32 publie toutes les 5 s un message JSON sur le topic `kit-esp32/15/B/wiam-hafsa/telemetry` avec `deviceId`, `luminosity`, `lampState`, `mode`, `fault`, `source`.
2. **Broker → Backend** : le backend Node.js est abonné au topic `telemetry`. À chaque message reçu, il valide le JSON, insère la mesure dans MongoDB (`measurements`), met à jour l'état du lampadaire (`lamps`) et crée une alerte si `fault` est non nul.
3. **Backend → Frontend** : deux canaux :
   - **REST (Axios)** : pour les requêtes ponctuelles (login, liste lampadaires, historique, stats)
   - **Socket.IO** : pour le temps réel (événements `measurement:new`, `alert:new`, `lamp:update`)
4. **Frontend → Backend** : quand l'utilisateur clique sur ON/OFF, le frontend appelle `POST /api/lamps/:id/command`. Le backend publie alors sur le topic `.../command`. L'ESP32 reçoit la commande, change l'état de la LED et publie l'état mis à jour.

### 1.2 Topics MQTT

| Topic | Direction | Contenu |
|---|---|---|
| `kit-esp32/15/B/wiam-hafsa/telemetry` | ESP32 → Backend | Mesures JSON |
| `kit-esp32/15/B/wiam-hafsa/command` | Backend → ESP32 | Commandes ON/OFF/MODE |
| `kit-esp32/15/B/wiam-hafsa/status` | ESP32 → Backend | LWT `online`/`offline` |
| `kit-esp32/15/B/wiam-hafsa/fault` | ESP32 → Backend | Pannes simulées |

### 1.3 Ports et URLs

| Composant | URL / Port |
|---|---|
| Backend REST | `http://localhost:5000/api` |
| Socket.IO | `http://localhost:5000` |
| Frontend Vite | `http://localhost:5173` |
| MongoDB Atlas | `mongodb+srv://cluster0.naeghmg.mongodb.net/smart_street_lighting` |
| Broker MQTT | `mqtts://x1dbf0f6.aka.us-east-1.emqxsl.com:8883` |

---

## 2. Firmware ESP32

### 2.1 Matériel

- ESP32 DevKit (ESP32-D0WD, Wi-Fi + Bluetooth intégrés)
- LED externe (ou LED intégrée sur GPIO 2) avec résistance 220Ω
- Breadboard et câbles Dupont
- Alimentation USB depuis le PC

### 2.2 Bibliothèques utilisées

| Bibliothèque | Rôle |
|---|---|
| `WiFi.h` | Connexion Wi-Fi |
| `WiFiClientSecure.h` | Connexion TLS vers EMQX Cloud |
| `PubSubClient.h` | Client MQTT |
| `ArduinoJson.h` | Sérialisation JSON des messages |

### 2.3 Configuration

Le firmware est configurable via des constantes en tête de `main.ino` :

```cpp
const char* WIFI_SSID     = "test";
const char* WIFI_PASSWORD = "wiam2006";
const char* MQTT_HOST     = "x1dbf0f6.aka.us-east-1.emqxsl.com";
const int   MQTT_PORT     = 8883;
const char* MQTT_USER     = "backend-kit15";
const char* MQTT_PASS     = "1234";
const char* DEVICE_ID     = "lamp-01";
#define LED_PIN 2
#define USE_SIMULATED_SENSOR true
```

### 2.4 Fonctionnalités clés

- **LWT (Last Will Testament)** : configuré à la connexion MQTT via `client.connect(DEVICE_ID, MQTT_USER, MQTT_PASS, TOPIC_STATUS, 1, true, "offline")`. Si l'ESP32 se déconnecte brutalement, le broker publie `offline` sur `status`, ce qui déclenche une alerte `OFFLINE` côté backend.
- **Reconnexion non bloquante** : `loop()` utilise `millis()` pour gérer les tentatives de reconnexion MQTT, sans `delay()` bloquant.
- **Validation des commandes** : seules les commandes `ON`, `OFF`, `MODE:AUTO`, `MODE:MANUAL` sont acceptées. Toute autre commande est ignorée.
- **Publication JSON toutes les 5 s** : le message contient `deviceId`, `timestamp`, `source` (`simulated`/`real`), `luminosity`, `lampState`, `mode`, `fault`.
- **Synchronisation NTP + forçage manuel** : l'ESP32 tente NTP (`pool.ntp.org`, `time.google.com`). Si NTP échoue (port UDP 123 bloqué sur partage de connexion), l'heure est forcée à `2026-01-01` pour que la vérification TLS du certificat passe.
- **Mode simulé** : `USE_SIMULATED_SENSOR true` génère une luminosité réaliste (sombre la nuit, clair le jour).

---

## 3. Backend Node.js

### 3.1 Technologies

- **Node.js** + **Express** (API REST)
- **Mongoose** (ODM MongoDB)
- **Socket.IO** (temps réel)
- **MQTT.js** (client MQTT)
- **jsonwebtoken** + **bcrypt** (sécurité)
- **express-validator** (validation des entrées)
- **dotenv** (variables d'environnement)

### 3.2 Structure

```
backend/
├── server.js
├── package.json
├── .env
└── src/
    ├── config/      # db.js, env.js
    ├── models/      # User, Lamp, Measurement, Alert, AuditLog, EnergySaving
    ├── controllers/ # auth, lamp, measurement, alert, stats, audit
    ├── routes/      # auth, lamp, measurement, alert, stats, audit
    ├── middleware/  # auth, authorize, audit, errorHandler
    ├── mqtt/        # client.js, handlers.js, certs/emqxsl-ca.crt
    └── services/    # simulator.js
```

### 3.3 Endpoints REST

| Méthode | Route | Rôle | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Inscription (USER par défaut) |
| POST | `/api/auth/login` | Public | Login → JWT |
| GET | `/api/lamps` | ADMIN/USER | Liste des lampadaires autorisés |
| POST | `/api/lamps` | ADMIN | Créer un lampadaire |
| PUT | `/api/lamps/:id` | ADMIN | Modifier seuil/mode/zone |
| DELETE | `/api/lamps/:id` | ADMIN | Supprimer |
| POST | `/api/lamps/:id/command` | ADMIN/USER | Envoyer commande ON/OFF |
| GET | `/api/measurements` | ADMIN/USER | Historique avec filtre `?from=&to=&deviceId=` |
| GET | `/api/measurements/latest` | ADMIN/USER | Dernières mesures |
| GET | `/api/alerts` | ADMIN/USER | Alertes |
| PUT | `/api/alerts/:id/ack` | ADMIN | Acquitter |
| GET | `/api/stats/energy` | ADMIN | Économie d'énergie (agrégation) |
| GET | `/api/audit` | ADMIN | Journal d'audit |

### 3.4 Client MQTT

Le backend se connecte à EMQX Cloud avec les identifiants `backend-kit15` / `1234` et souscrit à `telemetry` et `status`.

À la réception d'un message :

1. Validation du JSON
2. Insertion dans `measurements`
3. Mise à jour de `lamps.state` et `lamps.fault`
4. Création d'une alerte si `fault` non nul ou si l'état change
5. Émission Socket.IO (`measurement:new`, `alert:new`, `lamp:update`)

**Détection offline** : si `status` reçoit `offline` (LWT) ou si aucune télémétrie depuis > 30 s → création d'une alerte `OFFLINE`.

### 3.5 Middlewares

| Middleware | Rôle |
|---|---|
| `auth` | Vérifie le token JWT et attache `req.user` |
| `authorize(role)` | Vérifie `req.user.role` (ADMIN/USER) |
| `audit(action, target)` | Log toute action sensible dans `audit_logs` |
| `errorHandler` | Gestion centralisée des erreurs |

### 3.6 Seed et simulateur

- `database/seed.js` : crée le premier ADMIN (`admin@smartstreet.local` / `Admin123!`)
- `backend/src/services/simulator.js` : publie 6051 mesures sur 7 jours (3 lampadaires × 2017 mesures, cadence 5 min) avec 2 % de pannes simulées

---

## 4. Partie Persistance MongoDB

### 4.1 Base de données

- **MongoDB Atlas** (cluster M0 gratuit, région Paris eu-west-3)
- Base : `smart_street_lighting`
- URI : `mongodb+srv://dev:dev12345@cluster0.naeghmg.mongodb.net/smart_street_lighting`

### 4.2 Collections

| Collection | Rôle | Champs principaux |
|---|---|---|
| `users` | Utilisateurs | `_id`, `email`, `password` (bcrypt), `name`, `role`, `zone` |
| `lamps` | Lampadaires | `_id`, `deviceId`, `name`, `zone`, `mode`, `threshold`, `state`, `fault`, `owner` |
| `measurements` | Mesures horodatées | `_id`, `deviceId`, `timestamp`, `source`, `luminosity`, `lampState`, `mode`, `fault`, `zone` |
| `alerts` | Alertes | `_id`, `deviceId`, `type`, `message`, `timestamp`, `acknowledged`, `acknowledgedBy` |
| `audit_logs` | Journal d'audit | `_id`, `userId`, `action`, `target`, `details`, `timestamp`, `ip` |
| `energy_savings` | Économie pré-agrégée (optionnelle) | `_id`, `deviceId`, `date`, `hoursOn`, `energyConsumedWh`, `savedWh`, `savingsPercent` |

### 4.3 Index composés

Deux index composés sont créés pour optimiser les requêtes :

```javascript
db.measurements.createIndex({ deviceId: 1, timestamp: -1 });
db.measurements.createIndex({ zone: 1, timestamp: -1 });
```

**Justification** : toutes les requêtes filtrent par `deviceId` (ou `zone`) et trient par `timestamp` décroissant (dernière mesure en premier). Un index composé dans cet ordre permet à MongoDB de traiter ces requêtes sans scan complet de la collection.

### 4.4 Choix Time Series vs collection standard

Le projet utilise une **collection standard** (`measurements`) avec index composé, plutôt qu'une collection Time Series.

**Justification** :
- Une collection Time Series impose des limites (pas d'update/delete simples, restrictions sur les champs)
- Pour un volume de ~6000 mesures (simulateur 7 jours), la collection standard avec index suffit largement
- Les Time Series seraient pertinentes pour un volume de production (millions de mesures) avec rétention automatique via TTL (`expireAfterSeconds`)

### 4.5 Pipelines d'agrégation

Trois pipelines sont implémentés :

1. **Économie d'énergie** (`$match` + `$group` + `$project`) — voir section 6
2. **Répartition par tranche de luminosité** (`$bucket`) :

```javascript
db.measurements.aggregate([
  { $match: { deviceId } },
  { $bucket: {
      groupBy: '$luminosity',
      boundaries: [0, 10, 20, 50, 100, 1000],
      default: 'other',
      output: { count: { $sum: 1 }, avgLampState: { $first: '$lampState' } }
  }}
]);
```

3. **Statistiques par zone** (`$group` + `$sort`) :

```javascript
db.measurements.aggregate([
  { $match: { timestamp: { $gte: last7Days } } },
  { $group: { _id: '$zone', totalMeasurements: { $sum: 1 }, avgLuminosity: { $avg: '$luminosity' } } },
  { $sort: { totalMeasurements: -1 } }
]);
```

### 4.6 Validation des données

- **Mesures** : champs obligatoires (`deviceId`, `timestamp`, `luminosity`, `lampState`), `source` limité à `real`/`simulated`
- **Utilisateurs** : `email` unique, `password` hashé avec bcrypt (`saltRounds = 10`), `role` limité à `ADMIN`/`USER`
- **Lampadaires** : `deviceId` unique, `mode` limité à `auto`/`manual`
- **Alertes** : `type` limité à `OFFLINE`/`FAULT`/`THRESHOLD`

## 5. Partie Frontend React

### 5.1 Architecture générale

Le frontend est une application React 19 initialisée avec Vite 8. L'architecture est organisée par responsabilité :

```
frontend/src/
├── components/      # Layout, Sidebar, ProtectedRoute, BadgeSource, StatCard
├── pages/           # Login, Dashboard, LampDetail, Alerts, Energy, AdminUsers, AdminLamps, AdminAudit
├── services/        # api.js, mockApi.js, socket.js
├── contexts/        # AuthContext.jsx
├── hooks/           # useLamps, useMeasurements, useRealtime
└── styles/          # global.css
```

Cette séparation isole la logique métier (services/api.js) des composants d'affichage, permet de réutiliser les hooks dans plusieurs pages et centralise l'authentification.

### 5.2 Routage et pages

Le routage est géré par React Router DOM v7 dans App.jsx.

| Route | Composant | Rôle requis | Description |
|---|---|---|---|
| `/login` | Login | Public | Formulaire de connexion |
| `/dashboard` | Dashboard | ADMIN/USER | Liste des lampadaires temps réel |
| `/lamps/:id` | LampDetail | ADMIN/USER | Graphique luminosité, commandes ON/OFF |
| `/alerts` | Alerts | ADMIN/USER | Alertes, acquittement (ADMIN) |
| `/energy` | Energy | ADMIN | Économie d'énergie |
| `/admin/users` | AdminUsers | ADMIN | Liste utilisateurs |
| `/admin/lamps` | AdminLamps | ADMIN | Liste lampadaires |
| `/admin/audit` | AdminAudit | ADMIN | Journal d'audit |

Le composant `ProtectedRoute` vérifie la présence d'un utilisateur dans `AuthContext`. Si non connecté, redirection vers `/login`. Si un rôle est spécifié (`role="ADMIN"`), il vérifie aussi `user.role`.

### 5.3 Authentification et gestion des rôles

L'authentification repose sur JWT stocké dans `localStorage` :

1. `POST /api/auth/login` renvoie `{ user, token }`
2. `AuthContext` stocke les deux dans `localStorage` (clé `auth`)
3. À chaque requête, l'intercepteur Axios ajoute `Authorization: Bearer <token>`
4. `ProtectedRoute` empêche l'accès aux pages non autorisées
5. La sidebar n'affiche `/energy` et `/admin/*` que si `user.role === 'ADMIN'`

Dans `LampDetail.jsx`, les boutons de commande sont désactivés si l'utilisateur n'est pas ADMIN et que le lampadaire ne lui appartient pas. Le backend refuse aussi (`403 Forbidden`) : c'est une défense en profondeur.

### 5.4 Service API et bascule mock/réel

Le fichier `services/api.js` centralise tous les appels HTTP avec Axios :

- `baseURL` = `VITE_API_URL`
- Intercepteur `request` : ajoute le token JWT
- Switch `VITE_USE_MOCK` : `true` → `mockApi.js`, `false` → vrai backend

Cette bascule a permis de développer le frontend sans attendre le backend, puis de passer en mode réel dès que le backend a été prêt.

### 5.5 Hooks personnalisés

| Hook | Rôle | Utilisé par |
|---|---|---|
| `useLamps()` | Charge `GET /api/lamps` | Dashboard |
| `useMeasurements(deviceId)` | Charge `GET /api/measurements?deviceId=` | LampDetail |
| `useRealtime(...)` | Socket.IO + fallback polling 3 s | Dashboard |

### 5.6 Temps réel (Socket.IO + fallback polling)

Le service `services/socket.js` gère la connexion Socket.IO (reconnexion automatique, événements `measurement:new`, `alert:new`, `lamp:update`).

Le hook `useRealtime` combine Socket.IO et un fallback polling : si Socket.IO échoue, un `setInterval` de 3 s recharge `GET /api/measurements/latest`. Le Dashboard reste à jour dans tous les cas.

### 5.7 Graphiques (Recharts)

1. `LampDetail.jsx` — `LineChart` : luminosité (lux) vs temps sur 24 h
2. `Energy.jsx` — `BarChart` : `energyConsumedWh` vs `energyPermanentWh` par lampadaire

Recharts a été choisi pour sa compatibilité React, son API déclarative et `ResponsiveContainer` qui adapte les graphiques au mobile.

### 5.8 Badge de source (REAL / SIMULATED)

Le composant `BadgeSource.jsx` affiche :
- **REAL** (vert) si `source === "real"`
- **SIMULATED** (orange) si `source === "simulated"`

Ce badge est affiché sur chaque carte du Dashboard et sur la page détail. C'est une exigence du sujet 15 : l'utilisateur doit distinguer les mesures réelles des mesures simulées.

### 5.9 Responsive

Le CSS (`styles/global.css`) utilise CSS Grid et Flexbox avec deux breakpoints :

| Breakpoint | Cible | Changements |
|---|---|---|
| `max-width: 768px` | Tablette / mobile | Sidebar en haut, cartes en 1 colonne, stats en 2 colonnes |
| `max-width: 480px` | Petits mobiles | Stats en 1 colonne, liens plus compacts |

Le meta tag `viewport` est présent dans `index.html`.

### 5.10 Difficultés rencontrées et solutions (frontend)

- **Bascule mock → réel** : le `localStorage` contenait l'ancien utilisateur mock avec un faux token. Solution : `localStorage.clear()` puis reconnexion avec le vrai compte.
- **Token JWT mal envoyé** : `AuthContext.jsx` faisait encore un faux login. Solution : appel à `api.login()` et stockage du vrai token.
- **`GET /api/lamps/:id` manquant** : chargement de `GET /api/lamps` puis filtrage côté frontend.
- **`deviceId` vs `_id`** : le détail utilisait l'`_id` MongoDB pour charger les mesures. Solution : utiliser `lamp.deviceId` après chargement du lampadaire.
- **Socket.IO non disponible au début** : fallback polling ajouté dans `useRealtime`.

## 6. Valeur ajoutée : estimation de l'énergie économisée

### 6.1 Principe et formule

Le sujet 15 demande de démontrer l'économie d'énergie réalisée par un éclairage public intelligent par rapport à un éclairage permanent (allumé 24h/24). L'économie est calculée pour chaque lampadaire sur une période donnée à partir de l'historique des mesures stockées dans MongoDB.

**Notations :**
- `P` : puissance du lampadaire en watts (champ `powerWatts` de la collection `lamps`, valeur par défaut 10 W)
- `T_on` : durée d'allumage effective sur la période, en heures
- `D` : nombre de jours de la période analysée
- `E_conso` : énergie réellement consommée (Wh)
- `E_perm` : énergie qui aurait été consommée si le lampadaire restait allumé 24h/24 (Wh)
- `E_saved` : énergie économisée (Wh)
- `R_saved` : pourcentage d'économie (%)

**Formules :**

```
E_conso = P × T_on
E_perm  = P × 24 × D
E_saved = E_perm − E_conso
R_saved = (E_saved / E_perm) × 100
```

**Exemple numérique** (lamp-01, 7 jours, P = 10 W, T_on = 52 h) :

```
E_conso = 10 × 52 = 520 Wh
E_perm  = 10 × 24 × 7 = 1 680 Wh
E_saved = 1 680 − 520 = 1 160 Wh
R_saved = (1 160 / 1 680) × 100 ≈ 69,05 %
```

### 6.2 Calcul de la durée d'allumage `T_on`

La durée d'allumage est calculée par agrégation MongoDB à partir des mesures. Chaque mesure porte un champ `lampState` (`ON` ou `OFF`) et un `timestamp`. Le simulateur publie une mesure toutes les **5 minutes** (300 secondes), donc chaque mesure `ON` représente une durée de `300 / 3600 = 0,0833 h`.

Le pipeline `$group` somme ces durées élémentaires pour toutes les mesures `ON` de la période :

```javascript
hoursOn: {
  $sum: {
    $cond: [{ $eq: ['$lampState', 'ON'] }, 300 / 3600, 0]
  }
}
```

**Justification** : la cadence de publication du simulateur est de 5 minutes, donc la durée élémentaire est `300/3600` heures. Si la cadence change (par exemple 5 secondes en conditions réelles avec un capteur physique), il faut adapter ce coefficient en conséquence (`5/3600` pour 5 s). Ce choix est documenté pour cohérence avec les données simulées utilisées pour la démonstration.

### 6.3 Calcul du nombre de jours `D`

Le nombre de jours est calculé dynamiquement à partir des bornes `from` et `to` de la requête :

```javascript
const days = Math.max(1, Math.ceil((end - start) / (24 * 3600 * 1000)));
```

- Si `from` et `to` ne sont pas fournis, la période par défaut est **7 jours** (les 7 derniers jours précédant l'instant de la requête).
- `Math.ceil` arrondit au jour supérieur pour ne jamais sous-estimer la période.
- `Math.max(1, …)` garantit au moins 1 jour même si la période est très courte (par exemple quelques minutes).
- `days` est utilisé pour calculer `energyPermanentWh = P × 24 × days`, ce qui rend le pourcentage d'économie cohérent avec la période analysée.

### 6.4 Endpoint exposé

```
GET /api/stats/energy?deviceId=lamp-01&from=2026-12-10&to=2026-12-17
```

- **Rôle requis** : ADMIN (middleware `authorize('ADMIN')`).
- **Paramètres** : `deviceId` obligatoire, `from`/`to` optionnels (format ISO 8601).
- **Réponse** : tableau de documents contenant `_id` (deviceId), `hoursOn`, `avgLuminosity`, `energyConsumedWh`, `energyPermanentWh`, `savedWh`, `savingsPercent`.

**Pipeline complet :**

```javascript
const stats = await Measurement.aggregate([
  { $match: { deviceId, timestamp: { $gte: start, $lte: end } } },
  { $group: {
      _id: '$deviceId',
      hoursOn: { $sum: { $cond: [{ $eq: ['$lampState', 'ON'] }, 300/3600, 0] } },
      avgLuminosity: { $avg: '$luminosity' }
  }},
  { $project: {
      hoursOn: 1,
      avgLuminosity: 1,
      energyConsumedWh: { $multiply: ['$hoursOn', 10] },
      energyPermanentWh: { $multiply: [240, days] },
      savedWh: { $subtract: [{ $multiply: [240, days] }, { $multiply: ['$hoursOn', 10] }] },
      savingsPercent: {
        $multiply: [
          { $divide: [
            { $subtract: [{ $multiply: [240, days] }, { $multiply: ['$hoursOn', 10] }] },
            { $multiply: [240, days] }
          ]},
          100
        ]
      }
  }}
]);
```

**Résultat obtenu pour lamp-01 sur 7 jours :**

```json
[{
  "_id": "lamp-01",
  "hoursOn": 52,
  "avgLuminosity": 39.88,
  "energyConsumedWh": 520,
  "energyPermanentWh": 1680,
  "savedWh": 1160,
  "savingsPercent": 69.05
}]
```

![Réponse de l'API énergie](captures/04-api-energy-response.png)

### 6.5 Choix de la puissance `P`

La puissance est stockée dans le champ `powerWatts` de la collection `lamps` (valeur par défaut **10 W** à la création). Ce choix permet de gérer des lampadaires de puissances différentes (par exemple 10 W pour une LED basse consommation, 50 W pour un lampadaire sodium) sans modifier le code du pipeline. Pour la démonstration, tous les lampadaires simulés utilisent 10 W.

### 6.6 Limites et perspectives

- **Cadence de mesure** : le calcul suppose une cadence régulière (300 s dans le simulateur). En conditions réelles avec des mesures irrégulières, il faudrait calculer la durée entre mesures consécutives plutôt que d'utiliser un coefficient fixe.
- **Période glissante** : l'endpoint calcule sur la période demandée, mais ne stocke pas les résultats dans la collection `energy_savings`. Une évolution consisterait à pré-agréger les statistiques journalières dans `energy_savings` pour accélérer les requêtes sur de longues périodes.
- **Tarif** : le coût estimé en dirhams/kWh peut être ajouté côté frontend avec un tarif configurable (par exemple 1,2 MAD/kWh) sans modifier le backend.



## 7. Sécurité

La sécurité repose sur plusieurs couches complémentaires, côté backend et côté frontend.

### 7.1 Authentification et mots de passe

- **Hash bcrypt** : les mots de passe ne sont jamais stockés en clair. Le hash est fait avec `bcrypt` et `saltRounds = 10` avant insertion dans la collection `users`.
- **JWT** : après login, un token JWT est généré avec le payload `{ userId, role }` et une expiration de 1 h (`JWT_EXPIRES_IN=1h`).
- **Stockage** : le token est stocké côté client dans `localStorage` (clé `auth`), et renvoyé à chaque requête via le header `Authorization: Bearer <token>`.

### 7.2 Middlewares de sécurité

| Middleware | Rôle |
|---|---|
| `auth` | Vérifie la présence et la validité du JWT, attache `req.user = { userId, role }` |
| `authorize(role)` | Vérifie que `req.user.role` correspond au rôle autorisé (ADMIN/USER). Sinon renvoie `403 Forbidden` |
| `audit(action, target)` | Enregistre toute action sensible (création, commande, modification seuil) dans `audit_logs` |
| `errorHandler` | Gestion centralisée des erreurs, pas de fuite de stack trace en production |

### 7.3 Contrôle de propriété

Un utilisateur `USER` ne peut commander que les lampadaires dont il est `owner` ou qui sont dans sa `zone`. Cette vérification est faite dans `lampController.sendCommand` :

```javascript
if (req.user.role === 'USER') {
  const isOwner = lamp.owner && lamp.owner.toString() === req.user.userId;
  const inZone = lamp.zone === req.user.zone;
  if (!isOwner && !inZone) {
    return res.status(403).json({ error: "Vous n'êtes pas autorisé à commander ce lampadaire" });
  }
}
```

Côté frontend, les boutons de commande sont désactivés dans la même condition (défense en profondeur).

### 7.4 Validation des entrées

- `express-validator` est utilisé sur les routes d'inscription et de login (`email` valide, `password` ≥ 6 caractères, `name` non vide).
- Les commandes MQTT sont validées : seules `ON`, `OFF`, `MODE:AUTO`, `MODE:MANUAL` sont acceptées.
- Les injections NoSQL sont bloquées par la validation stricte des types (pas de passage d'objet `$gt` brut dans les filtres).

### 7.5 Gestion des secrets

- Les variables sensibles (`MONGODB_URI`, `JWT_SECRET`, `MQTT_USERNAME`, `MQTT_PASSWORD`) sont dans `backend/.env`, jamais commité.
- `.gitignore` exclut `.env`, `.env.local`, `node_modules/`, `dist/`.
- `.env.example` documente les variables attendues sans valeurs réelles.

### 7.6 Tests de sécurité réalisés

| # | Test | Résultat attendu | Résultat observé |
|---|---|---|---|
| 1 | USER tente `POST /api/lamps` | 403 Forbidden | ✅ 403 |
| 2 | USER commande un lampadaire non autorisé | 403 Forbidden | ✅ 403 |
| 3 | Accès `/api/audit` sans token | 401 Unauthorized | ✅ 401 |
| 4 | Token expiré | 401 Unauthorized | ✅ 401 |
| 5 | Mot de passe en clair dans MongoDB | Jamais (bcrypt) | ✅ hash `$2b$...` |
| 6 | `.env` présent sur GitHub | Absent (`.gitignore`) | ✅ absent |
| 7 | Injection NoSQL (`{"$gt":""}`) | Rejetée par validation | ✅ rejetée |

---

## 8. Difficultés rencontrées et solutions

### 8.1 Côté frontend

- **Bascule mock → réel** : le `localStorage` contenait l'ancien utilisateur mock (`admin@test.com`) avec un faux token (`mock-jwt-ADMIN`), ce qui provoquait des `401 Unauthorized` sur le vrai backend. Solution : `localStorage.clear()` puis reconnexion avec le vrai compte.
- **Token JWT mal envoyé** : `AuthContext.jsx` faisait encore un faux login local. Solution : remplacer `login()` par un appel à `api.login()` et stocker le vrai token renvoyé par le backend.
- **`GET /api/lamps/:id` manquant** : le backend n'expose pas cette route. Solution : charger `GET /api/lamps` et filtrer côté frontend par `_id` ou `deviceId`.
- **`deviceId` vs `_id`** : le détail d'un lampadaire utilisait l'`_id` MongoDB pour charger les mesures, alors que la base stocke `deviceId` (`lamp-01`). Solution : charger d'abord le lampadaire, puis utiliser `lamp.deviceId` pour `useMeasurements`.
- **Socket.IO non disponible au début** : fallback polling ajouté dans `useRealtime` pour ne jamais bloquer le Dashboard.
- **Routes `/api/admin/users` et `/api/audit` manquantes** : les pages admin affichent un message propre ("route non disponible") au lieu de bloquer sur "Chargement...".

### 8.2 Côté backend et persistance

- **Agrégations MongoDB** : la durée d'allumage `T_on` est calculée en sommant `300/3600` heures par mesure `ON` (cadence du simulateur = 5 min). Ce coefficient doit être adapté si la cadence change.
- **Détection offline** : le LWT MQTT publie `offline` sur `status` si l'ESP32 se déconnecte brutalement. Le backend crée une alerte `OFFLINE` à la réception.
- **Choix Time Series vs standard** : collection standard avec index composé `{ deviceId: 1, timestamp: -1 }` et `{ zone: 1, timestamp: -1 }` pour un volume de ~6000 mesures. Time Series serait pertinent en production avec TTL.

### 8.3 Côté ESP32 et MQTT

- **Driver CP210x** : l'ESP32 n'était pas détecté par Arduino IDE (point d'exclamation jaune dans le Gestionnaire de périphériques). Solution : installer le driver Silicon Labs CP210x via `pnputil`.
- **Upload instable** : erreur `IndexError: index out of range` dans `esptool`. Solution : baisser la vitesse d'upload à 115200 bauds.
- **TLS vers EMQX Cloud** : le `WiFiClientSecure` de l'ESP32 core 3.x n'expose pas `setHostname()` et `setBufferSizes()`. Le certificat CA DigiCert Global Root G2 est chargé via `setCACert(CA_CERT)`. Le SNI est envoyé automatiquement par `client.connect(MQTT_HOST, ...)`.
- **Synchronisation NTP** : le port UDP 123 peut être bloqué sur un partage de connexion. Solution : tenter NTP puis forcer manuellement l'heure à `2026-01-01` pour que la vérification TLS du certificat passe.
- **`rc=-2` (MQTT_CONNECT_FAILED)** : échec de la couche TCP/TLS. Causes possibles identifiées : SNI non envoyé (core ESP32 3.x), port 8883 bloqué par le partage de connexion `test`, ou certificat CA inadapté. Piste de résolution : rétrograder le core ESP32 vers 2.0.17 ou utiliser un Wi-Fi standard (box/routeur) au lieu d'un partage de connexion.