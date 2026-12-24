# Отчёт агента 4: Bewerbungsunterlagen, позиционирование, собеседование, нетворкинг

## 1. Стандарты документов 2025/2026
- Lebenslauf: табличный, обратно-хронологический, 2 стр. норма. Фото не обязательно, но в Maschinenbau ожидают; нейтральное деловое фото — да.
- Kenntnisse: перечислять ПО/нормы/оборудование поимённо, без звёздочек/процентов; «sehr gut / gut / Grundkenntnisse» + годы.
- Anschreiben: в Mittelstand/Maschinenbau ждут; ¾ стр., 3 абзаца; объяснять то, чего нет в CV (переезд, смена вендора).
- Arbeitszeugnisse из РФ: нет института; приложить beglaubigte Übersetzung трудовой книжки (присяжный переводчик) + 1–2 Referenzschreiben бывших руководителей (EN/DE) с контактами.
- ZAB-Zeugnisbewertung приложить 1-страничным приложением.
- Язык: CEFR + сертификат Goethe/telc.
- ATS: ~70 % фирм; дословно переносить Muss-Qualifikationen («TIA Portal», «S7-1500», «PROFINET», «WinCC», «Safety», «Inbetriebnahme»); без колонок/таблиц/графики; PDF с текстовым слоем.

## 2. Как продать 17 лет с незнакомыми ПЛК
Вакансии часто «Siemens, Beckhoff, Rockwell oder vergleichbar». Перевод в терминологию:
- «IEC 61131-3: KOP/FUP/ST (SCL), AS (SFC), AWL»; «Feldbusse: Modbus RTU/TCP, PROFIBUS DP, PROFINET, EtherCAT, CANopen; Netzwerkdiagnose»; «Antriebstechnik: Frequenzumrichter-Parametrierung, Geber, Positionierachsen»; «Visualisierung/HMI, SCADA, Alarmmanagement, OPC UA»; «Sicherheitstechnik nach EN ISO 13849 / IEC 62061»; «Inbetriebnahme, Fehlersuche, Dokumentation, Kundenschulung, Projektleitung».
Схема проекта «Anlage – Aufgabe – Technik – Ergebnis»:
> Abfüll- und Verpackungslinie, 12 Achsen (Lebensmittelindustrie, 2019–2021) – Verantwortlich für SPS-Software und Inbetriebnahme. Technik: SPS Mitsubishi Q-Serie (vergleichbar S7-1500), ST + Ablaufsprache, Modbus TCP, 8 Frequenzumrichter, HMI 15". Ergebnis: Inbetriebnahme in 3 Wochen statt 5; Störquote um ca. 30 % gesenkt; Schulung für 12 Mitarbeiter.
Ответ на «Sie haben keine Siemens-Erfahrung»:
> «Das stimmt – meine 17 Jahre waren auf Mitsubishi/OWEN. Aber die Aufgaben waren dieselben: Schrittketten, Antriebe, Feldbusse, Inbetriebnahme beim Kunden. Deshalb habe ich die Weiterbildung zum SPS-Techniker gemacht und in den letzten Monaten ein eigenes Projekt in TIA Portal umgesetzt: S7-1500, Safety, G120 über PROFINET mit Telegramm 352, WinCC Unified – den Code und die Doku zeige ich Ihnen gern. Den Umstieg von einem Hersteller auf den anderen habe ich schon zweimal gemacht, jeweils in unter zwei Monaten. Was ich mitbringe und was man nicht in drei Monaten lernt: Anlagen unter Zeitdruck ans Laufen zu bringen.»
Убеждает: портфолио GitHub/PDF с 2–3 TIA-проектами и видео; честность + план; готовность к Probearbeit; Siemens Certified Programmer (CPT-FAP ≈1 560 €, экзамен TIA-PRO-EX 375 €, предтест 215 € — SITRAIN 2026). Доказательств надбавки за сертификат нет (unsicher); Hays: IHK-экзамен SPS-Techniker «gerne gesehen und besser bezahlt».

## 3. Вопросы и тесты
Реальные кейсы: SPS-Forum «почему HMI остановил CPU?» (OB121, Bereichsfehler); Techniker-Forum: задача на ST за 1 час; Mikrocontroller.net Probearbeit: цилиндр с двумя кнопками, SPS+HMI.
Чек-лист: FC vs FB (Instanz-DB), Multiinstanz, optimierter Zugriff vs absolut, OB1/OB100/OB35/OB82/OB86/OB121, типы (INT/DINT/REAL/UDT), TON/TOF/CTU, R_TRIG, Schrittkette GRAPH/ST, NORM_X/SCALE_X, PROFINET-диагностика (LED, Topologie, Gerätename), HW-Konfig, Safety (F-CPU, PROFIsafe, PL/SIL), G120 Telegramm 1 vs 352, HMI-Variablen. Сценарии: «Wie strukturieren Sie ein Programm für eine größere Maschine?», «Sporadische Störung bei der IBN — wie gehen Sie vor?» — STAR.
Reisebereitschaft: отвечать конкретно «bis zu 40 %, auch mehrwöchig im Ausland». Gehalt: Brutto-Jahresgehalt, диапазон. Ориентиры: StepStone 45 000 (вход), 51 700 (1–2 г.), 60 000 (6–10 л.); Randstad 07/2025 ~58 000; Hays опытные ~65 000. Для него: «52.000 bis 58.000 € brutto, je nach Reiseanteil».

## 4. Язык
B2 чаще всего, встречается C1 (GEA). Berufssprachkurse (DeuFöV/BAMF): B2 400–500 UE (20–25 нед.), C1 500 UE (~25 нед.), через Agentur/Jobcenter (условия 2026 — unsicher). Практика: тандемы, VHS-Bewerbungstraining, Probedurchlauf, Selbstpräsentation 2–3 мин по STAR; глоссарий 150–200 терминов; проговаривать 3 проекта вслух.

## 5. Нетворкинг
- LinkedIn > Xing (LHH 2025: 28 млн vs 22,5 млн DACH — unsicher). Headline: «SPS-Programmierer & Inbetriebnehmer | Siemens TIA Portal, WinCC, PROFINET | 17 Jahre Automatisierung (Mitsubishi/Modbus/Antriebe) | Deutsch B2/C1». 1 пост/нед.
- Personalvermittler: Hays, Brunel, FERCHAU, Bertrandt — терпимее к нестандартному опыту.
- Initiativbewerbung: Siemens Partner Finder (Solution Partner, DE) + automa.net.
- VDI-Xpand — менторинг для инженеров-мигрантов (IQ-финансирование); VDI/VDE-GMA; SPS Nürnberg (ноябрь; Career Walk Automation Valley, IHK Nürnberg).
- Hidden Job Market 50–70 % — без первоисточника (unsicher); но рекомендации/Initiativ/рекрутеры > портал.
- Русскоязычные: tupa-germania.ru, germany.ru; проверенных Telegram-чатов не найдено.
- BA: попросить Vermittler передать профиль в Arbeitgeberservice; Bildungsgutschein на сертификат — зависит от Agentur (unsicher).

## 6. Процесс
- 5–8 целевых откликов + 3–5 контактов с людьми в неделю (проблема — конверсия после интервью, а не воронка). StepStone: 20 откликов → 3 приглашения.
- Трекер: Datum, Firma, Stelle, Kanal, Ansprechpartner, Status, Feedback, nächste Aktion.
- Фидбэк: письменно HR уклончив (AGG) → звонить через 2–3 дня. Шаблон:
> «Sehr geehrte Frau Müller, vielen Dank für das offene Gespräch am 12.03. und Ihre Rückmeldung. Ich verstehe, dass eine ausführliche Begründung nicht immer möglich ist. Für meine weitere Entwicklung wäre mir ein kurzer Hinweis sehr wertvoll: Lag es eher an der fehlenden Siemens-Praxis, an der Sprache oder an etwas anderem? Gern auch in zwei Minuten am Telefon. Ich würde mich freuen, wenn Sie mich für künftige Stellen im Blick behalten. Mit freundlichen Grüßen …»
- Zeitarbeit: с 01.01.2026 единый Tarifwerk GVP–DGB; Equal Pay § 8 AÜG после 9 мес. (Branchenzuschläge до 15), макс. 18 мес. на одном месте (§ 1 Abs. 1b AÜG). Indeed: Hays 3,5★, FERCHAU 3,2★, Brunel 3,9★. Проверять: Kündigungsfrist (4 нед. стандарт), Rückzahlungsklausel (BAG 3 AZR 900/07; 9 AZR 266/24, 2025), Reisekosten/Auslöse, оплата projektfreie Zeit. Вход 50–55 k€ реалистично (unsicher).

## 7. Опыт выходцев из РФ/UA/KZ/BY
Только форумы (tupa-germania, germany.ru, 5–10 лет). Выводы: «80 % Siemens»; без B2 не берут; российский диплом без немецкой практики часто → техник/Instandhalter, через 1–2 года → программист; «любое собеседование — тренировка»; ошибки: завышать опыт, ждать идеальной вакансии, резюме без Siemens-терминологии. ruaut.ru подтверждает стек TIA/Schneider/AB/Modbus/Profinet/HART.

## Источники
- https://www.ingenieur.de/karriere/bewerbung/lebenslauf-2026-floskeln-killen-ihre-chancen-so-fallen-ingenieure-auf/
- https://www.ingenieur.de/karriere/bewerbung/wie-sich-ingenieure-ats-kompatibel-bewerben/
- https://www.make-it-in-germany.com/de/jobs/bewerbung/bewerbungsunterlagen/
- https://www.sps-forum.de/threads/frage-im-vorstellungsgespr%C3%A4ch.115178/
- https://www.techniker-forum.de/thema/sps-aufgabe-die-ich-beim-vorstellungsgesprach-in-einer-stunde-losen-sollte.71765/
- https://www.mikrocontroller.net/topic/480947
- https://elinora.net/vorstellungsgespraech/sps-programmierer
- https://www.sitrain-learning.siemens.com/BE/de/rw10526/Siemens-Certified-Programmer-in-TIA-Portal
- https://www.siemens.com/de-de/partners/industry/solution-partners/
- https://www.stepstone.de/gehalt/SPS-Programmierer-in.html ; https://www.randstad.de/karriere/berufe/industrie-handwerk/sps-programmierer/ ; https://www.hays.de/jobprofile/sps-programmierer
- https://www.bamf.de/EN/Themen/Integration/ZugewanderteTeilnehmende/DeutschBeruf/deutsch-beruf.html
- https://vdi.de/netzwerke-aktivitaeten/vdi-xpand/vdi-xpand-english
- https://www.ihk-nuernberg.de/meldungen/details/karrierechancen-auf-der-sps-der-career-walk-als-bruecke-zwischen-talenten-und-unternehmen
- https://www.randstad.de/karriere/bewerbung/grund-absage-nach-bewerbung-erfragen/
- https://de.indeed.com/recruiting/c/info/equal-pay-arbeitnehmerueberlassung ; https://www.dgb.de/politik/wirtschaft-und-transformation/mindestlohn-und-tarifpolitik/tarifvertraege-leiharbeit/
- https://www.bundesarbeitsgericht.de/wp-content/uploads/2026/02/9-AZR-266-24.pdf
- https://forum.tupa-germania.ru/threads/migratsiya-inzhenera-asutp-v-germaniyu.6489/ ; https://forum.tupa-germania.ru/threads/pereyezd-inzhenera-po-avtomatizatsii.7769/
- https://ruaut.ru/content/boxroom/raznoe/spetsifika-raboty-inzhenera-asu-tp-na-proizvodstve-v-germanii-.html
