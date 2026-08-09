# Nexus Webmail — version locale, réelle et fonctionnelle

Ceci est un vrai webmail : il se connecte en direct à ton compte email existant
(Gmail, Outlook, Yahoo, ou tout autre fournisseur IMAP/SMTP) et lit / envoie de
vrais messages. Il tourne **sur ta machine**, gratuitement, sans hébergement.

Ce n'est pas un nouveau service qui te crée une adresse @nexus.mail : ça se
branche sur une adresse que tu as déjà.

## 1. Installer Node.js

Si ce n'est pas déjà fait : https://nodejs.org (version LTS). Vérifie avec :
```
node -v
```

## 2. Installer les dépendances

Ouvre un terminal dans le dossier `nexus-webmail` et lance :
```
npm install
```

## 3. Lancer le serveur

```
npm start
```

Puis ouvre ton navigateur sur **http://localhost:3000**

## 4. Se connecter

- Choisis un préréglage (Gmail / Outlook / Yahoo) ou renseigne toi-même les
  hôtes IMAP/SMTP dans "paramètres serveur (avancé)".
- Entre ton adresse email.
- Entre ton mot de passe.

### Important — mot de passe d'application

Si ton compte a la double authentification activée (c'est le cas par défaut
sur Gmail et recommandé partout), tu ne peux **pas** utiliser ton mot de passe
normal. Il faut générer un "mot de passe d'application" :

- **Gmail** : myaccount.google.com → Sécurité → Validation en 2 étapes →
  Mots de passe des applications → génère-en un pour "Mail" et utilise-le ici.
- **Yahoo** : Compte → Sécurité → Générer un mot de passe d'application.
- **Outlook** : compte.microsoft.com → Sécurité → Options avancées →
  Mots de passe d'application.

Ton mot de passe n'est jamais stocké sur disque : il reste seulement en
mémoire, le temps de ta session dans le navigateur.

## Ce que fait vraiment ce projet

- Lit les 30 derniers messages de ta boîte de réception (vrai IMAP)
- Ouvre et affiche le contenu réel d'un message
- Envoie de vrais emails via le serveur SMTP de ton fournisseur
- Rien n'est simulé : si Gmail refuse la connexion, l'appli te le dit.

## Limites de cette version

- Un seul dossier (boîte de réception), pas de brouillons/corbeille/dossiers
- Pas de pièces jointes
- Pas de fils de discussion, tri simple par date
- Pensé pour tourner en local, pas pour être exposé publiquement tel quel

Tout ça peut s'ajouter — dis-moi ce que tu veux étendre en premier.
