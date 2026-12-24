# Documentation de la base de données — Smart Street Lighting System

## SGBD

- **MongoDB Atlas** (cluster M0 gratuit, région Paris eu-west-3)
- Base : `smart_street_lighting`
- URI : `mongodb+srv://<user>:<password>@cluster0.naeghmg.mongodb.net/smart_street_lighting`

## Collections

| Collection | Rôle | Document type |
|---|---|---|
| `users` | Comptes utilisateurs (ADMIN/USER) | email, password (bcrypt), name, role, zone |
| `lamps` | Lampadaires | deviceId, name, zone, mode, threshold, state, fault, powerWatts, owner |
| `measurements` | Mesures horodatées | deviceId, timestamp, source, luminosity, lampState, mode, fault, zone |
| `alerts` | Alertes (FAULT, OFFLINE, THRESHOLD) | deviceId, type, message, timestamp, acknowledged, acknowledgedBy |
| `audit_logs` | Journal d'audit | userId, action, target, details, timestamp, ip |
| `energy_savings` | Statistiques énergétiques journalières | deviceId, date, hoursOn, energyConsumedWh, energyPermanentWh, savedWh, savingsPercent |

## Index composés

```javascript
db.measurements.createIndex({ deviceId: 1, timestamp: -1 });
db.measurements.createIndex({ zone: 1, timestamp: -1 });
db.lamps.createIndex({ deviceId: 1 }, { unique: true });
db.alerts.createIndex({ deviceId: 1, acknowledged: 1 });
db.energy_savings.createIndex({ deviceId: 1, date: -1 });
db.users.createIndex({ email: 1 }, { unique: true });