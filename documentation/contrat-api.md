# Contrat API — Frontend ↔ Backend

## Base URL
- Dev : http://localhost:5000/api
- Auth : header `Authorization: Bearer <jwt>`

## Format réponse
Succès : { "success": true, "data": <payload>, "message": "..." }
Erreur  : { "success": false, "data": null, "message": "..." }

## Endpoints

### Auth
POST /auth/register   body: { email, password, name }  → 201 { user, token }
POST /auth/login      body: { email, password }        → 200 { user, token }

### Lamps
GET    /lamps                → 200 [ Lamp ]
POST   /lamps                (ADMIN) body: { deviceId, name, zone, threshold, mode, owner }
PUT    /lamps/:id            (ADMIN) body: { name?, zone?, threshold?, mode?, owner? }
DELETE /lamps/:id            (ADMIN)
POST   /lamps/:id/command    body: { command: "ON"|"OFF"|"MODE:AUTO"|"MODE:MANUAL" }

### Measurements
GET /measurements?from=&to=&deviceId=  → 200 [ Measurement ]
GET /measurements/latest               → 200 [ Measurement ]

### Alerts
GET /alerts                    → 200 [ Alert ]
PUT /alerts/:id/ack  (ADMIN)   → 200 Alert

### Stats
GET /stats/energy?deviceId=&from=&to=  (ADMIN) → 200 [ EnergyStat ]

### Audit
GET /audit  (ADMIN) → 200 [ AuditLog ]

## Objets

### User
{ _id, email, name, role: "ADMIN"|"USER", zone }

### Lamp
{ _id, deviceId, name, zone, mode: "auto"|"manual", threshold, state: "ON"|"OFF",
  fault: null|"lamp_failure"|"sensor_failure", owner }

### Measurement
{ _id, deviceId, timestamp, source: "real"|"simulated", luminosity,
  lampState: "ON"|"OFF", mode, fault }

### Alert
{ _id, deviceId, type: "OFFLINE"|"FAULT"|"THRESHOLD", message, timestamp,
  acknowledged, acknowledgedBy }

### EnergyStat
{ deviceId, date, hoursOn, energyConsumedWh, energyPermanentWh, savedWh, savingsPercent }

## Socket.IO
Événements serveur → client :
- "measurement:new"  payload: Measurement
- "alert:new"        payload: Alert
- "lamp:update"      payload: Lamp