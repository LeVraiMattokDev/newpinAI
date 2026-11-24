# PinAI — rapport de fin de mission (24/11/2026)

## Accès

| | |
|---|---|
| **Application** | http://mattok-viarezo.taile957cd.ts.net:3000 (ou http://100.98.240.94:3000), réseau Tailscale uniquement |
| **Repository** | https://github.com/LeVraiMattokDev/newpinAI (privé) |
| **Service** | `systemctl --user status pinai` · logs : `journalctl --user -u pinai -f` (build de production, redémarrage automatique) |
| **Base de données** | PostgreSQL 17 dans Docker (`pinai-postgres`, `restart unless-stopped`, `127.0.0.1:54329`) |

Le serveur n'écoute que sur l'adresse Tailscale : il est invisible depuis l'IP publique. Le trafic dans le tailnet est chiffré par WireGuard, mais l'application est servie en HTTP. Pour passer en HTTPS (certificat `*.ts.net`), lancer une fois `sudo tailscale set --operator=t3code`, puis suivre la section « Running it persistently » du README.

## 1. Créer le premier compte administrateur

Aucun mot de passe admin n'existe dans le repository. La base est vide (seuls les deux modèles sont présents).

1. Ouvrir **/setup**.
2. Coller le jeton à usage unique. Pour l'afficher : `cd ~/.t3/projects/newpinai && pnpm admin:setup-token`. Il est aussi stocké dans `.data/setup-token`, en mode 600.
3. Saisir nom, email et mot de passe (10 caractères minimum). Vous arrivez sur `/admin`. Le jeton est ensuite détruit et `/setup` renvoie 404.

Alternative en shell : créer un compte via `/sign-up`, puis `pnpm admin:promote vous@exemple.com`.

## 2. Connecter Mistral

Procédure complète : `docs/MISTRAL.md`. En résumé :

1. **Admin → Provider → Connect Mistral** : collez votre clé API, choisissez le type (*clé personnelle de plan* ou *clé API commerciale*), le budget (300 $, hebdomadaire par défaut), la réserve (100 $) et le plafond d'abonnés (10).
2. Un test de connexion gratuit (`GET /v1/models`) s'exécute aussitôt. Il indique si `deepseek-v4-1-flash-1017` et `zai-glm-5-3-flash` sont accessibles avec votre clé.
3. Basculez **Demo → Live** sur la même page, puis lancez **Admin → Models → Test** sur chaque modèle (une requête minuscule, une fraction de centime).

**À savoir (recherche dans la documentation officielle, détaillée dans `docs/research/mistral.md`) :**
- Mistral n'authentifie son API que par **clé API**. Il n'existe ni OAuth ni procédure de « connexion d'abonnement ».
- Les conditions grand public de Le Chat / Vibe **interdisent de partager ou revendre l'accès** d'un abonnement. Dans PinAI, une clé de plan personnelle est donc **réservée aux administrateurs** : vous pouvez utiliser les modèles vous-même, mais pas vos abonnés.
- Pour ouvrir le mode Live aux abonnés, il faut une **clé commerciale La Plateforme** (console.mistral.ai) et cocher une confirmation explicite.
- Aucune API ne permet de lire le quota restant d'un abonnement ni sa date de renouvellement. PinAI suit la consommation dans son propre registre ; l'action « Align period » permet de recaler la période sur celle de Mistral.
- La documentation décrit les budgets Vibe comme **mensuels**. Vérifiez votre plan avant de choisir « weekly » ou « monthly ».
- J'ai trouvé votre clé Vibe sur la machine (`~/.vibe/.env`), mais **je ne l'ai pas utilisée** : aucune requête réelle n'a été envoyée à Mistral. L'intégration est conforme à la documentation et testée contre des réponses simulées, mais **elle n'a pas encore été validée en conditions réelles**. Les points à vérifier au premier test sont listés à la fin de `docs/MISTRAL.md`.

## 3. Fonctionnalités

### Opérationnelles et testées (en mode démo)
- **Site marketing** : landing (démo produit animée, règle de crédit interactive « Spend a week », tableau des modèles, offre, custom harnesses marqués *Not available yet*, FAQ), page Pricing à offre unique, Terms/Privacy (brouillons signalés comme tels), 404 de marque. Tout le contenu est en anglais, et l'architecture i18n est prête (`src/i18n`).
- **Comptes** :
  - inscription, connexion/déconnexion, sessions sécurisées ;
  - mot de passe oublié/réinitialisation (sans fournisseur d'email, l'email est écrit dans `.data/outbox/` hors production ; en production il faut `RESEND_API_KEY`) ;
  - changement de mot de passe, profil et préférences ;
  - rôles User/Admin, suspension.
- **Chat** :
  - conversations persistantes, historique, recherche (titres et contenu), renommage, épinglage, suppression ;
  - titres générés automatiquement ;
  - sélecteur limité aux modèles activés, mode raisonnement (affiché quand le modèle l'expose) ;
  - streaming, arrêt, régénération, édition d'un message précédent ;
  - Markdown, tableaux, KaTeX, coloration syntaxique (shiki), copie du code et des réponses ;
  - gestion des erreurs, raccourcis clavier (`?`), version mobile avec tiroir.
- **Usage** : crédit restant, consommé et réservé, prochain renouvellement, détail par modèle, historique sur 28 jours, statut du plan.
- **Crédits** :
  - suivi uniquement côté serveur ;
  - réservation atomique (verrous de lignes) puis régularisation à partir des tokens réellement renvoyés ;
  - estimation signalée « est. » si le fournisseur ne renvoie pas l'usage ;
  - fenêtre hebdomadaire non cumulable, blocage automatique quand le quota utilisateur ou fournisseur est épuisé ;
  - réserve fournisseur, plafond d'abonnements protégé contre la sur-allocation.
- **Admin** :
  - vue générale (revenus marqués « théoriques »), recherche d'utilisateurs, détail (sans accès au contenu des conversations) ;
  - attribution et retrait manuels de plan, suspension, rôles, quota individuel, remise à zéro de la semaine ;
  - fournisseur (connexion, test, remplacement de clé, limites, période, ouverture aux abonnés, déconnexion, événements) ;
  - modèles (activation, noms, identifiants, prix, valeurs de raisonnement, statistiques, test) ;
  - réglages, journal d'audit.
- **Mode démo** : un fournisseur intégré, clairement identifié (chaque réponse précise qu'elle n'est pas générée par le modèle choisi). Il se bascule depuis l'admin, sans redéploiement. Des commandes de test sont disponibles : `/demo long`, `/demo slow`, `/demo error rate_limit|auth|unavailable|budget`.

### Simulées
- Toutes les réponses tant que le mode reste **Demo** (état par défaut). Leur coût est compté sur le crédit hebdomadaire de l'utilisateur, avec la mention « Demo », mais jamais sur le budget fournisseur.

### Nécessitent une configuration ou une action externe
- **Mistral Live** : votre clé, à saisir dans l'admin (voir §2).
- **Paiement Stripe** : non implémenté, comme demandé. Les plans s'attribuent à la main ; le schéma est prêt (`subscriptions.source`, identifiants Stripe).
- **Emails réels** : `RESEND_API_KEY`.
- **HTTPS** sur le tailnet : la commande `sudo` indiquée plus haut.
- **CI GitHub Actions** : le workflow existe (`.github/workflows/ci.yml`), mais GitHub refuse de lancer le job à cause d'un **problème de facturation ou de plafond de dépenses sur le compte GitHub**. Les mêmes vérifications passent en local.

## 4. Tests et résultats

| Suite | Résultat |
|---|---|
| `pnpm lint`, `pnpm typecheck` | OK |
| `pnpm test` (Vitest, base PostgreSQL de test réelle) | **21/21** : registre de crédits, dont **25 réservations concurrentes sans jamais dépasser l'allocation**, réserve fournisseur, verrouillage des clés de plan, renouvellement, libération des réservations orphelines ; parsing du flux Mistral (chunks *thinking*, usage, repli `stream_options`, erreurs) ; anti-redirection ouverte |
| `pnpm test:e2e` (Playwright) | **42/42** en dev, et **19/19** (API + UI) **contre le build de production déployé** |
| E2E couverts | inscription, connexion et déconnexion, réinitialisation à usage unique, CSRF, refus sans plan, envoi, régénération, édition, renommage, suppression, recherche, arrêt (API et bouton), pannes fournisseur simulées sans facturation, épuisement du quota puis renouvellement hebdomadaire, envois concurrents, accès aux conversations d'un autre utilisateur (IDOR), accès admin refusé, 401 anonymes, injection HTML/`javascript:` |
| Accessibilité (axe, WCAG 2.1 AA) | aucune violation sérieuse ou critique sur 22 combinaisons page/thème (public, chat, compte, admin) |
| Visuel | captures à 320, 375, 390, 430 (partiel), 768, 1024 (partiel), 1440 et 1920 (partiel), en clair et sombre, sans débordement horizontal ni erreur console |

Le build de production réussit. Les tests e2e ne font qu'utiliser le mode démo : aucun crédit réel n'a été consommé.

## 5. Processus suivi

1. **Recherche** : un agent a étudié la documentation et les conditions de Mistral.
2. **Direction artistique** : deux directions indépendantes (Fable 5.2 et Gemini Hydrogen), qui ont convergé vers **« Datum »**. Je les ai synthétisées en design system (`docs/design/design-system.md`).
3. **Développement parallèle** : 4 agents Sonnet sur des périmètres distincts (marketing, chat, auth et compte, admin). Je me suis chargé du backend critique : crédits, fournisseurs, authentification, sécurité.
4. **Revue technique indépendante** (Fable 5.2) : 1 critique et 5 graves, tous corrigés.
5. **Audits visuels** : round 1 avec Gemini Hydrogen (public) et Fable (application), soit 50 constats ; corrections par 3 agents. Round 2 par un auditeur neuf (Gemini Argon), qui a noté marketing 8,2, auth 8,3, chat 6,8, compte 7,6 et admin 7,5 ; ses P1/P2 sont corrigés.
6. **Audit de sécurité final** (Fable 5.2, vérifié contre le serveur) : 0 critique, 2 graves et 4 moyens, corrigés (taille des requêtes, limites par IP, liens de réinitialisation, redirection ouverte, durée absolue des sessions, redirections fournisseur).

Les rapports sont dans `docs/reviews/`, et le journal de développement complet dans `docs/DEVELOPMENT_LOG.md`.

## 6. Décisions principales

- **Technique** :
  - Next.js 16 (App Router), React 19, TypeScript strict, PostgreSQL et Drizzle (migrations SQL), Tailwind v4 avec design system maison, motion, Phosphor ;
  - authentification maison : argon2id, sessions opaques hachées, cookies httpOnly ;
  - montants en micro-dollars entiers ;
  - pipeline de chat en plusieurs temps : planification en lecture seule → réservation → écriture sous verrou de conversation → streaming → régularisation garantie (`finally`).
- **Artistique** :
  - un seul accent rose « fanion de géomètre » ;
  - Archivo (son axe de largeur sert pour les titres) et Commit Mono réservé aux chiffres ;
  - angles 0 à 2 px, filets plutôt que cartes, aucune ombre ni dégradé ;
  - une colonne de marge annotée comme signature ;
  - la **règle de crédit avec épingle** comme élément de marque ;
  - un chat en « registre » (pas de bulles), avec tokens et coût affichés à chaque tour.

## 7. Problèmes restants et prochaines étapes

1. **Valider Mistral en réel** : tester la connexion, les deux modèles, le raisonnement et l'usage renvoyé dans le flux.
2. **Confirmer votre quota réel** (hebdomadaire ou mensuel, montant) et l'ajuster dans l'admin.
3. **Débloquer la facturation GitHub Actions** pour que la CI tourne.
4. **Activer HTTPS** sur Tailscale, puis passer `SESSION_COOKIE_SECURE=true`.
5. **Intégrer Stripe** (webhooks → `subscriptions`, `current_period_end`).
6. **Plusieurs instances** : déplacer le rate limit et le registre des générations en cours vers Redis (aujourd'hui en mémoire, prévu pour une seule instance).
7. **Validation visuelle humaine** : les audits automatiques ont relevé un espacement irrégulier d'Archivo en petite taille sous Linux headless, à vérifier sur macOS ou Windows. Le chat a été noté le plus bas des surfaces lors de l'audit 2, avant corrections.
8. **Points mineurs connus** :
   - pas de « Load more » testé dans la liste des conversations ;
   - le CSP ne couvre pas encore les scripts (il faudrait des nonces) ;
   - l'admin peut pointer l'URL du fournisseur vers n'importe quelle URL https (accepté, l'admin est de confiance).
