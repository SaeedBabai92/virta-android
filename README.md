# Virta Android 0.1.0

Virta kirjaa menot, tulot, säästöt ja sijoitukset yhteen puhelimeen. Asennuspaketti sisältää käyttöliittymän, laskennan ja päivätyt lähtökurssit. Sovellus käyttää laitteen Android System WebView -komponenttia. Päivitä se ennen käyttöä. Sovellustunnus on `fi.virta.kulut`.

## Käyttö

- Ensimmäinen käynnistys avaa omat tyhjät tiedot. Vietnamin matkan oletus on 800 euroa ja 30 päivää ensimmäisestä avauksesta. Muokkaa päiviä ja kulurajaa budjetista. Vietnam-valikosta vaihdat kuukausinäkymään.
- Avaa muunnin painamalla valuuttatunnusta. Valitse valuutta ja paina Päivitä. Vertaa lähteen päivämäärää ja viimeistä tarkistusta. Frankfurterin päiväkurssi on arvio. Kurssi tarkistetaan sovellusta käytettäessä, kun puhelimen kalenteripäivä vaihtuu. Epäonnistuneen haun jälkeen sovellus yrittää uudelleen ja säilyttää aiemman kurssin.
- Kirjaa 60 000 dongia painamalla pluspainiketta ja näppäimiä 6, 0 ja 000. Valitse maksutapa ja menoluokka. Luokka tallentaa pienen ostoksen. Vaihtokurssi ilmoitetaan paikallisina yksikköinä yhtä euroa kohti. Oma käteiskurssi koskee käteistä. Toteutuneen korttiveloituksen voi merkitä avaamalla tapahtuman.
- Asetuksista voi kokeilla esimerkkitietoja erillään omista kirjauksista. Esimerkkiviikko on tilapäinen. Sovelluksen uusi käynnistys palaa omiin tietoihin.
- Excel-vienti toimii Androidin tiedostovalitsimella. Valitse puhelimen paikallinen kansio ilman verkkoyhteyttä. Vientiraja on 8 MiB. Excel on tilannekuva eikä sovelluksessa ole tuontia. Jos Android sulkee sovelluksen kesken tiedoston valinnan, aloita vienti uudelleen.

Tiedot tallentuvat sovelluksen paikalliseen WebView-tallennustilaan. Jos poistat sovelluksen tai tyhjennät sen tiedot, kirjaukset häviävät. Säilytä Excel-kopio erillään laitteesta. Jos tallennusvaroitus näkyy, vie tiedot ennen sulkemista. Kurssipyyntö kohdistuu kiinteään osoitteeseen `https://api.frankfurter.dev/v2/rates?base=EUR`. Sovellus ei liitä pyyntöön kirjauksia. Yhteys käyttää laitteen HTTPS-varmenteita.

## Rakentaminen

Tarvitaan Node.js 20 tai uudempi, JDK 21, Android SDK Platform 36 sekä Build Tools 36.0.0. Määritä ANDROID_HOME ja tarvittaessa JAVA_HOME. Rakennus ei vaadi npm-asennusta tai verkkoa, kun nämä työkalut ovat valmiina.

```sh
node tools/build.cjs
```

Allekirjoitettu tiedosto syntyy polkuun `build/Virta-0.1.0.apk`. Ensimmäinen ajo luo testiallekirjoituksen avaimen ja salasanan paikalliseen .local-kansioon. Suojaa ne ja säilytä sama avain tulevia päivityksiä varten. Älä siirrä niitä versionhallintaan. Uusi itsenäinen klooni luo eri avaimen. Sillä ei voi päivittää aiemmalla avaimella asennettua versiota.

## Tarkistaminen

Käyttöliittymätestit käyttävät koneelle asennettua Chromea ja Playwrightia. Aja projektin juuressa.

```sh
npm ci --omit=optional
npm run check
```

Tarkistus rakentaa APK:n, tarkistaa Androidin sovellustiedot, oikeudet, resurssit, allekirjoituksen ja kohdistuksen. Käyttöliittymätestit purkavat sisällön APK:sta, simuloivat kurssivastaukset, verkkokatkot ja viestikanavan ja tarkistavat Excel-paketin myös Java-koodilla. VIRTA_FIXTURE-ympäristömuuttujalla voi antaa testin ensimmäiseksi vastaukseksi 28.12.2026 tallennetun Frankfurterin EUR-taulukon. Muiden skenaarioiden kurssit ovat synteettisiä.

Asenna laitetestiin APK avaamalla se puhelimesta. Todennettavat vaiheet ovat ensimmäinen avaus lentotilassa, kirjauksen säilyminen pakotetun sulkemisen jälkeen, kurssin tarkistus verkossa, siirtyminen takaisin lentotilaan sekä XLSX-tiedoston tallennus ja avaaminen. Myös Androidin takaisin-painike, näppäimistö, tiedostovalitsin ja puhelimen pikkunäyttö edellyttävät laitetestiä.

## Riippuvuudet

Käyttöliittymä ja laskenta ovat assets-kansiossa. Androidin käynnistys, verkkoyhteys ja Excel-vienti ovat src-kansiossa. JSZip 3.10.1 sisältyy pakettiin. Sen ja pakon lisenssit ovat tiedostossa assets/lib/LICENSE.txt. Lucide-kuvakkeiden lisenssi on tiedostossa assets/index.html.
