import { EXPERIMENT_BY_ID } from './catalog';
import type { DomainId } from './catalogTypes';
import { getConnectorsForExperiment } from './connectors';
import type { ParamValues } from '../simulations/types';

const DOMAIN_CHRONOLOGY: Record<DomainId, number> = {
  ef: 0,
  rel: 1,
  if1: 2,
  if2: 3,
  if3: 4,
  if4: 5,
  thermo: 6,
  astro: 7,
  aero: 8,
};

export interface DidacticWhyStep {
  title: string;
  whatHappens: string;
  whyItHappens: string;
  cameraPresetId?: string;
  paramsPatch?: ParamValues;
}

export interface DidacticBridge {
  knownTitle: string;
  knownTopicId?: string;
  explanation: string;
  whatsNew: string;
}

export interface DidacticOutlook {
  targetId: string;
  title: string;
  relation: string;
}

export interface DidacticJourney {
  everydayExampleTitle: string;
  everydayExampleText: string;
  guidingQuestion: string;
  bridges: DidacticBridge[];
  /** Future topics that build ON this experiment (never mislabeled as prior knowledge!). */
  outlook?: DidacticOutlook[];
  whySteps: DidacticWhyStep[];
  missionHint: string;
}

const CUSTOM_JOURNEYS: Record<string, DidacticJourney> = {
  'em-braun': {
    everydayExampleTitle: 'Wie ein Wasserstrahl im Seitenwind',
    everydayExampleText:
      'Stell dir vor, du spritzt mit einem Gartenschlauch waagerecht geradeaus — plötzlich bläst auf einem kurzen Stück ein gleichmäßiger Seitenwind nach oben. Solange der Wind weht, biegt sich der Strahl parabelförmig nach oben. Sobald der Strahl aus dem Windbereich herausfliegt, wirkt keine Kraft mehr, also fliegt er ab genau diesem Punkt schnurgerade weiter.',
    guidingQuestion:
      'Wie schaffen es Elektronen in einer luftleeren Röhre überhaupt aus einem Metalldraht heraus — und warum beschreiben sie zwischen zwei Metallplatten exakt eine Parabel?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits den waagerechten Wurf (EF)',
        knownTopicId: 'ef-throw',
        explanation:
          'Beim waagerechten Wurf bleibt die horizontale Geschwindigkeit $v_x = v_0$ konstant, während eine konstante Kraft senkrecht dazu (damals $\\vec{F}_{\\text{G}}$) den Körper nach unten beschleunigt — die Bahn wird eine Parabel.',
        whatsNew:
          'Jetzt ersetzt das homogene elektrische Querfeld zwischen zwei Platten die Schwerkraft: $\\vec{F}_{\\text{el}} = e \\cdot \\vec{E}$ beschleunigt die Elektronen senkrecht zur Flugbahn (und ist rund $10^{14}$-mal stärker als die Gewichtskraft!).',
      },
      {
        knownTitle: 'Du kennst doch bereits Energieerhaltung & Spannung',
        knownTopicId: 'em-capacitor',
        explanation:
          'Wenn eine Ladung $q$ eine Spannung $U_{\\text{B}}$ durchläuft, wird elektrische Feldenergie $W_{\\text{el}} = e \\cdot U_{\\text{B}}$ in kinetische Energie $E_{\\text{kin}} = \\frac{1}{2} m_{\\text{e}} v_0^2$ umgewandelt.',
        whatsNew:
          'Dadurch bestimmen wir mit $U_{\\text{B}}$ exakt, wie schnell der Elektronenstrahl in die Ablenkplatten einschießt — je höher $U_{\\text{B}}$, desto kürzer ist die Verweilzeit $t = l / v_0$ im Querfeld und desto kleiner die Ablenkung!',
      },
    ],
    whySteps: [
      {
        title: 'Glühelektrischer Effekt — woher kommen die Elektronen?',
        whatHappens: 'Die Wolfram-Heizwendel wird durch $U_{\\text{H}}$ zum Glühen gebracht und von einer bläulichen Elektronenwolke umgeben.',
        whyItHappens:
          'Im heißen Metall bewegen sich die freien Leitungselektronen so stark thermisch, dass einige ihre Austrittsarbeit überwinden und die Metalloberfläche verlassen. Ohne Heizspannung bleibt der Strahl dunkel!',
        cameraPresetId: 'gun',
      },
      {
        title: 'Längsfeld — warum werden die Elektronen so extrem schnell?',
        whatHappens: 'Zwischen negativer Glühkathode und positiver Lochblenden-Anode liegt die Beschleunigungsspannung $U_{\\text{B}}$ an.',
        whyItHappens:
          'Das elektrische Längsfeld zieht die negativ geladenen Elektronen zur positiven Anode. Durch das kleine Loch fliegen sie mit konstanter Horizontalgeschwindigkeit $v_0 = \\sqrt{2 e U_{\\text{B}} / m_{\\text{e}}}$ (rund $10^7\\,\\text{m/s}$) weiter.',
        cameraPresetId: 'gun',
      },
      {
        title: 'Querfeld — warum entsteht eine Parabelbahn?',
        whatHappens: 'Zwischen den beiden parallelen Kupferplatten biegt sich der Strahl zur positiv geladenen Platte hin.',
        whyItHappens:
          'Weil zwischen den Platten ein homogenes elektrisches Feld $E = U_{\\text{y}}/d$ herrscht, wirkt eine zeitlich konstante Querkraft $F_{\\text{el}} = e \\cdot E$. Nach dem Superpositionsprinzip überlagern sich gleichförmiges $x(t) = v_0 t$ und gleichmäßig beschleunigtes $y(t) = \\frac{1}{2} a_y t^2$ zu einer Parabel.',
        cameraPresetId: 'plates',
      },
      {
        title: 'Feldfreier Raum & Leuchtschirm — warum fliegt der Strahl danach gerade?',
        whatHappens: 'Hinter den Platten läuft der Strahl geradlinig bis zum grünen Leuchtfleck auf dem Fluoreszenzschirm.',
        whyItHappens:
          'Außerhalb des Kondensators gilt $\\vec{E} = \\vec{0}$ und damit $\\vec{F}_{\\text{el}} = \\vec{0}$. Nach dem Trägheitsgesetz (Newton I) behält jedes Elektron seine Austrittsrichtung bei — seine Gerade ist die exakte Tangente an die Parabel am Plattenende!',
        cameraPresetId: 'screen',
      },
    ],
    missionHint:
      'Regle die Ablenkspannung $U_{\\text{y}}$ langsam hoch oder verringere die Beschleunigungsspannung $U_{\\text{B}}$, damit der grüne Leuchtfleck am Schirm deutlich wandert — achte dabei auf den Live-Messwert $y_{\\text{ges}}$.',
  },

  'ef-throw': {
    everydayExampleTitle: 'Ein Ball rollt über die Tischkante',
    everydayExampleText:
      'Lässt du eine Murmel gleichzeitig gerade fallen und eine zweite waagerecht über die Tischkante rollen, hörst du nur EINEN einzigen Aufprall: Beide landen exakt im selben Moment auf dem Boden.',
    guidingQuestion:
      'Warum beeinflusst die Vorwärtsgeschwindigkeit überhaupt nicht, wie schnell ein Körper zu Boden fällt?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits den freien Fall',
        knownTopicId: 'ef-fall',
        explanation:
          'Im freien Fall wirkt ausschließlich die Gewichtskraft $F_{\\text{G}} = m \\cdot g$ senkrecht nach unten. Deshalb wächst $v_y(t) = g \\cdot t$ linear an und $y(t)$ nimmt quadratisch ab.',
        whatsNew:
          'Beim Wurf fügen wir eine zweite, unabhängige Bewegung in $x$-Richtung hinzu (Unabhängigkeitsprinzip / Superposition): $x(t)$ und $y(t)$ stören sich gegenseitig nicht!',
      },
    ],
    whySteps: [
      {
        title: 'Zerlegung in $x$- und $y$-Komponente',
        whatHappens: 'Die Startgeschwindigkeit $\\vec{v}_0$ wird unter dem Winkel $\\alpha$ in $v_{0x} = v_0 \\cos\\alpha$ und $v_{0y} = v_0 \\sin\\alpha$ zerlegt.',
        whyItHappens:
          'Kräfte wirken richtungsgetrennt: Ohne Luftwiderstand wirkt horizontal gar keine Kraft ($a_x = 0$), vertikal dagegen konstant $a_y = -g$.',
        cameraPresetId: 'launch',
      },
      {
        title: 'Am Scheitelpunkt ist $v_y = 0$, aber $v_x$ läuft weiter',
        whatHappens: 'Beim schrägen Wurf erreicht der Körper eine maximale Höhe $h_{\\max}$ und biegt dann nach unten ab.',
        whyItHappens:
          'Die Schwerkraft bremst nur den vertikalen Anteil $v_y$ ab, bis $v_y = 0$ gilt. Der Pfeil $\\vec{v}_x$ bleibt dabei unverändert — genau deshalb steht die Kugel am höchsten Punkt nicht still.',
        cameraPresetId: 'apex',
      },
      {
        title: 'Realitätscheck: Was ändern Luftwiderstand & Wind?',
        whatHappens: 'Sobald du den Strömungswiderstand $c_W$ oder Gegenwind erhöhst, wird die Flugbahn unsymmetrisch und fällt steiler ab.',
        whyItHappens:
          'Die Luftreibung $\\vec{F}_{\\text{W}}$ zeigt immer entgegen der aktuellen Relativgeschwindigkeit und wächst quadratisch mit $v^2$ — sie bremst jetzt auch $v_x$ kontinuierlich ab.',
        cameraPresetId: 'overview',
      },
    ],
    missionHint:
      'Für maximale Wurfweite im Vakuum vom Boden ($h_0 = 0$) gilt $\\alpha = 45^\\circ$. Bei erhöhter Abwurfhöhe $h_0 > 0$ liegt der optimale Winkel sogar leicht unter $45^\\circ$!',
  },

  'em-millikan': {
    everydayExampleTitle: 'Ein winziger Regentropfen im Aufwind',
    everydayExampleText:
      'Große Tropfen fallen schnell, winzige Nebeltröpfchen schweben scheinbar in der Luft. Wenn wir elektrisch geladene Öltröpfchen zwischen zwei Metallplatten bringen, können wir mit einer elektrischen Kraft die Schwerkraft millimetergenau ausgleichen.',
    guidingQuestion:
      'Wie kann man mit bloßen Öltröpfchen beweisen, dass es eine kleinste elektrische Ladung $e$ gibt, die sich nicht weiter teilen lässt?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits das Kräftegleichgewicht & den Plattenkondensator',
        knownTopicId: 'em-capacitor',
        explanation:
          'Im homogenen Feld $E = U/d$ erfährt eine Ladung $q$ die elektrische Kraft $F_{\\text{el}} = q \\cdot U / d$. Nach unten zieht die Gewichtskraft $F_{\\text{G}} = m \\cdot g$ (vermindert um den kleinen Luftauftrieb).',
        whatsNew:
          'Wenn wir $U$ genau so regeln, dass das Tröpfchen in der Schwebe verharrt ($F_{\\text{el}} = F_{\\text{G}}$), können wir $q$ direkt aus $U$ berechnen — und entdecken, dass alle Messwerte ganzzahlige Vielfache von $e = 1{,}602 \\cdot 10^{-19}\\,\\text{C}$ sind!',
      },
    ],
    whySteps: [
      {
        title: 'Ohne Spannung: Wie bestimmt man die winzige Masse $m$?',
        whatHappens: 'Bei $U = 0$ sinkt das Öltröpfchen nicht immer schneller, sondern nach Sekundenbruchteilen mit konstanter Sinkgeschwindigkeit $v_{\\text{s}}$.',
        whyItHappens:
          'Weil die Stokes-Luftreibung $F_{\\text{R}} = 6\\pi\\eta r v$ proportional zur Geschwindigkeit wächst, bis sie die Gewichtskraft ausgleicht — aus $v_{\\text{s}}$ folgt der Tröpfchenradius $r$ und damit $m$!',
        cameraPresetId: 'droplet',
      },
      {
        title: 'Schwebemethode: Kräfte exakt ausbalancieren',
        whatHappens: 'Mit steigender Spannung $U$ wächst der grüne Pfeil $\\vec{F}_{\\text{el}}$ nach oben, bis das Tröpfchen stillsteht.',
        whyItHappens:
          'Im Gleichgewicht gilt $F_{\\text{el}} = F_{\\text{G}} - F_{\\text{A}}$, also $q = \\frac{m_{\\text{eff}} \\cdot g \\cdot d}{U}$.',
        cameraPresetId: 'droplet',
      },
    ],
    missionHint:
      'Regle die Kondensatorspannung $U$ vorsichtig so ein, dass der grüne Pfeil $\\vec{F}_{\\text{el}}$ exakt so lang ist wie der graue Pfeil $\\vec{F}_{\\text{G}}$ und $v \\approx 0\\,\\mu\\text{m/s}$ wird.',
  },

  'em-transformer': {
    everydayExampleTitle: 'Warum Hochspannungsleitungen 380 000 Volt nutzen',
    everydayExampleText:
      'Aus der Steckdose kommen 230 V, doch quer durch Deutschland fließt Strom mit 380 000 V. Warum macht man sich die Mühe, die Spannung erst gewaltig hoch- und vor der Stadt wieder herunterzutransformieren?',
    guidingQuestion:
      'Wie überträgt ein Transformator Energie völlig ohne Drahtverbindung von einer Spule zur anderen — und warum funktioniert er niemals mit Gleichspannung?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits die elektromagnetische Induktion',
        knownTopicId: 'em-induction',
        explanation:
          'Eine Spannung wird in einer Spule immer nur dann induziert, wenn sich der magnetische Fluss $\\Phi(t) = B(t) \\cdot A$ durch ihre Windungen zeitlich ÄNDERT ($U_{\\text{ind}} = -N \\cdot \\dot{\\Phi}$).',
        whatsNew:
          'Beim Transformator erzeugt der Wechselstrom in Spule 1 über einen geschlossenen Eisenkern einen ständig wechselnden Fluss $\\Phi(t)$, der beide Spulen gemeinsam durchsetzt — das Windungsverhältnis $N_2 / N_1$ übersetzt die Spannung!',
      },
    ],
    whySteps: [
      {
        title: 'Primärspule & Eisenkern — warum Wechselstrom Pflicht ist',
        whatHappens: 'Die Primärspannung $U_1(t)$ treibt einen Wechselstrom durch $N_1$ Windungen und magnetisiert den geschlossenen Eisenkern periodisch um.',
        whyItHappens:
          'Bei Gleichspannung wäre $\\Phi$ nach dem Einschalten konstant ($\\dot{\\Phi} = 0$) — in der Sekundärspule würde sofort $U_2 = 0\\,\\text{V}$ gelten!',
        cameraPresetId: 'core',
      },
      {
        title: 'Sekundärspule — wie $N_2 / N_1$ die Spannung übersetzt',
        whatHappens: 'Jede einzelne Windung auf dem Eisenkern sieht dieselbe Flussänderung $\\dot{\\Phi}(t)$.',
        whyItHappens:
          'Darum addieren sich die Induktionsspannungen der $N_2$ Windungen direkt: $U_2 / U_1 = N_2 / N_1$. Gleichzeitig erzwingt die Energieerhaltung $P_1 = P_2$, sodass bei höherer Spannung der Strom im gleichen Verhältnis sinkt ($I_2 / I_1 = N_1 / N_2$).',
        cameraPresetId: 'overview',
      },
      {
        title: 'Fernleitung — warum kleine Ströme riesige Verluste sparen',
        whatHappens: 'In einer Überlandleitung mit Widerstand $R_{\\text{L}}$ geht die Wärmeleistung $P_{\\text{V}} = I^2 \\cdot R_{\\text{L}}$ verloren.',
        whyItHappens:
          'Weil der Strom quadratisch eingeht, senkt eine 10-fach höhere Spannung den Strom auf $\\frac{1}{10}$ — und die Kabelverluste schrumpfen auf ein Hundertstel ($\\frac{1}{100}$)!',
        cameraPresetId: 'overview',
      },
    ],
    missionHint:
      'Erhöhe die Sekundärwindungszahl $N_2$ deutlich gegenüber $N_1$, um Hochspannung zu erzeugen, und beobachte, wie die Leitungsverluste $P_{\\text{V}}$ drastisch sinken.',
  },

  'nuc-fusion': {
    everydayExampleTitle: 'Das Feuer der Sonne auf der Erde nachbauen',
    everydayExampleText:
      'Warum leuchtet unsere Sonne seit 4,6 Milliarden Jahren, obwohl Wasserstoffkerne positiv geladen sind und sich eigentlich gewaltig abstoßen? Die Antwort verbindet klassische Elektrostatik mit Quantenmechanik!',
    guidingQuestion:
      'Warum braucht man für die Deuterium-Tritium-Fusion über 100 Millionen Kelvin — und warum reicht selbst diese extreme Hitze ohne den Quanten-Tunneleffekt eigentlich noch nicht aus?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits die Coulomb-Abstoßung & den Massendefekt',
        knownTopicId: 'nuc-fission',
        explanation:
          'Bei der Kernspaltung wird Energie frei, weil ein schwerer Kern (Uran-235) in stärker gebundene mittelschwere Kerne Richtung Eisen-56 zerfällt ($E = \\Delta m \\cdot c^2$).',
        whatsNew:
          'Auf der LINKEN Seite der Bindungsenergiekurve liegt das noch steilere Gefälle: Verschmelzen zwei ultraleichte Kerne ($^2\\text{H} + {}^3\\text{H} \\to {}^4\\text{He} + \\text{n}$), steigt die Bindungsenergie pro Nukleon sprunghaft an — pro Kilogramm Brennstoff wird rund 4-mal mehr Energie frei als bei der Kernspaltung!',
      },
      {
        knownTitle: 'Du kennst doch bereits Materiewellen & Quanten-Tunneleffekt',
        knownTopicId: 'nuc-well',
        explanation:
          'Ein Quantenobjekt hat eine räumlich ausgedehnte Wellenfunktion $\\psi(x)$, die in dünne Potentialbarrieren eindringen kann.',
        whatsNew:
          'Selbst bei 150 Millionen Kelvin ist die mittlere kinetische Energie der Kerne noch kleiner als der klassische Coulomb-Wall — erst das Quantentunneln durch den Wall hindurch macht Fusion in der Sonne und im Tokamak möglich!',
      },
    ],
    whySteps: [
      {
        title: '1. Der Coulomb-Wall — warum sich zwei Kerne erst abstoßen',
        whatHappens: 'Ein Deuteriumkern ($^2\\text{H}$, $+e$) und ein Tritiumkern ($^3\\text{H}$, $+e$) fliegen aufeinander zu und werden durch die elektrische Abstoßung stark abgebremst.',
        whyItHappens:
          'Auf Distanzen über wenigen Femtometern dominiert die langreichweitige Coulomb-Kraft $F_{\\text{C}} \\propto 1/r^2$. Nur bei extrem hoher Plasmatemperatur $T$ kommen sie sich nahe genug.',
        cameraPresetId: 'collision',
      },
      {
        title: '2. Starke Kernkraft & Tunneleffekt — die Verschmelzung zündet',
        whatHappens: 'Unterschreitet der Abstand ca. $2{,}5\\,\\text{fm}$ (oder tunnelt der Kern durch den Wall), schnappt die extrem starke, aber kurzreichweitige Kernkraft zu.',
        whyItHappens:
          'Es entsteht kurzzeitig ein angeregter Zwischenkern, der sofort in ein ultrastabiles $^4\\text{He}$-Teilchen ($3{,}5\\,\\text{MeV}$) und ein schnelles Neutron ($14{,}1\\,\\text{MeV}$) zerfällt — der Massendefekt $\\Delta m \\approx 0{,}01888\\,\\text{u}$ wird zu $Q = 17{,}59\\,\\text{MeV}$!',
        cameraPresetId: 'collision',
      },
      {
        title: '3. Magnetischer Einschluss im Tokamak — warum schmilzt keine Wand?',
        whatHappens: 'Ein 150 Millionen Kelvin heißes Plasma darf keine Materiewand berühren.',
        whyItHappens:
          'Genau wie im Fadenstrahlrohr zwingt ein starkes toroidales Magnetfeld $\\vec{B}$ die geladenen Plasma-Ionen per Lorentzkraft auf schraubenförmige Bahnen, sodass der glühende Plasmaring frei im Vakuumgefäß schwebt!',
        cameraPresetId: 'overview',
      },
    ],
    missionHint:
      'Erhöhe die Plasmatemperatur $T$ in den optimalen D-T-Bereich (ca. $120\\text{–}180\\,\\text{MK}$) und das Toroidalfeld $B$, um den Zündbereich (hohe Fusionsrate & stabilen Einschluss) zu erreichen.',
  },

  'q-compton': {
    everydayExampleTitle: 'Billardstoß zwischen Licht und Elektron',
    everydayExampleText:
      'Stell dir vor, eine weiße Billardkugel stößt eine ruhende Kugel schräg an: Die weiße Kugel fliegt abgelenkt mit weniger Energie weiter, die getroffene Kugel erhält einen Rückstoß. Genau das passiert, wenn ein Röntgenphoton ein Elektron trifft!',
    guidingQuestion:
      'Warum ändert Röntgenlicht beim Streuen an Graphit seine Wellenlänge — obwohl eine klassische elektromagnetische Welle ihre Frequenz beim Streuen niemals verändern dürfte?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits den elastischen Stoß (EF) & Photonen (IF 3)',
        knownTopicId: 'ef-collision',
        explanation:
          'Beim elastischen Stoß gelten gleichzeitig Energieerhaltung und Impulserhaltung ($\\vec{p}_{\\text{vor}} = \\vec{p}_{\\text{nach}}$). Aus dem Photoeffekt weißt du bereits $E_{\\text{Ph}} = h \\cdot f$.',
        whatsNew:
          'Der Compton-Effekt beweist eindeutig, dass Photonen trotz Ruhemasse $0$ einen echten gerichteten Impuls $p_{\\text{Ph}} = \\frac{h}{\\lambda}$ tragen! Gibt das Photon Energie an das Rückstoßelektron ab, wird seine Wellenlänge $\\lambda\' > \\lambda$ größer.',
      },
    ],
    whySteps: [
      {
        title: 'Röntgenphoton trifft quasi-freies Elektron',
        whatHappens: 'Ein kurzwelliges Röntgenphoton mit Impuls $\\vec{p}_{\\gamma}$ trifft auf ein schwach gebundenes Hüllenelektron.',
        whyItHappens:
          'Weil die Photonenenergie ($\\sim 10\\text{–}100\\,\\text{keV}$) tausendmal größer ist als die Bindungsenergie des Elektrons, verhält sich das Elektron wie ein freies Teilchen.',
        cameraPresetId: 'collision',
      },
      {
        title: 'Wellenlängenverschiebung hängt nur vom Streuwinkel $\\theta$ ab',
        whatHappens: 'Unter dem Winkel $\\theta$ misst der Detektor eine größere Wellenlänge $\\lambda\' = \\lambda + \\lambda_{\\text{C}}(1 - \\cos\\theta)$.',
        whyItHappens:
          'Je größer der Streuwinkel $\\theta$ (maximal bei Rückstreuung $\\theta = 180^\\circ$), desto mehr Impuls und kinetische Energie übernimmt das Rückstoßelektron — und desto weniger Energie bleibt dem gestreuten Photon!',
        cameraPresetId: 'overview',
      },
    ],
    missionHint:
      'Stelle den Streuwinkel auf $\\theta = 90^\\circ$ ein: Die Wellenlängenverschiebung $\\Delta\\lambda$ entspricht dort exakt einer Compton-Wellenlänge $\\lambda_{\\text{C}} \\approx 2{,}43\\,\\text{pm}$.',
  },

  'wave-doppler': {
    everydayExampleTitle: 'Der Krankenwagen fährt an dir vorbei',
    everydayExampleText:
      'Kommt ein Martinshorn auf dich zu, klingt der Ton hörbar höher; in dem Moment, in dem das Fahrzeug an dir vorbeirauscht, fällt die Tonhöhe abrupt ab — obwohl die Sirene selbst exakt denselben Ton abspielt.',
    guidingQuestion:
      'Warum stauchen sich die Wellenfronten vor einer bewegten Quelle zusammen — und was passiert, wenn die Quelle sogar schneller ist als die Welle selbst?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits die Wellenausbreitung $c = \\lambda \\cdot f$',
        knownTopicId: 'wave-ripple',
        explanation:
          'Eine Welle breitet sich im Medium (z. B. Luft oder Wasser) immer mit der festen Ausbreitungsgeschwindigkeit $c$ aus — unabhängig davon, wie schnell sich der Sender bewegt.',
        whatsNew:
          'Bewegt sich der Sender hinter seinen eigenen Wellenbergen her, schrumpft der räumliche Abstand $\\lambda$ vor ihm; weil $c$ gleich bleibt, treffen pro Sekunde mehr Wellenberge beim Beobachter ein ($f_{\\text{B}} > f_{\\text{S}}$)!',
      },
    ],
    whySteps: [
      {
        title: 'Stauchung voraus, Dehnung dahinter',
        whatHappens: 'Die konzentrischen Kreise verschieben sich in Bewegungsrichtung zu einem asymmetrischen Muster.',
        whyItHappens:
          'Während einer Periodendauer $T$ legt die Quelle die Strecke $v_{\\text{Q}} \\cdot T$ zurück — der Abstand zum vorauslaufenden Wellenberg verkürzt sich auf $\\lambda\' = (c - v_{\\text{Q}}) T$.',
        cameraPresetId: 'overview',
      },
      {
        title: 'Überschall & Machscher Kegel ($v_{\\text{Q}} > c$)',
        whatHappens: 'Überholt die Quelle ihre eigenen Wellenfronten, überlagern sich alle Kreise konstruktiv zu einer V-förmigen Stoßfront.',
        whyItHappens:
          'Genau diese gebündelte Druckfront mit Öffnungswinkel $\\sin\\alpha = c / v_{\\text{Q}}$ hören wir am Boden als Überschallknall!',
        cameraPresetId: 'overview',
      },
    ],
    missionHint:
      'Erhöhe die Quellgeschwindigkeit $v_{\\text{Q}}/c$ schrittweise über $0{,}5$ bis hin zu $1{,}0$ (Schallmauer) und darüber, um den Machschen Kegel live entstehen zu sehen.',
  },
  'ef-circle-kepler': {
    everydayExampleTitle: 'Ein Stein an einer Schnur — und der Mond am Himmel',
    everydayExampleText:
      'Schleuderst du einen Stein an einer Schnur im Kreis, spürst du den ständigen Zug nach innen. Reißt die Schnur, fliegt der Stein tangential geradeaus weiter. Genau dieselbe Rolle übernimmt bei Planeten und Satelliten die Gravitationskraft der Sonne oder Erde.',
    guidingQuestion:
      'Warum fällt der Mond trotz ständiger Erdanziehung nicht auf die Erde — und wie hängen Bahnradius und Umlaufzeit zusammen?',
    bridges: [
      {
        knownTitle: 'Vorwissen aus der Mittelstufe & Mechanik (EF): Trägheitsgesetz & Newton II',
        knownTopicId: 'ef-track',
        explanation:
          'Nach dem Trägheitsgesetz (Newton I) bewegt sich jeder kräftefreie Körper geradlinig mit konstanter Geschwindigkeit. Jede Richtungsänderung — auch bei konstantem Tempo auf einer Kreisbahn — erfordert eine Kraft ($F = m \\cdot a$).',
        whatsNew:
          'Bei der Kreisbewegung zeigt diese Beschleunigung stets senkrecht zur Bahn zum Mittelpunkt: Die dafür nötige Zentripetalkraft $F_{\\text{Z}} = \\frac{m v^2}{r}$ wird bei Planeten genau durch die Gravitation $F_{\\text{G}} = G \\frac{M m}{r^2}$ geliefert!',
      },
    ],
    whySteps: [
      {
        title: 'Zentripetalkraft — keine eigene Kraftart, sondern eine Rolle',
        whatHappens: 'Der grüne Geschwindigkeitsvektor $\\vec{v}$ dreht sich kontinuierlich, während $\\vec{F}_{\\text{Z}}$ immer genau zum Zentrum zeigt.',
        whyItHappens:
          'Weil $\\vec{F}_{\\text{Z}} \\perp \\vec{v}$ gilt, verrichtet die Kraft bei der Kreisbahn keine Arbeit — der Betrag von $v$ bleibt konstant, nur die Richtung ändert sich.',
        cameraPresetId: 'overview',
      },
      {
        title: 'Kepler-Bahnen: Kreis, Ellipse und Fluchtgeschwindigkeit',
        whatHappens: 'Erhöhst du die Startgeschwindigkeit über $v_{\\text{Kreis}}$ hinaus, streckt sich die Bahn zur Ellipse und öffnet sich bei $\\sqrt{2}\\cdot v_{\\text{Kreis}}$ zur Parabel.',
        whyItHappens:
          'Die Gesamtenergie $E = E_{\\text{kin}} + E_{\\text{pot}}$ entscheidet über die Bahnform: gebunden ($E < 0$, Ellipse/Kreis) oder ungebunden ($E \\ge 0$, Parabel/Hyperbel).',
        cameraPresetId: 'overview',
      },
    ],
    missionHint:
      'Stelle den Startgeschwindigkeits-Faktor auf $1{,}00\\,v_{\\text{Kreis}}$ für eine exakte Kreisbahn — oder auf $1{,}41\\,v_{\\text{Kreis}}$ für die Fluchtgeschwindigkeit.',
  },

  'em-rc-rl': {
    everydayExampleTitle: 'Warum dein Smartphone-Akku die letzten 20 % so langsam lädt',
    everydayExampleText:
      'Schließt du einen entladenen Kondensator oder Akku an eine Spannungsquelle an, fließt anfangs der maximale Ladestrom. Je voller der Speicher wird, desto stärker drückt seine eigene Gegenspannung gegen die Quelle — der Strom flacht exponentiell ab.',
    guidingQuestion:
      'Warum bestimmt allein das Produkt $\\tau = R \\cdot C$ das Ladetempo eines Kondensators — und warum blitzt beim Abschalten einer Spule plötzlich eine Glimmlampe auf?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits den Plattenkondensator ($C = Q/U$) und das Ohmsche Gesetz ($U = R \\cdot I$)',
        knownTopicId: 'em-capacitor',
        explanation:
          'Im Kondensator ist die Spannung proportional zur gespeicherten Ladung ($U_{\\text{C}} = Q/C$). Am Vorwiderstand $R$ fällt die Differenzspannung $U_R = U_0 - U_{\\text{C}}$ ab und begrenzt den Strom $I = U_R / R$.',
        whatsNew:
          'Weil $I = \\dot{Q}$ zugleich die Änderungsrate der Ladung ist, entsteht eine Differentialgleichung: $U_{\\text{C}}(t)$ wächst exponentiell mit der charakteristischen Zeitkonstante $\\tau = R \\cdot C$ (nach $1\\,\\tau$ sind $63{,}2\\,\\%$ erreicht, nach $5\\,\\tau$ gilt er als voll)!',
      },
    ],
    whySteps: [
      {
        title: 'Laden: Großer Anfangsstrom, exponentielles Abflachen',
        whatHappens: 'Direkt beim Schließen des Schalters ist $U_{\\text{C}}(0) = 0\\,\\text{V}$, daher fließt der maximale Strom $I_0 = U_0 / R$.',
        whyItHappens:
          'Mit zunehmender Ladung $Q(t)$ wächst die Gegenspannung $U_{\\text{C}}(t)$, die treibende Differenz $U_0 - U_{\\text{C}}$ sinkt und damit auch $I(t) = I_0 e^{-t/(RC)}$.',
        cameraPresetId: 'overview',
      },
      {
        title: 'Entladen über $R$: Stromrichtung kehrt sich um',
        whatHappens: 'Legst du den Umschalter um, fließt die gespeicherte Ladung über denselben Widerstand $R$ zurück — $I(t)$ wird negativ.',
        whyItHappens:
          'Der Kondensator wirkt jetzt selbst als Energiequelle ($E_{\\text{el}} = \\frac{1}{2} C U^2$), bis Spannung und Feld vollständig abgebaut sind.',
        cameraPresetId: 'storage',
      },
      {
        title: 'RL-Selbstinduktion: Warum blitzt die Glimmlampe beim Ausschalten?',
        whatHappens: 'Im RL-Modus baut die Spule ein Magnetfeld auf ($E_{\\text{mag}} = \\frac{1}{2} L I^2$). Beim Öffnen des Schalters entsteht eine kurzzeitige Hochspannungsspitze.',
        whyItHappens:
          'Nach der Lenzschen Regel widersetzt sich $U_{\\text{ind}} = -L \\cdot \\dot{I}$ dem abrupten Stromabbruch und treibt die gespeicherte Magnetfeldenergie über die Glimmlampe ab!',
        cameraPresetId: 'storage',
      },
    ],
    missionHint:
      'Nutze die Vorlagen (z. B. Smartphone-Akku oder Kamera-Blitz) oder schalte den Auto-Zyklus ein, um Laden und Entladen kontinuierlich im Oszilloskop zu verfolgen.',
  },

  'app-anc-headphones': {
    everydayExampleTitle: 'Plötzliche Stille im Flugzeug',
    everydayExampleText:
      'Kaum schaltest du im Flugzeug Active Noise Cancelling ein, verschwindet das tiefe Dröhnen der Triebwerke fast wie von Zauberhand — während die Durchsage der Flugbegleiterin weiterhin hörbar bleibt. Warum klappt die Auslöschung bei tiefem Brummen hervorragend, aber bei hohen Stimmen kaum?',
    guidingQuestion:
      'Wie kann zusätzlicher Schall aus dem Kopfhörer-Lautsprecher dafür sorgen, dass es im Ohr LEISER statt lauter wird?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits die Wellenüberlagerung (Interferenz)',
        knownTopicId: 'wave-ripple',
        explanation:
          'Wenn zwei Wellen aufeinandertreffen, addieren sich ihre momentanen Auslenkungen (Superpositionsprinzip). Treffen Wellenberg und Wellental exakt zusammen ($\\Delta\\varphi = 180^\\circ$), löschen sie sich gegenseitig aus.',
        whatsNew:
          'Ein ANC-Kopfhörer erzeugt diesen „Wellental-Gegenschall“ aktiv in Echtzeit per Mikrofon und DSP — wobei kleinste Rechenzeiten $\\tau$ bei hohen Frequenzen die $180^\\circ$-Bedingung zerstören!',
      },
    ],
    whySteps: [
      {
        title: '1. Das Außen-Mikrofon belauscht den Störschall',
        whatHappens: 'Die roten Druckwellenfronten treffen auf das goldene MEMS-Mikrofon an der Außenschale.',
        whyItHappens:
          'So kennt die Elektronik den exakten zeitlichen Verlauf von $p_{\\text{Stör}}(t)$ noch wenige Mikrosekunden, bevor die Welle das Trommelfell erreicht.',
        cameraPresetId: 'cup',
      },
      {
        title: '2. Der DSP invertiert das Signal um 180°',
        whatHappens: 'Der Lautsprecher im Inneren strahlt eine gegenphasige Welle (cyan) in die Ohrmuschel ab.',
        whyItHappens:
          'Wo der Störschall gerade einen Überdruckberg bildet, erzeugt der Treiber ein Unterdrucktal gleicher Amplitude ($p_{\\text{Anti}} = -p_{\\text{Stör}}$).',
        cameraPresetId: 'ear',
      },
      {
        title: '3. Warum hohe Stimmen durchkommen (Latenz-Falle)',
        whatHappens: 'Erhöhe die Frequenz auf $1400\\,\\text{Hz}$: Die grüne Restwelle schwillt trotz $180^\\circ$-Einstellung wieder massiv an!',
        whyItHappens:
          'Bei $1400\\,\\text{Hz}$ dauert eine halbe Schwingung nur $0{,}36\\,\\text{ms}$. Eine winzige DSP-Verzögerung reicht aus, um aus Auslöschung sogar $+6\\,\\text{dB}$ Verstärkung zu machen!',
      },
    ],
    missionHint:
      'Halte die Frequenz niedrig (z. B. $180\\,\\text{Hz}$), wähle $\\Delta\\varphi = 180^\\circ$, $g = 1{,}0$ und geringe Latenz $\\tau \\le 0{,}15\\,\\text{ms}$ für über $20\\,\\text{dB}$ Lärmreduktion.',
  },

  'app-em-wave-3d': {
    everydayExampleTitle: 'Warum 3D-Kino-Brillen auch beim Kopfneigen funktionieren',
    everydayExampleText:
      'Setzt man eine einfache Polarisations-Sonnenbrille auf und neigt den Kopf vor einem LCD-Bildschirm um $90^\\circ$, wird das Display komplett schwarz. Im modernen RealD-3D-Kino bleibt das Bild dagegen klar, selbst wenn man den Kopf schief hält — dank zirkularer 3D-Polarisation!',
    guidingQuestion:
      'Wie schwingen elektrisches und magnetisches Feld gleichzeitig im dreidimensionalen Raum, und wie entsteht daraus eine schraubenförmige Lichtwelle?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits Seilwellen & das Gesetz von Malus',
        knownTopicId: 'wave-standing-pol',
        explanation:
          'Nur Transversalwellen lassen sich polarisieren. Ein linearer Polfilter lässt den Intensitätsanteil $I = I_0 \\cos^2\\alpha$ hindurch.',
        whatsNew:
          'Jetzt siehst du alle drei Raumdimensionen gleichzeitig: $\\vec{E}$ und $\\vec{B}$ stehen stets senkrecht aufeinander und auf $\\vec{c}$, und mit $90^\\circ$ Phasenversatz zwischen $E_y$ und $E_z$ rotiert der Feldvektor schraubenförmig!',
      },
    ],
    whySteps: [
      {
        title: '1. Orthogonalität im 3D-Raum',
        whatHappens: 'Die farbigen $\\vec{E}$-Feldstäbe und die blauen $\\vec{B}$-Feldstäbe stehen an jedem Punkt exakt im $90^\\circ$-Winkel zueinander.',
        whyItHappens:
          'Nach den Maxwell-Gleichungen induziert ein wechselndes $\\vec{E}$-Feld stets ein quer dazu liegendes Wirbel-$\\vec{B}$-Feld — und umgekehrt.',
        cameraPresetId: 'overview',
      },
      {
        title: '2. Blick direkt in den Strahl (Polarisationsebene)',
        whatHappens: 'Im Frontalblick zeichnet die Spitze von $\\vec{E}$ je nach Modus eine Linie, eine Ellipse oder einen exakten Kreis.',
        whyItHappens:
          'Bei zirkularer Polarisation besitzen $E_y$ und $E_z$ dieselbe Amplitude, sind aber um $\\delta = 90^\\circ$ ($\\lambda/4$) phasenverschoben — genau wie Sinus und Kosinus am Einheitskreis!',
        cameraPresetId: 'front',
      },
      {
        title: '3. Projektion hinter einem linearen Polfilter',
        whatHappens: 'Schalte den Polfilter ein: Hinter dem Messingring schwingt die Welle nur noch in genau einer Ebene.',
        whyItHappens:
          'Bei zirkularer Welle ist der zeitliche Mittelwert der Projektion auf jede beliebige Filterrichtung exakt $50\\,\\%$ — vollkommen unabhängig vom Drehwinkel!',
      },
    ],
    missionHint:
      'Wähle „Zirkular polarisiert (Helix)“ und aktiviere den linearen Polfilter — drehe den Winkel $\\alpha$ und beobachte, dass die Transmission konstant bei $50{,}0\\,\\%$ bleibt!',
  },

  'app-gps-relativity': {
    everydayExampleTitle: '11 Kilometer neben der Straße nach nur einem Tag',
    everydayExampleText:
      'Navigations-Apps führen uns auf wenige Meter genau durch fremde Städte. Doch würden die Ingenieure Einsteins Relativitätstheorie in den GPS-Satelliten abschalten, läge dein Standort schon nach 24 Stunden über $11\\,\\text{km}$ daneben!',
    guidingQuestion:
      'Warum gehen Atomuhren im GPS-Orbit trotz hoher Geschwindigkeit nicht langsamer, sondern unterm Strich SCHNELLER als Uhren auf der Erde?',
    bridges: [
      {
        knownTitle: 'Du kennst doch bereits Zeitdilatation & Myonenzerfall',
        knownTopicId: 'rel-lorentz-muons',
        explanation:
          'Bewegte Uhren gehen aus Sicht des Ruhesystems langsamer ($\\Delta t = \\gamma \\cdot \\Delta t_0$) — bestätigt durch kosmische Myonen.',
        whatsNew:
          'Im Gravitationsfeld der Erde kommt die Allgemeine Relativitätstheorie hinzu: Je weiter oben (schwächeres Gravitationspotential), desto schneller vergeht die Zeit — bei GPS sechsmal stärker als der Tempo-Effekt!',
      },
    ],
    whySteps: [
      {
        title: '1. Zwei gegenläufige Effekte im Orbit',
        whatHappens: 'Die blaue SRT-Kurve liegt im Negativen (langsamer), die violette ART-Kurve im Positiven (schneller).',
        whyItHappens:
          'In niedrigen Bahnen (ISS, $400\\,\\text{km}$) ist der Satellit extrem schnell ($7{,}7\\,\\text{km/s}$) → SRT gewinnt. Hoch oben bei GPS ($20\\,200\\,\\text{km}$) gewinnt die ART mit $+45{,}9\\,\\mu\\text{s/d}$ gegen $-7{,}2\\,\\mu\\text{s/d}$.',
        cameraPresetId: 'overview',
      },
      {
        title: '2. Warum 38,6 Mikrosekunden 11,6 Kilometer sind',
        whatHappens: 'Schalte die Relativitätskorrektur aus: Der rote Fehlerkreis um den Empfänger wächst dramatisch an.',
        whyItHappens:
          'Da Funksignale mit Lichtgeschwindigkeit $c \\approx 300\\,000\\,\\text{km/s}$ laufen, erzeugt jede einzelne Mikrosekunde Zeitfehler sofort $300\\,\\text{m}$ Streckenfehler.',
        cameraPresetId: 'earth',
      },
    ],
    missionHint:
      'Ziehe die Bahnhöhe $h$ in den Bereich rund um $3\\,200\\,\\text{km}$ ($r = 1{,}5\\,R_{\\text{E}}$) — dort schneidet die orange Netto-Kurve exakt die Nulllinie!',
  },
};

/**
 * Returns a chronologically accurate, paced Socratic learning journey for ANY of the 52 experiments.
 * Prior knowledge ("Vorwissen") STRICTLY references earlier/prerequisite curriculum topics — NEVER future Q1/Q2 topics!
 * Future topics that build on this experiment are separated cleanly into `outlook`.
 */
export function getDidacticJourney(expId: string): DidacticJourney {
  const spec = EXPERIMENT_BY_ID[expId];
  const connectors = getConnectorsForExperiment(expId);
  const curRank = DOMAIN_CHRONOLOGY[spec.domain] ?? 0;

  // Strictly separate future applications ("Ausblick") from prior prerequisites ("Vorwissen")
  const outlook: DidacticOutlook[] = connectors
    .filter((item) => {
      if (item.direction !== 'out') return false;
      const other = EXPERIMENT_BY_ID[item.targetId];
      return Boolean(other && (DOMAIN_CHRONOLOGY[other.domain] ?? 0) >= curRank);
    })
    .slice(0, 3)
    .map((item) => ({
      targetId: item.targetId,
      title: EXPERIMENT_BY_ID[item.targetId]?.shortTitle ?? item.targetId,
      relation: item.connector.relation,
    }));

  const custom = CUSTOM_JOURNEYS[expId];
  if (custom) {
    return { ...custom, outlook };
  }

  // Only incoming connectors from SAME or EARLIER curriculum stage may be used as prior knowledge!
  const truePrerequisites = connectors.filter((item) => {
    if (item.direction !== 'in') return false;
    const other = EXPERIMENT_BY_ID[item.targetId];
    if (!other) return false;
    return (DOMAIN_CHRONOLOGY[other.domain] ?? 0) <= curRank;
  });

  const bridges: DidacticBridge[] = truePrerequisites.slice(0, 2).map((item) => {
    const other = EXPERIMENT_BY_ID[item.targetId];
    return {
      knownTitle: other
        ? `Du kennst doch bereits: ${other.shortTitle}`
        : `Grundlage: ${item.connector.relation}`,
      knownTopicId: other?.id,
      explanation: item.connector.detail,
      whatsNew: `Hier bauen wir genau auf diesem Zusammenhang („${item.connector.relation}“) auf und übertragen ihn auf ${spec.shortTitle}.`,
    };
  });

  if (bridges.length === 0) {
    const fallbackByDomain: Record<DomainId, DidacticBridge> = {
      ef: {
        knownTitle: 'Vorwissen aus der Mittelstufe (Sek I): Bewegung, Kraft & Energie',
        explanation:
          'Aus dem bisherigen Unterricht kennst du bereits Geschwindigkeit ($v = \\Delta s / \\Delta t$), Gewichtskraft ($F_{\\text{G}} = m \\cdot g$) sowie das Prinzip, dass Kräfte Bewegungen ändern.',
        whatsNew: spec.understand.keyInsight,
      },
      rel: {
        knownTitle: 'Vorwissen aus der Mechanik (EF): Bezugssysteme & Lichtausbreitung',
        explanation:
          'In der klassischen Mechanik addieren sich Geschwindigkeiten einfach ($v_{\\text{ges}} = v_1 + v_2$). Gleichzeitig zeigt das Michelson-Morley-Experiment, dass Licht immer exakt mit $c$ läuft.',
        whatsNew: spec.understand.keyInsight,
      },
      if1: {
        knownTitle: 'Vorwissen aus der Mittelstufe & Mechanik: Ladung, Strom & Kräfte',
        explanation:
          'Elektrische Ladungen üben Kräfte aufeinander aus, und aus der Mechanik kennst du bereits den Zusammenhang zwischen Kraft, Beschleunigung ($F = m \\cdot a$) und Arbeit ($W = F \\cdot s$).',
        whatsNew: spec.understand.keyInsight,
      },
      if2: {
        knownTitle: 'Vorwissen aus der Mechanik: Rückstellkräfte & Energieerhaltung',
        explanation:
          'Wenn eine Kraft einen Körper immer zur Ruhelage zurückzieht, wandeln sich potenzielle und kinetische Energie periodisch ineinander um.',
        whatsNew: spec.understand.keyInsight,
      },
      if3: {
        knownTitle: 'Vorwissen aus Optik & E-Lehre: Wellen, Frequenz & Energie',
        explanation:
          'Aus der Wellenoptik kennst du Wellenlänge $\\lambda$, Frequenz $f$ und Interferenz ($c = \\lambda f$), aus der E-Lehre die kinetische Energie geladener Teilchen ($E_{\\text{kin}} = e \\cdot U$).',
        whatsNew: spec.understand.keyInsight,
      },
      if4: {
        knownTitle: 'Vorwissen aus E-Lehre & Quantenphysik: Photonen & Kräfte im Feld',
        explanation:
          'Photonen tragen die Energie $E = h \\cdot f$ und geladene Teilchen reagieren auf elektrische sowie magnetische Felder.',
        whatsNew: spec.understand.keyInsight,
      },
      thermo: {
        knownTitle: 'Vorwissen aus der Mechanik: Energieerhaltung & Teilchenmodell',
        explanation:
          'Mechanische Arbeit und Reibung wandeln kinetische Energie in thermische Energie ungeordneter Teilchenbewegung um.',
        whatsNew: spec.understand.keyInsight,
      },
      astro: {
        knownTitle: 'Vorwissen aus Mechanik, Optik & Relativität: Gravitation & Spektren',
        explanation:
          'Kepler-Bahnen, Impulserhaltung und Spektrallinien des Wasserstoffs gelten universell im gesamten Kosmos.',
        whatsNew: spec.understand.keyInsight,
      },
      aero: {
        knownTitle: 'Vorwissen aus der Mechanik: Druck, Kräfte, Reibung & Energieerhaltung',
        explanation:
          'Newtonsche Axiome, Bernoulli-Energieerhaltung, Haftreibung $F_{\\text{R}} = \\mu F_{\\text{N}}$ und Strömungskräfte bestimmen Flüssigkeiten, Windkanäle und Flugzeuge.',
        whatsNew: spec.understand.keyInsight,
      },
    };
    bridges.push(fallbackByDomain[spec.domain]);
  }

  const whySteps: DidacticWhyStep[] = spec.understand.causalChain.map((c, idx) => ({
    title: c.step,
    whatHappens: c.detail,
    whyItHappens:
      idx === 0
        ? `Dies ist der physikalische Auslöser des Versuchs: ${spec.understand.summary}`
        : idx === spec.understand.causalChain.length - 1
          ? `Daraus ergibt sich direkt das beobachtbare Messergebnis: ${spec.understand.keyInsight}`
          : `Jeder vorherige Schritt verursacht diesen Zustand eindeutig nach den Grundgesetzen aus ${spec.topicGroup}.`,
  }));

  return {
    everydayExampleTitle: `Einstieg: Worum geht es bei ${spec.shortTitle}?`,
    everydayExampleText: `${spec.teachLesson.phenomenonPrompt} ${spec.understand.summary}`,
    guidingQuestion: `Warum verhält sich die Apparatur bei ${spec.shortTitle} genau so — und wie lässt sich das Gesetz dahinter sauber herleiten?`,
    bridges,
    outlook,
    whySteps,
    missionHint: `Beobachte beim Verstellen der Regler besonders die Live-Messwerte und das Diagramm: ${spec.understand.keyInsight}`,
  };
}
