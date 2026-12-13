# Windhager myComfort

Überwachen Sie einen Windhager-Kessel (Pellets, Holz, Gas, Öl) in Gladys: Temperaturen, Brenner, Alarme und Betriebsstunden, gelesen vom myComfort-Gateway (RC7030) im Heimnetz.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Windhager myComfort** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie die **Gateway-Adresse** (IP des myComfort-Gateways in Ihrem Netz), den **Port** (standardmäßig 80), den **Benutzernamen** und das **Passwort** der Weboberfläche sowie das Aktualisierungsintervall (mindestens eine Minute) ein. Klicken Sie auf **Verbindung testen**: Die Anzahl der gefundenen Kessel wird angezeigt. Öffnen Sie dann den Tab **Entdeckung** und fügen Sie Ihren Kessel hinzu.

## Verwendung

Jeder Kessel wird ein Gerät mit: Kesseltemperatur, Solltemperatur, Kesselleistung (%), Brenner läuft, Alarm, Anzahl der Brennerstarts und Betriebszeit. Die Werte werden im gewählten Intervall gelesen.

## Szenen und Dashboards

- **Auslöser**: _Brenner gestartet oder gestoppt_ und _Kesselalarm ausgelöst oder gelöscht_ (Variablen: Brennerzustand, Leistung, Alarmcode).
- **Aktion**: _Kessel jetzt lesen_ liefert Kesseltemperatur, Brenner- und Alarmzustand.
- **Widget** _Kesselstatus_: Kessel- und Solltemperatur, Brenner- und Alarmzustand sowie eine Schaltfläche zum Aktualisieren.

## Einschränkungen

- Die Integration spricht nur mit dem Gateway in Ihrem lokalen Netz (kein Windhager-Cloud-Konto) und liest nur: Sie ändert nie eine Einstellung des Kessels.
- Die Gateway-API stammt aus dem Community-Client [mycomfortclient](https://github.com/sarabanjina/mycomfortclient), getestet an einer BioWIN II. Andere Modelle liefern evtl. weniger Werte: Ein nicht verfügbarer Wert wird einfach nicht veröffentlicht.
- Die Windhager-App kann das lokale Gateway-Passwort ändern: Aktualisieren Sie es hier, wenn der Verbindungstest abgelehnt wird.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-windhager-mycomfort/issues).
