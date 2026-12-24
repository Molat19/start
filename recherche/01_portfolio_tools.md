# Отчёт агента 1: Портфолио и практическая компетенция Siemens/Codesys/Beckhoff без работодателя

## 1. Бесплатное / дешёвое ПО (Stand Ende 2025 – 2026)
- Siemens TIA Portal trial (STEP 7 Prof. incl. Safety, WinCC incl. Unified, S7-PLCSIM) до V21 (ID 109798506; V21 — 109989774). 21 день, регистрация через SiePortal. Документация V20: trial активируется ОДИН раз, истекает через 21 день; перенос/продление невозможны; перевод даты назад инвалидирует лицензии. Переустановка Windows как обход — unsicher, не строить на этом план.
- S7-PLCSIM Advanced: 21-дневные trial V7.0 (109963863), V8.0 (109990051), V9.0 (110006466, для TIA V21.1). Для длительного теста — PoC-License через представителя.
- WinCC Unified: в trial-пакете TIA; 180 дней только для Unified Academy.
- TIA Portal Cloud / Machine Automation Engineering Trial (браузер, 21 день) — «для квалифицированных бизнесов». Simulation Cloud — пакеты по 50 ч, дорого.
- SINAMICS Startdrive Basic — бесплатно, без ключа (V21.1 релиз 11/2026).
- SIMATIC Automation Tool V5 — 21 день trial, затем Freemium с ограничениями.
- LOGO! Soft Comfort V9 Demo — бесплатно, программирование и симуляция работают.
- SIMIT Demo — ограничен (45 мин симуляции) — unsicher для V11.1.
- CODESYS Development System V3 (3.5 SP20–SP22) — бесплатно; Control Win SL demo 2 часа, затем рестарт. Control for Raspberry Pi SL: 55 € + НДС single-device (некоммерческое), GPIO на Pi 5 не поддерживается.
- Beckhoff TwinCAT 3 XAE (TE1000) — бесплатно; Runtime (TC1200 и TFxxxx) — 7-дневный trial, генерируется офлайн и повторяется неограниченно.
- Factory I/O: 30-дневный полный trial; Starter 40 €/год или 109 € разово; Ultimate 278 €/год или 765 € разово (Siemens-драйверы, OPC UA, Modbus TCP). Для PLCSIM нужна Ultimate.
- OpenPLC (Editor + Runtime v4, 2025) — бесплатно, 5 языков IEC 61131-3.
- EPLAN Education — только для учащихся; после Weiterbildung — unsicher. Обычного trial P8 нет.
- Rockwell Studio 5000 — бесплатного trial нет; CCW Standard — бесплатно (Micro800 Simulator).
- Schneider EcoStruxure Machine Expert — 42 дня бесплатно.

## 2. Железо (eBay.de asking, 2025/26)
- S7-1200 CPU 1214C б/у ~100–200 €; 1212C новая ~165 €.
- S7-1200 G2 Starter Kit промо 710 € нетто (Siemens CH, не для потребителей).
- KTP400 Basic б/у 110–219 €, тренд ~134 €.
- Raspberry Pi 5 4GB ~140–190 € + 55 € Codesys → ~200–250 €.
- Beckhoff CX9020 б/у 200–500 €; CX5120 б/у не стоит.
- Оптимальный набор: б/у 1214C (~150) + б/у KTP400 (~130) + Pi 5 с Codesys (~200) ≈ 500 €.

## 3. Что ждёт Mittelstand в портфолио
- SPS-Forum.de: Portfolio = Lebenslauf + ключевые проекты + навыки; Tischaufbau с SPS/HMI/I/O или Starter-Kit; Factory I/O с 1200er или PLCSIM; честность об уровне; не заявлять Safety, которого нет.
- EN-гайды нанимателей (2025–26): интеграторы смотрят GitHub, если work history слабая; портфолио читается за 5 мин; «emulator-only» заметно — нужно хоть одно реальное железо; 5–7 проектов, у каждого: задача, I/O-Liste, логика, норм./аварийный сценарий, видео 60 с; раздел «Projekte» выше опыта.
- Убеждают: видео Inbetriebnahme на реальной CPU+HMI, экспорт TIA (.zap21) + SCL в Git, Schaltplan (QElectroTech), FAT-Protokoll, Funktionsbeschreibung.
- Мнений немецких нанимателей на LinkedIn не найдено — unsicher.

## 4. Проекты (2–6 недель каждый)
1. Sortieranlage Factory I/O + PLCSIM (S7-1500, LAD+SCL) — 3 нед.
2. Schrittkette IEC 61131-3 / S7-GRAPH, Betriebsarten Hand/Auto/Einrichten — 2 нед.
3. SCL по Programming Guideline (81318674) и Styleguide (109478084) + LGF (109479728); LBC 109749508 — unsicher — 3 нед.
4. Verpackungsmaschine OMAC PackML с LPMLV30 (49970441) — 4 нед.
5. HMI WinCC Unified + Alarmmanagement + Rezeptverwaltung — 4 нед.
6. Safety F-CPU в PLCSIM Advanced (Not-Halt, Schutztür, PROFIsafe) — 3 нед, маркировать «Simulation».
7. SINAMICS G120 über PROFINET mit Startdrive (Telegramm 1/352) — конфигурация без привода.
8. OPC UA Server S7-1500, Modbus TCP, S7-zu-S7 (PUT/GET, TSEND_C) + Node-RED/UaExpert — 3 нед (SCE 092-303).
9. Versionierung: TIA VCI + Git (Add-in V16–V18; V19+ unsicher) или Openness-экспорт — 2 нед.
10. Codesys на Raspberry Pi — Ampel/Förderband на GPIO-реле, WebVisu, Modbus TCP к S7-1200 — 4 нед.
11. TwinCAT 3 с локальным Runtime (7-Tage-Trial), ST, Scope View, PLC HMI — 3 нед.
Фазы: 1) Codesys/Pi, OpenPLC, SCE-теория, TwinCAT, Factory I/O trial; 2) 21-дневный TIA-блок: проекты 1–3, 5, 8, 9 + б/у 1214C/KTP400; 3) PLCSIM Advanced trial: PackML, Safety, G120, документация и видео.

## 5. Документация портфолио
GitHub: папка на проект → README (Aufgabenstellung, Anlagenbeschreibung, I/O-Liste, Steuerungskonzept, Betriebsarten, Störungsbehandlung, Testprotokoll, Lessons learned, видео), /TIA (.zap + SCL), /Doku (Funktionsbeschreibung, Schaltplan, FAT), /Media. Корневой README = Projektsteckbrief-таблица. PDF-Portfolio 4–6 стр. В Lebenslauf — «Praxisprojekte (Eigenstudium)» с ссылкой/QR. Видео 1–3 мин. Примеры: gustavo-ferreira-automation/automation-portifolio, StrahinjaErceg/Smart-Factory-Simulation, AlexKolokas/PLC-PID-Level-Control, softmahmud/industrial-automation-portfolio, tentypcic/sorting-by-weight-factoryIO. Немецкоязычных образцов нет — ниша.

## 6. Учебные ресурсы
- Siemens SCE Lern-/Lehrunterlagen — бесплатно после логина SiePortal (011/012 HW-Konfig, SCL, 020-100 Sortieranlage, 092-303 OPC UA/Node-RED, SIMIT, DigitalTwin@Education).
- SITRAIN access — 595 € + НДС/год.
- YouTube DE: sps4you, SPS Tutorial, spskurs.de. EN: RealPars 60 $/мес (50 при годовой).
- Codesys e-learning BE.educated 1190 $ (бесплатный пробный модуль); Beckhoff free online training (TR3020/3025/3029).
- Berger «Automatisieren mit SIMATIC S7-1500», 3. Aufl. 2019.
- Siemens docs: 81318674, 109478084, 109479728, 109747503, 109756737, 109794472.

## Источники
- https://support.industry.siemens.com/cs/document/109798506/
- https://docs.tia.siemens.cloud/r/en-us/v20/installation/licensing/handling-licenses-and-license-keys
- https://support.industry.siemens.com/cs/document/110006466/
- https://support.industry.siemens.com/cs/document/109990051/
- https://resources.sw.siemens.com/en-US/wincc-unified-es-180-day-trial-license-registration/
- https://trials.sw.siemens.com/en-US/trials/machine-automation-engineering
- https://www.industry-mobile-support.siemens-info.com/en/article/detail/109771710
- https://www.siemens.com/de-de/products/logo/software/
- https://codesys.com/products/codesys-engineering/development-system.html
- https://store.codesys.com/en/codesys-control-win-sl-1.html
- https://store.codesys.com/en/codesys-control-for-raspberry-pi-sl.html
- https://www.beckhoff.com/en-en/products/automation/twincat/twincat-3-licensing/
- https://factoryio.com/editions
- https://github.com/Autonomy-Logic/openplc-runtime
- https://www.eplan.com/gb-en/products/eplan-education-for-students/frequently-asked-questions/
- https://ab.rockwellautomation.com/Drives/Software/Connected-Components-Workbench-Software
- https://www.se.com/uk/en/faqs/FAQ000282563/
- https://www.ebay.de/p/8012063949 ; https://www.ebay.de/p/17034863685 ; https://www.ebay.de/p/19040694579
- https://www.siemens.com/de-ch/products/simatic-s7-1200-g2-promo-poland/
- https://www.sps-forum.de/threads/sps-programmierer-werden.106928/
- https://www.sps-forum.de/threads/als-quereinsteiger-sps-programmierer-werden.97054/
- https://www.sps-forum.de/threads/berufswechsel-zum-sps-programmierer-voraussetzungen.118127/
- https://bildungsbibel.de/bewerbung-als-sps-programmierer
- https://industrialmonitordirect.com/blogs/knowledgebase/building-an-entry-level-plc-portfolio-projects-skills-career
- https://automateamerica.com/blog/how-to-build-a-portfolio-that-gets-you-hired-as-an-automation-professional
- https://integrityjobs.com/evaluate-controls-engineer-candidates
- https://github.com/StrahinjaErceg/Smart-Factory-Simulation ; https://github.com/AlexKolokas/PLC-PID-Level-Control
- https://factoryio.com/docs/tutorials/siemens/sample-s7-plcsim-advanced/
- https://support.industry.siemens.com/cs/attachments/90885040/81318674_Programming_guideline_DOC_v16_en.pdf
- https://cache.industry.siemens.com/dl/files/441/49970441/att_1093215/v1/LPMLV30_SIMATIC_V3_0_en_09_2021.pdf
- https://docs.tia.siemens.cloud/r/en-us/v20/readme-tia-portal-version-control-interface
- https://www.siemens.com/de-de/content/sce-educational-institutions/documents/
- https://www.sitrain-learning.siemens.com/DE/de/rw59387d/Learning-Membership-SITRAIN-access-Abonnement_Termine_und_Anmeldung
- https://www.realpars.com/individual-pricing
- https://www.youtube.com/@sps4you_spscoach
- https://www.beckhoff.com/en-us/support/training-offerings/
