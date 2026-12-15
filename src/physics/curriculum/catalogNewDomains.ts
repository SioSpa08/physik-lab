import type { ExperimentSpec } from './catalogTypes';

/**
 * Curated German Oberstufe specifications for:
 * - 3 Grundprinzipien (Magnet-Labor, Wie Strom fließt + Kurzschluss, 2D-Schaltplan-Explorer)
 * - 07 Thermodynamik & Klimaphysik (Ideales Gas, Autobremse & Fading, Wärmepumpe, Treibhauseffekt)
 * - 08 Astrophysik & Raumfahrt (Raketenstart/Tsiolkovsky, HRD, Rotverschiebung/Hubble, Schwarzschild)
 * - 09 Aerodynamik & Flugphysik [Beruf / Praxis] (Tragfläche im Windkanal, Flugzeug-Startabbruch RTO)
 */
export const EXPERIMENTS_NEW_DOMAINS: ExperimentSpec[] = [
  // ==========================================================================
  // GRUNDPRINZIPIEN (IF 1 — Intuitive Grundlagen vor der Oberstufen-Feldlehre)
  // ==========================================================================
  {
    id: 'found-magnet',
    domain: 'if1',
    category: 'foundation',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Grundprinzipien',
    title: 'Magnet-Labor: Feldlinien, Pole & Kompass-Matrix',
    shortTitle: 'Magnet-Labor',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Stabmagnet & Hufeisenmagnet im Kompassfeld',
      'Anziehung ($\\text{N} \\leftrightarrow \\text{S}$) und Abstoßung ($\\text{N} \\leftrightarrow \\text{N}$) mit Nullpunkt',
      'Eisenfeilspäne-Muster & Dipol-Abnahme $B(r) \\propto 1/r^3$',
    ],
    presets: [
      { id: 'bar', label: 'Stabmagnet + Kompasse', description: 'Klassisches Dipolfeld mit Kompass-Matrix', params: { setup: 'bar', strength: 1.0, sepFrac: 0.45, showCompass: true, showFilings: false, showFieldLines: true } },
      { id: 'horseshoe', label: 'Hufeisenmagnet (homogen)', description: 'Nahezu parallele Feldlinien im Luftspalt', params: { setup: 'horseshoe', strength: 1.2, sepFrac: 0.45, showCompass: true, showFilings: true, showFieldLines: true } },
      { id: 'attract', label: 'Zwei Magnete: Anziehung', description: 'Feldlinien verbinden N und S gebündelt', params: { setup: 'attract', strength: 1.1, sepFrac: 0.35, showCompass: true, showFilings: false, showFieldLines: true } },
      { id: 'repel', label: 'Zwei Magnete: Abstoßung', description: 'Gleichnamige Pole erzeugen einen feldfreien Nullpunkt', params: { setup: 'repel', strength: 1.1, sepFrac: 0.45, showCompass: true, showFilings: true, showFieldLines: true } },
    ],
    params: [
      {
        key: 'setup',
        label: 'Magnet-Aufbau',
        unit: '',
        kind: 'select',
        defaultValue: 'bar',
        options: [
          { value: 'bar', label: 'Stabmagnet (Dipol)' },
          { value: 'horseshoe', label: 'Hufeisenmagnet (Spaltfeld)' },
          { value: 'attract', label: 'Anziehung (N ↔ S)' },
          { value: 'repel', label: 'Abstoßung (N ↔ N)' },
        ],
      },
      { key: 'strength', label: 'Magnetstärke $B_{\\text{rel}}$', unit: '', kind: 'range', min: 0.3, max: 2.0, step: 0.1, defaultValue: 1.0 },
      { key: 'sepFrac', label: 'Polabstand / Sonde $r_{\\text{rel}}$', unit: '', kind: 'range', min: 0.15, max: 1.0, step: 0.05, defaultValue: 0.45 },
      { key: 'showFieldLines', label: 'Feldlinien ($N \\to S$)', unit: '', kind: 'toggle', defaultValue: true },
      { key: 'showCompass', label: 'Kompass-Matrix', unit: '', kind: 'toggle', defaultValue: true },
      { key: 'showFilings', label: 'Eisenfeilspäne', unit: '', kind: 'toggle', defaultValue: false },
    ],
    understand: {
      summary: 'Magnetische Feldlinien sind stets in sich geschlossen und zeigen außerhalb eines Magneten vom Nordpol (rot) zum Südpol (blau). Kompassnadeln und Eisenfeilspäne richten sich tangential aus.',
      keyInsight: 'Anders als bei elektrischen Ladungen existieren keine isolierten magnetischen Monopole — teilt man einen Stabmagneten, entstehen sofort zwei neue Dipole.',
      causalChain: [
        { step: 'Elementarmagnete', detail: 'Im ferromagnetischen Werkstoff sind magnetische Domänen (Weißsche Bezirke) gleichgerichtet.' },
        { step: 'Feldverlauf', detail: 'Die Richtung einer frei drehbaren Kompass-Nordspitze definiert an jedem Raumpunkt die Richtung von $\\vec{B}$.' },
        { step: 'Überlagerung', detail: 'Zwei Magnetfelder addieren sich vektoriell: zwischen $N$ und $N$ entsteht ein feldfreier Nullpunkt.' },
      ],
    },
    derivation: [
      { title: 'Dipolfeld-Abnahme', explanation: 'In größerem Abstand $r$ von einem Stabmagneten nimmt die Flussdichte deutlich schneller ab als das $1/r^2$-Coulombfeld einer einzelnen Ladung.', latex: 'B_{\\text{Dipol}}(r) \\propto \\frac{1}{r^3}' },
      { title: 'Quellenfreiheit des Magnetfeldes', explanation: 'Da es keine magnetischen Einzelladungen gibt, schließt sich jede Feldlinie innerhalb des Magneten von Süd nach Nord.', latex: '\\Phi_{\\text{geschlossen}} = 0' },
    ],
    abiFocus: {
      operators: ['Skizzieren', 'Beschreiben', 'Vergleichen'],
      pitfalls: [
        'Magnetfeldlinien enden nicht am Südpol, sondern laufen IM Magneten von S nach N zurück.',
        'Der geografische Nordpol der Erde ist physikalisch ein magnetischer Südpol.',
      ],
      examTip: 'Zeichne beim Hufeisenmagneten im Spalt parallele, gleichmäßig beabstandete Feldlinien (homogenes Feld) und außen gekrümmte Streulinien.',
    },
    formulas: [
      {
        id: 'found-mag-dipole',
        name: 'Dipol-Abstandsgesetz (Magnetfeld)',
        latex: 'B = \\frac{k}{r^3}',
        variables: [
          { symbol: 'B', label: 'Flussdichte', unit: 'T' },
          { symbol: 'k', label: 'Dipolkonstante', unit: 'T·m³' },
          { symbol: 'r', label: 'Abstand', unit: 'm' },
        ],
        experimentId: 'found-magnet',
        domain: 'if1',
      },
    ],
    constantsUsed: ['mu0'],
    teachLesson: {
      phenomenonPrompt: 'Warum schwebt ein Magnet über einem gleichnamigen Pol — und wohin zeigen die Kompassnadeln exakt dazwischen?',
      missionTitle: 'Feldfreien Nullpunkt erzeugen',
      missionInstruction: 'Wähle die Konfiguration „Abstoßung (N ↔ N)“ und blende die Kompass-Matrix ein.',
      checkMission: (m) => m.isRepel === 1,
      missionProgressText: (m) => (m.isRepel === 1 ? 'Abstoßung mit Nullpunkt eingestellt.' : 'Wechsle auf „Abstoßung (N ↔ N)“.'),
      quizQuestion: 'Wie verlaufen magnetische Feldlinien IM Inneren eines Stabmagneten?',
      quizChoices: ['Vom Südpol zum Nordpol (geschlossen)', 'Vom Nordpol zum Südpol', 'Im Inneren gibt es kein Feld'],
      quizCorrectIndex: 0,
      quizExplanation: 'Magnetfeldlinien sind quellenfrei und immer in sich geschlossen: außen N → S, innen S → N.',
    },
  },

  {
    id: 'found-current',
    domain: 'if1',
    category: 'foundation',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Grundprinzipien',
    title: 'Wie Strom fließt: Potential, Drift & Kurzschluss-Sicherung',
    shortTitle: 'Stromfluss & Kurzschluss',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Elektronendrift ($- \\to +$) vs. technische Stromrichtung ($+ \\to -$)',
      'Reihen- und Parallelschaltung mit Potentialstufen',
      'Kurzschluss-Überstrom & Auslösen einer 10-A-Schmelzsicherung',
    ],
    presets: [
      { id: 'series', label: 'Reihenschaltung (Spannungsteiler)', description: 'Gleicher Strom, Spannung teilt sich auf', params: { topology: 'series', voltageV: 12, r1Ohm: 6, r2Ohm: 12, shortCircuit: false, showConventional: false } },
      { id: 'parallel', label: 'Parallelschaltung (Stromteiler)', description: 'Gleiche Spannung, Ströme addieren sich', params: { topology: 'parallel', voltageV: 12, r1Ohm: 6, r2Ohm: 12, shortCircuit: false, showConventional: false } },
      { id: 'short', label: 'Kurzschluss! (10-A-Sicherung)', description: 'Überbrückte Last → Überstrom löst Schmelzsicherung aus', params: { topology: 'series', voltageV: 12, r1Ohm: 6, r2Ohm: 12, shortCircuit: true, showConventional: false } },
    ],
    params: [
      {
        key: 'topology',
        label: 'Schaltungstyp',
        unit: '',
        kind: 'select',
        defaultValue: 'series',
        options: [
          { value: 'single', label: 'Einzelwiderstand' },
          { value: 'series', label: 'Reihenschaltung (R₁ + R₂)' },
          { value: 'parallel', label: 'Parallelschaltung (R₁ ∥ R₂)' },
        ],
      },
      { key: 'voltageV', label: 'Quellspannung $U_0$', unit: 'V', kind: 'range', min: 2, max: 24, step: 1, defaultValue: 12 },
      { key: 'r1Ohm', label: 'Widerstand $R_1$', unit: 'Ω', kind: 'range', min: 2, max: 50, step: 1, defaultValue: 6 },
      { key: 'r2Ohm', label: 'Widerstand $R_2$', unit: 'Ω', kind: 'range', min: 2, max: 50, step: 1, defaultValue: 12 },
      { key: 'shortCircuit', label: 'Kurzschluss-Brücke schließen', unit: '', kind: 'toggle', defaultValue: false },
      { key: 'showConventional', label: 'Technische Richtung (+ → −)', unit: '', kind: 'toggle', defaultValue: false },
    ],
    understand: {
      summary: 'Elektrischer Strom ist die gerichtete Bewegung freier Leitungselektronen vom Minus- zum Pluspol. An Widerständen fällt das elektrische Potential stufenweise ab; bei einem Kurzschluss wächst $I = U / R$ gefährlich an.',
      keyInsight: 'Strom wird in einem Verbraucher NICHT verbraucht — in einer Reihenschaltung fließt überall dieselbe Stromstärke $I$, nur die elektrische Energie (Potentialdifferenz $U$) wird umgesetzt.',
      causalChain: [
        { step: 'Potentialdifferenz', detail: 'Die Spannungsquelle hält zwischen Plus- und Minuspol eine feste Spannung $U_0$ aufrecht.' },
        { step: 'Ohmsches Gesetz', detail: 'Der Gesamtwiderstand $R_{\\text{ges}}$ begrenzt die Stromstärke $I = U_0 / R_{\\text{ges}}$.' },
        { step: 'Kurzschluss-Schutz', detail: 'Sinkt $R_{\\text{ges}} \\to 0$, steigt die Wärmeleistung $P = I^2 R_{\\text{Leitung}}$ quadratisch — die Schmelzsicherung schmilzt rechtzeitig durch.' },
      ],
    },
    derivation: [
      { title: 'Ohmsches Gesetz & Leistung', explanation: 'Spannung, Stromstärke und Widerstand bestimmen zugleich die umgesetzte Leistung.', latex: 'I = \\frac{U}{R}, \\quad P = U \\cdot I = I^2 \\cdot R' },
      { title: 'Reihen- vs. Parallelschaltung', explanation: 'In Reihe addieren sich die Widerstände; parallel addieren sich die Leitwerte $1/R$.', latex: 'R_{\\text{Reihe}} = R_1 + R_2, \\quad \\frac{1}{R_{\\text{Par}}} = \\frac{1}{R_1} + \\frac{1}{R_2}' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Erklären', 'Begründen'],
      pitfalls: [
        'Elektronen bewegen sich physikalisch von Minus nach Plus — die historische technische Stromrichtung läuft entgegengesetzt (+ → −).',
        'Bei einer Parallelschaltung ist der Ersatzwiderstand immer KLEINER als der kleinste Einzelwiderstand.',
      ],
      examTip: 'Prüfe bei jeder Schaltung zuerst Maschenregel ($\\sum U = 0$) und Knotenregel ($\\sum I_{\\text{zu}} = \\sum I_{\\text{ab}}$).',
    },
    formulas: [
      {
        id: 'found-ohm',
        name: 'Ohmsches Gesetz',
        latex: 'U = R \\cdot I',
        variables: [
          { symbol: 'U', label: 'Spannung', unit: 'V' },
          { symbol: 'R', label: 'Widerstand', unit: 'Ω' },
          { symbol: 'I', label: 'Stromstärke', unit: 'A' },
        ],
        experimentId: 'found-current',
        domain: 'if1',
      },
    ],
    constantsUsed: ['e'],
    teachLesson: {
      phenomenonPrompt: 'Warum fliegt zu Hause sofort die Sicherung raus, wenn eine nackte Leitung direkt Plus und Minus berührt?',
      missionTitle: 'Schmelzsicherung testen',
      missionInstruction: 'Schließe die Kurzschluss-Brücke bei $U_0 \\ge 12\\,\\text{V}$ und warte, bis die 10-A-Schmelzsicherung auslöst.',
      checkMission: (m) => m.fuseBlown === 1,
      missionProgressText: (m) => (m.fuseBlown === 1 ? 'Sicherung hat ausgelöst und geschützt!' : `Aktueller Strom: ${m.iTotalA.toFixed(1)} A · Temp: ${m.wireTempC.toFixed(0)} °C`),
      quizQuestion: 'Wie ändert sich der Gesamtstrom, wenn man einen zweiten Widerstand PARALLEL zum ersten schaltet?',
      quizChoices: ['Er steigt, weil ein zweiter Strompfad entsteht', 'Er sinkt, weil mehr Widerstände im Kreis sind', 'Er bleibt exakt gleich'],
      quizCorrectIndex: 0,
      quizExplanation: 'Jeder parallele Zweig bietet den Elektronen einen zusätzlichen Weg — der Ersatzwiderstand sinkt, der Gesamtstrom wächst.',
    },
  },

  {
    id: 'found-circuit-2d',
    domain: 'if1',
    category: 'foundation',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Grundprinzipien',
    title: '2D-DIN-Schaltplan & Messgeräte richtig anschließen',
    shortTitle: 'Schaltplan & Messgeräte',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Normgerechte DIN-Schaltzeichen (Quelle, Schalter, Lampe, Widerstand)',
      'Amperemeter in Reihe vs. gefährlicher Parallel-Kurzschluss',
      'Voltmeter parallel vs. blockierender Reihen-Anschluss',
    ],
    presets: [
      { id: 'lamp', label: 'Korrekte Messung (A Reihe, V parallel)', description: 'Standard-Messschaltung für U und I an einer Lampe', params: { preset: 'lamp', voltageV: 12, rLoadOhm: 20, rAuxOhm: 20, switchClosed: true } },
      { id: 'divider', label: 'Spannungsteiler', description: 'Zwei Widerstände teilen die Quellspannung auf', params: { preset: 'divider', voltageV: 12, rLoadOhm: 20, rAuxOhm: 40, switchClosed: true } },
      { id: 'amp-err', label: 'Fehler: Amperemeter parallel!', description: 'Niedriger Innenwiderstand erzeugt sofort Kurzschluss', params: { preset: 'ammeterWrong', voltageV: 12, rLoadOhm: 20, rAuxOhm: 20, switchClosed: true } },
      { id: 'volt-err', label: 'Fehler: Voltmeter in Reihe!', description: '10 MΩ Innenwiderstand sperrt den gesamten Strom', params: { preset: 'voltmeterWrong', voltageV: 12, rLoadOhm: 20, rAuxOhm: 20, switchClosed: true } },
    ],
    params: [
      {
        key: 'preset',
        label: 'Schaltplan-Aufbau',
        unit: '',
        kind: 'select',
        defaultValue: 'lamp',
        options: [
          { value: 'lamp', label: 'Korrekt: Lampe + A (Reihe) + V (Parallel)' },
          { value: 'divider', label: 'Spannungsteiler (R₁ + R₂)' },
          { value: 'ammeterWrong', label: 'Fehlanschluss: Amperemeter parallel!' },
          { value: 'voltmeterWrong', label: 'Fehlanschluss: Voltmeter in Reihe!' },
        ],
      },
      { key: 'voltageV', label: 'Betriebsspannung $U_0$', unit: 'V', kind: 'range', min: 2, max: 24, step: 1, defaultValue: 12 },
      { key: 'rLoadOhm', label: 'Lastwiderstand $R_{\\text{Last}}$', unit: 'Ω', kind: 'range', min: 5, max: 100, step: 5, defaultValue: 20 },
      { key: 'rAuxOhm', label: 'Vorwiderstand $R_{\\text{Vor}}$', unit: 'Ω', kind: 'range', min: 5, max: 100, step: 5, defaultValue: 20 },
      { key: 'switchClosed', label: 'Hauptschalter geschlossen', unit: '', kind: 'toggle', defaultValue: true },
    ],
    understand: {
      summary: 'Ein Amperemeter besitzt nahezu $0\\,\\Omega$ Innenwiderstand und muss immer IN REIHE geschaltet werden. Ein Voltmeter besitzt extrem hohen Innenwiderstand ($\\approx 10\\,\\text{M}\\Omega$) und gehört immer PARALLEL zum Bauteil.',
      keyInsight: 'Falsch angeschlossene Messgeräte verfälschen nicht nur das Ergebnis: Ein parallel geklemmtes Amperemeter verursacht einen Kurzschluss und zerstört die Gerätesicherung!',
      causalChain: [
        { step: 'Strommessung (A)', detail: 'Der gesamte zu messende Strom muss durch das Amperemeter fließen — deshalb $R_{\\text{i,A}} \\to 0$ und Reihenschaltung.' },
        { step: 'Spannungsmessung (V)', detail: 'Das Voltmeter greift die Potentialdifferenz an zwei Punkten ab, ohne selbst Strom abzuzweigen — deshalb $R_{\\text{i,V}} \\to \\infty$ und Parallelschaltung.' },
        { step: 'Fehlerdiagnose', detail: 'Vertauscht man die Anschlussarten, entsteht entweder ein Kurzschluss oder der Stromkreis wird hochohmig blockiert.' },
      ],
    },
    derivation: [
      { title: 'Spannungsteiler-Regel', explanation: 'An zwei seriellen Widerständen verhalten sich die Teilspannungen genau wie die Widerstandswerte.', latex: '\\frac{U_{\\text{Last}}}{U_0} = \\frac{R_{\\text{Last}}}{R_{\\text{Last}} + R_{\\text{Vor}}}' },
    ],
    abiFocus: {
      operators: ['Zeichnen', 'Beurteilen', 'Korrigieren'],
      pitfalls: [
        'Niemals das Amperemeter direkt über die Pole einer Spannungsquelle oder parallel zu einem Widerstand schalten.',
        'Im Schaltplan immer rechtwinklige Leitungen und eindeutige Knotenpunkte zeichnen.',
      ],
      examTip: 'Merksatz für jedes Schülerexperiment: „A wie Alle hintereinander (Reihe), V wie Verbunden daneben (Parallel)“.',
    },
    formulas: [
      {
        id: 'found-divider',
        name: 'Spannungsteiler',
        latex: 'U_{\\text{Last}} = U_0 \\cdot \\frac{R_{\\text{Last}}}{R_{\\text{Last}} + R_{\\text{Vor}}}',
        variables: [
          { symbol: 'U_{\\text{Last}}', label: 'Lastspannung', unit: 'V' },
          { symbol: 'U_0', label: 'Quellspannung', unit: 'V' },
          { symbol: 'R_{\\text{Last}}', label: 'Lastwiderstand', unit: 'Ω' },
          { symbol: 'R_{\\text{Vor}}', label: 'Vorwiderstand', unit: 'Ω' },
        ],
        experimentId: 'found-circuit-2d',
        domain: 'if1',
      },
    ],
    constantsUsed: [],
    teachLesson: {
      phenomenonPrompt: 'Im Praktikum bleibt die Lampe dunkel, obwohl das Voltmeter genau 12 V anzeigt — was wurde falsch verkabelt?',
      missionTitle: 'Fehlanschluss diagnostizieren & beheben',
      missionInstruction: 'Teste zuerst „Fehlanschluss: Amperemeter parallel!“, wechsle danach auf „Korrekt: Lampe + A + V“.',
      checkMission: (m) => m.isCorrect === 1 && m.iCircuitA > 0.1,
      missionProgressText: (m) => (m.isCorrect === 1 ? 'Schaltung korrekt verkabelt!' : 'Aktuell liegt ein Messgeräte-Fehlanschluss vor.'),
      quizQuestion: 'Warum bleibt eine Glühlampe dunkel, wenn man ein digitales Voltmeter in Reihe mit ihr schaltet?',
      quizChoices: ['Weil der Innenwiderstand des Voltmeters (~10 MΩ) den Strom fast auf null drosselt', 'Weil das Voltmeter die Spannung umdreht', 'Weil Voltmeter nur bei Wechselstrom arbeiten'],
      quizCorrectIndex: 0,
      quizExplanation: 'Durch $R_{\\text{i}} \\approx 10\\,\\text{M}\\Omega$ fließt nur noch etwa $1\\,\\mu\\text{A}$ — die Lampe leuchtet nicht, aber am Voltmeter fällt fast die gesamte Quellspannung ab.',
    },
  },

  // ==========================================================================
  // 07 THERMODYNAMIK & KLIMAPHYSIK
  // ==========================================================================
  {
    id: 'th-ideal-gas',
    domain: 'thermo',
    category: 'experiment',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Kinetische Gastheorie',
    title: 'Ideales Gas: Zustandsgleichung & Maxwell-Boltzmann',
    shortTitle: 'Ideales Gas & Kolben',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Kolbenzylinder mit elastischen Teilchenstößen ($p \\cdot V = n \\cdot R \\cdot T$)',
      'Maxwell-Boltzmann-Geschwindigkeitsverteilung $f(v)$ für Stickstoff ($\\text{N}_2$)',
      'Zusammenhang zwischen Temperatur $T$ und mittlerer Teilchengeschwindigkeit $v_{\\text{rms}}$',
    ],
    presets: [
      { id: 'room', label: 'Raumtemperatur (300 K)', description: 'Standardbedingungen für 1 mol Stickstoff', params: { tempK: 300, volFrac: 0.65, molN: 1.0 } },
      { id: 'compress', label: 'Kompression (kleines V)', description: 'Volumen halbiert → Druck steigt sprunghaft (Boyle-Mariotte)', params: { tempK: 300, volFrac: 0.25, molN: 1.0 } },
      { id: 'hot', label: 'Heißes Gas (800 K)', description: 'Hohes $v_{\\text{rms}}$ und breite Maxwell-Verteilung', params: { tempK: 800, volFrac: 0.65, molN: 1.5 } },
    ],
    params: [
      { key: 'tempK', label: 'Temperatur $T$', unit: 'K', kind: 'range', min: 120, max: 900, step: 10, defaultValue: 300 },
      { key: 'volFrac', label: 'Kolbenvolumen $V_{\\text{rel}}$', unit: '', kind: 'range', min: 0.25, max: 1.0, step: 0.05, defaultValue: 0.65 },
      { key: 'molN', label: 'Stoffmenge $n$', unit: 'mol', kind: 'range', min: 0.2, max: 3.0, step: 0.1, defaultValue: 1.0 },
    ],
    understand: {
      summary: 'Gasdruck entsteht makroskopisch durch unzählige elastische Impulsüberträge der Gasmoleküle auf die Behälterwand. Die absolute Temperatur $T$ (in Kelvin) ist direkt proportional zur mittleren kinetischen Energie der Teilchen.',
      keyInsight: 'Verdoppelt man die Kelvin-Temperatur bei konstantem Volumen, verdoppelt sich der Druck — die mittlere Teilchengeschwindigkeit $v_{\\text{rms}}$ wächst aber nur um den Faktor $\\sqrt{2}$!',
      causalChain: [
        { step: 'Temperatur = Energie', detail: 'Jeder Freiheitsgrad trägt im Mittel $\\frac{1}{2} k_{\\text{B}} T$ bei; für Translation gilt $\\bar{E}_{\\text{kin}} = \\frac{3}{2} k_{\\text{B}} T$.' },
        { step: 'Wandstöße = Druck', detail: 'Kleinere Volumina $V$ oder höhere Geschwindigkeiten führen zu häufigeren und härteren Stößen pro Fläche.' },
        { step: 'Zustandsgleichung', detail: 'Alles zusammen kondensiert exakt zur allgemeinen Gasgleichung $p \\cdot V = n \\cdot R \\cdot T$.' },
      ],
    },
    derivation: [
      { title: 'Allgemeine Gasgleichung', explanation: 'Verknüpft die makroskopischen Zustandsgrößen Druck, Volumen, Stoffmenge und Kelvin-Temperatur.', latex: 'p \\cdot V = n \\cdot R \\cdot T' },
      { title: 'Quadratischer Mittelwert der Geschwindigkeit', explanation: 'Aus $\\frac{1}{2} m v_{\\text{rms}}^2 = \\frac{3}{2} k_{\\text{B}} T$ folgt direkt die thermische Geschwindigkeit.', latex: 'v_{\\text{rms}} = \\sqrt{\\frac{3 R T}{M}}' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Erklären', 'Deuten'],
      pitfalls: [
        'In $p V = n R T$ darf NIEMALS mit Grad Celsius gerechnet werden — immer $T = \\vartheta + 273{,}15\\,\\text{K}$!',
        'Alle Teilchen haben NICHT dieselbe Geschwindigkeit, sondern folgen der schiefen Maxwell-Boltzmann-Verteilung.',
      ],
      examTip: 'Achte auf SI-Einheiten: $1\\,\\text{L} = 10^{-3}\\,\\text{m}^3$ und $1\\,\\text{bar} = 10^5\\,\\text{Pa}$.',
    },
    formulas: [
      {
        id: 'th-gas-law',
        name: 'Ideale Gasgleichung',
        latex: 'p \\cdot V = n \\cdot R \\cdot T',
        variables: [
          { symbol: 'p', label: 'Druck', unit: 'Pa' },
          { symbol: 'V', label: 'Volumen', unit: 'm³' },
          { symbol: 'n', label: 'Stoffmenge', unit: 'mol' },
          { symbol: 'R', label: 'Gaskonstante', unit: 'J/(mol·K)' },
          { symbol: 'T', label: 'Temperatur', unit: 'K' },
        ],
        experimentId: 'th-ideal-gas',
        domain: 'thermo',
      },
    ],
    constantsUsed: ['kB'],
    teachLesson: {
      phenomenonPrompt: 'Warum platzt ein prall aufgepumpter Fahrradreifen in der prallen Sommersonne, obwohl keine zusätzliche Luft hineinkam?',
      missionTitle: 'Hochdruck über 350 kPa erreichen',
      missionInstruction: 'Komprimiere das Gas ($V_{\\text{rel}}$ klein) oder erhitze es über $600\\,\\text{K}$, bis $p > 350\\,\\text{kPa}$ erreicht wird.',
      checkMission: (m) => m.pKpa > 350,
      missionProgressText: (m) => `Aktueller Druck: ${m.pKpa.toFixed(0)} kPa (Ziel: > 350 kPa)`,
      quizQuestion: 'Wie ändert sich der Gasdruck, wenn man das Volumen bei konstanter Temperatur halbiert?',
      quizChoices: ['Er verdoppelt sich (p ~ 1/V)', 'Er halbiert sich', 'Er vervierfacht sich'],
      quizCorrectIndex: 0,
      quizExplanation: 'Nach dem Gesetz von Boyle-Mariotte ($p \\cdot V = \\text{const.}$) bedeutet halbes Volumen doppelte Stoßrate und doppelten Druck.',
    },
  },

  {
    id: 'th-car-brake',
    domain: 'thermo',
    category: 'application',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Thermische Energie & Reibung',
    title: 'Autobremse: Erwärmung, Brems-Fading & E-Auto-Rekuperation',
    shortTitle: 'Autobremse & Fading',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Umwandlung kinetischer Energie $\\frac{1}{2} m v^2$ in Bremsscheiben-Wärme $c m \\Delta T$',
      'Thermisches Brems-Fading ab $550\\,^\\circ\\text{C}$ (ausgasende Beläge → längerer Bremsweg)',
      'Vergleich mit elektrischer Rekuperation im E-Auto',
    ],
    presets: [
      { id: 'autobahn', label: 'Autobahn-Vollbremsung (180 km/h)', description: 'Hohe kinetische Energie erhitzt die Eisenscheiben stark', params: { v0Kmh: 180, massKg: 1800, discMassKg: 18, initTempC: 45, regenMode: false } },
      { id: 'fading', label: 'Passabfahrt (Fading > 550 °C!)', description: 'Vorgeheizte Bremse gerät in thermisches Fading', params: { v0Kmh: 220, massKg: 2300, discMassKg: 14, initTempC: 360, regenMode: false } },
      { id: 'ev-regen', label: 'E-Auto mit Rekuperation', description: 'Generator speist Energie in den Akku und schont die Scheibe', params: { v0Kmh: 180, massKg: 1800, discMassKg: 18, initTempC: 45, regenMode: true } },
    ],
    params: [
      { key: 'v0Kmh', label: 'Starttempo $v_0$', unit: 'km/h', kind: 'range', min: 50, max: 260, step: 10, defaultValue: 180 },
      { key: 'massKg', label: 'Fahrzeugmasse $m$', unit: 'kg', kind: 'range', min: 900, max: 2800, step: 100, defaultValue: 1800 },
      { key: 'discMassKg', label: 'Bremsscheiben-Masse $m_{\\text{Fe}}$', unit: 'kg', kind: 'range', min: 10, max: 32, step: 2, defaultValue: 18 },
      { key: 'initTempC', label: 'Starttemperatur $T_0$', unit: '°C', kind: 'range', min: 25, max: 420, step: 15, defaultValue: 45 },
      { key: 'regenMode', label: 'E-Auto Rekuperation aktiv', unit: '', kind: 'toggle', defaultValue: false },
    ],
    understand: {
      summary: 'Bei einer Vollbremsung wandeln die Bremsscheiben die gesamte kinetische Energie $E_{\\text{kin}} = \\frac{1}{2} m v_0^2$ innerhalb weniger Sekunden in Wärme $Q = c \\cdot m_{\\text{Scheibe}} \\cdot \\Delta T$ um.',
      keyInsight: 'Weil $E_{\\text{kin}}$ quadratisch mit der Geschwindigkeit wächst, erhitzt eine Bremsung aus $200\\,\\text{km/h}$ die Bremsscheiben viermal stärker als aus $100\\,\\text{km/h}$ — ab ca. $550\\,^\\circ\\text{C}$ setzt gefährliches Fading ein!',
      causalChain: [
        { step: 'Quadratische Energie', detail: 'Ein $1{,}8\\,\\text{t}$-PKW bei $180\\,\\text{km/h}$ trägt $2{,}25\\,\\text{MJ}$ Bewegungsenergie.' },
        { step: 'Erwärmung & Fading', detail: 'Grauguss-Scheiben ($c \\approx 460\\,\\text{J/(kg·K)}$) heizen sich um hunderte Kelvin auf; über $550\\,^\\circ\\text{C}$ gasen Beläge aus und der Reibwert bricht ein.' },
        { step: 'Rekuperation', detail: 'Im Elektroauto arbeitet der Motor als Generator und speichert einen großen Teil der Bremsenergie direkt im Akku zurück.' },
      ],
    },
    derivation: [
      { title: 'Temperaturanstieg der Bremsscheibe', explanation: 'Energieerhaltung zwischen kinetischer Fahrzeugenergie und thermischer Energie der Scheiben.', latex: '\\frac{1}{2} m v_0^2 = c_{\\text{Fe}} \\cdot m_{\\text{Scheibe}} \\cdot \\Delta T \\;\\Rightarrow\\; \\Delta T = \\frac{m v_0^2}{2 c_{\\text{Fe}} m_{\\text{Scheibe}}}' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Vergleichen', 'Bewerten'],
      pitfalls: [
        'Geschwindigkeit unbedingt vor dem Quadrieren von $\\text{km/h}$ in $\\text{m/s}$ umrechnen ($\\div 3{,}6$)!',
        'Bei der Scheibenerwärmung steht die Masse der BREMSEN im Nenner, nicht die des gesamten Autos.',
      ],
      examTip: 'Nutze den Reiter „Ableitung“, um $s(t) \\to v(t) \\to |a(t)|$ synchron während des Fadings zu vergleichen.',
    },
    formulas: [
      {
        id: 'th-brake-heat',
        name: 'Thermische Energie & Wärmekapazität',
        latex: 'Q = c \\cdot m \\cdot \\Delta T',
        variables: [
          { symbol: 'Q', label: 'Wärmeenergie', unit: 'J' },
          { symbol: 'c', label: 'Spez. Wärmekapazität', unit: 'J/(kg·K)' },
          { symbol: 'm', label: 'Masse', unit: 'kg' },
          { symbol: '\\Delta T', label: 'Temperaturänderung', unit: 'K' },
        ],
        experimentId: 'th-car-brake',
        domain: 'thermo',
      },
    ],
    constantsUsed: [],
    teachLesson: {
      phenomenonPrompt: 'Warum glühen Bremsscheiben im Motorsport orange — und warum warnen Schilder vor steilen Passabfahrten vor dauerhaftem Bremsen?',
      missionTitle: 'Fading provozieren und per Rekuperation verhindern',
      missionInstruction: 'Löse eine Vollbremsung aus $220\\,\\text{km/h}$ mit vorgeheizter Scheibe aus, sodass Fading ($T > 550\\,^\\circ\\text{C}$) auftritt.',
      checkMission: (m) => m.fadingFrac > 0.05,
      missionProgressText: (m) => (m.fadingFrac > 0.05 ? `Fading erreicht (${m.discTempC.toFixed(0)} °C)!` : `Scheibe: ${m.discTempC.toFixed(0)} °C (Fading ab 550 °C)`),
      quizQuestion: 'Wie verändert sich die entstehende Bremswärme, wenn die Geschwindigkeit von 50 km/h auf 150 km/h verdreifacht wird?',
      quizChoices: ['Sie verneunfacht sich (Faktor 3² = 9)', 'Sie verdreifacht sich', 'Sie verdoppelt sich'],
      quizCorrectIndex: 0,
      quizExplanation: 'Da $E_{\\text{kin}} = \\frac{1}{2} m v^2$ quadratisch mit $v$ wächst, entsteht bei dreifachem Tempo die 9-fache Wärmemenge.',
    },
  },

  {
    id: 'th-heat-pump',
    domain: 'thermo',
    category: 'application',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Hauptsätze & Wirkungsgrad',
    title: 'Wärmepumpe & Carnot-Kreisprozess (Leistungszahl COP)',
    shortTitle: 'Wärmepumpe & Carnot',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Carnot-Limit $\\varepsilon_{\\text{C}} = T_{\\text{warm}} / (T_{\\text{warm}} - T_{\\text{kalt}})$',
      'Energiefluss: Umweltwärme + Strom = Heizleistung',
      'Warum Fußbodenheizung ($35\\,^\\circ\\text{C}$) deutlich effizienter ist als alte Heizkörper ($65\\,^\\circ\\text{C}$)',
    ],
    presets: [
      { id: 'floor', label: 'Fußbodenheizung (2 °C → 35 °C)', description: 'Kleiner Temperaturhub → hoher COP ≈ 4,7', params: { tColdC: 2, tHotC: 35, wElKw: 2.0, qualityFrac: 0.5 } },
      { id: 'radiator', label: 'Altbau-Heizkörper (−8 °C → 65 °C)', description: 'Großer Temperaturhub drückt COP deutlich herunter', params: { tColdC: -8, tHotC: 65, wElKw: 2.0, qualityFrac: 0.5 } },
      { id: 'ground', label: 'Erdwärme-Sonde (10 °C → 35 °C)', description: 'Stabile Quelle im Erdreich → COP > 6', params: { tColdC: 10, tHotC: 35, wElKw: 1.8, qualityFrac: 0.55 } },
    ],
    params: [
      { key: 'tColdC', label: 'Außentemperatur $\\vartheta_{\\text{kalt}}$', unit: '°C', kind: 'range', min: -20, max: 25, step: 1, defaultValue: 2 },
      { key: 'tHotC', label: 'Vorlauftemperatur $\\vartheta_{\\text{warm}}$', unit: '°C', kind: 'range', min: 25, max: 75, step: 1, defaultValue: 40 },
      { key: 'wElKw', label: 'Elektrische Leistung $P_{\\text{el}}$', unit: 'kW', kind: 'range', min: 0.5, max: 6.0, step: 0.2, defaultValue: 2.0 },
      { key: 'qualityFrac', label: 'Gütegrad $g$ (real / Carnot)', unit: '', kind: 'range', min: 0.3, max: 0.7, step: 0.05, defaultValue: 0.5 },
    ],
    understand: {
      summary: 'Eine Wärmepumpe erzeugt keine Energie aus dem Nichts, sondern pumpt mit elektrischer Antriebsarbeit $W_{\\text{el}}$ vorhandene Umweltwärme $Q_{\\text{zu}}$ auf ein höheres Temperaturniveau: $Q_{\\text{ab}} = Q_{\\text{zu}} + W_{\\text{el}}$.',
      keyInsight: 'Deshalb liegt die Leistungszahl $\\text{COP} = Q_{\\text{ab}} / W_{\\text{el}}$ typischerweise bei $3$ bis $5$ — je kleiner die Temperaturdifferenz $T_{\\text{warm}} - T_{\\text{kalt}}$, desto höher die Effizienz!',
      causalChain: [
        { step: 'Verdampfen (kalt)', detail: 'Flüssiges Kältemittel nimmt bei niedrigem Druck Umweltwärme $Q_{\\text{zu}}$ auf und verdampft.' },
        { step: 'Verdichten (Strom)', detail: 'Der Kompressor verdichtet das Gas unter Aufwand von $W_{\\text{el}}$, wodurch dessen Temperatur stark ansteigt.' },
        { step: 'Kondensieren (warm)', detail: 'Im Heizkreis gibt das Kältemittel die gesamte Summe $Q_{\\text{ab}} = Q_{\\text{zu}} + W_{\\text{el}}$ ab.' },
      ],
    },
    derivation: [
      { title: 'Carnot-Leistungszahl der Wärmepumpe', explanation: 'Aus dem 2. Hauptsatz der Thermodynamik (Entropiebilanz) folgt die absolute physikalische Obergrenze.', latex: '\\varepsilon_{\\text{Carnot}} = \\frac{T_{\\text{warm}}}{T_{\\text{warm}} - T_{\\text{kalt}}}' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Erklären', 'Beurteilen'],
      pitfalls: [
        'Im Zähler von $\\varepsilon_{\\text{Carnot}}$ steht die ABSOLUTE Temperatur $T_{\\text{warm}}$ in Kelvin, niemals in °C!',
        'Ein COP von 4 bedeutet NICHT 400 % Wirkungsgrad im Sinne eines Perpetuum Mobile, sondern 1 Teil Strom + 3 Teile Umweltwärme.',
      ],
      examTip: 'Erkläre stets beide Hauptsätze zusammen: 1. Hauptsatz liefert die Energiebilanz, 2. Hauptsatz das Carnot-Limit.',
    },
    formulas: [
      {
        id: 'th-carnot-cop',
        name: 'Carnot-Leistungszahl (Wärmepumpe)',
        latex: '\\varepsilon_{\\text{C}} = \\frac{T_{\\text{warm}}}{T_{\\text{warm}} - T_{\\text{kalt}}}',
        variables: [
          { symbol: '\\varepsilon_{\\text{C}}', label: 'Carnot-COP', unit: '' },
          { symbol: 'T_{\\text{warm}}', label: 'Vorlauftemperatur', unit: 'K' },
          { symbol: 'T_{\\text{kalt}}', label: 'Quellentemperatur', unit: 'K' },
        ],
        experimentId: 'th-heat-pump',
        domain: 'thermo',
      },
    ],
    constantsUsed: [],
    teachLesson: {
      phenomenonPrompt: 'Wie kann eine Wärmepumpe aus 1 kWh Strom ganze 4 kWh Wärme gewinnen, ohne den Energieerhaltungssatz zu brechen?',
      missionTitle: 'Effizienten Betrieb (COP ≥ 4,5) einstellen',
      missionInstruction: 'Senke die Vorlauftemperatur $\\vartheta_{\\text{warm}}$ (z. B. Fußbodenheizung $35\\,^\\circ\\text{C}$) und wähle eine milde Quelle, bis $\\text{COP} \\ge 4{,}5$.',
      checkMission: (m) => m.copReal >= 4.5,
      missionProgressText: (m) => `Aktueller realer COP: ${m.copReal.toFixed(2).replace('.', ',')} (Ziel: ≥ 4,50)`,
      quizQuestion: 'Warum verbraucht eine Wärmepumpe bei −15 °C Außentemperatur mehr Strom als bei +5 °C?',
      quizChoices: ['Weil der größere Temperaturhub ΔT die Leistungszahl COP senkt', 'Weil Strom im Winter schlechter fließt', 'Weil das Carnot-Limit nur über 0 °C gilt'],
      quizCorrectIndex: 0,
      quizExplanation: 'Im Nenner steht $T_{\\text{warm}} - T_{\\text{kalt}}$: je größer der Hub $\\Delta T$, desto mehr Verdichterarbeit ist je Kilowattstunde Wärme nötig.',
    },
  },

  {
    id: 'th-greenhouse',
    domain: 'thermo',
    category: 'experiment',
    grade: 'EF',
    abiturRelevant: false,
    topicGroup: 'Klimaphysik & Strahlung',
    title: 'Treibhauseffekt & Strahlungsbilanz der Erde',
    shortTitle: 'Treibhauseffekt & Klima',
    badges: ['EF-Basis', 'Experiment'],
    experimentsList: [
      'Strahlungsgleichgewicht nach Stefan-Boltzmann ($T_0 \\approx -18\\,^\\circ\\text{C}$ ohne Atmosphäre)',
      'Eis-Albedo-Rückkopplung & Solarkonstante $S_0 = 1361\\,\\text{W/m}^2$',
      'Logarithmischer $\\text{CO}_2$-Strahlungsantrieb $\\Delta F = 5{,}35 \\cdot \\ln(C / C_0)$',
    ],
    presets: [
      { id: 'preind', label: 'Vorindustriell (280 ppm)', description: 'Historisches Gleichgewicht (~14,5 °C)', params: { co2Ppm: 280, albedo: 0.30, solarWm2: 1361 } },
      { id: 'today', label: 'Heute (425 ppm CO₂)', description: 'Messbarer Strahlungsantrieb ΔF ≈ +2,2 W/m²', params: { co2Ppm: 425, albedo: 0.30, solarWm2: 1361 } },
      { id: 'doubled', label: 'Verdopplung (560 ppm)', description: 'Klimasensitivität ≈ +3,0 °C', params: { co2Ppm: 560, albedo: 0.28, solarWm2: 1361 } },
      { id: 'snowball', label: 'Schneeball-Erde (Albedo 0,60)', description: 'Hohe Eis-Reflexion kühlt den Planeten drastisch ab', params: { co2Ppm: 280, albedo: 0.60, solarWm2: 1361 } },
    ],
    params: [
      { key: 'co2Ppm', label: '$\\text{CO}_2$-Konzentration', unit: 'ppm', kind: 'range', min: 180, max: 1000, step: 5, defaultValue: 425 },
      { key: 'albedo', label: 'Planetare Albedo $\\alpha$', unit: '', kind: 'range', min: 0.10, max: 0.65, step: 0.02, defaultValue: 0.30 },
      { key: 'solarWm2', label: 'Solarkonstante $S_0$', unit: 'W/m²', kind: 'range', min: 1200, max: 1500, step: 5, defaultValue: 1361 },
    ],
    understand: {
      summary: 'Die Atmosphäre lässt kurzwelliges Sonnenlicht weitgehend bis zum Erdboden durch, absorbiert aber langwellige Infrarot-Wärmestrahlung der Erde und strahlt sie teilweise als atmosphärische Gegenstrahlung zurück.',
      keyInsight: 'Ohne den natürlichen Treibhauseffekt läge die globale Mitteltemperatur bei eisigen $-18\\,^\\circ\\text{C}$ statt $+15\\,^\\circ\\text{C}$. Zusätzliches $\\text{CO}_2$ verstärkt diesen Effekt messbar nach dem Myhre-Gesetz.',
      causalChain: [
        { step: 'Einstrahlung & Albedo', detail: 'Im globalen Mittel absorbiert die Erde $P_{\\text{abs}} = \\frac{(1 - \\alpha) S_0}{4} \\approx 238\\,\\text{W/m}^2$.' },
        { step: 'Stefan-Boltzmann', detail: 'Ohne Atmosphäre würde sich der Erdboden auf $T_0 = (P_{\\text{abs}} / \\sigma)^{1/4} \\approx 255\\,\\text{K}$ ($-18\\,^\\circ\\text{C}$) einpendeln.' },
        { step: 'IR-Gegenstrahlung', detail: 'Treibhausgase ($\\text{H}_2\\text{O}, \\text{CO}_2, \\text{CH}_4$) heben die Abstrahlhöhe an und erwärmen die bodennahe Luftschicht.' },
      ],
    },
    derivation: [
      { title: 'Strahlungsgleichgewicht ohne Atmosphäre', explanation: 'Die Erde empfängt Sonnenstrahlung auf ihrer Querschnittsfläche $\\pi R^2$, strahlt aber über die gesamte Kugeloberfläche $4\\pi R^2$ ab.', latex: '(1 - \\alpha) \\cdot S_0 \\cdot \\pi R^2 = 4\\pi R^2 \\cdot \\sigma T_0^4 \\;\\Rightarrow\\; T_0 = \\sqrt[4]{\\frac{(1 - \\alpha) S_0}{4\\sigma}}' },
      { title: 'CO₂-Strahlungsantrieb (Myhre)', explanation: 'Wegen der teilweisen Sättigung im Bandenzentrum wächst der Strahlungsantrieb logarithmisch mit der Konzentration.', latex: '\\Delta F = 5{,}35\\,\\frac{\\text{W}}{\\text{m}^2} \\cdot \\ln\\!\\left(\\frac{C}{280\\,\\text{ppm}}\\right)' },
    ],
    abiFocus: {
      operators: ['Herleiten', 'Berechnen', 'Erklären'],
      pitfalls: [
        'Den Geometriefaktor $1/4$ ($\\pi R^2 / 4\\pi R^2$) bei der globalen Mittelung niemals vergessen!',
        'Die Atmosphäre reflektiert Infrarotstrahlung nicht wie ein Spiegel, sondern absorbiert und emittiert sie isotrop in alle Richtungen.',
      ],
      examTip: 'Erkläre den Eis-Albedo-Effekt als positive Rückkopplung: schmelzendes Eis senkt $\\alpha$ → mehr absorbierte Strahlung → weitere Erwärmung.',
    },
    formulas: [
      {
        id: 'th-stefan-boltzmann',
        name: 'Strahlungsgleichgewicht (Stefan-Boltzmann)',
        latex: 'T_0 = \\sqrt[4]{\\frac{(1 - \\alpha) \\cdot S_0}{4 \\cdot \\sigma}}',
        variables: [
          { symbol: 'T_0', label: 'Strahlungstemperatur', unit: 'K' },
          { symbol: '\\alpha', label: 'Albedo', unit: '' },
          { symbol: 'S_0', label: 'Solarkonstante', unit: 'W/m²' },
          { symbol: '\\sigma', label: 'Stefan-Boltzmann-Konst.', unit: 'W/(m²·K⁴)' },
        ],
        experimentId: 'th-greenhouse',
        domain: 'thermo',
      },
    ],
    constantsUsed: ['c'],
    teachLesson: {
      phenomenonPrompt: 'Warum ist es auf der Erde im Durchschnitt angenehme +15 °C warm, obwohl unsere Strahlungsrechnung ohne Atmosphäre −18 °C ergibt?',
      missionTitle: 'CO₂-Verdopplung & Eis-Albedo prüfen',
      missionInstruction: 'Stelle $560\\,\\text{ppm}$ $\\text{CO}_2$ ein und beobachte den Temperaturanstieg gegenüber dem vorindustriellen Wert ($280\\,\\text{ppm}$).',
      checkMission: (m) => m.co2Ppm >= 550,
      missionProgressText: (m) => `CO₂ = ${m.co2Ppm} ppm · T = ${m.tSurfC.toFixed(1).replace('.', ',')} °C (ΔF = +${m.forcingWm2.toFixed(1).replace('.', ',')} W/m²)`,
      quizQuestion: 'Woher stammt der Faktor 1/4 in der Strahlungsbilanz der Erde?',
      quizChoices: ['Verhältnis von bestrahlter Kreisscheibe (πR²) zu abstrahlender Kugeloberfläche (4πR²)', 'Weil die Sonne nur 6 Stunden am Tag scheint', 'Weil 75 % der Erde aus Wasser bestehen'],
      quizCorrectIndex: 0,
      quizExplanation: 'Das Sonnenlicht trifft die Erde auf der Projektionsfläche $\\pi R^2$, während die Erde über ihre gesamte Oberfläche $4\\pi R^2$ Wärme ins All abstrahlt.',
    },
  },

  // ==========================================================================
  // 08 ASTROPHYSIK & RAUMFAHRT
  // ==========================================================================
  {
    id: 'ast-rocket',
    domain: 'astro',
    category: 'experiment',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Raumfahrt & Impulserhaltung',
    title: 'Raketenstart: Ziolkowski-Gleichung, Stufentrennung & Max-Q',
    shortTitle: 'Raketenstart & Ziolkowski',
    badges: ['LK-Exklusiv', 'Herleitung Pflicht', 'Experiment'],
    experimentsList: [
      'Rückstoßprinzip & Ziolkowski-Raketengleichung $\\Delta v = v_{\\text{Aus}} \\ln(m_0 / m)$',
      'Zweistufiger Start mit Abwurf der leeren Erststufe & Max-Q-Staudruck',
      '4-Kanal-Ableitungskaskade: Höhe $h(t) \\to v(t) \\to a(t) \\to m(t)$',
    ],
    presets: [
      { id: 'falcon', label: 'Zweistufiger Orbital-Start', description: 'TWR ≈ 1,52 · Stufentrennung & hoher Δv-Gewinn', params: { m0T: 500, fuelFrac: 0.84, vExhaustMs: 3100, burnRateTps: 2.4, twoStage: true } },
      { id: 'lh2', label: 'Wasserstoff-Triebwerk (LH2/LOX)', description: 'Hohe Ausströmgeschwindigkeit 4300 m/s', params: { m0T: 420, fuelFrac: 0.86, vExhaustMs: 4300, burnRateTps: 1.6, twoStage: true } },
      { id: 'no-liftoff', label: 'Zu wenig Schub (TWR < 1!)', description: 'Validierung zeigt, warum die Rakete auf der Rampe bleibt', params: { m0T: 800, fuelFrac: 0.80, vExhaustMs: 2400, burnRateTps: 2.0, twoStage: true } },
    ],
    params: [
      { key: 'm0T', label: 'Startmasse $m_0$', unit: 't', kind: 'range', min: 150, max: 2500, step: 50, defaultValue: 500 },
      { key: 'fuelFrac', label: 'Treibstoffanteil $m_{\\text{T}}/m_0$', unit: '', kind: 'range', min: 0.60, max: 0.93, step: 0.01, defaultValue: 0.84 },
      { key: 'vExhaustMs', label: 'Ausströmtempo $v_{\\text{Aus}}$', unit: 'm/s', kind: 'range', min: 2000, max: 4500, step: 100, defaultValue: 3100 },
      { key: 'burnRateTps', label: 'Massenfluss $\\dot{m}$', unit: 't/s', kind: 'range', min: 0.8, max: 8.0, step: 0.2, defaultValue: 2.4 },
      { key: 'twoStage', label: 'Zweistufige Rakete (Stufenabwurf)', unit: '', kind: 'toggle', defaultValue: true },
    ],
    understand: {
      summary: 'Eine Rakete stößt sich nicht von der Luft ab, sondern beschleunigt allein durch Impulserhaltung: Ausgestoßene Gasmassen $\\text{d}m$ verleihen der schrumpfenden Restmasse $m(t)$ einen immer größeren Geschwindigkeitszuwachs.',
      keyInsight: 'Weil $m(t)$ während des Fluges dramatisch abnimmt, steigt die Beschleunigung $a(t) = (F_{\\text{Schub}} - F_{\\text{W}})/m(t) - g$ bei konstantem Schub extrem steil an! Im Reiter „Ableitung“ sieht man $h(t) \\to v(t) \\to a(t) \\to m(t)$ exakt untereinander.',
      causalChain: [
        { step: 'Schubbedingung (TWR > 1)', detail: 'Nur wenn $F_{\\text{Schub}} = \\dot{m} \\cdot v_{\\text{Aus}} > m_0 \\cdot g$ gilt, hebt die Rakete überhaupt ab.' },
        { step: 'Max-Q in der Atmosphäre', detail: 'Wenn Tempo $v$ steigt, während Luftdichte $\\rho(h)$ exponentiell fällt, durchläuft der Staudruck $q = \\frac{1}{2}\\rho v^2$ ein klares Maximum.' },
        { step: 'Stufentrennung', detail: 'Durch Abwerfen der leeren Erststufen-Tanks steigt das Massenverhältnis $m_0/m_{\\text{leer}}$ und damit $\\Delta v$ gewaltig.' },
      ],
    },
    derivation: [
      { title: 'Impulsbilanz im Schwerelosen', explanation: 'Die Impulsänderung der Rakete entspricht dem Impuls des ausgestoßenen Gases.', latex: 'm \\cdot \\mathrm{d}v = -v_{\\text{Aus}} \\cdot \\mathrm{d}m' },
      { title: 'Ziolkowski-Raketengleichung', explanation: 'Integration von Startmasse $m_0$ bis Endmasse $m_{\\text{leer}}$ ergibt den charakteristischen Logarithmus.', latex: '\\Delta v = v_{\\text{Aus}} \\cdot \\ln\\!\\left(\\frac{m_0}{m_{\\text{leer}}}\\right)' },
    ],
    abiFocus: {
      operators: ['Herleiten', 'Berechnen', 'Interpretieren'],
      pitfalls: [
        'Eine Rakete funktioniert im Vakuum SOGAR BESSER als in Luft, da kein Luftwiderstand und kein Gegendruck an der Düse bremsen.',
        'Wegen des Logarithmus wächst der Treibstoffbedarf für höheres $\\Delta v$ exponentiell — deshalb braucht man Mehrstufenraketen!',
      ],
      examTip: 'Wechsle oben im Graphen auf „Ableitung“, um die 4-Kanal-Kaskade $h(t), v(t), a(t), m(t)$ synchron zu analysieren.',
    },
    formulas: [
      {
        id: 'ast-tsiolkovsky',
        name: 'Ziolkowski-Raketengleichung',
        latex: '\\Delta v = v_{\\text{Aus}} \\cdot \\ln\\!\\left(\\frac{m_0}{m_{\\text{leer}}}\\right)',
        variables: [
          { symbol: '\\Delta v', label: 'Geschwindigkeitsgewinn', unit: 'm/s' },
          { symbol: 'v_{\\text{Aus}}', label: 'Ausströmtempo', unit: 'm/s' },
          { symbol: 'm_0', label: 'Startmasse', unit: 'kg' },
          { symbol: 'm_{\\text{leer}}', label: 'Leermasse', unit: 'kg' },
        ],
        experimentId: 'ast-rocket',
        domain: 'astro',
      },
    ],
    constantsUsed: ['g', 'G'],
    teachLesson: {
      phenomenonPrompt: 'Warum bestehen Weltraumraketen zu über 85 % aus Treibstoff und werfen unterwegs ganze leere Raketenteile ab?',
      missionTitle: 'Über 100 km Höhe (Kármán-Linie) erreichen',
      missionInstruction: 'Starte die zweistufige Rakete mit ausreichendem Schub ($\\text{TWR} > 1$) und beobachte die Stufentrennung bis über $100\\,\\text{km}$ Höhe.',
      checkMission: (m) => m.altKm >= 100,
      missionProgressText: (m) => `Aktuelle Höhe: ${m.altKm.toFixed(1).replace('.', ',')} km (Ziel: ≥ 100 km)`,
      quizQuestion: 'Warum nimmt die Beschleunigung einer Rakete kurz vor Brennschluss stark zu, obwohl der Triebwerksschub konstant bleibt?',
      quizChoices: ['Weil die Rakete durch den verbrauchten Treibstoff viel leichter geworden ist (a = F/m)', 'Weil die Luft oben dicker wird', 'Weil die Gravitation schlagartig null wird'],
      quizCorrectIndex: 0,
      quizExplanation: 'Nach Newton II ($a = F/m$) wächst die Beschleunigung umgekehrt proportional zur sinkenden Gesamtmasse $m(t)$.',
    },
  },

  {
    id: 'ast-hrd',
    domain: 'astro',
    category: 'experiment',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Sternphysik & Strahlung',
    title: 'Hertzsprung-Russell-Diagramm & Sternentwicklung',
    shortTitle: 'Hertzsprung-Russell-Diagramm',
    badges: ['Experiment'],
    experimentsList: [
      'Spektralklassen O – B – A – F – G – K – M (links heiß, rechts kühl!)',
      'Stefan-Boltzmann-Strahlungsgesetz $L = 4\\pi R^2 \\sigma T^4$',
      'Hauptreihe, Rote Riesen und Weiße Zwerge im Vergleich zur Sonne',
    ],
    presets: [
      { id: 'sun', label: 'Unsere Sonne (1 M_☉ · G2V)', description: 'Referenzstern auf der Hauptreihe (5778 K)', params: { setupMode: 'main', massSolar: 1.0 } },
      { id: 'blue-giant', label: 'Blauer Riese (10 M_☉ · B-Stern)', description: 'Extrem leuchtstark, aber nach wenigen Mio. Jahren ausgebrannt', params: { setupMode: 'main', massSolar: 10.0 } },
      { id: 'red-giant', label: 'Roter Riese (Aldebaran-Phase)', description: 'Kühle Oberfläche (3650 K), aber gigantischer Radius', params: { setupMode: 'giant', massSolar: 1.4 } },
      { id: 'white-dwarf', label: 'Weißer Zwerg (Sirius B)', description: 'Heiß (~14 500 K), aber erdgroß → geringe Leuchtkraft', params: { setupMode: 'dwarf', massSolar: 1.0 } },
    ],
    params: [
      {
        key: 'setupMode',
        label: 'Entwicklungsphase',
        unit: '',
        kind: 'select',
        defaultValue: 'main',
        options: [
          { value: 'main', label: 'Hauptreihe (H-Brennen)' },
          { value: 'giant', label: 'Roter Riese (He-Brennen)' },
          { value: 'dwarf', label: 'Weißer Zwerg (Endstadium)' },
        ],
      },
      { key: 'massSolar', label: 'Sternmasse $M$', unit: 'M_☉', kind: 'range', min: 0.2, max: 12.0, step: 0.2, defaultValue: 1.0 },
    ],
    understand: {
      summary: 'Das Hertzsprung-Russell-Diagramm (HRD) trägt die Leuchtkraft $L$ eines Sterns gegen seine Oberflächentemperatur $T$ (von links heiß nach rechts kühl!) doppelt-logarithmisch auf.',
      keyInsight: 'Über $L = 4\\pi R^2 \\sigma T^4$ legt jeder Punkt im HRD eindeutig den Sternradius $R$ fest: Kühle, aber extrem helle Sterne rechts oben müssen riesig sein (Rote Riesen); heiße, lichtschwache links unten sind winzig (Weiße Zwerge).',
      causalChain: [
        { step: 'Farbe = Temperatur', detail: 'Nach dem Wienschen Verschiebungsgesetz leuchten heiße Sterne blauweiß (O/B), kühle orange-rot (K/M).' },
        { step: 'Masse-Leuchtkraft', detail: 'Auf der Hauptreihe gilt $L \\propto M^{3{,}5}$ — massereiche Sterne verbrauchen ihren Wasserstoff tausendmal schneller.' },
        { step: 'Entwicklungspfad', detail: 'Ist der Kern-Wasserstoff erschöpft, bläht sich der Stern zum Roten Riesen auf und endet als Weißer Zwerg.' },
      ],
    },
    derivation: [
      { title: 'Stefan-Boltzmann-Gesetz für Sterne', explanation: 'Die gesamte abgestrahlte Leistung eines schwarzen Strahlers vom Radius $R$ wächst mit der vierten Potenz der Temperatur.', latex: 'L = 4\\pi R^2 \\cdot \\sigma \\cdot T^4' },
      { title: 'Lebensdauer auf der Hauptreihe', explanation: 'Brennstoffvorrat proportional zu $M$, Verbrauch proportional zu $L \\propto M^{3{,}5}$.', latex: '\\tau \\propto \\frac{M}{L} \\propto M^{-2{,}5}' },
    ],
    abiFocus: {
      operators: ['Auswerten', 'Berechnen', 'Zuordnen'],
      pitfalls: [
        'Die Temperaturachse im HRD läuft klassisch RÜCKWÄRTS: heiße O-Sterne stehen links, kühle M-Sterne rechts!',
        'Merksatz für die Spektralklassen: „Oh Be A Fine Girl/Guy, Kiss Me“ (O B A F G K M).',
      ],
      examTip: 'Schreibe Verhältnisse zur Sonne auf ($L / L_\\odot = (R/R_\\odot)^2 (T/T_\\odot)^4$), dann kürzen sich $4\\pi$ und $\\sigma$ sofort heraus!',
    },
    formulas: [
      {
        id: 'ast-hrd-sb',
        name: 'Stefan-Boltzmann-Leuchtkraft',
        latex: 'L = 4\\pi R^2 \\cdot \\sigma \\cdot T^4',
        variables: [
          { symbol: 'L', label: 'Leuchtkraft', unit: 'W' },
          { symbol: 'R', label: 'Sternradius', unit: 'm' },
          { symbol: '\\sigma', label: 'Stefan-Boltzmann-Konst.', unit: 'W/(m²·K⁴)' },
          { symbol: 'T', label: 'Oberflächentemperatur', unit: 'K' },
        ],
        experimentId: 'ast-hrd',
        domain: 'astro',
      },
    ],
    constantsUsed: ['c', 'h'],
    teachLesson: {
      phenomenonPrompt: 'Wie können Astronomen die Größe eines fernen Sterns berechnen, obwohl er selbst im größten Teleskop nur ein winziger Lichtpunkt bleibt?',
      missionTitle: 'Einen Roten Riesen im HRD erzeugen',
      missionInstruction: 'Wechsle in die Phase „Roter Riese“ und prüfe, wie der Radius $R$ trotz niedriger Temperatur $T \\approx 3650\\,\\text{K}$ auf über $30\\,R_\\odot$ anwächst.',
      checkMission: (m) => m.radiusSolar > 20,
      missionProgressText: (m) => `Aktueller Radius: ${m.radiusSolar.toFixed(1)} R_☉ (Ziel: > 20 R_☉)`,
      quizQuestion: 'Wo im Hertzsprung-Russell-Diagramm liegen Weiße Zwerge?',
      quizChoices: ['Links unten (heiß, aber winzige Oberfläche → geringe Leuchtkraft)', 'Rechts oben (kühl, aber riesig)', 'Rechts unten (kühl und klein)'],
      quizCorrectIndex: 0,
      quizExplanation: 'Weiße Zwerge sind extrem heiß (links), aber nur etwa erdgroß ($R \\approx 0{,}01\\,R_\\odot$), daher liegt ihre Gesamtleuchtkraft weit unten.',
    },
  },

  {
    id: 'ast-redshift',
    domain: 'astro',
    category: 'experiment',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Kosmologie & Expansion',
    title: 'Kosmologische Rotverschiebung & Hubble-Lemaître-Gesetz',
    shortTitle: 'Rotverschiebung & Hubble',
    badges: ['Experiment'],
    experimentsList: [
      'Verschiebung der Wasserstoff-Balmer-Linien ($\\text{H}_\\alpha = 656{,}3\\,\\text{nm}$) im Galaxienspektrum',
      'Hubble-Lemaître-Gesetz $v = H_0 \\cdot d$ & Abschätzung des Weltalters $t_{\\text{H}} = 1/H_0$',
    ],
    presets: [
      { id: 'virgo', label: 'Virgo-Haufen (18 Mpc)', description: 'Nahe Galaxiengruppe, geringe Rotverschiebung', params: { distMpc: 20, h0: 70 } },
      { id: 'coma', label: 'Coma-Haufen (100 Mpc)', description: 'Deutliche Verschiebung der H_α-Linie ins Tiefrote', params: { distMpc: 100, h0: 70 } },
      { id: 'deep', label: 'Ferne Galaxie (500 Mpc)', description: 'H_α wandert bereits ins nahe Infrarot (> 730 nm)', params: { distMpc: 500, h0: 70 } },
    ],
    params: [
      { key: 'distMpc', label: 'Entfernung $d$', unit: 'Mpc', kind: 'range', min: 10, max: 600, step: 10, defaultValue: 180 },
      { key: 'h0', label: 'Hubble-Konstante $H_0$', unit: 'km/(s·Mpc)', kind: 'range', min: 55, max: 85, step: 1, defaultValue: 70 },
    ],
    understand: {
      summary: 'Je weiter eine Galaxie entfernt ist, desto stärker sind ihre charakteristischen Spektrallinien zu längeren (roteren) Wellenlängen verschoben. Ursache ist nicht eine Bewegung durch den Raum, sondern die Dehnung des Raumes selbst.',
      keyInsight: 'Der Kehrwert der Hubble-Konstante $t_{\\text{H}} = 1/H_0 \\approx 13{,}9\\,\\text{Mrd. Jahre}$ liefert direkt eine erstaunlich genaue Abschätzung für das Alter unseres Universums!',
      causalChain: [
        { step: 'Fingerabdruck-Spektrum', detail: 'Wasserstoff emittiert und absorbiert im gesamten Universum dieselben Ruhewellenlängen ($\\text{H}_\\alpha = 656{,}3\\,\\text{nm}$).' },
        { step: 'Raumexpansion', detail: 'Während das Licht Millionen Jahre unterwegs ist, dehnt die Expansion des Raumes die Wellenlänge auf $\\lambda_{\\text{obs}} = (1 + z)\\lambda_0$.' },
        { step: 'Hubble-Gesetz', detail: 'Die scheinbare Fluchtgeschwindigkeit wächst linear mit der Distanz: $v = H_0 \\cdot d$.' },
      ],
    },
    derivation: [
      { title: 'Rotverschiebung & Hubble-Gesetz', explanation: 'Aus der relativen Wellenlängenänderung $z$ folgt bei kleinen Geschwindigkeiten $v \\approx z \\cdot c = H_0 \\cdot d$.', latex: 'z = \\frac{\\lambda_{\\text{obs}} - \\lambda_0}{\\lambda_0}, \\quad v = H_0 \\cdot d' },
      { title: 'Hubble-Zeit (Weltalter)', explanation: 'Bei konstanter Expansion ergibt $t_{\\text{H}} = d / v = 1 / H_0$ die Zeit seit dem Urknall.', latex: 't_{\\text{H}} = \\frac{1}{H_0} \\approx 13{,}9\\,\\text{Mrd. Jahre}' },
    ],
    abiFocus: {
      operators: ['Auswerten', 'Berechnen', 'Erläutern'],
      pitfalls: [
        'Umrechnung für $1/H_0$: $1\\,\\text{Mpc} = 3{,}086 \\cdot 10^{19}\\,\\text{km}$ — erst dann kürzen sich die Kilometer sauber heraus!',
        'Kosmologische Rotverschiebung zeigt an, dass ALLE Galaxien voneinander wegdriften (Rosinenkuchen-Modell), nicht dass wir im Zentrum stehen.',
      ],
      examTip: 'Nutze die Messreihe + Linearisierung im rechten Tab, um $H_0$ als Steigung einer $v(d)$-Ausgleichsgeraden zu bestimmen.',
    },
    formulas: [
      {
        id: 'ast-hubble',
        name: 'Hubble-Lemaître-Gesetz',
        latex: 'v = H_0 \\cdot d',
        variables: [
          { symbol: 'v', label: 'Fluchtgeschwindigkeit', unit: 'km/s' },
          { symbol: 'H_0', label: 'Hubble-Konstante', unit: 'km/(s·Mpc)' },
          { symbol: 'd', label: 'Entfernung', unit: 'Mpc' },
        ],
        experimentId: 'ast-redshift',
        domain: 'astro',
      },
    ],
    constantsUsed: ['c'],
    teachLesson: {
      phenomenonPrompt: 'Woher wissen wir, dass das Universum vor knapp 13,8 Milliarden Jahren entstanden ist — allein aus dem Licht ferner Galaxien?',
      missionTitle: 'Rotverschiebung z > 0,10 messen',
      missionInstruction: 'Erhöhe die Galaxienentfernung $d$, bis die Rotverschiebung $z > 0{,}10$ überschreitet und $\\text{H}_\\alpha$ über $720\\,\\text{nm}$ liegt.',
      checkMission: (m) => m.zRedshift > 0.1,
      missionProgressText: (m) => `Aktuell z = ${m.zRedshift.toFixed(3).replace('.', ',')} (Ziel: > 0,100)`,
      quizQuestion: 'Welche Einheit hat der Kehrwert 1 / H₀ der Hubble-Konstante nach Umrechnung von Mpc in km?',
      quizChoices: ['Eine Zeit (Sekunden bzw. Milliarden Jahre)', 'Eine Geschwindigkeit (m/s)', 'Eine Länge (Lichtjahre)'],
      quizCorrectIndex: 0,
      quizExplanation: '$[H_0] = \\frac{\\text{km}}{\\text{s} \\cdot \\text{km}} = \\text{s}^{-1}$, daher hat $1/H_0$ die Dimension einer Zeit (Hubble-Alter).',
    },
  },

  {
    id: 'ast-blackhole',
    domain: 'astro',
    category: 'experiment',
    grade: 'Q1',
    abiturRelevant: false,
    topicGroup: 'Allgemeine Relativität & Gravitation',
    title: 'Schwarzschildradius & Gravitationslinse',
    shortTitle: 'Schwarzes Loch & Linse',
    badges: ['Experiment'],
    experimentsList: [
      'Ereignishorizont $r_{\\text{S}} = 2 G M / c^2$ & Photonensphäre ($1{,}5\\,r_{\\text{S}}$)',
      'Lichtablenkung am Schwarzen Loch & Einfanggrenze ($b_{\\text{krit}} = \\frac{3\\sqrt{3}}{2} r_{\\text{S}} \\approx 2{,}60\\,r_{\\text{S}}$)',
    ],
    presets: [
      { id: 'lens', label: 'Gravitationslinse (b = 4,0 r_S)', description: 'Starke Lichtkrümmung vorbei am Horizont', params: { massSolar: 10, impactRs: 4.0 } },
      { id: 'grazing', label: 'Streifschuss Photonensphäre (2,7 r_S)', description: 'Licht wird extrem stark umgebogen', params: { massSolar: 10, impactRs: 2.7 } },
      { id: 'capture', label: 'Einfang im Ereignishorizont!', description: 'Stoßparameter unter 2,60 r_S → kein Entkommen', params: { massSolar: 10, impactRs: 2.2 } },
    ],
    params: [
      { key: 'massSolar', label: 'Masse $M$ (Schwarzes Loch)', unit: 'M_☉', kind: 'range', min: 1, max: 100, step: 1, defaultValue: 10 },
      { key: 'impactRs', label: 'Stoßparameter $b / r_{\\text{S}}$', unit: 'r_S', kind: 'range', min: 1.6, max: 10.0, step: 0.1, defaultValue: 3.4 },
    ],
    understand: {
      summary: 'Masse krümmt die Raumzeit. Unterschreitet eine Masse $M$ ihren Schwarzschildradius $r_{\\text{S}} = \\frac{2 G M}{c^2}$, übersteigt die Fluchtgeschwindigkeit selbst $c$ — es entsteht ein Ereignishorizont.',
      keyInsight: 'Selbst Photonen ohne Ruhemasse folgen den gekrümmten Bahnen (Geodäten) der Raumzeit! Kommt ein Lichtstrahl näher als $b_{\\text{krit}} = \\frac{3\\sqrt{3}}{2} r_{\\text{S}} \\approx 2{,}60\\,r_{\\text{S}}$, wird er unumkehrbar eingefangen.',
      causalChain: [
        { step: 'Fluchtgeschwindigkeit = c', detail: 'Setzt man $v_{\\text{Flucht}} = \\sqrt{2GM/r} = c$, ergibt sich exakt $r_{\\text{S}} = 2GM/c^2 \\approx 2{,}95\\,\\text{km} \\cdot (M/M_\\odot)$.' },
        { step: 'Photonensphäre', detail: 'Bei $r = 1{,}5\\,r_{\\text{S}}$ könnten Photonen theoretisch auf einer instabilen Kreisbahn umlaufen.' },
        { step: 'Gravitationslinse', detail: 'Licht entfernter Galaxien wird um $\\Delta\\alpha \\approx 2 r_{\\text{S}} / b$ abgelenkt und zu Bögen oder Einstein-Ringen verzerrt.' },
      ],
    },
    derivation: [
      { title: 'Schwarzschildradius', explanation: 'Aus der allgemeinen Relativitätstheorie (zufällig identisch mit der klassischen Fluchtgeschwindigkeits-Bedingung $v = c$).', latex: 'r_{\\text{S}} = \\frac{2 \\cdot G \\cdot M}{c^2}' },
      { title: 'Einsteins Lichtablenkung (schwaches Feld)', explanation: 'Die ART sagt exakt den doppelten Ablenkwinkel gegenüber einer rein Newtonschen Abschätzung voraus.', latex: '\\Delta\\alpha = \\frac{4 G M}{c^2 b} = \\frac{2 r_{\\text{S}}}{b}' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Erklären', 'Vergleichen'],
      pitfalls: [
        'Ein Schwarzes Loch ist kein „kosmischer Staubsauger“ — würde man unsere Sonne durch ein $1\\,M_\\odot$-Schwarzes Loch ($r_{\\text{S}} \\approx 3\\,\\text{km}$) ersetzen, bliebe die Erdbahn völlig unverändert!',
        'Die Einfanggrenze für Licht aus dem Unendlichen liegt bei $b \\approx 2{,}60\\,r_{\\text{S}}$, also deutlich größer als $1\\,r_{\\text{S}}$.',
      ],
      examTip: 'Merke die Faustregel: $r_{\\text{S}} \\approx 3\\,\\text{km}$ pro Sonnenmasse (für die Erde nur knapp $9\\,\\text{mm}$!).',
    },
    formulas: [
      {
        id: 'ast-schwarzschild',
        name: 'Schwarzschildradius',
        latex: 'r_{\\text{S}} = \\frac{2 \\cdot G \\cdot M}{c^2}',
        variables: [
          { symbol: 'r_{\\text{S}}', label: 'Schwarzschildradius', unit: 'm' },
          { symbol: 'G', label: 'Gravitationskonstante', unit: 'N·m²/kg²' },
          { symbol: 'M', label: 'Masse', unit: 'kg' },
          { symbol: 'c', label: 'Lichtgeschwindigkeit', unit: 'm/s' },
        ],
        experimentId: 'ast-blackhole',
        domain: 'astro',
      },
    ],
    constantsUsed: ['G', 'c'],
    teachLesson: {
      phenomenonPrompt: 'Warum können Astronomen Schwarze Löcher überhaupt sichtbar machen (EHT-Bild von M87*), obwohl aus ihrem Inneren kein Licht entkommt?',
      missionTitle: 'Die Einfanggrenze von Photonen finden',
      missionInstruction: 'Verringere den Stoßparameter $b / r_{\\text{S}}$ schrittweise, bis das Photon bei $b \\le 2{,}60\\,r_{\\text{S}}$ eingefangen wird.',
      checkMission: (m) => m.captured === 1,
      missionProgressText: (m) => (m.captured === 1 ? 'Photon eingefangen (b ≤ 2,60 r_S)!' : `Aktuelle Ablenkung: ${m.deflectDeg.toFixed(1)}°`),
      quizQuestion: 'Wie groß ist ungefähr der Schwarzschildradius unserer Sonne ($1\\,M_\\odot$)?',
      quizChoices: ['Etwa 3 km', 'Etwa 700 000 km', 'Etwa 9 mm'],
      quizCorrectIndex: 0,
      quizExplanation: '$r_{\\text{S}} = 2 G M_\\odot / c^2 \\approx 2{,}95\\,\\text{km}$ (9 mm wäre der Schwarzschildradius der Erde).',
    },
  },

  // ==========================================================================
  // 09 AERODYNAMIK & FLUGPHYSIK (BERUF / PRAXIS · LUFT- & RAUMFAHRT)
  // ==========================================================================
  {
    id: 'aero-airfoil',
    domain: 'aero',
    category: 'career',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: 'Beruf / Praxis · Luft- & Raumfahrt',
    title: 'Tragfläche im 2D-Windkanal: Auftrieb, Polare & Stall',
    shortTitle: 'Tragfläche & Stall',
    badges: ['Experiment'],
    experimentsList: [
      'Umströmtes NACA-Profil mit dynamischen Stromlinien & Druckverteilung',
      'Auftrieb $F_{\\text{A}} = \\frac{1}{2}\\rho v^2 A c_{\\text{A}}(\\alpha)$ & Gleitzahl $F_{\\text{A}}/F_{\\text{W}}$',
      'Kritischer Anstellwinkel ($\\alpha_{\\text{krit}} \\approx 15\\text{–}17^\\circ$) und Strömungsabriss (Stall)',
    ],
    presets: [
      { id: 'cruise', label: 'Optimaler Gleitflug (α = 5°)', description: 'Hohe Gleitzahl, saubere laminare Umströmung', params: { alphaDeg: 5, vMs: 75, camber: 0.04 } },
      { id: 'approach', label: 'Landeanflug (α = 11°)', description: 'Hoher Auftriebsbeiwert bei geringerem Tempo', params: { alphaDeg: 11, vMs: 65, camber: 0.05 } },
      { id: 'stall', label: 'Strömungsabriss / Stall (α = 20°!)', description: 'Grenzschicht löst ab → Auftrieb bricht ein, Wirbelschleppe!', params: { alphaDeg: 20, vMs: 65, camber: 0.04 } },
    ],
    params: [
      { key: 'alphaDeg', label: 'Anstellwinkel $\\alpha$', unit: '°', kind: 'range', min: -6, max: 24, step: 0.5, defaultValue: 6 },
      { key: 'vMs', label: 'Anströmtempo $v$', unit: 'm/s', kind: 'range', min: 25, max: 120, step: 5, defaultValue: 70 },
      { key: 'camber', label: 'Profilwölbung $f/c$', unit: '', kind: 'range', min: 0, max: 0.06, step: 0.01, defaultValue: 0.04 },
    ],
    understand: {
      summary: 'Eine Tragfläche lenkt anströmende Luft nach unten ab (Impulsprinzip / Newton III) und erzeugt über der Oberseite Unterdruck (Bernoulli + Zirkulation). Bis zum kritischen Winkel $\\alpha_{\\text{krit}}$ wächst der Auftrieb nahezu linear mit $\\alpha$.',
      keyInsight: 'Überschreitet der Pilot den kritischen Anstellwinkel ($\\approx 15\\text{–}17^\\circ$), reißt die Strömung auf der Flügeloberseite ab (Stall): Der Auftrieb bricht plötzlich zusammen, während der Widerstand explodiert!',
      causalChain: [
        { step: 'Anstellwinkel & Wölbung', detail: 'Luft strömt über die gekrümmte Oberseite schneller und wird hinter der Hinterkante abwärts gelenkt.' },
        { step: 'Auftriebsformel', detail: '$F_{\\text{A}} = \\frac{1}{2} \\rho v^2 A c_{\\text{A}}(\\alpha)$ wächst quadratisch mit dem Tempo $v$ — bei Starttempo ($70\\,\\text{m/s}$) trägt ein A320-Flügel über $750\\,\\text{kN}$.' },
        { step: 'Strömungsabriss (Stall)', detail: 'Zu steiles Anstellen überfordert die Grenzschicht — turbulente Wirbel zerstören den Unterdruck.' },
      ],
    },
    derivation: [
      { title: 'Aerodynamischer Auftrieb & Widerstand', explanation: 'Beide Kräfte skalieren mit dem dynamischen Staudruck $q = \\frac{1}{2}\\rho v^2$ und der Flügelfläche $A$.', latex: 'F_{\\text{A}} = \\frac{1}{2} \\rho v^2 A c_{\\text{A}}(\\alpha), \\quad F_{\\text{W}} = \\frac{1}{2} \\rho v^2 A c_{\\text{W}}(\\alpha)' },
    ],
    abiFocus: {
      operators: ['Analysieren', 'Begründen', 'Auswerten'],
      pitfalls: [
        'Ein Stall hängt vom ANSTELLWINKEL $\\alpha$ ab, nicht allein von geringer Geschwindigkeit (auch bei hohem Tempo kann ein steiles Manöver zum Stall führen!).',
        'Die populäre „Gleiche-Laufzeit-Erklärung“ am Flügel ist physikalisch falsch — entscheidend sind Impulsumlenkung nach unten und Druckgradient.',
      ],
      examTip: 'Erkläre im Berufskontext Luftfahrt stets das Zusammenspiel von $F_{\\text{A}}$ (senkrecht zur Anströmung) und $F_{\\text{W}}$ (parallel zur Anströmung).',
    },
    formulas: [
      {
        id: 'aero-lift',
        name: 'Dynamischer Auftrieb',
        latex: 'F_{\\text{A}} = \\frac{1}{2} \\cdot \\rho \\cdot v^2 \\cdot A \\cdot c_{\\text{A}}',
        variables: [
          { symbol: 'F_{\\text{A}}', label: 'Auftriebskraft', unit: 'N' },
          { symbol: '\\rho', label: 'Luftdichte', unit: 'kg/m³' },
          { symbol: 'v', label: 'Geschwindigkeit', unit: 'm/s' },
          { symbol: 'A', label: 'Flügelfläche', unit: 'm²' },
          { symbol: 'c_{\\text{A}}', label: 'Auftriebsbeiwert', unit: '' },
        ],
        experimentId: 'aero-airfoil',
        domain: 'aero',
      },
    ],
    constantsUsed: [],
    teachLesson: {
      phenomenonPrompt: 'Warum kippen Piloten bei einer Stall-Warnung die Flugzeugnase SOFORT nach unten, statt sie nach oben zu ziehen?',
      missionTitle: 'Strömungsabriss im Windkanal auslösen',
      missionInstruction: 'Erhöhe den Anstellwinkel $\\alpha$ über $\\alpha_{\\text{krit}} \\approx 17^\\circ$, bis der Stall-Alarm auslöst und sich die Wirbelschleppe bildet.',
      checkMission: (m) => m.stalled === 1,
      missionProgressText: (m) => (m.stalled === 1 ? 'Strömungsabriss (Stall) aktiv!' : `Laminar · c_A = ${m.cL.toFixed(2).replace('.', ',')}`),
      quizQuestion: 'Wie rettet man ein Flugzeug physikalisch aus einem Strömungsabriss (Stall)?',
      quizChoices: ['Nase nach unten drücken (Anstellwinkel α verkleinern) und Schub geben', 'Steuerknüppel voll nach hinten ziehen', 'Triebwerke abschalten'],
      quizCorrectIndex: 0,
      quizExplanation: 'Nur das Verkleinern des Anstellwinkels unter $\\alpha_{\\text{krit}}$ legt die Strömung wieder sauber an die Flügeloberseite an.',
    },
  },

  {
    id: 'aero-rto-brake',
    domain: 'aero',
    category: 'career',
    grade: 'Q2',
    abiturRelevant: false,
    topicGroup: 'Beruf / Praxis · Luft- & Raumfahrt',
    title: 'Flugzeug-Startabbruch (RTO bei V₁) & Karbon-Bremse',
    shortTitle: 'Flugzeug-Startabbruch (RTO)',
    badges: ['Experiment'],
    experimentsList: [
      'Rejected Takeoff (RTO) bei Entscheidungsgeschwindigkeit $V_1$ (A320 / A350)',
      'Einfluss von Störklappen (Spoilern), Schubumkehr & Bahnzustand (trocken / nass / Eis)',
      'Glühende Karbon-Bremsen ($> 1000\\,^\\circ\\text{C}$) & Runway-Overrun-Grenze',
    ],
    presets: [
      { id: 'a320-dry', label: 'A320 Trocken (sicherer Stopp)', description: 'Maximale Autobremsung + Spoiler + Reverser', params: { aircraft: 'a320', surface: 'dry', v1Kts: 144, runwayM: 2400, reverserOn: true, spoilersOn: true } },
      { id: 'a320-ice', label: 'A320 Vereiste Bahn (Overrun!)', description: 'Niedriger Reibwert μ = 0,11 → Bahn reicht nicht!', params: { aircraft: 'a320', surface: 'ice', v1Kts: 144, runwayM: 2400, reverserOn: true, spoilersOn: true } },
      { id: 'a350-max', label: 'A350 Max-Energy RTO (255 t!)', description: 'Karbon-Bremsen glühen auf über 1000 °C hoch', params: { aircraft: 'a350', surface: 'dry', v1Kts: 158, runwayM: 3200, reverserOn: true, spoilersOn: true } },
    ],
    params: [
      {
        key: 'aircraft',
        label: 'Flugzeugtyp',
        unit: '',
        kind: 'select',
        defaultValue: 'a320',
        options: [
          { value: 'a320', label: 'Airbus A320 (75 t)' },
          { value: 'a350', label: 'Airbus A350 (255 t)' },
        ],
      },
      {
        key: 'surface',
        label: 'Pisten-Zustand',
        unit: '',
        kind: 'select',
        defaultValue: 'dry',
        options: [
          { value: 'dry', label: 'Trocken (μ = 0,52)' },
          { value: 'wet', label: 'Nass (μ = 0,28)' },
          { value: 'ice', label: 'Vereist (μ = 0,11)' },
        ],
      },
      { key: 'v1Kts', label: 'Abbruch-Tempo $V_1$', unit: 'kt', kind: 'range', min: 110, max: 170, step: 2, defaultValue: 144 },
      { key: 'runwayM', label: 'Startbahnlänge $L_{\\text{Bahn}}$', unit: 'm', kind: 'range', min: 1800, max: 3600, step: 100, defaultValue: 2400 },
      { key: 'spoilersOn', label: 'Ground-Spoiler (Auftrieb vernichten)', unit: '', kind: 'toggle', defaultValue: true },
      { key: 'reverserOn', label: 'Schubumkehr (Thrust Reverser)', unit: '', kind: 'toggle', defaultValue: true },
    ],
    understand: {
      summary: 'Bis zur Entscheidungsgeschwindigkeit $V_1$ kann ein Verkehrsflugzeug bei Triebwerksausfall sicher auf der Restbahn abgebremst werden. Ground-Spoiler vernichten den Flügelauftrieb, damit das volle Gewicht als Normalkraft $F_{\\text{N}}$ auf die Räder drückt.',
      keyInsight: 'Ohne Spoiler trägt die Tragfläche bei $145\\,\\text{kt}$ noch über $60\\,\\%$ des Gewichts — die Reifen hätten kaum Haftung! Bei einem Max-Energy-RTO erhitzen sich die Karbon-Bremsen durch $E_{\\text{kin}} = \\frac{1}{2} m v^2$ auf über $1000\\,^\\circ\\text{C}$.',
      causalChain: [
        { step: 'Auftrieb vernichten', detail: 'Sofort ausgefahrene Spoiler zerstören den Auftrieb, sodass $F_{\\text{N}} = m g - F_{\\text{A}}$ maximal wird.' },
        { step: 'Reibkraft & Schubumkehr', detail: '$F_{\\text{Bremse}} = \\mu \\cdot F_{\\text{N}}$ plus Schubumkehr und Luftwiderstand verzögern das Flugzeug.' },
        { step: 'Karbon-Wärmespeicher', detail: 'Die Bremsscheiben aus Kohlenstoff-Verbundwerkstoff ($c \\approx 1150\\,\\text{J/(kg·K)}$) nehmen hunderte Megajoule Energie auf, ohne wie Stahl zu schmelzen.' },
      ],
    },
    derivation: [
      { title: 'Bremsverzögerung mit Auftriebsentlastung', explanation: 'Erst wenn der Auftrieb durch Spoiler klein wird, liefert die Reifenhaftreibung volle Bremskraft.', latex: 'a_{\\text{Brems}} = \\frac{\\mu (m g - F_{\\text{A}}) + F_{\\text{Rev}} + F_{\\text{W}}}{m}' },
    ],
    abiFocus: {
      operators: ['Berechnen', 'Begründen', 'Bewerten'],
      pitfalls: [
        'In der Luftfahrt wird $V_1$ in Knoten angegeben: $1\\,\\text{kt} = 0{,}5144\\,\\text{m/s} = 1{,}852\\,\\text{km/h}$.',
        'Bei der Zulassung (EASA/FAA) muss ein Flugzeug den Startabbruch bei $V_1$ sogar OHNE Schubumkehr und mit komplett abgefahrenen Bremsen bestehen!',
      ],
      examTip: 'Schalte die Spoiler testhalber aus und beobachte im Ableitungs-Reiter, wie dramatisch die Verzögerung $|a(t)|$ bei hohem Tempo einbricht.',
    },
    formulas: [
      {
        id: 'aero-rto-friction',
        name: 'Reibungs-Bremskraft unter Auftrieb',
        latex: 'F_{\\text{Bremse}} = \\mu \\cdot (m \\cdot g - F_{\\text{A}})',
        variables: [
          { symbol: 'F_{\\text{Bremse}}', label: 'Bremskraft', unit: 'N' },
          { symbol: '\\mu', label: 'Reibungszahl', unit: '' },
          { symbol: 'm', label: 'Flugzeugmasse', unit: 'kg' },
          { symbol: 'F_{\\text{A}}', label: 'Restauftrieb', unit: 'N' },
        ],
        experimentId: 'aero-rto-brake',
        domain: 'aero',
      },
    ],
    constantsUsed: ['g'],
    teachLesson: {
      phenomenonPrompt: 'Warum rufen Piloten ab der Geschwindigkeit „V1“ niemals mehr „Stopp“ — selbst wenn genau in dieser Sekunde ein Triebwerk ausfällt?',
      missionTitle: 'Den Einfluss von Spoilern & Eis testen',
      missionInstruction: 'Löse einen Startabbruch auf vereister Bahn aus und beobachte, ob ein Runway Overrun entsteht.',
      checkMission: (m) => m.overrun === 1 || (m.stopped === 1 && m.brakeTempC > 400),
      missionProgressText: (m) => (m.overrun === 1 ? 'Runway Overrun nachgewiesen!' : `Restbahn: ${m.remM.toFixed(0)} m · Bremse: ${m.brakeTempC.toFixed(0)} °C`),
      quizQuestion: 'Was ist die wichtigste physikalische Aufgabe der ausklappenden Ground-Spoiler beim Bremsen auf der Landebahn?',
      quizChoices: ['Den Tragflächen-Auftrieb vernichten, um die Normalkraft F_N auf die Bremsräder zu maximieren', 'Das Flugzeug wie ein Fallschirm nach hinten ziehen', 'Die Triebwerke kühlen'],
      quizCorrectIndex: 0,
      quizExplanation: 'Die Bremskraft $F_{\\text{R}} = \\mu \\cdot F_{\\text{N}}$ braucht maximales Gewicht auf dem Fahrwerk — Spoiler drücken das Flugzeug fest auf den Asphalt.',
    },
  },
];
