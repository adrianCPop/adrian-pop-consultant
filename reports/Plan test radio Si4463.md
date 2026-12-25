# Planul testului radio: Si4463 ca martor, HopeRF ca probă

Scopul: afli, cu piese de câteva zeci de euro și fără nicio placă proprie, dacă Pocket poate primi AIS și cu ce radio. Testul are patru etape. Fiecare se termină cu un „trece” sau „nu trece” scris dinainte, ca să nu te păcălești singur.

Modulele HopeRF pe care le-ai comandat nu sunt bani pierduți. Ele devin proba, iar două module Si4463 devin martorul: un radio despre care se știe că prinde AIS, pus pe aceeași antenă, în același loc. Fără martor, dacă HopeRF nu prinde nimic, nu ai de unde ști dacă de vină e cipul, antena, legăturile sau lipsa de nave.

Ai comandat RFM98PW-169S2, iar programul de probă pentru el este scris: se află în folderul `hardware/sx1276-ais-test`. Etapa 2 de mai jos spune cum îl legi și cum îl folosești.

## Două reguli înainte de orice

1. **Nu emite niciodată.** Atât Si4463, cât și RFM98PW sunt emițătoare-receptoare, iar RFM98PW are un amplificator de 0,5 W. Canalele AIS sunt canale de siguranță. Programele din acest plan doar ascultă; nu încărca exemple de „transmit” pe aceste module cât timp sunt acordate pe 162 MHz.
2. **Atenție la tensiuni.** Si4463 merge la 3,3 V. RFM98PW cere 5,0–6,0 V pe pinul VCC (peste 6 V se strică), dar pinii lui de date suportă cel mult 3,3 V, iar pinul 9 scoate el însuși 3,3 V. Nu lega acel pin 9 la 3,3 V al plăcii ESP32 și nu lega 5 V la niciun pin de date.

## Ce cumperi

| Piesă | Câte | Preț orientativ | De ce |
|---|---|---|---|
| Modul Si4463 de 150 MHz: NiceRF RF4463PRO-150 | 2 | circa 6 USD bucata (spus de autorul proiectului) | Martorul. Numai varianta de 150 MHz; cele de 433/868 MHz nu merg. |
| Placă WeMos D1 Mini ESP32 | 1–2 | 5–8 EUR (estimarea mea) | Placa pe care autorul proiectului a făcut schema de legături. |
| Antenă VHF marină 156–162 MHz cu SMA, sau un fir de 45 cm | 1 | 5–15 EUR (estimarea mea) | Aceeași antenă pentru ambele radiouri. |
| Cablu scurt SMA, fire de legătură, placă de probă | – | 5–10 EUR | Legături. |
| Condensator 100 µF | 2 | sub 1 EUR | Pe 3,3 V, cerut de autor ca placa să nu se reseteze la pornirea Wi-Fi. |
| Opțional: stick RTL-SDR | 1 | 30–40 EUR (estimarea mea) | Arbitru independent, cu programul AIS-catcher pe Mac. |

Modulele HopeRF le ai deja pe drum. Placa Waveshare cu ecran îți trebuie abia la etapa 3.

Comenzile sub 150 EUR spre Canare nu plătesc IGIC, dar din 1 iulie 2026 coletele din afara UE plătesc 3 EUR pe categorie de produs.

## Etapa 1: Si4463 cu un program gata făcut

Folosești proiectul deschis [HoverClub AIS receiver](https://github.com/HoverClub/AIS-receiver-WiFI-collisiion-prediction) neschimbat. Este licențiat permisiv (text de tip MIT), rulează unul sau două module Si4463 pe un singur ESP32 și scoate mesajele AIS pe USB. Atenție: proiectul are o lună și un singur autor, deci îl tratezi ca punct de plecare, nu ca garanție.

### Legăturile pe D1 Mini ESP32

Luate din fișierul `src/defines.h` al proiectului, secțiunea D1MINI. Schema autorului este în `hardware/Receiver.pdf`; dacă diferă de tabel, are dreptate fișierul `defines.h` al versiunii pe care o încarci.

| Semnal pe modulul Si4463 | Radio 1 | Radio 2 |
|---|---|---|
| VCC | 3,3 V | 3,3 V |
| GND | GND | GND |
| SDN | GPIO17 | GPIO17 (comun) |
| nSEL | GPIO16 | GPIO4 |
| SCK | GPIO23 | GPIO23 (comun) |
| SDI (intrarea de date a modulului) | GPIO18 | GPIO18 (comun) |
| SDO (ieșirea de date a modulului) | GPIO19 | GPIO19 (comun) |
| GPIO0 (ceasul de biți) | GPIO22 | GPIO25 |
| GPIO1 (datele primite) | GPIO21 | GPIO32 |

Pornește cu un singur radio. Al doilea se detectează singur când îl adaugi.

Dacă vrei altă placă: lista de pini pentru ESP32 DevKit clasic din același fișier folosește GPIO6, 7 și 8, care pe modulele ESP32 clasice sunt legate la memoria internă (citirea mea a codului). Pe DevKit clasic schimbă acei pini înainte de compilare. Pentru ESP32-S3 există o configurație separată, `s3_devkit_debug`.

### Pașii

1. Instalează PlatformIO, descarcă proiectul și încarcă varianta `d1mini_debug`.
2. Deschide monitorul serial la 115200 și trimite comanda `D` (mod depanare). La pornire programul scrie o linie de felul „Radio module 0 : Part# 4463 … ROM ID …”. Dacă linia apare cu 4463, legăturile SPI sunt bune.
3. Verifică revizia cipului. Fișierul `src/radio_config.h` din proiect este cel pentru revizia B1 (este identic cu `hardware/radio_configB1rx.h`, am comparat amprentele). Dacă modulele tale sunt revizia C2, pui în loc `hardware/radio_configC2rx.h`, cum scrie în `hardware/README.MD`. Din ce țin minte din documentația Silicon Labs, ROM ID 03 înseamnă B1 și 06 înseamnă C2; verifică în fișa cipului.
4. Du-te cu antena într-un loc cu vedere spre port sau spre culoarul feriboturilor și lasă-l să meargă 30 de minute, cu ieșirea salvată într-un fișier.
5. Numără liniile `!AIVDM` și pe ce canal au venit (al cincilea câmp, A sau B).

Cu un singur radio, comenzile `A`, `B` și `X` aleg canalul A, canalul B sau salt între ele. Comenzile `1`–`5` schimbă câți biți de preambul cere programul; valoarea de pornire este 8.

### Cum măsori, fără alt receptor

O navă de clasa A în mers trimite poziția la intervale fixe, după viteză: la 10 secunde sub 14 noduri, la 6 secunde între 14 și 23 de noduri, la 2 secunde peste 23 de noduri; la ancoră, la 3 minute. Alege un feribot aflat la 1–3 mile, vezi-i viteza pe o hartă AIS de pe internet și numără câte mesaje de poziție ai primit de la el în 10 minute față de câte trebuiau să vină.

Exemplu: un feribot la 12 noduri trebuie să dea 60 de mesaje în 10 minute. Dacă ai primit 51, rata ta este 85%.

### Trece sau nu trece (pragurile sunt propunerea mea)

- **Trece:** mesaje cu sumă de control bună pe ambele canale și cel puțin 80% din mesajele așteptate de la o navă aflată la 2–3 mile.
- **Nu trece:** nimic decodat, sau sub 50%. Cauza cea mai probabilă este atunci legătura, revizia cipului sau antena, nu cipul, pentru că dAISy și MAIANA primesc AIS cu aceeași familie de cipuri. Aici ajută stick-ul RTL-SDR ca arbitru.

Notează și cea mai îndepărtată navă decodată. Este prima ta cifră de rază măsurată.

## Etapa 2: HopeRF RFM98PW pe aceeași masă

Întrebarea la care răspunde: prinde cipul SX1276 AIS, și cât față de Si4463? Nimeni nu a publicat un răspuns, deci orice rezultat este o informație nouă.

**2a. Trece semnalul prin modul?** Acordezi modulul pe 161,975 MHz în mod FSK și citești nivelul de semnal de multe ori pe secundă. Dacă vezi salturi scurte, de circa 27 de milisecunde, în aceleași momente în care Si4463 decodează un mesaj, partea de radio a modulului lasă să treacă 162 MHz. Dacă nu vezi nimic, te oprești aici.

**2b. Mod continuu cu sincronizator de biți.** SX1276 scoate atunci ceas pe DIO1 și date pe DIO2, adică aceeași pereche de semnale pe care decodorul din etapa 1 o primește de la Si4463. Setări de pornire: 9.600 bit/s, deviație 2,4 kHz, filtru de 10,4 sau 12,5 kHz. Riscul cunoscut: fișa cipului cere un preambul de tip 0101, iar AIS, după codarea NRZI, arată ca 0011. Poate să se sincronizeze sau nu; asta afli.

**2c. Rezervă: fără sincronizator.** Datele brute ies pe DIO2, fără ceas, iar ceasul îl reface programul din momentele în care semnalul își schimbă nivelul. Ocolește exact problema de la 2b, dar este sensibil la o abatere de frecvență a modulului: mai întâi corectezi abaterea (vezi mai jos), apoi îl judeci.

### Programul de probă

Se află în `hardware/sx1276-ais-test` și face toate cele trei încercări, 2a–2c, dintr-o singură încărcare. Doar ascultă: singurul loc din program care schimbă modul cipului refuză orice mod de emisie.

Ce este verificat și ce nu:

- Partea care transformă biții în mesaje AIS trece 966 de verificări pe Mac, printre care un mesaj AIS real, cunoscut. Am plantat 29 de greșeli în ea, pe rând, și testele le-au prins pe toate.
- Un recenzent independent a comparat fiecare valoare scrisă în cip cu fișa tehnică și nu a găsit nicio greșeală. A găsit alte lucruri, pe care le-am corectat: o calibrare care lipsea, un ceas de 1 MHz lăsat pornit pe un pin (armonica lui cade pe 162,000 MHz, între cele două canale) și cifre din raport care te-ar fi indus în eroare.
- **Programul pentru placă se compilează, dar nu a rulat niciodată pe piese.** L-am compilat cu PlatformIO pe 25 decembrie 2026, pentru WeMos D1 Mini ESP32 și pentru ESP32-S3, fără avertismente. Primele rulări pe piese le faci tu; e de așteptat să fie ceva de reparat la prima încercare.

### Legăturile RFM98PW pe D1 Mini ESP32

| Pin modul | Nume | Unde îl legi |
|---|---|---|
| 1 | ANT | antenă de 50 Ω pentru 156–162 MHz |
| 2, 16, 17 | GND | GND |
| 5 | VCC | 5 V (între 5,0 și 6,0 V) |
| 7 | DIO1/DCLK | GPIO22 |
| 8 | DIO2/DATA | GPIO21 |
| 9 | 3.3V | **nu îl lega nicăieri** (este o ieșire) |
| 10 | MISO | GPIO19 |
| 11 | MOSI | GPIO18 |
| 12 | SCK | GPIO23 |
| 13 | NSS | GPIO16 |
| 14 | RESET | GPIO17 |
| 3, 4, 6, 15 | DIO3, DIO4, DIO0, DIO5 | nefolosiți |

Sunt aceleași poziții ca la Si4463 din etapa 1, ca să folosești aceleași fire. Atenție: SCK și MOSI nu sunt pe pinii SPI obișnuiți ai plăcii (18 și 23), ci invers. Leagă după tabel, nu după etichetele plăcii.

Trei măsuri de siguranță:

- Pune o rezistență de 10–100 kΩ între NSS (pinul 13) și 3,3 V al plăcii ESP32. Cât timp placa repornește sau o programezi, pinii ei plutesc; cu NSS ținut sus, modulul ignoră orice apare pe celelalte fire.
- Nu alimenta modulul fără antenă sau fără o sarcină de 50 Ω pe pinul 1.
- Intrarea modulului suportă cel mult +10 dBm. O stație VHF sau un transponder AIS care emite la un metru-doi de antena de test poate depăși asta. Ține antena de test departe de antena bărcii sau nu emite cât e legată.

Alimentarea: măsoară cu multimetrul pinul de 5 V al plăcii ESP32. Pe multe plăci el dă 4,6–4,8 V, sub minimul de 5,0 V din fișa RFM98PW. Dacă e sub 5,0 V, alimentează modulul dintr-o sursă separată de 5 V, cu masa comună.

### Pașii

1. PlatformIO este deja instalat pe Mac (comanda `pio`). În folderul `hardware/sx1276-ais-test` rulezi `pio run -e d1mini -t upload`, apoi `pio device monitor`.
2. La pornire programul citește un registru al cipului. Dacă scrie „no SX1276”, verifică alimentarea și firele; nu merge mai departe.
3. **2a.** La fiecare 10 secunde apare o linie de stare. Uită-te la `bursts` și la `max`. Dacă `bursts` crește când trec nave (și Si4463 decodează în aceleași momente), modulul aude 162 MHz.
4. **2b.** Programul pornește cu sincronizatorul de biți activ. Urmărește `good` și liniile `!AIVDM`.
5. Citește `freq error`. Dacă arată constant câteva sute de hertzi sau mai mult, apasă `+` sau `-` (244 Hz la o apăsare) până se apropie de zero. Este abaterea cristalului din modul.
6. Încearcă lățimile de filtru cu `w` și, dacă o navă e foarte aproape, scade amplificarea cu `g`.
7. **2c.** Apasă `s` ca să oprești sincronizatorul și repetă pașii 5 și 6.
8. Apasă `m` ca să vezi lista navelor auzite și câte mesaje a dat fiecare.

### Cum citești linia de stare

```
# t 120s  quiet -118 dBm  min -121  max -74  bursts 14 (+1 long, 2 other)  flags 380  good 9  badcrc 17  refused 0  freq error +850 Hz (11 bursts)
```

- `bursts`: de câte ori semnalul a stat cu 10 dB peste liniște cam cât un mesaj AIS (15–40 ms). `long` sunt mesaje pe mai multe sloturi, `other` nu sunt AIS.
- `good`: mesaje cu suma de control bună și cu lungimea potrivită tipului lor. Zgomotul singur nu a dat niciunul în echivalentul a 43 de ore de simulare.
- `flags` și `badcrc`: **zgomotul singur dă cam 375 și cam 15 pe linie.** Doar un `badcrc` clar peste 15 înseamnă mesaje stricate pe drum.
- `bursts` mare și `good` zero: modulul aude navele, dar biții nu se refac. Acesta este rezultatul „aude, dar nu decodează”.
- `LOST`: nu trebuie să apară niciodată.

Un singur rând `!AIVDM` nu este încă o dovadă. Dovada este același MMSI de mai multe ori, în ritmul în care raportează o navă (la 2–10 secunde în mers), sau aceeași navă văzută și de Si4463.

Programul ascultă un singur canal o dată (`a` sau `b`), iar navele alternează între cele două. Deci aude cel mult jumătate din mesajele unei nave. Compară cu Si4463 doar pe același canal.

Trimite-mi ce scrie pe serial la primele rulări, inclusiv dacă nu compilează.

### Cum compari

Aceeași antenă, același loc, în blocuri alternate de 10 minute: Si4463, HopeRF, Si4463, HopeRF. Compari rata pe aceeași navă sau, dacă traficul e des, numărul total de mesaje bune pe minut.

### Trece sau nu trece (propunerea mea)

- **Trece:** HopeRF prinde cel puțin 80% din cât prinde Si4463. Atunci alegi după preț, mărime și tensiune, unde Si4463 rămâne mai comod (3,3 V, modul mai mic, fără amplificator nefolosit).
- **La limită:** 50–80%. Merge, dar pierzi rază; rămâi pe Si4463.
- **Nu trece:** sub 50% sau nimic. Închizi subiectul SX1276 și scoți RFM98PW din lista de piese.

## Etapa 3: zgomotul propriu

Întrebarea: cât strică ecranul, Wi-Fi-ul și încărcarea recepția? Este riscul numărul doi din raport și nu l-a măsurat nimeni.

Programul din etapa 1 citește deja nivelul de semnal al fiecărui radio de două ori pe secundă. Unde îl afișează nu am verificat; dacă nu apare în pagina de setări sau în modul de depanare, se adaugă o linie de afișare.

Măsori nivelul de fond (când nu emite nicio navă) în aceste situații, cu antena în aceeași poziție:

| Situație | Ce notezi |
|---|---|
| Doar ESP32 și radio, Wi-Fi oprit (comanda `W`) | nivelul de bază |
| Wi-Fi pornit | diferența |
| Placa Waveshare cu ecran pornită la 5 cm de antenă | diferența |
| Aceeași, la 15 cm | diferența |
| Ecran cu lumina la maxim și la minim | diferența |
| Placa Waveshare la încărcare prin USB-C | diferența |

Apoi repeți numărătoarea de mesaje din etapa 1 în cea mai rea situație.

**Trece (propunerea mea):** fondul urcă cu cel mult 3 dB și rata de mesaje scade cu cel mult 10%. Între 3 și 10 dB, placa RF trebuie să aibă filtru la 162 MHz, regulator separat și antena cât mai departe de ecran. Peste 10 dB, forma carcasei trebuie regândită înainte de orice placă.

Tot aici măsori consumul real, cu un tester USB: ecran și Wi-Fi pornite, apoi Wi-Fi oprit și lumina redusă. Din el iese autonomia adevărată.

## Etapa 4: raza

De pe mal sau de pe barcă, cu antena la 2 m deasupra apei, o oră. Pentru fiecare navă decodată notezi distanța (din poziția ei și poziția ta) și felul: navă mare, velier cu transponder de clasa B.

Ce cauți: cea mai mare distanță la care mai prinzi cel puțin jumătate din mesajele unei nave mari și ale unui velier. Calculul din raport dădea 6–9 mile față de veliere; autorul proiectului vorbește de circa 3 mile cu un fir de 45 cm. Cifra ta măsurată o pui pe pagina produsului.

## Ce hotărăști la sfârșit

| Rezultat | Ce faci |
|---|---|
| Si4463 trece, HopeRF nu | Si4463 devine radioul din lista de piese; desenezi placa RF pentru două module Si4463, fără al doilea procesor. |
| Trec amândouă | Rămâi tot pe Si4463, pentru tensiune, mărime și preț; păstrezi HopeRF ca rezervă documentată. |
| Si4463 nu trece nici după verificarea cu RTL-SDR | Nu desenezi nicio placă. Cumperi un dAISy ca referință și cauți diferența. |
| Zgomotul trece de 10 dB | Schimbi întâi așezarea antenei și a ecranului în carcasă. |
| Raza iese sub 3 mile | Pocket se descrie ca aparat de rază scurtă, sau rămâne proiect deschis, cum scria în concluzia raportului. |

## Ce nu am verificat

- Nu am rulat programul HoverClub; am citit doar codul și descrierea. Autorul spune că merge până pe la 3 mile.
- Numele pinilor de pe modulul RF4463PRO le iei din fișa modulului, aflată în folderul `hardware` al proiectului.
- Valorile ROM ID pentru reviziile B1 și C2 sunt din memorie.
- Setările pentru SX1276 sunt din fișa cipului și au fost verificate de un al doilea cititor, dar nu le-a încercat nimeni pe AIS.
- Programul de probă pentru RFM98PW nu a fost compilat și nu a rulat pe piese.
- Cât de mult strică o abatere de frecvență refacerea ceasului din etapa 2c: pe Mac rezistă la o deformare de 40 de microsecunde a impulsurilor și cade la 60; câți hertzi înseamnă asta la acest cip este o estimare (puțin peste 1 kHz), nu o măsurătoare.
- Cifrele în dBm sunt ale cipului, neverificate cu o sursă etalonată.
- Cum comută modulul antena între recepție și emisie: nicio fișă nu o spune.
- Prețurile marcate „estimarea mea” nu vin dintr-o ofertă.
