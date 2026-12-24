# Rapport Fonctionnel — Smart Street Lighting System

## 1. Présentation du projet

### 1.1 Contexte

L'éclairage public représente une part importante de la consommation énergétique des villes. La majorité des lampadaires actuels fonctionnent selon des horaires fixes ou restent allumés en permanence, sans tenir compte de la luminosité réelle ni de la présence d'usagers. Cette situation génère un gaspillage énergétique considérable.

Le projet **Smart Street Lighting System** propose une solution d'éclairage public intelligent basée sur l'Internet des Objets (IoT). Chaque lampadaire est équipé d'un microcontrôleur ESP32 connecté au réseau, capable de mesurer la luminosité ambiante, de commander une LED et de communiquer avec un serveur central via MQTT.

### 1.2 Objectif

L'objectif du système est de :

1. **Automatiser l'allumage/extinction** des lampadaires selon la luminosité ambiante (mode automatique) ou selon les commandes d'un opérateur (mode manuel).
2. **Superviser l'état du parc** de lampadaires en temps réel depuis une interface web.
3. **Détecter les pannes et les déconnexions** et générer des alertes.
4. **Quantifier l'économie d'énergie** réalisée par rapport à un éclairage permanent (allumé 24h/24).
5. **Tracer les actions sensibles** dans un journal d'audit.

### 1.3 Problématique

Comment concevoir un système d'éclairage public capable de :
- s'adapter automatiquement aux conditions de luminosité,
- être contrôlé à distance par des opérateurs,
- alerter en cas de panne ou de déconnexion,
- et **prouver chiffres à l'appui** l'économie d'énergie réalisée ?

---

## 2. Acteurs et rôles

Le système distingue deux types d'acteurs :

| Acteur | Description | Droits |
|---|---|---|
| **ADMIN** | Administrateur du système | Accès complet : gestion des utilisateurs, des lampadaires, des seuils, consultation de l'audit et des statistiques d'énergie |
| **USER** | Utilisateur / opérateur | Accès restreint : consultation des lampadaires de sa zone, commande des lampadaires autorisés, consultation des alertes |

L'authentification se fait par **email + mot de passe**. Un token JWT est délivré à la connexion et utilisé pour toutes les requêtes.

---

## 3. Fonctionnalités par rôle

### 3.1 Fonctionnalités communes (ADMIN et USER)

| Fonctionnalité | Description |
|---|---|
| **Connexion / Déconnexion** | Authentification par email et mot de passe |
| **Tableau de bord** | Liste des lampadaires avec état (ON/OFF), luminosité, mode, seuil, badge REAL/SIMULATED |
| **Détail d'un lampadaire** | Graphique de luminosité sur 24 h, état, commandes ON/OFF/AUTO/MANUAL |
| **Alertes** | Liste des alertes (pannes, offline, seuil) |
| **Historique** | Consultation des mesures passées |

### 3.2 Fonctionnalités réservées à l'ADMIN

| Fonctionnalité | Description |
|---|---|
| **Gestion des utilisateurs** | Liste des utilisateurs, rôles, zones |
| **Gestion des lampadaires** | Création, modification, suppression |
| **Modification des seuils** | Ajustement du seuil de luminosité par lampadaire |
| **Acquittement des alertes** | Marquer une alerte comme traitée |
| **Journal d'audit** | Consultation de toutes les actions sensibles |
| **Page Énergie** | Statistiques d'économie d'énergie (kWh, %, graphique) |

### 3.3 Fonctionnalités réservées au USER

| Fonctionnalité | Description |
|---|---|
| **Commande de ses lampadaires** | Le USER ne peut commander que les lampadaires dont il est propriétaire ou qui sont dans sa zone |
| **Consultation de ses alertes** | Le USER ne voit que les alertes liées à ses lampadaires |

---

## 4. Scénarios d'utilisation

### 4.1 Scénario ADMIN — Supervision complète

1. L'ADMIN ouvre l'application et se connecte avec `admin@smartstreet.local` / `Admin123!`.
2. Il arrive sur le **Dashboard** : il voit les **4 lampadaires** avec leur état en temps réel.
3. Il clique sur un lampadaire → **page détail** : graphique de luminosité sur 24 h, boutons Allumer / Éteindre / Mode Auto / Mode Manuel.
4. Il envoie la commande **Allumer** → la LED du lampadaire s'allume (ou l'état change dans le dashboard).
5. Il va sur **Énergie** : il voit l'économie totale (kWh, %, coût estimé), le graphique en barres par jour et le tableau détaillé par lampadaire.
6. Il va sur **Alertes** : il voit les alertes générées par le simulateur (pannes, offline) et peut les **acquitter**.
7. Il va sur **Admin → Utilisateurs** : il voit la liste des comptes, leurs rôles et zones.
8. Il va sur **Admin → Audit** : il voit toutes les actions sensibles (création, commande, modification seuil) avec date, utilisateur, cible, IP.

### 4.2 Scénario USER — Consultation et commande limitée

1. Le USER se connecte avec `user@smartstreet.local` / `User123!`.
2. Il arrive sur le **Dashboard** : il voit uniquement les lampadaires de sa zone.
3. Il clique sur un lampadaire de sa zone → **page détail** : il peut envoyer ON/OFF.
4. S'il tente d'accéder à `/admin/users` ou `/energy` → il est **redirigé vers `/dashboard`** (ProtectedRoute).
5. S'il tente de commander un lampadaire hors de sa zone → les boutons sont **désactivés** côté UI, et le backend renvoie **403 Forbidden**.
6. Il va sur **Alertes** : il voit uniquement les alertes de ses lampadaires (pas de bouton Acquitter).

### 4.3 Scénario automatique — Mode auto

1. Le lampadaire est en mode `auto` avec un seuil de 15 lux.
2. L'ESP32 publie une mesure toutes les 5 s sur le topic `telemetry` avec `luminosity` et `lampState`.
3. Si `luminosity < 15` → l'ESP32 allume la LED (`lampState = ON`).
4. Si `luminosity ≥ 15` → l'ESP32 éteint la LED (`lampState = OFF`).
5. Le backend reçoit la mesure, l'insère dans MongoDB, met à jour le lampadaire et émet un événement Socket.IO `measurement:new`.
6. Le Dashboard se met à jour **sans rafraîchissement** (temps réel).

### 4.4 Scénario panne — Alerte FAULT

1. Le simulateur (ou l'ESP32) publie une mesure avec `fault: "lamp_failure"`.
2. Le backend détecte le champ `fault` non nul, crée une alerte `FAULT` dans la collection `alerts` et émet `alert:new`.
3. L'ADMIN voit l'alerte sur la page **Alertes** et peut l'acquitter.
4. L'état du lampadaire passe à `fault: "lamp_failure"` dans le Dashboard.

### 4.5 Scénario offline — Alerte OFFLINE

1. L'ESP32 se déconnecte brutalement (coupure Wi-Fi, batterie, etc.).
2. Le broker MQTT publie `offline` sur le topic `status` (LWT configuré).
3. Le backend reçoit `offline` et crée une alerte `OFFLINE`.
4. Si aucune télémétrie n'est reçue pendant plus de 30 s, le backend crée aussi une alerte `OFFLINE`.
5. L'ADMIN voit l'alerte sur la page **Alertes**.

---

## 5. Règles de gestion

### 5.1 Seuil d'allumage

- Chaque lampadaire a un **seuil** (`threshold`, en lux), configurable par l'ADMIN.
- En mode `auto`, le lampadaire s'allume si `luminosity < threshold`, sinon il s'éteint.
- Valeur par défaut : **15 lux**.

### 5.2 Modes de fonctionnement

| Mode | Comportement |
|---|---|
| `auto` | Le lampadaire s'allume/éteint automatiquement selon la luminosité et le seuil |
| `manual` | Le lampadaire reste dans l'état commandé par l'opérateur (ON ou OFF), sans logique automatique |

### 5.3 Commandes valides

Seules les commandes suivantes sont acceptées par l'ESP32 et le backend :
- `ON` : allumer la LED
- `OFF` : éteindre la LED
- `MODE:AUTO` : passer en mode automatique
- `MODE:MANUAL` : passer en mode manuel

Toute autre commande est **ignorée** (ESP32) ou **rejetée** (backend, 400 Bad Request).

### 5.4 Pannes simulées

Le simulateur injecte **2 % de pannes** (`fault: "lamp_failure"`) dans les mesures publiées. Ces pannes déclenchent des alertes `FAULT`.

### 5.5 Détection offline

- **LWT MQTT** : si l'ESP32 se déconnecte brutalement, le broker publie `offline` sur `status`.
- **Timeout télémétrie** : si aucune mesure n'est reçue pendant plus de **30 s**, le backend crée une alerte `OFFLINE`.

### 5.6 Contrôle d'accès

- **USER** : ne peut commander que les lampadaires dont il est `owner` ou qui sont dans sa `zone`.
- **ADMIN** : peut commander tous les lampadaires.
- **Routes admin** : accessibles uniquement à l'ADMIN (`authorize('ADMIN')`).

### 5.7 Journal d'audit

Toute action sensible est enregistrée dans `audit_logs` :
- Création / modification / suppression d'un lampadaire
- Envoi d'une commande
- Modification d'un seuil
- Acquittement d'une alerte

Chaque entrée contient : `userId`, `action`, `target`, `details`, `timestamp`, `ip`.

### 5.8 Estimation de l'énergie économisée

- **Énergie consommée** : `P × T_on` (P = puissance en W, T_on = durée d'allumage en h)
- **Énergie permanente** : `P × 24 × D` (D = nombre de jours)
- **Énergie économisée** : `Énergie permanente − Énergie consommée`
- **Pourcentage** : `(Énergie économisée / Énergie permanente) × 100`

Avec `P = 10 W` par défaut.

---

## 6. Contraintes et limites

### 6.1 Contraintes techniques

- **Wi-Fi 2.4 GHz obligatoire** pour l'ESP32 (pas de 5 GHz).
- **Broker MQTT** : EMQX Cloud Serverless (TLS sur port 8883).
- **MongoDB Atlas** : cluster M0 gratuit, base `smart_street_lighting`.
- **Node.js 18+** pour le backend, **Node.js 18+** pour le frontend.

### 6.2 Limites connues

- **Mode simulé** : en l'absence de capteur LDR physique, la luminosité est simulée (`source: "simulated"`). Le badge SIMULATED sur l'interface permet de distinguer les mesures simulées des mesures réelles.
- **Cadence de mesure** : le simulateur publie toutes les 5 minutes ; en conditions réelles, la cadence serait plus rapide (5 s).
- **Puissance fixe** : tous les lampadaires simulés utilisent 10 W ; le champ `powerWatts` permet de gérer des puissances différentes.
- **Lamp-04** : ajouté pour la démonstration (4 lampadaires au total), sans mesures simulées injectées par le simulateur 7 jours. Les 3 autres (`lamp-01`, `lamp-02`, `lamp-03`) ont chacun ~2017 mesures.

---

## 7. Conclusion

Le système **Smart Street Lighting System** répond aux exigences du sujet 15 :
- Simulation de pannes (fault `lamp_failure`, alertes `FAULT` et `OFFLINE`)
- Preuve chiffrée de l'économie d'énergie (page Énergie, graphiques, pourcentage)
- Supervision temps réel (Socket.IO + fallback polling)
- Sécurité (JWT, bcrypt, rôles, contrôle de propriété, audit)
- Interface responsive (mobile et desktop)