# Politique de sécurité

[English](SECURITY.md)

## Signaler une vulnérabilité

Merci de signaler les vulnérabilités en privé via GitHub :
**Security → Report a vulnerability** sur
[Skitourer/escale](https://github.com/Skitourer/escale/security/advisories/new).
N'ouvrez pas de ticket public.

Vous recevrez une réponse dès que possible ; c'est un projet personnel, au mieux.

## Périmètre

Escale est une application web statique, sans serveur ni comptes. Les données comme les
voyages enregistrés restent sur l'appareil. Sont pertinents notamment : injection de
script (XSS), traitement dangereux des liens de partage, problèmes de cache du service
worker.

## Versions prises en charge

Seule la version publiée depuis `main` est prise en charge.
