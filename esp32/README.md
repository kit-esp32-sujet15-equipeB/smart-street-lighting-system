# ESP32 Firmware — Sujet 15 Smart Street Lighting

## Topics MQTT

| Topic | Direction | Description |
|---|---|---|
| kit-esp32/15/A/<wiam-hafsa>/telemetry | ESP32 → Backend | Mesures (luminosité, état lampe, source) |
| kit-esp32/15/A/<wiam-hafsa>/command | Backend → ESP32 | Commandes (ON/OFF, mode, seuil) |
| kit-esp32/15/A/<wiam-hafsa>/status | ESP32 → Backend | LWT online/offline |
| kit-esp32/15/A/<wiam-hafsa>/fault | ESP32 → Backend | Pannes simulées |

## Format JSON minimum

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