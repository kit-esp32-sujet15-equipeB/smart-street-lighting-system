# Photos du prototype — Smart Street Lighting System

## Matériel utilisé

| Composant | Rôle |
|---|---|
| ESP32 DevKit (ESP32-D0WD) | Microcontrôleur + Wi-Fi |
| 4 LEDs (jaune, jaune, rouge, orange) | Actionneurs commandés à distance |
| Résistances 220Ω | Protection des LEDs |
| **LDR (photorésistance)** | Capteur de luminosité réel |
| Résistance 10 kΩ | Diviseur de tension pour le LDR |
| Breadboard | Prototypage |
| Câbles Dupont | Connexions |
| Câble USB | Alimentation + flashage |

## Câblage LEDs

```
ESP32 GPIO 2  ──── [Résistance 220Ω] ──── LED patte longue (+)
                                          LED patte courte (-) ──── ESP32 GND
```

- GPIO 2 → résistance 220Ω → patte longue de la LED
- Patte courte de la LED → GND de l'ESP32

## Câblage LDR (capteur de luminosité réel)

```
3V3 ESP32 ──── LDR ────┬──── GPIO 34 ESP32
                       │
                    [10kΩ]
                       │
                      GND
```

- LDR entre **3V3** et **GPIO 34**
- Résistance **10 kΩ** entre **GPIO 34** et **GND**
- Point milieu → **GPIO 34** (entrée analogique)
- Firmware : `#define USE_SIMULATED_SENSOR false` pour utiliser le LDR réel

## Sécurité physique

- Aucune partie métallique exposée
- Pas de court-circuit possible (résistances en série)
- Alimentation par USB (5V isolé)
- Câbles rangés et maintenus

## Photos

| Fichier | Description |
|---|---|
| `Photo1.png` | Vue d'ensemble du prototype (ESP32 + breadboard + 4 LEDs + LDR) |
| `Photo2-1.png` | Zoom câblage (1/2) : LEDs + résistances |
| `Photo2-2.png` | Zoom câblage (2/2) : LDR + résistance 10kΩ |
| `Photo3-1.png` | **Mode LDR réel** : luminosité 0 lux (LDR masqué) → tous les lampadaires s'allument automatiquement (mode `auto`) |
| `Photo3-2.png` | LED 1 allumée depuis le dashboard (commande ON) |
| `Photo3-3.png` | LED 2 allumée depuis le dashboard (commande ON) |
| `Photo3-4.png` | LED 3 allumée depuis le dashboard (commande ON) |
| `Photo3-5.png` | LED 4 allumée depuis le dashboard (commande ON) |
| `Photo3-6.png` | Les 4 LEDs allumées simultanément |
| `Photo4.png` | Support / fixation de l'ESP32 sur la breadboard (câblage rangé, sécurité physique) |

## Scénarios démontrés

1. **Mode LDR réel (Photo3-1)** : le capteur LDR mesure une luminosité de **0 lux** (obscurité ou LDR masqué). En mode `auto` avec seuil 15 lux, tous les lampadaires s'allument automatiquement. Le firmware utilise `USE_SIMULATED_SENSOR false` et lit la valeur analogique sur GPIO 34.
2. **Commande manuelle individuelle (Photo3-2 à Photo3-5)** : chaque LED s'allume individuellement depuis le dashboard → `POST /api/lamps/:id/command` avec `{"command":"ON"}`.
3. **Commande globale (Photo3-6)** : les 4 LEDs s'allument en même temps.
4. **Support et câblage (Photo4)** : l'ESP32 est fixé sur la breadboard, les câbles sont rangés et maintenus, aucune partie métallique n'est exposée.