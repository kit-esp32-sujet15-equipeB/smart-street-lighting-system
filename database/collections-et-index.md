# Collections et Index — Smart Street Lighting (Sujet 15)

## Choix : Collection standard vs Time Series

**Décision** : Collection standard `measurements` avec index composé.

**Justification** : Les collections Time Series de MongoDB ont des limitations
(pas d'update/delete simples, pas de transactions, pas de TTL flexible).
Pour un projet étudiant avec des besoins CRUD ponctuels sur les mesures,
une collection standard avec index composé offre plus de flexibilité tout
en maintenant de bonnes performances de lecture. Les requêtes principales
filtrent par `deviceId` et trient par `timestamp` décroissant, ce que
l'index composé `{ deviceId: 1, timestamp: -1 }` couvre efficacement.

## Collections

### `users`
| Champ | Type | Description |
|---|---|---|
| email | String (unique) | Email de connexion |
| password | String | Hash bcrypt (saltRounds=10) |
| name | String | Nom affiché |
| role | Enum ADMIN/USER | Rôle |
| zone | String | Zone assignée (USER) |

### `lamps`
| Champ | Type | Description |
|---|---|---|
| deviceId | String (unique) | Identifiant ESP32 |
| name | String | Nom du lampadaire |
| zone | String | Zone géographique |
| mode | Enum auto/manual | Mode de fonctionnement |
| threshold | Number | Seuil de luminosité (lux) |
| state | Enum ON/OFF | État courant |
| fault | Enum null/lamp_failure/sensor_failure | Panne |
| powerWatts | Number | Puissance (W) pour calcul énergie |
| owner | ObjectId → User | Propriétaire (USER) |
| lastSeen | Date | Dernière télémétrie reçue |

### `measurements`
| Champ | Type | Description |
|---|---|---|
| deviceId | String | Référence au lampadaire |
| timestamp | Date | Horodatage de la mesure |
| source | Enum real/simulated | Origine de la donnée |
| luminosity | Number | Luminosité mesurée (lux) |
| lampState | Enum ON/OFF | État de la lampe à cet instant |
| mode | Enum auto/manual | Mode à cet instant |
| fault | String/null | Panne éventuelle |
| zone | String | Zone (dénormalisée pour agrégations) |

### `alerts`
| Champ | Type | Description |
|---|---|---|
| deviceId | String | Lampadaire concerné |
| type | Enum OFFLINE/FAULT/THRESHOLD | Type d'alerte |
| message | String | Description lisible |
| timestamp | Date | Date de création |
| acknowledged | Boolean | Acquittée ou non |
| acknowledgedBy | ObjectId → User | Admin ayant acquitté |

### `audit_logs`
| Champ | Type | Description |
|---|---|---|
| userId | ObjectId → User | Auteur de l'action |
| action | String | Type d'action (CREATE_LAMP, COMMAND_LAMP...) |
| target | String | Cible (deviceId ou id) |
| details | Mixed | Détails (body de la requête) |
| timestamp | Date | Date de l'action |
| ip | String | IP source |

### `energy_savings`
| Champ | Type | Description |
|---|---|---|
| deviceId | String | Lampadaire |
| date | Date | Jour concerné |
| hoursOn | Number | Heures d'allumage |
| energyConsumedWh | Number | Énergie consommée (Wh) |
| energyPermanentWh | Number | Énergie si allumé 24h (Wh) |
| savedWh | Number | Énergie économisée (Wh) |
| savingsPercent | Number | Pourcentage économisé |

## Index

| Collection | Index | Justification |
|---|---|---|
| measurements | `{ deviceId: 1, timestamp: -1 }` | Toutes les requêtes filtrent par deviceId et trient par timestamp décroissant |
| measurements | `{ zone: 1, timestamp: -1 }` | Statistiques par zone |
| lamps | `{ deviceId: 1 }` (unique) | Recherche rapide par deviceId |
| alerts | `{ deviceId: 1, acknowledged: 1 }` | Filtrer les alertes non acquittées |
| energy_savings | `{ deviceId: 1, date: -1 }` | Statistiques énergétiques par jour |
| users | `{ email: 1 }` (unique) | Login rapide |

## Pipelines d'agrégation

### 1. Économie d'énergie par jour (`$match` + `$group` + `$project`)

```javascript
db.measurements.aggregate([
  { $match: { deviceId: "lamp-01", timestamp: { $gte: start, $lte: end } } },
  { $group: {
      _id: "$deviceId",
      hoursOn: { $sum: { $cond: [{ $eq: ["$lampState", "ON"] }, 5/3600, 0] } },
      avgLuminosity: { $avg: "$luminosity" }
  }},
  { $project: {
      hoursOn: 1,
      energyConsumedWh: { $multiply: ["$hoursOn", 10] },
      energyPermanentWh: 240,
      savedWh: { $subtract: [240, { $multiply: ["$hoursOn", 10] }] },
      savingsPercent: {
        $multiply: [
          { $divide: [{ $subtract: [240, { $multiply: ["$hoursOn", 10] }] }, 240] },
          100
        ]
      }
  }}
]);