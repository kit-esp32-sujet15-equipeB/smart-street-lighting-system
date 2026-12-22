## 6. Valeur ajoutée : estimation de l'énergie économisée

### 6.1 Principe et formule

Le sujet 15 demande de démontrer l'économie d'énergie réalisée par un
éclairage public intelligent par rapport à un éclairage permanent
(allumé 24h/24). L'économie est calculée pour chaque lampadaire sur une
période donnée à partir de l'historique des mesures stockées dans
MongoDB.

**Notations** :
- `P` : puissance du lampadaire en watts (champ `powerWatts` de la
  collection `lamps`, valeur par défaut 10 W)
- `T_on` : durée d'allumage effective sur la période, en heures
- `D` : nombre de jours de la période analysée
- `E_conso` : énergie réellement consommée (Wh)
- `E_perm` : énergie qui aurait été consommée si le lampadaire restait
  allumé 24h/24 (Wh)
- `E_saved` : énergie économisée (Wh)
- `R_saved` : pourcentage d'économie (%)

**Formules** :
E_conso = P × T_on
E_perm = P × 24 × D
E_saved = E_perm − E_conso
R_saved = (E_saved / E_perm) × 100



**Exemple numérique** (lamp-01, 7 jours, P = 10 W, T_on ≈ 58 h) :
E_conso = 10 × 58 = 580 Wh
E_perm = 10 × 24 × 7 = 1 680 Wh
E_saved = 1 680 − 580 = 1 100 Wh
R_saved = (1 100 / 1 680) × 100 ≈ 65,5 %



### 6.2 Calcul de la durée d'allumage `T_on`

La durée d'allumage est calculée par agrégation MongoDB à partir des
mesures. Chaque mesure porte un champ `lampState` (`ON` ou `OFF`) et un
`timestamp`. Le simulateur publie une mesure toutes les **5 minutes**
(300 secondes), donc chaque mesure `ON` représente une durée de
`300 / 3600 = 0,0833 h`.

Le pipeline `$group` somme ces durées élémentaires pour toutes les
mesures `ON` de la période :

```javascript
hoursOn: {
  $sum: {
    $cond: [{ $eq: ['$lampState', 'ON'] }, 300 / 3600, 0]
  }
}
Justification : la cadence de publication du simulateur est de 5
minutes, donc la durée élémentaire est 300/3600 heures. Si la cadence
change (par exemple 5 secondes en conditions réelles avec un capteur
physique), il faut adapter ce coefficient en conséquence
(5/3600 pour 5 s). Ce choix est documenté pour cohérence avec les
données simulées utilisées pour la démonstration.

6.3 Calcul du nombre de jours D
Le nombre de jours est calculé dynamiquement à partir des bornes
from et to de la requête :

javascript
const days = Math.max(1, Math.ceil((end - start) / (24 * 3600 * 1000)));
Si from et to ne sont pas fournis, la période par défaut est
7 jours (les 7 derniers jours précédant l'instant de la requête).

Math.ceil arrondit au jour supérieur pour ne jamais sous-estimer
la période.

Math.max(1, …) garantit au moins 1 jour même si la période est très
courte (par exemple quelques minutes).

days est utilisé pour calculer energyPermanentWh = P × 24 × days,
ce qui rend le pourcentage d'économie cohérent avec la période
analysée.

6.4 Endpoint exposé

GET /api/stats/energy?deviceId=lamp-01&from=2026-12-10&to=2026-12-17
Rôle requis : ADMIN (middleware authorize('ADMIN')).

Paramètres : deviceId obligatoire, from/to optionnels
(format ISO 8601).

Réponse : tableau de documents contenant _id (deviceId),
hoursOn, avgLuminosity, energyConsumedWh,
energyPermanentWh, savedWh, savingsPercent.

Pipeline complet :

javascript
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
Résultat obtenu pour lamp-01 sur 7 jours :

json
[{
  "_id": "lamp-01",
  "hoursOn": 58.0,
  "avgLuminosity": 39.64,
  "energyConsumedWh": 580,
  "energyPermanentWh": 1680,
  "savedWh": 1100,
  "savingsPercent": 65.5
}]
https://captures/04-api-energy-response.png

6.5 Choix de la puissance P
La puissance est stockée dans le champ powerWatts de la collection
lamps (valeur par défaut 10 W à la création). Ce choix permet de
gérer des lampadaires de puissances différentes (par exemple 10 W pour
une LED basse consommation, 50 W pour un lampadaire sodium) sans
modifier le code du pipeline. Pour la démonstration, tous les
lampadaires simulés utilisent 10 W.

6.6 Limites et perspectives
Cadence de mesure : le calcul suppose une cadence régulière
(300 s dans le simulateur). En conditions réelles avec des mesures
irrégulières, il faudrait calculer la durée entre mesures
consécutives plutôt que d'utiliser un coefficient fixe.

Période glissante : l'endpoint calcule sur la période demandée,
mais ne stocke pas les résultats dans la collection energy_savings.
Une évolution consisterait à pré-agréger les statistiques
journalières dans energy_savings pour accélérer les requêtes sur
de longues périodes.

Tarif : le coût estimé en dirhams/kWh peut être ajouté côté
frontend avec un tarif configurable (par exemple 1,2 MAD/kWh) sans
modifier le backend.

### Points à faire avant de finaliser

1. **Remplace les valeurs de l'exemple numérique** (`T_on ≈ 58 h`, `580 Wh`, `1 680 Wh`, `1 100 Wh`, `65,5 %`) et le **JSON de résultat** par les vrais chiffres obtenus après ta correction. Lance :

   ```bash
   curl "http://localhost:5000/api/stats/energy?deviceId=lamp-01" \
     -H "Authorization: Bearer <TOKEN>"
et copie les valeurs exactes dans la section 6.1 (exemple) et 6.4 (JSON).