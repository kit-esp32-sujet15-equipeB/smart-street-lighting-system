# Tests de sécurité — Smart Street Lighting System

Ce document présente les 7 tests de sécurité réalisés sur le backend et le frontend, conformément à la Phase 7.1 du sujet 15.

## Tableau récapitulatif

| # | Test | Résultat attendu | Résultat observé | Statut |
|---|---|---|---|---|
| 1 | USER tente `POST /api/lamps` | 403 Forbidden | 403 `Accès interdit` | ✅ |
| 2 | USER commande un lampadaire non autorisé | 403 Forbidden | 403 `Vous n'êtes pas autorisé...` | ✅ |
| 3 | Accès `/api/audit` sans token | 401 Unauthorized | 401 `Token manquant` | ✅ |
| 4 | Token expiré / invalide | 401 Unauthorized | 401 `Token invalide ou expiré` | ✅ |
| 5 | Mot de passe en clair dans MongoDB | Jamais (bcrypt) | Hash `$2b$10$...` | ✅ |
| 6 | `.env` présent sur GitHub | Absent (`.gitignore`) | Absent | ✅ |
| 7 | Injection NoSQL (`{"$gt":""}`) | Rejetée par validation | 400 `Invalid value` | ✅ |

**Conclusion** : les 7 tests passent. Le backend refuse les accès non autorisés et les tentatives d'injection, les mots de passe sont hashés et les secrets ne sont pas exposés.

---

## Détail des tests

### Test 1 — USER tente de créer un lampadaire (403)

**Objectif** : vérifier que le middleware `authorize('ADMIN')` bloque un USER sur `POST /api/lamps`.

**Commandes** :

```powershell
'{"email":"user@smartstreet.local","password":"User123!","name":"Utilisateur Test"}' | Out-File -Encoding ascii register.json
curl.exe -s -X POST "http://localhost:5000/api/auth/register" -H "Content-Type: application/json" -d "@register.json"

'{"email":"user@smartstreet.local","password":"User123!"}' | Out-File -Encoding ascii login-user.json
curl.exe -s -X POST "http://localhost:5000/api/auth/login" -H "Content-Type: application/json" -d "@login-user.json"

'{"deviceId":"lamp-test","name":"Test","zone":"A","mode":"auto","threshold":15}' | Out-File -Encoding ascii lamp.json
curl.exe -s -w "`nHTTP %{http_code}`n" -X POST "http://localhost:5000/api/lamps" -H "Content-Type: application/json" -H "Authorization: Bearer <TOKEN_USER>" -d "@lamp.json"
```

**Résultat** :

```json
{"error":"Accès interdit"}
HTTP 403
```

**Capture** :
![Test 1 — USER POST /api/lamps 403](tests-securite/Test1.png)
---

### Test 2 — USER commande un lampadaire non autorisé (403)

**Objectif** : vérifier que le contrôle de propriété (`owner` ou `zone`) dans `lampController.sendCommand` bloque un USER.

**Commandes** :

```powershell
curl.exe -s "http://localhost:5000/api/lamps" -H "Authorization: Bearer <TOKEN_ADMIN>"

'{"command":"ON"}' | Out-File -Encoding ascii cmd.json
curl.exe -s -w "`nHTTP %{http_code}`n" -X POST "http://localhost:5000/api/lamps/6b284eb1b51996c6ec026767/command" -H "Content-Type: application/json" -H "Authorization: Bearer <TOKEN_USER>" -d "@cmd.json"
```

**Résultat** :

```json
{"error":"Vous n'êtes pas autorisé à commander ce lampadaire"}
HTTP 403
```

**Capture** : 
![Test 2 — USER commande non autorisée 403](tests-securite/Test2.png)

---

### Test 3 — Accès `/api/audit` sans token (401)

**Objectif** : vérifier que le middleware `auth` rejette les requêtes sans header `Authorization`.

**Commande** :

```powershell
curl.exe -s -w "`nHTTP %{http_code}`n" "http://localhost:5000/api/audit"
```

**Résultat** :

```json
{"error":"Token manquant"}
HTTP 401
```

**Capture** : 
![Test 3 — Accès /api/audit sans token 401](tests-securite/Test3.png)
---

### Test 4 — Token expiré / invalide (401)

**Objectif** : vérifier que le middleware `auth` rejette un JWT invalide ou expiré.

**Commande** :

```powershell
curl.exe -s -w "`nHTTP %{http_code}`n" "http://localhost:5000/api/audit" -H "Authorization: Bearer <TOKEN_INVALIDE>"
```

**Résultat** :

```json
{"error":"Token invalide ou expiré"}
HTTP 401
```

**Capture** : `
![Test 4 — Token expiré 401](tests-securite/Test4.png)
---

### Test 5 — Mot de passe en clair dans MongoDB (bcrypt)

**Objectif** : vérifier que les mots de passe sont hashés avec bcrypt (`saltRounds = 10`) et jamais stockés en clair.

**Commande** :

```powershell
node -e "const m=require('mongoose');require('dotenv').config();const U=require('./src/models/User');m.connect(process.env.MONGODB_URI).then(async()=>{const u=await U.findOne({email:'admin@smartstreet.local'}).select('+password');console.log('email:', u.email);console.log('password stocke:', u.password);process.exit(0)})"
```

**Résultat** :

```
email: admin@smartstreet.local
password stocke: $2b$10$...
```

Le champ `password` contient un hash bcrypt (`$2b$10$...`), jamais `Admin123!` en clair.

**Capture** : 
![Test 5 — Hash bcrypt dans MongoDB](tests-securite/Test5.png)

---

### Test 6 — `.env` absent de GitHub

**Objectif** : vérifier que les secrets (`MONGODB_URI`, `JWT_SECRET`, `MQTT_PASSWORD`) ne sont pas commités.

**Commandes** :

```powershell
cd C:\Users\HP\Desktop\smart-street-lighting-system
git ls-files | Select-String "\.env"
type .gitignore | Select-String "env"
```

**Résultat** :

- `git ls-files | Select-String "\.env"` → **aucune sortie** (aucun `.env` suivi par Git)
- `.gitignore` contient `.env` et `.env.local`

**Capture** : `
![Test 6 — .env absent de GitHub (1/2)](tests-securite/Test6-1.png)
![Test 6 — .env absent de GitHub (2/2)](tests-securite/Test6-2.png)
---

### Test 7 — Injection NoSQL (`{"$gt":""}`)

**Objectif** : vérifier que les injections NoSQL sont rejetées par la validation `express-validator`.

**Commandes** :

```powershell
'{"email":{"$gt":""},"password":{"$gt":""}}' | Out-File -Encoding ascii nosql.json
curl.exe -s -w "`nHTTP %{http_code}`n" -X POST "http://localhost:5000/api/auth/login" -H "Content-Type: application/json" -d "@nosql.json"
```

**Résultat** :

```json
{"errors":[{"value":{"$gt":""},"msg":"Invalid value","param":"email","location":"body"}, ...]}
HTTP 400
```

Aucun token n'est renvoyé → l'injection échoue.

**Capture** : 
![Test 7 — Injection NoSQL rejetée](tests-securite/Test7.png)
---

## Conclusion

Les 7 tests de sécurité passent :

- **Contrôle d'accès** : les rôles et la propriété des lampadaires sont vérifiés côté backend (`403`).
- **Authentification** : les requêtes sans token ou avec un token invalide sont rejetées (`401`).
- **Mots de passe** : hash bcrypt (`saltRounds = 10`), jamais en clair.
- **Secrets** : `.env` exclu de Git via `.gitignore`.
- **Validation** : les injections NoSQL sont bloquées par `express-validator` (`400`).