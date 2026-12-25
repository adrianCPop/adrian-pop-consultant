# Deckfin Pocket se poate construi; banii vin încet

Pocket se poate construi, dar nu cu radioul ales ca referință: modulul RFM98PW-169S2 (cip SX1276) nu are nicio recepție AIS publicată, pe când alternativa ta, N540AS-169M, folosește cipul Si4463, familia din toate receptoarele AIS ieftine care merg. Schimbă radioul pe Si4463, renunță la al doilea procesor, pune divizorul de antenă direct pe PCB și fă un test pe masă de sub 50 EUR înainte de orice placă. Ținta de 75 EUR pe piese nu este realistă pentru varianta planificată (105–145 EUR la o bucată, 90–100 EUR la 100); cu schimbările de mai sus ajungi la 72–83 EUR la 100 de bucăți, dar cu un ecran care nu se vede în soare și o carcasă neetanșă, iar un Pocket pe care îl poți vinde costă mai degrabă 95–130 EUR în piese. Piața are un loc gol real (cercetarea nu a găsit de vânzare niciun receptor AIS portabil, pe baterie, cu ecran propriu; cel mai apropiat produs este Icom IC-M94DE la 365–450 EUR), dar firmele comparabile vând sute de bucăți pe an, nu mii. Cel mai mare cost este certificarea CE: 6.000–12.000 EUR dacă merge prin declarație proprie și 12.000–25.000 EUR dacă receptorul AIS cere organism notificat, iar un kit nu te scutește de ea. După modelul meu, anul 1 înseamnă minus 18.000–27.500 EUR, iar anul 3 lasă circa 4.000 EUR (prudent), 22.000 EUR (mediu) sau 58.000 EUR (bun), înainte de impozit și înainte să te plătești pe tine. În scenariul mediu este deci un venit suplimentar, nu un salariu, iar pe trei ani abia îți recuperezi investiția.

Cifrele sunt din decembrie 2026, în EUR, la cursul de 1 EUR ≈ 1,07 USD și 1 EUR ≈ 0,837 GBP ([BCE, 24.12.2026](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)). Unde scrie „calculul meu” sau „presupunerea mea”, numărul nu vine dintr-o sursă. Multe prețuri de magazin au fost citite din rezultate de căutare, nu din pagina deschisă; verifică-le înainte să le citezi.

## Hardware: schimbă radioul și testează pe masă înainte de orice PCB

Partea bună întâi. Două receptoare, câte unul pe canal, este exact soluția dAISy 2+, care prinde cu circa 40% mai multe mesaje decât varianta cu un singur receptor care sare între canale ([The Pi Hut](https://thepihut.com/collections/adafruit-kits-projects/products/daisy-2-dual-channel-ais-receiver-with-nmea-0183-output)). Faptul că Pocket doar ascultă te ține departe de aprobările pentru emițătoare. GNSS-ul ATGM336H costă circa 3 EUR la o bucată și sub 2 EUR la 1.000 ([LCSC](https://www.lcsc.com/product-image/C90770.html)), iar celula 21700 protejată de 5.000 mAh circa 8 EUR fără TVA ([NKON, pagină din mai 2025](https://www.nkon.nl/en/keeppower-21700-5000mah-10a-protected-li-ion-battery.html)). Rotița pentru mâini ude este alegerea corectă.

Riscurile, în ordinea gravității:

| Risc (gravitate) | Ce schimbi | Efect pe bucată |
|---|---|---|
| 1. Radio SX1276 nedovedit pentru AIS (critic) | Si4463 ca referință; test pe masă întâi | −10…−15 EUR, fără convertor de 5 V |
| 2. Zgomot propriu de la ecran, Wi-Fi, surse (ridicat) | Măsori zgomotul; filtru la 162 MHz, regulator liniar | +1…3 EUR (estimarea mea) |
| 3. Ecran slab în soare (ridicat) | Măsori panoul; contrast mare; ecran de 1.000 cd/m² la versiunea 2 | 0 acum; placă proprie mai târziu |
| 4. Etanșare și căldură (ridicat) | ASA sau nailon, rotiță magnetică, USB-C IP67, garnitură | +5…40 EUR |
| 5. Atingere cu mâna udă (mediu) | Totul din rotiță și un buton | 0…1 EUR (estimarea mea) |
| 6. Divizor și rază (mediu) | Divizor pe PCB; promiți rază scurtă | −6…−13 EUR la o bucată |
| 7. Al doilea procesor (mediu) | Îl scoți | −5…−7,5 EUR |
| 8. Baterie și regula din 2027 (mediu) | Celulă standard, capac cu șurub și garnitură | 0…2 EUR (estimarea mea) |

### 1. Radioul (critic): SX1276 nu are nicio recepție AIS dovedită

AIS înseamnă două canale, 161,975 și 162,025 MHz, la 9.600 bit/s, cu modulație GMSK cu indice de circa 0,5 și codare NRZI ([ITU-R M.1371-6, 2026](https://www.itu.int/dms_pubrec/itu-r/rec/m/R-REC-M.1371-6-202602-I!!PDF-E.pdf)). Pe hârtie, SX1276 acoperă 137–175 MHz și demodulează GMSK. Fișa lui spune însă două lucruri care lovesc exact în AIS: demodulatorul lucrează cel mai bine la indice de modulație între 0,5 și 10, iar AIS stă fix pe margine; și sincronizatorul de biți cere un preambul 0x55 sau 0xAA de cel puțin 12 biți ([fișa SX1276](https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf)).

Preambulul AIS, după NRZI, arată ca 1100 1100, nu ca 1010. Dacă cipul se sincronizează pe el în 24 de biți nu scrie nicăieri; aceasta este deducția cercetării, nu o măsurătoare. Două căutări nu au găsit niciun proiect publicat care să primească AIS cu SX127x.

Modulul RFM98PW-169S2 mai are trei probleme practice. Cere alimentare de 5,0–6,4 V, deci un convertor ridicător lângă receptor. Are un amplificator de emisie de +27 dBm pe care nu-l folosești niciodată. Și măsoară 35,4 × 18 mm, așa că două bucăți abia lasă loc pentru divizor și ecranaj pe o placă de 46 × 44 mm ([fișa RFM98PW](https://robu.in/wp-content/uploads/2022/01/RFM95PW_RFM98PW-REV1.1.pdf)).

Alternativa din lista ta, N540AS-169M, este, după o fișă găsită pe Scribd, un modul cu Si4463 pentru 160–175 MHz; producătorul nu e numit și prețul nu a fost găsit ([Scribd](https://www.scribd.com/document/635374325/N540AS-SI4463-Module-20dBm)). Si446x este familia din toate receptoarele ieftine dovedite: dAISy folosește Si4362 ([dAISy pe GitHub](https://github.com/astuder/dAISy)), MAIANA două Si4460 pe un singur microcontroler ([MAIANA pe GitHub](https://github.com/peterantypas/maiana)), iar un proiect deschis rulează deja unul sau două module Si4463 pe un singur ESP32, cu module NiceRF RF4463PRO-150 de circa 6 USD bucata după autor ([HoverClub pe GitHub](https://github.com/HoverClub/AIS-receiver-WiFI-collisiion-prediction)).

**Schimbarea:** Si4463 în varianta de 150–170 MHz devine radioul de referință, iar RFM98PW rămâne experiment. **Testul dinaintea oricărui PCB:** două module Si4463, o placă ESP32, o antenă și trafic real din port. Pleci de la configurațiile radio publicate de dAISy și HoverClub și numeri mesajele decodate pe ambele canale. Costă sub 50 EUR (calculul meu: două module a circa 6 USD, o placă și fire).

Efectul pe cost: două module Si4463 înseamnă circa 9–11 EUR, față de 20–25 EUR pentru două RFM98PW (9,78 EUR de la 10 bucăți, 13,10 USD la una) ([TME](https://www.tme.eu/gb/details/rfm98pw-169s2/rf-modules/hope-microelectronics/)). Dispare și convertorul de 5 V.

Două atenții. Un modul cu cristal de ±10–20 ppm greșește cu ±1,6–3,2 kHz la 162 MHz, mult față de deviația AIS de ±2,4 kHz; verifică dacă modulul are TCXO sau calibrează abaterea (deducție din note). Și nu promite prea mult: manualul dAISy recunoaște că aparatul nu este printre cele mai sensibile și că punctul slab al tuturor receptoarelor ieftine este zgomotul radio ([manualul dAISy 2+](https://www.hisse-et-oh.com/store/medias/sailing/618/508/470/original/61850847040dbf164ecc9b11.pdf)).

### 2. Zgomotul propriu (ridicat): antena stă la câțiva centimetri de ecran

Ceasul SPI al ecranului (40 sau 80 MHz) și cristalul de 40 MHz al ESP32 au armonici la 160 MHz, la 2 MHz de canalele AIS. Se adaugă lumina de fundal comandată în impulsuri și sursele în comutație. Cercetarea estimează o pierdere de sensibilitate de la câțiva dB până la 20 dB; nimeni nu a publicat o măsurătoare.

Indiciile din teren merg în aceeași direcție. Manualul dAISy cere antena departe de calculatoare, monitoare și surse în comutație. Autorul proiectului ESP32 + Si4463 cere antena Wi-Fi departe de radio și un regulator separat de 3,3 V pentru radiouri. Un utilizator OpenMarine a văzut raza AIS schimbându-se mult doar după sursa de alimentare ([forumul OpenMarine](https://forum.openmarine.net/showthread.php?tid=1368)).

**Schimbarea:** înainte de placa RF, citește nivelul de zgomot (RSSI) al radioului cu ecranul, Wi-Fi-ul și încărcarea pornite și oprite pe rând. Prevede pe placă un regulator liniar pentru radio, un filtru trece-bandă la 162 MHz și antena sus, departe de ecran. Un ecranaj peste radiouri nu ajută dacă zgomotul intră prin antenă.

### 3. Ecranul în soare (ridicat): luminozitatea nu este publicată

Waveshare nu publică luminozitatea plăcii ESP32-S3-Touch-LCD-2.8, deși la altă placă o publică atunci când este un argument de vânzare: 620 cd/m² la ESP32-C5-LCD-2.73 ([Waveshare docs](https://docs.waveshare.com/ESP32-S3-Touch-LCD-2.8); [Waveshare](https://www.waveshare.com/ESP32-C5-LCD-2.73.htm)). Presupunerea prudentă din note este clasa obișnuită de 250–450 cd/m²: bun la umbră, spălat în soarele din Canare.

Atenție și la versiune. V1 nu se mai produce, iar din 5 iunie 2026 se livrează V2, cu alt controler de atingere. Verifică potrivirea carcasei P0 pe V2.

Ecranele vândute ca lizibile în soare au 900–1.000 cd/m² și costă 18–21 USD la o bucată, doar panoul de 2,8 inch ([Orient Display](https://orientdisplay.com/store/afy240320a0-2-8inth/); [Newhaven](https://www.newhavendisplay.com/nhd28240320afcsxpf-p-9634.html)). Un LCD reflexiv Sharp de 2,7 inch, monocrom, fără lumină de fundal, costă 17,7–30,6 USD și are termen de livrare de 28 de săptămâni ([DigiKey](https://www.digikey.com/en/products/detail/sharp-microelectronics/LS027B7DH01/5054066)). Ambele înseamnă să renunți la placa Waveshare cu toate pe ea și să faci placă proprie.

**Schimbarea:** pentru pilot păstrezi Waveshare, dar măsori panoul în soare și desenezi interfața cu contrast maxim: cifre mari, alb pe negru. Ecranul de 1.000 cd/m² îl decizi la versiunea 2; el consumă de două-trei ori mai mult pe lumina de fundal.

### 4. Etanșarea și căldura (ridicat): patru căi de apă

Apa poate intra pe la îmbinarea carcasei, pe axul rotiței, pe la USB-C și pe la SMA. PETG printat este poros, iar Prusa avertizează că la capace și piese mobile șansa de eșec este mare ([Prusa](https://blog.prusa3d.com/watertight-3d-printing-part-2_53638/)). PETG se înmoaie pe la 75–80 °C, față de 100–105 °C la ASA, care rezistă și la UV; sursa este un singur vânzător de filament ([QIDI](https://qidi3d.com/blogs/print-lab/asa-vs-petg-filament-direct-sunlight)). O carcasă închisă la culoare, lăsată vara în cockpit, se poate deforma exact la garnitură. Bourns PEC11R este un encoder deschis; nu am găsit un grad IP pentru el.

**Schimbările, de la ieftin la scump.** ASA în loc de PETG, apoi nailon MJF: la circa 0,275 USD pe gram, carcasa ta iese 24–30 EUR ([JLC3DP](https://jlc3dp.com/blog/drastic-material-price-cuts-and-adjusted-post-processing-service-fees)). Un buton cu magnet care se rotește în afara unui perete închis, citit de un senzor AS5600 de circa 1 USD, astfel încât axul să nu mai străpungă carcasa ([LCSC](https://www.lcsc.com/product-detail/C499458.html)); apăsarea cere atunci un buton etanș separat. O mufă USB-C IP67, de la 1,26 la 5,85 USD după sursă ([DigiKey](https://www.digikey.co.uk/en/products/detail/kycon-inc/KUSB67X-SMT-CS-B30TR/17884499)). Un inel O sub flanșa SMA, o garnitură din șnur de silicon și lac de protecție pe plăci.

Un encoder etanș IP68 costă de la 26 USD în sus ([Newark](https://www.newark.com/c/sensors-transducers/sensors/motion-sensors-position-sensors/rotary-encoders?ip-rating=ip68)), deci varianta magnetică este mult mai ieftină. În total, etanșarea adaugă 5–40 EUR pe bucată, după cât de aproape de IP67 vrei să ajungi. Până trece o probă de scufundare, vinde-l ca rezistent la stropi, nu IP67.

### 5. Atingerea cu mâna udă (mediu)

Apa schimbă câmpul electric al unui ecran capacitiv la fel ca un deget ([Texas Instruments](https://ti.com/document-viewer/lit/html/TIDUE90/liquid-influence-on-capacitive-touch-sensing-t5367504-4)). Un producător de terminale robuste spune că deosebirea devine tot mai grea pe măsură ce apa se adună și recomandă taste fizice ([Juniper Systems](https://junipersys.com/support/article/11267)). Apa sărată lasă o peliculă conductoare, mai rea decât ploaia (deducție din note).

**Schimbarea:** toată interfața trebuie să meargă doar din rotiță și, eventual, un buton etanș. Atingerea rămâne un bonus care se poate bloca pe mare.

### 6. Divizorul și raza (mediu): câteva mile, nu cincisprezece

Un divizor în două căi costă cam 3,5 dB: 3 dB împărțirea și circa 0,5 dB pierderi ([Mini-Circuits](https://www.minicircuits.com/pdfs/ZFSC-2-1.pdf)). După calculul din note, asta taie cam 18% din rază față de țintele slabe.

Geometria limitează oricum un aparat ținut la 2 m deasupra apei: circa 14–15 mile marine față de o navă mare, circa 12 față de un velier cu antena în vârful catargului și circa 7 față de unul cu antena pe balconul pupa. Din cockpit, la 1 m, mai puțin. Față de veliere, limita reală este sensibilitatea: 6–9 mile, calculat, nu măsurat. Singura cifră din teren pentru un proiect asemănător este funcționarea până pe la 3 mile cu o antenă de 45 cm, spusă de un singur autor ([HoverClub](https://github.com/HoverClub/AIS-receiver-WiFI-collisiion-prediction)).

**Schimbarea:** păstrezi două radiouri, dar faci divizorul din componente discrete direct pe PCB (circa 0,5 EUR, estimare din note), în loc de o piesă Mini-Circuits de 7–14 EUR la bucată ([DigiKey](https://www.digikey.co.uk/en/products/detail/mini-circuits/ADP-2-1W/13680589)). Și promiți cinstit: conștientizare pe rază scurtă, nu receptor de navigație. Publică raza măsurată de tine.

### 7. Al doilea procesor (mediu): nu este necesar

dAISy decodează cu un MSP430, MAIANA ține două radiouri pe un singur STM32L4, iar proiectul HoverClub două module Si4463 pe un singur ESP32. Un ESP32-S3 are mult mai multă putere. Problema reală este sincronizarea: două ceasuri de 9.600 Hz trebuie prinse fără pierderi cu Wi-Fi și ecran active. Soluția din note este captura cu un periferic hardware (SPI slave, I2S sau RMT), nu cu întreruperi pe fiecare bit.

**Schimbarea:** scoți ESP32-S3-Zero, dar lași pe prototip loc pentru el până trece testul cu Wi-Fi pornit, pe care l-ai pus deja pe listă. Economie: 5–7,5 EUR și 30–50 mA.

### 8. Bateria și regula din 2027 (mediu)

Nu există o măsurătoare de consum pentru această placă. Estimarea din note: 12–18 ore cu ecran și Wi-Fi pornite și 25–35 de ore cu Wi-Fi oprit și lumina redusă. Chiar și cifra de jos bate cele circa 10 ore ale Icom IC-M94DE ([Wimo](https://www.wimo.com/de/icom-ic-94de-vhf-marine-tranceiver)). Curentul de încărcare al plăcii nu este publicat; la 0,5–1 A, o celulă de 5.000 mAh se încarcă în 5–10 ore.

Din 18 februarie 2027, bateriile portabile din produse trebuie să poată fi scoase și înlocuite de utilizator cu unelte obișnuite. Excepția pentru medii umede se citește îngust, iar un grad IP singur nu ajunge ([Comisia Europeană, C/2026/5531](https://eur-lex.europa.eu/eli/C/2026/5531/oj/eng)). Planul tău trece regula prin proiectare, dacă celula 21700 standard stă într-un compartiment cu capac cu șurub și garnitură proprie. O celulă lipită nu ar trece.

Celula are 18 Wh (5 Ah × 3,6 V, calculul meu), sub limita de 20 Wh pentru expedierea simplificată a aparatelor cu baterie montată ([FAA/ICAO](https://www.faa.gov/hazmat/safecargo/icao-lithium-battery-summary-chart)). Nu trece la o celulă peste circa 5.500 mAh. Ai nevoie de rezumatul testului UN 38.3 de la producătorul celulei ([PHMSA](https://www.phmsa.dot.gov/sites/phmsa.dot.gov/files/2024-09/Lithium-Battery-Test-Summary-2024.pdf)). USB-C este deja interfața cerută de regula încărcătorului comun, care include sistemele portabile de navigație; te costă doar eticheta ([Ghidul RED](https://portal.etsi.org/Portals/0/TBpages/ERM/Docs/RED%20Guide%20-%20version%2007_07_2026.pdf?ver=OquJ_93w1DEfXXrzyxRCDA%3D%3D)).

### 75 EUR nu este realist; socotește 95–130 EUR pentru un Pocket vandabil

Trei piese cumpărate gata făcute costă singure 49–56 EUR: placa Waveshare la 25,99 USD, S3-Zero la 5,49–7,99 USD și două RFM98PW ([Waveshare](https://www.waveshare.com/esp32-s3-touch-lcd-2.8.htm)). Asta înainte de antenă, baterie, divizor, placa RF, mufe și carcasă. Waveshare nu publică prețuri de volum, deci costul scade puțin cu cantitatea cât timp construiești din plăci de dezvoltare.

| Pocket, piese (EUR) | 1 buc. | 100 buc. | 1.000 buc. |
|---|---|---|---|
| Cum e planificat, carcasă printată de tine | 105–145 | 90–100 | – |
| Cum e planificat, carcasă de la un serviciu | 130–200 | 110–150 | 85–120 |
| Recomandat, carcasă printată de tine | 80–110 | 72–83 | – |
| Recomandat, etanșat, carcasă de nailon sau din matriță | 100–140 | 95–130 | 70–100 |

„Recomandat” înseamnă Si4463, un singur procesor și divizor pe PCB. Primele trei rânduri sunt estimări din note; ultimul este calculul meu din aceleași cifre. Toate sunt fără TVA sau IGIC și fără transport. Niciuna nu se sprijină pe o ofertă reală de la JLCPCB sau de la un matrițer. La 1.000 de bucăți intră și o parte din matriță.

La 1.000 de bucăți, o placă unică proprie ar putea coborî electronica la 45–65 EUR. Cere însă proiectare RF, lucru EMC și matriță, adică de la câteva mii la zeci de mii de EUR plătiți o singură dată.

Verdictul: 75 EUR se atinge doar la 100 de bucăți, în varianta recomandată, cu carcasă printată acasă, ecran care nu se vede în soare și fără etanșare. În modelul de venituri folosesc 100 EUR pe bucată.

### Link: transceiver simplu, iar conectorul costă mai mult decât electronica

Proiectul de bază este bun. ESP32-C3 are un mod doar-ascultare în care controlerul nu influențează magistrala ([Espressif](https://docs.espressif.com/projects/esp-idf/en/v5.0.4/esp32c3/api-reference/peripherals/twai.html)), iar biblioteca deschisă NMEA2000 are o variantă pentru C3 ([GitHub](https://github.com/mosvov/NMEA2000_esp32_c3)). Doar-ascultare înseamnă și limite: Link nu apare în listele de aparate ale plotterului, nu poate cere datele trimise doar la cerere și are nevoie de cel puțin alte două noduri active pe rețea (deducții din note).

**Transceiverul.** ADM3055E este izolat la 5 kV și costă 17,08 USD la o bucată la DigiKey sau 6,10–6,33 USD la 100+ la LCSC; instantaneele de preț se contrazic ([DigiKey](https://www.digikey.co.uk/en/products/detail/analog-devices-inc/ADM3055EBRIZ/9607400); [LCSC](https://www.lcsc.com/product-detail/C658105.html)). Pentru un aparat alimentat doar din rețeaua bărcii și legat de restul lumii doar prin Wi-Fi, izolarea nu aduce nimic: Hat Labs spune că o placă alimentată din NMEA 2000, fără alte legături electrice, este în regulă ([Hat Labs](https://docs.hatlabs.fi/nmea2000/powering_devices/)).

Soluția obișnuită este un transceiver CAN simplu de 3,3 V, o sursă coborâtoare cu intrare largă și protecție la polaritate inversă și la vârfuri de tensiune. Economie: circa 5–15 EUR pe bucată. Păstrează ADM3055E doar dacă adaugi un port USB de date care poate fi legat la un laptop cu împământare.

**Conectorul.** Un cablu de derivație Micro-C de 1 m costă de la 16,93 EUR (generic) la 36 EUR (Maretron), iar un T circa 25–30 EUR ([eBay](https://www.ebay.de/itm/155113482783); [raymarine.ee](https://raymarine.ee/en/product/nmea2000-micro-c-cable-1m/)). Termină Link într-un cablu Micro-C tată turnat, cumpărat de la un producător OEM, și lasă clientul să-și cumpere T-ul. Prețul OEM nu a fost găsit; este principala pârghie de cost.

| Link, piese fără T (EUR) | 1 buc. | 100 buc. | 1.000 buc. |
|---|---|---|---|
| Cu ADM3055E | 38–74 | 22–30 | 17–22 |
| Cu transceiver simplu | 30–60 | 17–24 | 11–17 |

Consumul: un ESP32-C3 cu Wi-Fi trage în medie 30–40 mA din 12 V, deci o unitate de sarcină (1 LEN = 50 mA) este plauzibilă, cu condensatoare pentru vârfuri (estimare din note). Versiunea ulterioară, care trimite ținte AIS spre plotter, este alt fel de aparat: unul care emite pe rețea poate deranja alte aparate. Ține-o separat, în spatele comutatorului fizic pe care l-ai prevăzut (observația mea).

O observație de produs: majoritatea gateway-urilor existente trimit date NMEA standard prin Wi-Fi. Dacă Pocket citește acel flux, merge cu ce are deja proprietarul la bord, iar Link rămâne accesoriu opțional.

## Piața: un loc gol real, dar câteva sute de cumpărători pe an

### Cine ar cumpăra

Primul grup sunt skipperii fără barcă proprie, care închiriază o săptămână sau două pe an și ar lua cu ei un aparat personal. Clienții de charter din Mediterana vin mult din Germania (8,4% din rezervările pe un sistem în 2025), Slovacia (5,7%), Marea Britanie (4,7%), Cehia și Polonia (câte 4,5%) ([Booking Manager](https://www.booking-manager.com/en/info/bma-lectures-overview/state-of-the-charter-market-2025.html)). Românii au același profil.

Al doilea grup sunt proprietarii de veliere mici și vechi, fără AIS și fără rețea de instrumente. Al treilea sunt școlile și organizatorii de flotile. Al patrulea sunt meșterii care cumpără kituri, cei care au făcut posibile dAISy și MAIANA.

### Câți sunt

Europa (UE-27, Norvegia, Elveția, Marea Britanie) avea în 2022 circa 7,17 milioane de ambarcațiuni de agrement, din care circa 1,2 milioane cu vele. Cinci țări, Marea Britanie, Franța, Germania, Olanda și Suedia, au aproape 890.000 dintre ele, adică aproximativ trei sferturi ([Comisia Europeană/Panteia, 2025](https://www.hiswarecron.nl/assets/download/iap66SdsSr)). Flota este plată: plus 4% până în 2050. România apare cu circa 3.700 de veliere, o estimare prin aproximare, nu un registru.

Flota de charter listată pe un singur sistem de rezervări era în 2024 de circa 6.300 de bărci în Croația, Grecia, Italia și Turcia. Alte surse dau cifre mai mari, cu altă definiție.

Câți nu au AIS nu știe nimeni exact. Singurul sondaj reprezentativ, Suedia 2025, spune că 3% din toate bărcile de agrement au AIS și 6% au VHF ([Transportstyrelsen](https://www.transportstyrelsen.se/globalassets/global/publikationer-och-rapporter/rapporter/sjofart/swedish-boatings-survey2025-batlivsundersokningen-2025-eng.pdf)). Singurul sondaj printre navigatori, RYA 2014, vechi și cu respondenți auto-selectați, spune că 70% foloseau deja AIS, iar 44% dintre aceștia aveau doar receptor; cei fără AIS invocau costul și lipsa curentului la bord ([Practical Boat Owner](https://www.pbo.co.uk/news/rya-ais-survey-results-17542)). Adevărul pentru velierele de croazieră sub 12 m este undeva între. Despre câte bărci au rețea NMEA 2000 nu există nicio cifră publică.

Școlile sunt câteva mii, nu zeci de mii. RYA are 2.300–2.400 de centre recunoscute în 58 de țări, pentru toate disciplinele ([RYA](https://www.rya.org.uk/about-us/)). Franța are 380 de școli cu eticheta École Française de Voile ([Figaro Nautisme](https://figaronautisme.meteoconsult.fr/actus-nautisme-flash/2023-07-07/67520-les-chiffres-clefs-des-ecoles-francaises-de-voile)), iar IYT aproape 250 de școli partenere ([IYT](https://www.iytworld.com/schools/become-an-iyt-school/)). Câte dintre ele fac croazieră pe iaht, cumpărătorii firești ai unui jurnal de mile, nu a fost găsit; nota de cercetare estimează cel mult câteva mii în Europa.

În România, o singură școală, SetSail, a pregătit circa 350 de cursanți în 2025 și a dus circa 400 de oameni pe circa 60 de bărci într-o singură flotilă în Ciclade ([Revista Biz, 2026](https://www.revistabiz.ro/liderii-de-business-vor-sa-invete-sa-navigheze/)). Piața românească este mică, dar strânsă în jurul câtorva școli: bună ca primă referință, prea mică pentru volum de hardware.

### Ce oferă și cât cer concurenții

| Produs | Ce este | Preț cu TVA |
|---|---|---|
| Icom IC-M94DE | Stație VHF portabilă cu receptor AIS; ecran mic, gri; circa 10 h; IPX7 | 365–450 EUR |
| NASA Clipper AIS Plotter | Afișaj AIS fix; cere GPS și antenă; disponibilitate neclară | 230–310 GBP (≈275–370 EUR) |
| dAISy 2+ | Receptor pe două canale, fără ecran | ≈111–136 EUR |
| Quark-elec QK-A026 | Receptor, GPS și Wi-Fi, fără ecran | 179 EUR |
| Digital Yacht AIS100 USB | Receptor de marcă, fără ecran | 342–392 EUR |
| MAIANA BLUE | Transponder deschis, kit | 209 EUR fără TVA |
| em-trak B921 | Transponder certificat clasa B | ≈590–690 EUR |
| Orca, Savvy Navvy | Aplicații; AIS prin internet | 0–149 EUR pe an; 59–99 GBP pe an |

Surse: [Blue Marine Store](https://bluemarinestore.com/icom-ic-m94de-handheld-vhf-with-dsc-and-ais) și [CH Marine](https://chmarine.com/icom-ic-m94d-handheld-vhf-dsc-radio-with-built-in-ais-receiver) pentru Icom; [Force 4](https://www.force4.co.uk/item/Nasa/Clipper-AIS-Radar/ADH) și [4Boats](https://4boats.co.uk/products/nasa-clipper-ais-plotter-radar) pentru NASA; [The Pi Hut](https://thepihut.com/products/daisy-2-dual-channel-ais-receiver-with-nmea-0183-output) pentru dAISy; [Smartmarine](https://www.smartmarine.nl/en/p/quark-elec-a026-ais-receiver-including-multiplexer-gps-wifi) pentru Quark-elec; [Digital Yacht](https://digitalyacht.eu.com/product-category/ais-systems/ais-receivers); [OpenMarine](https://shop.openmarine.net/home/41-maiana-blue-ais-base-kit.html) pentru MAIANA; [NauticExpo](https://www.nauticexpo.com/prod/em-trak-marine-electronics-44376.html) pentru em-trak; [Orca](https://help.getorca.com/en/articles/6541858-subscription-prices-and-functionality); [Savvy Navvy](https://www.savvy-navvy.com/pricing). La em-trak, unele prețuri sunt fără TVA.

| Gateway NMEA 2000 – Wi-Fi | Preț |
|---|---|
| Actisense W2K-1 | ≈225–267 EUR |
| Yacht Devices YDWG-02 | 249 EUR (catalog 2025) |
| Digital Yacht NavLink 2 | 297–339 EUR |
| PredictWind DataHub | 299 USD (≈280 EUR) |

Surse: [Cactus Navigation](https://cactusnav.com/actisense-nmea-2000-wifi-gateway-p-28030.html); [Yacht Devices](https://www.yachtd.com/downloads/Yacht_Devices_Catalog_2025_DE.pdf); [Nautiradar](https://www.nautiradar.pt/en/products/digital-yacht/navlink2-nmea2000-to-wi-fi-gateway); [PredictWind](https://help.predictwind.com/en/articles/8342412-datahub-frequently-asked-questions).

| Software | Preț |
|---|---|
| SailTies Plus (jurnal personal) | 34,99 GBP pe an (≈42 EUR); jurnalul de bază este gratuit |
| SailTies pentru școli | 0 fix; 3% dacă elevul plătește prin SailTies; 6–10% pentru elevii aduși de SailTies |
| Sailia | de la 250 GBP pe lună (≈299 EUR) sau 3,5% pe plată |
| ebbDesk | 149–799 EUR pe lună (din directoare, neconfirmat) |
| Bookeo (generic) | 39,95 USD pe lună planul de cursuri |

Surse: [SailTies Plus](https://sailties.net/plus); [SailTies pentru școli](https://sailties.net/schools); [Software Advice](https://www.softwareadvice.com/product/509984-Sailia/); [SoftwareWorld](https://www.softwareworld.co/software/ebbdesk-reviews/); [Capterra](https://www.capterra.com/p/117299/Bookeo/pricing/).

### Unde este golul real

Nu am găsit de vânzare niciun receptor AIS portabil, pe baterie, cu ecran și GPS proprii, care să nu ceară instalare pe barcă. Toate receptoarele din tabel cer 12 V, antenă externă și un ecran separat. Aceasta este nișa Pocket, la un preț sub orice produs care arată singur țintele.

Locul poate fi însă gol și pentru că cererea este subțire. Afișajele AIS de sine stătătoare s-au stins: Garmin a cumpărat Vesper în 2022 și a oprit linia WatchMate ([Panbo](https://panbo.com/garmin-shrinks-vesper-product-line-will-only-cortex-remain/)). Funcția s-a mutat în plottere, stații VHF și aplicații; aceasta este citirea cercetării, nicio sursă nu dă un motiv de piață.

Aproape de coastă, cu semnal mobil, navigatorul vede deja navele gratis pe telefon. Limita aplicațiilor este acoperirea: AIS prin internet arată doar ce aud stațiile de pe țărm, iar bărcile de clasa B se prind de la distanță mai mică ([MarineTraffic](https://support.marinetraffic.com/en/articles/9552924-why-cannot-i-see-a-vessel-on-the-live-map)). Argumentul tău este deci că Pocket merge fără semnal și fără electronica bărcii, plus alarma de ancoră și jurnalul.

Față de Icom, Pocket câștigă la preț, la mărimea ecranului, la alarma de ancoră și la loch. Pierde la certificare, la etanșeitate (Icom este IPX7 și plutește), la încrederea în marcă și la faptul că Icom poate chema nava prin radio. Iar cine vrea să fie și văzut sare peste un receptor și cumpără un transponder de la circa 600 EUR în sus.

La software, jurnalul personal este gratuit aproape peste tot, iar SailTies oferă deja școlilor cursuri, fișe de elevi, mile semnate de instructor și plăți, fără taxă fixă. Slab acoperite par, judecând după listele de funcții: evidența absolvenților și istoricul milelor pe ani, ținut de școală; plățile făcute în afara platformei, fără comision; țările și limbile pe care produsele britanice și americane nu le ating; și milele confirmate dintr-o urmă înregistrată de un aparat de la bord. Că școlile lucrează în Excel nu este cuantificat de nicio sursă; se sprijină pe faptul că SailTies oferă import din foi de calcul și pe observația ta.

### Ce vând de fapt firmele mici asemănătoare

| Cine | Ce se știe public |
|---|---|
| dAISy (un singur om, SUA) | 2.848 de comenzi pe Tindie din mai 2015; ≈250 pe an pe acel canal |
| Quark-elec, canalul Tindie | 644 de comenzi din martie 2016; ≈60 pe an |
| MAIANA (kit transponder) | peste 300 de unități până în iulie 2023 |
| iKommunicate (Digital Yacht, Kickstarter 2015) | 442 de susținători, 102.836 USD |
| SailTies | 35.000–50.000 de navigatori; peste 1.000 plătesc (≈2–3%) |
| Savvy Navvy | ≈3,5 mil. USD pe an din abonamente, după ≈7 ani și peste 3 mil. de descărcări |
| Orca (Norvegia) | venit 13,3 mil. NOK în 2024, pierdere 5,2 mil. NOK |

Surse: [Tindie, dAISy](https://www.tindie.com/stores/astuder/reviews/); [Tindie, Quark-elec](https://www.tindie.com/stores/quarkelec); [MAIANA](https://github.com/peterantypas/maiana); [Kickstarter](https://www.kickstarter.com/projects/1689846268/ikommunicate-gateway-enabling-the-internet-of-thin/posts/1807541); [SailTies](https://sailties.net/plus); [RevenueCat despre Savvy Navvy](https://www.revenuecat.com/blog/growth/jelte-liebrand-savvy-navvy-sub-club-podcast-2026); [registru norvegian](https://bedriftssok.webagent.no/en/firma/oslo/annen-teknisk-konsulentvirksomhet/orca-technologies-as-924636750). Mediile pe an sunt calcule.

Notele dau două medii pentru dAISy, circa 250 și circa 285 de comenzi pe an, după cum socotești 11,6 sau 10 ani; am folosit 250. Vânzările din magazinul propriu și prin distribuitori nu sunt publice, deci totalul real este mai mare, plauzibil de la câteva sute la circa o mie pe an.

Tiparul de vânzare dovedit este magazin propriu, unul-doi distribuitori de hobby și prezență pe forumuri. Niciunul dintre acești producători nu trăiește din magazinele nautice mari, care opresc circa 40% din preț, plus 20–30% distribuitorul ([Mr. Checkout](https://mrcheckout.net/how-to-get-your-product-into-marinas/)).

SailTies, liderul categoriei tale de software, scoate după calculul din note cam 35.000 GBP pe an din abonamente de consum (1.000 × 34,99 GBP), după vreo șase ani. Abonamentele de jurnal singure sunt o afacere mică.

## Costuri: certificarea de 6.000–25.000 EUR cântărește cel mai mult

Ce urmează este context pentru un plan de afaceri, nu consultanță juridică sau fiscală. Trei lucruri cer neapărat un profesionist: ruta de conformitate pentru receptorul AIS, rezidența fiscală a firmei și formularea legată de marca NMEA 2000.

### Certificarea are două cazuri

Ambele aparate sunt echipamente radio după Directiva RED, chiar dacă AIS și GNSS doar primesc. Un modul ESP32 cu marcaj CE nu transferă conformitatea: tu ești producătorul și răspunzi de aparatul întreg ([Ghidul RED al Comisiei, 2026](https://portal.etsi.org/Portals/0/TBpages/ERM/Docs/RED%20Guide%20-%20version%2007_07_2026.pdf?ver=OquJ_93w1DEfXXrzyxRCDA%3D%3D)). Pentru că are Wi-Fi, intră și cerințele de securitate cibernetică EN 18031, aplicabile de la 1 august 2025.

**Cazul A: declarație pe proprie răspundere pentru tot.** Este posibilă doar dacă aplici integral standarde armonizate publicate în Jurnalul Oficial. Estimarea din note pentru Pocket: 6.000–12.000 EUR.

**Cazul B: organism notificat.** Pentru receptorul AIS de 162 MHz, cercetarea nu a găsit niciun standard armonizat de recepție. Dacă într-adevăr nu există, examinarea de tip făcută de un organism notificat devine obligatorie pentru partea radio. Cu ea și, eventual, cu evaluarea EN 18031 la terți, estimarea urcă la 12.000–25.000 EUR.

Niciuna dintre cifre nu este o ofertă; laboratoarele din UE nu publică prețuri ([spilma, dec. 2026](https://www.spilma.com/en/guides/certification-costs); [nexteverything, nov. 2026](https://nexteverything.io/blog/hardware-certification-fcc-ce/)). Adaugă 500–2.000 EUR pentru o scanare EMC de probă și 30–50% rezervă pentru un test picat. Timpul: 2–3 luni de la hardware final în cazul A, 3–5 luni în cazul B. Link, fără baterie și fără receptor AIS, este candidat simplu de declarație proprie: 3.000–6.000 EUR.

Trei consecințe pentru planul tău. Întâi, un kit nu te scutește: ghidul RED spune că un kit care devine echipament radio la asamblare este acoperit și că răspunde cel care îl vinde. Doar plăcile goale sau fișierele publicate par să rămână în afară; aceasta este interpretarea cercetării, de confirmat.

Apoi, sursa deschisă este în regulă, dar aparatul vândut trebuie să ceară parolă pe punctul de acces Wi-Fi și să aibă actualizări sigure. Altfel pierzi ruta declarației proprii pentru EN 18031 ([ghidul Comisiei pentru EN 18031](https://digital.gob.es/content/dam/portal-mtdfp/avance-digital/telecomunicacion-e-infraestructuras-digitales/areas_interes/equipos-telecomunicacion/documents/Guia-aplicacion-EN-18031.pdf)).

În fine, practica pieței este împărțită. Hat Labs din Finlanda își vinde plăcile cu marcaj CE ([Hat Labs](https://docs.hatlabs.fi/sh-esp32/)), iar MAIANA și dAISy se vând fără o declarație publică de conformitate. Asta arată ce se face, nu ce este legal pentru un vânzător stabilit în UE, ușor de găsit de autorități.

Pentru Marea Britanie, marcajul CE este recunoscut pe termen nelimitat, deci nu ai un buget separat ([GOV.UK](https://www.gov.uk/government/publications/radio-equipment-regulations-2017/radio-equipment-regulations-2017-great-britain)). Aprobarea de tip maritimă nu se aplică ambarcațiunilor de agrement.

Certificarea NMEA 2000 este voluntară și ar costa circa 3.700–6.000 USD în primul an, pe prețuri parțial vechi ([NMEA](https://www.nmea.org/member-benefits-c.html)). Hat Labs nu o face, pentru că licența standardului nu se împacă cu sursa deschisă. Formularea lor: compatibil electric și la nivel de protocol, necertificat NMEA, fără logo. Dacă poți folosi cuvintele NMEA 2000 descriptiv în UE este o întrebare pentru un jurist.

| Cost unic | EUR | Felul cifrei |
|---|---|---|
| Teste pe masă, prototipuri de plăci | 500–1.500 | estimarea mea |
| 10–20 unități pilot | 1.500–3.000 | calculul meu |
| Scanare EMC de probă | 500–2.000 | din note |
| Certificare Pocket, cazul A | 6.000–12.000 | estimare din note, fără ofertă |
| Certificare Pocket, cazul B | 12.000–25.000 | la fel |
| Rezervă pentru un test picat | +30–50% | la fel |
| Certificare Link | 3.000–6.000 | la fel |
| Carcasă de nailon MJF | 0 unic; 15–25 pe bucată | din note |
| Matriță de injecție, mai târziu | 5.000–15.000 | estimare din note |
| Consultanță: laborator, fiscal, marcă | 1.000–2.500 | presupunerea mea |

Carcasa stabilește nevoia de capital, nu placa: taxele de pregătire la asamblarea PCB sunt de zeci de dolari pe comandă ([JLCPCB](https://jlcpcb.com/help/article/pcb-assembly-price)). Primele 50–200 de bucăți se fac în nailon MJF, fără matriță. Matrița vine abia când proiectul este înghețat și cererea dovedită; cifrele publice pornesc de la 2.000–5.000 USD pentru o matriță simplă de aluminiu ([Formlabs](https://formlabs.com/eu/blog/injection-molding-cost/)), dar o carcasă din două părți cu garnitură costă mai mult.

### Costuri pe bucată

Tabelul de mai jos conține presupunerile mele pentru model. Munca ta de asamblare și testare nu este socotită.

| Pe bucată (EUR) | Pocket finit | Pocket kit | Link |
|---|---|---|---|
| Preț cu TVA | 249 | 179 | 99 |
| Preț fără TVA (÷1,21) | 206 | 148 | 82 |
| Piese | 100 | 85 | 22 |
| Ambalaj, cablu, manual | 4 | 3 | 2 |
| Comision de plată | 4 | 3 | 2 |
| Rezervă de garanție 4% | 5 | 4 | 1 |
| Logistică din Canare | 10 | 10 | 6 |
| Cost variabil total | 123 | 105 | 33 |
| **Marjă pe bucată** | **83** | **43** | **49** |
| Marjă din prețul fără TVA | 40% | 29% | 60% |

De unde vin numerele. Prețul de 249 EUR stă sub Icom (365–450 EUR) și peste un Quark-elec fără ecran (179 EUR); susținătorii iKommunicate au plătit în medie circa 233 USD (calculul din note). Kitul este presupus fără celulă și cu asamblarea finală făcută de cumpărător. TVA 21% este o medie presupusă. Comisionul este cel Stripe pentru carduri din SEE, 1,5% plus 0,25 EUR ([Stripe](https://stripe.com/en-fi/payments/pricing)).

Rezerva de garanție de 4% vine din ipoteza de 3–5% înlocuiri la un prim lot; comercianții mari văd circa 0,8% cazuri de garanție la electronice ([Digitec Galaxus](https://www.digitec.ch/en/page/scooters-and-smart-rings-among-products-most-likely-to-break-down-under-warranty-37072)). Garanția legală este de 3 ani în Spania și de minimum 2 în restul UE ([Centro Europeo del Consumidor](https://portal-cec.consumo.gob.es/es/comunicacion/noticias/2022/espana-amplia-la-garantia-legal-minima-de-dos-tres-anos)).

Un semnal de alarmă: prețul fără TVA este de 2,06 ori costul pieselor, sub pragul de 2,5–4 ori din regula obișnuită pentru hardware ([Bolt](https://blog.bolt.io/?p=112)). Kitul iese și mai slab: 29% marjă și aceeași certificare.

### Costuri care se repetă în fiecare an

Răspunderea extinsă a producătorului (deșeuri electrice, baterii, ambalaje) se înregistrează în fiecare țară în care vinzi, de obicei printr-un reprezentant autorizat plătit. Nu există registru european comun. Un furnizor cere circa 5.300 EUR pe an pentru cinci țări, înainte de taxele de reciclare ([nexteverything](https://nexteverything.io/blog/hardware-certification-fcc-ce/)). Taxele oficiale germane sunt mici, 131,20 EUR pe an taxa trimestrială; costul este reprezentantul ([stiftung ear](https://www.stiftung-ear.de/en/guides/costs-and-fees/)).

Legal, a vinde într-o țară fără înregistrare este neconform de la prima bucată. Mulți vânzători mici se înregistrează doar acasă și în una-două piețe mari; este o decizie de risc, nu o poziție conformă.

Din 11 decembrie 2027 se aplică integral Cyber Resilience Act. Un aparat vândut pe bani, chiar cu firmware deschis, cere un proces documentat pentru vulnerabilități și o perioadă de suport declarată ([Orrick, 2026](https://www.orrick.com/en/Insights/2026/09/EU-Cyber-Resilience-Act-New-Guidance-Clarifies-Scope-Reporting)). Pentru asigurarea de răspundere pentru produs nu am găsit niciun preț din UE; brokerii cotează individual.

### Canarele: fiecare colet spre UE este un import

Canarele sunt în teritoriul vamal al UE, dar în afara zonei de TVA. Un colet plecat din Tenerife spre Peninsulă sau spre altă țară UE plătește TVA la intrare, ca un import ([Cámara de Comercio de Santa Cruz de Tenerife, ediția 2023](https://camaratenerife.com/comercio-exterior/wp-content/uploads/sites/12/2024/11/Guia-Como-enviar-tus-productos-desde-Canarias.pdf)). Regimul simplificat IOSS acoperă doar trimiteri de până la 150 EUR: Link intră, Pocket nu.

Peste prag, fiecare colet cere o declarație vamală, cu TVA-ul plătit de curier în contul tău sau de client la livrare. Correos cerea 13,48–16,07 EUR pe declarație în tariful din 2023. Împreună cu poșta mai scumpă, nota de cercetare estimează 20–30 EUR în plus pe bucată față de o expediere din interiorul zonei de TVA.

Soluția practică este să ții stocul în zona de TVA a UE. Variante: un partener de expediere în Peninsulă; un distribuitor precum OpenMarine din Barcelona, care vinde deja dAISy HAT și kitul MAIANA ([OpenMarine](https://shop.openmarine.net/)); sau Crowd Supply, care livrează prin Mouser și ia de regulă 12% din vânzări ([Crowd Supply](https://crowdsupply.com/apply)). Dacă OpenMarine te-ar lua și cu ce adaos nu știu; este ideea mea, de verificat. În model am pus 10 EUR pe bucată pentru această logistică (presupunerea mea).

La cumpărarea pieselor, comenzile de până la 150 EUR nu plătesc IGIC și nu cer DUA, dar din 1 iulie 2026 coletele din afara UE plătesc 3 EUR pe categorie de produs. Peste 150 EUR plătești IGIC 7% și taxa de vămuire a curierului ([Gobierno de Canarias](https://www3.gobiernodecanarias.org/tributos/atc/w/modelo-040-1); [Correos](https://www.correos.es/es/es/atencion-al-cliente/informacion-aduanera/arancel-para-envios-de-bajo-valor-en-la-ue)).

### Firma și impozitele, pe scurt

**Autónomo în Spania:** cotă de 80 EUR pe lună în primele 12 luni pentru un autónomo nou, apoi circa 200–590 EUR pe lună după venit, plus impozit progresiv pe profit ([Wolters Kluwer, 2026](https://www.wolterskluwer.com/es-es/expert-insights/cuotas-autonomos-2026)).

**SL spaniol:** impozit pe profit de 23% pentru firme mici. Pentru microîntreprinderi, o sursă dă 21% pe primii 50.000 EUR, alta 19–21%; sursele nu se potrivesc ([Merca2, 2026](https://www.merca2.es/2026/06/02/nuevo-modelo-200-impuesto-sociedades-2026-2388211/)).

**SRL românesc, microîntreprindere:** 1% din cifra de afaceri până la 100.000 EUR și 16% pe dividende din 2026 ([PwC România](https://taxsummaries.pwc.com/romania/corporate/taxes-on-corporate-income)). O sursă neoficială spune că rămâne condiția unui angajat cu normă întreagă. Capcana: o firmă românească condusă zi de zi din Tenerife de un rezident fiscal spaniol riscă să fie socotită rezidentă în Spania, iar dividendele tale se impozitează oricum în Spania.

**ZEC, regimul canar de 4%:** nu este pentru un fondator singur. Cere în Tenerife 5 locuri de muncă și 100.000 EUR investiție ([Consorcio ZEC](https://canariaszec.gob.es/en/what-is-the-zec/requirements/)). Autorizarea firmelor noi se încheie la 31 decembrie 2026, dacă prelungirea până în 2032, aprobată de Comisie, nu a intrat încă în lege.

La volumele din scenariile de mai jos, forma firmei schimbă puțin rezultatul; contează mai mult unde ții stocul. Cere unui consultant fiscal cu experiență Spania–România să confirme înainte de orice alegere.

## Venituri: minus 18.000–27.500 EUR în anul 1, plus 4.000–58.000 EUR în anul 3

Modelul este al meu, construit de jos în sus. Fiecare număr din tabelele de presupuneri este o alegere a mea, legată de un reper din note; schimbă-le și refă înmulțirile. Rezultatele sunt înainte de impozit și înainte să te plătești pe tine. Anul 1 este 2027, cu dezvoltare, pilot și certificare; vânzări de aparate în anul 1 există doar dacă certificarea se termină până toamna.

### Presupunerile de volum și de preț

| Presupunere | Prudent | Mediu | Bun |
|---|---|---|---|
| Pocket vândute, an 1 / 2 / 3 | 0 / 60 / 100 | 30 / 150 / 250 | 80 / 350 / 600 |
| Din care finite / kit | 70% / 30% | 70% / 30% | 70% / 30% |
| Link la câte Pocket, din anul 2 | fără Link | 25% | 25% |
| Utilizatori Cloud, medie pe an | 300 / 800 / 1.500 | 800 / 2.500 / 5.000 | 2.000 / 6.000 / 12.000 |
| Câți plătesc | 1,5% | 2,2% | 3% |
| Abonament pe an, cu TVA | 35 EUR | 35 EUR | 35 EUR |
| Școli plătitoare, an 1 / 2 / 3 | 0 / 1 / 3 | 1 / 4 / 10 | 2 / 8 / 20 |
| Preț școală, fără TVA | 49 EUR pe lună | 49 EUR pe lună | 49 EUR pe lună |

Un abonat aduce 29 EUR fără TVA și lasă 28 EUR după comisionul de plată. O școală aduce 588 EUR pe an și lasă 576 EUR.

**Legătura cu reperele, la Pocket.** Scenariul mediu ajunge în anul 3 la 250 de bucăți, adică ritmul dAISy pe Tindie după mai bine de zece ani de prezență, cu un produs de două ori mai ieftin. „Mediu” este deci deja ambițios pentru un nume nou. Prudent, 100 pe an, este de ordinul MAIANA, care a trecut de 300 de unități în primii ani. Bun, 600 pe an, stă în partea de sus a ceea ce vinde plauzibil dAISy pe toate canalele și depășește cei 442 de susținători strânși de o marcă cunoscută, Digital Yacht, într-o campanie întreagă. 250 de bucăți pe an înseamnă un velier european din circa 4.800 (calculul meu).

**La Link**, 25% este presupunerea mea. Link interesează doar proprietarii cu rețea NMEA 2000, un grup mai mic decât cel căruia i se adresează Pocket.

**La abonamente**, mediana RevenueCat pentru aplicații freemium este 2,18% plătitori ([RevenueCat 2025](https://www.revenuecat.com/state-of-subscription-apps-2025)), iar SailTies stă la 2–3%. Numărul de utilizatori urmează observația din note că o aplicație nouă de jurnal adună mii, nu zeci de mii, în primii 2–3 ani. Prețul de 35 EUR pe an stă sub SailTies Plus (≈42 EUR). Ține minte că doar 44% dintre abonații anuali mai plătesc după un an; jumătate trebuie recâștigați.

**La școli**, 49 EUR pe lună stă mult sub Sailia (≈299 EUR pe lună). SailTies este însă gratuit pentru elevii proprii ai școlii, deci câștigi prin simplitate și limbă, nu prin preț. SailTies arată pe pagina lui 13 școli numite, după vreo șase ani; 10 școli plătitoare în anul 3 este un scenariu mediu curajos, 20 este cel bun. Renunțarea obișnuită la software pentru firme mici este de 30–58% pe an ([Vena](https://www.venasolutions.com/blog/saas-churn-rate)).

### Costurile fixe pe an

| Cost fix pe an (EUR) | Prudent | Mediu | Bun |
|---|---|---|---|
| Server, domeniu, e-mail | 300 | 300 | 300 |
| Contabil | 1.200 | 1.200 | 1.800 |
| Asigurare de produs | 800 | 800 | 1.200 |
| Înregistrări deșeuri, baterii, ambalaje | 1.500 | 3.000 | 5.300 |
| Marketing | 500 | 1.500 | 4.000 |
| Prototipuri, scule | 1.000 | 1.000 | 1.000 |
| **Total, anii 2–3** | **5.300** | **7.800** | **13.600** |
| Total, anul 1 | 3.000 | 6.300 | 11.300 |

Toate sunt presupunerile mele, cu o excepție: 5.300 EUR pentru înregistrări în cinci țări este un preț de listă citat în note. În anul 1 am pus înregistrări mai puține (0, 1.500 și 3.000 EUR), iar în scenariul prudent nici asigurare, pentru că nu se vinde încă niciun aparat. Cota de autónomo nu este inclusă.

### Scenariul prudent

| EUR | An 1 | An 2 | An 3 |
|---|---|---|---|
| Pocket finit (buc.) | 0 | 42 | 70 |
| Pocket kit (buc.) | 0 | 18 | 30 |
| Abonați plătitori | 5 | 12 | 23 |
| Școli plătitoare | 0 | 1 | 3 |
| Venit Pocket | 0 | 11.316 | 18.860 |
| Venit abonamente | 145 | 348 | 667 |
| Venit școli | 0 | 588 | 1.764 |
| **Venit total, fără TVA** | **145** | **12.252** | **21.291** |
| Marjă Pocket | 0 | 4.260 | 7.100 |
| Marjă abonamente | 140 | 336 | 644 |
| Marjă școli | 0 | 576 | 1.728 |
| **Marjă brută** | **140** | **5.172** | **9.472** |
| Costuri fixe | 3.000 | 5.300 | 5.300 |
| **Rămâne** | **−2.860** | **−128** | **4.172** |

### Scenariul mediu

| EUR | An 1 | An 2 | An 3 |
|---|---|---|---|
| Pocket finit (buc.) | 21 | 105 | 175 |
| Pocket kit (buc.) | 9 | 45 | 75 |
| Link (buc.) | 0 | 38 | 63 |
| Abonați plătitori | 18 | 55 | 110 |
| Școli plătitoare | 1 | 4 | 10 |
| Venit Pocket | 5.658 | 28.290 | 47.150 |
| Venit Link | 0 | 3.116 | 5.166 |
| Venit abonamente | 522 | 1.595 | 3.190 |
| Venit școli | 588 | 2.352 | 5.880 |
| **Venit total, fără TVA** | **6.768** | **35.353** | **61.386** |
| Marjă Pocket | 2.130 | 10.650 | 17.750 |
| Marjă Link | 0 | 1.862 | 3.087 |
| Marjă abonamente | 504 | 1.540 | 3.080 |
| Marjă școli | 576 | 2.304 | 5.760 |
| **Marjă brută** | **3.210** | **16.356** | **29.677** |
| Costuri fixe | 6.300 | 7.800 | 7.800 |
| **Rămâne** | **−3.090** | **8.556** | **21.877** |

### Scenariul bun

| EUR | An 1 | An 2 | An 3 |
|---|---|---|---|
| Pocket finit (buc.) | 56 | 245 | 420 |
| Pocket kit (buc.) | 24 | 105 | 180 |
| Link (buc.) | 0 | 88 | 150 |
| Abonați plătitori | 60 | 180 | 360 |
| Școli plătitoare | 2 | 8 | 20 |
| Venit Pocket | 15.088 | 66.010 | 113.160 |
| Venit Link | 0 | 7.216 | 12.300 |
| Venit abonamente | 1.740 | 5.220 | 10.440 |
| Venit școli | 1.176 | 4.704 | 11.760 |
| **Venit total, fără TVA** | **18.004** | **83.150** | **147.660** |
| Marjă Pocket | 5.680 | 24.850 | 42.600 |
| Marjă Link | 0 | 4.312 | 7.350 |
| Marjă abonamente | 1.680 | 5.040 | 10.080 |
| Marjă școli | 1.152 | 4.608 | 11.520 |
| **Marjă brută** | **8.512** | **38.810** | **71.550** |
| Costuri fixe | 11.300 | 13.600 | 13.600 |
| **Rămâne** | **−2.788** | **25.210** | **57.950** |

Cum verifici: bucăți × valoarea pe bucată din tabelul de costuri. De exemplu, în scenariul mediu, anul 2: 105 × 83 + 45 × 43 = 10.650 EUR marjă Pocket. „Rămâne” este înaintea costurilor unice de mai jos.

### Pe trei ani, cu costurile unice

Costurile unice din model: 6.000 EUR comune (teste și prototipuri 1.500, unități pilot 2.000, scanare EMC 1.000, consultanță 1.500), certificarea Pocket la mijlocul intervalului (9.000 EUR în cazul A, 18.500 EUR în cazul B) și certificarea Link de 4.500 EUR în scenariile mediu și bun. Rezerva pentru un test picat nu este inclusă.

| Pe 3 ani (EUR) | Prudent | Mediu | Bun |
|---|---|---|---|
| Rămâne din activitate | 1.184 | 27.343 | 80.372 |
| Costuri unice, cazul A | 15.000 | 19.500 | 19.500 |
| **Rezultat, cazul A** | **−13.816** | **7.843** | **60.872** |
| Costuri unice, cazul B | 24.500 | 29.000 | 29.000 |
| **Rezultat, cazul B** | **−23.316** | **−1.657** | **51.372** |

Dacă toate costurile unice ale Pocket cad în anul 1, acel an se încheie la circa minus 18.000 EUR în cazul A și circa minus 27.500 EUR în cazul B, în toate cele trei scenarii (calculul meu).

### Câte Pocket plătesc certificarea

Cu amestecul de 70% finite și 30% kit, marja medie este de 71 EUR pe bucată (0,7 × 83 + 0,3 × 43). Certificarea din cazul A, 9.000 EUR, se plătește din 127 de bucăți. Cea din cazul B, 18.500 EUR, din 261. Dacă vinzi doar aparate finite, 109, respectiv 223; doar kituri, 210, respectiv 431.

Toate costurile unice ale Pocket, 15.000 sau 24.500 EUR, cer 212, respectiv 346 de bucăți. Peste acestea vin cele 75–110 bucăți pe an care acoperă doar costurile fixe anuale din scenariile prudent și mediu. Link își plătește certificarea de 4.500 EUR abia după 92 de bucăți; în scenariul mediu, asta înseamnă sfârșitul anului 3.

| Dacă schimbi | Marjă Pocket finit | Bucăți pentru 9.000 EUR |
|---|---|---|
| Preț 199 EUR | ≈43 EUR | ≈211 |
| Preț 249 EUR (baza) | 83 EUR | ≈109 |
| Preț 299 EUR | ≈124 EUR | ≈73 |
| Piese 80 EUR în loc de 100 | ≈104 EUR | ≈87 |
| Piese 130 EUR în loc de 100 | ≈52 EUR | ≈173 |
| Colet cu colet din Tenerife (20–30 EUR logistică) | ≈62–73 EUR | ≈124–145 |

### Ce spun cifrele

Hardware-ul singur abia se plătește. În scenariul mediu, Pocket și Link aduc pe trei ani 35.479 EUR marjă. Din ea se duc circa 12.900 EUR costuri fixe legate de hardware (asigurare, înregistrări, prototipuri) și 19.500 EUR costuri unice. Rămân circa 3.000 EUR în cazul A (calculul meu).

Software-ul aduce puțin, dar aproape fără costuri. În anul 3, abonamentele și școlile lasă împreună 2.372 EUR (prudent), 8.840 EUR (mediu) sau 21.600 EUR (bun). Școlile aduc mai mult decât abonamentele de consum în toate scenariile.

Scenariul bun cere să asamblezi și să testezi 600 de aparate într-un an. Dacă o bucată ia 1–1,5 ore, o presupunere nemăsurată, sunt 600–900 de ore.

Pârghiile care schimbă cel mai mult rezultatul sunt prețul (299 EUR în loc de 249 EUR adaugă circa 41 EUR pe bucată), costul pieselor și cazul de certificare. Link, certificat separat, abia își scoate banii; publicat doar ca proiect deschis, te scutește de 3.000–6.000 EUR.

## Ce faci mai departe: 50 EUR de test înainte de 10.000 EUR de laborator

Ordinea contează: fiecare pas ieftin poate opri sau schimba un pas scump.

| Pas | Ce faci | Cost aproximativ |
|---|---|---|
| 1 | Test pe masă cu două module Si4463, un ESP32, antenă și trafic real | sub 50 EUR |
| 2 | Măsori zgomotul radioului cu ecran, Wi-Fi și încărcare pornite și oprite; măsori consumul real | 0–30 EUR |
| 3 | Test în soare al plăcii V2 și test cu apă sărată pe ecran; interfață doar din rotiță | 0–30 EUR |
| 4 | Placa RF v1: două Si4463, divizor pe PCB, filtru, regulator liniar, fără al doilea procesor | 60–100 EUR pentru 5 plăci |
| 5 | Carcasă de probă din ASA sau nailon, rotiță magnetică, garnitură; probă de stropire și scufundare | 50–150 EUR |
| 6 | Ceri de la două laboratoare ofertă scrisă și ruta pentru receptorul AIS și EN 18031 | 0–500 EUR |
| 7 | Consultant fiscal Spania–România și jurist pentru formularea NMEA 2000 | 300–1.000 EUR |
| 8 | 10–20 unități pilot la navigatori și la o școală românească | 1.500–3.000 EUR |
| 9 | Scanare EMC de probă | 500–2.000 EUR |
| 10 | Decizia: kit sau finit, preț, cu sau fără Link; abia apoi certificarea | 6.000–12.000 sau 12.000–25.000 EUR |

Costurile de la pașii 2, 3, 5, 6 și 7 sunt presupunerile mele; pașii 4 și 8 sunt calcule din cifrele din note (5 plăci a 12–20 EUR; 15 unități a 105–145 EUR plus transport).

La pasul 1, dacă ai deja module RFM98PW, pune-le pe aceeași masă: afli ieftin dacă SX1276 merge sau nu. La pasul 6, întreabă laboratorul trei lucruri: dacă există un standard armonizat pentru un receptor AIS care doar primește, dacă firmware-ul tău deschis permite declarația proprie pentru EN 18031 și dacă un kit schimbă ceva.

La pasul 8, dă unitățile pilot ca prototipuri împrumutate pentru test, nu vândute, și întreabă laboratorul dacă asta este în regulă; excepția din RED pentru kituri de evaluare este îngustă. Aceeași școală poate folosi gratuit modulul de școală, ca să afli dacă ar plăti pentru el.

La pasul 10, hotărăște kit sau finit abia cu oferta laboratorului în mână, pentru că un kit nu reduce certificarea, ci doar munca ta și marja. Recomandarea mea: nu plăti laboratorul până nu ai o listă de așteptare de câteva ori mai mare decât pragul tău (127 sau 261 de bucăți). Precomenzile sunt vânzări în sensul legii consumatorului, iar produsul trebuie să fie conform când pleacă spre client.

În paralel, aproape fără costuri: pornește abonamentul Cloud plătit și modulul de școală cu prima școală. Sunt liniile care nu cer certificare.

## Întrebări deschise care pot schimba concluziile

**Tehnice.** Sensibilitatea și raza reale nu sunt măsurate de nimeni pentru un aparat ca acesta; cifrele de rază sunt calculate. Zgomotul propriu al unui ESP32-S3 cu ecran SPI lângă un receptor de 162 MHz nu este măsurat. Luminozitatea panoului Waveshare V2 și consumul plăcii nu sunt publicate. Pentru N540AS-169M nu se cunosc producătorul, tipul cristalului și prețul. Nu există nicio ofertă reală pentru plăci, asamblare sau matriță, și nici prețuri la 100 sau 1.000 de bucăți pentru plăcile Waveshare, antene sau cablurile Micro-C.

**De reglementare.** Întrebarea cea mai scumpă este dacă există un standard armonizat pentru un receptor AIS care doar primește; candidați de întrebat la laborator: EN 301 025, EN 300 698, IEC 62287, IEC 61993. Nu este clar dacă un aparat care oferă doar un punct de acces Wi-Fi local, fără internet, scapă de statutul de echipament conectat la internet; Comisia lasă evaluarea producătorului. Nu este confirmat că vânzarea fără celulă te scutește de înregistrarea pentru baterii. Lipsesc costurile de înregistrare pentru Spania și Franța și un preț de asigurare din UE.

**De piață.** Nu există recensământ al AIS pe bărcile de agrement și nicio cifră despre NMEA 2000. Nu se știe câte școli de croazieră există pe țări și ce plătesc ele de fapt pentru software. Nu există cifre de vânzări pentru Icom IC-M94DE. Dacă o școală românească ar plăti 49 EUR pe lună este o întrebare la care răspunde doar pilotul.

**De logistică și fiscale.** Nu am găsit prețuri din 2026 pentru un colet de 1 kg din Tenerife spre Germania, Franța sau Marea Britanie, nici durata vămuirii. Nu este verificat cum ajung celulele cu litiu în Canare și cât costă. Timpul de asamblare pe bucată nu este măsurat. Prelungirea ZEC și condiția angajatului la microîntreprinderea românească nu sunt confirmate din surse oficiale.

**Unde se contrazic notele.** SailTies apare cu 35.000, 40.000 și 50.000 de navigatori, după pagină. dAISy apare cu circa 250 sau circa 285 de comenzi pe an. Flota de charter a Croației apare cu 2.270 de bărci pe un sistem și aproape 5.000 în altă sursă. Germania apare cu 480.000 sau 370.000 de ambarcațiuni. Prețurile ADM3055E și ale mufei USB-C IP67 diferă de câteva ori între instantanee. Niciuna dintre aceste diferențe nu răstoarnă concluziile, dar arată cât de moi sunt datele.

## Concluzie

Pocket nu este o linie de profit, ci lucrul care face Deckfin Cloud diferit: un jurnal alimentat de un aparat propriu și mile confirmate dintr-o urmă înregistrată la bord, ceea ce concurenții oferă doar cu aparate de 280–1.000 EUR. Văzut așa, întrebarea corectă nu este câți bani face Pocket, ci dacă merită 15.000–25.000 EUR și un an de lucru ca să ai acest avantaj. Răspunsul depinde de trei lucruri pe care le afli cu sub 500 EUR: dacă radioul Si4463 prinde nave la câteva mile lângă ecranul pornit, ce rută de conformitate confirmă laboratorul și dacă 15 navigatori chiar îl folosesc o lună.

Dacă laboratorul confirmă cazul B și raza iese sub 3 mile, există o cale de retragere care nu pierde munca: publici proiectul deschis, vinzi cel mult plăci goale și pui efortul în școli și abonamente, liniile care lasă bani fără certificare. Dacă iese cazul A și raza este de 5 mile sau mai mult, scenariul mediu devine plauzibil, iar prețul de 299 EUR merită testat înaintea celui de 249 EUR.
