<<<<<<< HEAD
#include <WiFi.h>
#include <WiFiClientSecure.h>
#define MQTT_MAX_PACKET_SIZE 2048
=======
// ============================================================
// Smart Street Lighting System (Sujet 15)
// ESP32 + 4 LEDs + 1 photoresistance (LDR) + MQTT
// Bibliotheques : PubSubClient, ArduinoJson (v6)
// ============================================================

#include <WiFi.h>
>>>>>>> d459f10 (esp32 code)
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <time.h>
#include <sys/time.h>

<<<<<<< HEAD
// ==================== WIFI ====================
const char* WIFI_SSID     = "test";
const char* WIFI_PASSWORD = "wiam2006";

// ==================== MQTT EMQX SERVERLESS ====================
const char* MQTT_HOST     = "x1dbf0f6.aka.us-east-1.emqxsl.com";
const int   MQTT_PORT     = 8883;
const char* MQTT_USER     = "backend-kit15";
const char* MQTT_PASS     = "1234";

// ==================== TOPICS ====================
const char* TOPIC_TELEMETRY = "kit-esp32/15/B/wiam-hafsa/telemetry";
const char* TOPIC_COMMAND   = "kit-esp32/15/B/wiam-hafsa/command";
const char* TOPIC_STATUS    = "kit-esp32/15/B/wiam-hafsa/status";
const char* TOPIC_FAULT     = "kit-esp32/15/B/wiam-hafsa/fault";

const char* DEVICE_ID = "lamp-01";
#define LED_PIN 2
#define USE_SIMULATED_SENSOR true

// ==================== CERTIFICAT CA ====================
const char* CA_CERT = R"EOF(
-----BEGIN CERTIFICATE-----
MIIDjjCCAnagAwIBAgIQAzrx5qcRqaC7KGSxHQn65TANBgkqhkiG9w0BAQsFADBh
MQswCQYDVQQGEwJVUzEVMBMGA1UEChMMRGlnaUNlcnQgSW5jMRkwFwYDVQQLExB3
d3cuZGlnaWNlcnQuY29tMSAwHgYDVQQDExdEaWdpQ2VydCBHbG9iYWwgUm9vdCBH
MjAeFw0xMzA4MDExMjAwMDBaFw0zODAxMTUxMjAwMDBaMGExCzAJBgNVBAYTAlVT
MRUwEwYDVQQKEwxEaWdpQ2VydCBJbmMxGTAXBgNVBAsTEHd3dy5kaWdpY2VydC5j
b20xIDAeBgNVBAMTF0RpZ2lDZXJ0IEdsb2JhbCBSb290IEcyMIIBIjANBgkqhkiG
9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuzfNNNx7a8myaJCtSnX/RrohCgiN9RlUyfuI
2/Ou8jqJkTx65qsGGmvPrC3oXgkkRLpimn7Wo6h+4FR1IAWsULecYxpsMNzaHxmx
1x7e/dfgy5SDN67sH0NO3Xss0r0upS/kqbitOtSZpLYl6ZtrAGCSYP9PIUkY92eQ
q2EGnI/yuum06ZIya7XzV+hdG82MHauVBJVJ8zUtluNJbd134/tJS7SsVQepj5Wz
tCO7TG1F8PapspUwtP1MVYwnSlcUfIKdzXOS0xZKBgyMUNGPHgm+F6HmIcr9g+UQ
vIOlCsRnKPZzFBQ9RnbDhxSJITRNrw9FDKZJobq7nMWxM4MphQIDAQABo0IwQDAP
BgNVHRMBAf8EBTADAQH/MA4GA1UdDwEB/wQEAwIBhjAdBgNVHQ4EFgQUTiJUIBiV
5uNu5g/6+rkS7QYXjzkwDQYJKoZIhvcNAQELBQADggEBAGBnKJRvDkhj6zHd6mcY
1Yl9PMWLSn/pvtsrF9+wX3N3KjITOYFnQoQj8kVnNeyIv/iPsGEMNKSuIEyExtv4
NeF22d+mQrvHRAiGfzZ0JFrabA0UWTW98kndth/Jsw1HKj2ZL7tcu7XUIOGZX1NG
Fdtom/DzMNU+MeKNhJ7jitralj41E6Vf8PlwUHBHQRFXGU7Aj64GxJUTFy8bJZ91
8rGOmaFvE7FBcf6IKshPECBV1/MUReXgRPTqh5Uykw7+U0b6LJ3/iyK5S9kJRaTe
pLiaWN0bfVKfjllDiIGknibVb63dDcY3fe0Dkhvld1927jyNxF1WW6LZZm6zNTfl
MrY=
-----END CERTIFICATE-----
)EOF";

WiFiClientSecure espClient;
PubSubClient client(espClient);

String currentMode = "auto";
String lampState = "OFF";
float threshold = 15.0;
float luminosity = 50.0;

unsigned long lastPublish = 0;
unsigned long lastReconnectAttempt = 0;
const unsigned long PUBLISH_INTERVAL = 5000;
const unsigned long RECONNECT_INTERVAL = 5000;

// ==================== FORCAGE MANUEL DE L'HEURE ====================
void setTimeManually() {
  struct tm timeinfo = {};
  timeinfo.tm_year = 2026 - 1900;
  timeinfo.tm_mon  = 0;
  timeinfo.tm_mday = 1;
  timeinfo.tm_hour = 12;
  timeinfo.tm_min  = 0;
  timeinfo.tm_sec  = 0;

  time_t t = mktime(&timeinfo);
  struct timeval tv = { .tv_sec = t, .tv_usec = 0 };
  settimeofday(&tv, nullptr);

  Serial.print("Heure forcee: ");
  Serial.println(ctime(&t));
}

// ==================== SYNCHRONISATION NTP ====================
void syncTime() {
  Serial.println("Synchronisation NTP...");
  configTime(0, 0, "pool.ntp.org", "time.google.com", "time.windows.com");

  time_t now = time(nullptr);
  int tries = 0;
  while (now < 8 * 3600 * 2 && tries < 15) {
    delay(1000);
    Serial.print(".");
    now = time(nullptr);
    tries++;
  }
  Serial.println();

  if (now < 8 * 3600 * 2) {
    Serial.println("NTP echoue - forcage manuel de l'heure");
    setTimeManually();
  } else {
    Serial.print("Heure NTP: ");
    Serial.println(ctime(&now));
  }
}

// ==================== SETUP ====================
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.print("Free heap: ");
  Serial.println(ESP.getFreeHeap());
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  Serial.print("Connexion Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
=======
// ---------------- Wi-Fi et MQTT ----------------
const char* WIFI_SSID     = "tpiot";
const char* WIFI_PASSWORD = "12345678";

const IPAddress MQTT_HOST(192, 168, 137, 46);
const uint16_t  MQTT_PORT      = 1883;
const char*     MQTT_USER      = "backend-kit15";
const char*     MQTT_PASS      = "1234";
const char*     MQTT_CLIENT_ID = "esp32-kit15-4leds";

// ---------------- Topics ----------------
#define TOPIC_BASE "kit-esp32/15/B/wiam-hafsa"
const char* TOPIC_TELEMETRY    = TOPIC_BASE "/telemetry";
const char* TOPIC_COMMAND      = TOPIC_BASE "/command";
const char* TOPIC_COMMAND_WILD = TOPIC_BASE "/command/#";
const char* TOPIC_STATUS       = TOPIC_BASE "/status";

// ---------------- Materiel ----------------
const int   NB_LAMPES = 4;
const int   LED_PINS[NB_LAMPES]   = {5, 18, 19, 21};
const char* DEVICE_IDS[NB_LAMPES] = {"lamp-01", "lamp-02", "lamp-03", "lamp-04"};
const int   LDR_PIN = 34;

// ---------------- Reglage du LDR ----------------
// Objectif : luminosity BASSE quand il fait sombre (echelle 0-100).
// false : raw BAISSE quand on couvre le LDR (cablage 3.3V -> LDR -> GPIO34 -> 10k -> GND)
// true  : raw MONTE quand on couvre le LDR (LDR et 10k inverses)
const bool   SOMBRE_DONNE_RAW_ELEVE = false;
// LED ON si luminosity < SEUIL.
// 30.0 reproduit exactement ton code de test (LEDs ON si 4095-raw >= 70 %).
const double SEUIL = 30.0;

// ---------------- Temporisations (ms) ----------------
const unsigned long INTERVALLE_LDR       = 1000;
const unsigned long INTERVALLE_TELEMETRY = 5000;
const unsigned long INTERVALLE_MQTT      = 5000;
const unsigned long INTERVALLE_WIFI      = 10000;

// ---------------- Heure ----------------
const bool   UTILISER_NTP = false;           // true : essaie pool.ntp.org d'abord
const time_t HEURE_FORCEE = 1798113600;      // 2026-12-24T12:00:00Z

// ---------------- Etat ----------------
WiFiClient   espClient;
PubSubClient mqtt(espClient);

String currentMode[NB_LAMPES];
bool   ledAllumee[NB_LAMPES];

int    ldrRaw     = 0;
double luminosity = 0.0;

unsigned long dernierLdr       = 0;
unsigned long derniereTelem    = 0;
unsigned long dernierEssaiMqtt = 0;
unsigned long dernierEssaiWifi = 0;

// ------------------------------------------------------------
// Heure au format ISO 8601 UTC : YYYY-MM-DDTHH:MM:SSZ
// ------------------------------------------------------------
String isoNow() {
  time_t maintenant = time(nullptr);
  struct tm t;
  gmtime_r(&maintenant, &t);
  char tampon[25];
  strftime(tampon, sizeof(tampon), "%Y-%m-%dT%H:%M:%SZ", &t);
  return String(tampon);
}

void initHeure() {
  if (UTILISER_NTP && WiFi.status() == WL_CONNECTED) {
    configTime(0, 0, "pool.ntp.org");
    struct tm t;
    if (getLocalTime(&t, 5000)) {
      Serial.println("Heure NTP: " + isoNow());
      return;
    }
    Serial.println("NTP indisponible");
  }
  struct timeval tv = { HEURE_FORCEE, 0 };
  settimeofday(&tv, nullptr);
  Serial.println("Heure forcee: " + isoNow());
}

// ------------------------------------------------------------
// LEDs et LDR
// ------------------------------------------------------------
void setLampe(int i, bool allumer) {
  ledAllumee[i] = allumer;
  digitalWrite(LED_PINS[i], allumer ? HIGH : LOW);
}

void lireLdr() {
  // Moyenne de 10 lectures pour limiter le bruit
  long somme = 0;
  for (int k = 0; k < 10; k++) somme += analogRead(LDR_PIN);
  ldrRaw = somme / 10;

  int valeur = SOMBRE_DONNE_RAW_ELEVE ? 4095 - ldrRaw : ldrRaw;
  luminosity = map(valeur, 0, 4095, 0, 1000) / 10.0;
}

void appliquerModeAuto() {
  for (int i = 0; i < NB_LAMPES; i++) {
    // Une lampe en mode manuel n'est jamais modifiee ici
    if (currentMode[i] == "auto") {
      setLampe(i, luminosity < SEUIL);
    }
  }
}

// ------------------------------------------------------------
// Reception des commandes
// ------------------------------------------------------------
int indexLampe(const String& id) {
  for (int i = 0; i < NB_LAMPES; i++) {
    if (id == DEVICE_IDS[i]) return i;
  }
  return -1;
}

void onMessage(char* topic, byte* payload, unsigned int length) {
  String sujet = topic;
  String message;
  message.reserve(length);
  for (unsigned int k = 0; k < length; k++) message += (char)payload[k];
  message.trim();

  Serial.println("Commande recue sur " + sujet + " : " + message);

  // deviceId = dernier segment du topic
  String deviceId = sujet.substring(sujet.lastIndexOf('/') + 1);
  String commande = message;   // accepte aussi le texte brut (ON, MODE:AUTO...)

  if (message.startsWith("{")) {
    StaticJsonDocument<384> doc;
    DeserializationError erreur = deserializeJson(doc, message);
    if (erreur) {
      Serial.println(String("Erreur JSON : ") + erreur.c_str());
      return;
    }
    commande = doc["command"] | "";
    // Un deviceId dans le JSON remplace celui du topic
    if (doc.containsKey("deviceId")) deviceId = doc["deviceId"] | "";
  }

  int i = indexLampe(deviceId);
  if (i < 0) {
    Serial.println("deviceId inconnu : " + deviceId);
    return;
  }

  commande.toUpperCase();
  if (commande == "ON") {
    currentMode[i] = "manual";
    setLampe(i, true);
  } else if (commande == "OFF") {
    currentMode[i] = "manual";
    setLampe(i, false);
  } else if (commande == "MODE:AUTO") {
    currentMode[i] = "auto";
    setLampe(i, luminosity < SEUIL);   // effet immediat
  } else if (commande == "MODE:MANUAL") {
    currentMode[i] = "manual";
  } else {
    Serial.println("Commande inconnue : " + commande);
    return;
  }

  Serial.println("→ lamp " + deviceId + " : " + currentMode[i] +
                 ", LED " + (ledAllumee[i] ? "ON" : "OFF"));
}

// ------------------------------------------------------------
// Telemetrie : un message par lampadaire
// ------------------------------------------------------------
void publierTelemetry() {
  String horodatage = isoNow();

  for (int i = 0; i < NB_LAMPES; i++) {
    StaticJsonDocument<384> doc;
    doc["deviceId"]   = DEVICE_IDS[i];
    doc["timestamp"]  = horodatage;
    doc["source"]     = "real";
    doc["luminosity"] = luminosity;
    doc["lampState"]  = ledAllumee[i] ? "ON" : "OFF";
    doc["mode"]       = currentMode[i];
    doc["fault"]      = nullptr;

    char json[256];
    serializeJson(doc, json, sizeof(json));

    if (mqtt.publish(TOPIC_TELEMETRY, json)) {
      Serial.printf("Telemetry envoyee pour %s : %s\n", DEVICE_IDS[i], json);
    } else {
      Serial.printf("ERREUR publication %s (etat=%d)\n", DEVICE_IDS[i], mqtt.state());
    }
  }
}

// ------------------------------------------------------------
// Connexions
// ------------------------------------------------------------
void connecterMqtt() {
  Serial.print("Test connectivite ");
  Serial.print(MQTT_HOST);
  Serial.printf(":%u... ", MQTT_PORT);

  // Connexion TCP limitee a 3 s ; PubSubClient reutilise ensuite ce socket
  espClient.stop();
  if (!espClient.connect(MQTT_HOST, MQTT_PORT, 3000)) {
    Serial.println("ECHEC (broker eteint, pare-feu ou mauvaise IP)");
    return;
  }
  Serial.println("OK");

  Serial.print("Connexion MQTT... ");
  if (mqtt.connect(MQTT_CLIENT_ID, MQTT_USER, MQTT_PASS,
                   TOPIC_STATUS, 1, true, "offline")) {
    Serial.println("connecte !");
    mqtt.publish(TOPIC_STATUS, "online", true);
    bool ok1 = mqtt.subscribe(TOPIC_COMMAND, 1);
    bool ok2 = mqtt.subscribe(TOPIC_COMMAND_WILD, 1);
    Serial.println(ok1 && ok2 ? "Abonnement aux commandes OK" : "ERREUR abonnement");
  } else {
    // 4 = identifiants refuses, 5 = non autorise, -4 = delai depasse
    Serial.printf("ECHEC, etat=%d\n", mqtt.state());
  }
}

void gererConnexions() {
  unsigned long maintenant = millis();

  if (WiFi.status() != WL_CONNECTED) {
    if (maintenant - dernierEssaiWifi >= INTERVALLE_WIFI) {
      dernierEssaiWifi = maintenant;
      Serial.println("Wi-Fi perdu, nouvelle tentative...");
      WiFi.disconnect();
      WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    }
    return;
  }

  if (!mqtt.connected() && maintenant - dernierEssaiMqtt >= INTERVALLE_MQTT) {
    dernierEssaiMqtt = maintenant;
    connecterMqtt();
  }
}

// ------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== Smart Street Lighting - Sujet 15 ===");

  for (int i = 0; i < NB_LAMPES; i++) {
    pinMode(LED_PINS[i], OUTPUT);
    currentMode[i] = "auto";
    setLampe(i, false);
  }
  analogReadResolution(12);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connexion Wi-Fi");
  unsigned long debut = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - debut < 15000) {
>>>>>>> d459f10 (esp32 code)
    delay(500);
    Serial.print(".");
  }
  Serial.println();
<<<<<<< HEAD
  Serial.print("Wi-Fi connecte, IP: ");
  Serial.println(WiFi.localIP());

  syncTime();

  espClient.setCACert(CA_CERT);
  espClient.setTimeout(15000);

  client.setServer(MQTT_HOST, MQTT_PORT);
  client.setCallback(onMqttMessage);

  connectMQTT();
}

// ==================== CONNEXION MQTT + LWT ====================
void connectMQTT() {
  while (!client.connected()) {
    Serial.print("Connexion MQTT... ");
    if (client.connect(DEVICE_ID, MQTT_USER, MQTT_PASS, TOPIC_STATUS, 1, true, "offline")) {
      Serial.println("connecte !");
      client.publish(TOPIC_STATUS, "online", true);
      client.subscribe(TOPIC_COMMAND);
    } else {
      Serial.print("echec, rc=");
      Serial.print(client.state());
      Serial.println(" - retry 3s");
      delay(3000);
    }
  }
}

// ==================== RECEPTION DES COMMANDES ====================
void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String msg;
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.print("Commande recue: ");
  Serial.println(msg);
  if (msg == "ON") { lampState = "ON"; digitalWrite(LED_PIN, HIGH); }
  else if (msg == "OFF") { lampState = "OFF"; digitalWrite(LED_PIN, LOW); }
  else if (msg == "MODE:AUTO") currentMode = "auto";
  else if (msg == "MODE:MANUAL") currentMode = "manual";
}

// ==================== CAPTEUR SIMULE ====================
float readLuminosity() {
  if (USE_SIMULATED_SENSOR) {
    int h = (millis() / 3600000 + 12) % 24;
    return (h >= 18 || h < 6) ? 8.0 + random(0, 60) / 10.0 : 40.0 + random(0, 600) / 10.0;
  } else {
    int raw = analogRead(34);
    return map(raw, 0, 4095, 0, 1000) / 10.0;
  }
}

// ==================== LOOP ====================
void loop() {
  if (!client.connected()) {
    unsigned long now = millis();
    if (now - lastReconnectAttempt > RECONNECT_INTERVAL) {
      lastReconnectAttempt = now;
      connectMQTT();
    }
  }
  client.loop();

  luminosity = readLuminosity();
  if (currentMode == "auto") {
    if (luminosity < threshold) { lampState = "ON"; digitalWrite(LED_PIN, HIGH); }
    else { lampState = "OFF"; digitalWrite(LED_PIN, LOW); }
  }

  unsigned long now = millis();
  if (now - lastPublish >= PUBLISH_INTERVAL) {
    lastPublish = now;
    publishTelemetry();
  }
}

// ==================== PUBLICATION JSON ====================
void publishTelemetry() {
  StaticJsonDocument<256> doc;
  doc["deviceId"]   = DEVICE_ID;
  doc["timestamp"]  = "2026-01-15T18:30:00Z";
  doc["source"]     = USE_SIMULATED_SENSOR ? "simulated" : "real";
  doc["luminosity"] = luminosity;
  doc["lampState"]  = lampState;
  doc["mode"]       = currentMode;
  doc["fault"]      = nullptr;

  char buffer[256];
  serializeJson(doc, buffer);
  client.publish(TOPIC_TELEMETRY, buffer);
  Serial.print("Publie: ");
  Serial.println(buffer);
=======

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi connecte, IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Wi-Fi indisponible : mode automatique local en attendant");
  }
  dernierEssaiWifi = millis();

  initHeure();

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(512);
  mqtt.setSocketTimeout(3);

  lireLdr();
  appliquerModeAuto();
  if (WiFi.status() == WL_CONNECTED) connecterMqtt();
  dernierEssaiMqtt = millis();
}

void loop() {
  gererConnexions();
  mqtt.loop();

  unsigned long maintenant = millis();

  if (maintenant - dernierLdr >= INTERVALLE_LDR) {
    dernierLdr = maintenant;
    lireLdr();
    appliquerModeAuto();
    Serial.printf("LDR raw=%d luminosity=%.1f => %s\n",
                  ldrRaw, luminosity, luminosity < SEUIL ? "SOMBRE" : "CLAIR");
  }

  if (maintenant - derniereTelem >= INTERVALLE_TELEMETRY) {
    derniereTelem = maintenant;
    if (mqtt.connected()) publierTelemetry();
  }
>>>>>>> d459f10 (esp32 code)
}