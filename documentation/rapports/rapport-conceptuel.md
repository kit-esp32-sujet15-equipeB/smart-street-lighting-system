# Rapport Conceptuel — Smart Street Lighting System

## 1. Architecture générale

Le système repose sur une architecture distribuée en 5 couches :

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

### 1.1 Rôle de chaque couche

| Couche | Rôle | Technologie |
|---|---|---|
| **Capteur / Actionneur** | Mesure la luminosité, commande la LED, publie les mesures | ESP32 + Wi-Fi |
| **Transport MQTT** | Achemine les messages entre l'ESP32 et le backend | EMQX Cloud Serverless (TLS 8883) |
| **Backend** | Reçoit les mesures, les stocke, expose l'API REST et Socket.IO, publie les commandes | Node.js + Express + MQTT.js |
| **Persistance** | Stocke les mesures, lampadaires, alertes, audit, utilisateurs | MongoDB Atlas |
| **Frontend** | Affiche les données, permet les commandes, temps réel | React 19 + Vite 8 + Recharts + Socket.IO client |

### 1.2 Flux de données (vue conceptuelle)

1. **Montée (capteur → UI)** : ESP32 → MQTT → Backend → MongoDB → Socket.IO → React
2. **Descente (UI → actionneur)** : React → REST → Backend → MQTT → ESP32 → LED

---

## 2. Diagramme de cas d'utilisation

### 2.1 Acteurs

- **ADMIN** : accès complet
- **USER** : accès restreint à sa zone

### 2.2 Cas d'utilisation

```
                 ┌──────────────────────────────────────┐
                 │        Smart Street Lighting         │
                 │                                      │
   ┌────────┐    │  (Se connecter)                      │
   │ ADMIN  │────┼──► (Voir dashboard)                  │
   └────────┘    │  (Voir détail lampadaire)            │
        │        │  (Commander ON/OFF)                 │
        │        │  (Voir alertes)                     │
        │        │  (Acquitter alerte) ──────┐         │
        │        │  (Voir énergie)            │         │
        │        │  (Gérer utilisateurs)      │         │
        │        │  (Gérer lampadaires)       │         │
        │        │  (Voir audit)              │         │
        │        │                            │         │
   ┌────────┐    │  (Voir dashboard)          │         │
   │  USER  │────┼──► (Voir détail)           │         │
   └────────┘    │  (Commander ses lampadaires)│         │
                 │  (Voir alertes de sa zone) │         │
                 └────────────────────────────┼─────────┘
                                              │
                                    ┌─────────▼────────┐
                                    │  Contrôle d'accès │
                                    │  (JWT + rôles)    │
                                    └───────────────────┘
```

> 📌 Le diagramme détaillé (PlantUML / draw.io) est dans `documentation/diagrammes/cas-utilisation.png`.

---

## 3. Diagramme de séquence — Mesure (montée)

```
ESP32        Broker MQTT       Backend Node.js      MongoDB       Socket.IO       React
  │               │                   │                │              │              │
  │──publish─────►│                   │                │              │              │
  │  telemetry    │──message─────────►│                │              │              │
  │               │                   │──insert───────►│              │              │
  │               │                   │  measurement   │              │              │
  │               │                   │◄──ok───────────│              │              │
  │               │                   │──update lamp──►│              │              │
  │               │                   │◄──ok───────────│              │              │
  │               │                   │──emit──────────┼─────────────►│              │
  │               │                   │  measurement:new              │──event──────►│
  │               │                   │                │              │              │──maj state
```

**Explication** :
1. L'ESP32 publie un message JSON sur le topic `telemetry`.
2. Le broker le transmet au backend abonné.
3. Le backend valide, insère dans `measurements` et met à jour `lamps`.
4. Le backend émet un événement Socket.IO `measurement:new`.
5. Le frontend React met à jour l'état sans rafraîchissement.

> 📌 Diagramme détaillé : `documentation/diagrammes/sequence-mesure.png`.

---

## 4. Diagramme de séquence — Commande (descente)

```
React        Backend Node.js       Broker MQTT       ESP32          LED
  │               │                    │               │              │
  │──POST────────►│                    │               │              │
  │  /command     │──vérif JWT/rôle────│               │              │
  │               │──vérif propriété───│               │              │
  │               │──publish──────────►│               │              │
  │               │  command           │──message─────►│              │
  │               │                    │               │──ON/OFF──────►│
  │               │                    │               │◄──état LED────│
  │               │                    │               │──publish─────►│
  │               │◄──message──────────│               │  telemetry    │
  │               │──update lamp───────│               │              │
  │               │──emit lamp:update──│               │              │
  │◄──200 OK──────│                    │               │              │
```

**Explication** :
1. L'utilisateur clique sur ON/OFF dans React → `POST /api/lamps/:id/command`.
2. Le backend vérifie le JWT, le rôle et la propriété du lampadaire.
3. Le backend publie la commande sur `command`.
4. L'ESP32 reçoit la commande, change l'état de la LED.
5. L'ESP32 publie l'état mis à jour sur `telemetry`.
6. Le backend met à jour le lampadaire et émet `lamp:update`.
7. React reçoit la confirmation et met à jour l'UI.

> 📌 Diagramme détaillé : `documentation/diagrammes/sequence-commande.png`.

---

## 5. Diagramme de classes (modèle de données)

```
┌─────────────┐       ┌─────────────┐       ┌──────────────────┐
│    User     │       │    Lamp     │       │   Measurement    │
├─────────────┤       ├─────────────┤       ├──────────────────┤
│ _id         │       │ _id         │       │ _id              │
│ email       │       │ deviceId    │       │ deviceId         │
│ password    │       │ name        │       │ timestamp        │
│ name        │       │ zone        │       │ source           │
│ role        │◄──────│ owner       │       │ luminosity       │
│ zone        │ 1..*  │ mode        │       │ lampState        │
└─────────────┘       │ threshold   │       │ mode             │
                      │ state       │       │ fault            │
                      │ fault       │       │ zone             │
                      │ powerWatts  │       └──────────────────┘
                      └─────────────┘
                             │
                             │ 1..*
                             ▼
                      ┌─────────────┐       ┌──────────────────┐
                      │   Alert     │       │   AuditLog       │
                      ├─────────────┤       ├──────────────────┤
                      │ _id         │       │ _id              │
                      │ deviceId    │       │ userId           │
                      │ type        │       │ action           │
                      │ message     │       │ target           │
                      │ timestamp   │       │ details          │
                      │ acknowledged│       │ timestamp        │
                      │ acknowledgedBy│     │ ip               │
                      └─────────────┘       └──────────────────┘

                      ┌──────────────────┐
                      │  EnergySaving    │
                      ├──────────────────┤
                      │ _id              │
                      │ deviceId         │
                      │ date             │
                      │ hoursOn          │
                      │ energyConsumedWh │
                      │ energyPermanentWh│
                      │ savedWh          │
                      │ savingsPercent   │
                      └──────────────────┘
```

### 5.1 Relations

- **User 1..* Lamp** : un utilisateur peut posséder plusieurs lampadaires (`owner` est une référence vers `User`).
- **Lamp 1..* Measurement** : un lampadaire génère de nombreuses mesures (`deviceId` référence).
- **Lamp 1..* Alert** : un lampadaire peut générer plusieurs alertes.
- **User 1..* AuditLog** : un utilisateur génère plusieurs entrées d'audit.
- **Lamp 1..* EnergySaving** : un lampadaire a plusieurs statistiques journalières.

> 📌 Diagramme détaillé : `documentation/diagrammes/classes.png`.

---

## 6. Modélisation des collections et index

### 6.1 Collections

| Collection | Champs principaux | Index |
|---|---|---|
| `users` | `_id`, `email`, `password` (bcrypt), `name`, `role`, `zone` | `email` unique |
| `lamps` | `_id`, `deviceId`, `name`, `zone`, `mode`, `threshold`, `state`, `fault`, `owner`, `powerWatts` | `deviceId` unique |
| `measurements` | `_id`, `deviceId`, `timestamp`, `source`, `luminosity`, `lampState`, `mode`, `fault`, `zone` | `{ deviceId: 1, timestamp: -1 }`, `{ zone: 1, timestamp: -1 }` |
| `alerts` | `_id`, `deviceId`, `type`, `message`, `timestamp`, `acknowledged`, `acknowledgedBy` | `{ deviceId: 1, timestamp: -1 }` |
| `audit_logs` | `_id`, `userId`, `action`, `target`, `details`, `timestamp`, `ip` | `{ timestamp: -1 }` |
| `energy_savings` | `_id`, `deviceId`, `date`, `hoursOn`, `energyConsumedWh`, `energyPermanentWh`, `savedWh`, `savingsPercent` | `{ deviceId: 1, date: -1 }` |

### 6.2 Justification des index composés

- `{ deviceId: 1, timestamp: -1 }` : toutes les requêtes de mesures filtrent par `deviceId` et trient par `timestamp` décroissant (dernière mesure en premier).
- `{ zone: 1, timestamp: -1 }` : requêtes de statistiques par zone.

### 6.3 Choix Time Series vs collection standard

Le projet utilise une **collection standard** avec index composé plutôt qu'une collection Time Series :
- Volume actuel : ~6000 mesures (simulateur 7 jours).
- Time Series impose des limites (pas d'update/delete simples, restrictions).
- Time Series serait pertinent en production (millions de mesures) avec TTL (`expireAfterSeconds`).

> 📌 Schéma détaillé : `documentation/diagrammes/collections-index.png`.

---

## 7. Choix de conception

### 7.1 Frontend

| Choix | Justification |
|---|---|
| **React + Vite** | Rapide, moderne, hot reload, build optimisé |
| **React Router DOM** | Routage déclaratif, routes protégées par rôle |
| **Axios** | Intercepteurs pour ajouter le token JWT automatiquement |
| **Recharts** | Graphiques déclaratifs, compatibles React, responsive |
| **Socket.IO client** | Temps réel + fallback polling |
| **CSS Grid + Flexbox** | Responsive sans librairie externe |
| **Switch mock/réel** (`VITE_USE_MOCK`) | Développement sans attendre le backend |

### 7.2 Backend

| Choix | Justification |
|---|---|
| **Node.js + Express** | Écosystème riche, rapide à développer |
| **Mongoose** | ODM MongoDB, validation des schémas |
| **Socket.IO** | Temps réel bidirectionnel |
| **MQTT.js** | Client MQTT compatible EMQX |
| **JWT + bcrypt** | Sécurité standard |
| **express-validator** | Validation des entrées |
| **Middleware d'audit** | Traçabilité des actions sensibles |

### 7.3 Persistance

| Choix | Justification |
|---|---|
| **MongoDB Atlas** | Base cloud gratuite, accessible partout |
| **Collection standard + index composé** | Simple, adapté au volume, pas de contrainte Time Series |
| **Références (`owner`, `deviceId`)** | Pas d'imbrication : volume élevé pour `measurements`, `owner` peut changer |
| **Agrégations `$match`/`$group`/`$bucket`** | Calcul de l'énergie, répartition par luminosité, stats par zone |

### 7.4 Firmware ESP32

| Choix | Justification |
|---|---|
| **PubSubClient** | Client MQTT léger et standard sur ESP32 |
| **ArduinoJson** | Sérialisation JSON simple |
| **LWT** | Détection offline automatique par le broker |
| **Reconnexion non bloquante (`millis()`)** | Le loop reste réactif |
| **Mode simulé (`USE_SIMULATED_SENSOR`)** | Accepté par le sujet, permet de développer sans LDR |
| **Synchronisation NTP + forçage manuel** | TLS nécessite une horloge valide |

### 7.5 Sécurité

| Choix | Justification |
|---|---|
| **bcrypt (`saltRounds = 10`)** | Hash robuste des mots de passe |
| **JWT (expiration 1 h)** | Authentification sans état |
| **`authorize(role)`** | Contrôle d'accès par rôle |
| **Contrôle de propriété** | Un USER ne commande que ses lampadaires |
| **Audit log** | Traçabilité des actions sensibles |
| **`.env` hors Git** | Pas de fuite de secrets |

---

## 8. Contrat API (résumé)

Le contrat complet est dans `documentation/contrat-api.md`. En résumé :

### 8.1 Endpoints principaux

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/api/auth/login` | Public |
| GET | `/api/lamps` | ADMIN/USER |
| POST | `/api/lamps/:id/command` | ADMIN/USER |
| GET | `/api/measurements` | ADMIN/USER |
| GET | `/api/alerts` | ADMIN/USER |
| GET | `/api/stats/energy` | ADMIN |
| GET | `/api/audit` | ADMIN |

### 8.2 Événements Socket.IO

| Événement | Payload |
|---|---|
| `measurement:new` | `Measurement` |
| `alert:new` | `Alert` |
| `lamp:update` | `Lamp` |

### 8.3 Format des messages MQTT

```json
{
  "deviceId": "lamp-01",
  "timestamp": "2026-01-15T18:30:00Z",
  "source": "simulated",
  "luminosity": 12.5,
  "lampState": "ON",
  "mode": "auto",
  "fault": null
}
```

---

## 9. Conclusion

L'architecture retenue (ESP32 → MQTT → Backend → MongoDB → React) répond aux exigences du sujet 15 :
- **Découplage** entre le capteur et l'application (via MQTT)
- **Temps réel** (Socket.IO + fallback polling)
- **Persistance** adaptée au volume (collection standard + index composé)
- **Sécurité** multicouche (JWT, bcrypt, rôles, audit)
- **Preuve chiffrée** de l'économie d'énergie (agrégations MongoDB)