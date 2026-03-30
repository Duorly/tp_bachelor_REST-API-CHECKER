# API Bancaire — Testeur Frontend

Ce projet est un client web développé avec **React** et **Vite** permettant de tester l'API REST Spring Boot de gestion bancaire réalisée dans le cadre du TP.

## 🚀 Fonctionnalités

L'interface permet d'interagir avec les points de terminaison suivants :
- **Lister les comptes** : `GET /api/comptes`
- **Créer un compte** : `POST /api/comptes` (avec titulaire et solde initial)
- **Détails d'un compte** : `GET /api/comptes/{id}`
- **Dépôt** : `POST /api/comptes/{id}/depot`
- **Retrait** : `POST /api/comptes/{id}/retrait`
- **Virement** : `POST /api/comptes/virement` (entre deux comptes existants)

## 🛠️ Installation

### Prérequis
- [Node.js](https://nodejs.org/) (version 18 ou supérieure recommandée)
- [npm](https://www.npmjs.com/) (installé avec Node.js)

### Étapes
1. Clonez ou téléchargez le projet.
2. Ouvrez un terminal dans le dossier `frontend`.
3. Installez les dépendances :
   ```bash
   npm install
   ```
4. Lancez le serveur de développement :
   ```bash
   npm run dev
   ```
5. Ouvrez votre navigateur sur l'adresse indiquée (généralement `http://localhost:5173`).

## ⚠️ Configuration de l'API (Backend)

Par défaut, le testeur tente de se connecter à l'API sur `http://localhost:8080`. Vous pouvez modifier cette URL directement dans l'interface si votre backend tourne sur un autre port.

### 🔒 Note importante sur le CORS
Pour que le frontend puisse communiquer avec votre application Spring Boot, vous **devez** configurer le CORS sur votre backend.

**Option A : Annotation sur le contrôleur**
```java
@CrossOrigin(origins = "http://localhost:5173")
@RestController
@RequestMapping("/api/comptes")
public class CompteController { ... }
```

**Option B : Configuration globale**
```java
@Configuration
public class WebConfig implements WebMvcConfigurer {
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:5173")
                .allowedMethods("GET", "POST", "PUT", "DELETE");
    }
}
```

## 📋 Rappel du barème (Points clés)
- **201 Created** : Attendu lors de la création d'un compte.
- **400 Bad Request** : Attendu si les fonds sont insuffisants ou les données invalides.
- **404 Not Found** : Attendu si l'ID du compte n'existe pas.
