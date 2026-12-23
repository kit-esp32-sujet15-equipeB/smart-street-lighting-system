#include <WiFi.h>
#include <WiFiClientSecure.h>
#define MQTT_MAX_PACKET_SIZE 2048
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <time.h>
#include <sys/time.h>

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
    delay(500);
    Serial.print(".");
  }
  Serial.println();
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
}