import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

export type Language = "en" | "fr" | "de";

export const LANGUAGES: ReadonlyArray<{ code: Language; label: string; short: string }> = [
  { code: "en", label: "English", short: "EN" },
  { code: "fr", label: "Français", short: "FR" },
  { code: "de", label: "Deutsch", short: "DE" },
];

const STORAGE_KEY = "lm:language";

const LOCALES: Record<Language, string> = {
  en: "en-US",
  fr: "fr-FR",
  de: "de-DE",
};

/**
 * Translation table. English is the key and the default value, so the app is
 * fully usable (and fully testable) without a stored preference. User-generated
 * content is never passed through here.
 */
const ENTRIES: ReadonlyArray<readonly [string, string, string]> = [
  ["Open","Ouvrir","Öffnen"],
  ["Modules","Modules","Module"],
  ["Auto","Auto","Auto"],
  ["Make the year count.","Fais compter cette année.","Mach das Jahr bedeutungsvoll."],
  ["One place to track wealth, fitness, habits, goals, and travel.","Un seul endroit pour suivre richesse, forme, habitudes, objectifs et voyages.","Ein Ort für Vermögen, Fitness, Gewohnheiten, Ziele und Reisen."],
  ["Open dashboard","Ouvrir le tableau de bord","Dashboard öffnen"],
  ["Sample data","Données d'exemple","Beispieldaten"],
  ["A clear view of your year.","Une vue claire de votre année.","Ein klarer Blick auf dein Jahr."],
  ["Track net worth, cashflow, and investments.","Suivez valeur nette, flux de trésorerie et investissements.","Verfolge Nettovermögen, Cashflow und Investitionen."],
  ["Log workouts and see progress.","Enregistrez vos séances et suivez vos progrès.","Erfasse Trainings und sieh Fortschritt."],
  ["Build consistency, one day at a time.","Construisez la régularité, un jour à la fois.","Baue Beständigkeit auf, Tag für Tag."],
  ["Set milestones and finish what matters.","Fixez des étapes et terminez l'essentiel.","Setze Meilensteine und erreiche, was zählt."],
  ["Plan trips and remember where you've been.","Planifiez vos voyages et souvenez-vous d'où vous venez.","Plane Reisen und erinnere dich, wo du warst."],
  ["Start with today.","Commencez aujourd'hui.","Beginne mit heute."],
  ["Small check-ins compound into a year you can see.","De petits points réguliers composent une année visible.","Kleine Check-ins werden zu einem Jahr, das du sehen kannst."],
  ["Day {n} of 365","Jour {n} sur 365","Tag {n} von 365"],
  ["Year progress","Progression de l'année","Jahresfortschritt"],
  ["Sign in to Life MaxXing","Connectez-vous à Life MaxXing","Bei Life MaxXing anmelden"],
  ["Create your account","Créez votre compte","Erstelle dein Konto"],
  ["Back to home","Retour à l'accueil","Zurück zur Startseite"],
  ["Switch theme","Changer de thème","Design wechseln"],
  ["Switch language","Changer de langue","Sprache wechseln"],
  ["Search (coming soon)","Recherche (bientôt)","Suche (bald verfügbar)"],
  ["Today's habits","Habitudes du jour","Heutige Gewohnheiten"],
  ["No habits due today.","Aucune habitude pour aujourd'hui.","Heute keine Gewohnheiten."],
  ["Mark {name} complete","Marquer {name} comme fait","{name} als erledigt markieren"],
  ["Mark {name} incomplete","Marquer {name} comme non fait","{name} als nicht erledigt markieren"],
  ["Net worth over time","Valeur nette dans le temps","Nettovermögen im Zeitverlauf"],
  ["Month","Mois","Monat"],
  ["No snapshots yet. Add one in Wealth to see your trend.","Aucune mesure pour l'instant. Ajoutez-en une dans Patrimoine pour voir la tendance.","Noch keine Momentaufnahmen. Füge eine in Vermögen hinzu, um den Verlauf zu sehen."],
  ["Missing endpoint","Point d'API manquant","Fehlender Endpunkt"],
  ["This data could not be loaded because the API endpoint is not available yet.","Ces données n'ont pas pu être chargées car le point d'API n'est pas encore disponible.","Diese Daten konnten nicht geladen werden, weil der API-Endpunkt noch nicht verfügbar ist."],
  ["Open Wealth","Ouvrir Patrimoine","Vermögen öffnen"],
  ["Open Fitness","Ouvrir Fitness","Fitness öffnen"],
  ["Open Habits","Ouvrir Habitudes","Gewohnheiten öffnen"],
  ["Open Goals","Ouvrir Objectifs","Ziele öffnen"],
  ["Open Travel","Ouvrir Voyages","Reisen öffnen"],
  ["Your year at a glance.","Votre année en un coup d'œil.","Dein Jahr auf einen Blick."],
  ["A personal operating system for the life you're building.","Un système personnel pour la vie que vous construisez.","Ein persönliches System für das Leben, das du aufbaust."],
  ["Account added", "Compte ajouté", "Konto hinzugefügt"],
  ["Account created", "Compte créé", "Konto erstellt"],
  ["Account deleted", "Compte supprimé", "Konto gelöscht"],
  ["Account name is required.", "Le nom du compte est obligatoire.", "Der Kontoname ist erforderlich."],
  ["Account updated", "Compte mis à jour", "Konto aktualisiert"],
  ["Accounts", "Comptes", "Konten"],
  ["Across milestones", "Toutes les étapes", "Über alle Meilensteine"],
  ["Active", "Actif", "Aktiv"],
  ["active", "actif", "aktiv"],
  ["Active goals", "Objectifs actifs", "Aktive Ziele"],
  ["Active habits", "Habitudes actives", "Aktive Gewohnheiten"],
  ["Add", "Ajouter", "Hinzufügen"],
  ["Add account balances or holdings with cost basis to see allocation.", "Ajoutez des soldes ou des positions avec prix de revient pour voir la répartition.", "Füge Kontostände oder Positionen mit Anschaffungskosten hinzu, um die Aufteilung zu sehen."],
  ["Add exercise", "Ajouter un exercice", "Übung hinzufügen"],
  ["Add goal", "Ajouter un objectif", "Ziel hinzufügen"],
  ["Add habit", "Ajouter une habitude", "Gewohnheit hinzufügen"],
  ["Add metric", "Ajouter une mesure", "Wert hinzufügen"],
  ["Add planned trip", "Ajouter un voyage prévu", "Geplante Reise hinzufügen"],
  ["Add set", "Ajouter une série", "Satz hinzufügen"],
  ["Add snapshot", "Ajouter une mesure", "Momentaufnahme hinzufügen"],
  ["Add transaction", "Ajouter une transaction", "Transaktion hinzufügen"],
  ["Add trip", "Ajouter un voyage", "Reise hinzufügen"],
  ["Add visit", "Ajouter une visite", "Besuch hinzufügen"],
  ["Today at a glance", "Aujourd'hui en bref", "Heute auf einen Blick"],
  ["Net worth trend", "Tendance de la valeur nette", "Nettovermögensverlauf"],
  ["Habit consistency", "Régularité des habitudes", "Gewohnheits-Beständigkeit"],
  ["Cashflow", "Flux de trésorerie", "Cashflow"],
  ["This week", "Cette semaine", "Diese Woche"],
  ["No activity yet", "Aucune activité pour l'instant", "Noch keine Aktivitäten"],
  ["Log workout", "Enregistrer une séance", "Training erfassen"],
  ["No data yet", "Aucune donnée pour l'instant", "Noch keine Daten"],
  ["completed today", "terminées aujourd'hui", "heute abgeschlossen"],
  ["active goals", "objectifs actifs", "aktive Ziele"],
  ["day streak", "jours de série", "Tage Serie"],
  ["Adding...", "Ajout...", "Wird hinzugefügt..."],
  ["Allocation", "Répartition", "Aufteilung"],
  ["Already have an account?", "Vous avez déjà un compte ?", "Du hast bereits ein Konto?"],
  ["Amount", "Montant", "Betrag"],
  ["Amount must be a number.", "Le montant doit être un nombre.", "Der Betrag muss eine Zahl sein."],
  ["Amount must be greater than 0.", "Le montant doit être supérieur à 0.", "Der Betrag muss größer als 0 sein."],
  ["Analytics", "Analyses", "Analysen"],
  ["Appearance", "Apparence", "Erscheinungsbild"],
  ["Asset", "Actif", "Vermögenswert"],
  ["Balance", "Solde", "Saldo"],
  ["Balance must be a number.", "Le solde doit être un nombre.", "Der Saldo muss eine Zahl sein."],
  ["Basis", "Prix de revient", "Anschaffungskosten"],
  ["Body metric added", "Mesure corporelle ajoutée", "Körperwert hinzugefügt"],
  ["Body metric deleted", "Mesure corporelle supprimée", "Körperwert gelöscht"],
  ["Body metric updated", "Mesure corporelle mise à jour", "Körperwert aktualisiert"],
  ["Body metrics", "Mesures corporelles", "Körperwerte"],
  ["By value", "Par valeur", "Nach Wert"],
  ["Cancel", "Annuler", "Abbrechen"],
  ["Calibrating", "Calibrage", "Kalibrierung"],
  ["Cash", "Espèces", "Bargeld"],
  ["Cashflow snapshot", "Aperçu des flux de trésorerie", "Cashflow-Überblick"],
  ["Category", "Catégorie", "Kategorie"],
  ["Category (optional)", "Catégorie (facultatif)", "Kategorie (optional)"],
  ["Check in", "Pointer", "Einchecken"],
  ["Check-in removed", "Pointage supprimé", "Check-in entfernt"],
  ["Check-ins", "Pointages", "Check-ins"],
  ["Checking", "Compte courant", "Girokonto"],
  ["Checked in", "Pointage enregistré", "Eingecheckt"],
  ["City (optional)", "Ville (facultatif)", "Stadt (optional)"],
  ["Close", "Fermer", "Schließen"],
  ["Collapse sidebar", "Réduire la barre latérale", "Seitenleiste einklappen"],
  ["Command center", "Centre de commande", "Leitstand"],
  ["Completed", "Terminé", "Abgeschlossen"],
  ["Completed today", "Terminées aujourd'hui", "Heute abgeschlossen"],
  ["Cost basis (optional)", "Prix de revient (facultatif)", "Anschaffungskosten (optional)"],
  ["Cost basis (total)", "Prix de revient (total)", "Anschaffungskosten (gesamt)"],
  ["Cost basis must be a number.", "Le prix de revient doit être un nombre.", "Die Anschaffungskosten müssen eine Zahl sein."],
  ["Could not establish a secure session. Please refresh the page and try again.", "Impossible d'établir une session sécurisée. Veuillez actualiser la page et réessayer.", "Es konnte keine sichere Sitzung hergestellt werden. Bitte aktualisiere die Seite und versuche es erneut."],
  ["Could not load fitness.", "Impossible de charger les données de fitness.", "Fitness-Daten konnten nicht geladen werden."],
  ["Could not load goals.", "Impossible de charger les objectifs.", "Ziele konnten nicht geladen werden."],
  ["Could not load habits.", "Impossible de charger les habitudes.", "Gewohnheiten konnten nicht geladen werden."],
  ["Could not load net worth.", "Impossible de charger la valeur nette.", "Vermögenswert konnte nicht geladen werden."],
  ["Could not load travel.", "Impossible de charger les voyages.", "Reisedaten konnten nicht geladen werden."],
  ["Countries", "Pays", "Länder"],
  ["Countries & trips", "Pays et voyages", "Länder und Reisen"],
  ["Countries visited", "Pays visités", "Besuchte Länder"],
  ["Country", "Pays", "Land"],
  ["Country visit added", "Visite de pays ajoutée", "Länderbesuch hinzugefügt"],
  ["Country visits", "Visites de pays", "Länderbesuche"],
  ["Create account", "Créer un compte", "Konto erstellen"],
  ["Create goal", "Créer un objectif", "Ziel erstellen"],
  ["Create one", "Créer un compte", "Ein Konto erstellen"],
  ["Create workout", "Créer une séance", "Training erstellen"],
  ["Creating...", "Création...", "Wird erstellt..."],
  ["Credit", "Crédit", "Kredit"],
  ["Currency", "Devise", "Währung"],
  ["Daily check-ins, streaks, and weekly consistency.", "Pointages quotidiens, séries et régularité hebdomadaire.", "Tägliche Check-ins, Serien und wöchentliche Regelmäßigkeit."],
  ["Dashboard", "Tableau de bord", "Übersicht"],
  ["Days (approx)", "Jours (estimé)", "Tage (ca.)"],
  ["Define goals, break them into milestones, and track completion.", "Définissez des objectifs, divisez-les en étapes et suivez la progression.", "Definiere Ziele, teile sie in Meilensteine auf und verfolge den Fortschritt."],
  ["Delete", "Supprimer", "Löschen"],
  ["Description", "Description", "Beschreibung"],
  ["Description (optional)", "Description (facultatif)", "Beschreibung (optional)"],
  ["Destination", "Destination", "Reiseziel"],
  ["Destination is required.", "La destination est obligatoire.", "Das Reiseziel ist erforderlich."],
  ["Done", "Terminé", "Erledigt"],
  ["Download", "Télécharger", "Herunterladen"],
  ["Edit", "Modifier", "Bearbeiten"],
  ["Edit account", "Modifier le compte", "Konto bearbeiten"],
  ["Edit body metric", "Modifier la mesure corporelle", "Körperwert bearbeiten"],
  ["Edit exercise", "Modifier l'exercice", "Übung bearbeiten"],
  ["Edit goal", "Modifier l'objectif", "Ziel bearbeiten"],
  ["Edit habit", "Modifier l'habitude", "Gewohnheit bearbeiten"],
  ["Edit holding", "Modifier la position", "Position bearbeiten"],
  ["Edit planned trip", "Modifier le voyage prévu", "Geplante Reise bearbeiten"],
  ["Edit snapshot", "Modifier la mesure", "Momentaufnahme bearbeiten"],
  ["Edit transaction", "Modifier la transaction", "Transaktion bearbeiten"],
  ["Edit trip", "Modifier le voyage", "Reise bearbeiten"],
  ["Edit workout", "Modifier la séance", "Training bearbeiten"],
  ["Email", "E-mail", "E-Mail"],
  ["Entries", "Entrées", "Einträge"],
  ["Exercise", "Exercice", "Übung"],
  ["Exercise added", "Exercice ajouté", "Übung hinzugefügt"],
  ["Exercise deleted", "Exercice supprimé", "Übung gelöscht"],
  ["Exercise name", "Nom de l'exercice", "Name der Übung"],
  ["Exercise name is required.", "Le nom de l'exercice est obligatoire.", "Der Name der Übung ist erforderlich."],
  ["Exercise updated", "Exercice mis à jour", "Übung aktualisiert"],
  ["Exercises", "Exercices", "Übungen"],
  ["Expense", "Dépense", "Ausgabe"],
  ["Expenses", "Dépenses", "Ausgaben"],
  ["Expenses (month)", "Dépenses (mois)", "Ausgaben (Monat)"],
  ["Expand sidebar", "Déployer la barre latérale", "Seitenleiste ausklappen"],
  ["Fitness", "Fitness", "Fitness"],
  ["Fitness metrics", "Métriques de fitness", "Fitness-Kennzahlen"],
  ["Get started", "Commencer", "Loslegen"],
  ["Goal added", "Objectif ajouté", "Ziel hinzugefügt"],
  ["Goal deleted", "Objectif supprimé", "Ziel gelöscht"],
  ["Goal metrics", "Métriques des objectifs", "Ziel-Kennzahlen"],
  ["Goal title", "Titre de l'objectif", "Zieltitel"],
  ["Goal updated", "Objectif mis à jour", "Ziel aktualisiert"],
  ["Goals", "Objectifs", "Ziele"],
  ["Good afternoon", "Bon après-midi", "Guten Tag"],
  ["Good evening", "Bonsoir", "Guten Abend"],
  ["Good morning", "Bonjour", "Guten Morgen"],
  ["Habit added", "Habitude ajoutée", "Gewohnheit hinzugefügt"],
  ["Habit deleted", "Habitude supprimée", "Gewohnheit gelöscht"],
  ["Habit metrics", "Métriques des habitudes", "Gewohnheits-Kennzahlen"],
  ["Habit name", "Nom de l'habitude", "Name der Gewohnheit"],
  ["Habit updated", "Habitude mise à jour", "Gewohnheit aktualisiert"],
  ["Habits & goals", "Habitudes et objectifs", "Gewohnheiten & Ziele"],
  ["Habits", "Habitudes", "Gewohnheiten"],
  ["Hello", "Bonjour", "Hallo"],
  ["Holding added", "Position ajoutée", "Position hinzugefügt"],
  ["Holding deleted", "Position supprimée", "Position gelöscht"],
  ["Holding updated", "Position mise à jour", "Position aktualisiert"],
  ["Holdings", "Positions", "Positionen"],
  ["Home", "Accueil", "Start"],
  ["In progress", "En cours", "In Bearbeitung"],
  ["Income", "Revenus", "Einnahmen"],
  ["Income (month)", "Revenus (mois)", "Einnahmen (Monat)"],
  ["Investment", "Investissement", "Investition"],
  ["Key metrics", "Métriques clés", "Wichtige Kennzahlen"],
  ["Key metrics and module snapshots at a glance.", "Métriques clés et aperçus des modules en un coup d'œil.", "Wichtige Kennzahlen und Modulübersichten auf einen Blick."],
  ["Language", "Langue", "Sprache"],
  ["Latest snapshot", "Dernière mesure", "Letzte Momentaufnahme"],
  ["Life", "Vie", "Leben"],
  ["Life MaxXing", "Life MaxXing", "Life MaxXing"],
  ["Life score", "Score de vie", "Life-Score"],
  ["Light", "Clair", "Hell"],
  ["Loading...", "Chargement...", "Wird geladen..."],
  ["Loan", "Prêt", "Darlehen"],
  ["Log exercises, workouts, sets, and body metrics.", "Enregistrez exercices, séances, séries et mesures corporelles.", "Protokolliere Übungen, Trainings, Sätze und Körperwerte."],
  ["Log trips and country visits, and plan upcoming destinations. Photo uploads: TODO.", "Enregistrez voyages et visites de pays, et planifiez vos prochaines destinations. Téléchargement de photos : à venir.", "Protokolliere Reisen und Länderbesuche und plane künftige Ziele. Foto-Uploads: demnächst."],
  ["Logged improvements", "Améliorations enregistrées", "Protokollierte Verbesserungen"],
  ["Logout", "Déconnexion", "Abmelden"],
  ["Main navigation", "Navigation principale", "Hauptnavigation"],
  ["Milestone added", "Étape ajoutée", "Meilenstein hinzugefügt"],
  ["Milestone completed", "Étape terminée", "Meilenstein abgeschlossen"],
  ["Milestone removed", "Étape supprimée", "Meilenstein entfernt"],
  ["Milestone reopened", "Étape rouverte", "Meilenstein wieder geöffnet"],
  ["Milestones", "Étapes", "Meilensteine"],
  ["milestones", "étapes", "Meilensteine"],
  ["Mobile navigation", "Navigation mobile", "Mobile Navigation"],
  ["Module overview", "Aperçu des modules", "Modulübersicht"],
  ["Name", "Nom", "Name"],
  ["Name (optional)", "Nom (facultatif)", "Name (optional)"],
  ["Name is required.", "Le nom est obligatoire.", "Der Name ist erforderlich."],
  ["Net worth", "Valeur nette", "Nettovermögen"],
  ["Net worth & cashflow", "Valeur nette et flux de trésorerie", "Nettovermögen & Cashflow"],
  ["Net worth snapshots", "Mesures de la valeur nette", "Vermögens-Momentaufnahmen"],
  ["New milestone", "Nouvelle étape", "Neuer Meilenstein"],
  ["No account?", "Pas encore de compte ?", "Noch kein Konto?"],
  ["No accounts yet. Add one to track balances and allocation.", "Aucun compte. Ajoutez-en un pour suivre les soldes et la répartition.", "Noch keine Konten. Füge eines hinzu, um Salden und Aufteilung zu verfolgen."],
  ["No body metrics yet.", "Aucune mesure corporelle.", "Noch keine Körperwerte."],
  ["No country visits logged yet.", "Aucune visite de pays enregistrée.", "Noch keine Länderbesuche erfasst."],
  ["No exercises yet. Add exercises to log sets.", "Aucun exercice. Ajoutez des exercices pour enregistrer des séries.", "Noch keine Übungen. Füge Übungen hinzu, um Sätze zu erfassen."],
  ["No goals yet. Create a goal to start tracking milestones and progress.", "Aucun objectif. Créez un objectif pour suivre les étapes et la progression.", "Noch keine Ziele. Erstelle ein Ziel, um Meilensteine zu verfolgen."],
  ["No habits yet. Create a routine to start tracking consistency.", "Aucune habitude. Créez une routine pour suivre votre régularité.", "Noch keine Gewohnheiten. Erstelle eine Routine, um Regelmäßigkeit zu verfolgen."],
  ["No holdings yet. Add positions to track allocation and investments.", "Aucune position. Ajoutez des positions pour suivre la répartition et les investissements.", "Noch keine Positionen. Füge Positionen hinzu, um Aufteilung und Investitionen zu verfolgen."],
  ["No milestones yet. Break this goal into steps.", "Aucune étape. Divisez cet objectif en étapes.", "Noch keine Meilensteine. Teile dieses Ziel in Schritte auf."],
  ["No planned trips yet. Add destinations to your wishlist.", "Aucun voyage prévu. Ajoutez des destinations à votre liste.", "Noch keine geplanten Reisen. Füge Ziele zu deiner Wunschliste hinzu."],
  ["No sets logged yet.", "Aucune série enregistrée.", "Noch keine Sätze erfasst."],
  ["No snapshots yet. Add one to track net worth over time.", "Aucune mesure. Ajoutez-en une pour suivre la valeur nette dans le temps.", "Noch keine Momentaufnahme. Füge eine hinzu, um das Vermögen zu verfolgen."],
  ["No target date", "Aucune date cible", "Kein Zieldatum"],
  ["No transactions yet.", "Aucune transaction.", "Noch keine Transaktionen."],
  ["No trips yet. Add a trip to build your timeline.", "Aucun voyage. Ajoutez un voyage pour créer votre chronologie.", "Noch keine Reisen. Füge eine Reise hinzu, um deine Zeitleiste zu erstellen."],
  ["No workouts yet. Create a workout, then add sets.", "Aucune séance. Créez une séance, puis ajoutez des séries.", "Noch keine Trainings. Erstelle ein Training und füge Sätze hinzu."],
  ["Notes (optional)", "Notes (facultatif)", "Notizen (optional)"],
  ["Objectives & milestones", "Objectifs et étapes", "Ziele & Meilensteine"],
  ["Other", "Autre", "Sonstiges"],
  ["Overview", "Aperçu", "Übersicht"],
  ["Password", "Mot de passe", "Passwort"],
  ["Password must be at least 8 characters. Choose a longer password and try again.", "Le mot de passe doit contenir au moins 8 caractères. Choisissez un mot de passe plus long et réessayez.", "Das Passwort muss mindestens 8 Zeichen enthalten. Wähle ein längeres Passwort und versuche es erneut."],
  ["Password must be 128 characters or fewer. Try a shorter password.", "Le mot de passe doit contenir 128 caractères au maximum. Essayez un mot de passe plus court.", "Das Passwort darf höchstens 128 Zeichen enthalten. Versuche ein kürzeres Passwort."],
  ["Paused", "En pause", "Pausiert"],
  ["Personal records", "Records personnels", "Persönliche Bestleistungen"],
  ["Planned", "Prévu", "Geplant"],
  ["Planned trip added", "Voyage prévu ajouté", "Geplante Reise hinzugefügt"],
  ["Planned trip deleted", "Voyage prévu supprimé", "Geplante Reise gelöscht"],
  ["Planned trip updated", "Voyage prévu mis à jour", "Geplante Reise aktualisiert"],
  ["Planned trips", "Voyages prévus", "Geplante Reisen"],
  ["Please check your details and try again.", "Vérifiez vos informations et réessayez.", "Bitte prüfe deine Angaben und versuche es erneut."],
  ["Preferences", "Préférences", "Einstellungen"],
  ["Progress", "Progression", "Fortschritt"],
  ["Qty", "Qté", "Menge"],
  ["Quantity", "Quantité", "Menge"],
  ["Quantity must be a number.", "La quantité doit être un nombre.", "Die Menge muss eine Zahl sein."],
  ["Quick actions", "Actions rapides", "Schnellaktionen"],
  ["Recent", "Récent", "Kürzlich"],
  ["Recent activity", "Activité récente", "Letzte Aktivitäten"],
  ["Recorded", "Enregistrés", "Erfasst"],
  ["Remove", "Retirer", "Entfernen"],
  ["Reps", "Répétitions", "Wiederholungen"],
  ["Request failed", "La demande a échoué", "Anfrage fehlgeschlagen"],
  ["Retry", "Réessayer", "Erneut versuchen"],
  ["Routines & consistency", "Routines et régularité", "Routinen & Beständigkeit"],
  ["Savings", "Épargne", "Ersparnisse"],
  ["Save changes", "Enregistrer les modifications", "Änderungen speichern"],
  ["Saving...", "Enregistrement...", "Wird gespeichert..."],
  ["Search", "Rechercher", "Suchen"],
  ["Sections", "Sections", "Bereiche"],
  ["Select language", "Choisir la langue", "Sprache auswählen"],
  ["Select theme", "Choisir le thème", "Design auswählen"],
  ["Select workout", "Choisir une séance", "Training auswählen"],
  ["Set added", "Série ajoutée", "Satz hinzugefügt"],
  ["Set removed", "Série supprimée", "Satz entfernt"],
  ["sets", "séries", "Sätze"],
  ["Sign in", "Se connecter", "Anmelden"],
  ["Signing in...", "Connexion...", "Wird angemeldet..."],
  ["Signed in", "Connecté", "Angemeldet"],
  ["Snapshot added", "Mesure ajoutée", "Momentaufnahme hinzugefügt"],
  ["Snapshot deleted", "Mesure supprimée", "Momentaufnahme gelöscht"],
  ["Snapshot updated", "Mesure mise à jour", "Momentaufnahme aktualisiert"],
  ["Some fitness data could not be loaded.", "Certaines données de fitness n'ont pas pu être chargées.", "Einige Fitness-Daten konnten nicht geladen werden."],
  ["Some goal data could not be loaded.", "Certaines données d'objectifs n'ont pas pu être chargées.", "Einige Ziel-Daten konnten nicht geladen werden."],
  ["Some habit data could not be loaded.", "Certaines données d'habitudes n'ont pas pu être chargées.", "Einige Gewohnheits-Daten konnten nicht geladen werden."],
  ["Some travel data could not be loaded.", "Certaines données de voyage n'ont pas pu être chargées.", "Einige Reisedaten konnten nicht geladen werden."],
  ["Some wealth data could not be loaded. Check your session/API and retry.", "Certaines données de patrimoine n'ont pas pu être chargées. Vérifiez la session/API et réessayez.", "Einige Vermögensdaten konnten nicht geladen werden. Prüfe Sitzung/API und versuche es erneut."],
  ["Something went wrong", "Une erreur est survenue", "Etwas ist schiefgelaufen"],
  ["Streak", "Série", "Serie"],
  ["stops", "étapes", "Stopps"],
  ["Symbol", "Symbole", "Symbol"],
  ["Symbol (e.g. AAPL)", "Symbole (ex. AAPL)", "Symbol (z. B. AAPL)"],
  ["Symbol is required.", "Le symbole est obligatoire.", "Das Symbol ist erforderlich."],
  ["System", "Système", "System"],
  ["Target", "Objectif", "Ziel"],
  ["The Modern Estate", "The Modern Estate", "The Modern Estate"],
  ["Theme", "Thème", "Design"],
  ["This month", "Ce mois-ci", "Diesen Monat"],
  ["Title", "Titre", "Titel"],
  ["Title is required.", "Le titre est obligatoire.", "Der Titel ist erforderlich."],
  ["Today", "Aujourd'hui", "Heute"],
  ["Total logged", "Total enregistré", "Insgesamt erfasst"],
  ["Track accounts, transactions, holdings, and net worth snapshots.", "Suivez comptes, transactions, positions et mesures de la valeur nette.", "Verwalte Konten, Transaktionen, Positionen und Vermögens-Momentaufnahmen."],
  ["Tracked", "Suivies", "Erfasst"],
  ["Training & body metrics", "Entraînement et mesures corporelles", "Training & Körperwerte"],
  ["Transaction added", "Transaction ajoutée", "Transaktion hinzugefügt"],
  ["Transaction deleted", "Transaction supprimée", "Transaktion gelöscht"],
  ["Transaction updated", "Transaction mise à jour", "Transaktion aktualisiert"],
  ["Transfer", "Transfert", "Überweisung"],
  ["Travel", "Voyage", "Reisen"],
  ["Travel metrics", "Métriques de voyage", "Reise-Kennzahlen"],
  ["Trip added", "Voyage ajouté", "Reise hinzugefügt"],
  ["Trip deleted", "Voyage supprimé", "Reise gelöscht"],
  ["Trip name", "Nom du voyage", "Name der Reise"],
  ["Trip name is required.", "Le nom du voyage est obligatoire.", "Der Name der Reise ist erforderlich."],
  ["Trip updated", "Voyage mis à jour", "Reise aktualisiert"],
  ["Trips", "Voyages", "Reisen"],
  ["Type", "Type", "Typ"],
  ["Type (weight)", "Type (poids)", "Typ (Gewicht)"],
  ["Type and a valid numeric value are required.", "Le type et une valeur numérique valide sont requis.", "Typ und ein gültiger Zahlenwert sind erforderlich."],
  ["Unable to create account", "Impossible de créer le compte", "Konto konnte nicht erstellt werden"],
  ["Unable to sign in", "Impossible de se connecter", "Anmeldung nicht möglich"],
  ["Uncategorized", "Sans catégorie", "Ohne Kategorie"],
  ["Unit", "Unité", "Einheit"],
  ["Unit is required.", "L'unité est obligatoire.", "Die Einheit ist erforderlich."],
  ["Unavailable", "Indisponible", "Nicht verfügbar"],
  ["Upcoming", "À venir", "Demnächst"],
  ["Update account details. Changes save to your account.", "Mettez à jour les détails du compte. Les modifications sont enregistrées.", "Aktualisiere die Kontodaten. Änderungen werden gespeichert."],
  ["Update exercise details.", "Mettez à jour les détails de l'exercice.", "Aktualisiere die Übungsdaten."],
  ["Update goal details.", "Mettez à jour les détails de l'objectif.", "Aktualisiere die Zieldaten."],
  ["Update habit details.", "Mettez à jour les détails de l'habitude.", "Aktualisiere die Gewohnheitsdaten."],
  ["Update holding details.", "Mettez à jour les détails de la position.", "Aktualisiere die Positionsdaten."],
  ["Update metric details.", "Mettez à jour les détails de la mesure.", "Aktualisiere die Messwerte."],
  ["Update net worth snapshot values.", "Mettez à jour les valeurs de la mesure de la valeur nette.", "Aktualisiere die Werte der Vermögens-Momentaufnahme."],
  ["Update planned trip details.", "Mettez à jour les détails du voyage prévu.", "Aktualisiere die Daten der geplanten Reise."],
  ["Update transaction details.", "Mettez à jour les détails de la transaction.", "Aktualisiere die Transaktionsdaten."],
  ["Update trip details.", "Mettez à jour les détails du voyage.", "Aktualisiere die Reisedaten."],
  ["Update workout details.", "Mettez à jour les détails de la séance.", "Aktualisiere die Trainingsdaten."],
  ["Value", "Valeur", "Wert"],
  ["View all", "Voir tout", "Alle ansehen"],
  ["Visit deleted", "Visite supprimée", "Besuch gelöscht"],
  ["Visited", "Visités", "Besucht"],
  ["We couldn't sign you in. Check your email and password, then try again.", "Impossible de vous connecter. Vérifiez votre e-mail et votre mot de passe, puis réessayez.", "Wir konnten dich nicht anmelden. Prüfe E-Mail und Passwort und versuche es erneut."],
  ["Wealth", "Patrimoine", "Vermögen"],
  ["Wealth metrics", "Métriques du patrimoine", "Vermögens-Kennzahlen"],
  ["Weekly view shows completed check-ins per day (from recent logs).", "La vue hebdomadaire affiche les pointages terminés par jour (à partir des journaux récents).", "Die Wochenansicht zeigt abgeschlossene Check-ins pro Tag (aus den letzten Einträgen)."],
  ["Weight", "Poids", "Gewicht"],
  ["Welcome back", "Bon retour", "Willkommen zurück"],
  ["Workout", "Séance", "Training"],
  ["Workout created", "Séance créée", "Training erstellt"],
  ["Workout date is required.", "La date de la séance est obligatoire.", "Das Trainingsdatum ist erforderlich."],
  ["Workout deleted", "Séance supprimée", "Training gelöscht"],
  ["Workout name (optional)", "Nom de la séance (facultatif)", "Name des Trainings (optional)"],
  ["Workout updated", "Séance mise à jour", "Training aktualisiert"],
  ["Workouts", "Séances", "Trainings"],
  ["Workouts & sets", "Séances et séries", "Trainings & Sätze"],
  ["Workouts logged", "Séances enregistrées", "Erfasste Trainings"],
  ["Your progress", "Votre progression", "Dein Fortschritt"],
  ["Check your password and try again.", "Vérifiez votre mot de passe et réessayez.", "Prüfe dein Passwort und versuche es erneut."],
  ["Name must be 100 characters or fewer.", "Le nom doit contenir 100 caractères au maximum.", "Der Name darf höchstens 100 Zeichen enthalten."],
  ["That email is already registered. Use another email or sign in instead.", "Cette adresse e-mail est déjà enregistrée. Utilisez une autre adresse ou connectez-vous.", "Diese E-Mail-Adresse ist bereits registriert. Verwende eine andere oder melde dich an."],
  ["Verify your email", "Vérifiez votre e-mail", "Bestätige deine E-Mail"],
  ["Verify email", "Vérifier l'e-mail", "E-Mail bestätigen"],
  ["Verify your email to continue", "Vérifiez votre e-mail pour continuer", "Bestätige deine E-Mail, um fortzufahren"],
  ["Verification code", "Code de vérification", "Bestätigungscode"],
  ["Verification email requested", "E-mail de vérification demandé", "Bestätigungs-E-Mail angefordert"],
  ["Enter the 6-digit code we emailed you. It expires in 15 minutes.", "Saisissez le code à 6 chiffres que nous vous avons envoyé. Il expire dans 15 minutes.", "Gib den 6-stelligen Code aus unserer E-Mail ein. Er läuft in 15 Minuten ab."],
  ["Enter the 6-digit code from the email.", "Saisissez le code à 6 chiffres reçu par e-mail.", "Gib den 6-stelligen Code aus der E-Mail ein."],
  ["Enter verification code", "Saisir le code de vérification", "Bestätigungscode eingeben"],
  ["Resend code", "Renvoyer le code", "Code erneut senden"],
  ["Resend code in", "Renvoyer le code dans", "Code erneut senden in"],
  ["Resend verification code", "Renvoyer le code de vérification", "Bestätigungscode erneut senden"],
  ["That code has expired. Request a new code and try again.", "Ce code a expiré. Demandez un nouveau code et réessayez.", "Dieser Code ist abgelaufen. Fordere einen neuen Code an und versuche es erneut."],
  ["That code is incorrect or no longer valid. Check your email and try again.", "Ce code est incorrect ou n'est plus valide. Vérifiez votre e-mail et réessayez.", "Dieser Code ist falsch oder nicht mehr gültig. Prüfe deine E-Mail und versuche es erneut."],
  ["Too many incorrect attempts. Request a new code and try again.", "Trop de tentatives incorrectes. Demandez un nouveau code et réessayez.", "Zu viele falsche Versuche. Fordere einen neuen Code an und versuche es erneut."],
  ["Your email is verified. Sign in to continue.", "Votre e-mail est vérifié. Connectez-vous pour continuer.", "Deine E-Mail ist bestätigt. Melde dich an, um fortzufahren."],
  ["Email verified", "E-mail vérifié", "E-Mail bestätigt"],
  ["Email already verified", "E-mail déjà vérifié", "E-Mail bereits bestätigt"],
  ["Account created. Check your email for the verification code.", "Compte créé. Consultez votre e-mail pour le code de vérification.", "Konto erstellt. Prüfe deine E-Mail auf den Bestätigungscode."],
  ["One last step", "Une dernière étape", "Ein letzter Schritt"],
  ["At least 8 characters.", "Au moins 8 caractères.", "Mindestens 8 Zeichen."],
  ["Already verified?", "Déjà vérifié ?", "Bereits bestätigt?"],
  ["We sent a verification code to", "Nous avons envoyé un code de vérification à", "Wir haben einen Bestätigungscode gesendet an"],
  ["We could not send the verification email. No account was created. Please try again in a moment.", "Nous n'avons pas pu envoyer l'e-mail de vérification. Aucun compte n'a été créé. Réessayez dans un instant.", "Die Bestätigungs-E-Mail konnte nicht gesendet werden. Es wurde kein Konto erstellt. Versuche es gleich noch einmal."],
  ["Email delivery is not configured yet, so we cannot create accounts. Please contact support.", "L'envoi d'e-mails n'est pas encore configuré, nous ne pouvons donc pas créer de comptes. Contactez le support.", "E-Mail-Versand ist noch nicht eingerichtet, daher können keine Konten erstellt werden. Bitte kontaktiere den Support."],
  ["We could not reach the server. Check your connection and try again.", "Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.", "Der Server ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut."],
  ["Please check your details and try again.", "Vérifiez vos informations et réessayez.", "Prüfe deine Angaben und versuche es erneut."],
  ["Unable to sign in", "Impossible de se connecter", "Anmeldung nicht möglich"],
  ["Unable to create account", "Impossible de créer le compte", "Konto konnte nicht erstellt werden"],
  ["Unable to verify email", "Impossible de vérifier l'e-mail", "E-Mail konnte nicht bestätigt werden"],
  ["Unable to resend the verification email", "Impossible de renvoyer l'e-mail de vérification", "Bestätigungs-E-Mail konnte nicht erneut gesendet werden"],
];

const BY_LANGUAGE: Record<Language, Map<string, string>> = {
  en: new Map(),
  fr: new Map(ENTRIES.map(([en, fr]) => [en, fr])),
  de: new Map(ENTRIES.map(([en, , de]) => [en, de])),
};

export function resolveLanguage(value: unknown): Language {
  return value === "fr" || value === "de" || value === "en" ? value : "en";
}

export function detectBrowserLanguage(): Language {
  if (typeof navigator === "undefined") return "en";
  for (const candidate of [navigator.language, ...(navigator.languages ?? [])]) {
    const code = (candidate || "").slice(0, 2).toLowerCase();
    if (code === "en" || code === "fr" || code === "de") return code;
  }
  return "en";
}

export function getInitialLanguage(): Language {
  if (typeof window === "undefined") return "en";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "fr" || stored === "de") return stored;
  } catch {
    // Storage can be unavailable (private browsing / restricted contexts).
  }
  return detectBrowserLanguage();
}

export function translate(language: Language, key: string): string {
  return BY_LANGUAGE[language].get(key) ?? key;
}

/**
 * Bridge used by class-free legacy components. The provider keeps this in sync
 * with the active language and re-renders its subtree on every change, so the
 * output is identical to `useT()` while avoiding per-component wiring.
 */
let currentLanguage: Language = "en";

export function setCurrentLanguage(language: Language): void {
  currentLanguage = language;
}

export function tr(key: string): string {
  return translate(currentLanguage, key);
}

/** Locale-aware formatting helpers for components using the bridge. */
export function trDate(
  value: string | number | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions,
): string {
  return formatDate(currentLanguage, value, options);
}

export function trNumber(value: number | null | undefined, options?: Intl.NumberFormatOptions): string {
  return formatNumber(currentLanguage, value, options);
}

export function trCurrency(
  value: number | null | undefined,
  currency = "USD",
  options?: Intl.NumberFormatOptions,
): string {
  return formatCurrency(currentLanguage, value, currency, options);
}

export function getLocale(language: Language): string {
  return LOCALES[language];
}

export function formatDate(
  language: Language,
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  if (value == null || value === "") return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(getLocale(language), options).format(date);
}

export function formatNumber(
  language: Language,
  value: number | null | undefined,
  options: Intl.NumberFormatOptions = {},
): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat(getLocale(language), options).format(value);
}

export function formatCurrency(
  language: Language,
  value: number | null | undefined,
  currency = "USD",
  options: Intl.NumberFormatOptions = { style: "currency", currency, maximumFractionDigits: 0 },
): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat(getLocale(language), {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    ...options,
  }).format(value);
}

export interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => void;
  cycleLanguage: () => void;
  t: (key: string) => string;
  formatDate: (value: string | number | Date | null | undefined, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (value: number | null | undefined, options?: Intl.NumberFormatOptions) => string;
  formatCurrency: (value: number | null | undefined, currency?: string, options?: Intl.NumberFormatOptions) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: PropsWithChildren) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  // Keep the bridge in sync during render so descendants see the new language
  // in the same commit as the context update.
  setCurrentLanguage(language);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Persistence is best-effort.
    }
  }, [language]);

  const setLanguage = useCallback((next: Language) => setLanguageState(resolveLanguage(next)), []);
  const cycleLanguage = useCallback(() => {
    setLanguageState((current) => {
      const order: Language[] = ["en", "fr", "de"];
      return order[(order.indexOf(current) + 1) % order.length] ?? "en";
    });
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      language,
      setLanguage,
      cycleLanguage,
      t: (key) => translate(language, key),
      formatDate: (dateValue, options) => formatDate(language, dateValue, options),
      formatNumber: (numberValue, options) => formatNumber(language, numberValue, options),
      formatCurrency: (currencyValue, currency = "USD", options) =>
        formatCurrency(language, currencyValue, currency, options),
    }),
    [language, setLanguage, cycleLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used within I18nProvider");
  return value;
}

/** Convenience hook for components that only need the translate function. */
export function useT(): (key: string) => string {
  return useI18n().t;
}
